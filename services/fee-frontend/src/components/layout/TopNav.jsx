import { useState, useRef, useEffect } from 'react'
import { NavLink, Link, useLocation, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  LayoutDashboard, UserCheck, GraduationCap, Wallet, Bus, Settings,
  Bell, Sun, Moon, Search, ChevronDown, LogOut, IndianRupee,
  Menu, X,
} from 'lucide-react'
import clsx from 'clsx'
import toast from 'react-hot-toast'
import useAuthStore from '../../store/authStore'
import { authApi, masterApi } from '../../services/api'

const MENU_ICONS = {
  frontdesk: UserCheck,
  students:  GraduationCap,
  feemgmt:   Wallet,
  transport: Bus,
  master:    Settings,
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
  const allItems = entry.groups ? entry.groups.flatMap(g => g.items) : (entry.items || [])
  const linkCls = ({ isActive }) => clsx(
    'block px-4 py-2.5 text-[13px] rounded-xl transition-colors duration-100',
    isActive
      ? 'bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400 font-semibold'
      : 'text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 hover:text-gray-900 dark:hover:text-white'
  )

  if (entry.groups && entry.groups.length > 1) {
    const cols = Math.min(entry.groups.length, 3)
    return (
      <div className={clsx(
        'absolute top-[calc(100%+8px)] z-[100]',
        'left-0',
        'bg-white dark:bg-gray-900 rounded-2xl p-3',
        'shadow-[0_8px_40px_rgba(0,0,0,0.14)] dark:shadow-[0_8px_40px_rgba(0,0,0,0.6)]',
        'border border-gray-100 dark:border-gray-700',
        'max-h-[70vh] overflow-y-auto',
        cols === 3 ? 'grid grid-cols-3 w-[560px]' :
        cols === 2 ? 'grid grid-cols-2 w-[380px]' : 'w-[210px]',
      )}>
        {entry.groups.map(g => (
          <div key={g.title} className="p-1">
            <p className="px-4 pt-2 pb-1.5 text-[10px] font-bold uppercase tracking-widest text-blue-600 dark:text-blue-400">{g.title}</p>
            {g.items.map(item => <NavLink key={item.to} to={item.to} onClick={onClose} className={linkCls}>{item.label}</NavLink>)}
          </div>
        ))}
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

  const base = 'flex items-center gap-1.5 px-3 py-2 rounded-xl text-[13px] font-medium transition-all duration-150 whitespace-nowrap'
  const active   = 'bg-gray-100 dark:bg-white/15 text-gray-900 dark:text-white'
  const inactive = 'text-gray-600 dark:text-slate-300 hover:bg-gray-100 dark:hover:bg-white/10 hover:text-gray-900 dark:hover:text-white'

  if (!hasDropdown) {
    return (
      <NavLink to={entry.to} end={entry.to === '/'} className={({ isActive: a }) => clsx(base, (a || isActive) ? active : inactive)}>
        <Icon size={15} className="shrink-0" />{entry.label}
      </NavLink>
    )
  }

  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen(v => !v)} className={clsx(base, isActive || open ? active : inactive)}>
        <Icon size={15} className="shrink-0" />
        {entry.label}
        <ChevronDown size={12} className={clsx('ml-0.5 transition-transform duration-200', open && 'rotate-180')} />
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
  const { user, logout, menus, currentSession } = useAuthStore()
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

  useEffect(() => {
    if (!userMenuOpen) return
    const h = e => { if (userRef.current && !userRef.current.contains(e.target)) setUserMenuOpen(false) }
    document.addEventListener('mousedown', h)
    return () => document.removeEventListener('mousedown', h)
  }, [userMenuOpen])

  return (
    <>
      {/* Theme-aware top navbar */}
      <nav className="sticky top-0 z-40 w-full bg-white dark:bg-[#0F172A] border-b border-gray-200 dark:border-white/[0.06] shadow-sm dark:shadow-[0_1px_0_0_rgba(255,255,255,0.04)]">
        <div className="flex items-center h-14 px-4 sm:px-6 gap-2">

          {/* ── Brand ── */}
          <Link to="/" className="flex items-center gap-2.5 shrink-0 mr-2">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-blue-500 to-blue-700 flex items-center justify-center shadow-lg shadow-blue-600/30 shrink-0">
              <IndianRupee size={16} className="text-white" />
            </div>
            <div className="hidden md:block leading-none min-w-0">
              <p className="text-[13px] font-bold text-gray-900 dark:text-white leading-none truncate max-w-[150px]">
                {brandName || school?.school_name}
              </p>
              <p className="text-[10px] text-blue-500 dark:text-blue-400 font-medium mt-0.5">Fee Management</p>
            </div>
          </Link>

          <div className="w-px h-5 bg-gray-200 dark:bg-white/10 mx-1 hidden lg:block shrink-0" />

          {/* ── Desktop nav pills ── */}
          <div className="hidden lg:flex items-center gap-0.5 flex-1 min-w-0">
            {nav.map(entry => <NavPill key={entry.code} entry={entry} />)}
          </div>

          {/* ── Right actions ── */}
          <div className="flex items-center gap-1.5 ml-auto shrink-0">
            {/* Session badge */}
            {currentSession?.session_year && (
              <span className="hidden md:inline-flex items-center px-3 py-1.5 rounded-lg
                               border border-gray-200 dark:border-white/15
                               bg-gray-50 dark:bg-white/[0.08]
                               text-[12px] font-semibold text-blue-600 dark:text-blue-300
                               shrink-0 whitespace-nowrap">
                {currentSession.session_year}
              </span>
            )}

            {/* Dark mode */}
            <button onClick={toggleDark}
              className="w-8 h-8 flex items-center justify-center rounded-xl
                         text-gray-500 dark:text-slate-400
                         hover:text-gray-900 dark:hover:text-white
                         hover:bg-gray-100 dark:hover:bg-white/10 transition-all">
              {dark ? <Sun size={16} /> : <Moon size={16} />}
            </button>

            {/* Bell */}
            <button className="relative w-8 h-8 flex items-center justify-center rounded-xl
                               text-gray-500 dark:text-slate-400
                               hover:text-gray-900 dark:hover:text-white
                               hover:bg-gray-100 dark:hover:bg-white/10 transition-all">
              <Bell size={16} />
              <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 bg-red-500 rounded-full ring-1 ring-white dark:ring-[#0F172A]" />
            </button>

            {/* User avatar + dropdown */}
            <div className="relative" ref={userRef}>
              <button onClick={() => setUserMenuOpen(v => !v)}
                className="flex items-center gap-2 p-1 rounded-xl hover:bg-gray-100 dark:hover:bg-white/10 transition-all">
                <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-blue-400 to-violet-600
                                flex items-center justify-center text-white font-bold text-[13px] shadow-sm shrink-0">
                  {(user?.full_name || 'A').charAt(0).toUpperCase()}
                </div>
                <div className="hidden xl:block text-left">
                  <p className="text-[13px] font-semibold text-gray-900 dark:text-white leading-none">{user?.full_name?.split(' ')[0]}</p>
                  <p className="text-[10px] text-gray-400 dark:text-slate-400 capitalize mt-0.5">{user?.role?.replace('_', ' ')}</p>
                </div>
                <ChevronDown size={12} className={clsx('text-gray-400 dark:text-slate-500 transition-transform duration-200 hidden xl:block', userMenuOpen && 'rotate-180')} />
              </button>

              {userMenuOpen && (
                <div className="absolute right-0 top-[calc(100%+8px)] w-52 z-[100] animate-scale-in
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
                    <button onClick={handleLogout}
                      className="w-full flex items-center gap-2.5 px-4 py-2.5 text-[13px] font-medium
                                 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors">
                      <LogOut size={15} /> Sign out
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Hamburger (mobile) */}
            <button onClick={() => setMobileOpen(true)}
              className="lg:hidden w-8 h-8 flex items-center justify-center rounded-xl
                         text-gray-500 dark:text-slate-400
                         hover:text-gray-900 dark:hover:text-white
                         hover:bg-gray-100 dark:hover:bg-white/10 transition-all">
              <Menu size={18} />
            </button>
          </div>
        </div>
      </nav>

      <MobileDrawer
        open={mobileOpen} onClose={() => setMobileOpen(false)}
        nav={nav} user={user} school={school}
        onLogout={handleLogout} dark={dark} toggleDark={toggleDark}
      />
    </>
  )
}
