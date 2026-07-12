import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import { useState, useEffect } from 'react'
import {
  LayoutDashboard, UserCheck, GraduationCap, Wallet, Bus, Settings,
  FileCheck, ChevronDown, X, IndianRupee, Star, LogOut,
} from 'lucide-react'
import clsx from 'clsx'
import toast from 'react-hot-toast'
import useAuthStore from '../../store/authStore'
import { authApi } from '../../services/api'

const TOP_ICON = {
  frontdesk:    UserCheck,
  students:     GraduationCap,
  feemgmt:      Wallet,
  transport:    Bus,
  master:       Settings,
  certificates: FileCheck,
}
const TOP_ACCENT = {
  frontdesk:    'text-sky-400',
  students:     'text-violet-400',
  feemgmt:      'text-emerald-400',
  transport:    'text-orange-400',
  master:       'text-slate-400',
  certificates: 'text-rose-400',
}

function menusToSidebar(menus) {
  return (menus || []).map(top => ({
    code:   top.code,
    label:  top.label,
    to:     top.url_path || '',
    groups: (top.children || []).map(g => ({
      code:     g.code,
      label:    g.label,
      to:       g.url_path || '',
      children: (g.children || []).map(leaf => ({
        code:  leaf.code,
        label: leaf.label,
        to:    leaf.url_path || '',
      })),
    })),
  }))
}

function Tip({ label }) {
  return (
    <span className="absolute left-full ml-3 top-1/2 -translate-y-1/2 z-[999]
      px-2.5 py-1.5 bg-slate-950 text-white text-xs rounded-lg whitespace-nowrap shadow-xl
      opacity-0 group-hover/tip:opacity-100 pointer-events-none transition-opacity duration-150
      border border-white/10">
      {label}
    </span>
  )
}

function LeafLink({ to, label }) {
  if (!to) return null
  return (
    <NavLink
      to={to}
      className={({ isActive }) => clsx(
        'flex items-center gap-2 pl-3 pr-2 py-[7px] rounded-lg text-[12.5px] transition-colors duration-100',
        isActive
          ? 'bg-blue-600/90 text-white font-semibold shadow-sm shadow-blue-600/25'
          : 'text-slate-400 hover:text-white hover:bg-white/[0.07]'
      )}
    >
      <span className="w-1 h-1 rounded-full bg-current opacity-60 shrink-0" />
      <span className="truncate">{label}</span>
    </NavLink>
  )
}

function SidebarGroup({ group }) {
  const loc = useLocation()
  const leafActive = group.children?.some(c => c.to && loc.pathname.startsWith(c.to))
  const [open, setOpen] = useState(leafActive)
  useEffect(() => { if (leafActive) setOpen(true) }, [loc.pathname])

  if (!group.children?.length && group.to)
    return <LeafLink to={group.to} label={group.label} />

  return (
    <div>
      <button
        onClick={() => setOpen(v => !v)}
        className={clsx(
          'w-full flex items-center justify-between px-2 py-1.5 rounded-lg transition-colors duration-100',
          'text-[10.5px] font-bold uppercase tracking-widest',
          leafActive ? 'text-blue-400' : 'text-slate-600 hover:text-slate-300'
        )}
      >
        <span className="truncate">{group.label}</span>
        <ChevronDown size={11} className={clsx('shrink-0 transition-transform duration-200', open && 'rotate-180')} />
      </button>
      {open && (
        <div className="pl-1 space-y-0.5 mt-0.5">
          {(group.children || []).map(leaf => (
            <LeafLink key={leaf.code} to={leaf.to} label={leaf.label} />
          ))}
        </div>
      )}
    </div>
  )
}

function SidebarSection({ section, collapsed }) {
  const loc = useLocation()
  const Icon   = TOP_ICON[section.code]   || Star
  const accent = TOP_ACCENT[section.code] || 'text-blue-400'

  const anyActive = section.groups.length
    ? section.groups.some(g =>
        g.to
          ? loc.pathname.startsWith(g.to)
          : g.children?.some(c => c.to && loc.pathname.startsWith(c.to))
      )
    : !!(section.to && loc.pathname.startsWith(section.to))

  const [open, setOpen] = useState(anyActive)
  useEffect(() => { if (anyActive) setOpen(true) }, [loc.pathname])

  if (collapsed) {
    return (
      <div className="relative group/tip my-0.5 flex justify-center">
        {section.to && !section.groups.length ? (
          <NavLink to={section.to} className={({ isActive }) => clsx(
            'flex items-center justify-center w-11 h-11 rounded-xl transition-all duration-150',
            isActive ? 'bg-blue-600 shadow-lg shadow-blue-600/30' : 'hover:bg-white/[0.07]'
          )}>
            <Icon size={20} className={anyActive ? 'text-blue-400' : accent} />
          </NavLink>
        ) : (
          <button onClick={() => setOpen(v => !v)} className={clsx(
            'flex items-center justify-center w-11 h-11 rounded-xl transition-all duration-150',
            anyActive ? 'bg-blue-600/15 ring-1 ring-blue-500/30' : 'hover:bg-white/[0.07]'
          )}>
            <Icon size={20} className={anyActive ? 'text-blue-400' : accent} />
          </button>
        )}
        <Tip label={section.label} />
      </div>
    )
  }

  if (!section.groups.length && section.to) {
    return (
      <NavLink to={section.to} className={({ isActive }) => clsx(
        'flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all duration-150 font-semibold text-[13px] mb-0.5',
        isActive
          ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/20'
          : 'text-slate-300 hover:bg-white/[0.07] hover:text-white'
      )}>
        <Icon size={18} className="shrink-0" />{section.label}
      </NavLink>
    )
  }

  return (
    <div className="mb-0.5">
      <button
        onClick={() => setOpen(v => !v)}
        className={clsx(
          'w-full flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all duration-150 font-semibold text-[13px]',
          anyActive
            ? 'text-white bg-white/[0.10]'
            : 'text-slate-300 hover:bg-white/[0.05] hover:text-white'
        )}
      >
        <Icon size={18} className={clsx('shrink-0', anyActive ? 'text-blue-400' : accent)} />
        <span className="flex-1 text-left">{section.label}</span>
        <ChevronDown size={14} className={clsx(
          'shrink-0 transition-transform duration-200',
          open ? 'rotate-180 text-blue-400' : 'text-slate-600'
        )} />
      </button>

      {open && (
        <div className="mt-0.5 pl-[22px] border-l border-white/[0.06] ml-[21px] space-y-0.5 pb-1">
          {section.groups.map(g => <SidebarGroup key={g.code} group={g} />)}
        </div>
      )}
    </div>
  )
}

function SidebarInner({ collapsed, onClose, showClose }) {
  const { user, logout, menus } = useAuthStore()
  const navigate = useNavigate()
  const nav = menusToSidebar(menus)

  const handleLogout = async () => {
    try { const r = localStorage.getItem('refresh_token'); if (r) await authApi.logout(r) } catch (_) {}
    logout(); navigate('/login'); toast.success('Logged out')
  }

  return (
    <div className={clsx(
      'flex flex-col h-full overflow-hidden bg-[#0F172A] border-r border-white/[0.06]',
      'transition-[width] duration-300 ease-in-out',
      collapsed ? 'w-[72px]' : 'w-64'
    )}>
      {/* Brand */}
      <div className={clsx(
        'flex items-center h-16 shrink-0 border-b border-white/[0.06]',
        collapsed ? 'justify-center px-2' : 'gap-3 px-4'
      )}>
        <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-500 to-blue-700 flex items-center justify-center shrink-0 shadow-lg shadow-blue-600/30">
          <IndianRupee size={18} className="text-white" />
        </div>
        {!collapsed && (
          <>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold text-white truncate leading-none">
                {user?.school_name || 'School ERP'}
              </p>
              <p className="text-[10px] text-blue-400 mt-0.5 font-medium">Fee Management</p>
            </div>
            {showClose && (
              <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-white/10 text-slate-400">
                <X size={16} />
              </button>
            )}
          </>
        )}
      </div>

      {/* Dashboard link */}
      <div className={clsx('shrink-0 pt-4', collapsed ? 'px-[10px]' : 'px-3')}>
        {collapsed ? (
          <div className="relative group/tip flex justify-center">
            <NavLink to="/" end className={({ isActive }) => clsx(
              'flex items-center justify-center w-11 h-11 rounded-xl transition-all duration-150',
              isActive ? 'bg-blue-600 shadow-lg shadow-blue-600/30' : 'hover:bg-white/[0.07]'
            )}>
              <LayoutDashboard size={20} className="text-slate-300" />
            </NavLink>
            <Tip label="Dashboard" />
          </div>
        ) : (
          <NavLink to="/" end className={({ isActive }) => clsx(
            'flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all duration-150 font-semibold text-[13px]',
            isActive
              ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/20'
              : 'text-slate-300 hover:bg-white/[0.07] hover:text-white'
          )}>
            <LayoutDashboard size={18} className="shrink-0" />Dashboard
          </NavLink>
        )}
      </div>

      {/* Nav */}
      <nav className={clsx(
        'flex-1 overflow-y-auto py-3 min-h-0',
        collapsed ? 'px-[10px]' : 'px-3'
      )}>
        {nav.map(s => <SidebarSection key={s.code} section={s} collapsed={collapsed} />)}
      </nav>

      {/* User footer */}
      <div className={clsx('shrink-0 border-t border-white/[0.06] p-3', collapsed && 'flex justify-center')}>
        {collapsed ? (
          <div className="relative group/tip">
            <div className="w-10 h-10 rounded-xl bg-blue-600/20 ring-1 ring-blue-500/30 flex items-center justify-center text-blue-400 font-bold text-sm cursor-pointer">
              {(user?.full_name || 'A')[0].toUpperCase()}
            </div>
            <Tip label={user?.full_name || ''} />
          </div>
        ) : (
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-blue-600/20 ring-1 ring-blue-500/30 flex items-center justify-center text-blue-400 font-bold text-[13px] shrink-0">
              {(user?.full_name || 'A')[0].toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[13px] font-semibold text-white truncate">{user?.full_name}</p>
              <p className="text-[10px] text-slate-500 capitalize truncate">{user?.role?.replace('_', ' ')}</p>
            </div>
            <button onClick={handleLogout} title="Logout"
              className="p-1.5 rounded-lg text-slate-600 hover:text-red-400 hover:bg-red-500/10 transition-colors">
              <LogOut size={14} />
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

export default function Sidebar({ collapsed, mobileOpen, onMobileClose }) {
  return (
    <>
      <div className="hidden lg:flex shrink-0 h-screen sticky top-0">
        <SidebarInner collapsed={collapsed} />
      </div>
      <div className="lg:hidden">
        <div
          onClick={onMobileClose}
          className={clsx(
            'fixed inset-0 z-40 bg-black/60 backdrop-blur-sm transition-opacity duration-300',
            mobileOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'
          )}
        />
        <aside className={clsx(
          'fixed top-0 left-0 z-50 h-full shadow-2xl transition-transform duration-300 ease-out',
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        )}>
          <SidebarInner collapsed={false} onClose={onMobileClose} showClose />
        </aside>
      </div>
    </>
  )
}
