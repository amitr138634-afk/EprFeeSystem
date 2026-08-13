"""Fee-panel MCP tools.

These are deliberately THIN. Every tool either calls an existing module-level
service function (``get_student_monthly_breakdown``) or re-runs an existing
DRF view in-process — no fee business logic is reimplemented here, so reports
can never drift from what the UI shows.

None of this lives in copilot-core: copilot-core owns the graph, this file owns
the fee domain. When admin-backend gets its copilot it writes its own
equivalent of this file and changes nothing in copilot-core.

Session/tenant scoping: every tool inherits the thread-local active session and
tenant DB that ``ActiveSessionMiddleware`` / ``TenantMiddleware`` set from the
caller's JWT. Nothing here hardcodes a session or a school.
"""
from __future__ import annotations

from typing import Any, Dict, List, Optional

from django.core.mail import send_mail
from django.conf import settings
from rest_framework.test import APIRequestFactory, force_authenticate

from copilot_core import CopilotTool
from utils.activity import log_activity
from utils.session import current_session_year

# Keep LLM payloads small — a 500-row defaulter dump would blow the context
# window and cost money for no benefit.
MAX_ROWS = 15


def _run_view(view_cls, user, params: Optional[Dict[str, Any]] = None, **view_kwargs):
    """Execute an existing DRF view in-process and return its response data.

    This is the mechanism that lets a tool reuse a report end-to-end (filters,
    permissions, session scoping, serialisation) without copying a single line
    of its logic. Runs in the current thread, so the thread-local tenant DB and
    active session set by middleware still apply.
    """
    request = APIRequestFactory().get("/", params or {})
    force_authenticate(request, user=user)
    response = view_cls.as_view()(request, **view_kwargs)
    data = getattr(response, "data", None)
    if data is None:
        return {"error": f"view_returned_no_data status={getattr(response, 'status_code', '?')}"}
    if getattr(response, "status_code", 200) >= 400:
        return {"error": data.get("detail") if isinstance(data, dict) else str(data)}
    return data


def _rows(data: Any) -> List[Any]:
    """Normalise list-or-paginated view output to a plain list."""
    if isinstance(data, dict):
        return data.get("results", []) or []
    return data if isinstance(data, list) else []


def _find_student(admission_no: str):
    from apps.masters.models import Student

    session = current_session_year()
    qs = Student.objects.filter(admission_no__iexact=(admission_no or "").strip())
    if session:
        qs = qs.filter(session=session)
    return qs.first()


# ---------------------------------------------------------------------------
# Tool implementations
# ---------------------------------------------------------------------------

def _get_student_fee_status(admission_no: str) -> Dict[str, Any]:
    from apps.fees.views import get_student_monthly_breakdown, resolve_student_class_section

    student = _find_student(admission_no)
    if student is None:
        return {"error": "student_not_found", "admission_no": admission_no}

    breakdown = get_student_monthly_breakdown(student)
    class_name, section = resolve_student_class_section(student)
    return {
        "student_name": student.student_name,
        "admission_no": student.admission_no,
        "class_name": class_name,
        "section": section,
        "father_name": student.father_name,
        "session": student.session,
        "total_due": breakdown.get("total_due"),
        "total_discount": breakdown.get("total_discount"),
        "total_paid": breakdown.get("total_paid"),
        "total_balance": breakdown.get("total_balance"),
        "is_fully_paid": (breakdown.get("total_balance") or 0) <= 0,
    }


def _get_fee_defaulters(user, class_name: Optional[str] = None) -> Dict[str, Any]:
    from apps.fees.views import FeeDefaulterView

    params = {"class_name": class_name} if class_name else {}
    rows = _rows(_run_view(FeeDefaulterView, user, params))
    if isinstance(rows, dict) and rows.get("error"):
        return rows

    top = sorted(rows, key=lambda r: r.get("total_balance") or 0, reverse=True)[:MAX_ROWS]
    return {
        "total_defaulters": len(rows),
        "total_outstanding": round(sum((r.get("total_balance") or 0) for r in rows), 2),
        "class_filter": class_name or "all classes",
        "top_defaulters": [
            {
                "student_name": r.get("student_name"),
                "admission_no": r.get("admission_no"),
                "class_name": r.get("class_name"),
                "section": r.get("section"),
                "balance": r.get("total_balance"),
            }
            for r in top
        ],
    }


def _get_daily_collection(user, date: Optional[str] = None) -> Dict[str, Any]:
    from apps.fees.views import DailyCollectionReportView

    return _run_view(DailyCollectionReportView, user, {"date": date} if date else {})


def _get_monthly_collection(user) -> Dict[str, Any]:
    from apps.fees.views import MonthlyCollectionReportView

    return _run_view(MonthlyCollectionReportView, user)


def _get_fee_dashboard_summary(user) -> Dict[str, Any]:
    from apps.fees.views import FeeDashboardView

    return _run_view(FeeDashboardView, user)


def _search_student(name: str, user=None) -> Dict[str, Any]:
    from apps.fees.views import StudentNameSearchView

    rows = _rows(_run_view(StudentNameSearchView, user, {"q": (name or "").strip()}))
    return {
        "match_count": len(rows),
        "students": [
            {
                "student_name": r.get("student_name"),
                "admission_no": r.get("admission_no"),
                "class_name": r.get("class_name"),
                "section": r.get("section"),
            }
            for r in rows[:MAX_ROWS]
        ],
    }


def _send_fee_reminder(request, admission_no: str) -> Dict[str, Any]:
    """WRITE ACTION — emails the parent their outstanding balance.

    Only ever reached after the user explicitly confirms, because the tool is
    registered with ``is_write=True``.
    """
    status = _get_student_fee_status(admission_no)
    if status.get("error"):
        return status

    balance = status.get("total_balance") or 0
    if balance <= 0:
        return {"skipped": True, "reason": "no_outstanding_balance", "student_name": status["student_name"]}

    to_email = None
    student = _find_student(admission_no)
    if student is not None:
        to_email = (student.father_email or student.mother_email or "").strip() or None
    if not to_email:
        return {"error": "no_parent_email_on_record", "student_name": status["student_name"]}

    subject = f"Fee Reminder - {status['student_name']} ({status['admission_no']})"
    body = (
        f"Dear {status.get('father_name') or 'Parent'},\n\n"
        f"This is a gentle reminder regarding the pending school fee for "
        f"{status['student_name']} (Admission No: {status['admission_no']}, "
        f"Class {status.get('class_name')}-{status.get('section')}).\n\n"
        f"Outstanding balance: Rs {balance:,.2f}\n"
        f"Session: {status.get('session')}\n\n"
        f"Kindly clear the dues at your earliest convenience.\n\n"
        f"Regards,\nSchool Fee Office"
    )
    send_mail(subject, body, settings.DEFAULT_FROM_EMAIL, [to_email], fail_silently=False)

    log_activity(
        request,
        action="update",
        module="Copilot",
        sub_module="FeeReminder",
        description=f"AI Copilot sent a fee reminder to {to_email} for {status['student_name']} (Rs {balance:,.2f} outstanding)",
        record_id=getattr(student, "id", None),
        record_name=status["student_name"],
    )
    return {
        "sent": True,
        "student_name": status["student_name"],
        "sent_to": to_email,
        "outstanding_balance": balance,
    }


# ---------------------------------------------------------------------------
# Registry — injected into copilot-core at request time
# ---------------------------------------------------------------------------

def build_fee_tools(request) -> List[CopilotTool]:
    """Build this request's tool list, closed over the authenticated user."""
    user = request.user

    return [
        CopilotTool(
            name="get_student_fee_status",
            description=(
                "Get one specific student's fee status — total due, paid, discount and pending "
                "balance — when the user gives an admission number. Use for questions like "
                "'DEMO0010 ka kitna fee pending hai'."
            ),
            handler=_get_student_fee_status,
            parameters={"admission_no": "The student's admission number, e.g. DEMO0010"},
        ),
        CopilotTool(
            name="get_fee_defaulters",
            description=(
                "List students with an outstanding fee balance, optionally filtered to one class. "
                "Use for 'kaun kaun defaulter hai', 'pending fees wale students', 'class V ke defaulters'."
            ),
            handler=lambda class_name=None: _get_fee_defaulters(user, class_name),
            parameters={"class_name": "Optional class name to filter by, e.g. V. Omit for all classes."},
        ),
        CopilotTool(
            name="get_daily_collection",
            description=(
                "Total fee collected on a single day with a payment-mode breakdown. Use for "
                "'aaj kitni fees collect hui', 'today's collection', or a specific date."
            ),
            handler=lambda date=None: _get_daily_collection(user, date),
            parameters={"date": "Optional date as YYYY-MM-DD. Omit for today."},
        ),
        CopilotTool(
            name="get_monthly_collection",
            description=(
                "Month-wise fee collection totals for the active session. Use for "
                "'is mahine kitna collection hua', 'monthly collection report'."
            ),
            handler=lambda: _get_monthly_collection(user),
        ),
        CopilotTool(
            name="get_fee_dashboard_summary",
            description=(
                "Overall fee snapshot for the whole school — total expected, collected, outstanding "
                "and student counts. Use for broad questions like 'school ka overall fee status kya hai'."
            ),
            handler=lambda: _get_fee_dashboard_summary(user),
        ),
        CopilotTool(
            name="search_student",
            description=(
                "Find students by name when the user does NOT know the admission number. "
                "Use for 'Reyansh naam ka student dhundo'."
            ),
            handler=lambda name: _search_student(name, user),
            parameters={"name": "Full or partial student name"},
        ),
        # --- the one write action -----------------------------------------
        CopilotTool(
            name="send_fee_reminder",
            description=(
                "Send a fee reminder EMAIL to a student's parent about their outstanding balance. "
                "This SENDS a real email, so only use it when the user explicitly asks to send/bhejo "
                "a reminder or notification."
            ),
            handler=lambda admission_no: _send_fee_reminder(request, admission_no),
            parameters={"admission_no": "The student's admission number, e.g. DEMO0010"},
            is_write=True,
            confirm_template=(
                "Main {args} ke parent ko fee reminder email bhejne ja raha hoon. Confirm karein?"
            ),
        ),
    ]
