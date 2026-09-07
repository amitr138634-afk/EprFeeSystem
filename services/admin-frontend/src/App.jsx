import { useEffect } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import useAuthStore from './store/authStore'
import Layout from './components/layout/Layout'
import Login from './pages/auth/Login'
import Dashboard from './pages/Dashboard'

// Super Admin pages
import SuperAdminDashboard from './pages/superadmin/SuperAdminDashboard'
import SchoolList from './pages/superadmin/SchoolList'
import CreateSchool from './pages/superadmin/CreateSchool'
import SchoolMenuConfig from './pages/superadmin/SchoolMenuConfig'
import LibraryPlaceholder from './pages/library/LibraryPlaceholder'
import LibraryMaster from './pages/library/LibraryMaster'
import LibraryBooks from './pages/library/LibraryBooks'
import LibraryCopies from './pages/library/LibraryCopies'
import LibraryMembers from './pages/library/LibraryMembers'
import LibraryCirculation from './pages/library/LibraryCirculation'
import LibraryReservations from './pages/library/LibraryReservations'
import LibraryFines from './pages/library/LibraryFines'
import LibraryPolicy from './pages/library/LibraryPolicy'
import LibraryEbooks from './pages/library/LibraryEbooks'
import LibraryReports from './pages/library/LibraryReports'
import CreateUser from './pages/superadmin/CreateUser'
import UserList from './pages/superadmin/UserList'
import UserMenuOverride from './pages/schooladmin/UserMenuOverride'

// School Admin — Students
import StudentList from './pages/students/StudentList'
import StudentStrength from './pages/students/StudentStrength'
import ViewStudent from './pages/students/ViewStudent'
import ClassMaster from './pages/students/ClassMaster'

// School Admin — Staff
import StaffList from './pages/staff/StaffList'
import AddEditStaff from './pages/staff/AddEditStaff'
import ViewStaff from './pages/staff/ViewStaff'
import DepartmentMaster from './pages/staff/DepartmentMaster'
import DesignationMaster from './pages/staff/DesignationMaster'
import DeptDesignationMapping from './pages/staff/DeptDesignationMapping'

// School Admin — Student Attendance
import StudentAttendance from './pages/attendance/StudentAttendance'
import AttendanceRegister from './pages/attendance/AttendanceRegister'
import AbsentLog from './pages/attendance/AbsentLog'
import MonthlyAttendance from './pages/attendance/MonthlyAttendance'
import AttendanceSummary from './pages/attendance/AttendanceSummary'

// School Admin — Staff Attendance
import ShiftMaster from './pages/attendance/ShiftMaster'
import ShiftAssignment from './pages/attendance/ShiftAssignment'
import StaffAttendance from './pages/attendance/StaffAttendance'
import StaffMonthlyReport from './pages/attendance/StaffMonthlyReport'
import HolidayMaster from './pages/attendance/HolidayMaster'
import LeaveRequests from './pages/attendance/LeaveRequests'
import LeaveBalance from './pages/attendance/LeaveBalance'
import DateWiseStaffSummary from './pages/attendance/DateWiseStaffSummary'

// School Admin — Timetable
import SubjectMaster from './pages/timetable/SubjectMaster'
import PeriodMaster from './pages/timetable/PeriodMaster'
import AddUpdateTimetable from './pages/timetable/AddUpdateTimetable'
import ClassWiseTimetable from './pages/timetable/ClassWiseTimetable'
import TeacherTimetable from './pages/timetable/TeacherTimetable'
import DayWiseTimetable from './pages/timetable/DayWiseTimetable'
import WorkloadReport from './pages/timetable/WorkloadReport'
import SubstituteTeacher from './pages/timetable/SubstituteTeacher'
import SubstituteReport from './pages/timetable/SubstituteReport'
import MonthlySubstituteReport from './pages/timetable/MonthlySubstituteReport'

// School Admin — Masters
import MastersSubjects from './pages/masters/SubjectMaster'
import MastersPeriods from './pages/masters/PeriodMaster'
import GradeMaster from './pages/cce/GradeMaster'
import TestMaster from './pages/cce/TestMaster'
import TestSchedule from './pages/cce/TestSchedule'
import CoScholasticSubjectMaster from './pages/cce/CoScholasticSubjectMaster'

// School Admin — CCE / Assign Subject & Test
import ExamTypes from './pages/cce/ExamTypes'
import AssignSubjects from './pages/cce/AssignSubjects'
import EnterMarks from './pages/cce/EnterMarks'
import BulkMarks from './pages/cce/BulkMarks'
import RemarkMaster from './pages/cce/RemarkMaster'
import SignatureMaster from './pages/cce/SignatureMaster'
import OnlineClasses from './pages/cce/OnlineClasses'

// School Admin — CCE / Subject Allocation
import ClassAllocation from './pages/cce/ClassAllocation'
import TeacherAllocation from './pages/cce/TeacherAllocation'
import StudentSubjects from './pages/cce/StudentSubjects'
import MultipleSubjectMapping from './pages/cce/MultipleSubjectMapping'

// School Admin — Academics
import GradeScale from './pages/academics/GradeScale'
import CalculationMaster from './pages/academics/CalculationMaster'
import ClassResults from './pages/academics/ClassResults'
import DateSheet from './pages/academics/DateSheet'
import StudentNotice from './pages/academics/StudentNotice'
import StaffNotice from './pages/academics/StaffNotice'
import CreateHomework from './pages/academics/CreateHomework'
import HomeworkReport from './pages/academics/HomeworkReport'
import StudyMaterial from './pages/academics/StudyMaterial'
import CreateNewsfeed from './pages/academics/CreateNewsfeed'
import NewsfeedList from './pages/academics/NewsfeedList'
import EventCalendar from './pages/academics/EventCalendar'

// School Admin — Report Card
import GenerateReportCard from './pages/reportcard/GenerateReportCard'
import BulkReportCards from './pages/reportcard/BulkReportCards'

const SCHOOL_ROLES = ['school_admin', 'staff', 'teacher']
const ADMIN_ONLY   = ['school_admin']

function PrivateRoute({ children, roles, requireManageAccess }) {
  const { isAuthenticated, user, canManageAccess } = useAuthStore()
  if (!isAuthenticated) return <Navigate to="/login" replace />
  if (roles && !roles.includes(user?.role)) return <Navigate to="/" replace />
  // The Access Control tool is gated on the per-user permission, not a role.
  if (requireManageAccess && !(canManageAccess || user?.role === 'super_admin')) return <Navigate to="/" replace />
  return children
}

function SR({ roles, requireManageAccess, children }) {
  return <PrivateRoute roles={roles} requireManageAccess={requireManageAccess}>{children}</PrivateRoute>
}

function HomeRedirect() {
  const { user } = useAuthStore()
  if (user?.role === 'super_admin') return <Navigate to="/dashboard" replace />
  return <Dashboard />
}

export default function App() {
  const initAuth = useAuthStore((s) => s.initAuth)
  const refreshMenus = useAuthStore((s) => s.refreshMenus)
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  // Cross-panel switch (?access=&refresh= from the other panel) is adopted
  // in authStore.js at module load time, not here — PrivateRoute reads
  // isAuthenticated synchronously on the very first render, before this
  // effect could ever run. By the time initAuth() runs below, the new
  // tokens are already in localStorage and the URL already stripped.
  useEffect(() => { initAuth() }, [initAuth])
  // Keep the nav fresh after reload / role / override changes.
  useEffect(() => { if (isAuthenticated) refreshMenus() }, [isAuthenticated, refreshMenus])

  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/" element={<PrivateRoute><Layout /></PrivateRoute>}>
        <Route index element={<HomeRedirect />} />

        {/* ── Super Admin ───────────────────────────────────────────── */}
        <Route path="dashboard"      element={<SR roles={['super_admin']}><SuperAdminDashboard /></SR>} />
        <Route path="schools"        element={<SR roles={['super_admin']}><SchoolList /></SR>} />
        <Route path="schools/create" element={<SR roles={['super_admin']}><CreateSchool /></SR>} />
        <Route path="school-menus"   element={<SR roles={['super_admin']}><SchoolMenuConfig /></SR>} />
        <Route path="users"          element={<SR roles={['super_admin']}><UserList /></SR>} />
        <Route path="users/create"   element={<SR roles={['super_admin']}><CreateUser /></SR>} />
        <Route path="users/edit/:id" element={<SR roles={['super_admin']}><CreateUser /></SR>} />
        <Route path="user-access"    element={<SR requireManageAccess><UserMenuOverride /></SR>} />

        {/* ── Students ─────────────────────────────────────────────── */}
        <Route path="students"          element={<SR roles={SCHOOL_ROLES}><StudentList /></SR>} />
        <Route path="students/view/:id" element={<SR roles={SCHOOL_ROLES}><ViewStudent /></SR>} />
        <Route path="students/strength" element={<SR roles={SCHOOL_ROLES}><StudentStrength /></SR>} />
        <Route path="students/classes"  element={<SR roles={ADMIN_ONLY}><ClassMaster /></SR>} />

        {/* ── Staff ────────────────────────────────────────────────── */}
        <Route path="staff"                          element={<SR roles={SCHOOL_ROLES}><StaffList /></SR>} />
        <Route path="staff/add"                      element={<SR roles={ADMIN_ONLY}><AddEditStaff /></SR>} />
        <Route path="staff/view/:id"                 element={<SR roles={SCHOOL_ROLES}><ViewStaff /></SR>} />
        <Route path="staff/edit/:id"                 element={<SR roles={ADMIN_ONLY}><AddEditStaff /></SR>} />
        <Route path="staff/departments"              element={<SR roles={ADMIN_ONLY}><DepartmentMaster /></SR>} />
        <Route path="staff/designations"             element={<SR roles={ADMIN_ONLY}><DesignationMaster /></SR>} />
        <Route path="staff/dept-designation-mapping" element={<SR roles={ADMIN_ONLY}><DeptDesignationMapping /></SR>} />

        {/* ── Student Attendance ───────────────────────────────────── */}
        <Route path="attendance/mark"       element={<SR roles={SCHOOL_ROLES}><StudentAttendance /></SR>} />
        <Route path="attendance/date-wise"  element={<SR roles={SCHOOL_ROLES}><AttendanceRegister /></SR>} />
        <Route path="attendance/absent-log" element={<SR roles={SCHOOL_ROLES}><AbsentLog /></SR>} />
        <Route path="attendance/monthly"    element={<SR roles={SCHOOL_ROLES}><MonthlyAttendance /></SR>} />
        <Route path="attendance/summary"    element={<SR roles={SCHOOL_ROLES}><AttendanceSummary /></SR>} />

        {/* ── Staff Attendance ─────────────────────────────────────── */}
        <Route path="attendance/staff/shifts"         element={<SR roles={ADMIN_ONLY}><ShiftMaster /></SR>} />
        <Route path="attendance/staff/shift-assignment" element={<SR roles={ADMIN_ONLY}><ShiftAssignment /></SR>} />
        <Route path="attendance/staff/mark"           element={<SR roles={ADMIN_ONLY}><StaffAttendance /></SR>} />
        <Route path="attendance/staff/monthly"        element={<SR roles={ADMIN_ONLY}><StaffMonthlyReport /></SR>} />
        <Route path="attendance/staff/holidays"       element={<SR roles={ADMIN_ONLY}><HolidayMaster /></SR>} />
        <Route path="attendance/staff/leave-requests" element={<SR roles={ADMIN_ONLY}><LeaveRequests /></SR>} />
        <Route path="attendance/staff/leave-balance"  element={<SR roles={ADMIN_ONLY}><LeaveBalance /></SR>} />
        <Route path="attendance/staff/date-wise"      element={<SR roles={ADMIN_ONLY}><DateWiseStaffSummary /></SR>} />

        {/* ── Timetable ────────────────────────────────────────────── */}
        <Route path="timetable/add-update"          element={<SR roles={ADMIN_ONLY}><AddUpdateTimetable /></SR>} />
        <Route path="timetable/teacher"             element={<SR roles={SCHOOL_ROLES}><TeacherTimetable /></SR>} />
        <Route path="timetable/day-wise"            element={<SR roles={SCHOOL_ROLES}><DayWiseTimetable /></SR>} />
        <Route path="timetable/class-wise"          element={<SR roles={SCHOOL_ROLES}><ClassWiseTimetable /></SR>} />
        <Route path="timetable/workload"            element={<SR roles={SCHOOL_ROLES}><WorkloadReport /></SR>} />
        <Route path="timetable/substitute-report"   element={<SR roles={SCHOOL_ROLES}><SubstituteReport /></SR>} />
        <Route path="timetable/monthly-substitute"  element={<SR roles={SCHOOL_ROLES}><MonthlySubstituteReport /></SR>} />

        {/* ── CCE — Assign Subject & Test ──────────────────────────── */}
        <Route path="cce/exam-types"      element={<SR roles={ADMIN_ONLY}><ExamTypes /></SR>} />
        <Route path="cce/assign-subjects" element={<SR roles={ADMIN_ONLY}><AssignSubjects /></SR>} />
        <Route path="cce/enter-marks"     element={<SR roles={SCHOOL_ROLES}><EnterMarks /></SR>} />
        <Route path="cce/bulk-marks"      element={<SR roles={SCHOOL_ROLES}><BulkMarks /></SR>} />
        <Route path="cce/remarks"         element={<SR roles={ADMIN_ONLY}><RemarkMaster /></SR>} />
        <Route path="cce/signatures"      element={<SR roles={ADMIN_ONLY}><SignatureMaster /></SR>} />
        <Route path="cce/online-classes"  element={<SR roles={ADMIN_ONLY}><OnlineClasses /></SR>} />

        {/* ── CCE — Subject Allocation ─────────────────────────────── */}
        <Route path="cce/class-allocation"   element={<SR roles={ADMIN_ONLY}><ClassAllocation /></SR>} />
        <Route path="cce/teacher-allocation" element={<SR roles={ADMIN_ONLY}><TeacherAllocation /></SR>} />
        <Route path="cce/student-subjects"   element={<SR roles={ADMIN_ONLY}><StudentSubjects /></SR>} />
        <Route path="cce/multiple-subject-mapping" element={<SR roles={ADMIN_ONLY}><MultipleSubjectMapping /></SR>} />

        {/* ── Academics ────────────────────────────────────────────── */}
        <Route path="academics/grade-scale" element={<SR roles={ADMIN_ONLY}><GradeScale /></SR>} />
        <Route path="academics/calculation" element={<SR roles={ADMIN_ONLY}><CalculationMaster /></SR>} />
        <Route path="academics/results"     element={<SR roles={SCHOOL_ROLES}><ClassResults /></SR>} />
        <Route path="academics/student-notice" element={<SR roles={ADMIN_ONLY}><StudentNotice /></SR>} />
        <Route path="academics/staff-notice"   element={<SR roles={ADMIN_ONLY}><StaffNotice /></SR>} />
        <Route path="academics/datesheet"      element={<SR roles={ADMIN_ONLY}><DateSheet /></SR>} />
        <Route path="academics/study-material" element={<SR roles={ADMIN_ONLY}><StudyMaterial /></SR>} />
        <Route path="academics/homework/create" element={<SR roles={SCHOOL_ROLES}><CreateHomework /></SR>} />
        <Route path="academics/homework/report" element={<SR roles={SCHOOL_ROLES}><HomeworkReport /></SR>} />
        <Route path="academics/newsfeed/create" element={<SR roles={ADMIN_ONLY}><CreateNewsfeed /></SR>} />
        <Route path="academics/newsfeed"        element={<SR roles={ADMIN_ONLY}><NewsfeedList /></SR>} />
        <Route path="academics/event-calendar"  element={<SR roles={ADMIN_ONLY}><EventCalendar /></SR>} />

        {/* ── Masters ──────────────────────────────────────────────── */}
        <Route path="masters/subjects" element={<SR roles={ADMIN_ONLY}><MastersSubjects /></SR>} />
        <Route path="masters/periods"  element={<SR roles={ADMIN_ONLY}><MastersPeriods /></SR>} />
        <Route path="cce/grade-master" element={<SR roles={ADMIN_ONLY}><GradeMaster /></SR>} />
        <Route path="cce/test-master"  element={<SR roles={ADMIN_ONLY}><TestMaster /></SR>} />
        <Route path="cce/test-schedule" element={<SR roles={ADMIN_ONLY}><TestSchedule /></SR>} />
        <Route path="cce/co-scholastic-subjects" element={<SR roles={ADMIN_ONLY}><CoScholasticSubjectMaster /></SR>} />

        {/* ── Report Card ──────────────────────────────────────────── */}
        <Route path="report-card/generate" element={<SR roles={SCHOOL_ROLES}><GenerateReportCard /></SR>} />
        <Route path="report-card/bulk"     element={<SR roles={SCHOOL_ROLES}><BulkReportCards /></SR>} />

        {/* ── Library ──────────────────────────────────────────────── */}
        <Route path="library/books"       element={<SR roles={ADMIN_ONLY}><LibraryBooks /></SR>} />
        <Route path="library/copies"      element={<SR roles={ADMIN_ONLY}><LibraryCopies /></SR>} />
        <Route path="library/members"     element={<SR roles={SCHOOL_ROLES}><LibraryMembers /></SR>} />
        <Route path="library/circulation" element={<SR roles={SCHOOL_ROLES}><LibraryCirculation /></SR>} />
        <Route path="library/reservations" element={<SR roles={SCHOOL_ROLES}><LibraryReservations /></SR>} />
        <Route path="library/fines"       element={<SR roles={SCHOOL_ROLES}><LibraryFines /></SR>} />
        <Route path="library/policy"      element={<SR roles={ADMIN_ONLY}><LibraryPolicy /></SR>} />
        <Route path="library/ebooks"      element={<SR roles={SCHOOL_ROLES}><LibraryEbooks /></SR>} />
        <Route path="library/masters/authors"    element={<SR roles={ADMIN_ONLY}><LibraryMaster kind="authors" /></SR>} />
        <Route path="library/masters/publishers" element={<SR roles={ADMIN_ONLY}><LibraryMaster kind="publishers" /></SR>} />
        <Route path="library/masters/categories" element={<SR roles={ADMIN_ONLY}><LibraryMaster kind="categories" /></SR>} />
        <Route path="library/masters/languages"  element={<SR roles={ADMIN_ONLY}><LibraryMaster kind="languages" /></SR>} />
        <Route path="library/masters/racks"      element={<SR roles={ADMIN_ONLY}><LibraryMaster kind="racks" /></SR>} />
        <Route path="library/reports/*"   element={<SR roles={SCHOOL_ROLES}><LibraryReports /></SR>} />
        {/* Any remaining library path falls back to a placeholder */}
        <Route path="library/*" element={<SR roles={SCHOOL_ROLES}><LibraryPlaceholder /></SR>} />
      </Route>
    </Routes>
  )
}
