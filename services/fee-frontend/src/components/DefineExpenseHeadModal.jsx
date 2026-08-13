import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { Tags, X, Plus, Edit, Trash2, Save } from 'lucide-react'
import { feeApi } from '../services/api'
import { confirmDelete } from '../utils/confirmDelete'

const listOf = (r) => r.data.results || r.data
const EMPTY = { name: '' }

export default function DefineExpenseHeadModal({ onClose }) {
  const qc = useQueryClient()
  const [editId, setEditId] = useState(null)
  const [form, setForm] = useState(EMPTY)

  const { data: heads = [], isLoading } = useQuery({
    queryKey: ['expense-heads'],
    queryFn: () => feeApi.expenseHeads().then(listOf),
  })

  const saveMutation = useMutation({
    mutationFn: () => editId ? feeApi.updateExpenseHead(editId, form) : feeApi.createExpenseHead(form),
    onSuccess: () => {
      toast.success(editId ? 'Head updated!' : 'Head added!')
      qc.invalidateQueries(['expense-heads'])
      setForm(EMPTY); setEditId(null)
    },
    onError: (e) => toast.error(e.response?.data?.name?.[0] || e.response?.data?.detail || 'Failed to save head'),
  })

  const deleteMutation = useMutation({
    mutationFn: (id) => feeApi.deleteExpenseHead(id),
    onSuccess: () => { toast.success('Head deleted'); qc.invalidateQueries(['expense-heads']) },
    onError: () => toast.error('Failed to delete — it may be used by an expense or subhead'),
  })

  const openEdit = (h) => { setEditId(h.id); setForm({ name: h.name }) }
  const cancelEdit = () => { setEditId(null); setForm(EMPTY) }

  return (
    <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget) onClose() }}>
      <div className="modal-box max-w-md">
        <div className="modal-header">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-50 flex items-center justify-center text-blue-600">
              <Tags size={18} />
            </div>
            <p className="modal-title">Define Head</p>
          </div>
          <button onClick={onClose} className="btn-icon"><X size={18} /></button>
        </div>

        <div className="modal-body space-y-4">
          <div className="flex gap-2">
            <input
              className="form-input flex-1"
              value={form.name}
              onChange={e => setForm({ name: e.target.value })}
              placeholder="e.g. Utilities, Stationery"
              autoFocus
            />
            <button
              onClick={() => saveMutation.mutate()}
              disabled={!form.name.trim() || saveMutation.isPending}
              className="btn-primary shrink-0"
            >
              {editId ? <Save size={15} /> : <Plus size={15} />} {editId ? 'Update' : 'Add'}
            </button>
            {editId && <button onClick={cancelEdit} className="btn-secondary shrink-0">Cancel</button>}
          </div>

          <div className="max-h-72 overflow-y-auto space-y-1.5 pr-1">
            {isLoading && <p className="text-sm text-gray-400 py-3 text-center">Loading...</p>}
            {!isLoading && heads.length === 0 && <p className="text-sm text-gray-400 py-3 text-center">No heads defined yet</p>}
            {heads.map(h => (
              <div key={h.id} className="flex items-center justify-between px-3 py-2 rounded-lg border border-gray-200 dark:border-slate-700">
                <span className="text-sm font-medium text-gray-800 dark:text-slate-200">{h.name}</span>
                <div className="flex items-center gap-1">
                  <button onClick={() => openEdit(h)} className="btn-icon-edit" title="Edit"><Edit size={13} /></button>
                  <button onClick={async () => { if (await confirmDelete(`"${h.name}" will be permanently deleted.`)) deleteMutation.mutate(h.id) }} className="btn-icon-delete" title="Delete"><Trash2 size={13} /></button>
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
