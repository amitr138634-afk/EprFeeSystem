import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  Activity, Search, Filter, Download, ChevronLeft, ChevronRight,
  RefreshCw, Shield, User, Clock, Layers, ArrowUpRight,
  CheckCircle2, Pencil, Trash2, Eye, Printer, FileDown,
  IndianRupee, AlertCircle,
} from 'lucide-react'
import { feeApi } from '../../services/api'

/* ─── helpers ────────────────────────────────────────────────── */
const fmt = iso => {
  if (!iso) return '—'
  const d = new Date(iso)
  return d.toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}
const fmtDate = iso => {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
}

/* ─── Action badge config ────────────────────────────────────── */
const ACTION_CFG = {
  create:  { label: 'Created',  cls: 'bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-400 dark:ring-emerald-800', icon: CheckCircle2 },
  update:  { label: 'Updated',  cls: 'bg-blue-50 text-blue-700 ring-blue-200 dark:bg-blue-900/30 dark:text-blue-400 dark:ring-blue-800', icon: Pencil },
  delete:  { label: 'Deleted',  cls: 'bg-red-50 text-red-700 ring-red-200 dark:bg-red-900/30 dark:text-red-400 dark:ring-red-800', icon: Trash2 },
  view:    { label: 'Viewed',   cls: 'bg-gray-100 text-gray-600 ring-gray-200 dark:bg-gray-800 dark:text-gray-400 dark:ring-gray-700', icon: Eye },
  print:   { label: 'Printed',  cls: 'bg-purple-50 text-purple-700 ring-purple-200 dark:bg-purple-900/30 dark:text-purple-400 dark:ring-purple-800', icon: Printer },
  export:  { label: 'Exported', cls: 'bg-cyan-50 text-cyan-700 ring-cyan-200 dark:bg-cyan-900/30 dark:text-cyan-400 dark:ring-cyan-800', icon: FileDown },
  payment: { label: 'Payment',  cls: 'bg-amber-50 text-amber-700 ring-amber-200 dark:bg-amber-900/30 dark:text-amber-400 dark:ring-amber-800', icon: IndianRupee },
  login:   { label: 'Login',    cls: 'bg-indigo-50 text-indigo-700 ring-indigo-200 dark:bg-indigo-900/30 dark:text-indigo-400 dark:ring-indigo-800', icon: Shield },
}
const getAction = action => ACTION_CFG[action] || { label: action, cls: 'bg-gray-100 text-gray-600 ring-gray-200', icon: Activity }

/* ─── Module color dots ──────────────────────────────────────── */
const MODULE_COLOR = {
  Fee:       'bg-blue-500',
  Student:   'bg-violet-500',
  Transport: 'bg-orange-500',
  Frontdesk: 'bg-sky-500',
  Books:     'bg-amber-500',
  Uniforms:  'bg-pink-500',
  Masters:   'bg-slate-500',
  Auth:      'bg-indigo-500',
}
const modDot = mod => MODULE_COLOR[mod] || 'bg-gray-400'

/* ─── CSV export ─────────────────────────────────────────────── */
function exportCSV(rows) {
  const h = ['ID','Date & Time','User','Role','Action','Module','Sub-Module','Description','Record','IP']
  const lines = [h.join(',')]
  for (const r of rows) {
    lines.push([
      r.id, fmt(r.created_at), r.user_name, r.user_role,
      r.action, r.module, r.sub_module,
      `"${(r.description || '').replace(/"/g, '""')}"`,
      r.record_name, r.ip_address,
    ].join(','))
  }
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' })
  const url  = URL.createObjectURL(blob)
  const a    = document.createElement('a')
  a.href = url; a.download = `activity-log-${new Date().toISOString().split('T')[0]}.csv`
  a.click(); URL.revokeObjectURL(url)
}

/* ══════════════════════════════════════════════════════════════ */
export default function ActivityLog() {
  const [search,    setSearch]    = useState('')
  const [module,    setModule]    = useState('')
  const [action,    setAction]    = useState('')
  const [fromDate,  setFromDate]  = useState('')
  const [toDate,    setToDate]    = useState('')
  const [page,      setPage]      = useState(1)

  const params = {
    page,
    ...(search   && { search }),
    ...(module   && { module }),
    ...(action   && { action }),
    ...(fromDate && { from_date: fromDate }),
    ...(toDate   && { to_date: toDate }),
  }

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['activity-log', params],
    queryFn:  () => feeApi.activityLog(params).then(r => r.data),
    keepPreviousData: true,
  })

  const rows          = data?.results || []
  const count         = data?.count   || 0
  const pageSize      = data?.page_size || 50
  const moduleSummary = data?.module_summary || []
  const actionSummary = data?.action_summary || []
  const todayCount    = data?.today_count || 0
  const weekCount     = data?.week_count  || 0
  const totalPages    = Math.ceil(count / pageSize)

  const resetFilters = () => {
    setSearch(''); setModule(''); setAction(''); setFromDate(''); setToDate(''); setPage(1)
  }

  const uniqueModules = [...new Set(moduleSummary.map(m => m.module))]
  const uniqueActions = Object.keys(ACTION_CFG)

  return (
    <div className="space-y-6">

      {/* Page header */}
      <div className="page-header">
        <div className="flex items-center gap-3">
          <div className="page-icon"><Activity size={20} /></div>
          <div>
            <h1 className="page-title">Activity Log</h1>
            <p className="page-sub">Complete audit trail — who did what, when, across all modules</p>
          </div>
        </div>
        <div className="flex gap-2">
          <button onClick={() => refetch()} className="btn-secondary btn-sm gap-1.5">
            <RefreshCw size={13} className={isLoading ? 'animate-spin' : ''} /> Refresh
          </button>
          <button onClick={() => exportCSV(rows)} className="btn-secondary btn-sm gap-1.5" disabled={rows.length === 0}>
            <Download size={13} /> Export CSV
          </button>
        </div>
      </div>

      {/* Summary stat cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          { label: 'Today',        value: todayCount, icon: Clock,       bg: 'icon-bg-blue' },
          { label: 'This Week',    value: weekCount,  icon: Activity,    bg: 'icon-bg-violet' },
          { label: 'Total Logs',   value: count,      icon: Layers,      bg: 'icon-bg-emerald' },
          { label: 'Modules Active', value: uniqueModules.length, icon: ArrowUpRight, bg: 'icon-bg-amber' },
        ].map(s => (
          <div key={s.label} className="card p-4 flex items-center gap-3">
            <div className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${s.bg}`}>
              <s.icon size={18} />
            </div>
            <div>
              <p className="text-xl font-semibold text-gray-900 dark:text-white">{s.value}</p>
              <p className="text-[11px] text-gray-400 font-medium uppercase tracking-wide">{s.label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Module breakdown */}
      {moduleSummary.length > 0 && (
        <div className="card p-5">
          <div className="flex items-center gap-2 mb-4">
            <Layers size={16} className="text-gray-400" />
            <h2 className="section-title mb-0">Activity by Module</h2>
          </div>
          <div className="space-y-3">
            {moduleSummary.map(m => {
              const maxCount = moduleSummary[0]?.count || 1
              const pct = Math.round((m.count / maxCount) * 100)
              return (
                <div key={m.module} className="flex items-center gap-3">
                  <div className="flex items-center gap-2 w-28 shrink-0">
                    <span className={`w-2 h-2 rounded-full shrink-0 ${modDot(m.module)}`} />
                    <span
                      className="text-[13px] font-medium text-gray-700 dark:text-gray-300 truncate cursor-pointer hover:text-blue-600 dark:hover:text-blue-400"
                      onClick={() => { setModule(m.module); setPage(1) }}
                    >{m.module}</span>
                  </div>
                  <div className="flex-1 h-2 bg-gray-100 dark:bg-gray-800 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${modDot(m.module).replace('bg-', 'bg-')}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="text-[12px] font-semibold text-gray-600 dark:text-gray-400 w-10 text-right shrink-0">{m.count}</span>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="card p-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <div>
            <label className="form-label">From Date</label>
            <input type="date" className="form-input" value={fromDate} onChange={e => { setFromDate(e.target.value); setPage(1) }} />
          </div>
          <div>
            <label className="form-label">To Date</label>
            <input type="date" className="form-input" value={toDate} onChange={e => { setToDate(e.target.value); setPage(1) }} />
          </div>
          <div>
            <label className="form-label">Module</label>
            <select className="form-select" value={module} onChange={e => { setModule(e.target.value); setPage(1) }}>
              <option value="">All Modules</option>
              {uniqueModules.map(m => <option key={m} value={m}>{m}</option>)}
            </select>
          </div>
          <div>
            <label className="form-label">Action</label>
            <select className="form-select" value={action} onChange={e => { setAction(e.target.value); setPage(1) }}>
              <option value="">All Actions</option>
              {uniqueActions.map(a => <option key={a} value={a}>{ACTION_CFG[a]?.label || a}</option>)}
            </select>
          </div>
          <div>
            <label className="form-label">Search</label>
            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                className="form-input pl-8"
                value={search}
                onChange={e => { setSearch(e.target.value); setPage(1) }}
                placeholder="User, description, record…"
              />
            </div>
          </div>
        </div>
        {(search || module || action || fromDate || toDate) && (
          <button onClick={resetFilters} className="mt-3 text-xs text-blue-600 dark:text-blue-400 font-medium hover:underline">
            × Clear all filters
          </button>
        )}
      </div>

      {/* Log table */}
      <div className="card overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-border dark:border-gray-800">
          <p className="text-sm font-semibold text-gray-700 dark:text-gray-200">
            {count.toLocaleString()} records
            {(module || action) && <span className="text-gray-400 font-normal"> (filtered)</span>}
          </p>
          {totalPages > 1 && (
            <p className="text-xs text-gray-400">
              Page {page} of {totalPages}
            </p>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border dark:border-gray-800 bg-gray-50/60 dark:bg-gray-800/30">
                {['Date & Time','User','Action','Module','Sub-Module','Description','Record'].map(h => (
                  <th key={h} className="px-4 py-3 text-left text-[11px] font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider whitespace-nowrap">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {isLoading && (
                <tr><td colSpan={7} className="text-center py-12 text-gray-400">
                  <RefreshCw size={16} className="animate-spin inline mr-2 text-blue-600" /> Loading activity…
                </td></tr>
              )}
              {!isLoading && rows.length === 0 && (
                <tr><td colSpan={7} className="text-center py-12">
                  <AlertCircle size={20} className="inline mr-2 text-gray-300" />
                  <span className="text-gray-400">No activity records found</span>
                </td></tr>
              )}
              {rows.map(r => {
                const cfg    = getAction(r.action)
                const Ico    = cfg.icon
                return (
                  <tr key={r.id} className="border-b border-border/50 dark:border-gray-800/50 last:border-0 hover:bg-gray-50/50 dark:hover:bg-gray-800/20 transition-colors">
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <p className="text-[12px] font-medium text-gray-800 dark:text-gray-200">{fmtDate(r.created_at)}</p>
                      <p className="text-[10px] text-gray-400">{new Date(r.created_at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</p>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-full bg-gradient-to-br from-blue-400 to-blue-600 flex items-center justify-center text-white font-bold text-xs shrink-0">
                          {(r.user_name || 'U').charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <p className="text-[12px] font-medium text-gray-800 dark:text-gray-200 whitespace-nowrap">{r.user_name || '—'}</p>
                          <p className="text-[10px] text-gray-400 capitalize">{r.user_role?.replace('_', ' ') || ''}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold ring-1 ring-inset ${cfg.cls}`}>
                        <Ico size={10} className="shrink-0" />
                        {cfg.label}
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-1.5">
                        <span className={`w-2 h-2 rounded-full shrink-0 ${modDot(r.module)}`} />
                        <span
                          className="text-[12px] font-medium text-gray-700 dark:text-gray-300 cursor-pointer hover:text-blue-600 dark:hover:text-blue-400 whitespace-nowrap"
                          onClick={() => { setModule(r.module); setPage(1) }}
                        >{r.module}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-[12px] text-gray-500 dark:text-gray-400 whitespace-nowrap">
                      {r.sub_module || '—'}
                    </td>
                    <td className="px-4 py-3.5 max-w-[280px]">
                      <p className="text-[12px] text-gray-700 dark:text-gray-300 line-clamp-2" title={r.description}>
                        {r.description}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 text-[12px] text-gray-500 dark:text-gray-400 whitespace-nowrap max-w-[140px] truncate" title={r.record_name}>
                      {r.record_name || '—'}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-5 py-3.5 border-t border-border dark:border-gray-800">
            <p className="text-xs text-gray-500">
              Showing {((page-1)*pageSize)+1}–{Math.min(page*pageSize, count)} of {count}
            </p>
            <div className="flex items-center gap-1">
              <button onClick={() => setPage(p => Math.max(1, p-1))} disabled={page===1} className="btn-icon disabled:opacity-40">
                <ChevronLeft size={16} />
              </button>
              <span className="px-3 py-1 text-sm font-semibold text-gray-700 dark:text-gray-300">{page}</span>
              <button onClick={() => setPage(p => p+1)} disabled={page>=totalPages} className="btn-icon disabled:opacity-40">
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        )}
      </div>

    </div>
  )
}
