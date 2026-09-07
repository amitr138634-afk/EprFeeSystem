from django.db import models
from django.db.utils import IntegrityError
from rest_framework import generics, status
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.exceptions import ValidationError as DRFValidationError
from rest_framework.parsers import MultiPartParser, FormParser, JSONParser
from django.db.models import Q
from .models import (
    ExamType, StudentSubject, Marks, Remark, StudentRemark,
    SignatureMaster, GradeScale,
    Grade, Test, TestSchedule, SubjectAssignment, SubjectTestMark, CoScholasticSubject,
    CoScholasticAssignment,
    DateSheet, StudentNotice, StaffNotice,
    Homework, HomeworkStudent,
    Chapter, StudyMaterial,
    Newsfeed, NewsfeedTarget, NewsfeedStudent, NewsfeedAttachment, NewsfeedLike, NewsfeedComment,
    Event, EventTarget, EventStudent, EventStaff,
)
from .serializers import (
    ExamTypeSerializer, StudentSubjectSerializer,
    MarksSerializer, RemarkSerializer, SignatureMasterSerializer, GradeScaleSerializer,
    GradeSerializer, TestSerializer, CoScholasticSubjectSerializer, class_teacher_for,
    DateSheetSerializer, StudentNoticeSerializer, StaffNoticeSerializer,
    HomeworkSerializer, MyHomeworkSerializer,
    ChapterSerializer, StudyMaterialSerializer,
    NewsfeedSerializer, MyNewsfeedSerializer, NewsfeedCommentSerializer, NewsfeedLikeSerializer,
    EventSerializer, EventCalendarSerializer,
)
from apps.students.utils import resolve_student_class_section
from utils.permissions import IsSchoolStaff, IsSchoolAdmin
from utils.student_auth import IsStudent
from utils.session import SessionScopedMixin, current_session_year
from apps.students.models import Student, ClassSectionMaster, SectionMaster
from apps.timetable.models import Subject, Timetable


class ExamTypeListCreateView(SessionScopedMixin, generics.ListCreateAPIView):
    serializer_class = ExamTypeSerializer
    permission_classes = [IsSchoolAdmin]
    queryset = ExamType.objects.all()


# NOTE: SubjectAllocation views temporarily disabled - needs redesign
# class SubjectAllocationListCreateView(generics.ListCreateAPIView):
#     serializer_class = SubjectAllocationSerializer
#     permission_classes = [IsSchoolStaff]
#
#     def get_queryset(self):
#         qs = SubjectAllocation.objects.select_related('class_ref', 'section', 'subject', 'teacher')
#         params = self.request.query_params
#         if params.get('class_id'):
#             qs = qs.filter(class_ref_id=params['class_id'])
#         if params.get('section_id'):
#             qs = qs.filter(section_id=params['section_id'])
#         if params.get('session_year'):
#             qs = qs.filter(session_year=params['session_year'])
#         return qs


# class SubjectAllocationDetailView(generics.RetrieveUpdateDestroyAPIView):
#     serializer_class = SubjectAllocationSerializer
#     permission_classes = [IsSchoolAdmin]
#     queryset = SubjectAllocation.objects.all()


class MarksListCreateView(generics.ListCreateAPIView):
    serializer_class = MarksSerializer
    permission_classes = [IsSchoolStaff]

    def get_queryset(self):
        qs = Marks.objects.select_related('student', 'subject', 'exam_type')
        params = self.request.query_params
        if params.get('exam_type_id'):
            qs = qs.filter(exam_type_id=params['exam_type_id'])
        if params.get('class_id'):
            qs = qs.filter(student__class_ref_id=params['class_id'])
        if params.get('section_id'):
            qs = qs.filter(student__section_id=params['section_id'])
        if params.get('student_id'):
            qs = qs.filter(student_id=params['student_id'])
        return qs


class BulkMarksView(APIView):
    permission_classes = [IsSchoolStaff]

    def post(self, request):
        marks_data = request.data.get('marks', [])
        results = []
        for item in marks_data:
            obj, _ = Marks.objects.update_or_create(
                student_id=item['student_id'],
                subject_id=item['subject_id'],
                exam_type_id=item['exam_type_id'],
                defaults={
                    'marks_obtained': item.get('marks_obtained'),
                    'grade': item.get('grade', ''),
                    'remarks': item.get('remarks', ''),
                    'is_absent': item.get('is_absent', False),
                    'entered_by': request.user.id,
                }
            )
            results.append(obj)
        return Response({'detail': f'{len(results)} marks records saved.'})


def _teacher_scope_or_error(request):
    """Marks Feeding & Homework are shared between the Admin Panel (any
    staff/admin, any class-section) and the Teacher App (a teacher may only
    act on the class-section where they are the assigned Class Teacher —
    Staff.class_id/sec_id).

    Returns (scope, error_response):
      - admin/staff (central User) request  -> (None, None): unrestricted,
        caller uses whatever class/section the request itself supplies.
      - teacher request, assigned to a class-section -> ({'class_id',
        'section_id', 'class_name', 'section_name', 'subject_ids'}, None):
        caller MUST use these values in place of anything the client sent, so
        a teacher can never act on a class-section (or, for Marks Feeding
        subjects specifically, a subject) other than their own — even if the
        client sends different ids. `section_id` here is a **SectionMaster**
        id (matches the `sec_id` convention on Marks/Homework/etc. — NOT a
        ClassSectionMaster id, unlike the request-supplied `section_id` an
        admin caller sends, which callers must still translate via
        ClassSectionMaster before use). `subject_ids` is a set of Subject ids
        from Staff.subjects (the teacher's assigned-subjects multi-select) —
        empty set = no subjects assigned, not an error by itself.
      - teacher request, not assigned as a Class Teacher of anything ->
        (None, <403 Response>).
    """
    if not getattr(request.user, 'is_teacher', False):
        return None, None
    from apps.staff.models import Staff
    staff = (
        Staff.objects.filter(id=request.user.staff_id, status='active')
        .select_related('class_id', 'sec_id').prefetch_related('subjects').first()
    )
    if not staff or not (staff.class_id_id and staff.sec_id_id):
        return None, Response(
            {'detail': 'You are not assigned as a Class Teacher for any class-section.'},
            status=status.HTTP_403_FORBIDDEN,
        )
    return {
        'class_id': staff.class_id_id, 'section_id': staff.sec_id_id,
        'class_name': staff.class_id.class_name, 'section_name': staff.sec_id.section,
        'subject_ids': set(staff.subjects.values_list('id', flat=True)),
    }, None


def _resolve_section_master_id(section_id, from_scope):
    """Every `class_id`/`section_id` pair in this file is extracted via
    `scope['section_id'] if scope else p.get('section_id')` — but the two
    sides mean different things: `scope` (teacher, via
    _teacher_scope_or_error) already carries a real **SectionMaster** id
    (Staff.sec_id), while a request/query-param value (admin, from the
    frontend's class-scoped "Select Section" dropdown) is still a
    **ClassSectionMaster** id — that dropdown enumerates ClassSectionMaster
    rows to know which sections exist under a class, but every table now
    stores the section's real SectionMaster id directly (see
    session-field-naming-convention memory). Call this right after that
    ternary to normalize both cases to a SectionMaster id."""
    if from_scope or not section_id:
        return section_id
    cs = ClassSectionMaster.objects.filter(id=section_id).first()
    return cs.section_master_id if cs else None


class MarksFeedingTestsView(APIView):
    """Tests dropdown for Marks Feeding — only tests that actually have
    max marks configured (in Assign Subject & Test) for some scholastic
    subject in this class-section."""
    permission_classes = [IsSchoolStaff]

    def get(self, request):
        scope, err = _teacher_scope_or_error(request)
        if err:
            return err
        class_id = scope['class_id'] if scope else request.query_params.get('class_id')
        section_id = scope['section_id'] if scope else request.query_params.get('section_id')
        section_id = _resolve_section_master_id(section_id, from_scope=bool(scope))
        if not (class_id and section_id):
            return Response({'detail': 'class_id and section_id are required.'}, status=400)
        sy = current_session_year()

        tests = (
            Test.objects.filter(
                session=sy,
                subjecttestmark__assignment__class_id=class_id,
                subjecttestmark__assignment__sec_id=section_id,
                subjecttestmark__max_marks__isnull=False,
            )
            .order_by('display_order', 'id')
            .values('id', 'name', 'code')
            .distinct()
        )
        return Response(list(tests))


class MarksFeedingSubjectsView(APIView):
    """Subjects dropdown for Marks Feeding, scoped to class+section+test+type.

    Scholastic: timetable subjects assigned (not co-scholastic) that have a
    max_marks defined for this test.
    Co-Scholastic: timetable subjects moved to co-scholastic for this
    class-section, plus Co-Scholastic Subject Master activities assigned to
    it (see CoScholasticAssignment) — these aren't per-test, so they're the
    same list regardless of which test is selected.

    Each item is tagged 'kind': 'subject' or 'co_scholastic' so the grid
    endpoints know which Marks FK column it belongs in."""
    permission_classes = [IsSchoolStaff]

    def get(self, request):
        scope, err = _teacher_scope_or_error(request)
        if err:
            return err
        class_id = scope['class_id'] if scope else request.query_params.get('class_id')
        section_id = scope['section_id'] if scope else request.query_params.get('section_id')
        section_id = _resolve_section_master_id(section_id, from_scope=bool(scope))
        test_id = request.query_params.get('test_id')
        type_ = request.query_params.get('type')
        if not (class_id and section_id and test_id and type_ in ('scholastic', 'co_scholastic')):
            return Response({'detail': 'class_id, section_id, test_id and type (scholastic|co_scholastic) are required.'}, status=400)
        sy = current_session_year()

        # A teacher only ever sees the subjects they're assigned to teach
        # (Staff.subjects) — Co-Scholastic Subject Master activities are a
        # separate concept (not tied to Staff.subjects) and stay unrestricted.
        subject_ids = scope['subject_ids'] if scope else None

        result = []
        if type_ == 'scholastic':
            assignments = (
                SubjectAssignment.objects
                .filter(class_id=class_id, sec_id=section_id, session=sy, is_co_scholastic=False)
                .select_related('subject')
                .prefetch_related('test_marks')
            )
            if subject_ids is not None:
                assignments = assignments.filter(subject_id__in=subject_ids)
            for a in assignments:
                tm = next((t for t in a.test_marks.all() if t.test_id == int(test_id)), None)
                if tm is None or tm.max_marks is None:
                    continue
                result.append({
                    'id': a.subject_id, 'kind': 'subject', 'name': a.subject.name,
                    'evaluation_mode': a.evaluation_mode, 'max_marks': float(tm.max_marks),
                })
        else:
            moved = (
                SubjectAssignment.objects
                .filter(class_id=class_id, sec_id=section_id, session=sy, is_co_scholastic=True)
                .select_related('subject')
            )
            if subject_ids is not None:
                moved = moved.filter(subject_id__in=subject_ids)
            for a in moved:
                result.append({'id': a.subject_id, 'kind': 'subject', 'name': a.subject.name, 'evaluation_mode': 'direct'})

            master = (
                CoScholasticSubject.objects
                .filter(session=sy, is_active=True, assignments__class_id=class_id, assignments__sec_id=section_id)
                .distinct()
            )
            for m in master:
                result.append({'id': m.id, 'kind': 'co_scholastic', 'name': m.name, 'evaluation_mode': 'direct'})

        return Response(result)


def _student_marks_key(kind, ref_id):
    return f'{kind}_{ref_id}'


class MarksFeedingGridView(APIView):
    """The actual grid: students × selected subjects, with prefilled marks/
    grades.

    GET  ?class_id=&section_id=&test_id=&subject_ids=1,2&co_scholastic_ids=3
         → columns (with max_marks/evaluation_mode) + one row per student
         with a 'marks' dict keyed by '{kind}_{id}'.
    POST { class_id, section_id, test_id, entries: [{student_id, kind,
         ref_id, marks_obtained, grade}] }  → validates and upserts the
         whole grid in one call (partial save allowed; empty cells on an
         existing row are saved as null)."""
    permission_classes = [IsSchoolStaff]

    def _columns(self, class_id, section_id, test_id, subject_ids, co_ids, sy):
        # `section_id` here must already be a resolved SectionMaster id —
        # callers resolve once via _resolve_section_master_id before calling.
        columns = []
        if subject_ids:
            assignments = (
                SubjectAssignment.objects
                .filter(class_id=class_id, sec_id=section_id, session=sy, subject_id__in=subject_ids)
                .select_related('subject')
                .prefetch_related('test_marks')
            )
            for a in assignments:
                max_marks = None
                if not a.is_co_scholastic and a.evaluation_mode != 'direct':
                    tm = next((t for t in a.test_marks.all() if t.test_id == int(test_id)), None)
                    max_marks = float(tm.max_marks) if (tm and tm.max_marks is not None) else None
                columns.append({
                    'id': a.subject_id, 'kind': 'subject', 'name': a.subject.name,
                    'evaluation_mode': 'direct' if a.is_co_scholastic else a.evaluation_mode,
                    'max_marks': max_marks,
                })
        if co_ids:
            for m in CoScholasticSubject.objects.filter(id__in=co_ids, session=sy):
                columns.append({'id': m.id, 'kind': 'co_scholastic', 'name': m.name, 'evaluation_mode': 'direct', 'max_marks': None})
        return columns

    def get(self, request):
        scope, err = _teacher_scope_or_error(request)
        if err:
            return err
        p = request.query_params
        class_id = scope['class_id'] if scope else p.get('class_id')
        section_id = scope['section_id'] if scope else p.get('section_id')
        section_id = _resolve_section_master_id(section_id, from_scope=bool(scope))
        test_id = p.get('test_id')
        if not (class_id and section_id and test_id):
            return Response({'detail': 'class_id, section_id and test_id are required.'}, status=400)
        subject_ids = [int(x) for x in p.get('subject_ids', '').split(',') if x]
        co_ids = [int(x) for x in p.get('co_scholastic_ids', '').split(',') if x]
        if scope:
            # A teacher can only ever build columns for subjects they're
            # assigned to teach — co-scholastic master activities (co_ids)
            # aren't tied to Staff.subjects, so left unrestricted.
            subject_ids = [i for i in subject_ids if i in scope['subject_ids']]
        # General Info has no subject columns — just students + the remark column.
        is_general = p.get('type') == 'general_info'
        if not (subject_ids or co_ids) and not is_general:
            return Response({'detail': 'Select at least one subject.'}, status=400)
        sy = current_session_year()

        columns = [] if is_general else self._columns(class_id, section_id, test_id, subject_ids, co_ids, sy)

        from apps.students.models import ClassMaster
        class_master = ClassMaster.objects.filter(id=class_id).first()
        section_master = SectionMaster.objects.filter(id=section_id).first()
        section_master_id = section_id
        section_name = section_master.section if section_master else None

        students = list(
            Student.objects.filter(session=sy, is_shown='YES', class_id=class_id, sec_id=section_master_id)
            .order_by('roll_no', 'student_name')
        )

        existing = Marks.objects.filter(
            student_id__in=[s.id for s in students], test_id=test_id, session=sy,
        )
        marks_by_student = {}
        for m in existing:
            key = _student_marks_key('subject', m.subject_id) if m.subject_id else _student_marks_key('co_scholastic', m.co_scholastic_subject_id)
            marks_by_student.setdefault(m.student_id, {})[key] = {
                'marks_obtained': float(m.marks_obtained) if m.marks_obtained is not None else None,
                'grade': m.grade or None,
            }

        # Each student's currently-selected remark for this test (per-test scope).
        remark_by_student = dict(
            StudentRemark.objects
            .filter(student_id__in=[s.id for s in students], test_id=test_id, session=sy)
            .values_list('student_id', 'remark_id')
        )

        rows = [{
            'student_id': s.id, 'admission_no': s.admission_no, 'student_name': s.student_name,
            'class_name': class_master.class_name if class_master else '',
            'section_name': section_name or '',
            'roll_no': s.roll_no,
            'marks': marks_by_student.get(s.id, {}),
            'remark_id': remark_by_student.get(s.id),
        } for s in students]

        grades_direct = list(Grade.objects.filter(session=sy, grade_type='direct').order_by('display_order').values('id', 'grade_label'))

        return Response({'columns': columns, 'students': rows, 'grades_direct': grades_direct})

    def post(self, request):
        scope, err = _teacher_scope_or_error(request)
        if err:
            return err
        data = request.data
        class_id = scope['class_id'] if scope else data.get('class_id')
        section_id = scope['section_id'] if scope else data.get('section_id')
        section_id = _resolve_section_master_id(section_id, from_scope=bool(scope))
        test_id = data.get('test_id')
        entries = data.get('entries', [])
        if not (class_id and section_id and test_id):
            return Response({'detail': 'class_id, section_id and test_id are required.'}, status=400)
        sy = current_session_year()

        # Build lookup: (kind, ref_id) -> {evaluation_mode, max_marks}
        subject_ids = [e['ref_id'] for e in entries if e.get('kind') == 'subject']
        co_ids = [e['ref_id'] for e in entries if e.get('kind') == 'co_scholastic']
        if scope:
            # Dropping a disallowed subject_id here means _columns() below
            # won't produce a column for it, so any entry submitted against
            # it naturally fails the "not configured" check a few lines down
            # — no separate error path needed.
            subject_ids = [i for i in subject_ids if i in scope['subject_ids']]
        columns = self._columns(class_id, section_id, test_id, subject_ids, co_ids, sy)
        col_by_key = {(c['kind'], c['id']): c for c in columns}

        direct_labels = set(Grade.objects.filter(session=sy, grade_type='direct').values_list('grade_label', flat=True))
        marks_grades = list(Grade.objects.filter(session=sy, grade_type='marks_based').order_by('display_order'))

        errors = []
        for entry in entries:
            kind, ref_id = entry.get('kind'), entry.get('ref_id')
            col = col_by_key.get((kind, ref_id))
            if col is None:
                errors.append(f'{kind} {ref_id}: not configured for this class/section/test.')
                continue

            marks_obtained = entry.get('marks_obtained')
            grade = (entry.get('grade') or '').strip() or None

            if col['evaluation_mode'] == 'direct':
                if grade is not None and grade not in direct_labels:
                    errors.append(f"{col['name']}: \"{grade}\" is not a valid grade. Choose from Grade Master (Direct Grade).")
            else:
                if marks_obtained is not None:
                    try:
                        marks_obtained = float(marks_obtained)
                    except (TypeError, ValueError):
                        errors.append(f"{col['name']}: marks must be numeric.")
                        continue
                    if marks_obtained < 0:
                        errors.append(f"{col['name']}: marks cannot be negative.")
                        continue
                    if col.get('max_marks') is None:
                        errors.append(f"{col['name']}: max marks not defined in Assign Subject & Test — cannot save.")
                        continue
                    if marks_obtained > col['max_marks']:
                        errors.append(f"{col['name']}: marks ({marks_obtained}) exceed max marks ({col['max_marks']}).")
                        continue

        if errors:
            return Response({'detail': 'Validation failed', 'errors': errors}, status=400)

        warnings = []
        for entry in entries:
            kind, ref_id = entry['kind'], entry['ref_id']
            col = col_by_key[(kind, ref_id)]
            student_id = entry['student_id']
            marks_obtained = entry.get('marks_obtained')
            grade = (entry.get('grade') or '').strip() or None
            if marks_obtained is not None:
                marks_obtained = float(marks_obtained)

            if col['evaluation_mode'] == 'marks_grade' and marks_obtained is not None:
                match = next((g for g in marks_grades if g.min_marks is not None and g.max_marks is not None and g.min_marks <= marks_obtained <= g.max_marks), None)
                grade = match.grade_label if match else None
                if match is None:
                    warnings.append(f"{col['name']}: no Grade Master range covers {marks_obtained} marks — grade left blank.")

            subject_id = ref_id if kind == 'subject' else None
            co_id = ref_id if kind == 'co_scholastic' else None

            obj = Marks.objects.filter(
                student_id=student_id, subject_id=subject_id, co_scholastic_subject_id=co_id, test_id=test_id, session=sy,
            ).first()
            if obj:
                obj.marks_obtained = marks_obtained
                obj.grade = grade or ''
                obj.class_id_id = class_id
                obj.sec_id_id = section_id
                obj.entered_by = request.user.id
                obj.save()
            elif marks_obtained is not None or grade:
                Marks.objects.create(
                    student_id=student_id, subject_id=subject_id, co_scholastic_subject_id=co_id,
                    test_id=test_id, session=sy, class_id_id=class_id, sec_id_id=section_id,
                    marks_obtained=marks_obtained, grade=grade or '', entered_by=request.user.id,
                )

        # Per-student remark selection (one per student, per test). remark_id
        # null clears the selection.
        for sr in data.get('student_remarks', []):
            student_id = sr.get('student_id')
            if not student_id:
                continue
            remark_id = sr.get('remark_id') or None
            StudentRemark.objects.update_or_create(
                student_id=student_id, test_id=test_id, session=sy,
                defaults={
                    'remark_id': remark_id, 'class_id_id': class_id, 'sec_id_id': section_id,
                    'entered_by': request.user.id,
                },
            )

        return Response({'detail': 'Saved.', 'warnings': warnings})


def _section_ids_csv(raw_ids):
    """Normalize a list of section ids (from request.data — the frontend's
    checkboxes are built from ClassSectionMaster rows, so these are still
    ClassSectionMaster ids) into the comma-separated **SectionMaster** id
    string stored on Remark.sec_ids. Unresolvable ids are dropped rather
    than stored as garbage."""
    resolved = []
    for s in (raw_ids or []):
        cs = ClassSectionMaster.objects.filter(id=int(s)).first()
        if cs and cs.section_master_id:
            resolved.append(cs.section_master_id)
    return ','.join(str(i) for i in resolved)


class RemarkListCreateView(generics.ListCreateAPIView):
    """Remark Master — predefined remarks scoped to a class + sections."""
    serializer_class = RemarkSerializer
    permission_classes = [IsSchoolAdmin]

    def get_queryset(self):
        sy = current_session_year()
        qs = Remark.objects.filter(session=sy) if sy else Remark.objects.all()
        class_id = self.request.query_params.get('class_id')
        if class_id:
            qs = qs.filter(class_id=class_id)
        return qs.select_related('class_id').order_by('display_order', 'id')

    def perform_create(self, serializer):
        serializer.save(
            session=current_session_year() or '',
            sec_ids=_section_ids_csv(self.request.data.get('section_ids')),
        )


class RemarkDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = RemarkSerializer
    permission_classes = [IsSchoolAdmin]
    queryset = Remark.objects.all()

    def perform_update(self, serializer):
        raw_ids = self.request.data.get('section_ids')
        if raw_ids is not None:
            serializer.save(sec_ids=_section_ids_csv(raw_ids))
        else:
            serializer.save()


class MarksFeedingRemarksView(APIView):
    """Remark dropdown for Marks Feeding — only remarks for the selected
    class whose section mapping includes the selected section."""
    permission_classes = [IsSchoolStaff]

    def get(self, request):
        scope, err = _teacher_scope_or_error(request)
        if err:
            return err
        class_id = scope['class_id'] if scope else request.query_params.get('class_id')
        section_id = scope['section_id'] if scope else request.query_params.get('section_id')
        section_id = _resolve_section_master_id(section_id, from_scope=bool(scope))
        if not (class_id and section_id):
            return Response({'detail': 'class_id and section_id are required.'}, status=400)
        sy = current_session_year()
        remarks = (
            Remark.objects
            .filter(class_id=class_id, is_active=True, session=sy)
            .order_by('display_order', 'id')
        )
        matched = [r for r in remarks if int(section_id) in r.section_id_list()]
        return Response([{'id': r.id, 'text': r.text} for r in matched])


def _save_signature_or_400(serializer, **extra):
    """Principal/Examination IC/Class Teacher each have a uniqueness
    constraint enforced at the DB level (see SignatureMaster.Meta) — convert
    a violation into a clean validation error instead of a 500."""
    try:
        serializer.save(**extra)
    except IntegrityError:
        designation = serializer.validated_data.get('designation', '')
        if designation == 'class_teacher':
            msg = 'A signature for this class + section already exists this session. Edit that record instead.'
        else:
            msg = f'A {designation.replace("_", " ").title()} signature already exists this session. Edit that record instead.'
        raise DRFValidationError({'detail': msg})


class SignatureMasterListCreateView(generics.ListCreateAPIView):
    """Signature Master — Principal/Examination IC (school-level singletons)
    and Class Teacher (one per class+section), scoped to the active session."""
    serializer_class = SignatureMasterSerializer
    permission_classes = [IsSchoolAdmin]

    def get_queryset(self):
        sy = current_session_year()
        qs = SignatureMaster.objects.filter(session=sy) if sy else SignatureMaster.objects.all()
        return qs.select_related('class_id', 'sec_id').order_by('designation', 'id')

    def perform_create(self, serializer):
        _save_signature_or_400(serializer, session=current_session_year() or '')


class SignatureMasterDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = SignatureMasterSerializer
    permission_classes = [IsSchoolAdmin]
    queryset = SignatureMaster.objects.all()

    def perform_update(self, serializer):
        _save_signature_or_400(serializer)


class ClassTeacherLookupView(APIView):
    """Used by the Signature Master form to show the auto-fetched Class
    Teacher name as soon as class+section are picked, before any signature
    record exists for that combination yet."""
    permission_classes = [IsSchoolAdmin]

    def get(self, request):
        class_id = request.query_params.get('class_id')
        section_id = request.query_params.get('section_id')
        section_id = _resolve_section_master_id(section_id, from_scope=False)
        if not (class_id and section_id):
            return Response({'detail': 'class_id and section_id are required.'}, status=400)
        staff = class_teacher_for(class_id, section_id)
        return Response({'person_name': staff.full_name if staff else None})


class ExamTypeDetailView(SessionScopedMixin, generics.RetrieveUpdateDestroyAPIView):
    serializer_class = ExamTypeSerializer
    permission_classes = [IsSchoolAdmin]
    queryset = ExamType.objects.all()


# NOTE: SubjectAllocationDetailView temporarily disabled
# class SubjectAllocationDetailView(generics.RetrieveUpdateDestroyAPIView):
#     serializer_class = SubjectAllocationSerializer
#     permission_classes = [IsSchoolAdmin]
#     queryset = SubjectAllocation.objects.all()


class StudentSubjectView(SessionScopedMixin, generics.ListCreateAPIView):
    serializer_class = StudentSubjectSerializer
    permission_classes = [IsSchoolStaff]
    queryset = StudentSubject.objects.select_related('subject')

    def get_queryset(self):
        qs = super().get_queryset()
        params = self.request.query_params
        if params.get('student_id'):
            qs = qs.filter(student_id=params['student_id'])
        return qs


# ─────────────────────────────────────────────────────────────────────────────
# Academics — Grade Scale (grade bands for report cards)
# ─────────────────────────────────────────────────────────────────────────────
class GradeScaleListCreateView(generics.ListCreateAPIView):
    serializer_class = GradeScaleSerializer
    permission_classes = [IsSchoolAdmin]
    queryset = GradeScale.objects.all()


class GradeScaleDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = GradeScaleSerializer
    permission_classes = [IsSchoolAdmin]
    queryset = GradeScale.objects.all()


# ─────────────────────────────────────────────────────────────────────────────
# Academics — Calculation Master (final-result weightage per exam type)
# ─────────────────────────────────────────────────────────────────────────────
class CalculationMasterView(APIView):
    permission_classes = [IsSchoolAdmin]

    def get(self, request):
        qs = ExamType.objects.all()
        sy = request.query_params.get('session') or current_session_year()
        if sy:
            qs = qs.filter(session=sy)
        data = [
            {'id': e.id, 'name': e.name, 'code': e.code,
             'weightage': float(e.weightage), 'session': e.session}
            for e in qs
        ]
        return Response({
            'exam_types': data,
            'total_weightage': round(sum(d['weightage'] for d in data), 2),
        })

    def patch(self, request):
        items = request.data.get('weightages', [])
        for item in items:
            ExamType.objects.filter(id=item.get('id')).update(weightage=item.get('weightage', 0))
        return Response({'detail': f'{len(items)} weightage(s) updated.'})


# ─────────────────────────────────────────────────────────────────────────────
# Report Card — CCE-based, built on top of Assign Subject & Test + Marks
# Feeding. "First Term" = every Test currently configured (via Assign
# Subject & Test) for the chosen class-section — Test has no term field yet,
# so until a school splits its Tests across two terms, all of them count as
# one card. Second Term has no data source yet; the frontend shows a
# placeholder for it rather than calling this with term=term2.
# ─────────────────────────────────────────────────────────────────────────────
DEFAULT_GRADE_BANDS = [
    ('A1', 91, 100), ('A2', 81, 90), ('B1', 71, 80), ('B2', 61, 70),
    ('C1', 51, 60), ('C2', 41, 50), ('D', 33, 40), ('E', 0, 32),
]


def _grade_for(percentage, scales):
    for s in scales:
        if float(s.min_percent) <= percentage <= float(s.max_percent):
            return s.grade
    for grade, lo, hi in DEFAULT_GRADE_BANDS:
        if lo <= percentage <= hi:
            return grade
    return ''


class ReportCardView(APIView):
    """GET ?class_id=&section_id=&term=term1 -> one report card per active
    student in that class-section, built from whatever CCE Tests/subjects/
    marks are already configured and entered."""
    permission_classes = [IsSchoolStaff]

    def get(self, request):
        p = request.query_params
        class_id, section_id = p.get('class_id'), p.get('section_id')
        term = p.get('term', 'term1')
        if not (class_id and section_id):
            return Response({'detail': 'class_id and section_id are required.'}, status=400)
        if term != 'term1':
            return Response({'term': term, 'students': [], 'detail': 'Second Term is not available yet.'})

        from apps.students.models import ClassMaster, ClassSectionMaster, SchoolMaster
        from apps.attendance.models import StudentAttendance

        sy = current_session_year()
        class_master = ClassMaster.objects.filter(id=class_id).first()
        class_section = ClassSectionMaster.objects.filter(id=section_id).first()
        if not (class_master and class_section):
            return Response({'detail': 'Invalid class/section.'}, status=404)
        section_master_id = class_section.section_master_id
        section_name = class_section.section_name

        # Tests that make up "this term": every test with configured max
        # marks for some subject in this class-section (same rule Marks
        # Feeding's test dropdown uses).
        tests = list(
            Test.objects.filter(
                session=sy,
                subjecttestmark__assignment__class_id=class_id,
                subjecttestmark__assignment__sec_id=section_master_id,
                subjecttestmark__max_marks__isnull=False,
            ).order_by('display_order', 'id').distinct()
        )
        test_ids = [t.id for t in tests]

        assignments = list(
            SubjectAssignment.objects.filter(
                class_id=class_id, sec_id=section_master_id, session=sy, is_co_scholastic=False,
            ).select_related('subject').prefetch_related('test_marks')
        )
        max_marks_by_subject_test = {}
        for a in assignments:
            for tm in a.test_marks.all():
                if tm.max_marks is not None:
                    max_marks_by_subject_test[(a.subject_id, tm.test_id)] = float(tm.max_marks)

        co_subjects = list(
            CoScholasticSubject.objects.filter(
                session=sy, is_active=True, assignments__class_id=class_id, assignments__sec_id=section_master_id,
            ).distinct().order_by('display_order', 'id')
        )

        students = list(
            Student.objects.filter(session=sy, is_shown='YES', class_id=class_id, sec_id=section_master_id)
            .order_by('roll_no', 'student_name')
        )
        student_ids = [s.id for s in students]

        # Keyed by (student, kind, ref_id, test) — a subject has one Marks row
        # PER TEST, so test_id must be part of the key.
        marks_map = {}
        for m in Marks.objects.filter(student_id__in=student_ids, test_id__in=test_ids, session=sy):
            kind, ref_id = ('subject', m.subject_id) if m.subject_id else ('co_scholastic', m.co_scholastic_subject_id)
            marks_map[(m.student_id, kind, ref_id, m.test_id)] = m

        # Most recent remark per student across this term's tests.
        remarks_map = {}
        for student_id, text in (
            StudentRemark.objects.filter(student_id__in=student_ids, test_id__in=test_ids, session=sy)
            .exclude(remark__isnull=True).select_related('remark')
            .order_by('updated_at').values_list('student_id', 'remark__text')
        ):
            remarks_map[student_id] = text

        attendance_map = {
            r['stu_id']: {'present': r['present'], 'total': r['total']}
            for r in (
                StudentAttendance.objects.filter(stu_id__in=student_ids)
                .values('stu_id')
                .annotate(
                    total=models.Count('id'),
                    present=models.Count('id', filter=Q(status__in=['present', 'late', 'half_day'])),
                )
            )
        }

        principal_sig = SignatureMaster.objects.filter(designation='principal', session=sy, is_active=True).first()
        class_teacher_sig = SignatureMaster.objects.filter(
            designation='class_teacher', class_id_id=class_id, sec_id_id=section_master_id, session=sy, is_active=True,
        ).first()
        teacher_staff = class_teacher_for(class_id, section_master_id)
        school = SchoolMaster.objects.filter(id=1).first()
        request_scheme = request.build_absolute_uri('/')[:-1]

        def _img_url(field):
            return (request_scheme + field.url) if field else None

        scales = list(GradeScale.objects.all())

        cards = []
        for s in students:
            subject_rows = []
            total_obtained, total_max = 0.0, 0.0
            for a in assignments:
                cols = []
                subj_obtained, subj_max, any_marks = 0.0, 0.0, False
                for t in tests:
                    max_m = max_marks_by_subject_test.get((a.subject_id, t.id))
                    if max_m is None:
                        continue
                    m = marks_map.get((s.id, 'subject', a.subject_id, t.id))
                    obtained = float(m.marks_obtained) if (m and m.marks_obtained is not None) else None
                    is_absent = m.is_absent if m else False
                    cols.append({'test_id': t.id, 'test_name': t.name, 'max_marks': max_m, 'obtained': obtained, 'is_absent': is_absent})
                    subj_max += max_m
                    if obtained is not None:
                        subj_obtained += obtained
                        any_marks = True
                if not cols:
                    continue
                pct = round(subj_obtained / subj_max * 100, 2) if subj_max else 0
                subject_rows.append({
                    'subject': a.subject.name,
                    'columns': cols,
                    'total_obtained': round(subj_obtained, 2),
                    'total_max': round(subj_max, 2),
                    'grade': _grade_for(pct, scales) if any_marks else '',
                })
                total_obtained += subj_obtained
                total_max += subj_max

            co_rows = []
            for c in co_subjects:
                grade_val = ''
                for t in tests:  # tests in display order — last one with a grade wins (most recent)
                    m = marks_map.get((s.id, 'co_scholastic', c.id, t.id))
                    if m and m.grade:
                        grade_val = m.grade
                co_rows.append({'name': c.name, 'grade': grade_val})

            att = attendance_map.get(s.id, {'present': 0, 'total': 0})
            percentage = round(total_obtained / total_max * 100, 2) if total_max else 0

            cards.append({
                'student_id': s.id,
                'student_name': s.student_name,
                'admission_no': s.admission_no,
                'roll_no': s.roll_no,
                'date_of_birth': s.date_of_birth,
                'father_name': s.father_name,
                'mother_name': s.mother_name,
                'attendance_present': att['present'],
                'attendance_total': att['total'],
                'subjects': subject_rows,
                'co_scholastic': co_rows,
                'total_obtained': round(total_obtained, 2),
                'total_max': round(total_max, 2),
                'percentage': percentage,
                'overall_grade': _grade_for(percentage, scales),
                'remarks': remarks_map.get(s.id, ''),
            })

        return Response({
            'term': term,
            'class_name': class_master.class_name,
            'section_name': section_name,
            'session': sy,
            'school': {
                'name': school.school_name, 'address': school.address,
                'affiliation_board': school.affiliation_board, 'registration_no': school.registration_no,
                'logo': _img_url(school.logo),
            } if school else None,
            'signatures': {
                'principal': _img_url(principal_sig.processed_image or principal_sig.original_image) if principal_sig else None,
                'class_teacher': _img_url(class_teacher_sig.processed_image or class_teacher_sig.original_image) if class_teacher_sig else None,
                'class_teacher_name': teacher_staff.full_name if teacher_staff else '',
            },
            'grade_scale': GradeScaleSerializer(scales, many=True).data or [
                {'grade': g, 'min_percent': lo, 'max_percent': hi} for g, lo, hi in DEFAULT_GRADE_BANDS
            ],
            'students': cards,
        })


# ─────────────────────────────────────────────────────────────────────────────
# CCE — Grade Master (marks-based bands + direct grades, session-scoped)
# ─────────────────────────────────────────────────────────────────────────────
class GradeListCreateView(SessionScopedMixin, generics.ListCreateAPIView):
    serializer_class = GradeSerializer
    permission_classes = [IsSchoolAdmin]
    queryset = Grade.objects.all()

    def get_queryset(self):
        qs = super().get_queryset()
        grade_type = self.request.query_params.get('grade_type')
        if grade_type:
            qs = qs.filter(grade_type=grade_type)
        return qs


class GradeDetailView(SessionScopedMixin, generics.RetrieveUpdateDestroyAPIView):
    serializer_class = GradeSerializer
    permission_classes = [IsSchoolAdmin]
    queryset = Grade.objects.all()


# ─────────────────────────────────────────────────────────────────────────────
# CCE — Test Master (session-scoped)
# ─────────────────────────────────────────────────────────────────────────────
class TestListCreateView(SessionScopedMixin, generics.ListCreateAPIView):
    serializer_class = TestSerializer
    permission_classes = [IsSchoolAdmin]
    queryset = Test.objects.all()


class TestDetailView(SessionScopedMixin, generics.RetrieveUpdateDestroyAPIView):
    serializer_class = TestSerializer
    permission_classes = [IsSchoolAdmin]
    queryset = Test.objects.all()


class TestScheduleView(APIView):
    """Test Schedule master — every test for the session with the classes
    it's currently assigned to (each class implicitly covers all of its
    active sections for the session — see post()).

    GET  (no params) → every test with its assigned classes, for the list.
    POST { test_id, class_ids: [...] } → replace semantics for this one
         test: wipes its existing schedule and rebuilds it from class_ids
         (each class expanded to every active ClassSectionMaster row it
         has). class_ids: [] unassigns the test entirely — it then shows
         for NO class-section in Assign Subject & Test (strict filtering,
         see AssignSubjectTestView.get()) until scheduled again."""
    permission_classes = [IsSchoolAdmin]

    def get(self, request):
        sy = current_session_year()
        tests = Test.objects.filter(session=sy).order_by('display_order', 'id')
        result = []
        for t in tests:
            rows = (
                TestSchedule.objects.filter(test=t, session=sy)
                .select_related('class_id')
                .values('class_id_id', 'class_id__class_name')
                .distinct()
                .order_by('class_id__display_order', 'class_id_id')
            )
            result.append({
                'id': t.id,
                'name': t.name,
                'code': t.code,
                'classes': [
                    {'class_id': r['class_id_id'], 'class_name': r['class_id__class_name']}
                    for r in rows
                ],
            })
        return Response(result)

    def post(self, request):
        test_id = request.data.get('test_id')
        class_ids = request.data.get('class_ids', [])
        if not test_id:
            return Response({'detail': 'test_id is required.'}, status=400)
        sy = current_session_year()

        test = Test.objects.filter(id=test_id, session=sy).first()
        if test is None:
            return Response({'detail': 'Test not found.'}, status=404)

        TestSchedule.objects.filter(test=test, session=sy).delete()
        section_count = 0
        for class_id in class_ids:
            # section_master_id (not .id) — TestSchedule.sec_id now stores
            # the real SectionMaster id directly, not the ClassSectionMaster
            # join-row id.
            section_master_ids = ClassSectionMaster.objects.filter(
                class_master_id=class_id, status=True
            ).values_list('section_master_id', flat=True)
            for section_id in section_master_ids:
                TestSchedule.objects.get_or_create(
                    test=test, class_id_id=class_id, sec_id_id=section_id, session=sy,
                    defaults={'created_by': request.user.id},
                )
                section_count += 1

        return Response({
            'detail': f'Test schedule saved — {len(class_ids)} class(es), {section_count} section(s).',
        })


# ─────────────────────────────────────────────────────────────────────────────
# CCE — Co-Scholastic Subject Master (session-scoped; each activity is
# explicitly assigned to one or more class-sections — see CoScholasticAssignmentView)
# ─────────────────────────────────────────────────────────────────────────────
class CoScholasticSubjectListCreateView(SessionScopedMixin, generics.ListCreateAPIView):
    serializer_class = CoScholasticSubjectSerializer
    permission_classes = [IsSchoolAdmin]
    queryset = CoScholasticSubject.objects.all()

    def get_queryset(self):
        qs = super().get_queryset()
        if self.request.query_params.get('is_active'):
            qs = qs.filter(is_active=self.request.query_params['is_active'] in ('1', 'true', 'True'))
        return qs


class CoScholasticSubjectDetailView(SessionScopedMixin, generics.RetrieveUpdateDestroyAPIView):
    serializer_class = CoScholasticSubjectSerializer
    permission_classes = [IsSchoolAdmin]
    queryset = CoScholasticSubject.objects.all()


class CoScholasticAssignmentView(APIView):
    """One form to create (or reuse) an activity and assign it to a
    class's sections in a single action — editing an activity re-derives
    class_id/section_ids from its existing assignment, so unchecking a
    section here removes it.

    GET  (no params)  → every active master activity for the session, each
         with its current list of assigned class-sections (for display).
    POST { subject_id or name, class_id?, section_ids?: [...] }  →
         get-or-create the activity (by id or name), then — if class_id is
         given — replace that class's assigned sections with exactly
         section_ids (so [] unassigns the class entirely). Other classes'
         assignments and other activities are untouched."""
    permission_classes = [IsSchoolAdmin]

    def get(self, request):
        sy = current_session_year()
        # All activities (including inactive ones, so they can be re-activated
        # from the management list) — assignment filtering for the live
        # Assign Subject & Test grid is handled separately, in AssignSubjectTestView.
        activities = CoScholasticSubject.objects.filter(session=sy).order_by('display_order', 'id')
        result = []
        for a in activities:
            rows = (
                CoScholasticAssignment.objects.filter(co_scholastic_subject=a, session=sy)
                .select_related('class_id', 'sec_id')
                .values('class_id_id', 'class_id__class_name', 'sec_id_id', 'sec_id__section')
            )
            result.append({
                'id': a.id,
                'name': a.name,
                'display_order': a.display_order,
                'is_active': a.is_active,
                'assignments': [
                    {
                        'class_id': r['class_id_id'], 'class_name': r['class_id__class_name'],
                        'section_id': r['sec_id_id'], 'section_name': r['sec_id__section'],
                    } for r in rows
                ],
            })
        return Response(result)

    def post(self, request):
        subject_id = request.data.get('subject_id')
        name = (request.data.get('name') or '').strip()
        class_id = request.data.get('class_id')
        # Frontend checkboxes are built from ClassSectionMaster rows (still
        # class-scoped, still their own ids) — translate each to its real
        # SectionMaster id before use.
        raw_section_ids = request.data.get('section_ids', [])
        section_ids = [_resolve_section_master_id(sid, from_scope=False) for sid in raw_section_ids]
        section_ids = [sid for sid in section_ids if sid]
        if not (subject_id or name):
            return Response({'detail': 'subject_id or name is required.'}, status=400)
        sy = current_session_year()

        if subject_id:
            activity = CoScholasticSubject.objects.filter(id=subject_id, session=sy).first()
            if activity is None:
                return Response({'detail': 'Activity not found.'}, status=404)
        else:
            activity = CoScholasticSubject.objects.filter(name__iexact=name, session=sy).first()
            if activity is None:
                activity = CoScholasticSubject.objects.create(name=name, session=sy, is_active=True)

        if class_id:
            # Replace semantics, scoped to this one class — unassigns sections
            # not in section_ids (e.g. [] clears the class entirely), creates
            # missing ones. This activity's assignments to other classes, and
            # other activities' assignments, are left untouched.
            existing = CoScholasticAssignment.objects.filter(
                co_scholastic_subject=activity, class_id_id=class_id, session=sy
            )
            existing.exclude(sec_id__in=section_ids).delete()
            already = set(existing.values_list('sec_id', flat=True))
            for section_id in section_ids:
                if section_id not in already:
                    CoScholasticAssignment.objects.create(
                        co_scholastic_subject=activity, class_id_id=class_id, sec_id_id=section_id, session=sy,
                    )

        return Response({'detail': 'Saved.', 'id': activity.id, 'name': activity.name}, status=status.HTTP_201_CREATED)


# ─────────────────────────────────────────────────────────────────────────────
# CCE — Assign Subject & Test (grid: subjects × tests, mode per subject)
# ─────────────────────────────────────────────────────────────────────────────
class AssignSubjectTestView(APIView):
    """Grid configuration for one class-section.

    GET  ?class_id=&section_id=  → subjects (from timetable), tests (Test master),
                                   and saved assignments for the active session.
    POST { class_id, section_id, rows: [{subject_id, evaluation_mode,
           cells: [{test_id, max_marks}]}] }  → upserts the whole grid.
    """
    permission_classes = [IsSchoolAdmin]

    def get(self, request):
        p = request.query_params
        class_id, raw_section_id = p.get('class_id'), p.get('section_id')
        if not (class_id and raw_section_id):
            return Response({'detail': 'class_id and section_id are required.'}, status=400)
        sy = current_session_year()
        # Every table here (Timetable.sec_id, TestSchedule, SubjectAssignment,
        # CoScholasticAssignment) stores the real SectionMaster id directly,
        # so the incoming ClassSectionMaster id is resolved once, up front.
        section_id = _resolve_section_master_id(raw_section_id, from_scope=False)

        # Subjects actively used in the timetable for this class-section.
        subject_ids = (
            Timetable.objects
            .filter(class_id=class_id, sec_id__id=section_id, session=sy, subject__isnull=False)
            .values_list('subject_id', flat=True)
            .distinct()
        )
        subjects = list(
            Subject.objects.filter(id__in=subject_ids, session=sy).order_by('name').values('id', 'name')
        )

        # Strict: a test only shows for a class-section once it's been
        # explicitly scheduled to it via the Test Schedule master.
        tests = list(
            Test.objects.filter(session=sy, schedules__sec_id=section_id)
            .order_by('display_order', 'id')
            .values('id', 'name', 'code')
            .distinct()
        )

        assignments = []
        qs = (
            SubjectAssignment.objects
            .filter(class_id=class_id, sec_id=section_id, session=sy)
            .prefetch_related('test_marks')
        )
        for a in qs:
            cells = {tm.test_id: (float(tm.max_marks) if tm.max_marks is not None else None) for tm in a.test_marks.all()}
            assignments.append({
                'subject_id': a.subject_id,
                'evaluation_mode': a.evaluation_mode,
                'is_co_scholastic': a.is_co_scholastic,
                'cells': cells,
            })

        # Master co-scholastic activities — only those assigned to this
        # class-section (see CoScholasticAssignmentView).
        co_scholastic_master = list(
            CoScholasticSubject.objects.filter(
                session=sy, is_active=True,
                assignments__class_id=class_id, assignments__sec_id=section_id,
            )
            .order_by('display_order', 'id')
            .values('id', 'name')
            .distinct()
        )

        return Response({
            'subjects': subjects,
            'tests': tests,
            'assignments': assignments,
            'co_scholastic_master': co_scholastic_master,
        })

    def post(self, request):
        data = request.data
        class_id, section_id = data.get('class_id'), data.get('section_id')
        section_id = _resolve_section_master_id(section_id, from_scope=False)
        rows = data.get('rows', [])
        if not (class_id and section_id):
            return Response({'detail': 'class_id and section_id are required.'}, status=400)
        sy = current_session_year()

        valid_modes = {'marks', 'marks_grade', 'direct'}
        saved = 0
        for row in rows:
            subject_id = row.get('subject_id')
            is_co = bool(row.get('is_co_scholastic'))
            # A subject moved to co-scholastic is always Direct Grade.
            mode = 'direct' if is_co else row.get('evaluation_mode', 'marks')
            if not subject_id or mode not in valid_modes:
                continue

            assignment, _ = SubjectAssignment.objects.update_or_create(
                class_id_id=class_id, sec_id_id=section_id,
                subject_id=subject_id, session=sy,
                defaults={'evaluation_mode': mode, 'is_co_scholastic': is_co},
            )

            if is_co or mode == 'direct':
                # No marks for co-scholastic / direct-grade subjects.
                assignment.test_marks.all().delete()
            else:
                for cell in row.get('cells', []):
                    test_id = cell.get('test_id')
                    if not test_id:
                        continue
                    mm = cell.get('max_marks')
                    SubjectTestMark.objects.update_or_create(
                        assignment=assignment, test_id=test_id,
                        defaults={'max_marks': mm if mm not in ('', None) else None},
                    )
            saved += 1

        return Response({'detail': f'{saved} subject assignment(s) saved.', 'count': saved})


# ── Date Sheet & Academic Notices (CRUD) ───────────────────────────

class DateSheetListCreateView(SessionScopedMixin, generics.ListCreateAPIView):
    serializer_class = DateSheetSerializer
    permission_classes = [IsSchoolAdmin]
    queryset = DateSheet.objects.all()

    def get_queryset(self):
        qs = super().get_queryset()
        p = self.request.query_params
        if p.get('class_name'):
            qs = qs.filter(class_name=p['class_name'])
        if p.get('section_name'):
            qs = qs.filter(section_name=p['section_name'])
        if p.get('subject'):
            qs = qs.filter(subject=p['subject'])
        if p.get('test'):
            qs = qs.filter(test=p['test'])
        if p.get('from_date') and p.get('to_date'):
            qs = qs.filter(exam_date__range=[p['from_date'], p['to_date']])
        if p.get('search'):
            q = p['search']
            qs = qs.filter(Q(subject__icontains=q) | Q(test__icontains=q) |
                           Q(class_name__icontains=q) | Q(syllabus__icontains=q))
        return qs


class DateSheetDetailView(SessionScopedMixin, generics.RetrieveUpdateDestroyAPIView):
    serializer_class = DateSheetSerializer
    permission_classes = [IsSchoolAdmin]
    queryset = DateSheet.objects.all()


class StudentDateSheetView(SessionScopedMixin, generics.ListAPIView):
    """Student App: view-only date sheet for the student's own class (+ any
    row posted with a blank section_name, meaning "whole class") — same
    DateSheet rows the Admin Panel's Date Sheet page manages, read live off
    the same table. No create/edit/delete here."""
    serializer_class = DateSheetSerializer
    permission_classes = [IsStudent]
    queryset = DateSheet.objects.all().order_by('exam_date')

    def get_queryset(self):
        qs = super().get_queryset()
        scope, err = _student_scope_or_error(self.request)
        if err:
            return qs.none()
        if scope:
            qs = qs.filter(class_name=scope['class_name']).filter(
                Q(section_name=scope['section_name']) | Q(section_name='')
            )
        return qs


def _resolve_class_section_ids(class_name, section_name):
    """class_name is the display text (e.g. 'V'), section_name likewise
    (e.g. 'A') or '' for whole-class. Returns (class_id, section_id) —
    section_id is a real **SectionMaster** id (matches StudentNotice/
    Homework's sec_id field), None for whole-class or an unresolvable
    section. ClassSectionMaster is used only to confirm this section
    genuinely exists under this class."""
    from apps.students.models import ClassMaster as _CM, ClassSectionMaster as _CSM
    class_obj = _CM.objects.filter(class_name=class_name).first()
    class_id = class_obj.id if class_obj else None
    section_id = None
    if class_id and section_name:
        sec_obj = _CSM.objects.filter(class_master_id=class_id, section_master__section=section_name).first()
        section_id = sec_obj.section_master_id if sec_obj else None
    return class_id, section_id


def _notice_roster(class_id, section_name):
    """Active student ids for a class (+ optional section) — section_name is
    a display string (e.g. "A"), so still resolved per-student via
    resolve_student_class_section rather than a direct field lookup."""
    if not class_id:
        return []
    candidates = Student.objects.filter(class_id=class_id, is_shown='YES')
    ids = []
    for s in candidates:
        _, sec = resolve_student_class_section(s)
        if section_name and sec != section_name:
            continue
        ids.append(s.id)
    return ids


class StudentNoticeListCreateView(SessionScopedMixin, generics.ListCreateAPIView):
    """Admin/staff can post & browse notices for any class. A teacher (Teacher
    App) is restricted to their own Class Teacher assignment — both for what
    they can post a notice as, and what they see in the list.

    Storage: one StudentNotice row per (notice, targeted student) — posting
    to a class of 30 creates 30 rows, each with its own stu_id, and no
    grouping id linking them (a deliberate simplification — list/edit/
    delete all operate per-row; the Admin Panel/Teacher App will show one
    row per targeted student). The Student App reads via a plain
    `filter(stu_id=me)`, no class/section matching at all."""
    serializer_class = StudentNoticeSerializer
    permission_classes = [IsSchoolStaff]
    parser_classes = [MultiPartParser, FormParser, JSONParser]
    queryset = StudentNotice.objects.all()

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        v = serializer.validated_data

        sy = current_session_year() or ''

        scope, err = _teacher_scope_or_error(request)
        if err:
            return err
        if scope:
            # A teacher can only ever post for their own class-section —
            # whatever class_name/section_name the client sent is ignored.
            section_name = scope['section_name']
            class_id, section_id = scope['class_id'], scope['section_id']
        else:
            class_name = (request.data.get('class_name') or '').strip()
            section_name = (request.data.get('section_name') or '').strip()
            class_id, section_id = _resolve_class_section_ids(class_name, section_name)

        if not class_id:
            return Response({'detail': 'Could not resolve the selected class.'}, status=status.HTTP_400_BAD_REQUEST)

        student_ids = _notice_roster(class_id, section_name)
        if not student_ids:
            return Response({'detail': 'No active students found for the selected class/section.'}, status=status.HTTP_400_BAD_REQUEST)

        common = dict(
            notice_date=v['notice_date'], class_id=class_id, sec_id=section_id,
            sender=request.user.id, sender_type=('teacher' if scope else 'admin'),
            heading=v['heading'], message=v.get('message', ''), session=sy,
        )
        first = StudentNotice.objects.create(stu_id=student_ids[0], attachment=v.get('attachment'), **common)
        # Reuse the already-saved file's storage path for the rest of the
        # fan-out instead of re-uploading the same file N times.
        rest = [
            StudentNotice(stu_id=sid, attachment=(first.attachment.name if first.attachment else None), **common)
            for sid in student_ids[1:]
        ]
        if rest:
            StudentNotice.objects.bulk_create(rest)

        out = self.get_serializer(first)
        headers = self.get_success_headers(out.data)
        return Response(out.data, status=status.HTTP_201_CREATED, headers=headers)

    def get_queryset(self):
        qs = super().get_queryset()
        p = self.request.query_params
        scope, err = _teacher_scope_or_error(self.request)
        if err:
            return qs.none()
        if scope:
            # A teacher only ever sees notices for their own class-section —
            # plus whole-class notices (blank sec_id = every section).
            qs = qs.filter(class_id=scope['class_id']).filter(
                Q(sec_id=scope['section_id']) | Q(sec_id__isnull=True)
            )
        else:
            if p.get('class_id'):
                qs = qs.filter(class_id=p['class_id'])
            if p.get('section_id'):
                qs = qs.filter(sec_id=_resolve_section_master_id(p['section_id'], from_scope=False))
        if p.get('search'):
            q = p['search']
            qs = qs.filter(Q(heading__icontains=q) | Q(message__icontains=q))
        return qs


class StudentNoticeDetailView(SessionScopedMixin, generics.RetrieveUpdateDestroyAPIView):
    """Retrieve/update/delete a single per-student notice row by its own pk
    — no cross-row grouping, so this only ever affects that one row."""
    serializer_class = StudentNoticeSerializer
    permission_classes = [IsSchoolStaff]
    parser_classes = [MultiPartParser, FormParser, JSONParser]
    queryset = StudentNotice.objects.all()

    def get_queryset(self):
        qs = super().get_queryset()
        scope, err = _teacher_scope_or_error(self.request)
        if err:
            return qs.none()
        if scope:
            # A notice outside the teacher's own class-section simply doesn't
            # exist as far as they're concerned (404, not 403).
            qs = qs.filter(class_id=scope['class_id']).filter(
                Q(sec_id=scope['section_id']) | Q(sec_id__isnull=True)
            )
        return qs


class StudentNoticeBulkDeleteView(APIView):
    """Admin Panel: delete multiple notice rows at once (checkbox selection
    in the list view). Each row is still its own independent notice — this
    just batches the DELETE requests server-side instead of the client
    firing one per selected row. Same class-section scoping as
    StudentNoticeDetailView, so a teacher can only ever bulk-delete rows
    within their own class-section."""
    permission_classes = [IsSchoolStaff]

    def post(self, request):
        ids = request.data.get('ids') or []
        if not isinstance(ids, list) or not ids:
            return Response({'detail': 'ids (a non-empty list) is required.'}, status=status.HTTP_400_BAD_REQUEST)

        qs = StudentNotice.objects.filter(id__in=ids)
        scope, err = _teacher_scope_or_error(request)
        if err:
            return err
        if scope:
            qs = qs.filter(class_id=scope['class_id']).filter(
                Q(sec_id=scope['section_id']) | Q(sec_id__isnull=True)
            )
        count = qs.count()
        qs.delete()
        return Response({'detail': f'{count} notice(s) deleted.', 'count': count})


def _student_scope_or_error(request):
    """Student App: a student's own resolved class/section — used by
    StudentDateSheetView (Date Sheet is still class/section-matched, unlike
    Student Notice which now filters by stu_id directly, see
    StudentNoticeViewOnlyView below). Returns ({'class_name','section_name'},
    None) for a student with a resolvable class/section, or (None, <403>) if
    their Student record can't be found. Non-student requests get
    (None, None) — unrestricted."""
    if not getattr(request.user, 'is_student', False):
        return None, None
    student = Student.objects.filter(id=request.user.student_id, is_shown='YES').first()
    if not student:
        return None, Response({'detail': 'Student record not found.'}, status=status.HTTP_403_FORBIDDEN)
    class_name, section_name = resolve_student_class_section(student)
    return {'class_name': class_name, 'section_name': section_name}, None


class StudentNoticeViewOnlyView(generics.ListAPIView):
    """Student App: view-only list of notices for the logged-in student —
    filtered directly by stu_id (set at fan-out time in
    StudentNoticeListCreateView.create), no class/section matching needed
    here at all. No create/edit/delete here."""
    serializer_class = StudentNoticeSerializer
    permission_classes = [IsStudent]

    def get_queryset(self):
        return StudentNotice.objects.filter(stu_id=self.request.user.student_id)


def _staff_notice_roster(department_name):
    """Active staff ids for a department, or every active staff member if
    department_name is blank ("All Departments") — same fan-out-roster
    shape as StudentNotice's _notice_roster."""
    from apps.staff.models import Staff
    qs = Staff.objects.filter(status='active')
    if department_name:
        qs = qs.filter(department__name=department_name)
    return list(qs.values_list('id', flat=True))


class StaffNoticeListCreateView(SessionScopedMixin, generics.ListCreateAPIView):
    """Admin posts notices for any department (creation is admin-only — see
    get_permissions). Teacher App gets read-only access to their own rows.

    Storage: one StaffNotice row per (notice, targeted staff member) — same
    fan-out design as StudentNotice, no batch grouping, no department text
    stored (resolved live via department_display on the serializer). The
    Teacher App reads via a plain `filter(staff_id=me)`."""
    serializer_class = StaffNoticeSerializer
    parser_classes = [MultiPartParser, FormParser, JSONParser]
    queryset = StaffNotice.objects.all()

    def get_permissions(self):
        if self.request.method == 'POST':
            return [IsSchoolAdmin()]
        return [IsSchoolStaff()]

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        v = serializer.validated_data

        sy = current_session_year() or ''
        department_name = (request.data.get('department') or '').strip()
        staff_ids = _staff_notice_roster(department_name)
        if not staff_ids:
            return Response({'detail': 'No active staff found for the selected department.'}, status=status.HTTP_400_BAD_REQUEST)

        common = dict(
            notice_date=v['notice_date'], sender=request.user.id,
            heading=v['heading'], message=v.get('message', ''), session=sy,
        )
        first = StaffNotice.objects.create(staff_id=staff_ids[0], attachment=v.get('attachment'), **common)
        rest = [
            StaffNotice(staff_id=sid, attachment=(first.attachment.name if first.attachment else None), **common)
            for sid in staff_ids[1:]
        ]
        if rest:
            StaffNotice.objects.bulk_create(rest)

        out = self.get_serializer(first)
        headers = self.get_success_headers(out.data)
        return Response(out.data, status=status.HTTP_201_CREATED, headers=headers)

    def get_queryset(self):
        qs = super().get_queryset()
        p = self.request.query_params
        if getattr(self.request.user, 'is_teacher', False):
            qs = qs.filter(staff_id=self.request.user.staff_id)
        elif p.get('department'):
            qs = qs.filter(staff_id__in=_staff_notice_roster(p['department']))
        if p.get('search'):
            q = p['search']
            qs = qs.filter(Q(heading__icontains=q) | Q(message__icontains=q))
        return qs


class StaffNoticeDetailView(SessionScopedMixin, generics.RetrieveUpdateDestroyAPIView):
    """Retrieve/update/delete a single per-staff notice row by its own pk —
    no cross-row grouping, so this only ever affects that one row."""
    serializer_class = StaffNoticeSerializer
    parser_classes = [MultiPartParser, FormParser, JSONParser]
    queryset = StaffNotice.objects.all()

    def get_permissions(self):
        if self.request.method == 'GET':
            return [IsSchoolStaff()]
        return [IsSchoolAdmin()]

    def get_queryset(self):
        qs = super().get_queryset()
        if getattr(self.request.user, 'is_teacher', False):
            # A notice not addressed to this teacher simply doesn't exist
            # as far as they're concerned (404, not 403).
            qs = qs.filter(staff_id=self.request.user.staff_id)
        return qs


# ── Homework ───────────────────────────────────────────────────────

class HomeworkSubjectsView(APIView):
    """Distinct subjects assigned to a class+section in the timetable
    (active session). Timetable.sec_id stores real SectionMaster ids
    directly, so a teacher-scope section_id (already a SectionMaster id)
    is used as-is, while the admin/query-param path's ClassSectionMaster
    id is resolved first."""
    permission_classes = [IsSchoolStaff]

    def get(self, request):
        scope, err = _teacher_scope_or_error(request)
        if err:
            return err
        class_id = scope['class_id'] if scope else request.query_params.get('class_id')
        section_id = scope['section_id'] if scope else request.query_params.get('section_id')
        section_id = _resolve_section_master_id(section_id, from_scope=bool(scope))
        if not class_id:
            return Response({'detail': 'class_id is required.'}, status=400)
        qs = Timetable.objects.filter(class_id=class_id, subject__isnull=False)
        if section_id:
            qs = qs.filter(sec_id__id=section_id)
        sy = current_session_year()
        if sy:
            qs = qs.filter(session=sy)
        if scope:
            # A teacher only ever sees the subjects they're assigned to teach
            # (Staff.subjects) — same restriction as Marks Feeding.
            qs = qs.filter(subject_id__in=scope['subject_ids'])
        # {id, name} — id is the real Subject id, used when actually
        # creating homework (Homework.subject_id); name is just for
        # display. Distinct by id since two different Subject rows could
        # theoretically share the same name.
        seen = {}
        for sid, sname in qs.values_list('subject_id', 'subject__name'):
            if sid not in seen and sname:
                seen[sid] = sname
        subjects = sorted(({'id': sid, 'name': sname} for sid, sname in seen.items()), key=lambda x: x['name'])
        return Response(subjects)


class HomeworkStudentsView(APIView):
    """Students of a class+section, read from the student table. class_id =
    ClassMaster id; section_name = display section (e.g. 'A')."""
    permission_classes = [IsSchoolStaff]

    def get(self, request):
        scope, err = _teacher_scope_or_error(request)
        if err:
            return err
        class_id = scope['class_id'] if scope else request.query_params.get('class_id')
        section_name = scope['section_name'] if scope else (request.query_params.get('section_name') or '').strip()
        if not class_id:
            return Response({'detail': 'class_id is required.'}, status=400)
        # is_shown='YES' — a student who has left (e.g. TC issued) showing
        # up in this roster caused a real bug: BulkStudentAttendanceView's
        # teacher-roster validation uses _notice_roster, which already
        # excludes inactive students, so an inactive student picked from
        # this (previously unfiltered) roster would silently vanish from
        # the save with no error. Matching the filter here is the actual
        # fix — the picker should never offer a student that can't
        # actually be targeted.
        students = Student.objects.filter(class_id=class_id, is_shown='YES')
        result = []
        for s in students:
            _, sec = resolve_student_class_section(s)
            if section_name and str(sec) != section_name:
                continue
            result.append({'id': s.id, 'student_name': s.student_name, 'admission_no': s.admission_no})
        result.sort(key=lambda x: (x['admission_no'] or '', x['student_name'] or ''))
        return Response(result)


class HomeworkListView(SessionScopedMixin, generics.ListAPIView):
    """Homework report list — filter by date / class / section."""
    serializer_class = HomeworkSerializer
    permission_classes = [IsSchoolStaff]
    queryset = Homework.objects.prefetch_related('assigned_students').all()

    def get_queryset(self):
        qs = super().get_queryset()
        p = self.request.query_params
        scope, err = _teacher_scope_or_error(self.request)
        if err:
            # DRF's ListAPIView has no clean way to short-circuit get_queryset
            # with a custom response, so fail closed to an empty queryset —
            # a teacher with no Class Teacher assignment simply sees nothing.
            return qs.none()
        if scope:
            # Ignore whatever class_id/section_id the client sent — a
            # teacher only ever sees their own class-section's homework.
            qs = qs.filter(class_id=scope['class_id'], sec_id=scope['section_id'])
        else:
            if p.get('class_id'):
                qs = qs.filter(class_id=p['class_id'])
            if p.get('section_id'):
                # request-supplied section_id is a ClassSectionMaster id
                # (the frontend's class-scoped dropdown) — translate before
                # filtering on sec_id, which now stores SectionMaster ids.
                qs = qs.filter(sec_id=_resolve_section_master_id(p['section_id'], from_scope=False))
        if p.get('date'):
            qs = qs.filter(homework_date=p['date'])
        if p.get('subject_id'):
            qs = qs.filter(subject_id=p['subject_id'])
        return qs


class HomeworkCreateView(APIView):
    """Create homework for a class+section — one row per subject that has any
    content, each linked to the selected students. Multipart:
      homework_date, class_name, section_name  (input only — resolved to
        real class_id/section_id server-side, not stored as text)
      student_ids  : JSON list of {id, student_name, admission_no} (or ids)
      subjects     : JSON list of {subject, description, link}
      file_<i>     : optional file for subjects[i]
    """
    permission_classes = [IsSchoolStaff]
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def post(self, request):
        import json
        scope, err = _teacher_scope_or_error(request)
        if err:
            return err
        data = request.data
        homework_date = data.get('homework_date')
        # A teacher can never write homework for any class-section but their
        # own — whatever class_name/section_name the client sent is ignored.
        if scope:
            class_id, section_id = scope['class_id'], scope['section_id']
        else:
            class_name = (data.get('class_name') or '').strip()
            section_name = (data.get('section_name') or '').strip()
            class_id, section_id = _resolve_class_section_ids(class_name, section_name)
        if not (homework_date and class_id):
            return Response({'detail': 'homework_date and class_name are required.'}, status=400)

        try:
            students = json.loads(data.get('student_ids') or '[]')
            subjects = json.loads(data.get('subjects') or '[]')
        except (ValueError, TypeError):
            return Response({'detail': 'student_ids and subjects must be valid JSON.'}, status=400)

        # Normalise students -> list of dicts.
        norm_students = []
        for st in students:
            if isinstance(st, dict):
                norm_students.append({'stu_id': st.get('id') or st.get('stu_id') or st.get('student_id'),
                                      'student_name': st.get('student_name', ''),
                                      'admission_no': st.get('admission_no', '')})
            else:
                norm_students.append({'stu_id': st, 'student_name': '', 'admission_no': ''})
        norm_students = [s for s in norm_students if s['stu_id'] is not None]
        if not norm_students:
            return Response({'detail': 'Select at least one student.'}, status=400)

        sy = current_session_year() or ''
        sender_type = 'teacher' if scope else 'admin'
        created = 0
        for i, subj in enumerate(subjects):
            subject_id = subj.get('subject_id') or subj.get('id')
            desc = (subj.get('description') or '').strip()
            link = (subj.get('link') or '').strip()
            f = request.FILES.get(f'file_{i}')
            # skip subjects with no content at all
            if not subject_id or (not desc and not link and not f):
                continue
            hw = Homework.objects.create(
                homework_date=homework_date, class_id=class_id, sec_id=section_id,
                sender=request.user.id, sender_type=sender_type,
                subject_id=subject_id, description=desc, link=link, file=f, session=sy,
            )
            HomeworkStudent.objects.bulk_create([
                HomeworkStudent(homework=hw, stu_id=s['stu_id'],
                                student_name=s['student_name'], admission_no=s['admission_no'])
                for s in norm_students
            ])
            created += 1

        if created == 0:
            return Response({'detail': 'Add homework for at least one subject.'}, status=400)
        return Response({'detail': f'Homework saved for {created} subject(s).', 'count': created},
                        status=status.HTTP_201_CREATED)


class HomeworkDetailView(SessionScopedMixin, generics.RetrieveUpdateDestroyAPIView):
    serializer_class = HomeworkSerializer
    permission_classes = [IsSchoolStaff]
    parser_classes = [MultiPartParser, FormParser, JSONParser]
    queryset = Homework.objects.prefetch_related('assigned_students').all()

    def get_queryset(self):
        qs = super().get_queryset()
        scope, err = _teacher_scope_or_error(self.request)
        if err:
            return qs.none()
        if scope:
            # A homework row outside the teacher's own class-section simply
            # doesn't exist as far as they're concerned (404, not 403) —
            # they can't view/edit/delete it either way.
            qs = qs.filter(class_id=scope['class_id'], sec_id=scope['section_id'])
        return qs


class MyHomeworkView(generics.ListAPIView):
    """Student App: view-only list of the logged-in student's own homework —
    filtered directly by stu_id on HomeworkStudent, no class/section
    matching needed (same convention as StudentNoticeViewOnlyView)."""
    serializer_class = MyHomeworkSerializer
    permission_classes = [IsStudent]

    def get_queryset(self):
        return (
            HomeworkStudent.objects
            .filter(stu_id=self.request.user.student_id)
            .select_related('homework')
            .order_by('-homework__homework_date', '-id')
        )


# ── Study Material (Chapters + Materials) ──────────────────────────

class ChapterListCreateView(SessionScopedMixin, generics.ListCreateAPIView):
    serializer_class = ChapterSerializer
    permission_classes = [IsSchoolAdmin]
    queryset = Chapter.objects.all()

    def get_queryset(self):
        qs = super().get_queryset()
        p = self.request.query_params
        if p.get('class_name'):
            qs = qs.filter(class_name=p['class_name'])
        if p.get('subject'):
            qs = qs.filter(subject=p['subject'])
        if p.get('search'):
            q = p['search']
            qs = qs.filter(Q(name__icontains=q) | Q(subject__icontains=q) | Q(class_name__icontains=q))
        return qs


class ChapterDetailView(SessionScopedMixin, generics.RetrieveUpdateDestroyAPIView):
    serializer_class = ChapterSerializer
    permission_classes = [IsSchoolAdmin]
    queryset = Chapter.objects.all()


class StudyMaterialListCreateView(SessionScopedMixin, generics.ListCreateAPIView):
    serializer_class = StudyMaterialSerializer
    permission_classes = [IsSchoolAdmin]
    parser_classes = [MultiPartParser, FormParser, JSONParser]
    queryset = StudyMaterial.objects.select_related('chapter').all()

    def get_queryset(self):
        qs = super().get_queryset()
        p = self.request.query_params
        if p.get('class_name'):
            qs = qs.filter(class_name=p['class_name'])
        if p.get('subject'):
            qs = qs.filter(subject=p['subject'])
        if p.get('chapter'):
            qs = qs.filter(chapter_id=p['chapter'])
        if p.get('status'):
            qs = qs.filter(status=p['status'])
        if p.get('search'):
            q = p['search']
            qs = qs.filter(Q(title__icontains=q) | Q(description__icontains=q) | Q(notes__icontains=q))
        return qs

    def perform_create(self, serializer):
        chapter = serializer.validated_data.get('chapter')
        sy = current_session_year() or ''
        serializer.save(
            class_name=chapter.class_name if chapter else '',
            subject=chapter.subject if chapter else '',
            session=sy,
        )


class StudyMaterialDetailView(SessionScopedMixin, generics.RetrieveUpdateDestroyAPIView):
    serializer_class = StudyMaterialSerializer
    permission_classes = [IsSchoolAdmin]
    parser_classes = [MultiPartParser, FormParser, JSONParser]
    queryset = StudyMaterial.objects.select_related('chapter').all()

    def perform_update(self, serializer):
        chapter = serializer.validated_data.get('chapter', serializer.instance.chapter)
        serializer.save(class_name=chapter.class_name, subject=chapter.subject)


# ── Newsfeed ────────────────────────────────────────────────────────

def _infer_file_type(uploaded_file):
    """file_type is inferred server-side (content-type first, extension as a
    fallback for browsers that send a generic octet-stream) — never trusted
    from the client, so the Student/Teacher App can't be tricked into
    rendering e.g. a renamed .exe as an inline image."""
    content_type = (getattr(uploaded_file, 'content_type', '') or '').lower()
    name = (uploaded_file.name or '').lower()
    if content_type.startswith('image/') or name.endswith(('.png', '.jpg', '.jpeg', '.gif', '.webp', '.bmp')):
        return 'image'
    if content_type.startswith('video/') or name.endswith(('.mp4', '.mov', '.avi', '.webm', '.mkv', '.3gp')):
        return 'video'
    return 'document'


def _newsfeed_roster(class_id, section_id):
    """Active student ids for one Newsfeed target — section_id is a
    **SectionMaster** id (or None for "whole class"), resolved to a display
    section name first, then handed to _notice_roster (the same
    class_name-is-an-id / per-student section resolution used by Homework/
    StudentNotice). Callers must resolve any incoming ClassSectionMaster id
    to a SectionMaster id first (see _resolve_section_master_id)."""
    section_name = None
    if section_id:
        section_master = SectionMaster.objects.filter(id=section_id).first()
        section_name = section_master.section if section_master else None
    return _notice_roster(class_id, section_name)


class NewsfeedClassSectionsView(APIView):
    """Admin Panel only — powers the multi-class/multi-section picker on
    Create Newsfeed. A teacher never needs this: their post always targets
    their own single class-section, forced server-side (same as Homework/
    Student Notice), so the Teacher App never calls this endpoint."""
    permission_classes = [IsSchoolStaff]

    def get(self, request):
        from apps.students.models import ClassMaster, ClassSectionMaster
        result = []
        for c in ClassMaster.objects.filter(status=True).order_by('display_order', 'class_name'):
            sections = ClassSectionMaster.objects.filter(class_master_id=c.id, status=True).select_related('section_master')
            result.append({
                'class_id': c.id,
                'class_name': c.class_name,
                'sections': [{'section_id': s.id, 'section_name': s.section_name} for s in sections],
            })
        return Response(result)


class NewsfeedListCreateView(SessionScopedMixin, generics.ListCreateAPIView):
    """Admin Panel: post to any number of class-sections at once, browse all
    posts. Teacher App: restricted to their own class-section, both for
    posting and for what shows up in the list — same _teacher_scope_or_error
    pattern as Homework/Student Notice.

    Storage: one Newsfeed row per post (not per student, unlike
    StudentNotice) — NewsfeedTarget records which class-section(s) were
    picked, NewsfeedStudent fans out to the actual stu_id roster so the
    Student App's read path is a plain filter(stu_id=me)."""
    serializer_class = NewsfeedSerializer
    permission_classes = [IsSchoolStaff]
    parser_classes = [MultiPartParser, FormParser, JSONParser]
    queryset = Newsfeed.objects.prefetch_related('targets', 'attachments', 'likes', 'comments').all()

    def create(self, request, *args, **kwargs):
        import json
        data = request.data
        title = (data.get('title') or '').strip()
        if not title:
            return Response({'detail': 'Title is required.'}, status=status.HTTP_400_BAD_REQUEST)
        description = data.get('description', '')
        post_status = data.get('status') or 'published'
        if post_status not in ('draft', 'published'):
            return Response({'detail': 'Invalid status.'}, status=status.HTTP_400_BAD_REQUEST)
        sy = current_session_year() or ''

        scope, err = _teacher_scope_or_error(request)
        if err:
            return err
        if scope:
            # A teacher can only ever post to their own class-section —
            # whatever targets the client sent is ignored.
            targets_in = [{'class_id': scope['class_id'], 'section_id': scope['section_id']}]
        else:
            try:
                targets_in = json.loads(data.get('targets') or '[]')
            except (ValueError, TypeError):
                return Response({'detail': 'targets must be valid JSON.'}, status=status.HTTP_400_BAD_REQUEST)
        targets_in = [t for t in targets_in if isinstance(t, dict) and t.get('class_id')]
        if not targets_in:
            return Response({'detail': 'Select at least one class/section.'}, status=status.HTTP_400_BAD_REQUEST)

        # A scope-derived target's section_id is already a SectionMaster id;
        # an admin-supplied target's section_id is still a ClassSectionMaster
        # id (the picker is built from NewsfeedClassSectionsView, which
        # enumerates ClassSectionMaster rows) — normalize both to
        # SectionMaster ids once, here, before either roster lookup or
        # NewsfeedTarget storage touches them.
        if not scope:
            for t in targets_in:
                t['section_id'] = _resolve_section_master_id(t.get('section_id'), from_scope=False)

        student_ids = set()
        for t in targets_in:
            student_ids.update(_newsfeed_roster(t['class_id'], t.get('section_id')))
        if not student_ids:
            return Response({'detail': 'No active students found for the selected class(es)/section(s).'},
                             status=status.HTTP_400_BAD_REQUEST)

        newsfeed = Newsfeed.objects.create(
            title=title, description=description, status=post_status,
            sender=request.user.id, sender_type=('teacher' if scope else 'admin'), session=sy,
        )
        NewsfeedTarget.objects.bulk_create([
            NewsfeedTarget(newsfeed=newsfeed, class_id=t['class_id'], sec_id=t.get('section_id') or None)
            for t in targets_in
        ])
        NewsfeedStudent.objects.bulk_create([
            NewsfeedStudent(newsfeed=newsfeed, stu_id=sid) for sid in student_ids
        ])
        for f in request.FILES.getlist('attachments'):
            NewsfeedAttachment.objects.create(
                newsfeed=newsfeed, file=f, file_type=_infer_file_type(f), original_name=f.name,
            )

        out = self.get_serializer(newsfeed)
        headers = self.get_success_headers(out.data)
        return Response(out.data, status=status.HTTP_201_CREATED, headers=headers)

    def get_queryset(self):
        qs = super().get_queryset()
        p = self.request.query_params
        scope, err = _teacher_scope_or_error(self.request)
        if err:
            return qs.none()
        if scope:
            qs = qs.filter(targets__class_id=scope['class_id']).filter(
                Q(targets__sec_id=scope['section_id']) | Q(targets__sec_id__isnull=True)
            ).distinct()
        else:
            if p.get('status'):
                qs = qs.filter(status=p['status'])
            if p.get('class_id'):
                qs = qs.filter(targets__class_id=p['class_id']).distinct()
            if p.get('search'):
                q = p['search']
                qs = qs.filter(Q(title__icontains=q) | Q(description__icontains=q))
        return qs


class NewsfeedDetailView(SessionScopedMixin, generics.RetrieveUpdateDestroyAPIView):
    """Retrieve/update (title/description/status only — targets/attachments
    are read-only on the serializer, so re-picking classes or attachments
    isn't supported via PATCH, same as this codebase's other multipart
    detail views) /delete a single post."""
    serializer_class = NewsfeedSerializer
    permission_classes = [IsSchoolStaff]
    parser_classes = [MultiPartParser, FormParser, JSONParser]
    queryset = Newsfeed.objects.prefetch_related('targets', 'attachments', 'likes', 'comments').all()

    def get_queryset(self):
        qs = super().get_queryset()
        scope, err = _teacher_scope_or_error(self.request)
        if err:
            return qs.none()
        if scope:
            # A post outside the teacher's own class-section simply doesn't
            # exist as far as they're concerned (404, not 403).
            qs = qs.filter(targets__class_id=scope['class_id']).filter(
                Q(targets__sec_id=scope['section_id']) | Q(targets__sec_id__isnull=True)
            ).distinct()
        return qs


class NewsfeedLikesView(APIView):
    """Admin Panel / Teacher App: who liked a post — student names, not just
    a count. Same class-section visibility gate as comments."""
    permission_classes = [IsSchoolStaff]

    def get(self, request, pk):
        newsfeed = Newsfeed.objects.filter(pk=pk).first()
        if not newsfeed:
            return Response({'detail': 'Not found.'}, status=status.HTTP_404_NOT_FOUND)
        err = _newsfeed_visible_or_error(request, newsfeed)
        if err:
            return err
        likes = newsfeed.likes.order_by('-created_at')
        students = {s.id: s for s in Student.objects.filter(id__in=[l.stu_id for l in likes])}
        result = [
            {
                'stu_id': l.stu_id,
                'student_name': students[l.stu_id].student_name if l.stu_id in students else '',
                'admission_no': students[l.stu_id].admission_no if l.stu_id in students else '',
                'liked_at': l.created_at,
            }
            for l in likes
        ]
        return Response(NewsfeedLikeSerializer(result, many=True).data)


def _newsfeed_visible_or_error(request, newsfeed):
    """Shared visibility gate for a single post's likes/comments — a student
    must be one of the post's targeted stu_ids, a teacher must be scoped to
    one of the post's targeted class-sections, admin/staff unrestricted."""
    if getattr(request.user, 'is_student', False):
        if not newsfeed.students.filter(stu_id=request.user.student_id).exists():
            return Response({'detail': 'Not visible to you.'}, status=status.HTTP_403_FORBIDDEN)
        return None
    scope, err = _teacher_scope_or_error(request)
    if err:
        return err
    if scope:
        ok = newsfeed.targets.filter(class_id=scope['class_id']).filter(
            Q(sec_id=scope['section_id']) | Q(sec_id__isnull=True)
        ).exists()
        if not ok:
            return Response({'detail': 'Not visible to you.'}, status=status.HTTP_403_FORBIDDEN)
    return None


class MyNewsfeedView(generics.ListAPIView):
    """Student App: view-only feed for the logged-in student, filtered
    directly by stu_id on NewsfeedStudent — same convention as
    MyHomeworkView/StudentNoticeViewOnlyView, no class/section matching."""
    serializer_class = MyNewsfeedSerializer
    permission_classes = [IsStudent]

    def get_queryset(self):
        return (
            Newsfeed.objects
            .filter(students__stu_id=self.request.user.student_id, status='published')
            .prefetch_related('attachments', 'likes', 'comments')
            .distinct()
            .order_by('-created_at', '-id')
        )

    def get_serializer_context(self):
        ctx = super().get_serializer_context()
        ctx['stu_id'] = self.request.user.student_id
        return ctx


class NewsfeedLikeToggleView(APIView):
    """Student App: POST toggles like/unlike on a post targeted at them."""
    permission_classes = [IsStudent]

    def post(self, request, pk):
        newsfeed = Newsfeed.objects.filter(pk=pk, status='published').first()
        if not newsfeed:
            return Response({'detail': 'Not found.'}, status=status.HTTP_404_NOT_FOUND)
        if not newsfeed.students.filter(stu_id=request.user.student_id).exists():
            return Response({'detail': 'Not visible to you.'}, status=status.HTTP_403_FORBIDDEN)
        like = NewsfeedLike.objects.filter(newsfeed=newsfeed, stu_id=request.user.student_id).first()
        if like:
            like.delete()
            liked = False
        else:
            NewsfeedLike.objects.create(newsfeed=newsfeed, stu_id=request.user.student_id)
            liked = True
        return Response({'liked': liked, 'like_count': newsfeed.likes.count()})


class NewsfeedCommentListCreateView(APIView):
    """GET: top-level comments (+ nested replies) for a post, pinned first.
    POST: add a comment or a reply (parent=<comment id>). A student may only
    act on a post targeted at them; a teacher only on their own
    class-section's posts; admin/staff unrestricted — same gate used by
    NewsfeedLikesView."""
    permission_classes = [IsSchoolStaff | IsStudent]

    def get(self, request, pk):
        newsfeed = Newsfeed.objects.filter(pk=pk).first()
        if not newsfeed:
            return Response({'detail': 'Not found.'}, status=status.HTTP_404_NOT_FOUND)
        err = _newsfeed_visible_or_error(request, newsfeed)
        if err:
            return err
        top_level = newsfeed.comments.filter(parent__isnull=True).order_by('-is_pinned', 'created_at')
        return Response(NewsfeedCommentSerializer(top_level, many=True, context={'request': request}).data)

    def post(self, request, pk):
        newsfeed = Newsfeed.objects.filter(pk=pk).first()
        if not newsfeed:
            return Response({'detail': 'Not found.'}, status=status.HTTP_404_NOT_FOUND)
        err = _newsfeed_visible_or_error(request, newsfeed)
        if err:
            return err

        comment_text = (request.data.get('comment') or '').strip()
        if not comment_text:
            return Response({'detail': 'Comment text is required.'}, status=status.HTTP_400_BAD_REQUEST)
        parent_id = request.data.get('parent')
        parent = None
        if parent_id:
            parent = newsfeed.comments.filter(pk=parent_id).first()
            if not parent:
                return Response({'detail': 'Parent comment not found.'}, status=status.HTTP_400_BAD_REQUEST)

        if getattr(request.user, 'is_student', False):
            commenter_type, commenter_id = 'student', request.user.student_id
        elif getattr(request.user, 'is_teacher', False):
            commenter_type, commenter_id = 'teacher', request.user.staff_id
        else:
            commenter_type, commenter_id = 'admin', request.user.id

        comment = NewsfeedComment.objects.create(
            newsfeed=newsfeed, commenter_type=commenter_type, commenter_id=commenter_id,
            comment=comment_text, parent=parent,
        )
        return Response(NewsfeedCommentSerializer(comment, context={'request': request}).data,
                         status=status.HTTP_201_CREATED)


class NewsfeedCommentPinView(APIView):
    """Teacher App / Admin Panel: toggle pinning a comment to the top of the
    thread. Students can't pin — matches the request that only a
    teacher/admin does the pin/reply moderation actions."""
    permission_classes = [IsSchoolStaff]

    def post(self, request, pk):
        comment = NewsfeedComment.objects.filter(pk=pk).select_related('newsfeed').first()
        if not comment:
            return Response({'detail': 'Not found.'}, status=status.HTTP_404_NOT_FOUND)
        err = _newsfeed_visible_or_error(request, comment.newsfeed)
        if err:
            return err
        comment.is_pinned = not comment.is_pinned
        comment.save(update_fields=['is_pinned'])
        return Response({'is_pinned': comment.is_pinned})


class NewsfeedCommentDeleteView(APIView):
    """DELETE a comment (and, via CASCADE on NewsfeedComment.parent, any of
    its replies) — a student may only delete their OWN comment/reply;
    teacher/admin can delete ANY comment within their visibility scope
    (moderation), same as pin. Not exposed as PATCH/edit-text — delete +
    re-post is simpler and matches every other "edit a comment" gap in this
    codebase (none of Notices/Homework support editing a comment either,
    since none of them had comments before this feature)."""
    permission_classes = [IsSchoolStaff | IsStudent]

    def delete(self, request, pk):
        comment = NewsfeedComment.objects.filter(pk=pk).select_related('newsfeed').first()
        if not comment:
            return Response({'detail': 'Not found.'}, status=status.HTTP_404_NOT_FOUND)
        err = _newsfeed_visible_or_error(request, comment.newsfeed)
        if err:
            return err
        if getattr(request.user, 'is_student', False):
            is_owner = comment.commenter_type == 'student' and comment.commenter_id == request.user.student_id
            if not is_owner:
                return Response({'detail': 'You can only delete your own comment.'}, status=status.HTTP_403_FORBIDDEN)
        comment.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


# ── Event Calendar ──────────────────────────────────────────────────
# Admin Panel only creates/edits/deletes (no Teacher App create UI, unlike
# Homework/Notices/Newsfeed — not asked for here). Both Teacher App and
# Student App get a read-only calendar feed. Reuses NewsfeedClassSectionsView
# for the class/section picker (see urls.py) and _newsfeed_roster for the
# per-target student fan-out — both are already generic, no event-specific
# duplicate needed.

def _event_month_filter(qs, params):
    """?month=1-12&year=YYYY -> events whose [start_date, end_date] range
    overlaps that calendar month. No/partial params -> unfiltered (the admin
    list view's default is "everything", callers needing a default window
    apply it client-side via the params they send)."""
    month, year = params.get('month'), params.get('year')
    if month and year:
        import calendar
        from datetime import date
        month, year = int(month), int(year)
        first = date(year, month, 1)
        last = date(year, month, calendar.monthrange(year, month)[1])
        qs = qs.filter(start_date__lte=last, end_date__gte=first)
    return qs


class EventListCreateView(SessionScopedMixin, generics.ListCreateAPIView):
    """Admin Panel: create/browse calendar events. GET supports
    ?month=&year= for the calendar grid, plus ?status=/search=."""
    serializer_class = EventSerializer
    permission_classes = [IsSchoolStaff]
    queryset = Event.objects.prefetch_related('targets').all()

    def create(self, request, *args, **kwargs):
        import json
        data = request.data
        title = (data.get('title') or '').strip()
        start_date = data.get('start_date')
        end_date = data.get('end_date') or start_date
        if not title or not start_date:
            return Response({'detail': 'Title and start date are required.'}, status=status.HTTP_400_BAD_REQUEST)
        if end_date < start_date:
            return Response({'detail': 'End date cannot be before start date.'}, status=status.HTTP_400_BAD_REQUEST)

        event_status = data.get('status') or 'published'
        if event_status not in ('draft', 'published'):
            return Response({'detail': 'Invalid status.'}, status=status.HTTP_400_BAD_REQUEST)

        show_to_students = bool(data.get('show_to_students', True))
        show_to_teachers = bool(data.get('show_to_teachers', False))
        if not show_to_students and not show_to_teachers:
            return Response({'detail': 'Select at least one audience: Student App and/or Teacher App.'},
                             status=status.HTTP_400_BAD_REQUEST)

        try:
            targets_in = json.loads(data.get('targets') or '[]')
        except (ValueError, TypeError):
            return Response({'detail': 'targets must be valid JSON.'}, status=status.HTTP_400_BAD_REQUEST)
        targets_in = [t for t in targets_in if isinstance(t, dict) and t.get('class_id')]
        # Admin-supplied section_id is still a ClassSectionMaster id (same
        # picker pattern as Newsfeed) — normalize to a SectionMaster id
        # once, here, before either roster lookup or EventTarget storage.
        for t in targets_in:
            t['section_id'] = _resolve_section_master_id(t.get('section_id'), from_scope=False)

        sy = current_session_year() or ''
        event = Event.objects.create(
            title=title, description=data.get('description', ''),
            start_date=start_date, end_date=end_date,
            start_time=(data.get('start_time') or None), end_time=(data.get('end_time') or None),
            color=data.get('color') or '#3b82f6', status=event_status,
            show_to_students=show_to_students, show_to_teachers=show_to_teachers,
            sender=request.user.id, sender_type='admin', session=sy,
        )
        EventTarget.objects.bulk_create([
            EventTarget(event=event, class_id=t['class_id'], sec_id=t.get('section_id') or None)
            for t in targets_in
        ])

        if show_to_students:
            # Class/section fan-out; if no class/section was picked at all,
            # broadcast to every active student — same "blank = everyone"
            # convention as _staff_notice_roster's blank-department broadcast.
            student_ids = set()
            for t in targets_in:
                student_ids.update(_newsfeed_roster(t['class_id'], t.get('section_id')))
            if not targets_in:
                student_ids = set(Student.objects.filter(is_shown='YES').values_list('id', flat=True))
            EventStudent.objects.bulk_create([EventStudent(event=event, stu_id=sid) for sid in student_ids])

        if show_to_teachers:
            # No class-based fan-out concept for staff, and no individual
            # picker either (removed per request) — every teacher event
            # simply broadcasts to every active staff member.
            from apps.staff.models import Staff
            staff_ids = set(Staff.objects.filter(status='active').values_list('id', flat=True))
            EventStaff.objects.bulk_create([EventStaff(event=event, staff_id=sid) for sid in staff_ids])

        out = self.get_serializer(event)
        headers = self.get_success_headers(out.data)
        return Response(out.data, status=status.HTTP_201_CREATED, headers=headers)

    def get_queryset(self):
        qs = super().get_queryset()
        p = self.request.query_params
        qs = _event_month_filter(qs, p)
        if p.get('status'):
            qs = qs.filter(status=p['status'])
        if p.get('search'):
            q = p['search']
            qs = qs.filter(Q(title__icontains=q) | Q(description__icontains=q))
        return qs


class EventDetailView(SessionScopedMixin, generics.RetrieveUpdateDestroyAPIView):
    """Content/schedule/status are editable, and so are show_to_students/
    show_to_teachers (per explicit user request — the class/section
    targets picked at creation are still NOT independently editable, only
    the whole-audience on/off toggle is).

    Toggling an audience ON re-derives it exactly like creation did:
    students re-fan-out from the event's existing EventTarget rows (or
    broadcast to every active student if there were none), teachers always
    broadcast to every active staff member. Toggling an audience OFF just
    deletes its fan-out rows (EventTarget itself is left alone, so
    toggling students back on later re-derives the same class/section
    targets, not a fresh broadcast)."""
    serializer_class = EventSerializer
    permission_classes = [IsSchoolStaff]
    queryset = Event.objects.prefetch_related('targets').all()

    def perform_update(self, serializer):
        event = self.get_object()
        had_students, had_teachers = event.show_to_students, event.show_to_teachers

        will_show_students = serializer.validated_data.get('show_to_students', had_students)
        will_show_teachers = serializer.validated_data.get('show_to_teachers', had_teachers)
        if not will_show_students and not will_show_teachers:
            raise DRFValidationError('Select at least one audience: Student App and/or Teacher App.')

        instance = serializer.save()

        if instance.show_to_students and not had_students:
            student_ids = set()
            for t in instance.targets.all():
                student_ids.update(_newsfeed_roster(t.class_id_id, t.sec_id_id))
            if not instance.targets.exists():
                student_ids = set(Student.objects.filter(is_shown='YES').values_list('id', flat=True))
            EventStudent.objects.bulk_create(
                [EventStudent(event=instance, stu_id=sid) for sid in student_ids], ignore_conflicts=True,
            )
        elif not instance.show_to_students and had_students:
            EventStudent.objects.filter(event=instance).delete()

        if instance.show_to_teachers and not had_teachers:
            from apps.staff.models import Staff
            staff_ids = set(Staff.objects.filter(status='active').values_list('id', flat=True))
            EventStaff.objects.bulk_create(
                [EventStaff(event=instance, staff_id=sid) for sid in staff_ids], ignore_conflicts=True,
            )
        elif not instance.show_to_teachers and had_teachers:
            EventStaff.objects.filter(event=instance).delete()


class MyEventsView(generics.ListAPIView):
    """Student App: published events visible to the logged-in student, via
    EventStudent.stu_id — same filter(stu_id=me)-only convention as
    MyHomeworkView/MyNewsfeedView. ?month=&year= for the calendar grid."""
    serializer_class = EventCalendarSerializer
    permission_classes = [IsStudent]

    def get_queryset(self):
        qs = Event.objects.filter(status='published', students__stu_id=self.request.user.student_id).distinct()
        return _event_month_filter(qs, self.request.query_params)


class MyTeacherEventsView(generics.ListAPIView):
    """Teacher App: published events visible to the logged-in teacher, via
    EventStaff.staff_id. ?month=&year= for the calendar grid."""
    serializer_class = EventCalendarSerializer
    permission_classes = [IsSchoolStaff]

    def get_queryset(self):
        if not getattr(self.request.user, 'is_teacher', False):
            return Event.objects.none()
        qs = Event.objects.filter(status='published', staff_members__staff_id=self.request.user.staff_id).distinct()
        return _event_month_filter(qs, self.request.query_params)
