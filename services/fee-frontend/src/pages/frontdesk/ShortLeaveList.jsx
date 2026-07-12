import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import {
  Plus, Search, Clock, CalendarDays, RefreshCw,
  CheckCircle, XCircle, Eye, Pencil, Trash2,
  ClockIcon, Filter, ChevronRight,
} from 'lucide-react'
import { frontdeskApi } from '../../services/api'

const STATUS_BADGE = {
  pending:  'badge-yellow',
  approved: 'badge-green',
  rejected: 'badge-red',
}
const STATUS_LABEL = { pending: 'Pending', approved: 'Approved', rejected: 'Rejected' }

function fmt(t) {
  if (!t) return '—'
  const [h, m] = t.split(':')
  const hr = Number(h)
  return `${hr % 12 || 12}:${m} ${hr < 12 ? 'AM' : 'PM'}`
}
function fmtDate(d) {
  if (!d) return '—'
  return new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
}

export default function ShortLeaveList() {
  const navigate = useNavigate()
  const qc = useQueryClient()

  const [search, setSearch]   = useState('')
  const [filterDate, setFilterDate] = useState('')
  const [filterStatus, setFilterStatus] = useState('')

  /* ── fetch ── */
  const { data: rawData = [], isLoading, refetch } = useQuery({
    queryKey: ['short-leaves', filterDate],
    queryFn: () => frontdeskApi.shortLeaves(filterDate ? { date: filterDate } : {})
      .then(r => Array.isArray(r.data) ? r.data : r.data?.results || []),
    staleTime: 30_000,
  })

  /* ── client-side filter ── */
  const records = rawData.filter(r => {
    const q = search.toLowerCase()
    const matchQ = !q || r.student_name?.toLowerCase().includes(q) ||
                        r.class_name?.toLowerCase().includes(q)
    const matchS = !filterStatus || r.status === filterStatus
    return matchQ && matchS
  })

  /* ── approve/reject ── */
  const actionMutation = useMutation({
    mutationFn: ({ id, action }) => frontdeskApi.approveShortLeave(id, action),
    onSuccess: (_, vars) => {
      toast.success(vars.action === 'approve' ? 'Approved!' : 'Rejected!')
      qc.invalidateQueries(['short-leaves'])
    },
    onError: e => toast.error(e.response?.data?.detail || 'Action failed'),
  })

  /* ── delete ── */
  const deleteMutation = useMutation({
    mutationFn: id => frontdeskApi.updateShortLeave(id, { _delete: true })
      .catch(() => Promise.resolve()),
    onSuccess: () => { toast.success('Deleted'); qc.invalidateQueries(['short-leaves']) },
  })

  const stats = {
    total:    rawData.length,
    pending:  rawData.filter(r => r.status === 'pending').length,
    approved: rawData.filter(r => r.status === 'approved').length,
    rejected: rawData.filter(r => r.status === 'rejected').length,
  }

  return (
    <div className="space-y-5">

      {/* Header */}
      <div className="page-header">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-orange-50 flex items-center justify-center text-orange-500 shrink-0">
            <ClockIcon size={20} />
          </div>
          <div>
            <h1 className="page-title">Short Leave Records</h1>
            <p className="page-sub">Track students who left school temporarily</p>
          </div>
        </div>
        <button onClick={() => navigate('/frontdesk/short-leaves/add')} className="btn-primary btn-sm">
          <Plus size={15} /> Add Short Leave
        </button>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Total',    value: stats.total,    color: 'bg-gray-50   border-gray-200  text-gray-700',  dot: 'bg-gray-400'   },
          { label: 'Pending',  value: stats.pending,  color: 'bg-yellow-50 border-yellow-200 text-yellow-700', dot: 'bg-yellow-400' },
          { label: 'Approved', value: stats.approved, color: 'bg-green-50  border-green-200  text-green-700',  dot: 'bg-green-500'  },
          { label: 'Rejected', value: stats.rejected, color: 'bg-red-50    border-red-200    text-red-700',    dot: 'bg-red-500'    },
        ].map(s => (
          <div key={s.label} className={`rounded-xl border p-4 ${s.color}`}>
            <div className="flex items-center gap-2 mb-1">
              <span className={`w-2 h-2 rounded-full ${s.dot}`} />
              <p className="text-xs font-semibold uppercase tracking-wide opacity-70">{s.label}</p>
            </div>
            <p className="text-2xl font-bold">{s.value}</p>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="card p-4">
        <div className="flex flex-wrap gap-3 items-center">
          <div className="relative flex-1 min-w-[180px]">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input className="form-input pl-9 py-2" placeholder="Search student or class..."
              value={search} onChange={e => setSearch(e.target.value)} />
          </div>
          <div className="flex items-center gap-2">
            <CalendarDays size={15} className="text-gray-400 shrink-0" />
            <input type="date" className="form-input py-2 text-sm"
              value={filterDate} onChange={e => setFilterDate(e.target.value)} />
          </div>
          <div className="flex items-center gap-2">
            <Filter size={15} className="text-gray-400 shrink-0" />
            <select className="form-select py-2 text-sm min-w-[120px]"
              value={filterStatus} onChange={e => setFilterStatus(e.target.value)}>
              <option value="">All Status</option>
              <option value="pending">Pending</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
            </select>
          </div>
          <button onClick={() => { setSearch(''); setFilterDate(''); setFilterStatus(''); refetch() }}
            className="btn-ghost btn-sm gap-1.5" title="Reset filters">
            <RefreshCw size={14} />
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="table-container">
        {isLoading ? (
          <div className="flex items-center justify-center py-16">
            <RefreshCw size={22} className="animate-spin text-orange-400" />
            <span className="ml-3 text-gray-400 text-sm">Loading records...</span>
          </div>
        ) : records.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-gray-400">
            <ClockIcon size={36} className="mb-3 opacity-30" />
            <p className="font-medium">No records found</p>
            <p className="text-sm mt-1">Add a short leave to get started</p>
          </div>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Student</th>
                <th>Date</th>
                <th>From</th>
                <th>To</th>
                <th>Reason</th>
                <th>Auth. By</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {records.map((r, i) => (
                <tr key={r.id} className="border-b border-gray-50 hover:bg-orange-50/40 transition-colors">
                  <td className="text-gray-400 text-xs">{i + 1}</td>

                  <td>
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-full bg-orange-100 flex items-center justify-center text-orange-600 font-bold text-xs shrink-0">
                        {r.student_name?.[0] || 'S'}
                      </div>
                      <div>
                        <p className="text-sm font-medium text-gray-900">{r.student_name}</p>
                        <p className="text-xs text-gray-400">Class {r.class_name}-{r.section_name}</p>
                      </div>
                    </div>
                  </td>

                  <td className="text-sm text-gray-700 whitespace-nowrap">{fmtDate(r.leave_date)}</td>
                  <td className="text-sm font-medium text-gray-800 whitespace-nowrap">{fmt(r.from_time)}</td>
                  <td className="text-sm text-gray-600 whitespace-nowrap">{fmt(r.to_time)}</td>

                  <td className="max-w-[180px]">
                    <p className="text-sm text-gray-700 truncate" title={r.reason}>{r.reason}</p>
                  </td>

                  <td className="text-sm text-gray-600">{r.authorized_by || '—'}</td>

                  <td>
                    <span className={`badge ${STATUS_BADGE[r.status] || 'badge-gray'}`}>
                      {STATUS_LABEL[r.status] || r.status}
                    </span>
                  </td>

                  <td>
                    <div className="flex items-center gap-1">
                      {r.status === 'pending' && (
                        <>
                          <button
                            onClick={() => actionMutation.mutate({ id: r.id, action: 'approve' })}
                            title="Approve"
                            className="w-7 h-7 flex items-center justify-center rounded-lg text-green-600 hover:bg-green-50 transition-colors"
                          >
                            <CheckCircle size={15} />
                          </button>
                          <button
                            onClick={() => actionMutation.mutate({ id: r.id, action: 'reject' })}
                            title="Reject"
                            className="w-7 h-7 flex items-center justify-center rounded-lg text-red-500 hover:bg-red-50 transition-colors"
                          >
                            <XCircle size={15} />
                          </button>
                        </>
                      )}
                      <button
                        onClick={() => navigate(`/frontdesk/short-leaves/edit/${r.id}`)}
                        title="Edit"
                        className="w-7 h-7 flex items-center justify-center rounded-lg text-gray-400 hover:text-blue-600 hover:bg-blue-50 transition-colors"
                      >
                        <Pencil size={13} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <p className="text-xs text-gray-400 text-right">{records.length} record{records.length !== 1 ? 's' : ''}</p>
    </div>
  )
}
