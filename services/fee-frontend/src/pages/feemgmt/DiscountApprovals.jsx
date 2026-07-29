import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import {
  ShieldCheck, Search, Check, X, Clock, User, Calendar,
  Percent, Tag, MessageSquare, RefreshCw, Inbox,
} from 'lucide-react'
import { feeApi } from '../../services/api'

const listOf = (r) => (Array.isArray(r.data) ? r.data : (r.data?.results ?? []))

const STATUS_TABS = [
  { v: 'pending', l: 'Pending' },
  { v: 'approved', l: 'Approved' },
  { v: 'rejected', l: 'Rejected' },
  { v: 'all', l: 'All' },
]

const STATUS_BADGE = {
  pending: 'badge-yellow',
  approved: 'badge-green',
  rejected: 'badge-red',
}

function fmtDate(d) {
  if (!d) return '—'
  return new Date(d).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

/* ── Review modal: approve or reject with optional remarks ── */
function ReviewModal({ request, action, onClose, onDone }) {
  const [remarks, setRemarks] = useState('')

  const mutation = useMutation({
    mutationFn: () => feeApi.discountApprovalAction(request.id, { action, review_remarks: remarks }),
    onSuccess: (res) => {
      toast.success(action === 'approve' ? 'Discount approved and applied' : 'Request rejected')
      const adjustedNote = res.data?.review_remarks || ''
      if (action === 'approve' && adjustedNote.includes('reduced to')) {
        toast('Some amounts were adjusted — dues changed since the request was made.', { icon: '⚠️' })
      }
      onDone()
    },
    onError: (err) => toast.error(err.response?.data?.detail || 'Action failed'),
  })

  const isApprove = action === 'approve'

  return (
    <div className="modal-overlay">
      <div className="modal-box max-w-md">
        <div className="modal-header">
          <h3 className="modal-title flex items-center gap-2">
            {isApprove ? <Check size={16} className="text-green-600" /> : <X size={16} className="text-red-500" />}
            {isApprove ? 'Approve Discount Request' : 'Reject Discount Request'}
          </h3>
          <button onClick={onClose} className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-slate-800 text-gray-400 hover:text-gray-700 dark:hover:text-slate-200"><X size={16} /></button>
        </div>
        <div className="modal-body space-y-4">
          <div className="text-sm text-gray-600 dark:text-slate-300">
            <span className="font-semibold text-gray-900 dark:text-white">{request.student_name}</span> · {request.admission_no} · ₹{request.total_amount.toLocaleString('en-IN')} total discount
          </div>
          <div>
            <label className="form-label">Remarks (optional)</label>
            <textarea
              className="form-input resize-none" rows={3}
              placeholder={isApprove ? 'Any note for this approval...' : 'Reason for rejection...'}
              value={remarks}
              onChange={e => setRemarks(e.target.value)}
            />
          </div>
        </div>
        <div className="modal-footer">
          <button onClick={onClose} className="btn-secondary">Cancel</button>
          <button
            onClick={() => mutation.mutate()}
            disabled={mutation.isPending}
            className={isApprove ? 'btn-primary' : 'btn-danger'}
          >
            {mutation.isPending ? 'Processing...' : (isApprove ? <><Check size={15} /> Approve</> : <><X size={15} /> Reject</>)}
          </button>
        </div>
      </div>
    </div>
  )
}

function RequestCard({ req, onReview }) {
  return (
    <div className="card p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-full bg-blue-100 dark:bg-blue-500/15 flex items-center justify-center text-blue-700 dark:text-blue-300 font-bold text-sm shrink-0">
            {req.student_name?.[0] || '?'}
          </div>
          <div>
            <Link to={`/feemgmt/student-profile/${req.stu_id}`} className="font-semibold text-gray-900 dark:text-white hover:text-green-600 dark:hover:text-green-400">
              {req.student_name}
            </Link>
            <p className="text-xs text-gray-400 mt-0.5">{req.admission_no} · {req.class_name}{req.section ? `-${req.section}` : ''} · {req.session}</p>
          </div>
        </div>
        <span className={`${STATUS_BADGE[req.status] || 'badge-gray'} gap-1.5`}>
          <span className={`w-1.5 h-1.5 rounded-full ${req.status === 'approved' ? 'bg-green-500' : req.status === 'rejected' ? 'bg-red-500' : 'bg-yellow-400'}`} />
          {req.status.charAt(0).toUpperCase() + req.status.slice(1)}
        </span>
      </div>

      {req.category_name && (
        <div className="flex items-center gap-1.5 text-xs text-green-700 dark:text-green-400 bg-green-50 dark:bg-green-500/10 w-fit px-2.5 py-1 rounded-full">
          <Tag size={11} /> {req.category_name}
        </div>
      )}

      <div className="rounded-xl border border-gray-100 dark:border-slate-800 overflow-hidden">
        <table className="w-full text-xs">
          <thead>
            <tr className="bg-gray-50 dark:bg-slate-800/50 text-gray-500 dark:text-slate-400">
              <th className="text-left px-3 py-2 font-semibold uppercase tracking-wide">Head</th>
              <th className="text-left px-3 py-2 font-semibold uppercase tracking-wide">Month</th>
              <th className="text-right px-3 py-2 font-semibold uppercase tracking-wide">Amount</th>
            </tr>
          </thead>
          <tbody>
            {req.rows.map((r, i) => (
              <tr key={i} className="border-t border-gray-100 dark:border-slate-800">
                <td className="px-3 py-1.5 text-gray-700 dark:text-slate-300">{r.head_name}</td>
                <td className="px-3 py-1.5 text-gray-500 dark:text-slate-400">{r.month_name}</td>
                <td className="px-3 py-1.5 text-right font-medium text-gray-800 dark:text-slate-200">₹{Number(r.discount_amount).toLocaleString('en-IN')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {req.request_remarks && (
        <p className="text-xs text-gray-500 dark:text-slate-400 flex items-start gap-1.5">
          <MessageSquare size={12} className="mt-0.5 shrink-0" /> {req.request_remarks}
        </p>
      )}

      {req.status !== 'pending' && req.review_remarks && (
        <p className="text-xs text-gray-400 flex items-start gap-1.5 italic">
          <MessageSquare size={12} className="mt-0.5 shrink-0" /> Reviewer note: {req.review_remarks}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-gray-100 dark:border-slate-800">
        <div className="flex flex-col gap-1 text-xs text-gray-400">
          <span className="flex items-center gap-1.5"><User size={12} /> Requested by {req.requested_by_name || '—'} <Calendar size={12} className="ml-2" /> {fmtDate(req.created_at)}</span>
          {req.status !== 'pending' && (
            <span className="flex items-center gap-1.5"><ShieldCheck size={12} /> Reviewed by {req.reviewed_by_name || '—'} · {fmtDate(req.reviewed_at)}</span>
          )}
        </div>
        <div className="flex items-center gap-3">
          <span className="text-lg font-bold text-amber-600 dark:text-amber-400">₹{req.total_amount.toLocaleString('en-IN')}</span>
          {req.status === 'pending' && (
            <div className="flex items-center gap-2">
              <button onClick={() => onReview(req, 'reject')} className="btn-secondary btn-sm border-red-200 text-red-600 hover:bg-red-50 dark:border-red-500/30 dark:hover:bg-red-500/10">
                <X size={14} /> Reject
              </button>
              <button onClick={() => onReview(req, 'approve')} className="btn-primary btn-sm">
                <Check size={14} /> Approve
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default function DiscountApprovals() {
  const qc = useQueryClient()
  const [statusTab, setStatusTab] = useState('pending')
  const [search, setSearch] = useState('')
  const [review, setReview] = useState(null) // { req, action }

  const { data: requests = [], isLoading, error } = useQuery({
    queryKey: ['discount-approvals', statusTab, search],
    queryFn: () => feeApi.discountApprovals({ status: statusTab, search: search || undefined }).then(listOf),
  })

  const counts = {
    pending: requests.filter(r => r.status === 'pending').length,
  }

  return (
    <div className="space-y-6">
      <div className="page-header">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-500/15 flex items-center justify-center text-blue-600 dark:text-blue-400 shrink-0"><ShieldCheck size={20} /></div>
          <div>
            <h1 className="page-title">Discount Approvals</h1>
            <p className="page-sub">Review and act on discount requests sent for approval</p>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="tab-bar mb-0 border-b-0">
          {STATUS_TABS.map(t => (
            <button key={t.v} onClick={() => setStatusTab(t.v)} className={statusTab === t.v ? 'tab-item-active' : 'tab-item-inactive'}>
              {t.l}{t.v === 'pending' && counts.pending > 0 ? ` (${counts.pending})` : ''}
            </button>
          ))}
        </div>
        <div className="relative w-full sm:w-64">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input className="form-input pl-9 py-2 text-sm" placeholder="Search student name or admission no..."
            value={search} onChange={e => setSearch(e.target.value)} />
        </div>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-16">
          <RefreshCw size={20} className="animate-spin text-blue-400" />
          <span className="ml-3 text-sm text-gray-400">Loading requests...</span>
        </div>
      ) : error ? (
        <div className="flex flex-col items-center justify-center py-16 text-red-500">
          <p className="font-semibold">Failed to load discount approval requests</p>
          <p className="text-sm mt-1 text-gray-400">{error?.response?.data?.detail || error?.message}</p>
        </div>
      ) : requests.length === 0 ? (
        <div className="card flex flex-col items-center justify-center py-16 text-gray-400">
          <Inbox size={36} className="mb-3 opacity-30" />
          <p className="font-medium">No {statusTab !== 'all' ? statusTab : ''} discount requests</p>
        </div>
      ) : (
        <div className="space-y-4">
          {requests.map(req => <RequestCard key={req.id} req={req} onReview={(r, a) => setReview({ req: r, action: a })} />)}
        </div>
      )}

      {review && (
        <ReviewModal
          request={review.req}
          action={review.action}
          onClose={() => setReview(null)}
          onDone={() => { setReview(null); qc.invalidateQueries(['discount-approvals']) }}
        />
      )}
    </div>
  )
}
