from rest_framework import generics, status
from rest_framework.views import APIView
from rest_framework.response import Response
from django.db.models import Count, Q
from django.utils import timezone
from .models import StudentAttendance, StaffAttendance, Holiday
from .serializers import (
    StudentAttendanceSerializer, BulkAttendanceSerializer,
    StaffAttendanceSerializer, BulkStaffAttendanceSerializer, HolidaySerializer
)
from apps.students.models import Student, ClassMaster
from apps.students.utils import class_name_lookup_map, section_name_lookup_map, resolve_student_class_section
from apps.staff.models import Staff
from utils.permissions import IsSchoolStaff, IsSchoolAdmin
from utils.student_auth import IsStudent
from utils.session import current_session_year
# Reused from apps.academics.views rather than duplicated: _teacher_scope_or_error
# resolves a Teacher App caller's own Class Teacher assignment (class_id/
# section_id/section_name), _notice_roster resolves the active-student ids
# for a class_id (+ optional section_name) — same helpers Homework/
# StudentNotice already use for the identical "teacher can only ever act on
# their own class-section" restriction. One-directional import only
# (academics.views imports apps.attendance.models inside a function, not at
# module level, so no circular import).
from apps.academics.views import _teacher_scope_or_error, _notice_roster


class StudentAttendanceListView(generics.ListAPIView):
    serializer_class = StudentAttendanceSerializer
    permission_classes = [IsSchoolStaff]

    def get_queryset(self):
        qs = StudentAttendance.objects.select_related('stu')
        params = self.request.query_params
        session_year = current_session_year()
        if session_year:
            qs = qs.filter(session=session_year)
        if params.get('date'):
            qs = qs.filter(date=params['date'])
        if params.get('student_id'):
            qs = qs.filter(stu_id=params['student_id'])

        scope, err = _teacher_scope_or_error(self.request)
        if err:
            return qs.none()
        # A teacher only ever sees/marks their own class-section — whatever
        # class_id/section the client sent is ignored in that case.
        class_id = scope['class_id'] if scope else params.get('class_id')
        section_name = scope['section_name'] if scope else params.get('section')
        if class_id or section_name:
            # Student.class_name stores the ClassMaster id as text (not the
            # class display name), and Student.section stores the
            # SectionMaster id (or legacy text on older rows) — comparing
            # stu__class_name to ClassMaster.class_name directly (as this
            # used to) never matches. Same resolution pattern as
            # HomeworkStudentsView / MarksFeedingGridView.
            candidates = Student.objects.all()
            if class_id:
                candidates = candidates.filter(class_name=str(class_id))
            matching_ids = [
                s.id for s in candidates
                if not section_name or resolve_student_class_section(s)[1] == section_name
            ]
            qs = qs.filter(stu_id__in=matching_ids)
        return qs


class BulkStudentAttendanceView(APIView):
    permission_classes = [IsSchoolStaff]

    def post(self, request):
        serializer = BulkAttendanceSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        scope, err = _teacher_scope_or_error(request)
        if err:
            return err
        # A teacher can only ever mark attendance for students in their own
        # Class Teacher class-section — silently drop any stu id outside
        # that roster rather than trusting whatever the client sent.
        allowed_ids = None
        if scope:
            allowed_ids = set(_notice_roster(scope['class_id'], scope['section_name']))

        data = serializer.validated_data
        date = data['date']
        session_year = current_session_year() or ''
        records = []
        for att in data['attendance']:
            stu_id = att.get('stu') or att.get('student')
            if allowed_ids is not None and stu_id not in allowed_ids:
                continue
            obj, _ = StudentAttendance.objects.update_or_create(
                stu_id=stu_id,
                date=date,
                defaults={
                    'status': att.get('status', 'P'),
                    'remarks': att.get('remarks', ''),
                    'marked_by': request.user.id,
                    'session': session_year,
                }
            )
            records.append(obj)
        return Response({
            'detail': f'{len(records)} attendance records saved.',
            'count': len(records)
        })


def _attendance_summary(status_counts):
    """status_counts: {'P','A','L','HD','LV': int} or None -> summary dict
    with present/absent/late/half_day/leave/total_marked/percentage. Half
    day counts as half-present, late as full-present — same convention as
    StaffMonthlyReportView's attendance_percentage. Shared by
    AttendanceRegisterView (per-student, class-wide) and MyAttendanceView
    (Student App, single student) so the formula can't drift between them."""
    c = status_counts or {'P': 0, 'A': 0, 'L': 0, 'HD': 0, 'LV': 0}
    total_marked = sum(c.values())
    effective = c['P'] + c['L'] + (0.5 * c['HD'])
    percentage = round((effective / total_marked) * 100, 1) if total_marked else None
    return {
        'present': c['P'], 'absent': c['A'], 'late': c['L'],
        'half_day': c['HD'], 'leave': c['LV'],
        'total_marked': total_marked, 'percentage': percentage,
    }


class AttendanceRegisterView(APIView):
    """Monthly Attendance Register: every day of the selected month down the
    rows (with weekday name), every student of the class-section across the
    columns, each cell the day's status code — the classic register-book
    layout, not a single-date list. Also returns a per-student monthly
    summary (present/absent/late/half_day/leave counts + attendance %) so
    the same response covers both the daily grid and the summary view.

    GET ?class_id=&section=&month=&year=  (year optional — the Admin Panel
      no longer has a Year picker, so this defaults to the current year;
      still accepted as a param for API stability / possible future use.)
      -> {students: [{..., present, absent, late, half_day, leave,
          total_marked, percentage}], days: [{day, date, weekday}, ...],
          attendance: {student_id: {day: status_code}}}

    A teacher (Teacher App) is restricted to their own Class Teacher
    class-section — whatever class_id/section the client sent is ignored,
    same as Mark Attendance."""
    permission_classes = [IsSchoolStaff]

    def get(self, request):
        import calendar
        from datetime import date as date_cls

        params = request.query_params
        scope, err = _teacher_scope_or_error(request)
        if err:
            return err
        class_id = scope['class_id'] if scope else params.get('class_id')
        section_name = scope['section_name'] if scope else params.get('section')
        if not class_id:
            return Response({'detail': 'class_id is required.'}, status=400)
        today = timezone.now().date()
        month = int(params.get('month') or today.month)
        year = int(params.get('year') or today.year)

        # Same class_name/section resolution as StudentAttendanceListView —
        # Student.class_name stores the ClassMaster id (not the display
        # name), and section must be resolved per-student since Student.section
        # may hold either the SectionMaster id or legacy display text.
        candidates = Student.objects.filter(class_name=str(class_id), status='active')
        students = []
        for s in candidates:
            _, sec = resolve_student_class_section(s)
            if section_name and sec != section_name:
                continue
            students.append(s)
        students.sort(key=lambda s: (s.roll_no or '', s.student_name or ''))

        days_in_month = calendar.monthrange(year, month)[1]
        days = [
            {
                'day': d,
                'date': date_cls(year, month, d).isoformat(),
                'weekday': date_cls(year, month, d).strftime('%A'),
            }
            for d in range(1, days_in_month + 1)
        ]

        records = StudentAttendance.objects.filter(
            stu_id__in=[s.id for s in students], date__year=year, date__month=month,
        )
        session_year = current_session_year()
        if session_year:
            records = records.filter(session=session_year)
        grid = {}
        counts_by_student = {}
        for r in records:
            grid.setdefault(r.stu_id, {})[r.date.day] = r.status
            c = counts_by_student.setdefault(r.stu_id, {'P': 0, 'A': 0, 'L': 0, 'HD': 0, 'LV': 0})
            if r.status in c:
                c[r.status] += 1

        return Response({
            'students': [
                {
                    'id': s.id, 'admission_no': s.admission_no, 'student_name': s.student_name, 'roll_no': s.roll_no,
                    **_attendance_summary(counts_by_student.get(s.id)),
                }
                for s in students
            ],
            'days': days,
            'attendance': grid,
        })


class MyAttendanceView(APIView):
    """Student App: the logged-in student's own monthly attendance —
    filtered directly by stu_id, same no-class/section-matching convention
    as MyHomeworkView/StudentNoticeViewOnlyView. Same day-by-day + summary
    shape as AttendanceRegisterView but for a single student (each day
    entry carries its own status directly, no separate grid needed since
    there's only one student).

    GET ?month=&year=  (year optional, defaults to current year — no Year
      picker in the Student App either, matching the Admin Panel/Teacher
      App Attendance Register.)
      -> {days: [{day, date, weekday, status}], present, absent, late,
          half_day, leave, total_marked, percentage}
    """
    permission_classes = [IsStudent]

    def get(self, request):
        import calendar
        from datetime import date as date_cls

        params = request.query_params
        today = timezone.now().date()
        month = int(params.get('month') or today.month)
        year = int(params.get('year') or today.year)

        records = StudentAttendance.objects.filter(
            stu_id=request.user.student_id, date__year=year, date__month=month,
        )
        session_year = current_session_year()
        if session_year:
            records = records.filter(session=session_year)

        by_day = {}
        counts = {'P': 0, 'A': 0, 'L': 0, 'HD': 0, 'LV': 0}
        for r in records:
            by_day[r.date.day] = r.status
            if r.status in counts:
                counts[r.status] += 1

        days_in_month = calendar.monthrange(year, month)[1]
        days = [
            {
                'day': d,
                'date': date_cls(year, month, d).isoformat(),
                'weekday': date_cls(year, month, d).strftime('%A'),
                'status': by_day.get(d),
            }
            for d in range(1, days_in_month + 1)
        ]

        return Response({'days': days, **_attendance_summary(counts)})


class AbsentLogView(generics.ListAPIView):
    """Admin Panel only — no Teacher App caller today (confirmed via
    repo-wide grep), so no _teacher_scope_or_error restriction is added
    here; if a Teacher App "My Class Absent Log" is ever built, copy the
    class_id/section_name override block from StudentAttendanceListView.
    GET ?start_date=&end_date=&class_id=&section=&search= -> Absent
    (status='A') rows for the current session, most recent first."""
    serializer_class = StudentAttendanceSerializer
    permission_classes = [IsSchoolStaff]

    def get_queryset(self):
        qs = StudentAttendance.objects.filter(status='A').select_related('stu')
        params = self.request.query_params
        session_year = current_session_year()
        if session_year:
            qs = qs.filter(session=session_year)

        if params.get('start_date'):
            qs = qs.filter(date__gte=params['start_date'])
        if params.get('end_date'):
            qs = qs.filter(date__lte=params['end_date'])

        class_id = params.get('class_id')
        section_name = params.get('section')
        if class_id or section_name:
            # Same id-resolution pattern as StudentAttendanceListView /
            # AttendanceRegisterView — Student.class_name stores the
            # ClassMaster id, Student.section the SectionMaster id (or
            # legacy text), so this must go through
            # resolve_student_class_section, not a direct field lookup.
            candidates = Student.objects.all()
            if class_id:
                candidates = candidates.filter(class_name=str(class_id))
            matching_ids = [
                s.id for s in candidates
                if not section_name or resolve_student_class_section(s)[1] == section_name
            ]
            qs = qs.filter(stu_id__in=matching_ids)

        if params.get('search'):
            q = params['search']
            qs = qs.filter(Q(stu__student_name__icontains=q) | Q(stu__admission_no__icontains=q))

        return qs.order_by('-date')


class AttendanceSummaryView(APIView):
    """GET ?date=YYYY-MM-DD -> class+section-wise present/absent/late counts
    for that date. Student.class_name/.section store ClassMaster/SectionMaster
    ids (or legacy text) — there's no class_ref/section FK relation on
    Student to .values()/group-by on directly (that was the previous bug
    here, a FieldError on every request). Grouped in Python instead, via the
    same resolve_student_class_section helper used everywhere else in this
    file/app."""
    permission_classes = [IsSchoolStaff]

    def get(self, request):
        date = request.query_params.get('date', str(timezone.now().date()))
        qs = StudentAttendance.objects.filter(date=date).select_related('stu')
        session_year = current_session_year()
        if session_year:
            qs = qs.filter(session=session_year)

        groups = {}
        for att in qs:
            class_display, section_display = resolve_student_class_section(att.stu)
            key = (class_display, section_display)
            g = groups.setdefault(key, {'total': 0, 'present': 0, 'absent': 0, 'late': 0})
            g['total'] += 1
            if att.status == 'P':
                g['present'] += 1
            elif att.status == 'A':
                g['absent'] += 1
            elif att.status == 'L':
                g['late'] += 1

        class_order = {c.class_name: c.display_order for c in ClassMaster.objects.all()}
        result = [
            {'class_name': class_name, 'section': section, **counts}
            for (class_name, section), counts in groups.items()
        ]
        result.sort(key=lambda r: (class_order.get(r['class_name'], 999), r['section']))
        return Response(result)


class StaffAttendanceListCreateView(generics.ListCreateAPIView):
    serializer_class = StaffAttendanceSerializer
    permission_classes = [IsSchoolStaff]

    def get_queryset(self):
        qs = StaffAttendance.objects.select_related('staff')
        params = self.request.query_params
        if params.get('date'):
            qs = qs.filter(date=params['date'])
        if params.get('staff_id'):
            qs = qs.filter(staff_id=params['staff_id'])
        if params.get('month') and params.get('year'):
            qs = qs.filter(date__month=params['month'], date__year=params['year'])
        return qs


def _filtered_staff(params):
    """Active staff queryset with the common department/designation/type/search filters."""
    qs = Staff.objects.filter(status='active').select_related('department', 'designation')
    if params.get('department_id'):
        qs = qs.filter(department_id=params['department_id'])
    if params.get('designation_id'):
        qs = qs.filter(designation_id=params['designation_id'])
    if params.get('staff_type'):
        qs = qs.filter(staff_type=params['staff_type'])
    if params.get('search'):
        q = params['search']
        qs = qs.filter(
            Q(first_name__icontains=q) | Q(last_name__icontains=q) |
            Q(employee_id__icontains=q)
        )
    return qs


class StaffAttendanceRosterView(APIView):
    """Full active-staff roster for a date, merged with any saved attendance.

    Powers both the marking page (pre-loads existing marks) and the date-wise
    summary (unmarked staff surface as marked=False)."""
    permission_classes = [IsSchoolStaff]

    def get(self, request):
        params = request.query_params
        date = params.get('date', str(timezone.now().date()))
        staff_qs = _filtered_staff(params)

        records = {
            r.staff_id: r
            for r in StaffAttendance.objects.filter(
                date=date, staff__in=staff_qs
            )
        }

        result = []
        for s in staff_qs:
            rec = records.get(s.id)
            result.append({
                'staff_id': s.id,
                'employee_id': s.employee_id,
                'staff_name': s.full_name,
                'designation': s.designation.name if s.designation else '',
                'department': s.department.name if s.department else '',
                'staff_type': s.staff_type,
                'marked': rec is not None,
                'status': rec.status if rec else None,
                'check_in': rec.check_in if rec else None,
                'check_out': rec.check_out if rec else None,
                'remarks': rec.remarks if rec else '',
            })
        return Response(result)


class BulkStaffAttendanceView(APIView):
    """Bulk upsert of staff attendance for a single date."""
    permission_classes = [IsSchoolStaff]

    def post(self, request):
        serializer = BulkStaffAttendanceSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        data = serializer.validated_data
        date = data['date']
        count = 0
        for att in data['attendance']:
            staff_id = att.get('staff') or att.get('staff_id')
            if not staff_id:
                continue
            StaffAttendance.objects.update_or_create(
                staff_id=staff_id,
                date=date,
                defaults={
                    'status': att.get('status', 'present'),
                    'check_in': att.get('check_in') or None,
                    'check_out': att.get('check_out') or None,
                    'remarks': att.get('remarks', ''),
                },
            )
            count += 1
        return Response({'detail': f'{count} attendance records saved.', 'count': count})


class StaffMonthlyReportView(APIView):
    """Per-staff monthly attendance aggregation with a day-by-day grid."""
    permission_classes = [IsSchoolStaff]

    def get(self, request):
        params = request.query_params
        today = timezone.now().date()
        month = int(params.get('month', today.month))
        year = int(params.get('year', today.year))
        staff_qs = _filtered_staff(params)

        # Bucket each staff member's marks for the month: staff_id -> {day: status}
        by_staff = {}
        for r in StaffAttendance.objects.filter(
            date__month=month, date__year=year, staff__in=staff_qs
        ):
            by_staff.setdefault(r.staff_id, {})[r.date.day] = r.status

        CODE = {
            'present': 'P', 'absent': 'A', 'late': 'L',
            'half_day': 'H', 'leave': 'LE', 'holiday': 'HO',
        }

        result = []
        for s in staff_qs:
            days_map = by_staff.get(s.id, {})
            present = absent = late = half = leave = holiday = 0
            grid = {}
            for day, st in days_map.items():
                grid[day] = CODE.get(st, '?')
                if st == 'present':
                    present += 1
                elif st == 'absent':
                    absent += 1
                elif st == 'late':
                    late += 1
                elif st == 'half_day':
                    half += 1
                elif st == 'leave':
                    leave += 1
                elif st == 'holiday':
                    holiday += 1

            counted = present + absent + late + half
            effective = present + late + (0.5 * half)
            pct = round((effective / counted) * 100, 1) if counted else None

            result.append({
                'staff_id': s.id,
                'employee_id': s.employee_id,
                'staff_name': s.full_name,
                'designation': s.designation.name if s.designation else '',
                'department': s.department.name if s.department else '',
                'present_days': present,
                'absent_days': absent,
                'late_days': late,
                'half_days': half,
                'leave_days': leave,
                'holiday_days': holiday,
                'total_marked': counted,
                'attendance_percentage': pct,
                'days': grid,
            })
        return Response(result)


class HolidayListCreateView(generics.ListCreateAPIView):
    serializer_class = HolidaySerializer
    permission_classes = [IsSchoolAdmin]

    def get_queryset(self):
        qs = Holiday.objects.all()
        year = self.request.query_params.get('year')
        if year:
            qs = qs.filter(date__year=year)
        return qs


class HolidayDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = HolidaySerializer
    permission_classes = [IsSchoolAdmin]
    queryset = Holiday.objects.all()


class DashboardStatsView(APIView):
    permission_classes = [IsSchoolStaff]

    def get(self, request):
        from apps.staff.models import Staff, LeaveRequest

        today = timezone.now().date()
        class_names = class_name_lookup_map()
        section_names = section_name_lookup_map()
        session_year = current_session_year()

        def _sa(**filters):
            qs = StudentAttendance.objects.filter(**filters)
            return qs.filter(session=session_year) if session_year else qs

        total_students = Student.objects.filter(status='active').count()
        total_staff = Staff.objects.filter(status='active').count()

        present_students = _sa(date=today, status='P').count()
        absent_students = _sa(date=today, status='A').count()
        present_staff = StaffAttendance.objects.filter(
            date=today, status='present'
        ).count()

        class_attendance = (
            _sa(date=today)
            .values('stu__class_name')
            .annotate(
                total=Count('id'),
                present=Count('id', filter=Q(status='P')),
                absent=Count('id', filter=Q(status='A')),
            )
            .order_by('stu__class_name')
        )
        class_attendance = [
            {**row, 'student__class_name': class_names.get(str(row['stu__class_name']), row['stu__class_name'])}
            for row in class_attendance
        ]

        # --- Absent staff today ---
        absent_staff = [
            {
                'name': sa.staff.full_name,
                'designation': sa.staff.designation.name if sa.staff.designation else '',
            }
            for sa in StaffAttendance.objects
                .filter(date=today, status__in=['absent', 'leave'])
                .select_related('staff', 'staff__designation')
        ]

        # --- Today's pending leave requests (overlapping today) ---
        today_leave_requests = [
            {
                'staff_name': lr.staff.full_name,
                'leave_type': lr.leave_type.name if lr.leave_type else '',
                'from_date': lr.from_date,
                'to_date': lr.to_date,
            }
            for lr in LeaveRequest.objects
                .filter(status='pending', from_date__lte=today, to_date__gte=today)
                .select_related('staff', 'leave_type')
        ]

        # --- Birthdays today ---
        student_birthdays = [
            {
                'name': s.student_name,
                'class_section': (
                    f"{class_names.get(str(s.class_name), s.class_name)}-{section_names.get(str(s.section), s.section)}"
                    if s.class_name else ''
                ),
            }
            for s in Student.objects
                .filter(status='active', date_of_birth__month=today.month, date_of_birth__day=today.day)
        ]
        staff_birthdays = [
            {
                'name': st.full_name,
                'designation': st.designation.name if st.designation else '',
            }
            for st in Staff.objects
                .filter(status='active', date_of_birth__month=today.month, date_of_birth__day=today.day)
                .select_related('designation')
        ]

        # --- Absent / leave students today ---
        absent_students_list = [
            {
                'name': att.stu.student_name,
                'class_section': (
                    f"{class_names.get(str(att.stu.class_name), att.stu.class_name)}"
                    f"-{section_names.get(str(att.stu.section), att.stu.section)}"
                    if att.stu.class_name else ''
                ),
                'type': att.get_status_display(),
            }
            for att in _sa(date=today, status__in=['A', 'LV']).select_related('stu')
        ]

        # --- Per-section grids (attendance + homework status) ---
        sec_counts = {}
        for row in (
            _sa(date=today)
            .values('stu__class_name', 'stu__section')
            .annotate(total=Count('id'), present=Count('id', filter=Q(status='P')))
        ):
            sec_counts[(row['stu__class_name'], row['stu__section'])] = row

        class_attendance_status = []
        class_hw_status = []
        distinct_sections = (
            Student.objects.filter(status='active')
            .values('class_name', 'section')
            .distinct()
            .order_by('class_name', 'section')
        )
        for cs in distinct_sections:
            label = (
                f"{class_names.get(str(cs['class_name']), cs['class_name'])}"
                f"-{section_names.get(str(cs['section']), cs['section'])}"
            )
            row = sec_counts.get((cs['class_name'], cs['section']))
            class_attendance_status.append({
                'label': label,
                'marked': bool(row),
                'total': row['total'] if row else 0,
                'present': row['present'] if row else 0,
            })
            # No homework module yet — grid renders as "not marked"
            class_hw_status.append({'label': label, 'marked': False})

        return Response({
            'total_students': total_students,
            'total_staff': total_staff,
            'present_today': present_students,
            'absent_today': absent_students,
            'present_staff_today': present_staff,
            'class_attendance': list(class_attendance),
            'absent_staff': absent_staff,
            'today_leave_requests': today_leave_requests,
            'student_birthdays': student_birthdays,
            'staff_birthdays': staff_birthdays,
            'absent_students': absent_students_list,
            'class_attendance_status': class_attendance_status,
            'class_hw_status': class_hw_status,
        })
