"""Resolve a Student's class/section display names via ClassMaster/SectionMaster.

Student.class_id/sec_id are real FKs (fee-backend, the table's DDL owner,
converted the old id-or-text class_name/section shim to these — see
session-field-naming-convention memory), so resolution is now a direct FK
traversal, no id-vs-text guessing required."""
from .models import ClassMaster, SectionMaster


def get_class_master_for_student(student):
    return student.class_id


def get_section_master_for_student(student):
    return student.sec_id


def resolve_student_class_section(student):
    """Display-ready (class_name, section_name) for a student."""
    return (
        student.class_id.class_name if student.class_id_id else None,
        student.sec_id.section if student.sec_id_id else None,
    )


def class_name_lookup_map(session=None):
    """{ClassMaster id (as str) -> display name}.

    For bulk resolution of grouped/aggregated query results where calling
    resolve_student_class_section per-student isn't practical (e.g. .values()
    GROUP BY queries already collapsed to raw class_id values).
    """
    # Classes are global (not session-wise); `session` kept for signature compat.
    return {str(c.id): c.class_name for c in ClassMaster.objects.all()}


def section_name_lookup_map():
    """{SectionMaster id (as str) -> display name}."""
    return {str(s.id): s.section for s in SectionMaster.objects.all()}
