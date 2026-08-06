import { useState, useRef } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { Tags, X, Plus } from 'lucide-react'
import { feeApi } from '../services/api'
import MultiSelect from './common/MultiSelect'

const MONTH_OPTIONS = [
  { value: 'apr', label: 'April' }, { value: 'may', label: 'May' }, { value: 'jun', label: 'June' },
  { value: 'jul', label: 'July' }, { value: 'aug', label: 'August' }, { value: 'sep', label: 'September' },
  { value: 'oct', label: 'October' }, { value: 'nov', label: 'November' }, { value: 'dec', label: 'December' },
  { value: 'jan', label: 'January' }, { value: 'feb', label: 'February' }, { value: 'mar', label: 'March' },
]
const MONTH_LABEL = Object.fromEntries(MONTH_OPTIONS.map(m => [m.value, m.label]))
const inr = (v) => `₹${Number(v || 0).toLocaleString('en-IN')}`

const listOf = (r) => r.data.results || r.data

export default function AssignAdditionalHeadModal({ student, onClose }) {
  const qc = useQueryClient()
  const boxRef = useRef(null)
  const [headId, setHeadId] = useState('')
  const [months, setMonths] = useState([])

  const { data: heads = [] } = useQuery({
    queryKey: ['additional-heads-for-assign'],
    queryFn: () => feeApi.additionalFees().then(listOf),
  })
  const activeHeads = heads.filter(h => h.is_active)

  const { data: assigned = [], isLoading: assignedLoading } = useQuery({
    queryKey: ['student-additional-heads', student.id],
    queryFn: () => feeApi.studentAdditionalHeads(student.id).then(r => r.data),
  })

  // Group flat (head, month) rows back into one card per head, chips per month.
  const grouped = Object.values(
    assigned.reduce((acc, row) => {
      const key = row.additional_head
      if (!acc[key]) acc[key] = { additional_head: key, head_name: row.head_name, amount: row.amount, rows: [] }
      acc[key].rows.push(row)
      return acc
    }, {})
  )

  const assignMutation = useMutation({
    mutationFn: () => feeApi.assignAdditionalHead({ student_id: student.id, additional_head_id: headId, months }),
    onSuccess: (res) => {
      toast.success(res.data.detail)
      qc.invalidateQueries(['student-additional-heads', student.id])
      setMonths([])
    },
    onError: (e) => toast.error(e.response?.data?.detail || 'Failed to assign additional head'),
  })

  const removeMutation = useMutation({
    mutationFn: (id) => feeApi.removeAdditionalHead(id),
    onSuccess: () => { toast.success('Removed'); qc.invalidateQueries(['student-additional-heads', student.id]) },
    onError: (e) => toast.error(e.response?.data?.detail || 'Failed to remove'),
  })

  return (
    <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget) onClose() }}>
      <div className="modal-box max-w-lg" ref={boxRef}>
        <div className="modal-header">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-green-50 flex items-center justify-center text-green-600">
              <Tags size={18} />
            </div>
            <p className="modal-title">Additional Head</p>
          </div>
          <button onClick={onClose} className="btn-icon"><X size={18} /></button>
        </div>

        <div className="modal-body space-y-4">
          <div>
            <label className="form-label">Student Name</label>
            <input className="form-input bg-gray-50 dark:bg-slate-800" value={student.student_name} readOnly />
          </div>

          <div>
            <label className="form-label">Additional Head</label>
            <select className="form-select" value={headId} onChange={e => setHeadId(e.target.value)}>
              <option value="">Select Additional Head</option>
              {activeHeads.map(h => <option key={h.id} value={h.id}>{h.name} — {inr(h.amount)}</option>)}
            </select>
          </div>

          <div>
            <label className="form-label">Month</label>
            <MultiSelect
              options={MONTH_OPTIONS}
              value={months}
              onChange={setMonths}
              placeholder="Select one or more months"
            />
          </div>

          <button
            onClick={() => assignMutation.mutate()}
            disabled={!headId || months.length === 0 || assignMutation.isPending}
            className="btn-primary w-full justify-center"
          >
            <Plus size={15} /> {assignMutation.isPending ? 'Assigning...' : 'Assign'}
          </button>

          <div className="pt-3 border-t border-gray-100 dark:border-slate-800">
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Assigned Additional Heads</p>
            {assignedLoading ? (
              <p className="text-sm text-gray-400 py-3 text-center">Loading...</p>
            ) : grouped.length === 0 ? (
              <p className="text-sm text-gray-400 py-3 text-center">No additional heads assigned yet</p>
            ) : (
              <div className="space-y-3 max-h-56 overflow-y-auto pr-1">
                {grouped.map(g => (
                  <div key={g.additional_head} className="rounded-lg border border-gray-200 dark:border-slate-700 p-2.5">
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-sm font-medium text-gray-900 dark:text-white">{g.head_name}</span>
                      <span className="text-xs text-green-600 font-semibold">{inr(g.amount)}/mo</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {g.rows.map(row => (
                        <span key={row.id} className="inline-flex items-center gap-1 pl-2 pr-1 py-0.5 rounded-lg bg-gray-100 dark:bg-slate-800 text-gray-700 dark:text-slate-300 text-xs font-medium">
                          {MONTH_LABEL[row.month] || row.month}
                          <button
                            type="button"
                            onClick={() => removeMutation.mutate(row.id)}
                            disabled={removeMutation.isPending}
                            className="p-0.5 rounded hover:bg-red-100 hover:text-red-600"
                            title="Remove"
                          >
                            <X size={11} />
                          </button>
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="modal-footer">
          <button onClick={onClose} className="btn-secondary">Close</button>
        </div>
      </div>
    </div>
  )
}
