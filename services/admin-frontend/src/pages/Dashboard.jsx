import { useQuery } from '@tanstack/react-query'
import { NavLink } from 'react-router-dom'
import {
  Gift, Users, Repeat, ArrowRight, UserX, CalendarClock, CheckCircle2,
  BookOpen, CalendarDays, Inbox, PartyPopper,
} from 'lucide-react'
import { adminApi, academicsApi } from '../services/api'

// Shared card shell — colored icon badge + title + optional count badge on
// the left, "View All" pill on the right; hover lift + a staggered
// fade/slide-in on mount (tailwindcss-animate's plain `animate-in` utilities,
// not Radix-driven — just a nicer entrance than everything popping in at once).
function DashboardCard({ icon: Icon, iconBg, title, to, badge, badgeTone = 'red', delay = 0, children }) {
  const badgeTones = {
    red: 'bg-red-100 text-red-600',
    amber: 'bg-amber-100 text-amber-700',
  }
  return (
    <div
      className="card p-5 hover:shadow-lg hover:-translate-y-0.5 transition-all duration-300 animate-in fade-in slide-in-from-bottom-3"
      style={{ animationDelay: `${delay}ms`, animationDuration: '500ms', animationFillMode: 'backwards' }}
    >
      <div className="flex items-center justify-between mb-4 gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          {Icon && (
            <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 shadow-sm ${iconBg}`}>
              <Icon size={15} className="text-white" />
            </div>
          )}
          <h3 className="text-sm font-bold text-gray-900 truncate">{title}</h3>
          {!!badge && (
            <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full shrink-0 ${badgeTones[badgeTone]}`}>
              {badge}
            </span>
          )}
        </div>
        {to && (
          <NavLink
            to={to}
            className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-green-600 text-white
                       hover:bg-green-700 hover:shadow-md active:scale-95
                       transition-all duration-150 shrink-0"
          >
            View All
          </NavLink>
        )}
      </div>
      {children}
    </div>
  )
}

function SkeletonList() {
  return (
    <div className="space-y-2">
      {[1, 2, 3].map(i => <div key={i} className="h-9 bg-gray-100 rounded-lg animate-pulse" style={{ animationDelay: `${i * 80}ms` }} />)}
    </div>
  )
}

function EmptyState({ text, icon: Icon = Inbox }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 py-9 text-gray-300">
      <Icon size={26} strokeWidth={1.5} />
      <p className="text-sm text-gray-400">{text}</p>
    </div>
  )
}

function PersonRow({ name, sub }) {
  return (
    <li className="flex items-center justify-between py-2 px-2 -mx-2 rounded-lg border-b border-gray-100 last:border-0 hover:bg-gray-50 transition-colors duration-150">
      <span className="text-sm font-medium text-gray-800 truncate">{name}</span>
      {sub && <span className="text-xs text-gray-400 ml-2 shrink-0">{sub}</span>}
    </li>
  )
}

function BirthdayRow({ name, sub }) {
  return (
    <li className="flex items-center gap-3 p-2.5 rounded-xl bg-gradient-to-r from-fuchsia-50 to-pink-50
                    hover:shadow-sm hover:-translate-y-px transition-all duration-200">
      <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-fuchsia-500 to-pink-600 flex items-center justify-center shrink-0 shadow-sm">
        <Gift size={15} className="text-white" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-gray-800 truncate">{name}</p>
        {sub && <p className="text-xs text-gray-400">{sub}</p>}
      </div>
    </li>
  )
}

function EventRow({ title, date, color }) {
  const d = new Date(date + 'T00:00:00')
  return (
    <li className="flex items-center gap-3 py-2 px-2 -mx-2 rounded-lg border-b border-gray-100 last:border-0 hover:bg-gray-50 transition-colors duration-150 group">
      <span
        className="w-2.5 h-2.5 rounded-full shrink-0 ring-4 ring-transparent group-hover:ring-opacity-20 transition-all duration-200"
        style={{ backgroundColor: color, boxShadow: `0 0 0 4px ${color}22` }}
      />
      <span className="text-sm font-medium text-gray-800 truncate flex-1">{title}</span>
      <span className="text-xs text-gray-400 shrink-0">
        {d.toLocaleDateString('en-US', { day: 'numeric', month: 'short' })}
      </span>
    </li>
  )
}

// Plain quick-access tile for a feature that's already fully built elsewhere
// (Teachers Timetable, Substitute Report) — there's no sensible "preview"
// content for either without first picking a teacher/date, so this is just
// a clearly-labeled shortcut into the existing page rather than a live widget.
function QuickLinkCard({ to, icon: Icon, iconBg, title, description, delay = 0 }) {
  return (
    <NavLink
      to={to}
      className="card p-5 flex items-center gap-4 hover:shadow-lg hover:-translate-y-0.5 hover:border-gray-300
                 transition-all duration-300 group animate-in fade-in slide-in-from-bottom-3"
      style={{ animationDelay: `${delay}ms`, animationDuration: '500ms', animationFillMode: 'backwards' }}
    >
      <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 shadow-sm
                       transition-transform duration-300 group-hover:scale-110 group-hover:rotate-3 ${iconBg}`}>
        <Icon size={20} className="text-white" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-bold text-gray-900">{title}</p>
        <p className="text-xs text-gray-400 mt-0.5">{description}</p>
      </div>
      <ArrowRight size={16} className="text-gray-300 group-hover:text-gray-600 group-hover:translate-x-1 transition-all duration-300 shrink-0" />
    </NavLink>
  )
}

export default function Dashboard() {

  const { data, isLoading } = useQuery({
    queryKey: ['dashboard-stats'],
    queryFn: () => adminApi.dashboardStats().then(r => r.data),
  })

  // Upcoming events — unfiltered (no month param) so this isn't blind to
  // events starting next month; filtered/sorted/capped client-side since
  // the dashboard only ever needs a short preview, not the full calendar.
  const { data: eventsData, isLoading: eventsLoading } = useQuery({
    queryKey: ['dashboard-upcoming-events'],
    queryFn: () => academicsApi.events().then(r => r.data),
  })
  const todayIso = new Date().toISOString().slice(0, 10)
  const upcomingEvents = (Array.isArray(eventsData) ? eventsData : (eventsData?.results || []))
    .filter(e => e.status === 'published' && e.end_date >= todayIso)
    .sort((a, b) => a.start_date.localeCompare(b.start_date))
    .slice(0, 5)

  const absentStaff       = data?.absent_staff || []
  const leaveRequests     = data?.today_leave_requests || []
  const studentBirthdays  = data?.student_birthdays || []
  const staffBirthdays    = data?.staff_birthdays || []
  const absentStudents    = data?.absent_students || []
  const attendanceStatus  = data?.class_attendance_status || []
  const hwStatus          = data?.class_hw_status || []

  return (
    <div className="space-y-5">

      {/* Row 1 — Absent Staff · Leave Request · Birthday */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">

        <DashboardCard
          icon={UserX} iconBg="bg-gradient-to-br from-rose-500 to-red-600"
          title="Absent Staff" to="/attendance/staff/date-wise"
          badge={absentStaff.length} delay={0}
        >
          {isLoading ? <SkeletonList /> : absentStaff.length ? (
            <ul>
              {absentStaff.map((s, i) => <PersonRow key={i} name={s.name} sub={s.designation} />)}
            </ul>
          ) : <EmptyState text="No data available" icon={CheckCircle2} />}
        </DashboardCard>

        <DashboardCard
          icon={CalendarClock} iconBg="bg-gradient-to-br from-amber-500 to-orange-600"
          title="Today's Leave Request" to="/attendance/staff/leave-requests"
          badge={leaveRequests.length} badgeTone="amber" delay={60}
        >
          {isLoading ? <SkeletonList /> : leaveRequests.length ? (
            <ul className="space-y-1">
              {leaveRequests.map((l, i) => (
                <li key={i} className="py-2 px-2 -mx-2 rounded-lg border-b border-gray-100 last:border-0 hover:bg-amber-50/60 transition-colors duration-150">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-gray-800 truncate">{l.staff_name}</span>
                    {l.leave_type && <span className="badge badge-yellow ml-2 shrink-0">{l.leave_type}</span>}
                  </div>
                  <p className="text-xs text-gray-400 mt-0.5">{l.from_date} → {l.to_date}</p>
                </li>
              ))}
            </ul>
          ) : <EmptyState text="No leave requests" icon={CheckCircle2} />}
        </DashboardCard>

        <DashboardCard
          icon={Gift} iconBg="bg-gradient-to-br from-fuchsia-500 to-pink-600"
          title="Today's Birthday" to="/students" delay={120}
        >
          {isLoading ? <SkeletonList /> : studentBirthdays.length ? (
            <ul className="space-y-2">
              {studentBirthdays.map((b, i) => <BirthdayRow key={i} name={b.name} sub={b.class_section} />)}
            </ul>
          ) : <EmptyState text="No birthdays today" icon={PartyPopper} />}
        </DashboardCard>
      </div>

      {/* Row 2 — Absent/Leave Students · Staff Birthday */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">

        <DashboardCard
          icon={Users} iconBg="bg-gradient-to-br from-red-500 to-rose-600"
          title="Absent / Leave Student's" to="/attendance/absent-log"
          badge={absentStudents.length} delay={0}
        >
          {isLoading ? <SkeletonList /> : absentStudents.length ? (
            <ul>
              {absentStudents.map((s, i) => (
                <li key={i} className="flex items-center justify-between py-2 px-2 -mx-2 rounded-lg border-b border-gray-100 last:border-0 hover:bg-red-50/50 transition-colors duration-150">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-gray-800 truncate">{s.name}</p>
                    <p className="text-xs text-gray-400">{s.class_section}</p>
                  </div>
                  <span className={`badge ml-2 shrink-0 ${s.type === 'Leave' ? 'badge-yellow' : 'badge-red'}`}>{s.type}</span>
                </li>
              ))}
            </ul>
          ) : <EmptyState text="No data available" icon={CheckCircle2} />}
        </DashboardCard>

        <DashboardCard
          icon={Gift} iconBg="bg-gradient-to-br from-violet-500 to-purple-600"
          title="Today's Staff Birthday" to="/staff" delay={60}
        >
          {isLoading ? <SkeletonList /> : staffBirthdays.length ? (
            <ul className="space-y-2">
              {staffBirthdays.map((b, i) => <BirthdayRow key={i} name={b.name} sub={b.designation} />)}
            </ul>
          ) : <EmptyState text="No staff birthdays" icon={PartyPopper} />}
        </DashboardCard>
      </div>

      {/* Row 3 — Class Attendance Status · Class HW Status */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">

        <DashboardCard
          icon={CheckCircle2} iconBg="bg-gradient-to-br from-blue-500 to-cyan-600"
          title="Today's Class Attendance Status" to="/attendance/summary" delay={0}
        >
          {isLoading ? <SkeletonList /> : attendanceStatus.length ? (
            <>
              <div className="flex flex-wrap gap-1.5">
                {attendanceStatus.map((c, i) => (
                  <span
                    key={i}
                    title={c.marked ? `${c.present}/${c.total} present` : 'Not marked'}
                    className={`px-2 py-1 rounded-md text-xs font-medium border cursor-default
                               hover:scale-105 hover:shadow-sm transition-all duration-150 ${
                      c.marked
                        ? 'bg-green-50 text-green-700 border-green-200'
                        : 'bg-gray-50 text-gray-400 border-gray-200'
                    }`}
                  >
                    {c.label}
                  </span>
                ))}
              </div>
              <div className="flex items-center gap-4 mt-3 text-xs text-gray-400">
                <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded bg-green-500 inline-block" /> Marked</span>
                <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded bg-gray-300 inline-block" /> Not marked</span>
              </div>
            </>
          ) : <EmptyState text="No classes configured" />}
        </DashboardCard>

        <DashboardCard
          icon={BookOpen} iconBg="bg-gradient-to-br from-indigo-500 to-blue-600"
          title="Today's Class HW Status" delay={60}
        >
          {isLoading ? <SkeletonList /> : hwStatus.length ? (
            <div className="flex flex-wrap gap-1.5">
              {hwStatus.map((c, i) => (
                <span
                  key={i}
                  title="Not marked"
                  className="px-2 py-1 rounded-md text-xs font-medium border bg-gray-50 text-gray-400 border-gray-200
                             cursor-default hover:scale-105 hover:shadow-sm transition-all duration-150"
                >
                  {c.label}
                </span>
              ))}
            </div>
          ) : <EmptyState text="No classes configured" />}
        </DashboardCard>
      </div>

      {/* Row 4 — Event Calendar · Teachers Timetable · Substitute Report */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">

        <DashboardCard
          icon={CalendarDays} iconBg="bg-gradient-to-br from-teal-500 to-emerald-600"
          title="Upcoming Events" to="/academics/event-calendar" delay={0}
        >
          {eventsLoading ? <SkeletonList /> : upcomingEvents.length ? (
            <ul>
              {upcomingEvents.map(e => <EventRow key={e.id} title={e.title} date={e.start_date} color={e.color} />)}
            </ul>
          ) : <EmptyState text="No upcoming events" icon={CalendarDays} />}
        </DashboardCard>

        <QuickLinkCard
          to="/timetable/teacher"
          icon={Users}
          iconBg="bg-gradient-to-br from-sky-500 to-blue-600"
          title="Teachers Timetable"
          description="View any teacher's weekly schedule"
          delay={60}
        />

        <QuickLinkCard
          to="/timetable/substitute-report"
          icon={Repeat}
          iconBg="bg-gradient-to-br from-orange-500 to-amber-600"
          title="Teacher Substitute Report"
          description="See substitute assignments for absent teachers"
          delay={120}
        />
      </div>

    </div>
  )
}
