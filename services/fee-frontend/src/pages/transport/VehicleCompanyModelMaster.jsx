import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { Truck, Plus, Edit, Trash2, X, Save } from 'lucide-react'
import { transportApi } from '../../services/api'
import { confirmDelete } from '../../utils/confirmDelete'

const listOf = (r) => r.data.results || r.data

function CompanyTab() {
  const qc = useQueryClient()
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [name, setName] = useState('')

  const { data: makes = [], isLoading } = useQuery({
    queryKey: ['vehicle-makes'],
    queryFn: () => transportApi.vehicleMakes().then(listOf),
  })

  const resetForm = () => { setName(''); setShowForm(false); setEditingId(null) }

  const saveMutation = useMutation({
    mutationFn: () => editingId ? transportApi.updateVehicleMake(editingId, { name }) : transportApi.createVehicleMake({ name }),
    onSuccess: () => {
      toast.success(editingId ? 'Company updated!' : 'Company created!')
      qc.invalidateQueries(['vehicle-makes'])
      resetForm()
    },
    onError: (e) => toast.error(e.response?.data?.detail || 'Failed to save company'),
  })

  const toggleMutation = useMutation({
    mutationFn: (m) => transportApi.updateVehicleMake(m.id, { status: !m.status }),
    onSuccess: () => qc.invalidateQueries(['vehicle-makes']),
    onError: () => toast.error('Failed to update status'),
  })

  const deleteMutation = useMutation({
    mutationFn: (id) => transportApi.deleteVehicleMake(id),
    onSuccess: () => { toast.success('Company deleted'); qc.invalidateQueries(['vehicle-makes']) },
    onError: () => toast.error('Failed to delete company'),
  })

  return (
    <div className="space-y-5">
      <div className="flex justify-end">
        <button onClick={() => (showForm ? resetForm() : setShowForm(true))} className="btn-primary">
          {showForm ? <X size={16} /> : <Plus size={16} />} {showForm ? 'Cancel' : 'Add Company'}
        </button>
      </div>

      {showForm && (
        <div className="card p-5 space-y-4 border-l-4 border-l-green-600">
          <h3 className="section-title mb-0">{editingId ? 'Edit Company' : 'New Vehicle Company'}</h3>
          <div className="max-w-sm">
            <label className="form-label">Company Name *</label>
            <input className="form-input" value={name} onChange={e => setName(e.target.value)} placeholder="e.g., Tata, Ashok Leyland" autoFocus />
          </div>
          <div className="flex gap-3">
            <button onClick={resetForm} className="btn-secondary">Cancel</button>
            <button onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending || !name} className="btn-primary">
              <Save size={16} /> {saveMutation.isPending ? 'Saving...' : 'Save Company'}
            </button>
          </div>
        </div>
      )}

      <div className="table-container">
        <table className="data-table">
          <thead><tr><th>Company Name</th><th>Status</th><th className="text-center">Actions</th></tr></thead>
          <tbody>
            {isLoading && <tr><td colSpan={3} className="text-center py-8 text-gray-400">Loading...</td></tr>}
            {!isLoading && makes.length === 0 && <tr><td colSpan={3} className="text-center py-8 text-gray-400">No companies defined yet</td></tr>}
            {makes.map(m => (
              <tr key={m.id}>
                <td className="font-medium text-gray-900">{m.name}</td>
                <td>
                  <button onClick={() => toggleMutation.mutate(m)} className={m.status ? 'badge-green' : 'badge-gray'}>
                    <span className={`badge-dot ${m.status ? 'bg-green-500' : 'bg-gray-400'}`} />
                    {m.status ? 'Active' : 'Inactive'}
                  </button>
                </td>
                <td className="text-center">
                  <div className="flex items-center justify-center gap-1">
                    <button onClick={() => { setEditingId(m.id); setName(m.name); setShowForm(true) }} className="btn-icon-edit"><Edit size={14} /></button>
                    <button onClick={async () => { if (await confirmDelete('This company will be permanently deleted.')) deleteMutation.mutate(m.id) }} className="btn-icon-delete"><Trash2 size={14} /></button>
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

function ModelTab() {
  const qc = useQueryClient()
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [makeId, setMakeId] = useState('')
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')

  const { data: makes = [] } = useQuery({
    queryKey: ['vehicle-makes-for-model'],
    queryFn: () => transportApi.vehicleMakes().then(listOf),
  })
  const { data: models = [], isLoading } = useQuery({
    queryKey: ['vehicle-models'],
    queryFn: () => transportApi.vehicleModels().then(listOf),
  })

  const resetForm = () => { setMakeId(''); setName(''); setDescription(''); setShowForm(false); setEditingId(null) }

  const saveMutation = useMutation({
    mutationFn: () => {
      const payload = { make: makeId, name, description }
      return editingId ? transportApi.updateVehicleModel(editingId, payload) : transportApi.createVehicleModel(payload)
    },
    onSuccess: () => {
      toast.success(editingId ? 'Model updated!' : 'Model created!')
      qc.invalidateQueries(['vehicle-models'])
      resetForm()
    },
    onError: (e) => toast.error(e.response?.data?.detail || 'Failed to save model'),
  })

  const toggleMutation = useMutation({
    mutationFn: (m) => transportApi.updateVehicleModel(m.id, { status: !m.status }),
    onSuccess: () => qc.invalidateQueries(['vehicle-models']),
    onError: () => toast.error('Failed to update status'),
  })

  const deleteMutation = useMutation({
    mutationFn: (id) => transportApi.deleteVehicleModel(id),
    onSuccess: () => { toast.success('Model deleted'); qc.invalidateQueries(['vehicle-models']) },
    onError: () => toast.error('Failed to delete model'),
  })

  return (
    <div className="space-y-5">
      <div className="flex justify-end">
        <button onClick={() => (showForm ? resetForm() : setShowForm(true))} className="btn-primary">
          {showForm ? <X size={16} /> : <Plus size={16} />} {showForm ? 'Cancel' : 'Add Model'}
        </button>
      </div>

      {showForm && (
        <div className="card p-5 space-y-4 border-l-4 border-l-green-600">
          <h3 className="section-title mb-0">{editingId ? 'Edit Model' : 'New Vehicle Model'}</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="form-label">Company *</label>
              <select className="form-select" value={makeId} onChange={e => setMakeId(e.target.value)}>
                <option value="">Select Company</option>
                {makes.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
              </select>
            </div>
            <div><label className="form-label">Model Name *</label><input className="form-input" value={name} onChange={e => setName(e.target.value)} placeholder="e.g., Starbus" /></div>
            <div><label className="form-label">Description</label><input className="form-input" value={description} onChange={e => setDescription(e.target.value)} placeholder="Optional notes" /></div>
          </div>
          <div className="flex gap-3">
            <button onClick={resetForm} className="btn-secondary">Cancel</button>
            <button onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending || !makeId || !name} className="btn-primary">
              <Save size={16} /> {saveMutation.isPending ? 'Saving...' : 'Save Model'}
            </button>
          </div>
        </div>
      )}

      <div className="table-container">
        <table className="data-table">
          <thead><tr><th>Company</th><th>Model Name</th><th>Description</th><th>Status</th><th className="text-center">Actions</th></tr></thead>
          <tbody>
            {isLoading && <tr><td colSpan={5} className="text-center py-8 text-gray-400">Loading...</td></tr>}
            {!isLoading && models.length === 0 && <tr><td colSpan={5} className="text-center py-8 text-gray-400">No models defined yet</td></tr>}
            {models.map(m => (
              <tr key={m.id}>
                <td>{m.make_name}</td>
                <td className="font-medium text-gray-900">{m.name}</td>
                <td className="text-gray-500">{m.description || '—'}</td>
                <td>
                  <button onClick={() => toggleMutation.mutate(m)} className={m.status ? 'badge-green' : 'badge-gray'}>
                    <span className={`badge-dot ${m.status ? 'bg-green-500' : 'bg-gray-400'}`} />
                    {m.status ? 'Active' : 'Inactive'}
                  </button>
                </td>
                <td className="text-center">
                  <div className="flex items-center justify-center gap-1">
                    <button onClick={() => { setEditingId(m.id); setMakeId(m.make); setName(m.name); setDescription(m.description || ''); setShowForm(true) }} className="btn-icon-edit"><Edit size={14} /></button>
                    <button onClick={async () => { if (await confirmDelete('This model will be permanently deleted.')) deleteMutation.mutate(m.id) }} className="btn-icon-delete"><Trash2 size={14} /></button>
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

export default function VehicleCompanyModelMaster() {
  const [tab, setTab] = useState('company')

  return (
    <div className="space-y-6">
      <div className="page-header">
        <div className="flex items-center gap-3">
          <div className="page-icon"><Truck size={20} /></div>
          <div>
            <h1 className="page-title">Vehicle Company &amp; Model Master</h1>
            <p className="page-sub">Define vehicle companies and their models — used as dropdowns in Vehicle Master</p>
          </div>
        </div>
      </div>

      <div className="tab-bar">
        <button onClick={() => setTab('company')} className={tab === 'company' ? 'tab-item-active' : 'tab-item-inactive'}>Company</button>
        <button onClick={() => setTab('model')} className={tab === 'model' ? 'tab-item-active' : 'tab-item-inactive'}>Model</button>
      </div>

      {tab === 'company' ? <CompanyTab /> : <ModelTab />}
    </div>
  )
}
