import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import api from '../../services/api'
import toast from 'react-hot-toast'
import { Plus, Edit, Trash2, Save, X, CalendarRange } from 'lucide-react'
import { confirmDelete } from '../../utils/confirmDelete'

export default function SessionMaster() {
  const queryClient = useQueryClient()
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [formData, setFormData] = useState({ session_year: '', status: true })

  const { data: sessions = [], isLoading } = useQuery({
    queryKey: ['session-master'],
    queryFn: () => api.get('/masters/sessions/').then(r => Array.isArray(r.data) ? r.data : (r.data.results || []))
  })

  const createMutation = useMutation({
    mutationFn: (data) => api.post('/masters/sessions/', data),
    onSuccess: () => {
      queryClient.invalidateQueries(['session-master'])
      toast.success('Session created successfully!')
      resetForm()
    },
    onError: (error) => toast.error(error.response?.data?.session_year?.[0] || error.response?.data?.message || 'Failed to create session'),
  })

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => api.patch(`/masters/sessions/${id}/`, data),
    onSuccess: () => {
      queryClient.invalidateQueries(['session-master'])
      toast.success('Session updated successfully!')
      resetForm()
    },
    onError: (error) => toast.error(error.response?.data?.session_year?.[0] || error.response?.data?.message || 'Failed to update session'),
  })

  const deleteMutation = useMutation({
    mutationFn: (id) => api.delete(`/masters/sessions/${id}/`),
    onSuccess: () => { queryClient.invalidateQueries(['session-master']); toast.success('Session deleted successfully!') },
    onError: (error) => toast.error(error.response?.data?.message || 'Failed to delete session'),
  })

  const resetForm = () => {
    setFormData({ session_year: '', status: true })
    setShowForm(false)
    setEditingId(null)
  }

  const handleEdit = (session) => {
    setFormData({ session_year: session.session_year, status: session.status })
    setEditingId(session.id)
    setShowForm(true)
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    const sessionYearPattern = /^\d{4}-\d{4}$/
    if (!sessionYearPattern.test(formData.session_year)) {
      toast.error('Session year format should be YYYY-YYYY (e.g., 2024-2025)')
      return
    }
    const [startYear, endYear] = formData.session_year.split('-').map(Number)
    if (endYear !== startYear + 1) {
      toast.error('End year should be start year + 1')
      return
    }
    if (editingId) updateMutation.mutate({ id: editingId, data: formData })
    else createMutation.mutate(formData)
  }

  const handleDelete = async (id) => {
    if (await confirmDelete('This session will be permanently deleted.')) deleteMutation.mutate(id)
  }

  return (
    <div className="space-y-6">
      <div className="page-header">
        <div className="flex items-center gap-3">
          <div className="page-icon"><CalendarRange size={20} /></div>
          <div>
            <h1 className="page-title">Session Master</h1>
            <p className="page-sub">Define and manage academic sessions</p>
          </div>
        </div>
        <button onClick={() => setShowForm(!showForm)} className="btn-primary">
          {showForm ? <X size={16} /> : <Plus size={16} />} {showForm ? 'Cancel' : 'Add Session'}
        </button>
      </div>

      {showForm && (
        <div className="card p-5 space-y-4 border-l-4 border-l-green-600">
          <h2 className="section-title mb-0">{editingId ? 'Edit Session' : 'Add New Session'}</h2>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="form-label">Session Year *</label>
                <input
                  type="text"
                  value={formData.session_year}
                  onChange={(e) => setFormData({ ...formData, session_year: e.target.value })}
                  className="form-input"
                  placeholder="e.g., 2024-2025"
                  required
                  autoFocus
                />
                <p className="text-xs text-gray-400 mt-1">Format: YYYY-YYYY</p>
              </div>
              <label className="flex items-center gap-2 cursor-pointer select-none mt-7">
                <input
                  type="checkbox"
                  checked={formData.status}
                  onChange={(e) => setFormData({ ...formData, status: e.target.checked })}
                  className="w-4 h-4 accent-green-600"
                />
                <span className="text-sm font-medium text-gray-700">Active</span>
              </label>
            </div>
            <div className="flex gap-3">
              <button type="submit" className="btn-primary"><Save size={16} /> {editingId ? 'Update' : 'Save'} Session</button>
              <button type="button" onClick={resetForm} className="btn-secondary">Cancel</button>
            </div>
          </form>
        </div>
      )}

      <div className="table-container">
        <table className="data-table">
          <thead>
            <tr><th className="w-14">S.No</th><th>Session Year</th><th className="text-center">Status</th><th className="text-center">Actions</th></tr>
          </thead>
          <tbody>
            {isLoading && <tr><td colSpan={4} className="text-center py-8 text-gray-400">Loading...</td></tr>}
            {!isLoading && sessions.length === 0 && <tr><td colSpan={4} className="text-center py-8 text-gray-400">No sessions found. Click "Add Session" to create one.</td></tr>}
            {sessions.map((session, index) => (
              <tr key={session.id}>
                <td className="text-gray-400">{index + 1}</td>
                <td className="font-medium text-gray-900">{session.session_year}</td>
                <td className="text-center">
                  <span className={session.status ? 'badge-green' : 'badge-gray'}>
                    <span className={`badge-dot ${session.status ? 'bg-green-500' : 'bg-gray-400'}`} />
                    {session.status ? 'Active' : 'Inactive'}
                  </span>
                </td>
                <td className="text-center">
                  <div className="flex items-center justify-center gap-1">
                    <button onClick={() => handleEdit(session)} className="btn-icon-edit" title="Edit"><Edit size={14} /></button>
                    <button onClick={() => handleDelete(session.id)} className="btn-icon-delete" title="Delete"><Trash2 size={14} /></button>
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
