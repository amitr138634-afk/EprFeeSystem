import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { Plus, Edit, Trash2, Save, X, Droplet } from 'lucide-react'
import { masterApi } from '../../services/api'
import { confirmDelete } from '../../utils/confirmDelete'

const listOf = (r) => r.data.results || r.data
const emptyForm = { name: '' }

export default function BloodGroupMaster() {
  const qc = useQueryClient()
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [form, setForm] = useState(emptyForm)

  const { data: groups = [], isLoading } = useQuery({
    queryKey: ['blood-group-master'],
    queryFn: () => masterApi.getBloodGroupMaster().then(listOf),
  })

  const resetForm = () => { setForm(emptyForm); setShowForm(false); setEditingId(null) }

  const saveMutation = useMutation({
    mutationFn: (data) => editingId ? masterApi.updateBloodGroupMaster(editingId, data) : masterApi.createBloodGroupMaster(data),
    onSuccess: () => {
      qc.invalidateQueries(['blood-group-master'])
      toast.success(editingId ? 'Blood group updated!' : 'Blood group created!')
      resetForm()
    },
    onError: (e) => toast.error(e.response?.data?.name?.[0] || e.response?.data?.detail || 'Failed to save blood group'),
  })

  const deleteMutation = useMutation({
    mutationFn: (id) => masterApi.deleteBloodGroupMaster(id),
    onSuccess: () => { qc.invalidateQueries(['blood-group-master']); toast.success('Blood group deleted!') },
    onError: () => toast.error('Failed to delete blood group'),
  })

  const toggleMutation = useMutation({
    mutationFn: (id) => masterApi.toggleBloodGroupMasterStatus(id),
    onSuccess: () => { qc.invalidateQueries(['blood-group-master']); toast.success('Status updated!') },
    onError: () => toast.error('Failed to toggle status'),
  })

  const handleEdit = (g) => {
    setForm({ name: g.name })
    setEditingId(g.id)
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
          <div className="page-icon"><Droplet size={20} /></div>
          <div>
            <h1 className="page-title">Blood Group Master</h1>
            <p className="page-sub">Blood group options for student records</p>
          </div>
        </div>
        <button onClick={() => (showForm ? resetForm() : setShowForm(true))} className="btn-primary">
          {showForm ? <X size={16} /> : <Plus size={16} />} {showForm ? 'Cancel' : 'Add Blood Group'}
        </button>
      </div>

      {showForm && (
        <div className="card p-5 space-y-4 border-l-4 border-l-green-600">
          <h2 className="section-title mb-0">{editingId ? 'Edit Blood Group' : 'Add New Blood Group'}</h2>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="max-w-xs">
              <label className="form-label">Blood Group *</label>
              <input className="form-input" value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} placeholder="e.g., A+, O-, AB+" required maxLength={10} autoFocus />
            </div>
            <div className="flex gap-3">
              <button type="submit" disabled={saveMutation.isPending} className="btn-primary"><Save size={16} /> {saveMutation.isPending ? 'Saving...' : `${editingId ? 'Update' : 'Save'} Blood Group`}</button>
              <button type="button" onClick={resetForm} className="btn-secondary">Cancel</button>
            </div>
          </form>
        </div>
      )}

      <div className="table-container">
        <table className="data-table">
          <thead>
            <tr><th className="w-14">S.No</th><th>Blood Group</th><th className="text-center">Status</th><th className="text-center">Actions</th></tr>
          </thead>
          <tbody>
            {isLoading && <tr><td colSpan={4} className="text-center py-8 text-gray-400">Loading...</td></tr>}
            {!isLoading && groups.length === 0 && <tr><td colSpan={4} className="text-center py-8 text-gray-400">No blood groups found. Click "Add Blood Group" to create one.</td></tr>}
            {groups.map((g, i) => (
              <tr key={g.id}>
                <td className="text-gray-400">{i + 1}</td>
                <td className="font-semibold text-gray-900">{g.name}</td>
                <td className="text-center">
                  <button onClick={() => toggleMutation.mutate(g.id)} className={g.status ? 'badge-green' : 'badge-gray'}>
                    <span className={`badge-dot ${g.status ? 'bg-green-500' : 'bg-gray-400'}`} />
                    {g.status ? 'Active' : 'Inactive'}
                  </button>
                </td>
                <td className="text-center">
                  <div className="flex items-center justify-center gap-1">
                    <button onClick={() => handleEdit(g)} className="btn-icon-edit" title="Edit"><Edit size={14} /></button>
                    <button onClick={async () => { if (await confirmDelete('This blood group will be permanently deleted.')) deleteMutation.mutate(g.id) }} className="btn-icon-delete" title="Delete"><Trash2 size={14} /></button>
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
