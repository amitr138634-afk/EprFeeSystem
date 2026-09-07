"""Member resolver — the ONLY place the Library module reads students/staff.

Maps a (member_type, member_id) pair to live display details by reading the
existing tables (Staff = real model, Student = managed=False mirror) — both in
the same tenant DB. No FK, no write, no change to those tables.

Extensible: register a new member type by adding an entry to
MEMBER_TYPE_RESOLVERS — zero schema change to members or to students/staff.
"""


def _resolve_student(member_id):
    from apps.students.models import Student
    from apps.students.utils import resolve_student_class_section
    s = Student.objects.filter(id=member_id).first()
    if not s:
        return None
    class_name, section_name = resolve_student_class_section(s)
    sec = f' - {section_name}' if section_name else ''
    status = 'tc_issued' if s.tc_issue == 'YES' else ('active' if s.is_shown == 'YES' else 'inactive')
    return {
        'name': s.student_name,
        'code': s.admission_no or '',
        'detail': f'{class_name or ""}{sec}'.strip(),
        'status': status,
    }


def _resolve_staff(member_id):
    from apps.staff.models import Staff
    st = Staff.objects.filter(id=member_id).first()
    if not st:
        return None
    name = f'{st.first_name} {st.last_name}'.strip()
    dept = getattr(getattr(st, 'department', None), 'name', '') or ''
    return {
        'name': name,
        'code': st.employee_id or '',
        'detail': dept,
        'status': st.status,
    }


# Registry: member_type -> resolver(member_id) -> {name, code, detail, status} | None
MEMBER_TYPE_RESOLVERS = {
    'student': _resolve_student,
    'staff': _resolve_staff,
}


def resolve_member(member_type, member_id):
    """Return display dict for a member, or None if not found / unknown type."""
    resolver = MEMBER_TYPE_RESOLVERS.get(member_type)
    if resolver is None:
        return None
    try:
        return resolver(member_id)
    except Exception:
        return None


def member_exists(member_type, member_id):
    return resolve_member(member_type, member_id) is not None
