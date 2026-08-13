import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { Tags, Plus, Edit, Trash2, X } from 'lucide-react'
import { feeApi, masterApi } from '../../services/api'
import useAuthStore from '../../store/authStore'
import { confirmDelete } from '../../utils/confirmDelete'

const listOf = (r) => r.data.results || r.data
const inr = (v) => `₹${Number(v || 0).toLocaleString('en-IN')}`
const EMPTY = { name: '', amount: '', class_id: '' }

export default function AdditionalHeadMaster() {
  const qc = useQueryClient()
  const activeSession = useAuthStore(s => s.currentSession?.session_year) || ''
  const [showForm, setShowForm] = useState(false)
  const [editId, setEditId] = useState(null)
  const [form, setForm] = useState(EMPTY)

  const { data: heads = [], isLoading } = useQuery({
    queryKey: ['additional-heads-master'],
    queryFn: () => feeApi.additionalFees().then(listOf),
  })
  const { data: classes = [] } = useQuery({
    queryKey: ['classes-additional-head'],
    queryFn: () => masterApi.classes().then(listOf),
  })
  const classMap = Object.fromEntries(classes.map(c => [String(c.id), c.class_name]))

  const saveMutation = useMutation({
    mutationFn: () => {
      const payload = { name: form.name, amount: form.amount, session_year: activeSession, class_id: form.class_id || null }
      return editId ? feeApi.updateAdditionalFee(editId, payload) : feeApi.createAdditionalFee(payload)
    },
    onSuccess: () => {
      toast.success(editId ? 'Additional head updated!' : 'Additional head added!')
      qc.invalidateQueries(['additional-heads-master'])
      closeForm()
    },
    onError: (e) => toast.error(e.response?.data?.detail || 'Failed to save additional head'),
  })

  const toggleMutation = useMutation({
    mutationFn: (head) => feeApi.updateAdditionalFee(head.id, { is_active: !head.is_active }),
    onSuccess: () => qc.invalidateQueries(['additional-heads-master']),
    onError: () => toast.error('Failed to update status'),
  })

  const deleteMutation = useMutation({
    mutationFn: (id) => feeApi.deleteAdditionalFee(id),
    onSuccess: () => { toast.success('Additional head deleted'); qc.invalidateQueries(['additional-heads-master']) },
    onError: () => toast.error('Failed to delete additional head'),
  })

  const openAdd = () => { setEditId(null); setForm(EMPTY); setShowForm(true) }
  const openEdit = (head) => {
    setEditId(head.id)
    setForm({ name: head.name, amount: head.amount, class_id: head.class_id ? String(head.class_id) : '' })
    setShowForm(true)
  }
  const closeForm = () => { setShowForm(false); setEditId(null); setForm(EMPTY) }

  return (
    <div className="space-y-6">
      <div className="page-header">
        <div className="flex items-center gap-3">
          <div className="page-icon"><Tags size={20} /></div>
          <div>
            <h1 className="page-title">Additional Head</h1>
            <p className="page-sub">Define extra fee heads (Lab Fee, Activity Fee, Library Fee…) — these also suggest names in Define Head, and can be assigned to individual students from their profile</p>
          </div>
        </div>
        <button onClick={openAdd} className="btn-primary"><Plus size={16} /> Add Additional Head</button>
      </div>

      {showForm && (
        <div className="card p-5 space-y-4 border-l-4 border-l-green-600">
          <div className="flex items-center justify-between">
            <h3 className="section-title mb-0">{editId ? 'Edit Additional Head' : 'New Additional Head'}</h3>
            <button onClick={closeForm} className="btn-icon"><X size={16} /></button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="form-label">Head Name</label>
              <input className="form-input" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="e.g., Lab Fee" />
            </div>
            <div>
              <label className="form-label">Amount</label>
              <input type="number" className="form-input" value={form.amount} onChange={e => setForm(f => ({ ...f, amount: e.target.value }))} placeholder="0.00" />
            </div>
            <div>
              <label className="form-label">Class (optional)</label>
              <select className="form-select" value={form.class_id} onChange={e => setForm(f => ({ ...f, class_id: e.target.value }))}>
                <option value="">All Classes</option>
                {classes.map(c => <option key={c.id} value={c.id}>{c.class_name}</option>)}
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-3">
            <button onClick={closeForm} className="btn-secondary">Cancel</button>
            <button onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending || !form.name || !form.amount} className="btn-primary">
              {saveMutation.isPending ? 'Saving...' : 'Save Head'}
            </button>
          </div>
        </div>
      )}

      <div className="table-container">
        <table className="data-table">
          <thead>
            <tr><th>Head Name</th><th>Class</th><th>Session</th><th className="text-right">Amount</th><th>Status</th><th className="text-center">Actions</th></tr>
          </thead>
          <tbody>
            {isLoading && <tr><td colSpan={6} className="text-center py-8 text-gray-400">Loading...</td></tr>}
            {!isLoading && heads.length === 0 && <tr><td colSpan={6} className="text-center py-8 text-gray-400">No additional heads added yet</td></tr>}
            {heads.map(head => (
              <tr key={head.id}>
                <td className="font-medium text-gray-900 dark:text-white">{head.name}</td>
                <td>{head.class_id ? (classMap[String(head.class_id)] || head.class_id) : <span className="text-gray-400">All Classes</span>}</td>
                <td>{head.session_year}</td>
                <td className="text-right font-semibold text-green-600">{inr(head.amount)}</td>
                <td>
                  <button onClick={() => toggleMutation.mutate(head)} className={head.is_active ? 'badge-green' : 'badge-gray'}>
                    <span className={`badge-dot ${head.is_active ? 'bg-green-500' : 'bg-gray-400'}`} />
                    {head.is_active ? 'Active' : 'Inactive'}
                  </button>
                </td>
                <td className="text-center">
                  <div className="flex items-center justify-center gap-1">
                    <button onClick={() => openEdit(head)} className="btn-icon-edit"><Edit size={14} /></button>
                    <button onClick={async () => { if (await confirmDelete('This additional head will be permanently deleted.')) deleteMutation.mutate(head.id) }} className="btn-icon-delete"><Trash2 size={14} /></button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
