import { NavLink, Link, useNavigate, useLocation } from 'react-router-dom'
import { useState, useRef, useEffect } from 'react'
import {
  LogOut, ChevronDown, GraduationCap, Plus, Menu, X, Settings, ArrowLeftRight,
  Users, Briefcase, UserCheck, BookOpen, Calendar, ClipboardList, FileText,
  Bell, Building2, ShieldCheck, LayoutGrid,
} from 'lucide-react'
import clsx from 'clsx'
import toast from 'react-hot-toast'
import useAuthStore from '../../store/authStore'
import { authApi } from '../../services/api'

/* ──────────────────────────────────────────────────────────────────────────
 * Recently-added menu items get a small "New" pill next to their label.
 * Add a route here when you ship a new page; remove it once it's no longer new.
 * ──────────────────────────────────────────────────────────────────────── */
const NEW_MENU_PATHS = new Set([
  '/attendance/staff/shift-assignment',
])

function NewBadge() {
  return (
    <span className="ml-1.5 px-1.5 py-0.5 rounded-full bg-green-100 text-green-700 text-[9px] font-bold uppercase tracking-wide align-middle">
      New
    </span>
  )
}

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

// Top-level nav labels come from the RBAC-driven menu tree (menusToNav), not
// a fixed code — mapped by label text with a generic fallback so any new
// menu still renders a reasonable icon.
const LABEL_ICONS = {
  'Students': Users,
  'Staff': Briefcase,
  'Attendance': UserCheck,
  'Academics': BookOpen,
  'Masters': Settings,
  'Timetable': Calendar,
  'CCE': ClipboardList,
  'Report Card': FileText,
  'School Details': Building2,
  'Users': Users,
  'Access Control': ShieldCheck,
}
const iconFor = label => LABEL_ICONS[label] || LayoutGrid

function NavEntry({ entry }) {
  const [open, setOpen] = useState(false)
  // Grouped menus: first two group headings start open (so the panel isn't
  // empty on appearance); the rest stay collapsed until their heading is
  // clicked. Each heading toggles independently — opening one doesn't
  // collapse another. Matches Fees Panel's DropPanel exactly (single column,
  // not a side-by-side grid).
  const [openGroups, setOpenGroups] = useState(() => new Set(entry.groups ? [0, 1] : []))
  const toggleGroup = i => setOpenGroups(prev => {
    const next = new Set(prev)
    next.has(i) ? next.delete(i) : next.add(i)
    return next
  })
  const ref = useRef(null)
  const location = useLocation()
  const Icon = iconFor(entry.label)

  const allItems = [
    ...(entry.items || []),
    ...(entry.groups || []).flatMap(g => g.items),
  ]
  const isParentActive = entry.to
    ? location.pathname.startsWith(entry.to)
    : allItems.some(it => location.pathname.startsWith(it.to))

  useEffect(() => {
    if (!open) return
    const handler = e => { if (ref.current && !ref.current.contains(e.target)) setOpen(false) }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [open])

  const pillBase = 'flex items-center gap-1.5 px-3 py-2 rounded-full text-[13px] font-medium transition-all duration-150 whitespace-nowrap'
  const pillActive = 'bg-green-50 text-green-700'
  const pillInactive = 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'

  if (!entry.items && !entry.groups) {
    return (
      <NavLink
        to={entry.to}
        end={entry.end}
        className={({ isActive }) => clsx(pillBase, isActive ? pillActive : pillInactive)}
      >
        <Icon size={14} className="shrink-0" />{entry.label}
      </NavLink>
    )
  }

  const hasGroups = (entry.groups || []).length > 0
  const ungroupedItems = hasGroups ? (entry.items || []) : []

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen(v => !v)}
        className={clsx(pillBase, open || isParentActive ? pillActive : pillInactive)}
      >
        <Icon size={14} className="shrink-0" />
        {entry.label}
        <ChevronDown size={12} className={clsx('text-gray-400 transition-transform duration-200', open && 'rotate-180')} />
      </button>

      <div className={clsx('absolute top-[calc(100%+8px)] left-0 z-[100]', !open && 'pointer-events-none')}>
        <div className={clsx(
          'bg-white rounded-2xl border border-gray-100 shadow-[0_8px_40px_rgba(0,0,0,0.14)] overflow-hidden',
          'transition-all duration-200 ease-out origin-top',
          hasGroups ? 'w-[260px] p-2 max-h-[70vh] overflow-y-auto scrollbar-hide' : 'min-w-[200px] py-2',
          open ? 'opacity-100 scale-100 translate-y-0' : 'opacity-0 scale-95 -translate-y-2'
        )}>
          {hasGroups ? (
            <>
              {ungroupedItems.length > 0 && (
                <div className="mb-1 pb-1 border-b border-gray-100">
                  {ungroupedItems.map(item => (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      onClick={() => setOpen(false)}
                      className={({ isActive }) => clsx(
                        'block px-4 py-2 text-[13px] rounded-xl transition-colors duration-100',
                        isActive ? 'bg-green-50 text-green-700 font-semibold' : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                      )}
                    >
                      {item.label}
                      {NEW_MENU_PATHS.has(item.to) && <NewBadge />}
                    </NavLink>
                  ))}
                </div>
              )}
              {entry.groups.map((group, i) => {
              const isGroupOpen = openGroups.has(i)
              return (
                <div key={group.title} className="mb-1 last:mb-0">
                  <button
                    type="button"
                    onClick={() => toggleGroup(i)}
                    className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl
                               text-[11px] font-bold uppercase tracking-widest text-green-600
                               hover:bg-gray-50 transition-colors"
                  >
                    {group.title}
                    <ChevronDown size={12} className={clsx('shrink-0 transition-transform duration-200', isGroupOpen && 'rotate-180')} />
                  </button>
                  {isGroupOpen && (
                    <div className="pb-1">
                      {group.items.map(item => (
                        <NavLink
                          key={item.to}
                          to={item.to}
                          onClick={() => setOpen(false)}
                          className={({ isActive }) => clsx(
                            'block px-4 py-2 text-[13px] rounded-xl transition-colors duration-100',
                            isActive ? 'bg-green-50 text-green-700 font-semibold' : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                          )}
                        >
                          {item.label}
                          {NEW_MENU_PATHS.has(item.to) && <NewBadge />}
                        </NavLink>
                      ))}
                    </div>
                  )}
                </div>
              )
            })}
            </>
          ) : (
            <div className="px-0">
              {entry.items.map(item => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={() => setOpen(false)}
                  className={({ isActive }) => clsx(
                    'flex items-center gap-2 px-4 py-2 text-[13px] whitespace-nowrap transition-colors duration-100',
                    isActive
                      ? 'bg-green-50 text-green-700 font-semibold'
                      : item.accent
                        ? 'text-green-700 font-medium hover:bg-green-50'
                        : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                  )}
                >
                  {item.accent && <Plus size={14} className="shrink-0" />}
                  {item.label}
                  {NEW_MENU_PATHS.has(item.to) && <NewBadge />}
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
 * Mobile nav (drawer) — slides from the right, matching the Fees Panel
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
      {NEW_MENU_PATHS.has(item.to) && <NewBadge />}
    </NavLink>
  )
}

function MobileNavEntry({ entry, onNavigate }) {
  const location = useLocation()
  const Icon = iconFor(entry.label)
  const hasGroups = (entry.groups || []).length > 0
  const allItems = [
    ...(entry.items || []),
    ...(entry.groups || []).flatMap(g => g.items),
  ]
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
          'flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium transition-colors',
          isActive ? 'bg-green-600 text-white' : 'text-gray-700 hover:bg-gray-100'
        )}
      >
        <Icon size={17} />{entry.label}
      </NavLink>
    )
  }

  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen(v => !v)}
        className={clsx(
          'w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-semibold transition-colors',
          active ? 'text-green-700 bg-green-50' : 'text-gray-700 hover:bg-gray-100'
        )}
      >
        <Icon size={17} /><span className="flex-1 text-left">{entry.label}</span>
        <ChevronDown size={14} className={clsx('transition-transform duration-200', open && 'rotate-180')} />
      </button>
      {open && (
        <div className="pl-9 space-y-0.5 mt-0.5 pb-1">
          {hasGroups ? (
            <>
              {(entry.items || []).map(item => <MobileLink key={item.to} item={item} onNavigate={onNavigate} />)}
              {entry.groups.map(group => (
                <div key={group.title} className="mb-1">
                  <p className="px-3 pt-2 pb-1 text-[10px] font-bold uppercase tracking-widest text-green-600">
                    {group.title}
                  </p>
                  {group.items.map(item => <MobileLink key={item.to} item={item} onNavigate={onNavigate} />)}
                </div>
              ))}
            </>
          ) : (
            (entry.items || []).map(item => <MobileLink key={item.to} item={item} onNavigate={onNavigate} />)
          )}
        </div>
      )}
    </div>
  )
}

function MobileNav({ open, onClose, nav, user, brandName, panelLabel, canSwitchToFees, onSwitchToFees, canManageAccess, onLogout }) {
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
    <>
      <div
        onClick={onClose}
        className={clsx(
          'fixed inset-0 z-40 bg-black/40 backdrop-blur-sm transition-opacity duration-300',
          open ? 'opacity-100' : 'opacity-0 pointer-events-none'
        )}
      />
      <aside className={clsx(
        'fixed top-0 right-0 bottom-0 z-50 w-[300px] flex flex-col',
        'bg-white shadow-2xl transition-transform duration-300 ease-out',
        open ? 'translate-x-0' : 'translate-x-full'
      )}>
        <div className="flex items-center justify-between px-5 h-16 border-b border-gray-100 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-green-500 to-emerald-600 flex items-center justify-center shrink-0 shadow-sm">
              <GraduationCap size={16} className="text-white" />
            </div>
            <div className="leading-tight min-w-0">
              <p className="text-sm font-bold text-gray-900 leading-none truncate">{brandName}</p>
              <p className="text-[10px] text-gray-400 leading-none mt-1">{panelLabel}</p>
            </div>
          </div>
          <button onClick={onClose} aria-label="Close menu" className="w-9 h-9 flex items-center justify-center rounded-xl hover:bg-gray-100 text-gray-500"><X size={18} /></button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {nav.map(entry => <MobileNavEntry key={entry.label} entry={entry} onNavigate={onClose} />)}
        </nav>

        <div className="border-t border-gray-100 p-4 flex flex-col gap-2 shrink-0">
          <div className="flex items-center gap-3 mb-1">
            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-green-500 to-emerald-600 flex items-center justify-center text-white font-bold text-sm shrink-0">
              {(user?.full_name || 'A').charAt(0).toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-gray-900 truncate">{user?.full_name}</p>
              <p className="text-[11px] text-gray-400 capitalize">{user?.role?.replace('_', ' ')}</p>
            </div>
          </div>
          {canSwitchToFees && (
            <button onClick={() => { onClose(); onSwitchToFees() }} className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium text-gray-600 hover:bg-gray-100 transition-colors">
              <ArrowLeftRight size={16} /> Switch to Fees Panel
            </button>
          )}
          {canManageAccess && (
            <NavLink to="/user-access" onClick={onClose} className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium text-gray-600 hover:bg-gray-100 transition-colors">
              <Settings size={16} /> User Menu Access
            </NavLink>
          )}
          <button
            onClick={() => { onClose(); onLogout() }}
            className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium text-red-600 hover:bg-red-50 transition-colors"
          >
            <LogOut size={16} /> Sign out
          </button>
        </div>
      </aside>
    </>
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
      // Mixed menus (e.g. Academics: Date Sheet/Study Material as flat links
      // alongside Notices/Newsfeed/Homework as collapsible groups) keep the
      // ungrouped leaves in `items` and only the real group nodes in `groups`.
      const groupNodes = kids.filter(c => (c.children || []).length > 0)
      const leafNodes = kids.filter(c => !(c.children || []).length)
      return {
        label: top.label,
        items: leafNodes.map(c => ({ label: c.label, to: c.url_path || '#' })),
        groups: groupNodes.map(g => ({
          title: g.label,
          items: (g.children || []).map(i => ({ label: i.label, to: i.url_path || '#' })),
        })),
      }
    }
    return { label: top.label, items: kids.map(c => ({ label: c.label, to: c.url_path || '#' })) }
  })
}

export default function TopNav() {
  const { user, logout, menus, canManageAccess, panels } = useAuthStore()
  const navigate = useNavigate()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [userMenuOpen, setUserMenuOpen] = useState(false)
  const userRef = useRef(null)
  const isSuperAdmin = user?.role === 'super_admin'

  // Super Admin keeps a fixed nav (its own management UI isn't part of the
  // dynamic menu system it administers). Everyone else gets RBAC-driven menus.
  const nav = isSuperAdmin ? SUPER_ADMIN_NAV : menusToNav(menus)
  const brandName = isSuperAdmin ? 'Shyam Enterprise' : (user?.school_name || 'Shyam Enterprise')
  const panelLabel = isSuperAdmin ? 'Super Admin' : 'Admin Panel'

  const handleLogout = async () => {
    setUserMenuOpen(false)
    try {
      const refresh = localStorage.getItem('refresh_token')
      if (refresh) await authApi.logout(refresh)
    } catch (_) {}
    logout()
    navigate('/login')
    toast.success('Logged out')
  }

  // Both-panels users only — hands the SAME JWT pair off to the Fees Panel's
  // own origin via URL params (cross-origin, so localStorage can't be shared
  // directly). The two services' tokens are mutually valid by design (same
  // SECRET_KEY), so no second login is needed on the other side.
  const canSwitchToFees = !isSuperAdmin && panels?.includes('fees')
  const handleSwitchToFees = () => {
    setUserMenuOpen(false)
    const base = import.meta.env.VITE_FEE_FRONTEND_URL || 'http://localhost:3001'
    const access = localStorage.getItem('access_token')
    const refresh = localStorage.getItem('refresh_token')
    if (!access || !refresh) return
    window.location.href = `${base}/?access=${encodeURIComponent(access)}&refresh=${encodeURIComponent(refresh)}`
  }

  useEffect(() => {
    if (!userMenuOpen) return
    const h = e => { if (userRef.current && !userRef.current.contains(e.target)) setUserMenuOpen(false) }
    document.addEventListener('mousedown', h)
    return () => document.removeEventListener('mousedown', h)
  }, [userMenuOpen])

  return (
    <>
      {/* Header zone is its own white card with the pill nav floating inside
         it — same "card on card" layering as the Fees Panel's TopNav.
         Admin-frontend has no dark-mode support configured (tailwind.config.js
         has no darkMode strategy, unlike fee-frontend), so unlike the Fees
         Panel this header has no dark-mode toggle — one would just be inert. */}
      <div className="sticky top-0 z-40 w-full px-3 sm:px-6 pt-3 pb-3
                      bg-white border-b border-gray-100 print:hidden">
        <nav className="max-w-[1400px] mx-auto flex items-center h-14 pl-2 pr-2 gap-1
                        bg-white rounded-full
                        shadow-[0_2px_10px_rgba(0,0,0,0.08)]
                        ring-1 ring-gray-200">

          {/* ── Brand ── */}
          <Link to="/" title="Go to Dashboard" className="flex items-center gap-2.5 shrink-0 pr-2">
            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-green-500 to-emerald-600 flex items-center justify-center shadow-sm shrink-0">
              <GraduationCap size={16} className="text-white" />
            </div>
            <div className="hidden lg:block leading-none min-w-0">
              <p className="text-[13px] font-bold text-gray-900 leading-none truncate max-w-[150px]">
                {brandName}
              </p>
              <p className="text-[10px] text-green-600 font-medium mt-0.5">{panelLabel}</p>
            </div>
          </Link>

          {/* ── Desktop nav pills ── */}
          <div className="hidden lg:flex items-center gap-0.5 flex-1 min-w-0 pl-1 flex-wrap">
            {nav.map(entry => <NavEntry key={entry.label} entry={entry} />)}
          </div>

          {/* spacer for < lg so right actions stay right */}
          <div className="flex-1 lg:hidden" />

          {/* ── Right actions ── */}
          <div className="flex items-center gap-1 ml-auto shrink-0">

            {/* Bell (decorative — matches Fees Panel; no notification backend wired up on either panel) */}
            <button className="relative w-8 h-8 flex items-center justify-center rounded-full
                               text-gray-500 hover:text-gray-900 hover:bg-gray-100 transition-all">
              <Bell size={16} />
              <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 bg-red-500 rounded-full ring-1 ring-white" />
            </button>

            {/* Hamburger (mobile / < lg) */}
            <button onClick={() => setMobileOpen(true)}
              className="lg:hidden w-8 h-8 flex items-center justify-center rounded-full
                         text-gray-500 hover:text-gray-900 hover:bg-gray-100 transition-all">
              <Menu size={18} />
            </button>

            {/* User chip */}
            <div className="relative ml-1" ref={userRef}>
              <button onClick={() => setUserMenuOpen(v => !v)}
                className="flex items-center gap-2 pl-1.5 pr-3 py-1.5 rounded-full bg-gray-100 hover:bg-gray-200 transition-all">
                <div className="w-7 h-7 rounded-full bg-gradient-to-br from-green-500 to-emerald-600
                                flex items-center justify-center text-white font-bold text-xs shrink-0">
                  {(user?.full_name || 'A').charAt(0).toUpperCase()}
                </div>
                <span className="hidden sm:block text-[13px] font-semibold text-gray-900 whitespace-nowrap">
                  {user?.full_name?.split(' ')[0]}
                </span>
                <ChevronDown size={12} className={clsx('text-gray-400 transition-transform duration-200 hidden sm:block', userMenuOpen && 'rotate-180')} />
              </button>

              {userMenuOpen && (
                <div className="absolute right-0 top-[calc(100%+10px)] w-52 z-[100]
                                bg-white rounded-2xl overflow-hidden
                                shadow-[0_8px_40px_rgba(0,0,0,0.14)] border border-gray-100">
                  <div className="px-4 py-3 border-b border-gray-100">
                    <p className="text-sm font-semibold text-gray-900 truncate">{user?.full_name}</p>
                    <p className="text-[11px] text-gray-400 capitalize mt-0.5">{user?.role?.replace('_', ' ')}</p>
                  </div>
                  <div className="py-1">
                    {canSwitchToFees && (
                      <button onClick={handleSwitchToFees}
                        className="w-full flex items-center gap-2.5 px-4 py-2.5 text-[13px] font-medium
                                   text-gray-600 hover:bg-gray-50 transition-colors">
                        <ArrowLeftRight size={15} /> Switch to Fees Panel
                      </button>
                    )}
                    {canManageAccess && (
                      <Link to="/user-access" onClick={() => setUserMenuOpen(false)}
                        className="w-full flex items-center gap-2.5 px-4 py-2.5 text-[13px] font-medium
                                   text-gray-600 hover:bg-gray-50 transition-colors">
                        <Settings size={15} /> User Menu Access
                      </Link>
                    )}
                    <button onClick={handleLogout}
                      className="w-full flex items-center gap-2.5 px-4 py-2.5 text-[13px] font-medium
                                 text-red-600 hover:bg-red-50 transition-colors">
                      <LogOut size={15} /> Sign out
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </nav>
      </div>

      <MobileNav
        open={mobileOpen}
        onClose={() => setMobileOpen(false)}
        nav={nav}
        user={user}
        brandName={brandName}
        panelLabel={panelLabel}
        canSwitchToFees={canSwitchToFees}
        onSwitchToFees={handleSwitchToFees}
        canManageAccess={canManageAccess}
        onLogout={handleLogout}
      />
    </>
  )
}
