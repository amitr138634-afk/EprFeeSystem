"""Copilot HTTP layer — intentionally thin.

No orchestration lives here. These views only: read the request, build this
backend's tools, call ONE copilot-core function, and shape the response.
All graph/LLM/prompt logic is in copilot-core so admin-backend can expose an
identical endpoint later without duplicating any of it.
"""
import logging

from django.conf import settings
from django.core import signing
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from copilot_core import FallbackLLMClient, GroqClient, LLMClient, execute_confirmed_action, run_copilot
from utils.session import current_session_id, current_session_year

from .mcp_tools import build_fee_tools

logger = logging.getLogger(__name__)

# Namespaced + signed so a client can never forge or replay a write action.
PENDING_ACTION_SALT = "copilot.pending_action"
PENDING_ACTION_MAX_AGE = 600  # seconds


def _llm():
    """Gemini first; Groq as fallback if Gemini errors (e.g. its 20/day free
    quota, which 3-calls-per-question burns through fast during testing).
    Groq is skipped entirely if no key is configured — Gemini-only still works
    exactly as before."""
    gemini = LLMClient(
        api_key=getattr(settings, "GEMINI_API_KEY", ""),
        model=getattr(settings, "COPILOT_MODEL", "gemini-2.0-flash"),
    )
    groq_key = getattr(settings, "GROQ_API_KEY", "")
    if not groq_key:
        return gemini
    groq = GroqClient(api_key=groq_key, model=getattr(settings, "GROQ_MODEL", GroqClient.DEFAULT_MODEL))
    return FallbackLLMClient([gemini, groq])


def _envelope(message, data=None, requires_confirmation=False, **extra):
    """The single response contract, shared with the future admin copilot."""
    payload = {
        "status": "success",
        "message": message,
        "data": data,
        "requires_confirmation": requires_confirmation,
    }
    payload.update(extra)
    return payload


class CopilotChatView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        message = (request.data.get("message") or "").strip()
        current_page = request.data.get("current_page") or ""
        if not message:
            return Response(
                {"status": "error", "message": "Message is required.", "data": None,
                 "requires_confirmation": False},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if not getattr(settings, "GEMINI_API_KEY", "") and not getattr(settings, "GROQ_API_KEY", ""):
            return Response(
                {"status": "error", "data": None, "requires_confirmation": False,
                 "message": "AI Copilot abhi configure nahi hua hai (no LLM API key set)."},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        logger.info('=' * 70)
        logger.info('[0/4 request] user=%s page=%r message=%r', request.user.email, current_page, message)

        state = run_copilot(
            llm=_llm(),
            tools=build_fee_tools(request),
            user_query=message,
            # school_id / session_id come from the JWT via middleware — never
            # from the client, and never hardcoded.
            school_id=getattr(request.user, "school_id", None),
            session_id=current_session_id(),
            current_page=current_page,
            panel="fees",
            thread_id=f"fees-{request.user.id}",
        )

        if state.get("requires_confirmation") and state.get("pending_action"):
            token = signing.dumps(
                {"action": state["pending_action"], "user_id": request.user.id,
                 "session": current_session_year()},
                salt=PENDING_ACTION_SALT,
            )
            return Response(_envelope(
                message=state.get("confirmation_prompt") or "Confirm karein?",
                data=None,
                requires_confirmation=True,
                confirmation_prompt=state.get("confirmation_prompt"),
                pending_action=token,
            ))

        return Response(_envelope(
            message=state.get("final_response") or "Iska koi jawab nahi mila.",
            data=state.get("tool_results"),
        ))


class CopilotConfirmView(APIView):
    """Executes a write action ONLY when called with a valid pending token."""

    permission_classes = [IsAuthenticated]

    def post(self, request):
        token = request.data.get("pending_action")
        if not token:
            return Response(
                {"status": "error", "message": "pending_action token is required.",
                 "data": None, "requires_confirmation": False},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            payload = signing.loads(token, salt=PENDING_ACTION_SALT, max_age=PENDING_ACTION_MAX_AGE)
        except signing.SignatureExpired:
            return Response(
                {"status": "error", "message": "Confirmation expire ho gaya, dobara try karein.",
                 "data": None, "requires_confirmation": False},
                status=status.HTTP_400_BAD_REQUEST,
            )
        except signing.BadSignature:
            return Response(
                {"status": "error", "message": "Invalid confirmation token.",
                 "data": None, "requires_confirmation": False},
                status=status.HTTP_400_BAD_REQUEST,
            )

        # A token minted for one user must never be replayable by another.
        if payload.get("user_id") != request.user.id:
            return Response(
                {"status": "error", "message": "Ye confirmation aapke liye valid nahi hai.",
                 "data": None, "requires_confirmation": False},
                status=status.HTTP_403_FORBIDDEN,
            )

        state = execute_confirmed_action(
            llm=_llm(),
            tools=build_fee_tools(request),
            pending_action=payload.get("action") or {},
            user_query=request.data.get("message") or "",
            current_page=request.data.get("current_page") or "",
            panel="fees",
        )
        return Response(_envelope(
            message=state.get("final_response") or "Action complete.",
            data=state.get("tool_results"),
        ))
