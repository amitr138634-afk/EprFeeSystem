import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { masterApi } from '../../services/api'
import useAuthStore from '../../store/authStore'
import toast from 'react-hot-toast'
import { Plus, Trash2, Power, X, Save, Layers } from 'lucide-react'
import MultiSelect from '../../components/common/MultiSelect'

export default function SectionMaster() {
  const activeSession = useAuthStore(s => s.currentSession?.session_year) || ''
  const [showModal, setShowModal] = useState(false)
  const [filters, setFilters] = useState({ class_id: '', session: activeSession })
  const queryClient = useQueryClient()

  const [formData, setFormData] = useState({
    class_master: '',
    sections: [], // Multi-select
    session: activeSession,
    status: true
  })

  const { data: classes = [] } = useQuery({
    queryKey: ['classes', filters.session],
    queryFn: () => masterApi.classes({ session: filters.session }).then(r => r.data.results || r.data)
  })

  const { data: availableSections = [] } = useQuery({
    queryKey: ['section-master'],
    queryFn: () => masterApi.getSectionMaster().then(r => r.data.results || r.data)
  })

  const { data: classSections = [], isLoading } = useQuery({
    queryKey: ['class-sections', filters],
    queryFn: () => masterApi.sections(filters).then(r => r.data.results || r.data)
  })

  const getAssignedSectionsForClass = (classId) => {
    if (!classId) return []
    return classSections
      .filter(cs => cs.class_master === parseInt(classId) && cs.session === formData.session)
      .map(cs => cs.section_name)
  }

  const getAvailableSectionsForClass = () => {
    if (!formData.class_master) return availableSections.filter(s => s.status)
    const assignedSections = getAssignedSectionsForClass(formData.class_master)
    return availableSections.filter(s => s.status && !assignedSections.includes(s.section))
  }

  const createMutation = useMutation({
    mutationFn: async (data) => {
      const promises = data.sections.map(sectionId => masterApi.createSection({
        class_master: data.class_master,
        section_master: sectionId,
        session: data.session,
        status: data.status
      }))
      return Promise.allSettled(promises)
    },
    onSuccess: (results) => {
      const successful = results.filter(r => r.status === 'fulfilled').length
      const failed = results.filter(r => r.status === 'rejected').length
      queryClient.invalidateQueries(['class-sections'])
      if (failed === 0) toast.success(`All ${successful} section(s) assigned successfully!`)
      else if (successful > 0) toast.success(`${successful} section(s) assigned. ${failed} skipped (may already exist).`, { duration: 4000 })
      else toast.error('All sections already assigned to this class.')
      closeModal()
    },
    onError: (error) => toast.error(error.response?.data?.detail || 'Failed to assign sections'),
  })

  const deleteMutation = useMutation({
    mutationFn: (id) => masterApi.deleteSection(id),
    onSuccess: () => { queryClient.invalidateQueries(['class-sections']); toast.success('Deleted successfully') }
  })

  const toggleStatusMutation = useMutation({
    mutationFn: (id) => masterApi.toggleSectionStatus(id),
    onSuccess: () => { queryClient.invalidateQueries(['class-sections']); toast.success('Status updated') }
  })

  const openModal = () => {
    setFormData({ class_master: '', sections: [], session: activeSession, status: true })
    setShowModal(true)
  }

  const closeModal = () => {
    setShowModal(false)
    setFormData({ class_master: '', sections: [], session: activeSession, status: true })
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    if (formData.sections.length === 0) { toast.error('Please select at least one section'); return }
    createMutation.mutate(formData)
  }

  return (
    <div className="space-y-6">
      <div className="page-header">
        <div className="flex items-center gap-3">
          <div className="page-icon"><Layers size={20} /></div>
          <div>
            <h1 className="page-title">Class Section Master</h1>
            <p className="page-sub">Assign sections to classes</p>
          </div>
        </div>
        <button onClick={openModal} className="btn-primary"><Plus size={16} /> Assign Sections</button>
      </div>

      <div className="card p-5">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="form-label">Session</label>
            <input type="text" value={filters.session} onChange={(e) => setFilters({ ...filters, session: e.target.value })} className="form-input" />
          </div>
          <div>
            <label className="form-label">Filter by Class</label>
            <select value={filters.class_id} onChange={(e) => setFilters({ ...filters, class_id: e.target.value })} className="form-select">
              <option value="">All Classes</option>
              {classes.map(cls => <option key={cls.id} value={cls.id}>{cls.class_name}</option>)}
            </select>
          </div>
          <div className="flex items-end">
            <button onClick={() => setFilters({ class_id: '', session: activeSession })} className="btn-secondary w-full">Clear</button>
          </div>
        </div>
      </div>

      <div className="table-container">
        <table className="data-table">
          <thead>
            <tr><th className="w-14">S.No</th><th>Class</th><th>Section</th><th>Session</th><th>Status</th><th className="text-center">Actions</th></tr>
          </thead>
          <tbody>
            {isLoading && <tr><td colSpan={6} className="text-center py-8 text-gray-400">Loading...</td></tr>}
            {!isLoading && classSections.length === 0 && <tr><td colSpan={6} className="text-center py-8 text-gray-400">No assignments found</td></tr>}
            {classSections.map((section, idx) => (
              <tr key={section.id}>
                <td className="text-gray-400">{idx + 1}</td>
                <td className="font-medium text-gray-900">{section.class_name}</td>
                <td><span className="text-base font-bold text-green-700">{section.section_name}</span></td>
                <td>{section.session}</td>
                <td>
                  <span className={section.status ? 'badge-green' : 'badge-gray'}>
                    <span className={`badge-dot ${section.status ? 'bg-green-500' : 'bg-gray-400'}`} />
                    {section.status ? 'Active' : 'Inactive'}
                  </span>
                </td>
                <td className="text-center">
                  <div className="flex items-center justify-center gap-1">
                    <button onClick={() => toggleStatusMutation.mutate(section.id)} className="btn-icon" title="Toggle status"><Power size={14} /></button>
                    <button onClick={() => confirm(`Delete ${section.section_name}?`) && deleteMutation.mutate(section.id)} className="btn-icon hover:text-red-600 hover:bg-red-50" title="Delete"><Trash2 size={14} /></button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showModal && (
        <div className="modal-overlay" onClick={closeModal}>
          <div className="modal-box max-w-2xl" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h2 className="modal-title">Assign Sections to Class</h2>
                <p className="text-xs text-gray-400 mt-0.5">Select class and multiple sections</p>
              </div>
              <button onClick={closeModal} className="btn-icon"><X size={18} /></button>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="modal-body space-y-5">
                <div>
                  <label className="form-label">Select Class *</label>
                  <select value={formData.class_master} onChange={(e) => setFormData({ ...formData, class_master: e.target.value })} className="form-select" required>
                    <option value="">-- Select Class --</option>
                    {classes.map(cls => <option key={cls.id} value={cls.id}>{cls.class_name}</option>)}
                  </select>
                </div>

                <div>
                  <label className="form-label">Select Sections * (Multiple)</label>
                  <MultiSelect
                    options={getAvailableSectionsForClass().map(s => ({ value: s.id.toString(), label: s.section }))}
                    value={formData.sections}
                    onChange={(next) => setFormData(prev => ({ ...prev, sections: next }))}
                    disabled={!formData.class_master}
                    placeholder={!formData.class_master ? 'Select a class first' : 'Select sections'}
                    emptyText="No sections available (all assigned, or none in Sec Master)"
                  />
                  <p className="text-xs text-gray-400 mt-2">
                    Selected: {formData.sections.length} section(s)
                    {formData.class_master && getAssignedSectionsForClass(formData.class_master).length > 0 && (
                      <span className="ml-2 text-amber-600">
                        • Already assigned: {getAssignedSectionsForClass(formData.class_master).join(', ')}
                      </span>
                    )}
                  </p>
                </div>

                <div>
                  <label className="form-label">Session *</label>
                  <input type="text" value={formData.session} onChange={(e) => setFormData({ ...formData, session: e.target.value })} className="form-input" required />
                </div>

                <label className="flex items-center gap-3 p-3.5 bg-gray-50 rounded-xl cursor-pointer select-none">
                  <input type="checkbox" checked={formData.status} onChange={(e) => setFormData({ ...formData, status: e.target.checked })} className="w-4 h-4 accent-green-600" />
                  <span className="text-sm font-medium text-gray-700">Active Status</span>
                </label>
              </div>

              <div className="modal-footer">
                <button type="button" onClick={closeModal} className="btn-secondary">Cancel</button>
                <button type="submit" disabled={createMutation.isPending} className="btn-primary">
                  <Save size={16} /> {createMutation.isPending ? 'Assigning...' : 'Assign Sections'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
