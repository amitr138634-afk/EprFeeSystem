from rest_framework import generics, status
from rest_framework.views import APIView
from rest_framework.response import Response
from django.db.models import Q
from django.utils import timezone
from .models import Visitor, ShortLeave, Feedback, AuthorisedPerson, HRMLetter, HRMCandidate, HalfDayRecord, HalfDayRequest
from .serializers import (
    VisitorSerializer, ShortLeaveSerializer, FeedbackSerializer,
    AuthorisedPersonSerializer, HRMLetterSerializer, HRMCandidateSerializer,
    HalfDayRecordSerializer, HalfDayRequestSerializer,
)
from utils.permissions import IsSchoolStaff, IsSchoolAdmin
from utils.student_auth import IsStudent


class VisitorListCreateView(generics.ListCreateAPIView):
    serializer_class = VisitorSerializer
    permission_classes = [IsSchoolStaff]

    def get_queryset(self):
        qs = Visitor.objects.all()
        params = self.request.query_params
        if params.get('date'):
            qs = qs.filter(visit_date=params['date'])
        if params.get('search'):
            from django.db.models import Q
            q = params['search']
            qs = qs.filter(Q(name__icontains=q) | Q(phone__icontains=q))
        return qs


class VisitorDetailView(generics.RetrieveUpdateAPIView):
    serializer_class = VisitorSerializer
    permission_classes = [IsSchoolStaff]
    queryset = Visitor.objects.all()


class ShortLeaveListCreateView(generics.ListCreateAPIView):
    serializer_class = ShortLeaveSerializer
    permission_classes = [IsSchoolStaff]

    def get_queryset(self):
        qs = ShortLeave.objects.all()
        params = self.request.query_params
        if params.get('date'):
            qs = qs.filter(leave_date=params['date'])
        if params.get('student_id'):
            qs = qs.filter(student_id=params['student_id'])
        return qs


class ShortLeaveApproveView(APIView):
    permission_classes = [IsSchoolAdmin]

    def post(self, request, pk):
        try:
            leave = ShortLeave.objects.get(pk=pk)
            action = request.data.get('action')
            if action in ('approve', 'reject'):
                leave.status = 'approved' if action == 'approve' else 'rejected'
                leave.authorized_by = request.user.full_name
                leave.save()
                return Response(ShortLeaveSerializer(leave).data)
            return Response({'detail': 'Invalid action.'}, status=status.HTTP_400_BAD_REQUEST)
        except ShortLeave.DoesNotExist:
            return Response({'detail': 'Not found.'}, status=status.HTTP_404_NOT_FOUND)


class FeedbackListCreateView(generics.ListCreateAPIView):
    serializer_class = FeedbackSerializer
    permission_classes = [IsSchoolStaff]

    def get_queryset(self):
        qs = Feedback.objects.all()
        if self.request.query_params.get('status'):
            qs = qs.filter(status=self.request.query_params['status'])
        return qs


class FeedbackDetailView(generics.RetrieveUpdateAPIView):
    serializer_class = FeedbackSerializer
    permission_classes = [IsSchoolAdmin]
    queryset = Feedback.objects.all()


class AuthorisedPersonListCreateView(generics.ListCreateAPIView):
    serializer_class = AuthorisedPersonSerializer
    permission_classes = [IsSchoolStaff]

    def get_queryset(self):
        qs = AuthorisedPerson.objects.filter(is_active=True)
        if self.request.query_params.get('student_id'):
            qs = qs.filter(student_id=self.request.query_params['student_id'])
        return qs


class HRMLetterListCreateView(generics.ListCreateAPIView):
    serializer_class = HRMLetterSerializer
    permission_classes = [IsSchoolAdmin]

    def get_queryset(self):
        qs = HRMLetter.objects.all()
        if self.request.query_params.get('staff_id'):
            qs = qs.filter(staff_id=self.request.query_params['staff_id'])
        return qs

    def perform_create(self, serializer):
        serializer.save(issued_by=self.request.user.id)


class AuthorisedPersonDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = AuthorisedPersonSerializer
    permission_classes = [IsSchoolStaff]
    queryset = AuthorisedPerson.objects.all()


class HRMLetterDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = HRMLetterSerializer
    permission_classes = [IsSchoolAdmin]
    queryset = HRMLetter.objects.all()


class HRMCandidateListCreateView(generics.ListCreateAPIView):
    """List HRM / Add HRM. ?interview_status=scheduled narrows the list to
    candidates with an interview scheduled — used by the Add Letter page."""
    serializer_class = HRMCandidateSerializer
    permission_classes = [IsSchoolStaff]

    def get_queryset(self):
        qs = HRMCandidate.objects.all()
        params = self.request.query_params
        if params.get('interview_status'):
            qs = qs.filter(interview_status=params['interview_status'])
        if params.get('search'):
            from django.db.models import Q
            q = params['search']
            qs = qs.filter(Q(full_name__icontains=q) | Q(mobile__icontains=q))
        return qs


class HRMCandidateDetailView(generics.RetrieveUpdateDestroyAPIView):
    """PATCH is used both by List HRM (interview_status) and Add Letter
    (decision) to update just that one field per row."""
    serializer_class = HRMCandidateSerializer
    permission_classes = [IsSchoolStaff]
    queryset = HRMCandidate.objects.all()


class ShortLeaveDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = ShortLeaveSerializer
    permission_classes = [IsSchoolStaff]
    queryset = ShortLeave.objects.all()


class HalfDayRecordListCreateView(generics.ListCreateAPIView):
    """Half Day List / Add Half Day. Filters: date range, class, section,
    student name / admission no search, taken_by, return_status."""
    serializer_class = HalfDayRecordSerializer
    permission_classes = [IsSchoolStaff]

    def get_queryset(self):
        qs = HalfDayRecord.objects.all()
        params = self.request.query_params
        if params.get('from_date') and params.get('to_date'):
            qs = qs.filter(leave_date__range=[params['from_date'], params['to_date']])
        elif params.get('date'):
            qs = qs.filter(leave_date=params['date'])
        if params.get('class_id'):
            qs = qs.filter(class_id=params['class_id'])
        if params.get('section_id'):
            qs = qs.filter(sec_id=params['section_id'])
        if params.get('taken_by'):
            qs = qs.filter(taken_by=params['taken_by'])
        if params.get('return_status'):
            qs = qs.filter(return_status=params['return_status'])
        if params.get('admission_no'):
            qs = qs.filter(admission_no__icontains=params['admission_no'])
        if params.get('search'):
            q = params['search']
            qs = qs.filter(Q(student_name__icontains=q) | Q(admission_no__icontains=q))
        return qs

    def perform_create(self, serializer):
        instance = serializer.save(created_by=self.request.user.id)
        from utils.activity import log_activity
        log_activity(
            self.request, action='create', module='Frontdesk', sub_module='Half Day',
            description=f"Half day recorded for {instance.student_name} ({instance.admission_no}) on {instance.leave_date}",
            record_id=instance.id, record_name=instance.student_name,
        )


class HalfDayRecordDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = HalfDayRecordSerializer
    permission_classes = [IsSchoolStaff]
    queryset = HalfDayRecord.objects.all()

    def perform_update(self, serializer):
        instance = serializer.save(updated_by=self.request.user.id)
        from utils.activity import log_activity
        log_activity(
            self.request, action='update', module='Frontdesk', sub_module='Half Day',
            description=f"Half day record updated for {instance.student_name} ({instance.admission_no})",
            record_id=instance.id, record_name=instance.student_name,
        )

    def perform_destroy(self, instance):
        from utils.activity import log_activity
        log_activity(
            self.request, action='delete', module='Frontdesk', sub_module='Half Day',
            description=f"Half day record deleted for {instance.student_name} ({instance.admission_no}) on {instance.leave_date}",
            record_id=instance.id, record_name=instance.student_name,
        )
        instance.delete()


class MyHalfDayRequestsView(APIView):
    """Student App: submit a Half Day request and view your own request
    history. student_id/admission_no/student_name/class_id/sec_id
    are always taken from the authenticated student's own record — never
    from the request body — so a student can only ever request/see their
    own requests. Approving/rejecting is staff-only, via
    HalfDayRequestApproveView below."""
    permission_classes = [IsStudent]

    def get(self, request):
        qs = HalfDayRequest.objects.filter(student_id=request.user.student_id)
        return Response(HalfDayRequestSerializer(qs, many=True).data)

    def post(self, request):
        from apps.masters.models import Student

        request_date = request.data.get('request_date')
        reason = (request.data.get('reason') or '').strip()
        taken_by = request.data.get('taken_by') or 'father'
        person_name = (request.data.get('person_name') or '').strip()
        mobile = (request.data.get('mobile') or '').strip()
        relation = (request.data.get('relation') or '').strip()
        leave_time = request.data.get('leave_time') or None
        if not (request_date and reason):
            return Response({'detail': 'request_date and reason are required.'}, status=status.HTTP_400_BAD_REQUEST)
        if taken_by not in dict(HalfDayRequest.TAKEN_BY_CHOICES):
            return Response({'detail': 'Invalid taken_by.'}, status=status.HTTP_400_BAD_REQUEST)
        if not person_name or not mobile:
            return Response({'detail': 'person_name and mobile are required — who will pick you up?'}, status=status.HTTP_400_BAD_REQUEST)

        student = Student.objects.filter(id=request.user.student_id).first()
        if student is None:
            return Response({'detail': 'Student record not found.'}, status=status.HTTP_404_NOT_FOUND)

        instance = HalfDayRequest.objects.create(
            student_id=student.id, admission_no=student.admission_no, student_name=student.student_name,
            class_id_id=student.class_id_id, sec_id_id=student.sec_id_id,
            request_date=request_date, leave_time=leave_time,
            taken_by=taken_by, person_name=person_name, mobile=mobile, relation=relation,
            reason=reason,
        )

        from utils.activity import log_activity
        log_activity(
            request, action='create', module='Frontdesk', sub_module='Half Day Request',
            description=f"{student.student_name} requested a half day on {request_date}",
            record_id=instance.id, record_name=student.student_name,
        )
        return Response(HalfDayRequestSerializer(instance).data, status=status.HTTP_201_CREATED)


class HalfDayRequestListView(generics.ListAPIView):
    """Fee Panel: Half Day requests submitted from the Student App — staff
    review these here (approve/reject via HalfDayRequestApproveView),
    separate from the front desk's Half Day gate log above."""
    serializer_class = HalfDayRequestSerializer
    permission_classes = [IsSchoolStaff]

    def get_queryset(self):
        qs = HalfDayRequest.objects.all()
        params = self.request.query_params
        if params.get('status'):
            qs = qs.filter(status=params['status'])
        if params.get('date'):
            qs = qs.filter(request_date=params['date'])
        if params.get('search'):
            q = params['search']
            qs = qs.filter(Q(student_name__icontains=q) | Q(class_id__class_name__icontains=q))
        return qs


class HalfDayRequestApproveView(APIView):
    """Approve/reject a student's Half Day request — same action shape as
    ShortLeaveApproveView. Approving does NOT auto-create a HalfDayRecord:
    the actual pickup (who, when, photo) is still logged separately by
    front desk staff at the gate, via Add Half Day, once the day comes."""
    permission_classes = [IsSchoolAdmin]

    def post(self, request, pk):
        try:
            req = HalfDayRequest.objects.get(pk=pk)
        except HalfDayRequest.DoesNotExist:
            return Response({'detail': 'Not found.'}, status=status.HTTP_404_NOT_FOUND)

        action = request.data.get('action')
        if action not in ('approve', 'reject'):
            return Response({'detail': 'Invalid action.'}, status=status.HTTP_400_BAD_REQUEST)

        req.status = 'approved' if action == 'approve' else 'rejected'
        req.reviewed_by_name = request.user.full_name
        req.review_remarks = request.data.get('remarks', '')
        req.reviewed_at = timezone.now()
        req.save()

        from utils.activity import log_activity
        log_activity(
            request, action='update', module='Frontdesk', sub_module='Half Day Request',
            description=f"Half day request for {req.student_name} ({req.request_date}) {req.status}",
            record_id=req.id, record_name=req.student_name,
        )
        return Response(HalfDayRequestSerializer(req).data)


class StudentHalfDayHistoryView(APIView):
    """Student App: a student's complete Half Day history, merged from BOTH
    sources so it doesn't matter which side an entry came from — the student
    always sees it here:
      - HalfDayRequest  ('self')  — requests the student submitted themselves
      - HalfDayRecord   ('staff') — gate-pickup entries front desk staff
        logged directly via the Fee Panel's Add Half Day (no request needed)
    Read-only; normalized into one shape so the app can render one list."""
    permission_classes = [IsStudent]

    def get(self, request):
        from apps.masters.models import SchoolMaster

        student_id = request.user.student_id

        rows = []
        for r in HalfDayRequest.objects.filter(student_id=student_id).select_related('class_id', 'sec_id'):
            rows.append({
                'id': f'request-{r.id}', 'source': 'self',
                'admission_no': r.admission_no, 'student_name': r.student_name,
                'class_name': r.class_id.class_name if r.class_id_id else None,
                'section_name': r.sec_id.section if r.sec_id_id else None,
                'date': r.request_date, 'time': r.leave_time,
                'taken_by': r.taken_by, 'person_name': r.person_name, 'mobile': r.mobile, 'relation': r.relation,
                'reason': r.reason, 'remarks': '',
                'status': r.status, 'return_status': None,
                'reviewed_by_name': r.reviewed_by_name, 'review_remarks': r.review_remarks,
                'created_at': r.created_at,
            })
        for r in HalfDayRecord.objects.filter(student_id=student_id).select_related('class_id', 'sec_id'):
            rows.append({
                'id': f'record-{r.id}', 'source': 'staff',
                'admission_no': r.admission_no, 'student_name': r.student_name,
                'class_name': r.class_id.class_name,
                'section_name': r.sec_id.section if r.sec_id_id else None,
                'date': r.leave_date, 'time': r.leave_time,
                'taken_by': r.taken_by, 'person_name': r.person_name, 'mobile': r.mobile, 'relation': r.relation,
                'reason': r.reason, 'remarks': r.remarks,
                'status': None, 'return_status': r.return_status,
                'reviewed_by_name': '', 'review_remarks': '',
                'created_at': r.created_at,
            })

        rows.sort(key=lambda x: (x['date'], x['created_at']), reverse=True)

        request_scheme = request.build_absolute_uri('/')[:-1]
        school = SchoolMaster.objects.filter(id=1).first()
        school_data = None
        if school:
            school_data = {
                'name': school.school_name,
                'address': school.address,
                'logo': (request_scheme + school.logo.url) if school.logo else None,
            }

        return Response({'rows': rows, 'school': school_data})


class EnquiryDashboardView(APIView):
    permission_classes = [IsSchoolStaff]

    def get(self, request):
        from apps.students.models import NewAdmission
        from django.db.models import Count

        counts = NewAdmission.objects.values('status').annotate(count=Count('id'))
        result = {row['status']: row['count'] for row in counts}
        total = sum(result.values())
        return Response({
            'total': total,
            'enquiry': result.get('enquiry', 0),
            'applied': result.get('applied', 0),
            'admitted': result.get('admitted', 0),
            'cancelled': result.get('cancelled', 0),
        })
