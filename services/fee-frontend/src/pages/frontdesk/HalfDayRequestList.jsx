import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import {
  Search, CalendarDays, RefreshCw, CheckCircle, XCircle, Filter, Smartphone,
} from 'lucide-react'
import { frontdeskApi } from '../../services/api'

const STATUS_BADGE = { pending: 'badge-yellow', approved: 'badge-green', rejected: 'badge-red' }
const STATUS_LABEL = { pending: 'Pending', approved: 'Approved', rejected: 'Rejected' }
const TAKEN_BY_LABEL = { father: 'Father', mother: 'Mother', guardian: 'Guardian', other: 'Other' }

function fmtDate(d) {
  if (!d) return '—'
  return new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
}

function fmtTime(t) {
  if (!t) return '—'
  const [h, m] = t.split(':')
  const hour = parseInt(h, 10)
  const ampm = hour >= 12 ? 'PM' : 'AM'
  const hour12 = hour % 12 || 12
  return `${hour12}:${m} ${ampm}`
}

export default function HalfDayRequestList() {
  const qc = useQueryClient()

  const [search, setSearch] = useState('')
  const [filterDate, setFilterDate] = useState('')
  const [filterStatus, setFilterStatus] = useState('')
  const [remarksDraft, setRemarksDraft] = useState({}) // id -> text, optional note when approving/rejecting

  const { data: rawData = [], isLoading, refetch } = useQuery({
    queryKey: ['half-day-requests', filterDate, filterStatus],
    queryFn: () => frontdeskApi.halfDayRequests({
      ...(filterDate && { date: filterDate }),
      ...(filterStatus && { status: filterStatus }),
    }).then(r => Array.isArray(r.data) ? r.data : r.data?.results || []),
    staleTime: 30_000,
  })

  const records = rawData.filter(r => {
    const q = search.toLowerCase()
    return !q || r.student_name?.toLowerCase().includes(q) || r.class_name?.toLowerCase().includes(q)
  })

  const actionMutation = useMutation({
    mutationFn: ({ id, action, remarks }) => frontdeskApi.approveHalfDayRequest(id, action, remarks),
    onSuccess: (_, vars) => {
      toast.success(vars.action === 'approve' ? 'Approved!' : 'Rejected!')
      qc.invalidateQueries(['half-day-requests'])
    },
    onError: e => toast.error(e.response?.data?.detail || 'Action failed'),
  })

  const stats = {
    total: rawData.length,
    pending: rawData.filter(r => r.status === 'pending').length,
    approved: rawData.filter(r => r.status === 'approved').length,
    rejected: rawData.filter(r => r.status === 'rejected').length,
  }

  return (
    <div className="space-y-5">
      <div className="page-header">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-purple-50 flex items-center justify-center text-purple-500 shrink-0">
            <Smartphone size={20} />
          </div>
          <div>
            <h1 className="page-title">Half Day Requests</h1>
            <p className="page-sub">Requests students submitted from the Student App — approve or reject here</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Total', value: stats.total, color: 'bg-gray-50 border-gray-200 text-gray-700', dot: 'bg-gray-400' },
          { label: 'Pending', value: stats.pending, color: 'bg-yellow-50 border-yellow-200 text-yellow-700', dot: 'bg-yellow-400' },
          { label: 'Approved', value: stats.approved, color: 'bg-green-50 border-green-200 text-green-700', dot: 'bg-green-500' },
          { label: 'Rejected', value: stats.rejected, color: 'bg-red-50 border-red-200 text-red-700', dot: 'bg-red-500' },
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

      <div className="card p-4">
        <div className="flex flex-wrap gap-3 items-center">
          <div className="relative flex-1 min-w-[180px]">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input className="form-input pl-9 py-2" placeholder="Search student or class..."
              value={search} onChange={e => setSearch(e.target.value)} />
          </div>
          <div className="flex items-center gap-2">
            <CalendarDays size={15} className="text-gray-400 shrink-0" />
            <input type="date" className="form-input py-2 text-sm" value={filterDate} onChange={e => setFilterDate(e.target.value)} />
          </div>
          <div className="flex items-center gap-2">
            <Filter size={15} className="text-gray-400 shrink-0" />
            <select className="form-select py-2 text-sm min-w-[120px]" value={filterStatus} onChange={e => setFilterStatus(e.target.value)}>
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

      <div className="table-container">
        {isLoading ? (
          <div className="flex items-center justify-center py-16">
            <RefreshCw size={22} className="animate-spin text-purple-400" />
            <span className="ml-3 text-gray-400 text-sm">Loading requests...</span>
          </div>
        ) : records.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-gray-400">
            <Smartphone size={36} className="mb-3 opacity-30" />
            <p className="font-medium">No requests found</p>
            <p className="text-sm mt-1">Requests students submit from the Student App will appear here</p>
          </div>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>#</th><th>Student</th><th>Date / Time</th><th>Pickup</th><th>Reason</th>
                <th>Reviewed By</th><th>Status</th><th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {records.map((r, i) => (
                <tr key={r.id} className="border-b border-gray-50 hover:bg-purple-50/40 transition-colors">
                  <td className="text-gray-400 text-xs">{i + 1}</td>
                  <td>
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-full bg-purple-100 flex items-center justify-center text-purple-600 font-bold text-xs shrink-0">
                        {r.student_name?.[0] || 'S'}
                      </div>
                      <div>
                        <p className="text-sm font-medium text-gray-900">{r.student_name}</p>
                        <p className="text-xs text-gray-400">Class {r.class_name}-{r.section_name} · {r.admission_no}</p>
                      </div>
                    </div>
                  </td>
                  <td className="text-sm text-gray-700 whitespace-nowrap">
                    {fmtDate(r.request_date)}
                    {r.leave_time && <span className="text-gray-400"> · {fmtTime(r.leave_time)}</span>}
                  </td>
                  <td className="text-sm text-gray-700 whitespace-nowrap">
                    <p>{TAKEN_BY_LABEL[r.taken_by] || '—'}{r.taken_by === 'other' && r.relation ? ` (${r.relation})` : ''}</p>
                    <p className="text-xs text-gray-400">{r.person_name}{r.mobile ? ` · ${r.mobile}` : ''}</p>
                  </td>
                  <td className="max-w-[220px]"><p className="text-sm text-gray-700 truncate" title={r.reason}>{r.reason}</p></td>
                  <td className="text-sm text-gray-600">{r.reviewed_by_name || '—'}</td>
                  <td><span className={`badge ${STATUS_BADGE[r.status] || 'badge-gray'}`}>{STATUS_LABEL[r.status] || r.status}</span></td>
                  <td>
                    {r.status === 'pending' ? (
                      <div className="flex items-center gap-1">
                        <input
                          className="form-input py-1 text-xs w-28"
                          placeholder="Remarks (optional)"
                          value={remarksDraft[r.id] || ''}
                          onChange={e => setRemarksDraft(prev => ({ ...prev, [r.id]: e.target.value }))}
                        />
                        <button
                          onClick={() => actionMutation.mutate({ id: r.id, action: 'approve', remarks: remarksDraft[r.id] || '' })}
                          title="Approve" className="w-7 h-7 flex items-center justify-center rounded-lg text-green-600 hover:bg-green-50 transition-colors"
                        >
                          <CheckCircle size={15} />
                        </button>
                        <button
                          onClick={() => actionMutation.mutate({ id: r.id, action: 'reject', remarks: remarksDraft[r.id] || '' })}
                          title="Reject" className="w-7 h-7 flex items-center justify-center rounded-lg text-red-500 hover:bg-red-50 transition-colors"
                        >
                          <XCircle size={15} />
                        </button>
                      </div>
                    ) : (
                      <p className="text-xs text-gray-400 max-w-[160px] truncate" title={r.review_remarks}>{r.review_remarks || '—'}</p>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <p className="text-xs text-gray-400 text-right">{records.length} request{records.length !== 1 ? 's' : ''}</p>
    </div>
  )
}
