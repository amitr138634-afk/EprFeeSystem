import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { masterApi } from '../../services/api'
import toast from 'react-hot-toast'
import { Plus, Edit, Trash2, Save, X, GraduationCap } from 'lucide-react'
import { confirmDelete } from '../../utils/confirmDelete'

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

  const handleDelete = async (id) => {
    if (await confirmDelete('This class will be permanently deleted.')) deleteMutation.mutate(id)
  }

  return (
    <div className="w-full">
      <div className="card bg-white overflow-hidden">
        {/* Header row + Add Class button live inside the same card as the
            table below — one unified container, not a separate floating
            heading card. */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between px-4 py-3.5 sm:px-5 border-b border-gray-200">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-500 to-blue-600 text-white flex items-center justify-center shadow-sm shrink-0">
              <GraduationCap size={16} />
            </div>
            <div className="min-w-0">
              <h1 className="text-base font-semibold text-gray-900 truncate">Class Master</h1>
              <p className="text-xs text-gray-500">Define and manage classes</p>
            </div>
          </div>
          <button onClick={() => setShowForm(!showForm)} className="btn-primary btn-sm w-full sm:w-auto shrink-0">
            {showForm ? <X size={15} /> : <Plus size={15} />} {showForm ? 'Cancel' : 'Add Class'}
          </button>
        </div>

        {showForm && (
          <div className="px-4 py-4 sm:px-5 space-y-4 border-b border-gray-200 bg-gray-50">
            <h2 className="text-sm font-semibold text-gray-800">{editingId ? 'Edit Class' : 'Add New Class'}</h2>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="form-label">Class Name *</label>
                  <input
                    type="text"
                    value={formData.class_name}
                    onChange={(e) => setFormData({ ...formData, class_name: e.target.value })}
                    className="form-input bg-white"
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
                    className="form-input bg-white"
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
              <div className="flex flex-col sm:flex-row gap-3">
                <button type="submit" className="btn-primary w-full sm:w-auto"><Save size={16} /> {editingId ? 'Update' : 'Save'} Class</button>
                <button type="button" onClick={resetForm} className="btn-secondary w-full sm:w-auto">Cancel</button>
              </div>
            </form>
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200 bg-gray-50/60">
                <th className="w-14 px-4 py-3 text-left text-[11px] font-semibold text-gray-500 uppercase tracking-wider whitespace-nowrap">S.No</th>
                <th className="px-4 py-3 text-left text-[11px] font-semibold text-gray-500 uppercase tracking-wider whitespace-nowrap">Class Name</th>
                <th className="px-4 py-3 text-center text-[11px] font-semibold text-gray-500 uppercase tracking-wider whitespace-nowrap">Order</th>
                <th className="px-4 py-3 text-center text-[11px] font-semibold text-gray-500 uppercase tracking-wider whitespace-nowrap">Status</th>
                <th className="px-4 py-3 text-center text-[11px] font-semibold text-gray-500 uppercase tracking-wider whitespace-nowrap">Actions</th>
              </tr>
            </thead>
            <tbody>
              {isLoading && <tr><td colSpan={5} className="text-center py-12 text-gray-400">Loading...</td></tr>}
              {!isLoading && classes.length === 0 && <tr><td colSpan={5} className="text-center py-12 text-gray-400">No classes found. Click "Add Class" to create one.</td></tr>}
              {classes.map((cls, index) => (
                <tr key={cls.id} className="border-b border-gray-100 last:border-0 hover:bg-gray-50/50 transition-colors">
                  <td className="px-4 py-3.5 text-gray-400">{index + 1}</td>
                  <td className="px-4 py-3.5 font-medium text-gray-900">{cls.class_name}</td>
                  <td className="px-4 py-3.5 text-center text-gray-600">{cls.display_order ?? 0}</td>
                  <td className="px-4 py-3.5 text-center">
                    <button onClick={() => toggleStatusMutation.mutate(cls.id)} className={cls.status ? 'badge-green' : 'badge-gray'}>
                      <span className={`badge-dot ${cls.status ? 'bg-green-500' : 'bg-gray-400'}`} />
                      {cls.status ? 'Active' : 'Inactive'}
                    </button>
                  </td>
                  <td className="px-4 py-3.5 text-center">
                    <div className="flex items-center justify-center gap-1">
                      <button onClick={() => handleEdit(cls)} className="btn-icon-edit" title="Edit"><Edit size={14} /></button>
                      <button onClick={() => handleDelete(cls.id)} className="btn-icon-delete" title="Delete"><Trash2 size={14} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
