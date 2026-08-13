import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { feeApi } from '../../services/api'
import useAuthStore from '../../store/authStore'
import toast from 'react-hot-toast'
import { Plus, Pencil, Edit, Trash2, Save, X, Tags } from 'lucide-react'
import { confirmDelete } from '../../utils/confirmDelete'

export default function FeeHeads() {
  const queryClient = useQueryClient()
  const activeSession = useAuthStore(s => s.currentSession?.session_year) || ''
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [formData, setFormData] = useState({
    head1: '', head2: '', head3: '', head4: '', head5: '',
    head6: '', head7: '', head8: '', head9: '', head10: '',
    head11: '', head12: '', head13: '', head14: '', head15: '',
    head16: '', head17: '', head18: '', head19: '', head20: ''
  })

  const { data: feeHeads = [], isLoading } = useQuery({
    queryKey: ['fee-heads'],
    queryFn: () => feeApi.heads().then(r => r.data.results || r.data)
  })

  // Additional Head master doubles as a name-suggestion source here, so the
  // same head (Lab Fee, Activity Fee, ...) never has to be typed twice.
  const { data: additionalHeads = [] } = useQuery({
    queryKey: ['additional-heads-for-suggestions'],
    queryFn: () => feeApi.additionalFees().then(r => r.data.results || r.data),
  })

  // Fee Heads is one-row-per-session — once a session has an entry, the only
  // way to change it is Edit, so "Add" should take the user straight there.
  const existingForActiveSession = feeHeads.find(h => h.session === activeSession)

  const createMutation = useMutation({
    mutationFn: (data) => feeApi.createHead(data),
    onSuccess: () => {
      queryClient.invalidateQueries(['fee-heads'])
      toast.success('Fee heads created successfully!')
      resetForm()
    },
    onError: (error) => toast.error(error.response?.data?.detail || error.response?.data?.message || 'Failed to create fee heads'),
  })

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => feeApi.updateHead(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries(['fee-heads'])
      toast.success('Fee heads updated successfully!')
      resetForm()
    },
    onError: (error) => toast.error(error.response?.data?.message || 'Failed to update fee heads'),
  })

  const deleteMutation = useMutation({
    mutationFn: (id) => feeApi.deleteHead(id),
    onSuccess: () => { queryClient.invalidateQueries(['fee-heads']); toast.success('Fee heads deleted successfully!') },
    onError: (error) => toast.error(error.response?.data?.message || 'Failed to delete fee heads'),
  })

  const resetForm = () => {
    setFormData({
      head1: '', head2: '', head3: '', head4: '', head5: '',
      head6: '', head7: '', head8: '', head9: '', head10: '',
      head11: '', head12: '', head13: '', head14: '', head15: '',
      head16: '', head17: '', head18: '', head19: '', head20: ''
    })
    setShowForm(false)
    setEditingId(null)
  }

  const handleEdit = (head) => {
    setFormData({
      head1: head.head1 || '', head2: head.head2 || '', head3: head.head3 || '',
      head4: head.head4 || '', head5: head.head5 || '', head6: head.head6 || '',
      head7: head.head7 || '', head8: head.head8 || '', head9: head.head9 || '',
      head10: head.head10 || '', head11: head.head11 || '', head12: head.head12 || '',
      head13: head.head13 || '', head14: head.head14 || '', head15: head.head15 || '',
      head16: head.head16 || '', head17: head.head17 || '', head18: head.head18 || '',
      head19: head.head19 || '', head20: head.head20 || ''
    })
    setEditingId(head.id)
    setShowForm(true)
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    if (editingId) updateMutation.mutate({ id: editingId, data: formData })
    else createMutation.mutate(formData)
  }

  const handleDelete = async (id) => {
    if (await confirmDelete('This fee heads record will be permanently deleted.')) deleteMutation.mutate(id)
  }

  return (
    <div className="space-y-6">
      <div className="page-header">
        <div className="flex items-center gap-3">
          <div className="page-icon"><Tags size={20} /></div>
          <div>
            <h1 className="page-title">Define Fee Heads</h1>
            <p className="page-sub">Configure fee head names for the session</p>
          </div>
        </div>
        <button
          onClick={() => {
            if (!showForm && existingForActiveSession) {
              handleEdit(existingForActiveSession)
            } else {
              setShowForm(!showForm)
              if (showForm) resetForm()
            }
          }}
          className="btn-primary"
        >
          {showForm ? <X size={16} /> : existingForActiveSession ? <Pencil size={16} /> : <Plus size={16} />}
          {showForm ? 'Cancel' : existingForActiveSession ? 'Edit Fee Heads' : 'Add Fee Heads'}
        </button>
      </div>

      {showForm && (
        <div className="card p-5 space-y-6 border-l-4 border-l-green-600">
          <h2 className="section-title mb-0">{editingId ? 'Edit Fee Heads' : 'Add New Fee Heads'}</h2>
          {!editingId && (
            <p className="text-xs text-amber-600 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
              Fee heads can only be entered once per session — this session's heads will be locked to editing after you save.
            </p>
          )}
          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Fee Head Names</h3>
              {additionalHeads.length > 0 && (
                <p className="text-xs text-gray-400 mb-3">
                  Typing shows suggestions from the <span className="font-medium text-gray-500">Additional Head</span> master — pick one instead of retyping it.
                </p>
              )}
              <datalist id="additional-head-suggestions">
                {additionalHeads.map(h => <option key={h.id} value={h.name} />)}
              </datalist>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                {[...Array(20)].map((_, i) => {
                  const fieldName = `head${i + 1}`
                  return (
                    <div key={fieldName}>
                      <label className="form-label">Head {i + 1}</label>
                      <input
                        type="text"
                        list="additional-head-suggestions"
                        value={formData[fieldName]}
                        onChange={(e) => setFormData({ ...formData, [fieldName]: e.target.value })}
                        className="form-input"
                        placeholder={`Fee Head ${i + 1}`}
                      />
                    </div>
                  )
                })}
              </div>
            </div>

            <div className="flex gap-3 pt-2">
              <button type="submit" disabled={createMutation.isPending || updateMutation.isPending} className="btn-primary">
                <Save size={16} /> {editingId ? 'Update' : 'Save'} Fee Heads
              </button>
              <button type="button" onClick={resetForm} className="btn-secondary">Cancel</button>
            </div>
          </form>
        </div>
      )}

      <div className="table-container">
        <table className="data-table">
          <thead>
            <tr><th className="w-14">S.No</th><th>Configured Heads</th><th className="text-center">Actions</th></tr>
          </thead>
          <tbody>
            {isLoading && <tr><td colSpan={3} className="text-center py-8 text-gray-400">Loading...</td></tr>}
            {!isLoading && feeHeads.length === 0 && <tr><td colSpan={3} className="text-center py-8 text-gray-400">No fee heads configured. Click "Add Fee Heads" to create one.</td></tr>}
            {feeHeads.map((head, index) => {
              const configuredHeads = []
              for (let i = 1; i <= 20; i++) {
                if (head[`head${i}`]) configuredHeads.push(`H${i}: ${head[`head${i}`]}`)
              }
              return (
                <tr key={head.id}>
                  <td className="text-gray-400">{index + 1}</td>
                  <td>
                    <div className="max-w-2xl">
                      {configuredHeads.length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {configuredHeads.slice(0, 5).map((h, i) => <span key={i} className="badge-gray">{h}</span>)}
                          {configuredHeads.length > 5 && <span className="text-xs text-gray-400 self-center">+{configuredHeads.length - 5} more</span>}
                        </div>
                      ) : <span className="text-gray-400">No heads configured</span>}
                    </div>
                  </td>
                  <td className="text-center">
                    <div className="flex items-center justify-center gap-1">
                      <button onClick={() => handleEdit(head)} className="btn-icon-edit" title="Edit"><Edit size={14} /></button>
                      <button onClick={() => handleDelete(head.id)} className="btn-icon-delete" title="Delete"><Trash2 size={14} /></button>
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
