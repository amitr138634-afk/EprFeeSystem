import { useState, useRef, useEffect } from 'react'
import { useNavigate, useLocation, NavLink } from 'react-router-dom'
import { Bell, Sun, Moon, Menu, PanelLeftClose, PanelLeftOpen, ChevronDown, LogOut, Settings, User } from 'lucide-react'
import clsx from 'clsx'
import toast from 'react-hot-toast'
import useAuthStore from '../../store/authStore'
import { authApi, masterApi } from '../../services/api'
import { useQuery } from '@tanstack/react-query'

function useDarkMode() {
  const [dark, setDark] = useState(
    () => typeof window !== 'undefined' && document.documentElement.classList.contains('dark')
  )
  const toggle = () => {
    const next = !dark
    document.documentElement.classList.toggle('dark', next)
    localStorage.setItem('theme', next ? 'dark' : 'light')
    setDark(next)
  }
  return [dark, toggle]
}

/* ── Session switcher dropdown ─────────────────────────────────── */
function SessionDropdown() {
  const { currentSession, changeSession } = useAuthStore()
  const [open, setOpen] = useState(false)
  const ref = useRef(null)

  const { data: sessions = [] } = useQuery({
    queryKey: ['sessions-topbar'],
    queryFn: () => masterApi.sessions().then(r => r.data?.results || r.data || []),
    staleTime: 5 * 60 * 1000,
  })

  useEffect(() => {
    const h = e => { if (ref.current && !ref.current.contains(e.target)) setOpen(false) }
    document.addEventListener('mousedown', h)
    return () => document.removeEventListener('mousedown', h)
  }, [])

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen(p => !p)}
        className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:border-primary-300 dark:hover:border-primary-700 transition-all"
      >
        <span className="text-blue-600 dark:text-blue-400">{currentSession?.session_year || 'Session'}</span>
        <ChevronDown size={12} className={clsx('text-slate-400 transition-transform duration-200', open && 'rotate-180')} />
      </button>
      {open && sessions.length > 0 && (
        <div className="absolute right-0 top-full mt-2 z-50 bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-2xl shadow-dropdown p-1.5 min-w-[160px] animate-scale-in">
          {sessions.map(s => (
            <button
              key={s.id}
              onClick={() => { changeSession(s); setOpen(false) }}
              className={clsx(
                'w-full text-left text-xs font-medium px-3 py-2 rounded-xl transition-colors',
                currentSession?.id === s.id
                  ? 'bg-primary-50 dark:bg-primary-900/20 text-primary-700 dark:text-primary-400'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
              )}
            >
              {s.session_year}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

/* ── User menu dropdown ─────────────────────────────────────────── */
function UserMenu() {
  const { user, logout } = useAuthStore()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const ref = useRef(null)

  useEffect(() => {
    const h = e => { if (ref.current && !ref.current.contains(e.target)) setOpen(false) }
    document.addEventListener('mousedown', h)
    return () => document.removeEventListener('mousedown', h)
  }, [])

  const handleLogout = async () => {
    try { const r = localStorage.getItem('refresh_token'); if (r) await authApi.logout(r) } catch (_) {}
    logout(); navigate('/login'); toast.success('Logged out')
  }

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen(p => !p)}
        className="flex items-center gap-2 p-1 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-all"
      >
        <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-blue-500 to-violet-600 flex items-center justify-center text-white font-bold text-[13px] shadow-sm">
          {(user?.full_name || 'U')[0].toUpperCase()}
        </div>
        <div className="hidden sm:block text-left">
          <p className="text-[13px] font-semibold text-slate-800 dark:text-white leading-none">{user?.full_name || 'User'}</p>
          <p className="text-[10px] text-slate-400 capitalize mt-0.5">{user?.role?.replace('_', ' ') || 'Staff'}</p>
        </div>
        <ChevronDown size={13} className={clsx('text-slate-400 transition-transform duration-200 hidden sm:block', open && 'rotate-180')} />
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-2 z-50 bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-2xl shadow-dropdown p-1.5 min-w-[200px] animate-scale-in">
          <div className="px-3 py-2 border-b border-slate-100 dark:border-slate-800 mb-1">
            <p className="text-sm font-semibold text-slate-800 dark:text-white">{user?.full_name}</p>
            <p className="text-xs text-slate-400 mt-0.5">{user?.email || user?.school_name}</p>
          </div>
          <NavLink to="/masters/school-info" onClick={() => setOpen(false)}
            className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors">
            <Settings size={14} className="text-slate-400" /> Settings
          </NavLink>
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
          >
            <LogOut size={14} /> Logout
          </button>
        </div>
      )}
    </div>
  )
}

/* ── Main TopBar ────────────────────────────────────────────────── */
export default function TopBar({ collapsed, setCollapsed, onMobileMenu }) {
  const [dark, toggleDark] = useDarkMode()

  return (
    <header className="h-16 shrink-0 flex items-center gap-3 px-4 sm:px-6 bg-white dark:bg-slate-950 border-b border-slate-100 dark:border-slate-800 shadow-nav sticky top-0 z-30">

      {/* Sidebar collapse toggle (desktop) */}
      <button
        onClick={() => setCollapsed(p => !p)}
        className="hidden lg:flex btn-icon"
        title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
      >
        {collapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
      </button>

      {/* Mobile hamburger */}
      <button onClick={onMobileMenu} className="lg:hidden btn-icon">
        <Menu size={18} />
      </button>

      {/* Spacer */}
      <div className="flex-1" />

      {/* Right actions */}
      <div className="flex items-center gap-2">
        {/* Session switcher */}
        <SessionDropdown />

        {/* Dark mode */}
        <button onClick={toggleDark} className="btn-icon" title="Toggle theme">
          {dark ? <Sun size={17} /> : <Moon size={17} />}
        </button>

        {/* User menu */}
        <UserMenu />
      </div>
    </header>
  )
}
