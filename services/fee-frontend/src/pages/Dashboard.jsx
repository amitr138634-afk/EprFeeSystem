import { useState, useEffect, useRef } from 'react'
import { useQuery } from '@tanstack/react-query'
import { NavLink, useNavigate } from 'react-router-dom'
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, PieChart, Pie, Cell, Legend,
} from 'recharts'
import {
  IndianRupee, Wallet, AlertTriangle, TrendingUp, TrendingDown,
  CreditCard, Banknote, Smartphone, ArrowUpRight, ArrowDownRight,
  Users, RefreshCw, LayoutDashboard, Clock, CheckCircle2,
  Phone, Zap, BookOpen, FileText, Target, Activity,
  ChevronRight, Star, BarChart3, PieChart as PiIcon, ArrowRight,
} from 'lucide-react'
import useAuthStore from '../store/authStore'
import { feeApi } from '../services/api'

/* ─── Helpers ─────────────────────────────────────────────────── */
const inr = v => `₹${Number(v || 0).toLocaleString('en-IN')}`
const inrS = v => {
  const n = Number(v || 0)
  if (Math.abs(n) >= 1e7)  return `₹${(n / 1e7).toFixed(2)}Cr`
  if (Math.abs(n) >= 1e5)  return `₹${(n / 1e5).toFixed(1)}L`
  if (Math.abs(n) >= 1000) return `₹${(n / 1000).toFixed(1)}k`
  return `₹${n.toFixed(0)}`
}
const pct = (a, b) => b > 0 ? Math.round((a / b) * 100) : 0
const greeting = () => {
  const h = new Date().getHours()
  if (h < 12) return 'Good Morning'
  if (h < 17) return 'Good Afternoon'
  return 'Good Evening'
}

/* ─── Animated Counter ────────────────────────────────────────── */
function AnimCounter({ value, format = v => v, duration = 900 }) {
  const [display, setDisplay] = useState(0)
  const startRef = useRef(null)
  const targetRef = useRef(value)
  useEffect(() => {
    targetRef.current = value
    let start = null
    const from = display
    const to = Number(value) || 0
    const step = ts => {
      if (!start) start = ts
      const progress = Math.min((ts - start) / duration, 1)
      const ease = 1 - Math.pow(1 - progress, 3)
      setDisplay(Math.round(from + (to - from) * ease))
      if (progress < 1) requestAnimationFrame(step)
    }
    requestAnimationFrame(step)
  }, [value])
  return <span>{format(display)}</span>
}

/* ─── Custom Tooltip ──────────────────────────────────────────── */
const CT = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null
  return (
    <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 shadow-xl px-4 py-3 text-sm">
      {label && <p className="text-xs text-gray-400 mb-2 font-medium">{label}</p>}
      {payload.map((p, i) => (
        <p key={i} className="font-semibold text-gray-800 dark:text-white flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: p.color || p.fill }} />
          <span className="text-gray-500 dark:text-gray-400 font-normal">{p.name}:</span>
          {typeof p.value === 'number' && p.value > 100
            ? inr(p.value)
            : p.value}
        </p>
      ))}
    </div>
  )
}

/* ─── KPI Card ─────────────────────────────────────────────────── */
const CARDS = [
  {
    key: 'total_collected', label: 'Total Collected',
    icon: Wallet, color: 'blue',
    gradient: 'from-blue-500 to-blue-600',
    bg: 'bg-blue-50 dark:bg-blue-950/40',
    text: 'text-blue-600 dark:text-blue-400',
    ring: 'ring-blue-100 dark:ring-blue-900/50',
    fmt: inrS, trend: '+12.4%', trendUp: true,
    sub: 'vs last month',
  },
  {
    key: 'today_collection', label: "Today's Collection",
    icon: IndianRupee, color: 'emerald',
    gradient: 'from-emerald-500 to-emerald-600',
    bg: 'bg-emerald-50 dark:bg-emerald-950/40',
    text: 'text-emerald-600 dark:text-emerald-400',
    ring: 'ring-emerald-100 dark:ring-emerald-900/50',
    fmt: inrS, trend: '+8.1%', trendUp: true,
    sub: 'since yesterday',
  },
  {
    key: 'month_collection', label: 'This Month',
    icon: TrendingUp, color: 'violet',
    gradient: 'from-violet-500 to-purple-600',
    bg: 'bg-violet-50 dark:bg-violet-950/40',
    text: 'text-violet-600 dark:text-violet-400',
    ring: 'ring-violet-100 dark:ring-violet-900/50',
    fmt: inrS, trend: '+5.3%', trendUp: true,
    sub: 'vs last month',
  },
  {
    key: 'total_pending', label: 'Pending Fees',
    icon: Clock, color: 'rose',
    gradient: 'from-rose-500 to-red-600',
    bg: 'bg-rose-50 dark:bg-rose-950/40',
    text: 'text-rose-600 dark:text-rose-400',
    ring: 'ring-rose-100 dark:ring-rose-900/50',
    fmt: inrS, trend: '-3.2%', trendUp: false,
    sub: 'vs last month',
  },
  {
    key: 'total_expected', label: 'Total Expected',
    icon: Target, color: 'amber',
    gradient: 'from-amber-500 to-orange-500',
    bg: 'bg-amber-50 dark:bg-amber-950/40',
    text: 'text-amber-600 dark:text-amber-400',
    ring: 'ring-amber-100 dark:ring-amber-900/50',
    fmt: inrS, trend: '+2.1%', trendUp: true,
    sub: 'this session',
  },
  {
    key: 'total_defaulters', label: 'Due Students',
    icon: Users, color: 'orange',
    gradient: 'from-orange-500 to-red-500',
    bg: 'bg-orange-50 dark:bg-orange-950/40',
    text: 'text-orange-600 dark:text-orange-400',
    ring: 'ring-orange-100 dark:ring-orange-900/50',
    fmt: v => Number(v || 0).toLocaleString('en-IN'),
    trend: '-5', trendUp: false,
    sub: 'vs last week',
  },
  {
    key: 'overdue_30plus', label: 'Overdue (30+ days)',
    icon: AlertTriangle, color: 'red',
    gradient: 'from-red-500 to-rose-600',
    bg: 'bg-red-50 dark:bg-red-950/40',
    text: 'text-red-600 dark:text-red-400',
    ring: 'ring-red-100 dark:ring-red-900/50',
    fmt: inrS, trend: '', trendUp: false,
    sub: 'needs attention',
  },
  {
    key: 'bounced_cheques', label: 'Bounced Cheques',
    icon: CreditCard, color: 'slate',
    gradient: 'from-slate-500 to-gray-600',
    bg: 'bg-slate-50 dark:bg-slate-950/40',
    text: 'text-slate-600 dark:text-slate-400',
    ring: 'ring-slate-100 dark:ring-slate-900/50',
    fmt: v => Number(v || 0).toLocaleString('en-IN'),
    trend: '', trendUp: false,
    sub: 'this session',
  },
]

function KPICard({ cfg, stats, loading, delay = 0 }) {
  const { label, icon: Icon, bg, text, ring, gradient, fmt, trend, trendUp, sub } = cfg
  const value = stats?.[cfg.key] ?? 0

  return (
    <div
      className="group relative bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 p-5 shadow-sm hover:shadow-lg transition-all duration-300 hover:-translate-y-0.5 overflow-hidden"
      style={{ animationDelay: `${delay}ms` }}
    >
      {/* gradient strip top */}
      <div className={`absolute top-0 left-0 right-0 h-0.5 bg-gradient-to-r ${gradient}`} />

      <div className="flex items-start justify-between mb-4">
        <div className={`w-11 h-11 rounded-xl flex items-center justify-center ${bg} ring-1 ${ring}`}>
          <Icon size={20} className={text} />
        </div>
        {trend && (
          <div className={`flex items-center gap-0.5 text-[11px] font-semibold px-2 py-1 rounded-full ${
            trendUp
              ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-400'
              : 'bg-red-50 text-red-600 dark:bg-red-900/20 dark:text-red-400'
          }`}>
            {trendUp ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}
            {trend}
          </div>
        )}
      </div>

      <div className="space-y-0.5">
        {loading ? (
          <div className="h-7 w-24 bg-gray-100 dark:bg-gray-800 rounded-lg animate-pulse" />
        ) : (
          <p className="text-2xl font-bold text-gray-900 dark:text-white tracking-tight">
            <AnimCounter value={value} format={fmt} />
          </p>
        )}
        <p className="text-sm font-medium text-gray-500 dark:text-gray-400">{label}</p>
        {sub && <p className="text-[11px] text-gray-400 dark:text-gray-500">{sub}</p>}
      </div>
    </div>
  )
}

/* ─── Quick Stats Bar ─────────────────────────────────────────── */
const QUICK = [
  { label: 'Cash', key: 'cash', icon: Banknote, color: 'emerald' },
  { label: 'Cheque', key: 'cheque', icon: CreditCard, color: 'blue' },
  { label: 'Online', key: 'online', icon: Smartphone, color: 'violet' },
  { label: 'UPI', key: 'upi', icon: Zap, color: 'amber' },
]

/* ─── Payment mode Donut ─────────────────────────────────────── */
const MODE_COLORS = { cash: '#22c55e', cheque: '#2563eb', online: '#8b5cf6', upi: '#f59e0b', card: '#0ea5e9', neft: '#06b6d4' }

/* ─── Priority badge ─────────────────────────────────────────── */
const PBadge = ({ p }) => {
  const s = {
    HIGH:   'bg-red-50 text-red-700 ring-1 ring-red-200 dark:bg-red-900/20 dark:text-red-400',
    MEDIUM: 'bg-amber-50 text-amber-700 ring-1 ring-amber-200 dark:bg-amber-900/20 dark:text-amber-400',
    LOW:    'bg-slate-100 text-slate-600 ring-1 ring-slate-200 dark:bg-slate-800 dark:text-slate-300',
  }[p] ?? ''
  return <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full uppercase tracking-wide ${s}`}>{p}</span>
}

/* ─── Skeleton ────────────────────────────────────────────────── */
const Sk = ({ h = 'h-4', w = 'w-full', r = 'rounded-lg' }) => (
  <div className={`${h} ${w} ${r} bg-gray-100 dark:bg-gray-800 animate-pulse`} />
)

/* ─── Quick Action ───────────────────────────────────────────── */
const SHORTCUTS = [
  { label: 'Collect Fee', to: '/feemgmt/pay-fee', icon: IndianRupee, color: 'from-blue-600 to-blue-700' },
  { label: 'Fee Structure', to: '/fees/structure', icon: BarChart3, color: 'from-violet-600 to-purple-700' },
  { label: 'Defaulters', to: '/feemgmt/defaulter-report', icon: AlertTriangle, color: 'from-rose-600 to-red-700' },
  { label: 'Reports', to: '/fees/reports/daily', icon: FileText, color: 'from-emerald-600 to-teal-700' },
  { label: 'Admissions', to: '/students/admissions', icon: BookOpen, color: 'from-amber-500 to-orange-600' },
  { label: 'Activity Log', to: '/masters/activity-log', icon: Activity, color: 'from-slate-600 to-gray-700' },
]

/* ═══════════════════════════════════════════════════════════════ */
export default function Dashboard() {
  const { user } = useAuthStore()
  const navigate = useNavigate()
  const [session, setSession] = useState('')

  const { data, isLoading, refetch, isFetching } = useQuery({
    queryKey: ['fee-dashboard', session],
    queryFn: () => feeApi.feeDashboard(session ? { session } : {}).then(r => r.data),
    staleTime: 3 * 60 * 1000,
  })

  const stats = data?.stats ?? {}
  const monthly = data?.monthly_trend ?? []
  const classColl = data?.class_collection ?? []
  const aging = data?.due_aging ?? {}
  const modeToday = data?.payment_mode_today ?? []
  const defaulters = data?.top_defaulters ?? []

  const collectionPct = pct(stats.total_collected, stats.total_expected)

  /* Donut data */
  const donutData = modeToday
    .filter(m => m.amount > 0)
    .map(m => ({ name: m.mode?.toUpperCase() || 'OTHER', value: Number(m.amount), fill: MODE_COLORS[m.mode] || '#94a3b8' }))

  /* Aging chart data */
  const agingData = Object.entries(aging).map(([key, val]) => ({
    name: key + ' days',
    amount: Number(val),
    fill: { '0-30': '#22c55e', '31-60': '#f59e0b', '61-90': '#f97316', '90+': '#ef4444' }[key] ?? '#94a3b8',
  }))

  const displayName = user?.full_name || user?.username || 'User'

  return (
    <div className="space-y-6 pb-8">

      {/* ── Hero ─────────────────────────────────────────────────── */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-blue-600 via-blue-700 to-violet-700 p-7 text-white shadow-xl">
        {/* decorative blobs */}
        <div className="absolute -top-12 -right-12 w-48 h-48 bg-white/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-24 w-32 h-32 bg-violet-400/20 rounded-full blur-2xl pointer-events-none" />

        <div className="relative flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <p className="text-blue-200 text-sm font-medium mb-1">{greeting()}, welcome back 👋</p>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">{displayName}</h1>
            <p className="text-blue-200 text-sm mt-1">
              {new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
            </p>
          </div>
          <div className="flex items-center gap-3 flex-wrap">
            <div className="bg-white/15 backdrop-blur-sm rounded-2xl px-4 py-2.5 border border-white/20">
              <p className="text-[11px] text-blue-200 font-medium">Collection Rate</p>
              <p className="text-xl font-bold">{isLoading ? '—' : `${collectionPct}%`}</p>
            </div>
            <button
              onClick={() => refetch()}
              disabled={isFetching}
              className="flex items-center gap-2 bg-white/15 hover:bg-white/25 backdrop-blur-sm border border-white/20 text-white text-sm font-medium px-4 py-2.5 rounded-2xl transition-all"
            >
              <RefreshCw size={15} className={isFetching ? 'animate-spin' : ''} />
              Refresh
            </button>
          </div>
        </div>

        {/* Progress bar */}
        <div className="relative mt-5">
          <div className="flex justify-between text-xs text-blue-200 mb-1.5">
            <span>Collection Progress</span>
            <span>{inrS(stats.total_collected)} of {inrS(stats.total_expected)}</span>
          </div>
          <div className="h-2 bg-white/20 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-white to-blue-200 rounded-full transition-all duration-1000"
              style={{ width: `${Math.min(collectionPct, 100)}%` }}
            />
          </div>
        </div>

        {/* Quick shortcuts */}
        <div className="relative mt-5 flex gap-2 flex-wrap">
          {SHORTCUTS.map(s => (
            <NavLink
              key={s.to}
              to={s.to}
              className="flex items-center gap-1.5 bg-white/15 hover:bg-white/25 border border-white/20 backdrop-blur-sm text-white text-xs font-medium px-3 py-1.5 rounded-xl transition-all"
            >
              <s.icon size={13} />
              {s.label}
            </NavLink>
          ))}
        </div>
      </div>

      {/* ── KPI Cards Row 1 ───────────────────────────────────── */}
      <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {CARDS.slice(0, 4).map((cfg, i) => (
          <KPICard key={cfg.key} cfg={cfg} stats={stats} loading={isLoading} delay={i * 80} />
        ))}
      </div>

      {/* ── KPI Cards Row 2 ───────────────────────────────────── */}
      <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {CARDS.slice(4).map((cfg, i) => (
          <KPICard key={cfg.key} cfg={cfg} stats={stats} loading={isLoading} delay={i * 80} />
        ))}
      </div>

      {/* ── Charts Row ────────────────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* Monthly Revenue Chart */}
        <div className="lg:col-span-2 bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 p-6 shadow-sm">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h3 className="font-bold text-gray-900 dark:text-white">Monthly Revenue</h3>
              <p className="text-xs text-gray-400 mt-0.5">Expected vs Collected — this session</p>
            </div>
            <div className="flex items-center gap-4 text-xs text-gray-500">
              <span className="flex items-center gap-1.5"><span className="w-3 h-1 bg-blue-500 rounded-full inline-block" /> Expected</span>
              <span className="flex items-center gap-1.5"><span className="w-3 h-1 bg-emerald-500 rounded-full inline-block" /> Collected</span>
            </div>
          </div>
          {isLoading ? (
            <div className="h-56 flex items-center justify-center">
              <div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
            </div>
          ) : monthly.length === 0 ? (
            <div className="h-56 flex flex-col items-center justify-center text-gray-400 gap-2">
              <BarChart3 size={32} strokeWidth={1} />
              <p className="text-sm">No data for this session yet</p>
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <AreaChart data={monthly} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="gExp" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2563eb" stopOpacity={0.15} />
                    <stop offset="95%" stopColor="#2563eb" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="gColl" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#22c55e" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#22c55e" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                <YAxis tickFormatter={v => inrS(v)} tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} width={56} />
                <Tooltip content={<CT />} />
                <Area type="monotone" dataKey="expected" name="Expected" stroke="#2563eb" strokeWidth={2} fill="url(#gExp)" dot={false} />
                <Area type="monotone" dataKey="collected" name="Collected" stroke="#22c55e" strokeWidth={2.5} fill="url(#gColl)" dot={false} />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Payment Mode Donut */}
        <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 p-6 shadow-sm">
          <div className="mb-4">
            <h3 className="font-bold text-gray-900 dark:text-white">Today's Collection</h3>
            <p className="text-xs text-gray-400 mt-0.5">Payment mode breakdown</p>
          </div>
          {isLoading ? (
            <div className="h-48 flex items-center justify-center">
              <div className="w-8 h-8 border-2 border-violet-500 border-t-transparent rounded-full animate-spin" />
            </div>
          ) : donutData.length === 0 ? (
            <div className="h-48 flex flex-col items-center justify-center text-gray-400 gap-2">
              <PiIcon size={32} strokeWidth={1} />
              <p className="text-sm text-center">No collections today</p>
            </div>
          ) : (
            <>
              <ResponsiveContainer width="100%" height={160}>
                <PieChart>
                  <Pie data={donutData} cx="50%" cy="50%" innerRadius={48} outerRadius={72}
                    paddingAngle={3} dataKey="value" stroke="none">
                    {donutData.map((entry, i) => <Cell key={i} fill={entry.fill} />)}
                  </Pie>
                  <Tooltip content={<CT />} />
                </PieChart>
              </ResponsiveContainer>
              <div className="space-y-2 mt-2">
                {donutData.map((d, i) => (
                  <div key={i} className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2 text-gray-600 dark:text-gray-400">
                      <span className="w-2.5 h-2.5 rounded-full" style={{ background: d.fill }} />
                      {d.name}
                    </span>
                    <span className="font-semibold text-gray-800 dark:text-white">{inrS(d.value)}</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* ── Class-wise Collection + Due Aging ─────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* Class-wise */}
        <div className="lg:col-span-2 bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 p-6 shadow-sm">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h3 className="font-bold text-gray-900 dark:text-white">Class-wise Collection</h3>
              <p className="text-xs text-gray-400 mt-0.5">Collection % per class</p>
            </div>
            <NavLink to="/fees/reports/classwise" className="text-xs text-blue-600 hover:text-blue-700 font-medium flex items-center gap-1">
              View Report <ArrowRight size={12} />
            </NavLink>
          </div>
          {isLoading ? (
            <div className="space-y-3">{[...Array(5)].map((_, i) => <Sk key={i} h="h-8" />)}</div>
          ) : classColl.length === 0 ? (
            <p className="text-sm text-gray-400 text-center py-8">No class data available</p>
          ) : (
            <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
              {classColl.map((c, i) => (
                <div key={i}>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-sm font-medium text-gray-700 dark:text-gray-300">Class {c.class_name}</span>
                    <div className="flex items-center gap-3 text-xs text-gray-500">
                      <span>{inrS(c.collected)} / {inrS(c.expected)}</span>
                      <span className={`font-bold ${c.pct >= 80 ? 'text-emerald-600' : c.pct >= 50 ? 'text-amber-600' : 'text-red-500'}`}>
                        {c.pct}%
                      </span>
                    </div>
                  </div>
                  <div className="h-2 bg-gray-100 dark:bg-gray-800 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-700 ${
                        c.pct >= 80 ? 'bg-gradient-to-r from-emerald-400 to-emerald-500'
                        : c.pct >= 50 ? 'bg-gradient-to-r from-amber-400 to-amber-500'
                        : 'bg-gradient-to-r from-red-400 to-red-500'
                      }`}
                      style={{ width: `${Math.min(c.pct, 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Due Aging */}
        <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 p-6 shadow-sm">
          <div className="mb-5">
            <h3 className="font-bold text-gray-900 dark:text-white">Due Aging</h3>
            <p className="text-xs text-gray-400 mt-0.5">Outstanding by overdue duration</p>
          </div>
          {isLoading ? (
            <div className="space-y-3">{[...Array(4)].map((_, i) => <Sk key={i} h="h-12" />)}</div>
          ) : agingData.every(a => a.amount === 0) ? (
            <div className="flex flex-col items-center justify-center py-8 gap-2 text-gray-400">
              <CheckCircle2 size={32} strokeWidth={1} />
              <p className="text-sm">No overdue amounts</p>
            </div>
          ) : (
            <div className="space-y-3">
              {agingData.map((a, i) => {
                const maxVal = Math.max(...agingData.map(x => x.amount), 1)
                return (
                  <div key={i} className="p-3 rounded-xl bg-gray-50 dark:bg-gray-800/60">
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-xs font-semibold text-gray-600 dark:text-gray-300">{a.name}</span>
                      <span className="text-xs font-bold text-gray-800 dark:text-white">{inrS(a.amount)}</span>
                    </div>
                    <div className="h-1.5 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
                      <div className="h-full rounded-full" style={{ width: `${(a.amount / maxVal) * 100}%`, background: a.fill }} />
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>

      {/* ── Today's Payment Mode Bar Chart ────────────────────── */}
      {!isLoading && modeToday.length > 0 && (
        <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 p-6 shadow-sm">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h3 className="font-bold text-gray-900 dark:text-white">Today's Payment Breakdown</h3>
              <p className="text-xs text-gray-400 mt-0.5">Transaction count & amount by mode</p>
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {modeToday.map((m, i) => {
              const color = MODE_COLORS[m.mode] || '#94a3b8'
              const Icon = { cash: Banknote, cheque: CreditCard, online: Smartphone, upi: Zap, card: CreditCard }[m.mode] || Wallet
              return (
                <div key={i} className="p-4 rounded-2xl border border-gray-100 dark:border-gray-800 hover:shadow-md transition-all">
                  <div className="w-10 h-10 rounded-xl flex items-center justify-center mb-3" style={{ background: `${color}20` }}>
                    <Icon size={18} style={{ color }} />
                  </div>
                  <p className="text-lg font-bold text-gray-900 dark:text-white">{inrS(m.amount)}</p>
                  <p className="text-xs text-gray-500 capitalize">{m.mode}</p>
                  <p className="text-[11px] text-gray-400 mt-0.5">{m.count} transaction{m.count !== 1 ? 's' : ''}</p>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* ── Defaulters Table ──────────────────────────────────── */}
      <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 shadow-sm overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 dark:border-gray-800">
          <div>
            <h3 className="font-bold text-gray-900 dark:text-white">Top Defaulters</h3>
            <p className="text-xs text-gray-400 mt-0.5">Students with highest outstanding dues</p>
          </div>
          <NavLink to="/feemgmt/defaulter-report" className="text-xs text-blue-600 hover:text-blue-700 font-medium flex items-center gap-1">
            View All <ChevronRight size={14} />
          </NavLink>
        </div>

        {isLoading ? (
          <div className="p-6 space-y-3">{[...Array(5)].map((_, i) => <Sk key={i} h="h-10" />)}</div>
        ) : defaulters.length === 0 ? (
          <div className="py-12 flex flex-col items-center gap-2 text-gray-400">
            <CheckCircle2 size={36} strokeWidth={1} className="text-emerald-400" />
            <p className="text-sm font-medium">No defaulters — great collection!</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 dark:bg-gray-800/50">
                  {['Student', 'Class', 'Due Amount', 'Overdue Days', 'Priority', 'Action'].map(h => (
                    <th key={h} className="text-left text-xs font-semibold text-gray-500 dark:text-gray-400 px-5 py-3 first:pl-6 last:pr-6">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {defaulters.slice(0, 8).map((d, i) => (
                  <tr key={i} className="border-t border-gray-50 dark:border-gray-800 hover:bg-gray-50/50 dark:hover:bg-gray-800/30 transition-colors">
                    <td className="px-5 pl-6 py-3">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-gradient-to-br from-gray-100 to-gray-200 dark:from-gray-700 dark:to-gray-800 flex items-center justify-center text-xs font-bold text-gray-600 dark:text-gray-300 flex-shrink-0">
                          {d.student_name?.[0]?.toUpperCase()}
                        </div>
                        <div>
                          <p className="font-semibold text-gray-900 dark:text-white leading-tight">{d.student_name}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3">
                      <span className="text-xs font-medium text-gray-600 dark:text-gray-400 bg-gray-100 dark:bg-gray-800 px-2 py-0.5 rounded-lg">
                        {d.class_name}-{d.section}
                      </span>
                    </td>
                    <td className="px-5 py-3">
                      <span className="font-bold text-red-600 dark:text-red-400">{inr(d.amount_due)}</span>
                    </td>
                    <td className="px-5 py-3">
                      <span className="text-gray-700 dark:text-gray-300">{d.overdue_days} days</span>
                    </td>
                    <td className="px-5 py-3"><PBadge p={d.priority} /></td>
                    <td className="px-5 pr-6 py-3">
                      <div className="flex items-center gap-1">
                        {d.father_mobile && (
                          <a href={`tel:${d.father_mobile}`} className="p-1.5 rounded-lg hover:bg-blue-50 dark:hover:bg-blue-900/20 text-blue-500 transition-colors" title="Call">
                            <Phone size={14} />
                          </a>
                        )}
                        <button
                          onClick={() => navigate('/feemgmt/pay-fee')}
                          className="text-xs text-blue-600 hover:text-blue-700 font-medium px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 dark:bg-blue-900/20 dark:hover:bg-blue-900/40 dark:text-blue-400 transition-colors"
                        >
                          Collect
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ── Bottom Row: Quick Actions + Session Info ──────────── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {SHORTCUTS.map((s, i) => (
          <NavLink
            key={i}
            to={s.to}
            className="group flex items-center gap-4 bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 p-4 hover:shadow-md hover:-translate-y-0.5 transition-all duration-200"
          >
            <div className={`w-11 h-11 rounded-xl flex items-center justify-center bg-gradient-to-br ${s.color} flex-shrink-0`}>
              <s.icon size={20} className="text-white" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-gray-800 dark:text-white text-sm">{s.label}</p>
              <p className="text-[11px] text-gray-400 mt-0.5">Quick access</p>
            </div>
            <ChevronRight size={16} className="text-gray-300 dark:text-gray-600 group-hover:text-blue-500 group-hover:translate-x-0.5 transition-all" />
          </NavLink>
        ))}
      </div>

    </div>
  )
}
