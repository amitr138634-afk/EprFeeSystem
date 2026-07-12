import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { Plus, Pencil, Trash2, Save, X, MapPin } from 'lucide-react'
import { transportApi } from '../../services/api'

const listOf = (r) => r.data.results || r.data
const emptyForm = { name: '', code: '', vehicle: '', is_active: true }

export default function RouteMasterPage() {
  const qc = useQueryClient()
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [form, setForm] = useState(emptyForm)

  const { data: routes = [], isLoading } = useQuery({
    queryKey: ['routes-master'],
    queryFn: () => transportApi.routes().then(listOf),
  })
  const { data: vehicles = [] } = useQuery({
    queryKey: ['vehicles-for-route'],
    queryFn: () => transportApi.vehicles().then(listOf),
  })

  const resetForm = () => { setForm(emptyForm); setShowForm(false); setEditingId(null) }

  const saveMutation = useMutation({
    mutationFn: (data) => editingId ? transportApi.updateRoute(editingId, data) : transportApi.createRoute(data),
    onSuccess: () => {
      qc.invalidateQueries(['routes-master'])
      toast.success(editingId ? 'Route updated!' : 'Route created!')
      resetForm()
    },
    onError: (e) => toast.error(e.response?.data?.detail || 'Failed to save route'),
  })

  const deleteMutation = useMutation({
    mutationFn: (id) => transportApi.deleteRoute(id),
    onSuccess: () => { qc.invalidateQueries(['routes-master']); toast.success('Route deleted!') },
    onError: () => toast.error('Failed to delete route'),
  })

  const handleEdit = (r) => {
    setForm({ name: r.name, code: r.code, vehicle: r.vehicle || '', is_active: r.is_active })
    setEditingId(r.id)
    setShowForm(true)
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    saveMutation.mutate({ ...form, vehicle: form.vehicle || null })
  }

  return (
    <div className="space-y-6">
      <div className="page-header">
        <div className="flex items-center gap-3">
          <div className="page-icon"><MapPin size={20} /></div>
          <div>
            <h1 className="page-title">Route Master</h1>
            <p className="page-sub">Define and manage transport routes</p>
          </div>
        </div>
        <button onClick={() => (showForm ? resetForm() : setShowForm(true))} className="btn-primary">
          {showForm ? <X size={16} /> : <Plus size={16} />} {showForm ? 'Cancel' : 'Add Route'}
        </button>
      </div>

      {showForm && (
        <div className="card p-5 space-y-4 border-l-4 border-l-green-600">
          <h2 className="section-title mb-0">{editingId ? 'Edit Route' : 'Add New Route'}</h2>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="form-label">Route Name *</label>
                <input className="form-input" value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} placeholder="e.g., Route 1 - North" required autoFocus />
              </div>
              <div>
                <label className="form-label">Route Code *</label>
                <input className="form-input" value={form.code} onChange={e => setForm(p => ({ ...p, code: e.target.value }))} placeholder="e.g., RT-01" required />
              </div>
              <div>
                <label className="form-label">Assign Bus</label>
                <select className="form-select" value={form.vehicle} onChange={e => setForm(p => ({ ...p, vehicle: e.target.value }))}>
                  <option value="">No bus assigned</option>
                  {vehicles.map(v => <option key={v.id} value={v.id}>{v.bus_no}</option>)}
                </select>
              </div>
            </div>
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input type="checkbox" checked={form.is_active} onChange={e => setForm(p => ({ ...p, is_active: e.target.checked }))} className="w-4 h-4 accent-green-600" />
              <span className="text-sm font-medium text-gray-700">Active</span>
            </label>
            <div className="flex gap-3">
              <button type="submit" disabled={saveMutation.isPending} className="btn-primary"><Save size={16} /> {editingId ? 'Update' : 'Save'} Route</button>
              <button type="button" onClick={resetForm} className="btn-secondary">Cancel</button>
            </div>
          </form>
        </div>
      )}

      <div className="table-container">
        <table className="data-table">
          <thead>
            <tr>
              <th className="w-14">S.No</th><th>Route Name</th><th>Code</th><th>Bus</th>
              <th>Stops</th><th className="text-center">Status</th><th className="text-center">Actions</th>
            </tr>
          </thead>
          <tbody>
            {isLoading && <tr><td colSpan={7} className="text-center py-8 text-gray-400">Loading...</td></tr>}
            {!isLoading && routes.length === 0 && <tr><td colSpan={7} className="text-center py-8 text-gray-400">No routes found. Click "Add Route" to create one.</td></tr>}
            {routes.map((r, i) => (
              <tr key={r.id}>
                <td className="text-gray-400">{i + 1}</td>
                <td className="font-medium text-gray-900">{r.name}</td>
                <td>{r.code}</td>
                <td>{r.vehicle_no || '—'}</td>
                <td>{(r.stops || []).length}</td>
                <td className="text-center">
                  <span className={r.is_active ? 'badge-green' : 'badge-red'}>
                    <span className={`badge-dot ${r.is_active ? 'bg-green-500' : 'bg-red-500'}`} />
                    {r.is_active ? 'Active' : 'Inactive'}
                  </span>
                </td>
                <td className="text-center">
                  <div className="flex items-center justify-center gap-1">
                    <button onClick={() => handleEdit(r)} className="btn-icon" title="Edit"><Pencil size={14} /></button>
                    <button onClick={() => { if (window.confirm('Delete this route?')) deleteMutation.mutate(r.id) }} className="btn-icon hover:text-red-600 hover:bg-red-50" title="Delete"><Trash2 size={14} /></button>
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
