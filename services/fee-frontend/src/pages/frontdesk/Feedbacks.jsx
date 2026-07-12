import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { MessageSquare } from 'lucide-react'
import { frontdeskApi } from '../../services/api'

const listOf = (r) => r.data.results || r.data
const TYPE_BADGE = { feedback: 'badge-blue', suggestion: 'badge-purple', complaint: 'badge-red' }
const STATUS_BADGE = { open: 'badge-yellow', in_progress: 'badge-blue', resolved: 'badge-green' }
const STATUS_DOT = { open: 'bg-amber-500', in_progress: 'bg-blue-500', resolved: 'bg-green-500' }
const STATUS_LABEL = { open: 'Open', in_progress: 'In Progress', resolved: 'Resolved' }

export default function Feedbacks() {
  const qc = useQueryClient()
  const [statusFilter, setStatusFilter] = useState('')

  const { data: feedbacks = [], isLoading } = useQuery({
    queryKey: ['feedbacks', statusFilter],
    queryFn: () => frontdeskApi.feedbacks(statusFilter ? { status: statusFilter } : {}).then(listOf),
  })

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => frontdeskApi.updateFeedback(id, data),
    onSuccess: () => { toast.success('Updated!'); qc.invalidateQueries(['feedbacks']) },
    onError: () => toast.error('Failed to update'),
  })

  return (
    <div className="space-y-6">
      <div className="page-header">
        <div className="flex items-center gap-3">
          <div className="page-icon"><MessageSquare size={20} /></div>
          <div>
            <h1 className="page-title">Feedbacks & Suggestions</h1>
            <p className="page-sub">View and manage feedback, suggestions, and complaints</p>
          </div>
        </div>
      </div>

      <div className="card p-5">
        <div className="max-w-xs">
          <label className="form-label">Status</label>
          <select className="form-select" value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
            <option value="">All Statuses</option>
            <option value="open">Open</option>
            <option value="in_progress">In Progress</option>
            <option value="resolved">Resolved</option>
          </select>
        </div>
      </div>

      <div className="space-y-3">
        {isLoading && <div className="card empty-state">Loading...</div>}
        {!isLoading && feedbacks.length === 0 && <div className="card empty-state">No feedback received yet</div>}
        {feedbacks.map(f => (
          <div key={f.id} className="card p-5">
            <div className="flex flex-wrap items-start justify-between gap-3 mb-2">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="font-semibold text-gray-900">{f.name}</span>
                  <span className={TYPE_BADGE[f.type] || 'badge-gray'}>{f.type}</span>
                </div>
                <p className="text-xs text-gray-400">{f.phone}{f.phone && f.email ? ' · ' : ''}{f.email} · {new Date(f.created_at).toLocaleDateString('en-IN')}</p>
              </div>
              <select
                className={`form-select text-xs py-1.5 w-auto ${STATUS_BADGE[f.status]}`}
                value={f.status}
                onChange={e => updateMutation.mutate({ id: f.id, data: { status: e.target.value } })}
              >
                <option value="open">Open</option>
                <option value="in_progress">In Progress</option>
                <option value="resolved">Resolved</option>
              </select>
            </div>
            <p className="text-sm font-medium text-gray-800">{f.subject}</p>
            <p className="text-sm text-gray-600 mt-1">{f.message}</p>
            {f.response && (
              <div className="mt-3 pt-3 border-t border-gray-100 text-sm">
                <span className="text-xs font-semibold text-gray-400 uppercase tracking-wide">Response</span>
                <p className="text-gray-600 mt-1">{f.response}</p>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
