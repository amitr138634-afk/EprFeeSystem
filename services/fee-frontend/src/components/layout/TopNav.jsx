import { useState, useRef, useEffect } from 'react'
import { NavLink, Link, useLocation, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  LayoutDashboard, UserCheck, GraduationCap, Wallet, Bus, Settings,
  Bell, Sun, Moon, Search, ChevronDown, LogOut, IndianRupee,
  Menu, X, Briefcase, Award, ArrowLeftRight,
} from 'lucide-react'
import clsx from 'clsx'
import toast from 'react-hot-toast'
import useAuthStore from '../../store/authStore'
import { authApi, masterApi } from '../../services/api'

const MENU_ICONS = {
  master:         Settings,
  frontdesk:      UserCheck,
  students:       GraduationCap,
  feemgmt:        Wallet,
  transport:      Bus,
  administration: Briefcase,
  certificates:   Award,
}

function useDarkMode() {
  const [dark, setDark] = useState(() =>
    typeof window !== 'undefined' && document.documentElement.classList.contains('dark')
  )
  const toggle = () => {
    const next = !dark
    document.documentElement.classList.toggle('dark', next)
    localStorage.setItem('theme', next ? 'dark' : 'light')
    setDark(next)
  }
  return [dark, toggle]
}

function menusToNav(menus) {
  return (menus || []).map(top => {
    const kids = top.children || []
    const hasGroups = kids.some(c => (c.children || []).length > 0)
    if (!kids.length) return { code: top.code, label: top.label, to: top.url_path || '#' }
    if (hasGroups) {
      return {
        code: top.code, label: top.label,
        groups: kids.map(g => ({
          title: g.label,
          items: (g.children || []).map(l => ({ label: l.label, to: l.url_path || '#' })),
        })),
      }
    }
    return { code: top.code, label: top.label, items: kids.map(c => ({ label: c.label, to: c.url_path || '#' })) }
  })
}

/* ── Dropdown ───────────────────────────────────────────────────── */
function DropPanel({ entry, onClose }) {
  // Grouped menus: first two group headings start open (so the panel isn't
  // empty on appearance); the rest stay collapsed until their heading is
  // clicked. Each heading toggles independently — opening one doesn't
  // collapse another.
  const [openGroups, setOpenGroups] = useState(() => new Set(entry.groups ? [0, 1] : []))
  const toggleGroup = i => setOpenGroups(prev => {
    const next = new Set(prev)
    next.has(i) ? next.delete(i) : next.add(i)
    return next
  })
  const allItems = entry.groups ? entry.groups.flatMap(g => g.items) : (entry.items || [])
  const linkCls = ({ isActive }) => clsx(
    'block px-4 py-2.5 text-[13px] rounded-xl transition-colors duration-100',
    isActive
      ? 'bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400 font-semibold'
      : 'text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 hover:text-gray-900 dark:hover:text-white'
  )

  if (entry.groups && entry.groups.length > 0) {
    return (
      <div className="absolute top-[calc(100%+8px)] left-0 z-[100] w-[260px]
                      bg-white dark:bg-gray-900 rounded-2xl p-2
                      shadow-[0_8px_40px_rgba(0,0,0,0.14)] dark:shadow-[0_8px_40px_rgba(0,0,0,0.6)]
                      border border-gray-100 dark:border-gray-700
                      max-h-[70vh] overflow-y-auto scrollbar-hide">
        {entry.groups.map((g, i) => {
          const isOpen = openGroups.has(i)
          return (
            <div key={g.title} className="mb-1 last:mb-0">
              <button
                type="button"
                onClick={() => toggleGroup(i)}
                className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl
                           text-[11px] font-bold uppercase tracking-widest text-blue-600 dark:text-blue-400
                           hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
              >
                {g.title}
                <ChevronDown size={12} className={clsx('shrink-0 transition-transform duration-200', isOpen && 'rotate-180')} />
              </button>
              {isOpen && (
                <div className="pb-1">
                  {g.items.map(item => <NavLink key={item.to} to={item.to} onClick={onClose} className={linkCls}>{item.label}</NavLink>)}
                </div>
              )}
            </div>
          )
        })}
      </div>
    )
  }

  return (
    <div className="absolute top-[calc(100%+8px)] left-0 z-[100] min-w-[200px]
                    bg-white dark:bg-gray-900 rounded-2xl py-2
                    shadow-[0_8px_40px_rgba(0,0,0,0.14)] dark:shadow-[0_8px_40px_rgba(0,0,0,0.6)]
                    border border-gray-100 dark:border-gray-700">
      {allItems.map(item => <NavLink key={item.to} to={item.to} onClick={onClose} className={linkCls}>{item.label}</NavLink>)}
    </div>
  )
}

/* ── Nav pill ───────────────────────────────────────────────────── */
function NavPill({ entry }) {
  const location = useLocation()
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  const Icon = MENU_ICONS[entry.code] || LayoutDashboard
  const hasDropdown = !!(entry.groups || entry.items)

  const allPaths = entry.groups
    ? entry.groups.flatMap(g => g.items.map(i => i.to))
    : (entry.items?.map(i => i.to) || [])
  const isActive = entry.to
    ? (entry.to === '/' ? location.pathname === '/' : location.pathname.startsWith(entry.to))
    : allPaths.some(p => location.pathname.startsWith(p))

  useEffect(() => {
    if (!open) return
    const h = e => { if (ref.current && !ref.current.contains(e.target)) setOpen(false) }
    document.addEventListener('mousedown', h)
    return () => document.removeEventListener('mousedown', h)
  }, [open])

  const base = 'flex items-center gap-1 px-3 py-2 rounded-full text-[13px] font-medium transition-all duration-150 whitespace-nowrap'
  const active   = 'bg-gray-100 dark:bg-white/15 text-gray-900 dark:text-white'
  const inactive = 'text-gray-600 dark:text-slate-300 hover:bg-gray-100 dark:hover:bg-white/10 hover:text-gray-900 dark:hover:text-white'

  if (!hasDropdown) {
    return (
      <NavLink to={entry.to} end={entry.to === '/'} className={({ isActive: a }) => clsx(base, (a || isActive) ? active : inactive)}>
        <Icon size={14} className="shrink-0" />{entry.label}
      </NavLink>
    )
  }

  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen(v => !v)} className={clsx(base, isActive || open ? active : inactive)}>
        <Icon size={14} className="shrink-0" />
        {entry.label}
        <ChevronDown size={11} className={clsx('ml-0 transition-transform duration-200', open && 'rotate-180')} />
      </button>
      {open && <DropPanel entry={entry} onClose={() => setOpen(false)} />}
    </div>
  )
}

/* ── Mobile drawer ──────────────────────────────────────────────── */
function MobileDrawer({ open, onClose, nav, user, school, onLogout, dark, toggleDark }) {
  const location = useLocation()
  const [openSec, setOpenSec] = useState(null)

  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : ''
    return () => { document.body.style.overflow = '' }
  }, [open])

  return (
    <>
      <div onClick={onClose} className={clsx('fixed inset-0 z-40 bg-black/40 backdrop-blur-sm transition-opacity duration-300', open ? 'opacity-100' : 'opacity-0 pointer-events-none')} />
      <aside className={clsx(
        'fixed top-0 right-0 bottom-0 z-50 w-[300px] flex flex-col',
        'bg-white dark:bg-gray-900 shadow-2xl transition-transform duration-300 ease-out',
        open ? 'translate-x-0' : 'translate-x-full'
      )}>
        <div className="flex items-center justify-between px-5 h-16 border-b border-gray-100 dark:border-gray-800 shrink-0">
          <p className="font-semibold text-gray-900 dark:text-white">{school?.school_name || user?.school_name || 'Menu'}</p>
          <button onClick={onClose} className="w-9 h-9 flex items-center justify-center rounded-xl hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-500"><X size={18} /></button>
        </div>
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {nav.map(entry => {
            const Icon = MENU_ICONS[entry.code] || LayoutDashboard
            const allItems = entry.groups ? entry.groups.flatMap(g => g.items) : (entry.items || [])
            const isActive = allItems.some(i => location.pathname.startsWith(i.to))
            if (!allItems.length && entry.to) {
              return <NavLink key={entry.code} to={entry.to} onClick={onClose} className={({ isActive: a }) => clsx('flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium transition-colors', a ? 'bg-blue-600 text-white' : 'text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800')}>
                <Icon size={17} />{entry.label}
              </NavLink>
            }
            return (
              <div key={entry.code}>
                <button onClick={() => setOpenSec(s => s === entry.code ? null : entry.code)} className={clsx('w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-semibold transition-colors', isActive ? 'text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/20' : 'text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800')}>
                  <Icon size={17} /><span className="flex-1 text-left">{entry.label}</span>
                  <ChevronDown size={14} className={clsx('transition-transform duration-200', openSec === entry.code && 'rotate-180')} />
                </button>
                {openSec === entry.code && (
                  <div className="pl-9 space-y-0.5 mt-0.5 pb-1">
                    {allItems.map(item => <NavLink key={item.to} to={item.to} onClick={onClose} className={({ isActive: a }) => clsx('block px-4 py-2 rounded-lg text-[13px] transition-colors', a ? 'text-blue-600 font-semibold' : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-gray-50 dark:hover:bg-gray-800')}>{item.label}</NavLink>)}
                  </div>
                )}
              </div>
            )
          })}
        </nav>
        <div className="border-t border-gray-100 dark:border-gray-800 p-4 flex items-center gap-3 shrink-0">
          <div className="w-9 h-9 rounded-full bg-gradient-to-br from-blue-500 to-blue-700 flex items-center justify-center text-white font-bold text-sm shrink-0">
            {(user?.full_name || 'A').charAt(0).toUpperCase()}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-gray-900 dark:text-white truncate">{user?.full_name}</p>
            <p className="text-[11px] text-gray-400 capitalize">{user?.role?.replace('_', ' ')}</p>
          </div>
          <button onClick={toggleDark} className="w-8 h-8 flex items-center justify-center rounded-xl hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-500">{dark ? <Sun size={16} /> : <Moon size={16} />}</button>
          <button onClick={() => { onClose(); onLogout() }} className="w-8 h-8 flex items-center justify-center rounded-xl hover:bg-red-50 dark:hover:bg-red-900/20 text-red-500"><LogOut size={16} /></button>
        </div>
      </aside>
    </>
  )
}

/* ══════════════════════════════════════════════════════════════════ */
export default function TopNav() {
  const { user, logout, menus, currentSession, canManageAccess, panels } = useAuthStore()
  const navigate = useNavigate()
  const [dark, toggleDark] = useDarkMode()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [userMenuOpen, setUserMenuOpen] = useState(false)
  const userRef = useRef(null)

  const nav = menusToNav(menus)
  const brandName = user?.school_name || 'Shyam Enterprise'

  const { data: school } = useQuery({
    queryKey: ['school-info-nav'],
    queryFn: () => masterApi.getSchoolInfo().then(r => r.data),
    staleTime: 5 * 60_000,
  })

  const handleLogout = async () => {
    setUserMenuOpen(false)
    try { const r = localStorage.getItem('refresh_token'); if (r) await authApi.logout(r) } catch (_) {}
    logout(); navigate('/login'); toast.success('Logged out')
  }

  // Both-panels users only — hands the SAME JWT pair off to the Admin
  // Panel's own origin via URL params (cross-origin, so localStorage can't
  // be shared directly). The two services' tokens are mutually valid by
  // design (same SECRET_KEY), so no second login is needed on the other side.
  const canSwitchToAdmin = panels?.includes('admin')
  const handleSwitchToAdmin = () => {
    setUserMenuOpen(false)
    const base = import.meta.env.VITE_ADMIN_FRONTEND_URL || 'http://localhost:3000'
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
      {/* Header zone is its own white card (was page-colored before) — the
         pill nav floats inside it with its own shadow/ring for depth, same
         "card on card" layering as the rest of the app's cards.
         print:hidden lives here now, not on a wrapper div in Layout.jsx —
         that extra wrapper had no height beyond this nav's own, which
         silently defeats position:sticky (no room in its containing block
         for it to "stick" within). */}
      <div className="sticky top-0 z-40 w-full px-3 sm:px-6 pt-3 pb-3
                      bg-white dark:bg-slate-900 border-b border-gray-100 dark:border-slate-800 print:hidden">
        <nav className="max-w-[1400px] mx-auto flex items-center h-14 pl-2 pr-2 gap-1
                        bg-white dark:bg-[#0F172A] rounded-full
                        shadow-[0_2px_10px_rgba(0,0,0,0.08)] dark:shadow-[0_10px_30px_-8px_rgba(0,0,0,0.5)]
                        ring-1 ring-gray-200 dark:ring-white/[0.08]">

          {/* ── Brand (logo circle, matching the reference) ── */}
          <Link to="/" className="flex items-center gap-2.5 shrink-0 pr-2">
            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-blue-500 to-blue-700 flex items-center justify-center shadow-sm shrink-0">
              <IndianRupee size={16} className="text-white" />
            </div>
            <div className="hidden lg:block leading-none min-w-0">
              <p className="text-[13px] font-bold text-gray-900 dark:text-white leading-none truncate max-w-[150px]">
                {brandName || school?.school_name}
              </p>
              <p className="text-[10px] text-blue-500 dark:text-blue-400 font-medium mt-0.5">Fee Management</p>
            </div>
          </Link>

          {/* ── Desktop nav pills ── */}
          <div className="hidden xl:flex items-center gap-0.5 flex-1 min-w-0 pl-1">
            {nav.map(entry => <NavPill key={entry.code} entry={entry} />)}
          </div>

          {/* spacer for < xl so right actions stay right */}
          <div className="flex-1 xl:hidden" />

          {/* ── Right actions ── */}
          <div className="flex items-center gap-1 ml-auto shrink-0">

            {/* Dark mode */}
            <button onClick={toggleDark}
              className="w-8 h-8 flex items-center justify-center rounded-full
                         text-gray-500 dark:text-slate-400
                         hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-white/10 transition-all">
              {dark ? <Sun size={16} /> : <Moon size={16} />}
            </button>

            {/* Bell */}
            <button className="relative w-8 h-8 flex items-center justify-center rounded-full
                               text-gray-500 dark:text-slate-400
                               hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-white/10 transition-all">
              <Bell size={16} />
              <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 bg-red-500 rounded-full ring-1 ring-white dark:ring-[#0F172A]" />
            </button>

            {/* Hamburger (mobile / < xl) */}
            <button onClick={() => setMobileOpen(true)}
              className="xl:hidden w-8 h-8 flex items-center justify-center rounded-full
                         text-gray-500 dark:text-slate-400
                         hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-white/10 transition-all">
              <Menu size={18} />
            </button>

            {/* User chip — the contrasting white pill from the reference design */}
            <div className="relative ml-1" ref={userRef}>
              <button onClick={() => setUserMenuOpen(v => !v)}
                className="flex items-center gap-2 pl-1.5 pr-3 py-1.5 rounded-full bg-gray-100 dark:bg-white hover:bg-gray-200 dark:hover:bg-gray-100 transition-all">
                <div className="w-7 h-7 rounded-full bg-gradient-to-br from-blue-400 to-violet-600
                                flex items-center justify-center text-white font-bold text-xs shrink-0">
                  {(user?.full_name || 'A').charAt(0).toUpperCase()}
                </div>
                <span className="hidden sm:block text-[13px] font-semibold text-gray-900 whitespace-nowrap">
                  {user?.full_name?.split(' ')[0]}
                </span>
                <ChevronDown size={12} className={clsx('text-gray-400 transition-transform duration-200 hidden sm:block', userMenuOpen && 'rotate-180')} />
              </button>

              {userMenuOpen && (
                <div className="absolute right-0 top-[calc(100%+10px)] w-52 z-[100] animate-scale-in
                                bg-white dark:bg-slate-900 rounded-2xl overflow-hidden
                                shadow-dropdown border border-slate-100 dark:border-slate-800">
                  <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">{user?.full_name}</p>
                    <p className="text-[11px] text-slate-400 capitalize mt-0.5">{user?.role?.replace('_', ' ')}</p>
                    {currentSession?.session_year && (
                      <p className="text-[11px] text-blue-600 dark:text-blue-400 font-medium mt-0.5">{currentSession.session_year}</p>
                    )}
                  </div>
                  <div className="py-1">
                    {canSwitchToAdmin && (
                      <button onClick={handleSwitchToAdmin}
                        className="w-full flex items-center gap-2.5 px-4 py-2.5 text-[13px] font-medium
                                   text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-white/5 transition-colors">
                        <ArrowLeftRight size={15} /> Switch to Admin Panel
                      </button>
                    )}
                    {canManageAccess && (
                      <Link to="/user-access" onClick={() => setUserMenuOpen(false)}
                        className="w-full flex items-center gap-2.5 px-4 py-2.5 text-[13px] font-medium
                                   text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-white/5 transition-colors">
                        <Settings size={15} /> User Menu Access
                      </Link>
                    )}
                    <button onClick={handleLogout}
                      className="w-full flex items-center gap-2.5 px-4 py-2.5 text-[13px] font-medium
                                 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors">
                      <LogOut size={15} /> Sign out
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </nav>
      </div>

      <MobileDrawer
        open={mobileOpen} onClose={() => setMobileOpen(false)}
        nav={nav} user={user} school={school}
        onLogout={handleLogout} dark={dark} toggleDark={toggleDark}
      />
    </>
  )
}
