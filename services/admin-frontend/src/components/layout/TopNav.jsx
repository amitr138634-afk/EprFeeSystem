import { NavLink, Link, useNavigate, useLocation } from 'react-router-dom'
import { useState, useRef, useEffect } from 'react'
import { LogOut, ChevronDown, GraduationCap, Plus, Menu, X, Settings } from 'lucide-react'
import clsx from 'clsx'
import toast from 'react-hot-toast'
import useAuthStore from '../../store/authStore'
import { authApi } from '../../services/api'

/* ──────────────────────────────────────────────────────────────────────────
 * Nav config
 * ──────────────────────────────────────────────────────────────────────── */
const SCHOOL_ADMIN_NAV = [
  {
    label: 'Students',
    items: [
      { label: 'Student List',     to: '/students' },
      { label: 'Student Strength', to: '/students/strength' },
    ],
  },
  {
    label: 'Staff',
    items: [
      { label: 'Staff List',                    to: '/staff' },
      { label: 'Department Master',             to: '/staff/departments' },
      { label: 'Designation Master',            to: '/staff/designations' },
      { label: 'Department-Designation Master', to: '/staff/dept-designation-mapping' },
    ],
  },
  {
    label: 'Attendance',
    groups: [
      {
        title: 'Student Attendance',
        items: [
          { label: 'Student Attendance',          to: '/attendance/mark' },
          { label: 'Attendance Register',         to: '/attendance/date-wise' },
          { label: 'Absent Log',                  to: '/attendance/absent-log' },
          { label: 'Class Wise Attendance Status',to: '/attendance/monthly' },
          { label: 'Date Wise Summary',           to: '/attendance/summary' },
        ],
      },
      {
        title: 'Staff Attendance',
        items: [
          { label: 'Manage Shift',                 to: '/attendance/staff/shifts' },
          { label: 'Staff Attendance',             to: '/attendance/staff/mark' },
          { label: 'Monthly Staff Attendance Report', to: '/attendance/staff/monthly' },
          { label: 'Staff Holiday List',           to: '/attendance/staff/holidays' },
          { label: 'Staff Leave Request',          to: '/attendance/staff/leave-requests' },
          { label: 'Leave Balance Report',         to: '/attendance/staff/leave-balance' },
          { label: 'Date Wise Staff Summary',      to: '/attendance/staff/date-wise' },
        ],
      },
    ],
  },
  {
    label: 'Academics',
    items: [
      { label: 'Grade Scale',        to: '/academics/grade-scale' },
      { label: 'Calculation Master', to: '/academics/calculation' },
      { label: 'Class Results',      to: '/academics/results' },
      { label: 'Create Newsfeed',    to: '/academics/newsfeed/create' },
      { label: 'Newsfeed',           to: '/academics/newsfeed' },
    ],
  },
  {
    label: 'Masters',
    items: [
      { label: 'Subject Master', to: '/masters/subjects' },
      { label: 'Period Master',  to: '/masters/periods' },
      { label: 'Grade Master',   to: '/cce/grade-master' },
      { label: 'Test Master',    to: '/cce/test-master' },
      { label: 'Test Schedule',  to: '/cce/test-schedule' },
      { label: 'Co-Scholastic Subject Master', to: '/cce/co-scholastic-subjects' },
    ],
  },
  {
    label: 'Timetable',
    items: [
      { label: 'Add / Update Timetable',      to: '/timetable/add-update' },
      { label: 'View Teacher Timetable',      to: '/timetable/teacher' },
      { label: 'View Day Wise Timetable',     to: '/timetable/day-wise' },
      { label: 'Class Wise Timetable',        to: '/timetable/class-wise' },
      { label: 'Timetable Workload',          to: '/timetable/workload' },
      { label: 'Teacher Substitute Report',   to: '/timetable/substitute-report' },
      { label: 'Month Wise Substitute Report', to: '/timetable/monthly-substitute' },
    ],
  },
  {
    label: 'CCE',
    groups: [
      {
        title: 'Assign Subject & Test',
        items: [
          { label: 'Assign Subject & Test', to: '/cce/assign-subjects' },
          { label: 'Marks Feeding',         to: '/cce/enter-marks' },
          { label: 'Calculation Master',    to: '/academics/calculation' },
          { label: 'Remark Master',         to: '/cce/remarks' },
          { label: 'Signature Master',      to: '/cce/signatures' },
          { label: 'Generate Report Card',  to: '/report-card/generate' },
        ],
      },
      {
        title: 'Subject Allocation',
        items: [
          { label: 'Assign Subject',          to: '/cce/class-allocation' },
          { label: 'Add Subject (Student)',   to: '/cce/student-subjects' },
          { label: 'Multiple Subject Mapping', to: '/cce/multiple-subject-mapping' },
        ],
      },
      {
        title: 'Online Classes',
        items: [
          { label: 'Online Classes', to: '/cce/online-classes' },
        ],
      },
    ],
  },
  {
    label: 'Administration',
    groups: [
      {
        title: 'Salary',
        items: [
          { label: 'Salary Detail', to: '/administration/salary-detail' },
        ],
      },
    ],
  },
  {
    label: 'Report Card',
    items: [
      { label: 'Generate Report Card', to: '/report-card/generate' },
      { label: 'Bulk Report Cards',    to: '/report-card/bulk' },
    ],
  },
]

const SUPER_ADMIN_NAV = [
  {
    label: 'School Details',
    items: [
      { label: 'All Schools', to: '/schools' },
      { label: 'Add School',  to: '/schools/create', accent: true },
    ],
  },
  {
    label: 'Users',
    items: [
      { label: 'All Users',   to: '/users' },
      { label: 'Create User', to: '/users/create', accent: true },
    ],
  },
  {
    label: 'Access Control',
    items: [
      { label: 'School Menu Config', to: '/school-menus' },
    ],
  },
]

const COLS_CLASS = { 1: 'grid-cols-1', 2: 'grid-cols-2', 3: 'grid-cols-3' }
const COLS_WIDTH = { 1: 'min-w-[220px]', 2: 'min-w-[500px]', 3: 'min-w-[700px]' }

function NavEntry({ entry }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  const location = useLocation()

  const allItems = entry.groups
    ? entry.groups.flatMap(g => g.items)
    : (entry.items || [])
  const isParentActive = allItems.some(it => location.pathname.startsWith(it.to))

  useEffect(() => {
    if (!open) return
    const handler = e => { if (ref.current && !ref.current.contains(e.target)) setOpen(false) }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [open])

  if (!entry.items && !entry.groups) {
    return (
      <NavLink
        to={entry.to}
        end={entry.end}
        className={({ isActive }) => clsx(
          'px-3 py-1.5 text-[13px] font-medium rounded-lg transition-colors duration-150 whitespace-nowrap',
          isActive ? 'text-green-700 bg-green-50' : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
        )}
      >
        {entry.label}
      </NavLink>
    )
  }

  const cols = entry.cols || (entry.groups ? 2 : 1)
  const hasGroups = !!entry.groups

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen(v => !v)}
        className={clsx(
          'flex items-center gap-1 px-3 py-1.5 text-[13px] font-medium rounded-lg transition-colors duration-150 whitespace-nowrap',
          open || isParentActive
            ? 'text-green-700 bg-green-50'
            : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
        )}
      >
        {entry.label}
        <ChevronDown size={14} className={clsx('text-gray-400 transition-transform duration-200 mt-px', open && 'rotate-180')} />
      </button>

      <div className={clsx(
        'absolute top-[calc(100%+6px)] z-50',
        hasGroups ? 'left-1/2 -translate-x-1/2' : 'left-0',
        !open && 'pointer-events-none'
      )}>
        <div className={clsx(
          'bg-white rounded-2xl border border-gray-100 ring-1 ring-black/5 shadow-xl shadow-gray-300/40 overflow-hidden',
          'transition-all duration-200 ease-out origin-top',
          COLS_WIDTH[cols] || 'min-w-[220px]',
          open ? 'opacity-100 scale-100 translate-y-0' : 'opacity-0 scale-95 -translate-y-2'
        )}>
          {hasGroups ? (
            <div className={clsx('grid divide-x divide-gray-50', COLS_CLASS[cols] || 'grid-cols-2')}>
              {entry.groups.map(group => (
                <div key={group.title} className="py-2.5 px-1.5">
                  <p className="px-3 pt-1 pb-1.5 text-[11px] font-semibold uppercase tracking-wide text-gray-400">
                    {group.title}
                  </p>
                  {group.items.map(item => (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      onClick={() => setOpen(false)}
                      className={({ isActive }) => clsx(
                        'flex items-center px-3 py-2 text-[13px] rounded-lg mx-1 transition-colors duration-100',
                        isActive ? 'bg-green-50 text-green-700 font-medium' : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                      )}
                    >
                      {item.label}
                    </NavLink>
                  ))}
                </div>
              ))}
            </div>
          ) : (
            <div className="p-1.5">
              {entry.items.map(item => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={() => setOpen(false)}
                  className={({ isActive }) => clsx(
                    'flex items-center gap-2 px-3 py-2 text-[13px] rounded-lg mx-0.5 whitespace-nowrap transition-colors duration-100',
                    isActive
                      ? 'bg-green-50 text-green-700 font-medium'
                      : item.accent
                        ? 'text-green-700 font-medium hover:bg-green-50'
                        : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                  )}
                >
                  {item.accent && <Plus size={14} className="shrink-0" />}
                  {item.label}
                </NavLink>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

/* ──────────────────────────────────────────────────────────────────────────
 * Mobile nav (drawer) — used below the `lg` breakpoint
 * ──────────────────────────────────────────────────────────────────────── */
function MobileLink({ item, onNavigate }) {
  return (
    <NavLink
      to={item.to}
      onClick={onNavigate}
      className={({ isActive }) => clsx(
        'flex items-center gap-2 ml-1 px-3 py-2 rounded-lg text-sm transition-colors duration-100',
        isActive
          ? 'bg-green-50 text-green-700 font-medium'
          : item.accent
            ? 'text-green-700 font-medium hover:bg-green-50'
            : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
      )}
    >
      {item.accent && <Plus size={14} className="shrink-0" />}
      {item.label}
    </NavLink>
  )
}

function MobileNavEntry({ entry, onNavigate }) {
  const location = useLocation()
  const allItems = entry.groups ? entry.groups.flatMap(g => g.items) : (entry.items || [])
  const active = entry.to
    ? location.pathname.startsWith(entry.to)
    : allItems.some(it => location.pathname.startsWith(it.to))
  const [open, setOpen] = useState(active)

  if (!entry.items && !entry.groups) {
    return (
      <NavLink
        to={entry.to}
        end={entry.end}
        onClick={onNavigate}
        className={({ isActive }) => clsx(
          'block px-3 py-2.5 rounded-lg text-sm font-medium transition-colors',
          isActive ? 'bg-green-50 text-green-700' : 'text-gray-700 hover:bg-gray-50'
        )}
      >
        {entry.label}
      </NavLink>
    )
  }

  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen(v => !v)}
        className={clsx(
          'w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-semibold transition-colors',
          active ? 'text-green-700' : 'text-gray-800 hover:bg-gray-50'
        )}
      >
        {entry.label}
        <ChevronDown size={15} className={clsx('transition-transform duration-200', open && 'rotate-180')} />
      </button>
      {open && (
        <div className="pb-1">
          {entry.groups
            ? entry.groups.map(group => (
                <div key={group.title} className="mb-1">
                  <p className="px-3 pt-2 pb-1 text-[10px] font-bold uppercase tracking-widest text-green-600">
                    {group.title}
                  </p>
                  {group.items.map(item => <MobileLink key={item.to} item={item} onNavigate={onNavigate} />)}
                </div>
              ))
            : entry.items.map(item => <MobileLink key={item.to} item={item} onNavigate={onNavigate} />)}
        </div>
      )}
    </div>
  )
}

function MobileNav({ open, onClose, nav, user, brandName, panelLabel, onLogout }) {
  useEffect(() => {
    if (!open) return
    const onKey = e => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [open, onClose])

  return (
    <div className="lg:hidden" aria-hidden={!open}>
      {/* Backdrop */}
      <div
        onClick={onClose}
        className={clsx(
          'fixed inset-0 z-40 bg-black/40 transition-opacity duration-300',
          open ? 'opacity-100' : 'opacity-0 pointer-events-none'
        )}
      />
      {/* Drawer */}
      <aside
        className={clsx(
          'fixed top-0 left-0 z-50 h-full w-[82%] max-w-xs bg-white shadow-xl flex flex-col',
          'transition-transform duration-300 ease-out',
          open ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        <div className="flex items-center justify-between px-4 h-14 border-b border-gray-200 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-green-600 flex items-center justify-center shrink-0">
              <GraduationCap size={16} className="text-white" />
            </div>
            <div className="leading-tight min-w-0">
              <p className="text-sm font-bold text-gray-900 leading-none truncate">{brandName}</p>
              <p className="text-[10px] text-gray-400 leading-none mt-0.5">{panelLabel}</p>
            </div>
          </div>
          <button onClick={onClose} aria-label="Close menu" className="p-2 -mr-1 rounded-lg hover:bg-gray-100 text-gray-500">
            <X size={18} />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-2 py-3 space-y-0.5">
          {nav.map(entry => <MobileNavEntry key={entry.label} entry={entry} onNavigate={onClose} />)}
        </nav>

        <div className="border-t border-gray-200 p-3 shrink-0">
          <div className="flex items-center gap-3 px-1 mb-2">
            <div className="w-9 h-9 rounded-full bg-green-100 border border-green-200 text-green-700 flex items-center justify-center font-semibold text-sm shrink-0">
              {(user?.full_name || 'A').charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-gray-900 truncate">{user?.full_name}</p>
              <p className="text-[11px] text-gray-400 capitalize truncate">{user?.role?.replace('_', ' ')}</p>
            </div>
          </div>
          <button
            onClick={() => { onClose(); onLogout() }}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-red-600 hover:bg-red-50 transition-colors"
          >
            <LogOut size={15} /> Logout
          </button>
        </div>
      </aside>
    </div>
  )
}

// Right-aligned "User Management" dropdown shown near the user/logout area —
// only for users who hold the Access Control permission.
function UserMgmtDropdown() {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  useEffect(() => {
    if (!open) return
    const handler = e => { if (ref.current && !ref.current.contains(e.target)) setOpen(false) }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [open])

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen(v => !v)}
        title="User Management"
        aria-label="User Management"
        className={clsx(
          'p-2 rounded-lg transition-colors duration-150',
          open ? 'text-green-700 bg-green-50' : 'text-gray-400 hover:text-gray-600 hover:bg-gray-100'
        )}
      >
        <Settings size={16} className={clsx('transition-transform duration-200', open && 'rotate-90')} />
      </button>
      <div className={clsx('absolute top-[calc(100%+6px)] right-0 z-50', !open && 'pointer-events-none')}>
        <div className={clsx(
          'bg-white rounded-2xl border border-gray-100 ring-1 ring-black/5 shadow-xl shadow-gray-300/40 overflow-hidden min-w-[210px]',
          'transition-all duration-200 ease-out origin-top-right',
          open ? 'opacity-100 scale-100 translate-y-0' : 'opacity-0 scale-95 -translate-y-2'
        )}>
          <div className="p-1.5">
            <NavLink
              to="/user-access"
              onClick={() => setOpen(false)}
              className={({ isActive }) => clsx(
                'flex items-center gap-2 px-3 py-2 text-[13px] rounded-lg mx-0.5 whitespace-nowrap transition-colors duration-100',
                isActive ? 'bg-green-50 text-green-700 font-medium' : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
              )}
            >
              User Menu Access
            </NavLink>
          </div>
        </div>
      </div>
    </div>
  )
}

// Transform the backend effective-menu tree into the NavEntry shape this
// component renders. 3-level branches become {label, groups:[{title, items}]};
// 2-level become {label, items:[{label, to}]}; leaf tops become {label, to}.
function menusToNav(menus) {
  return (menus || []).map(top => {
    const kids = top.children || []
    if (kids.length === 0) return { label: top.label, to: top.url_path || '#' }
    const hasGroups = kids.some(c => (c.children || []).length > 0)
    if (hasGroups) {
      return {
        label: top.label,
        groups: kids.map(g => ({
          title: g.label,
          items: (g.children || []).map(i => ({ label: i.label, to: i.url_path || '#' })),
        })),
      }
    }
    return { label: top.label, items: kids.map(c => ({ label: c.label, to: c.url_path || '#' })) }
  })
}

export default function TopNav() {
  const { user, logout, menus, canManageAccess } = useAuthStore()
  const navigate = useNavigate()
  const [mobileOpen, setMobileOpen] = useState(false)
  const isSuperAdmin = user?.role === 'super_admin'

  // Super Admin keeps a fixed nav (its own management UI isn't part of the
  // dynamic menu system it administers). Everyone else gets RBAC-driven menus.
  let nav
  if (isSuperAdmin) {
    nav = SUPER_ADMIN_NAV
  } else {
    nav = menusToNav(menus)
    // NOTE: the user-access tool is NOT in the center nav — it's a right-side
    // dropdown near the user/logout area (see below), shown only to holders of
    // the Access Control permission.
  }
  const brandName = isSuperAdmin ? 'Shyam Enterprise' : (user?.school_name || 'Shyam Enterprise')
  const panelLabel = isSuperAdmin ? 'Super Admin' : 'Admin Panel'

  const handleLogout = async () => {
    try {
      const refresh = localStorage.getItem('refresh_token')
      if (refresh) await authApi.logout(refresh)
    } catch (_) {}
    logout()
    navigate('/login')
    toast.success('Logged out')
  }

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-gray-100 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
      <div className="max-w-screen-2xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">

        {/* Left: hamburger (mobile) + brand */}
        <div className="flex items-center gap-1.5 min-w-0">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Open menu"
            className="lg:hidden p-2 -ml-2 rounded-lg hover:bg-gray-100 text-gray-600"
          >
            <Menu size={20} />
          </button>

          <Link
            to="/"
            title="Go to Dashboard"
            className="flex items-center gap-2.5 min-w-0 rounded-lg px-1 py-1 hover:bg-gray-50 transition-colors duration-150"
          >
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-green-500 to-emerald-600 flex items-center justify-center shrink-0 shadow-sm">
              <GraduationCap size={16} className="text-white" />
            </div>
            <div className="leading-tight min-w-0">
              <p className="text-[15px] font-semibold tracking-tight text-gray-900 leading-none truncate max-w-[44vw] sm:max-w-none">{brandName}</p>
              <p className="text-[11px] text-gray-400 leading-none mt-1">{panelLabel}</p>
            </div>
          </Link>
        </div>

        {/* Center: desktop nav */}
        <nav className="hidden lg:flex items-center justify-center gap-1 flex-1 flex-wrap">
          {nav.map(entry => <NavEntry key={entry.label} entry={entry} />)}
        </nav>

        {/* Right side */}
        <div className="flex items-center gap-2.5 shrink-0 pl-3 lg:border-l lg:border-gray-100">
          {canManageAccess && <UserMgmtDropdown />}
          <button
            onClick={handleLogout}
            title="Logout"
            className="hidden sm:inline-flex p-2 rounded-lg hover:bg-gray-100 text-gray-400 hover:text-gray-600 transition-colors duration-150"
          >
            <LogOut size={16} />
          </button>
        </div>
      </div>

      <MobileNav
        open={mobileOpen}
        onClose={() => setMobileOpen(false)}
        nav={nav}
        user={user}
        brandName={brandName}
        panelLabel={panelLabel}
        onLogout={handleLogout}
      />
    </header>
  )
}
