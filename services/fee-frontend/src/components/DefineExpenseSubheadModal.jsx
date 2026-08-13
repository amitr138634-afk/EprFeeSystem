import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { Layers, X, Plus, Edit, Trash2, Save } from 'lucide-react'
import { feeApi } from '../services/api'
import { confirmDelete } from '../utils/confirmDelete'

const listOf = (r) => r.data.results || r.data
const EMPTY = { head: '', name: '' }

export default function DefineExpenseSubheadModal({ onClose }) {
  const qc = useQueryClient()
  const [editId, setEditId] = useState(null)
  const [form, setForm] = useState(EMPTY)

  const { data: heads = [] } = useQuery({
    queryKey: ['expense-heads'],
    queryFn: () => feeApi.expenseHeads().then(listOf),
  })
  const { data: subheads = [], isLoading } = useQuery({
    queryKey: ['expense-subheads'],
    queryFn: () => feeApi.expenseSubheads().then(listOf),
  })

  const saveMutation = useMutation({
    mutationFn: () => {
      const payload = { head: form.head, name: form.name }
      return editId ? feeApi.updateExpenseSubhead(editId, payload) : feeApi.createExpenseSubhead(payload)
    },
    onSuccess: () => {
      toast.success(editId ? 'Subhead updated!' : 'Subhead added!')
      qc.invalidateQueries(['expense-subheads'])
      setForm(EMPTY); setEditId(null)
    },
    onError: (e) => toast.error(e.response?.data?.non_field_errors?.[0] || e.response?.data?.detail || 'Failed to save subhead'),
  })

  const deleteMutation = useMutation({
    mutationFn: (id) => feeApi.deleteExpenseSubhead(id),
    onSuccess: () => { toast.success('Subhead deleted'); qc.invalidateQueries(['expense-subheads']) },
    onError: () => toast.error('Failed to delete — it may be used by an expense'),
  })

  const openEdit = (s) => { setEditId(s.id); setForm({ head: String(s.head), name: s.name }) }
  const cancelEdit = () => { setEditId(null); setForm(EMPTY) }

  return (
    <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget) onClose() }}>
      <div className="modal-box max-w-lg">
        <div className="modal-header">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-violet-50 flex items-center justify-center text-violet-600">
              <Layers size={18} />
            </div>
            <p className="modal-title">Define Subheads</p>
          </div>
          <button onClick={onClose} className="btn-icon"><X size={18} /></button>
        </div>

        <div className="modal-body space-y-4">
          {heads.length === 0 ? (
            <p className="text-sm text-gray-400">Define at least one Head first.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] gap-2">
              <select className="form-select" value={form.head} onChange={e => setForm(f => ({ ...f, head: e.target.value }))}>
                <option value="">Select Head</option>
                {heads.map(h => <option key={h.id} value={h.id}>{h.name}</option>)}
              </select>
              <input
                className="form-input"
                value={form.name}
                onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                placeholder="e.g. Electricity Bill"
              />
              <button
                onClick={() => saveMutation.mutate()}
                disabled={!form.head || !form.name.trim() || saveMutation.isPending}
                className="btn-primary shrink-0"
              >
                {editId ? <Save size={15} /> : <Plus size={15} />} {editId ? 'Update' : 'Add'}
              </button>
            </div>
          )}
          {editId && <button onClick={cancelEdit} className="btn-secondary btn-sm">Cancel edit</button>}

          <div className="max-h-72 overflow-y-auto space-y-1.5 pr-1">
            {isLoading && <p className="text-sm text-gray-400 py-3 text-center">Loading...</p>}
            {!isLoading && subheads.length === 0 && <p className="text-sm text-gray-400 py-3 text-center">No subheads defined yet</p>}
            {subheads.map(s => (
              <div key={s.id} className="flex items-center justify-between px-3 py-2 rounded-lg border border-gray-200 dark:border-slate-700">
                <span className="text-sm text-gray-800 dark:text-slate-200">
                  <span className="font-medium">{s.name}</span>
                  <span className="text-gray-400"> — {s.head_name}</span>
                </span>
                <div className="flex items-center gap-1">
                  <button onClick={() => openEdit(s)} className="btn-icon-edit" title="Edit"><Edit size={13} /></button>
                  <button onClick={async () => { if (await confirmDelete(`"${s.name}" will be permanently deleted.`)) deleteMutation.mutate(s.id) }} className="btn-icon-delete" title="Delete"><Trash2 size={13} /></button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="modal-footer">
          <button onClick={onClose} className="btn-secondary">Close</button>
        </div>
      </div>
    </div>
  )
}
