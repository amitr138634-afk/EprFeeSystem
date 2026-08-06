from rest_framework import generics, status
from rest_framework.views import APIView
from rest_framework.response import Response
from .models import Staff, Department, Designation, DepartmentDesignation, Shift, LeaveType, LeaveRequest, StaffSalaryDetail
from .serializers import (
    StaffSerializer, StaffListSerializer, DepartmentSerializer,
    DesignationSerializer, DepartmentDesignationSerializer,
    ShiftSerializer, LeaveTypeSerializer, LeaveRequestSerializer
)
from utils.permissions import IsSchoolAdmin, IsSchoolStaff


class DepartmentListCreateView(generics.ListCreateAPIView):
    serializer_class = DepartmentSerializer
    permission_classes = [IsSchoolStaff]
    
    def get_queryset(self):
        qs = Department.objects.all()
        status = self.request.query_params.get('status')
        if status:
            qs = qs.filter(status=status)
        return qs


class DepartmentDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = DepartmentSerializer
    permission_classes = [IsSchoolAdmin]
    queryset = Department.objects.all()


class DesignationListCreateView(generics.ListCreateAPIView):
    serializer_class = DesignationSerializer
    permission_classes = [IsSchoolStaff]

    def get_queryset(self):
        qs = Designation.objects.all()
        status = self.request.query_params.get('status')
        if status:
            qs = qs.filter(status=status)
        return qs


class DesignationDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = DesignationSerializer
    permission_classes = [IsSchoolAdmin]
    queryset = Designation.objects.all()


class DepartmentDesignationListCreateView(generics.ListCreateAPIView):
    serializer_class = DepartmentDesignationSerializer
    permission_classes = [IsSchoolStaff]

    def get_queryset(self):
        qs = DepartmentDesignation.objects.select_related('department').prefetch_related('designations')
        dept_id = self.request.query_params.get('department_id')
        status = self.request.query_params.get('status')
        if dept_id:
            qs = qs.filter(department_id=dept_id)
        if status:
            qs = qs.filter(status=status)
        return qs


class DepartmentDesignationDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = DepartmentDesignationSerializer
    permission_classes = [IsSchoolAdmin]
    queryset = DepartmentDesignation.objects.all()


class StaffListCreateView(generics.ListCreateAPIView):
    permission_classes = [IsSchoolStaff]

    def get_serializer_class(self):
        if self.request.method == 'POST':
            return StaffSerializer
        return StaffListSerializer

    def get_queryset(self):
        qs = Staff.objects.select_related('department', 'designation').prefetch_related('subjects')
        params = self.request.query_params
        if params.get('department_id'):
            qs = qs.filter(department_id=params['department_id'])
        if params.get('staff_type'):
            qs = qs.filter(staff_type=params['staff_type'])
        if params.get('status'):
            qs = qs.filter(status=params['status'])
        if params.get('search'):
            from django.db.models import Q
            q = params['search']
            qs = qs.filter(
                Q(first_name__icontains=q) | Q(last_name__icontains=q) |
                Q(employee_id__icontains=q) | Q(email__icontains=q)
            )
        return qs


class StaffDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = StaffSerializer
    permission_classes = [IsSchoolStaff]
    queryset = Staff.objects.prefetch_related('subjects')


class ShiftListCreateView(generics.ListCreateAPIView):
    serializer_class = ShiftSerializer
    permission_classes = [IsSchoolAdmin]
    queryset = Shift.objects.all()


class LeaveTypeListCreateView(generics.ListCreateAPIView):
    serializer_class = LeaveTypeSerializer
    permission_classes = [IsSchoolAdmin]
    queryset = LeaveType.objects.all()


class LeaveRequestListCreateView(generics.ListCreateAPIView):
    serializer_class = LeaveRequestSerializer
    permission_classes = [IsSchoolStaff]

    def get_queryset(self):
        qs = LeaveRequest.objects.select_related('staff', 'staff__department', 'leave_type').order_by('-created_at')
        params = self.request.query_params
        if params.get('staff_id'):
            qs = qs.filter(staff_id=params['staff_id'])
        if params.get('status'):
            qs = qs.filter(status=params['status'])
        if params.get('department_id'):
            qs = qs.filter(staff__department_id=params['department_id'])
        return qs


class LeaveRequestApproveView(APIView):
    permission_classes = [IsSchoolAdmin]

    def post(self, request, pk):
        try:
            leave = LeaveRequest.objects.get(pk=pk)
            action = request.data.get('action')
            if action in ('approve', 'reject'):
                leave.status = 'approved' if action == 'approve' else 'rejected'
                leave.save()
                return Response(LeaveRequestSerializer(leave).data)
            return Response({'detail': 'Invalid action.'}, status=status.HTTP_400_BAD_REQUEST)
        except LeaveRequest.DoesNotExist:
            return Response({'detail': 'Not found.'}, status=status.HTTP_404_NOT_FOUND)


class DepartmentDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = DepartmentSerializer
    permission_classes = [IsSchoolAdmin]
    queryset = Department.objects.all()


class DesignationDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = DesignationSerializer
    permission_classes = [IsSchoolAdmin]
    queryset = Designation.objects.all()


class ShiftDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = ShiftSerializer
    permission_classes = [IsSchoolAdmin]
    queryset = Shift.objects.all()


class LeaveTypeDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = LeaveTypeSerializer
    permission_classes = [IsSchoolAdmin]
    queryset = LeaveType.objects.all()


class LeaveBalanceView(APIView):
    permission_classes = [IsSchoolStaff]

    def get(self, request):
        from django.db.models import Q
        params = request.query_params
        staff_id = params.get('staff_id')
        search = params.get('search')
        department_id = params.get('department_id')

        qs = LeaveRequest.objects.filter(status='approved')
        if staff_id:
            qs = qs.filter(staff_id=staff_id)

        leave_used = {}
        for lr in qs.select_related('leave_type'):
            days = (lr.to_date - lr.from_date).days + 1
            key = (lr.staff_id, lr.leave_type_id)
            leave_used[key] = leave_used.get(key, 0) + days

        leave_types = LeaveType.objects.all()
        staff_qs = Staff.objects.filter(status='active').select_related('department', 'designation')
        if staff_id:
            staff_qs = staff_qs.filter(id=staff_id)
        if department_id:
            staff_qs = staff_qs.filter(department_id=department_id)
        if search:
            staff_qs = staff_qs.filter(
                Q(first_name__icontains=search) | Q(last_name__icontains=search) |
                Q(employee_id__icontains=search)
            )

        result = []
        for staff in staff_qs:
            balances = []
            for lt in leave_types:
                used = leave_used.get((staff.id, lt.id), 0)
                balances.append({
                    'leave_type': lt.name,
                    'leave_type_id': lt.id,
                    'allowed': lt.days_allowed,
                    'used': used,
                    'remaining': max(0, lt.days_allowed - used),
                })
            result.append({
                'staff_id': staff.id,
                'staff_name': staff.full_name,
                'employee_id': staff.employee_id,
                'designation': staff.designation.name if staff.designation else '',
                'department': staff.department.name if staff.department else '',
                'balances': balances,
            })
        return Response(result)


class StaffSalaryDetailView(APIView):
    """GET  /staff/salary/          — list all teaching staff with their salary detail
       GET  /staff/salary/<pk>/     — single staff salary
       POST /staff/salary/<pk>/     — upsert salary detail for a staff"""
    permission_classes = [IsSchoolAdmin]

    def _serialize_salary(self, staff, sd=None):
        return {
            'staff_id':        staff.id,
            'employee_id':     staff.employee_id,
            'full_name':       staff.full_name,
            'department':      staff.department.name if staff.department else '',
            'designation':     staff.designation.name if staff.designation else '',
            'staff_type':      staff.staff_type,
            'photo':           staff.photo.url if staff.photo else None,
            'salary_detail': {
                'ctc':             float(sd.ctc)            if sd and sd.ctc       else None,
                'basic':           float(sd.basic)          if sd else 0,
                'hra':             float(sd.hra)            if sd else 0,
                'ta':              float(sd.ta)             if sd else 0,
                'da':              float(sd.da)             if sd else 0,
                'actual_salary':   float(sd.actual_salary)  if sd else 0,
                'pf':              float(sd.pf)             if sd else 0,
                'esi':             float(sd.esi)            if sd else 0,
                'tds':             float(sd.tds)            if sd else 0,
                'other_deduction': float(sd.other_deduction) if sd else 0,
                'net_salary':      float(sd.net_salary)     if sd else 0,
                'bank_name':       sd.bank_name  if sd else '',
                'account_no':      sd.account_no if sd else '',
                'ifsc_code':       sd.ifsc_code  if sd else '',
            } if sd else None,
        }

    def _salary_map(self, staff_list):
        """Bulk-fetch salary details separately (not via select_related), so a
        missing/unmigrated staff_salary_details table degrades to salary=None
        per staff instead of 500ing the whole request."""
        salary_map = {}
        if staff_list:
            try:
                for sd in StaffSalaryDetail.objects.filter(staff_id__in=[s.id for s in staff_list]):
                    salary_map[sd.staff_id] = sd
            except Exception:
                pass
        return salary_map

    def get(self, request, pk=None):
        if pk:
            staff = Staff.objects.select_related('department', 'designation').filter(id=pk).first()
            if not staff:
                return Response({'detail': 'Staff not found.'}, status=404)
            sd = self._salary_map([staff]).get(staff.id)
            return Response(self._serialize_salary(staff, sd))

        dept_id    = request.query_params.get('department')
        staff_type = request.query_params.get('staff_type', 'teaching')
        qs = Staff.objects.select_related('department', 'designation').filter(status='active')
        if staff_type:
            qs = qs.filter(staff_type=staff_type)
        if dept_id:
            qs = qs.filter(department_id=dept_id)
        staff_list = list(qs.order_by('department__name', 'first_name'))
        salary_map = self._salary_map(staff_list)
        return Response([self._serialize_salary(s, salary_map.get(s.id)) for s in staff_list])

    def post(self, request, pk):
        staff = Staff.objects.filter(id=pk).first()
        if not staff:
            return Response({'detail': 'Staff not found.'}, status=404)

        d = request.data
        sd, _ = StaffSalaryDetail.objects.get_or_create(staff=staff)

        ctc = d.get('ctc')
        if ctc is not None and str(ctc).strip() != '':
            ctc = float(ctc)
            basic  = round(ctc * 0.40, 2)
            hra    = round(basic * 0.50, 2)
            ta     = round(ctc * 0.05, 2)
            da     = round(basic * 0.10, 2)
            actual = round(basic + hra + ta + da, 2)
            sd.ctc = ctc; sd.basic = basic; sd.hra = hra; sd.ta = ta; sd.da = da
            sd.actual_salary = actual
        else:
            sd.ctc  = None
            for f in ('basic', 'hra', 'ta', 'da'):
                v = d.get(f)
                if v is not None:
                    setattr(sd, f, float(v))
            sd.actual_salary = round(float(sd.basic) + float(sd.hra) + float(sd.ta) + float(sd.da), 2)

        for f in ('pf', 'esi', 'tds', 'other_deduction'):
            v = d.get(f)
            if v is not None:
                setattr(sd, f, float(v))

        total_ded   = float(sd.pf) + float(sd.esi) + float(sd.tds) + float(sd.other_deduction)
        sd.net_salary = round(float(sd.actual_salary) - total_ded, 2)

        for f in ('bank_name', 'account_no', 'ifsc_code'):
            v = d.get(f)
            if v is not None:
                setattr(sd, f, v)

        sd.save()
        return Response(self._serialize_salary(staff))
