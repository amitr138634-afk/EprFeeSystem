import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { masterApi } from '../../services/api'
import toast from 'react-hot-toast'
import { Plus, Pencil, Trash2, Save, X, GraduationCap } from 'lucide-react'

// Pull the friendliest message out of a DRF error response.
const errMsg = (error, fallback) => {
  const d = error.response?.data
  if (d?.class_name) return Array.isArray(d.class_name) ? d.class_name[0] : d.class_name
  return d?.message || d?.detail || fallback
}

export default function ClassMaster() {
  const queryClient = useQueryClient()
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [formData, setFormData] = useState({ class_name: '', display_order: 0, status: true })

  const { data: classes = [], isLoading } = useQuery({
    queryKey: ['class-master'],
    queryFn: () => masterApi.classes().then(r => r.data.results || r.data)
  })

  const createMutation = useMutation({
    mutationFn: (data) => masterApi.createClass(data),
    onSuccess: () => {
      queryClient.invalidateQueries(['class-master'])
      toast.success('Class created successfully!')
      resetForm()
    },
    onError: (error) => toast.error(errMsg(error, 'Failed to create class')),
  })

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => masterApi.updateClass(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries(['class-master'])
      toast.success('Class updated successfully!')
      resetForm()
    },
    onError: (error) => toast.error(errMsg(error, 'Failed to update class')),
  })

  const deleteMutation = useMutation({
    mutationFn: (id) => masterApi.deleteClass(id),
    onSuccess: () => {
      queryClient.invalidateQueries(['class-master'])
      toast.success('Class deleted successfully!')
    },
    onError: () => toast.error('Failed to delete class'),
  })

  const toggleStatusMutation = useMutation({
    mutationFn: (id) => masterApi.toggleClassStatus(id),
    onSuccess: () => {
      queryClient.invalidateQueries(['class-master'])
      toast.success('Class status updated!')
    },
    onError: () => toast.error('Failed to update status'),
  })

  const resetForm = () => {
    setFormData({ class_name: '', display_order: 0, status: true })
    setShowForm(false)
    setEditingId(null)
  }

  const handleEdit = (cls) => {
    setFormData({ class_name: cls.class_name, display_order: cls.display_order ?? 0, status: cls.status })
    setEditingId(cls.id)
    setShowForm(true)
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    if (editingId) updateMutation.mutate({ id: editingId, data: formData })
    else createMutation.mutate(formData)
  }

  const handleDelete = (id) => {
    if (window.confirm('Are you sure you want to delete this class?')) deleteMutation.mutate(id)
  }

  return (
    <div className="space-y-6">
      <div className="page-header">
        <div className="flex items-center gap-3">
          <div className="page-icon"><GraduationCap size={20} /></div>
          <div>
            <h1 className="page-title">Class Master</h1>
            <p className="page-sub">Define and manage classes</p>
          </div>
        </div>
        <button onClick={() => setShowForm(!showForm)} className="btn-primary">
          {showForm ? <X size={16} /> : <Plus size={16} />} {showForm ? 'Cancel' : 'Add Class'}
        </button>
      </div>

      {showForm && (
        <div className="card p-5 space-y-4 border-l-4 border-l-green-600">
          <h2 className="section-title mb-0">{editingId ? 'Edit Class' : 'Add New Class'}</h2>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="form-label">Class Name *</label>
                <input
                  type="text"
                  value={formData.class_name}
                  onChange={(e) => setFormData({ ...formData, class_name: e.target.value })}
                  className="form-input"
                  placeholder="e.g., Class 1, Class 2, ..."
                  required
                  autoFocus
                />
              </div>
              <div>
                <label className="form-label">Order</label>
                <input
                  type="number"
                  value={formData.display_order}
                  onChange={(e) => setFormData({ ...formData, display_order: e.target.value === '' ? 0 : parseInt(e.target.value, 10) })}
                  className="form-input"
                  placeholder="Sort order (e.g. 1, 2, 3...)"
                  min="0"
                />
              </div>
            </div>
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={formData.status}
                onChange={(e) => setFormData({ ...formData, status: e.target.checked })}
                className="w-4 h-4 text-green-600 rounded accent-green-600"
              />
              <span className="text-sm font-medium text-gray-700">Active</span>
            </label>
            <div className="flex gap-3">
              <button type="submit" className="btn-primary"><Save size={16} /> {editingId ? 'Update' : 'Save'} Class</button>
              <button type="button" onClick={resetForm} className="btn-secondary">Cancel</button>
            </div>
          </form>
        </div>
      )}

      <div className="table-container">
        <table className="data-table">
          <thead>
            <tr><th className="w-14">S.No</th><th>Class Name</th><th className="text-center">Order</th><th className="text-center">Status</th><th className="text-center">Actions</th></tr>
          </thead>
          <tbody>
            {isLoading && <tr><td colSpan={5} className="text-center py-8 text-gray-400">Loading...</td></tr>}
            {!isLoading && classes.length === 0 && <tr><td colSpan={5} className="text-center py-8 text-gray-400">No classes found. Click "Add Class" to create one.</td></tr>}
            {classes.map((cls, index) => (
              <tr key={cls.id}>
                <td className="text-gray-400">{index + 1}</td>
                <td className="font-medium text-gray-900">{cls.class_name}</td>
                <td className="text-center text-gray-600">{cls.display_order ?? 0}</td>
                <td className="text-center">
                  <button onClick={() => toggleStatusMutation.mutate(cls.id)} className={cls.status ? 'badge-green' : 'badge-gray'}>
                    <span className={`badge-dot ${cls.status ? 'bg-green-500' : 'bg-gray-400'}`} />
                    {cls.status ? 'Active' : 'Inactive'}
                  </button>
                </td>
                <td className="text-center">
                  <div className="flex items-center justify-center gap-1">
                    <button onClick={() => handleEdit(cls)} className="btn-icon" title="Edit"><Pencil size={14} /></button>
                    <button onClick={() => handleDelete(cls.id)} className="btn-icon hover:text-red-600 hover:bg-red-50" title="Delete"><Trash2 size={14} /></button>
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
