import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { Plus, Edit, Trash2, Save, X, Tag } from 'lucide-react'
import { confirmDelete } from '../../utils/confirmDelete'

const listOf = (r) => r.data.results || r.data

/** Shared "single name + status" master CRUD list — used by Caste, Category,
 * Religion, Attendance, and Certificate masters (same shape, different
 * field/endpoint), to avoid near-identical copies of this page. */
export default function SimpleLabelMaster({ title, subtitle, fieldName, fieldLabel, placeholder, queryKey, api, addLabel, itemLabel, icon: Icon = Tag }) {
  const qc = useQueryClient()
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [value, setValue] = useState('')

  const { data: items = [], isLoading } = useQuery({
    queryKey: [queryKey],
    queryFn: () => api.get().then(listOf),
  })

  const resetForm = () => { setValue(''); setShowForm(false); setEditingId(null) }

  const saveMutation = useMutation({
    mutationFn: (data) => editingId ? api.update(editingId, data) : api.create(data),
    onSuccess: () => {
      qc.invalidateQueries([queryKey])
      toast.success(editingId ? `${itemLabel} updated!` : `${itemLabel} created!`)
      resetForm()
    },
    onError: (e) => toast.error(e.response?.data?.[fieldName]?.[0] || e.response?.data?.detail || `Failed to save ${itemLabel.toLowerCase()}`),
  })

  const deleteMutation = useMutation({
    mutationFn: (id) => api.remove(id),
    onSuccess: () => { qc.invalidateQueries([queryKey]); toast.success(`${itemLabel} deleted!`) },
    onError: () => toast.error(`Failed to delete ${itemLabel.toLowerCase()}`),
  })

  const toggleMutation = useMutation({
    mutationFn: (id) => api.toggle(id),
    onSuccess: () => { qc.invalidateQueries([queryKey]); toast.success('Status updated!') },
    onError: () => toast.error('Failed to toggle status'),
  })

  const handleEdit = (item) => {
    setValue(item[fieldName])
    setEditingId(item.id)
    setShowForm(true)
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    saveMutation.mutate({ [fieldName]: value })
  }

  return (
    <div className="space-y-6">
      <div className="page-header">
        <div className="flex items-center gap-3">
          <div className="page-icon"><Icon size={20} /></div>
          <div>
            <h1 className="page-title">{title}</h1>
            <p className="page-sub">{subtitle}</p>
          </div>
        </div>
        <button onClick={() => (showForm ? resetForm() : setShowForm(true))} className="btn-primary">
          {showForm ? <X size={16} /> : <Plus size={16} />} {showForm ? 'Cancel' : addLabel}
        </button>
      </div>

      {showForm && (
        <div className="card p-5 space-y-4 border-l-4 border-l-green-600">
          <h2 className="section-title mb-0">{editingId ? `Edit ${itemLabel}` : `Add New ${itemLabel}`}</h2>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="max-w-sm">
              <label className="form-label">{fieldLabel} *</label>
              <input className="form-input" value={value} onChange={e => setValue(e.target.value)} placeholder={placeholder} required maxLength={50} autoFocus />
            </div>
            <div className="flex gap-3">
              <button type="submit" disabled={saveMutation.isPending} className="btn-primary">
                <Save size={16} /> {saveMutation.isPending ? 'Saving...' : `${editingId ? 'Update' : 'Save'} ${itemLabel}`}
              </button>
              <button type="button" onClick={resetForm} className="btn-secondary">Cancel</button>
            </div>
          </form>
        </div>
      )}

      <div className="table-container">
        <table className="data-table">
          <thead>
            <tr>
              <th className="w-14">S.No</th>
              <th>{fieldLabel}</th>
              <th className="text-center">Status</th>
              <th className="text-center">Actions</th>
            </tr>
          </thead>
          <tbody>
            {isLoading && <tr><td colSpan={4} className="text-center py-8 text-gray-400">Loading...</td></tr>}
            {!isLoading && items.length === 0 && (
              <tr><td colSpan={4} className="text-center py-8 text-gray-400">No records found. Click "{addLabel}" to create one.</td></tr>
            )}
            {items.map((item, i) => (
              <tr key={item.id}>
                <td className="text-gray-400">{i + 1}</td>
                <td className="font-medium text-gray-900">{item[fieldName]}</td>
                <td className="text-center">
                  <button onClick={() => toggleMutation.mutate(item.id)} className={item.status ? 'badge-green' : 'badge-gray'}>
                    <span className={`badge-dot ${item.status ? 'bg-green-500' : 'bg-gray-400'}`} />
                    {item.status ? 'Active' : 'Inactive'}
                  </button>
                </td>
                <td className="text-center">
                  <div className="flex items-center justify-center gap-1">
                    <button onClick={() => handleEdit(item)} className="btn-icon-edit" title="Edit"><Edit size={14} /></button>
                    <button onClick={async () => { if (await confirmDelete(`This ${itemLabel.toLowerCase()} will be permanently deleted.`)) deleteMutation.mutate(item.id) }} className="btn-icon-delete" title="Delete"><Trash2 size={14} /></button>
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
