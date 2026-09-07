from rest_framework import generics, status
from rest_framework.views import APIView
from rest_framework.response import Response
from django.db.models import Count, Q
from .models import Student, ClassMaster, ClassSectionMaster, BloodGroupMaster
from .serializers import (
    StudentSerializer, StudentListSerializer,
    ClassStrengthSerializer,
    ClassMasterSerializer, ClassSectionMasterSerializer, BloodGroupMasterSerializer
)
from utils.permissions import IsSchoolAdmin, IsSchoolStaff
from utils.session import SessionScopedMixin, current_session_year
from .utils import resolve_student_class_section


# ClassMaster views (from fee-backend tables)
class ClassMasterListView(SessionScopedMixin, generics.ListAPIView):
    """List classes from class_master table (fee-backend)"""
    serializer_class = ClassMasterSerializer
    permission_classes = [IsSchoolStaff]
    queryset = ClassMaster.objects.prefetch_related('sections').filter(status=True)


class ClassSectionMasterListView(SessionScopedMixin, generics.ListAPIView):
    """List sections from class_section_master table (fee-backend)"""
    serializer_class = ClassSectionMasterSerializer
    permission_classes = [IsSchoolStaff]
    queryset = ClassSectionMaster.objects.select_related('class_master').filter(status=True)

    def get_queryset(self):
        qs = super().get_queryset()
        class_id = self.request.query_params.get('class_id')
        if class_id:
            qs = qs.filter(class_master_id=class_id)
        return qs


class BloodGroupMasterListView(SessionScopedMixin, generics.ListAPIView):
    """List blood groups from blood_group_master table (fee-backend) —
    powers the Staff/Student form's Blood Group dropdown."""
    serializer_class = BloodGroupMasterSerializer
    permission_classes = [IsSchoolStaff]
    queryset = BloodGroupMaster.objects.filter(status=True)


class StudentListCreateView(SessionScopedMixin, generics.ListCreateAPIView):
    """List and create students (from fee-backend students table).

    GET supports a field-picker (`fields=admission_no,class_name,...`, see
    StudentListSerializer), an `order_by` param (student_name/roll_no/
    admission_no — default student_name), and an `export=1` flag that
    returns every matching row (capped at 5000) instead of one paginated
    page — used by the Student List page's PDF/Excel export AND by its
    grouped (no single section chosen) on-screen view, both of which need
    the full filtered set, not just one page.

    Whenever no single `section_id` is selected, results are additionally
    ordered by ClassMaster/SectionMaster's own display_order first (then
    the requested order_by field within each class/section) — the frontend
    relies on this to group consecutive rows under one class/section
    heading without needing a separate lookup."""
    permission_classes = [IsSchoolStaff]
    queryset = Student.objects.select_related('class_id', 'sec_id').all()

    ORDER_FIELDS = {'student_name': 'student_name', 'roll_no': 'roll_no', 'admission_no': 'admission_no'}

    def get_serializer_class(self):
        if self.request.method == 'POST':
            return StudentSerializer
        return StudentListSerializer

    def get_serializer(self, *args, **kwargs):
        if self.request.method == 'GET':
            fields_param = self.request.query_params.get('fields')
            if fields_param:
                kwargs['fields'] = [f.strip() for f in fields_param.split(',') if f.strip()]
        return super().get_serializer(*args, **kwargs)

    def _unpaginated(self):
        # `export=1` (PDF/Excel download) and `all=1` (the on-screen grouped
        # view, which spans every class/section and can't be cut mid-group
        # by a 20-per-page limit) both want the same thing: every matching
        # row in one response.
        params = self.request.query_params
        return bool(params.get('export') or params.get('all'))

    def list(self, request, *args, **kwargs):
        if self._unpaginated():
            self.pagination_class = None
        return super().list(request, *args, **kwargs)

    def get_queryset(self):
        try:
            qs = super().get_queryset()
            params = self.request.query_params

            if params.get('class_id'):
                qs = qs.filter(class_id=params['class_id'])
            elif params.get('class_name'):
                class_obj = ClassMaster.objects.filter(class_name=params['class_name']).first()
                qs = qs.filter(class_id=class_obj.id) if class_obj else qs.none()
            # `section_id` is the real SectionMaster id (e.g. from the
            # class-scoped /students/section-masters/ dropdown's
            # `section_master` value) — a clean FK filter now that
            # Student.sec_id is a real FK. `section` (display text, e.g.
            # 'A') is kept for back-compat callers and resolved per-student.
            if params.get('section_id'):
                qs = qs.filter(sec_id=params['section_id'])
            # `status` is a display-only concept now (Student.status was
            # replaced by is_shown/tc_issue) — 'active' means the active
            # roster, 'tc_issued' means a Transfer Certificate has been
            # generated, 'inactive' means hidden but no TC (deactivated).
            student_status = params.get('status')
            if student_status == 'active':
                qs = qs.filter(is_shown='YES')
            elif student_status == 'tc_issued':
                qs = qs.filter(tc_issue='YES')
            elif student_status == 'inactive':
                qs = qs.filter(is_shown='NO').exclude(tc_issue='YES')
            if params.get('search'):
                q = params['search']
                qs = qs.filter(
                    Q(student_name__icontains=q) |
                    Q(admission_no__icontains=q) |
                    Q(father_name__icontains=q) |
                    Q(father_mobile__icontains=q)
                )

            order_field = self.ORDER_FIELDS.get(params.get('order_by'), 'student_name')
            order_fields = [order_field]
            if not params.get('section_id'):
                order_fields = ['class_id__display_order', 'class_id_id', 'sec_id__display_order', 'sec_id_id', order_field]
            qs = qs.order_by(*order_fields)

            section_name = params.get('section')
            if section_name:
                matching_ids = [s.id for s in qs if resolve_student_class_section(s)[1] == section_name]
                qs = qs.filter(id__in=matching_ids)

            if self._unpaginated():
                qs = qs[:5000]

            return qs
        except Exception as e:
            print(f"ERROR in StudentListCreateView: {str(e)}")
            import traceback
            traceback.print_exc()
            raise


class StudentDetailView(SessionScopedMixin, generics.RetrieveUpdateDestroyAPIView):
    serializer_class = StudentSerializer
    permission_classes = [IsSchoolStaff]
    queryset = Student.objects.all()


class StudentStrengthView(APIView):
    """Get class-wise student strength statistics"""
    permission_classes = [IsSchoolStaff]

    def get(self, request):
        session = request.query_params.get('session') or current_session_year() or ''

        qs = Student.objects.all()
        if session:
            qs = qs.filter(session=session)

        data = (
            qs
            .values('class_id')
            .annotate(
                total=Count('id'),
                boys=Count('id', filter=Q(gender='M')),
                girls=Count('id', filter=Q(gender='F')),
                active=Count('id', filter=Q(is_shown='YES')),
                inactive=Count('id', filter=~Q(is_shown='YES')),
            )
            .order_by('class_id')
        )

        # `class_id` above is the raw ClassMaster id grouped from the Student
        # table — resolve each to its display name via ClassMaster (global).
        classes = ClassMaster.objects.all()
        class_names = {c.id: c.class_name for c in classes}

        results = []
        for row in data:
            raw = row.pop('class_id')
            row['class_name'] = class_names.get(raw, raw)
            results.append(row)
        results.sort(key=lambda r: r['class_name'])

        return Response({'results': results})
