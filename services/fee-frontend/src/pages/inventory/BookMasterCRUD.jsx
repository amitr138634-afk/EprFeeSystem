import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { Plus, Pencil, Trash2, Save, X } from 'lucide-react'

const listOf = (r) => (Array.isArray(r.data) ? r.data : (r.data?.results ?? []))

/** Shared "name + one secondary field + status" CRUD list, used by the
 * Category / Author / Publisher masters under Book Inventory — identical
 * shape, different field/endpoint, so kept as one reusable component. */
export default function BookMasterCRUD({
  title, subtitle, icon: Icon, queryKey, api,
  secondaryField, secondaryLabel, secondaryPlaceholder,
  itemLabel, addLabel,
}) {
  const qc = useQueryClient()
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [name, setName] = useState('')
  const [secondary, setSecondary] = useState('')

  const { data: items = [], isLoading, error } = useQuery({
    queryKey: [queryKey],
    queryFn: () => api.list().then(listOf),
  })

  const resetForm = () => { setName(''); setSecondary(''); setShowForm(false); setEditingId(null) }

  const saveMutation = useMutation({
    mutationFn: (data) => (editingId ? api.update(editingId, data) : api.create(data)),
    onSuccess: () => {
      qc.invalidateQueries([queryKey])
      toast.success(editingId ? `${itemLabel} updated!` : `${itemLabel} created!`)
      resetForm()
    },
    onError: (e) => toast.error(e.response?.data?.name?.[0] || e.response?.data?.detail || `Failed to save ${itemLabel.toLowerCase()}`),
  })

  const deleteMutation = useMutation({
    mutationFn: (id) => api.remove(id),
    onSuccess: () => { qc.invalidateQueries([queryKey]); toast.success(`${itemLabel} deleted!`) },
    onError: () => toast.error(`Failed to delete ${itemLabel.toLowerCase()} — it may still be linked to books`),
  })

  const toggleStatus = (item) =>
    api.update(item.id, { status: !item.status })
      .then(() => { qc.invalidateQueries([queryKey]); toast.success('Status updated!') })
      .catch(() => toast.error('Failed to update status'))

  const handleEdit = (item) => {
    setName(item.name)
    setSecondary(item[secondaryField] || '')
    setEditingId(item.id)
    setShowForm(true)
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    saveMutation.mutate({ name, [secondaryField]: secondary })
  }

  return (
    <div className="space-y-6">
      <div className="page-header">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-500/15 flex items-center justify-center text-blue-600 dark:text-blue-400 shrink-0"><Icon size={20} /></div>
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
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="form-label">Name *</label>
                <input className="form-input" value={name} onChange={e => setName(e.target.value)} placeholder={`e.g. ${itemLabel} name`} required maxLength={150} autoFocus />
              </div>
              <div>
                <label className="form-label">{secondaryLabel}</label>
                <input className="form-input" value={secondary} onChange={e => setSecondary(e.target.value)} placeholder={secondaryPlaceholder} maxLength={255} />
              </div>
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
              <th>Name</th>
              <th>{secondaryLabel}</th>
              <th className="text-center">Status</th>
              <th className="text-center">Actions</th>
            </tr>
          </thead>
          <tbody>
            {isLoading && <tr><td colSpan={5} className="text-center py-8 text-gray-400">Loading...</td></tr>}
            {error && <tr><td colSpan={5} className="text-center py-8 text-red-500">Failed to load — {error.response?.data?.detail || error.message}</td></tr>}
            {!isLoading && !error && items.length === 0 && (
              <tr><td colSpan={5} className="text-center py-8 text-gray-400">No records found. Click "{addLabel}" to create one.</td></tr>
            )}
            {items.map((item, i) => (
              <tr key={item.id}>
                <td className="text-gray-400">{i + 1}</td>
                <td className="font-medium text-gray-900 dark:text-white">{item.name}</td>
                <td className="text-gray-500 dark:text-slate-400">{item[secondaryField] || '—'}</td>
                <td className="text-center">
                  <button onClick={() => toggleStatus(item)} className={item.status ? 'badge-green' : 'badge-gray'}>
                    <span className={`w-1.5 h-1.5 rounded-full mr-1.5 inline-block ${item.status ? 'bg-green-500' : 'bg-gray-400'}`} />
                    {item.status ? 'Active' : 'Inactive'}
                  </button>
                </td>
                <td className="text-center">
                  <div className="flex items-center justify-center gap-1">
                    <button onClick={() => handleEdit(item)} className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-slate-800 text-gray-500 dark:text-slate-400" title="Edit"><Pencil size={14} /></button>
                    <button onClick={() => { if (window.confirm(`Delete this ${itemLabel.toLowerCase()}?`)) deleteMutation.mutate(item.id) }} className="p-1.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-500/10 text-gray-500 dark:text-slate-400 hover:text-red-600" title="Delete"><Trash2 size={14} /></button>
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
