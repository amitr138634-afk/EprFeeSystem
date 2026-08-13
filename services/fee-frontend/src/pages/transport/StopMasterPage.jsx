import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { Plus, Edit, Trash2, Save, X, Building2 } from 'lucide-react'
import { transportApi } from '../../services/api'
import { confirmDelete } from '../../utils/confirmDelete'

const listOf = (r) => r.data.results || r.data
const emptyForm = { name: '', route: '', order: 0, monthly_fee: '', pickup_time: '', drop_time: '' }

export default function StopMasterPage() {
  const qc = useQueryClient()
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [routeFilter, setRouteFilter] = useState('')

  const { data: routes = [] } = useQuery({
    queryKey: ['routes-for-stop'],
    queryFn: () => transportApi.routes().then(listOf),
  })

  const { data: stops = [], isLoading } = useQuery({
    queryKey: ['stops-master', routeFilter],
    queryFn: () => transportApi.stops(routeFilter ? { route_id: routeFilter } : {}).then(listOf),
  })

  const resetForm = () => { setForm(emptyForm); setShowForm(false); setEditingId(null) }

  const saveMutation = useMutation({
    mutationFn: (data) => editingId ? transportApi.updateStop(editingId, data) : transportApi.createStop(data),
    onSuccess: () => {
      qc.invalidateQueries(['stops-master'])
      qc.invalidateQueries(['routes-for-stop'])
      toast.success(editingId ? 'Stop updated!' : 'Stop created!')
      resetForm()
    },
    onError: (e) => toast.error(e.response?.data?.detail || 'Failed to save stop'),
  })

  const deleteMutation = useMutation({
    mutationFn: (id) => transportApi.deleteStop(id),
    onSuccess: () => { qc.invalidateQueries(['stops-master']); toast.success('Stop deleted!') },
    onError: () => toast.error('Failed to delete stop'),
  })

  const handleEdit = (s) => {
    setForm({
      name: s.name, route: s.route, order: s.order, monthly_fee: s.monthly_fee,
      pickup_time: s.pickup_time || '', drop_time: s.drop_time || '',
    })
    setEditingId(s.id)
    setShowForm(true)
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!form.route) { toast.error('Select a route'); return }
    saveMutation.mutate({
      ...form,
      pickup_time: form.pickup_time || null,
      drop_time: form.drop_time || null,
    })
  }

  return (
    <div className="space-y-6">
      <div className="page-header">
        <div className="flex items-center gap-3">
          <div className="page-icon"><Building2 size={20} /></div>
          <div>
            <h1 className="page-title">Stop Master</h1>
            <p className="page-sub">Define stops per route, with bus assignment (via route) and fee per stop</p>
          </div>
        </div>
        <button onClick={() => (showForm ? resetForm() : setShowForm(true))} className="btn-primary">
          {showForm ? <X size={16} /> : <Plus size={16} />} {showForm ? 'Cancel' : 'Add Stop'}
        </button>
      </div>

      {showForm && (
        <div className="card p-5 space-y-4 border-l-4 border-l-green-600">
          <h2 className="section-title mb-0">{editingId ? 'Edit Stop' : 'Add New Stop'}</h2>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="form-label">Route *</label>
                <select className="form-select" value={form.route} onChange={e => setForm(p => ({ ...p, route: e.target.value }))} required>
                  <option value="">Select Route</option>
                  {routes.map(r => <option key={r.id} value={r.id}>{r.name} {r.vehicle_no ? `(Bus ${r.vehicle_no})` : ''}</option>)}
                </select>
              </div>
              <div><label className="form-label">Stop Name *</label><input className="form-input" value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} required autoFocus /></div>
              <div><label className="form-label">Order</label><input type="number" min="0" className="form-input" value={form.order} onChange={e => setForm(p => ({ ...p, order: Number(e.target.value) }))} /></div>
              <div><label className="form-label">Monthly Fee (₹) *</label><input type="number" min="0" step="0.01" className="form-input" value={form.monthly_fee} onChange={e => setForm(p => ({ ...p, monthly_fee: e.target.value }))} required /></div>
              <div><label className="form-label">Pickup Time</label><input type="time" className="form-input" value={form.pickup_time} onChange={e => setForm(p => ({ ...p, pickup_time: e.target.value }))} /></div>
              <div><label className="form-label">Drop Time</label><input type="time" className="form-input" value={form.drop_time} onChange={e => setForm(p => ({ ...p, drop_time: e.target.value }))} /></div>
            </div>
            <div className="flex gap-3">
              <button type="submit" disabled={saveMutation.isPending} className="btn-primary"><Save size={16} /> {editingId ? 'Update' : 'Save'} Stop</button>
              <button type="button" onClick={resetForm} className="btn-secondary">Cancel</button>
            </div>
          </form>
        </div>
      )}

      <div className="table-container">
        <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
          <h2 className="section-title mb-0">Stops</h2>
          <select className="form-select w-56" value={routeFilter} onChange={e => setRouteFilter(e.target.value)}>
            <option value="">All Routes</option>
            {routes.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
          </select>
        </div>
        <table className="data-table">
          <thead>
            <tr>
              <th className="w-14">S.No</th><th>Stop Name</th><th>Route</th><th>Order</th>
              <th className="text-right">Monthly Fee</th><th>Pickup / Drop</th><th className="text-center">Actions</th>
            </tr>
          </thead>
          <tbody>
            {isLoading && <tr><td colSpan={7} className="text-center py-8 text-gray-400">Loading...</td></tr>}
            {!isLoading && stops.length === 0 && <tr><td colSpan={7} className="text-center py-8 text-gray-400">No stops found. Click "Add Stop" to create one.</td></tr>}
            {stops.map((s, i) => (
              <tr key={s.id}>
                <td className="text-gray-400">{i + 1}</td>
                <td className="font-medium text-gray-900">{s.name}</td>
                <td>{s.route_name}</td>
                <td>{s.order}</td>
                <td className="text-right font-semibold text-green-600">₹{Number(s.monthly_fee).toLocaleString('en-IN')}</td>
                <td className="text-gray-500">{s.pickup_time || '—'} / {s.drop_time || '—'}</td>
                <td className="text-center">
                  <div className="flex items-center justify-center gap-1">
                    <button onClick={() => handleEdit(s)} className="btn-icon-edit" title="Edit"><Edit size={14} /></button>
                    <button onClick={async () => { if (await confirmDelete('This stop will be permanently deleted.')) deleteMutation.mutate(s.id) }} className="btn-icon-delete" title="Delete"><Trash2 size={14} /></button>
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
