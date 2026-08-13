import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { Plus, Edit, Trash2, Save, X, Home } from 'lucide-react'
import { masterApi } from '../../services/api'
import { confirmDelete } from '../../utils/confirmDelete'

const listOf = (r) => r.data.results || r.data
const emptyForm = { house_name: '', color: '' }

export default function HouseMaster() {
  const qc = useQueryClient()
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [form, setForm] = useState(emptyForm)

  const { data: houses = [], isLoading } = useQuery({
    queryKey: ['house-master'],
    queryFn: () => masterApi.getHouseMaster().then(listOf),
  })

  const resetForm = () => { setForm(emptyForm); setShowForm(false); setEditingId(null) }

  const saveMutation = useMutation({
    mutationFn: (data) => editingId ? masterApi.updateHouseMaster(editingId, data) : masterApi.createHouseMaster(data),
    onSuccess: () => {
      qc.invalidateQueries(['house-master'])
      toast.success(editingId ? 'House updated!' : 'House created!')
      resetForm()
    },
    onError: (e) => toast.error(e.response?.data?.house_name?.[0] || e.response?.data?.detail || 'Failed to save house'),
  })

  const deleteMutation = useMutation({
    mutationFn: (id) => masterApi.deleteHouseMaster(id),
    onSuccess: () => { qc.invalidateQueries(['house-master']); toast.success('House deleted!') },
    onError: () => toast.error('Failed to delete house'),
  })

  const toggleMutation = useMutation({
    mutationFn: (id) => masterApi.toggleHouseMasterStatus(id),
    onSuccess: () => { qc.invalidateQueries(['house-master']); toast.success('Status updated!') },
    onError: () => toast.error('Failed to toggle status'),
  })

  const handleEdit = (h) => {
    setForm({ house_name: h.house_name, color: h.color || '' })
    setEditingId(h.id)
    setShowForm(true)
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    saveMutation.mutate(form)
  }

  return (
    <div className="space-y-6">
      <div className="page-header">
        <div className="flex items-center gap-3">
          <div className="page-icon"><Home size={20} /></div>
          <div>
            <h1 className="page-title">House Master</h1>
            <p className="page-sub">School houses for sports day / inter-house events</p>
          </div>
        </div>
        <button onClick={() => (showForm ? resetForm() : setShowForm(true))} className="btn-primary">
          {showForm ? <X size={16} /> : <Plus size={16} />} {showForm ? 'Cancel' : 'Add House'}
        </button>
      </div>

      {showForm && (
        <div className="card p-5 space-y-4 border-l-4 border-l-green-600">
          <h2 className="section-title mb-0">{editingId ? 'Edit House' : 'Add New House'}</h2>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div><label className="form-label">House Name *</label><input className="form-input" value={form.house_name} onChange={e => setForm(p => ({ ...p, house_name: e.target.value }))} placeholder="e.g., Red House" required autoFocus /></div>
              <div><label className="form-label">Color</label><input className="form-input" value={form.color} onChange={e => setForm(p => ({ ...p, color: e.target.value }))} placeholder="e.g., Red, #FF0000" /></div>
            </div>
            <div className="flex gap-3">
              <button type="submit" disabled={saveMutation.isPending} className="btn-primary"><Save size={16} /> {saveMutation.isPending ? 'Saving...' : `${editingId ? 'Update' : 'Save'} House`}</button>
              <button type="button" onClick={resetForm} className="btn-secondary">Cancel</button>
            </div>
          </form>
        </div>
      )}

      <div className="table-container">
        <table className="data-table">
          <thead>
            <tr>
              <th className="w-14">S.No</th><th>House Name</th><th>Color</th>
              <th className="text-center">Status</th><th className="text-center">Actions</th>
            </tr>
          </thead>
          <tbody>
            {isLoading && <tr><td colSpan={5} className="text-center py-8 text-gray-400">Loading...</td></tr>}
            {!isLoading && houses.length === 0 && <tr><td colSpan={5} className="text-center py-8 text-gray-400">No houses found. Click "Add House" to create one.</td></tr>}
            {houses.map((h, i) => (
              <tr key={h.id}>
                <td className="text-gray-400">{i + 1}</td>
                <td className="font-medium text-gray-900">{h.house_name}</td>
                <td>
                  {h.color ? (
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-3 h-3 rounded-full border border-gray-300 shrink-0" style={{ backgroundColor: h.color }} /> {h.color}
                    </span>
                  ) : '—'}
                </td>
                <td className="text-center">
                  <button onClick={() => toggleMutation.mutate(h.id)} className={h.status ? 'badge-green' : 'badge-gray'}>
                    <span className={`badge-dot ${h.status ? 'bg-green-500' : 'bg-gray-400'}`} />
                    {h.status ? 'Active' : 'Inactive'}
                  </button>
                </td>
                <td className="text-center">
                  <div className="flex items-center justify-center gap-1">
                    <button onClick={() => handleEdit(h)} className="btn-icon-edit" title="Edit"><Edit size={14} /></button>
                    <button onClick={async () => { if (await confirmDelete('This house will be permanently deleted.')) deleteMutation.mutate(h.id) }} className="btn-icon-delete" title="Delete"><Trash2 size={14} /></button>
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
