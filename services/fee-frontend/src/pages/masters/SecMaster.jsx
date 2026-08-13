import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { masterApi } from '../../services/api'
import toast from 'react-hot-toast'
import { Plus, Edit, Trash2, X, Save, Rows } from 'lucide-react'
import { confirmDelete } from '../../utils/confirmDelete'

export default function SecMaster() {
  const [showModal, setShowModal] = useState(false)
  const [editingSection, setEditingSection] = useState(null)
  const queryClient = useQueryClient()

  const [formData, setFormData] = useState({ section: '', display_order: 0, status: true })

  const { data: sections = [], isLoading } = useQuery({
    queryKey: ['section-master'],
    queryFn: () => masterApi.getSectionMaster().then(r => r.data.results || r.data)
  })

  const createMutation = useMutation({
    mutationFn: (data) => masterApi.createSectionMaster(data),
    onSuccess: () => {
      queryClient.invalidateQueries(['section-master'])
      toast.success('Section created successfully')
      closeModal()
    },
    onError: (error) => toast.error(error.response?.data?.section?.[0] || error.response?.data?.detail || 'Failed to create section'),
  })

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => masterApi.updateSectionMaster(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries(['section-master'])
      toast.success('Section updated successfully')
      closeModal()
    },
    onError: (error) => toast.error(error.response?.data?.section?.[0] || error.response?.data?.detail || 'Failed to update section'),
  })

  const deleteMutation = useMutation({
    mutationFn: (id) => masterApi.deleteSectionMaster(id),
    onSuccess: () => { queryClient.invalidateQueries(['section-master']); toast.success('Section deleted successfully') },
    onError: (error) => toast.error(error.response?.data?.detail || 'Failed to delete section'),
  })

  const toggleStatusMutation = useMutation({
    mutationFn: (id) => masterApi.toggleSectionMasterStatus(id),
    onSuccess: () => { queryClient.invalidateQueries(['section-master']); toast.success('Section status updated') },
    onError: (error) => toast.error(error.response?.data?.detail || 'Failed to toggle status'),
  })

  const openModal = (section = null) => {
    if (section) {
      setEditingSection(section)
      setFormData({ section: section.section, display_order: section.display_order ?? 0, status: section.status })
    } else {
      setEditingSection(null)
      setFormData({ section: '', display_order: 0, status: true })
    }
    setShowModal(true)
  }

  const closeModal = () => {
    setShowModal(false)
    setEditingSection(null)
    setFormData({ section: '', display_order: 0, status: true })
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    if (editingSection) updateMutation.mutate({ id: editingSection.id, data: formData })
    else createMutation.mutate(formData)
  }

  const handleDelete = async (section) => {
    if (await confirmDelete(`Section "${section.section}" will be permanently deleted.`)) deleteMutation.mutate(section.id)
  }

  return (
    <div className="space-y-6">
      <div className="page-header">
        <div className="flex items-center gap-3">
          <div className="page-icon"><Rows size={20} /></div>
          <div>
            <h1 className="page-title">Section Master</h1>
            <p className="page-sub">Manage section names (A, B, C, etc.)</p>
          </div>
        </div>
        <button onClick={() => openModal()} className="btn-primary"><Plus size={16} /> Add Section</button>
      </div>

      <div className="table-container">
        <table className="data-table">
          <thead>
            <tr><th className="w-14">S.No</th><th>Section Name</th><th className="text-center">Order</th><th>Status</th><th className="text-center">Actions</th></tr>
          </thead>
          <tbody>
            {isLoading && <tr><td colSpan={5} className="text-center py-8 text-gray-400">Loading...</td></tr>}
            {!isLoading && sections.length === 0 && <tr><td colSpan={5} className="text-center py-8 text-gray-400">No sections found. Click "Add Section" to create one.</td></tr>}
            {sections.map((section, index) => (
              <tr key={section.id}>
                <td className="text-gray-400">{index + 1}</td>
                <td><span className="text-base font-bold text-gray-900">{section.section}</span></td>
                <td className="text-center text-gray-600">{section.display_order ?? 0}</td>
                <td>
                  <button onClick={() => toggleStatusMutation.mutate(section.id)} className={section.status ? 'badge-green' : 'badge-gray'}>
                    <span className={`badge-dot ${section.status ? 'bg-green-500' : 'bg-gray-400'}`} />
                    {section.status ? 'Active' : 'Inactive'}
                  </button>
                </td>
                <td className="text-center">
                  <div className="flex items-center justify-center gap-1">
                    <button onClick={() => openModal(section)} className="btn-icon-edit" title="Edit"><Edit size={14} /></button>
                    <button onClick={() => handleDelete(section)} className="btn-icon-delete" title="Delete"><Trash2 size={14} /></button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showModal && (
        <div className="modal-overlay" onClick={closeModal}>
          <div className="modal-box max-w-md" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h2 className="modal-title">{editingSection ? 'Edit Section' : 'Add New Section'}</h2>
              <button onClick={closeModal} className="btn-icon"><X size={18} /></button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="modal-body space-y-4">
                <div>
                  <label className="form-label">Section Name *</label>
                  <input
                    type="text"
                    value={formData.section}
                    onChange={(e) => setFormData({ ...formData, section: e.target.value })}
                    className="form-input text-lg font-semibold"
                    placeholder="e.g., A, B, C, D"
                    required
                    maxLength={50}
                    autoFocus
                  />
                  <p className="text-xs text-gray-400 mt-1">Enter section name (single letter or word). Must be unique.</p>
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
                <label className="flex items-center gap-3 p-3.5 bg-gray-50 rounded-xl cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={formData.status}
                    onChange={(e) => setFormData({ ...formData, status: e.target.checked })}
                    className="w-4 h-4 accent-green-600"
                  />
                  <span className="text-sm font-medium text-gray-700">Active Status</span>
                </label>
              </div>
              <div className="modal-footer">
                <button type="button" onClick={closeModal} className="btn-secondary">Cancel</button>
                <button type="submit" disabled={createMutation.isPending || updateMutation.isPending} className="btn-primary">
                  <Save size={16} /> {editingSection ? 'Update Section' : 'Create Section'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
