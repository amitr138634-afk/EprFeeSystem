import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { Plus, Edit, Trash2, Save, X, Truck, ShieldCheck, Radio, Eye } from 'lucide-react'
import { transportApi } from '../../services/api'
import { confirmDelete } from '../../utils/confirmDelete'

const listOf = (r) => r.data.results || r.data
const emptyForm = {
  bus_no: '', vehicle_name: '', vehicle_type: 'bus', registration_no: '',
  vehicle_make: '', vehicle_model: '', chassis_number: '', engine_number: '',
  fuel_type: 'diesel', capacity: 40, manufacturing_year: '', purchase_date: '',
  insurance_number: '', insurance_expiry: '', fitness_certificate_number: '', fitness_expiry: '',
  pollution_certificate_number: '', pollution_expiry: '', permit_number: '', permit_expiry: '',
  driver_name: '', driver_phone: '', driver_license_number: '', driver_license_expiry: '',
  conductor_name: '', conductor_phone: '',
  gps_available: false, gps_device_number: '',
  status: 'active', remarks: '',
}

const STATUS_BADGE = { active: 'badge-green', maintenance: 'badge-yellow', inactive: 'badge-red' }
const STATUS_DOT = { active: 'bg-green-500', maintenance: 'bg-amber-500', inactive: 'bg-red-500' }
const STATUS_LABEL = { active: 'Active', maintenance: 'Maintenance', inactive: 'Inactive' }
const TYPE_LABEL = { bus: 'Bus', van: 'Van', car: 'Car', other: 'Others' }

function Field({ label, children }) {
  return <div><label className="form-label">{label}</label>{children}</div>
}

export default function BusMasterPage() {
  const qc = useQueryClient()
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [viewing, setViewing] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const set = (k, v) => setForm(p => ({ ...p, [k]: v }))

  const { data: vehicles = [], isLoading } = useQuery({
    queryKey: ['vehicles-master'],
    queryFn: () => transportApi.vehicles().then(listOf),
  })
  const { data: makes = [] } = useQuery({
    queryKey: ['vehicle-makes-for-vehicle'],
    queryFn: () => transportApi.vehicleMakes().then(listOf),
  })
  const { data: models = [] } = useQuery({
    queryKey: ['vehicle-models-for-vehicle', form.vehicle_make],
    queryFn: () => transportApi.vehicleModels({ make_id: form.vehicle_make }).then(listOf),
    enabled: !!form.vehicle_make,
  })

  const resetForm = () => { setForm(emptyForm); setShowForm(false); setEditingId(null) }

  const saveMutation = useMutation({
    mutationFn: (data) => editingId ? transportApi.updateVehicle(editingId, data) : transportApi.createVehicle(data),
    onSuccess: () => {
      qc.invalidateQueries(['vehicles-master'])
      toast.success(editingId ? 'Vehicle updated!' : 'Vehicle created!')
      resetForm()
    },
    onError: (e) => toast.error(e.response?.data?.detail || Object.values(e.response?.data || {})[0]?.[0] || 'Failed to save vehicle'),
  })

  const deleteMutation = useMutation({
    mutationFn: (id) => transportApi.deleteVehicle(id),
    onSuccess: () => { qc.invalidateQueries(['vehicles-master']); toast.success('Vehicle deleted!') },
    onError: () => toast.error('Failed to delete vehicle'),
  })

  const handleEdit = (v) => {
    setForm({
      bus_no: v.bus_no, vehicle_name: v.vehicle_name || '', vehicle_type: v.vehicle_type || 'bus',
      registration_no: v.registration_no, vehicle_make: v.vehicle_make || '', vehicle_model: v.vehicle_model || '',
      chassis_number: v.chassis_number || '', engine_number: v.engine_number || '',
      fuel_type: v.fuel_type || 'diesel', capacity: v.capacity,
      manufacturing_year: v.manufacturing_year || '', purchase_date: v.purchase_date || '',
      insurance_number: v.insurance_number || '', insurance_expiry: v.insurance_expiry || '',
      fitness_certificate_number: v.fitness_certificate_number || '', fitness_expiry: v.fitness_expiry || '',
      pollution_certificate_number: v.pollution_certificate_number || '', pollution_expiry: v.pollution_expiry || '',
      permit_number: v.permit_number || '', permit_expiry: v.permit_expiry || '',
      driver_name: v.driver_name, driver_phone: v.driver_phone,
      driver_license_number: v.driver_license_number || '', driver_license_expiry: v.driver_license_expiry || '',
      conductor_name: v.conductor_name || '', conductor_phone: v.conductor_phone || '',
      gps_available: v.gps_available || false, gps_device_number: v.gps_device_number || '',
      status: v.status, remarks: v.remarks || '',
    })
    setEditingId(v.id)
    setShowForm(true)
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    const payload = { ...form, vehicle_make: form.vehicle_make || null, vehicle_model: form.vehicle_model || null }
    saveMutation.mutate(payload)
  }

  return (
    <div className="space-y-6">
      <div className="page-header">
        <div className="flex items-center gap-3">
          <div className="page-icon"><Truck size={20} /></div>
          <div>
            <h1 className="page-title">Vehicle Master</h1>
            <p className="page-sub">Complete fleet record — registration, certificates, driver/conductor and GPS details</p>
          </div>
        </div>
        <button onClick={() => (showForm ? resetForm() : setShowForm(true))} className="btn-primary">
          {showForm ? <X size={16} /> : <Plus size={16} />} {showForm ? 'Cancel' : 'Add Vehicle'}
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="card p-5 space-y-4 border-l-4 border-l-green-600">
            <h3 className="section-title mb-0 flex items-center gap-2"><Truck size={14} className="text-gray-400" /> Basic Information</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Field label="Vehicle Number *"><input className="form-input" value={form.bus_no} onChange={e => set('bus_no', e.target.value)} placeholder="e.g., BUS-01" required autoFocus /></Field>
              <Field label="Vehicle Name"><input className="form-input" value={form.vehicle_name} onChange={e => set('vehicle_name', e.target.value)} placeholder="e.g., School Bus 1" /></Field>
              <Field label="Vehicle Type">
                <select className="form-select" value={form.vehicle_type} onChange={e => set('vehicle_type', e.target.value)}>
                  {Object.entries(TYPE_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              </Field>
              <Field label="Registration Number *"><input className="form-input" value={form.registration_no} onChange={e => set('registration_no', e.target.value)} required /></Field>
              <Field label="Vehicle Company">
                <select className="form-select" value={form.vehicle_make} onChange={e => set('vehicle_make', e.target.value)}>
                  <option value="">Select Company</option>
                  {makes.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
                </select>
              </Field>
              <Field label="Vehicle Model">
                <select className="form-select" value={form.vehicle_model} onChange={e => set('vehicle_model', e.target.value)} disabled={!form.vehicle_make}>
                  <option value="">Select Model</option>
                  {models.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
                </select>
              </Field>
              <Field label="Chassis Number"><input className="form-input" value={form.chassis_number} onChange={e => set('chassis_number', e.target.value)} /></Field>
              <Field label="Engine Number"><input className="form-input" value={form.engine_number} onChange={e => set('engine_number', e.target.value)} /></Field>
              <Field label="Fuel Type">
                <select className="form-select" value={form.fuel_type} onChange={e => set('fuel_type', e.target.value)}>
                  <option value="diesel">Diesel</option><option value="petrol">Petrol</option>
                  <option value="cng">CNG</option><option value="electric">Electric</option>
                </select>
              </Field>
              <Field label="Seating Capacity"><input type="number" min="1" className="form-input" value={form.capacity} onChange={e => set('capacity', Number(e.target.value))} /></Field>
              <Field label="Manufacturing Year"><input className="form-input" value={form.manufacturing_year} onChange={e => set('manufacturing_year', e.target.value)} placeholder="e.g., 2022" maxLength={4} /></Field>
              <Field label="Purchase Date"><input type="date" className="form-input" value={form.purchase_date} onChange={e => set('purchase_date', e.target.value)} /></Field>
            </div>
          </div>

          <div className="card p-5 space-y-4 border-l-4 border-l-amber-500">
            <h3 className="section-title mb-0 flex items-center gap-2"><ShieldCheck size={14} className="text-gray-400" /> Registration &amp; Documents</h3>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
              <Field label="Insurance Number"><input className="form-input" value={form.insurance_number} onChange={e => set('insurance_number', e.target.value)} /></Field>
              <Field label="Insurance Expiry"><input type="date" className="form-input" value={form.insurance_expiry} onChange={e => set('insurance_expiry', e.target.value)} /></Field>
              <Field label="Fitness Certificate No."><input className="form-input" value={form.fitness_certificate_number} onChange={e => set('fitness_certificate_number', e.target.value)} /></Field>
              <Field label="Fitness Expiry"><input type="date" className="form-input" value={form.fitness_expiry} onChange={e => set('fitness_expiry', e.target.value)} /></Field>
              <Field label="Pollution Certificate No."><input className="form-input" value={form.pollution_certificate_number} onChange={e => set('pollution_certificate_number', e.target.value)} /></Field>
              <Field label="Pollution Expiry"><input type="date" className="form-input" value={form.pollution_expiry} onChange={e => set('pollution_expiry', e.target.value)} /></Field>
              <Field label="Permit Number"><input className="form-input" value={form.permit_number} onChange={e => set('permit_number', e.target.value)} /></Field>
              <Field label="Permit Expiry"><input type="date" className="form-input" value={form.permit_expiry} onChange={e => set('permit_expiry', e.target.value)} /></Field>
            </div>
          </div>

          <div className="card p-5 space-y-4 border-l-4 border-l-blue-500">
            <h3 className="section-title mb-0 flex items-center gap-2"><Radio size={14} className="text-gray-400" /> Driver, Conductor &amp; GPS</h3>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
              <Field label="Driver Name *"><input className="form-input" value={form.driver_name} onChange={e => set('driver_name', e.target.value)} required /></Field>
              <Field label="Driver Phone *"><input className="form-input" value={form.driver_phone} onChange={e => set('driver_phone', e.target.value)} required /></Field>
              <Field label="Driver License No."><input className="form-input" value={form.driver_license_number} onChange={e => set('driver_license_number', e.target.value)} /></Field>
              <Field label="License Expiry"><input type="date" className="form-input" value={form.driver_license_expiry} onChange={e => set('driver_license_expiry', e.target.value)} /></Field>
              <Field label="Conductor Name"><input className="form-input" value={form.conductor_name} onChange={e => set('conductor_name', e.target.value)} /></Field>
              <Field label="Conductor Phone"><input className="form-input" value={form.conductor_phone} onChange={e => set('conductor_phone', e.target.value)} /></Field>
              <Field label="GPS Available">
                <select className="form-select" value={form.gps_available ? '1' : '0'} onChange={e => set('gps_available', e.target.value === '1')}>
                  <option value="0">No</option><option value="1">Yes</option>
                </select>
              </Field>
              {form.gps_available && <Field label="GPS Device Number"><input className="form-input" value={form.gps_device_number} onChange={e => set('gps_device_number', e.target.value)} /></Field>}
              <Field label="Status">
                <select className="form-select" value={form.status} onChange={e => set('status', e.target.value)}>
                  <option value="active">Active</option><option value="maintenance">In Maintenance</option><option value="inactive">Inactive</option>
                </select>
              </Field>
            </div>
            <Field label="Remarks"><textarea className="form-input" rows={2} value={form.remarks} onChange={e => set('remarks', e.target.value)} /></Field>
          </div>

          <div className="flex gap-3">
            <button type="submit" disabled={saveMutation.isPending} className="btn-primary"><Save size={16} /> {editingId ? 'Update' : 'Save'} Vehicle</button>
            <button type="button" onClick={resetForm} className="btn-secondary">Cancel</button>
          </div>
        </form>
      )}

      <div className="table-container">
        <table className="data-table">
          <thead>
            <tr>
              <th className="w-14">S.No</th><th>Vehicle No.</th><th>Registration No.</th><th>Type</th>
              <th>Capacity</th><th>Driver</th><th className="text-center">Status</th><th className="text-center">Actions</th>
            </tr>
          </thead>
          <tbody>
            {isLoading && <tr><td colSpan={8} className="text-center py-8 text-gray-400">Loading...</td></tr>}
            {!isLoading && vehicles.length === 0 && <tr><td colSpan={8} className="text-center py-8 text-gray-400">No vehicles found. Click "Add Vehicle" to create one.</td></tr>}
            {vehicles.map((v, i) => (
              <tr key={v.id}>
                <td className="text-gray-400">{i + 1}</td>
                <td className="font-medium text-gray-900">{v.bus_no}</td>
                <td>{v.registration_no}</td>
                <td><span className="badge-gray">{TYPE_LABEL[v.vehicle_type] || v.vehicle_type}</span></td>
                <td>{v.capacity}</td>
                <td>{v.driver_name} ({v.driver_phone})</td>
                <td className="text-center">
                  <span className={STATUS_BADGE[v.status] || 'badge-gray'}>
                    <span className={`badge-dot ${STATUS_DOT[v.status] || 'bg-gray-400'}`} />
                    {STATUS_LABEL[v.status] || v.status}
                  </span>
                </td>
                <td className="text-center">
                  <div className="flex items-center justify-center gap-1">
                    <button onClick={() => setViewing(v)} className="btn-icon" title="View"><Eye size={14} /></button>
                    <button onClick={() => handleEdit(v)} className="btn-icon-edit" title="Edit"><Edit size={14} /></button>
                    <button onClick={async () => { if (await confirmDelete('This vehicle will be permanently deleted.')) deleteMutation.mutate(v.id) }} className="btn-icon-delete" title="Delete"><Trash2 size={14} /></button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {viewing && (
        <div className="modal-overlay" onClick={() => setViewing(null)}>
          <div className="modal-box max-w-2xl" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h2 className="modal-title">{viewing.bus_no} — {viewing.registration_no}</h2>
              <button onClick={() => setViewing(null)} className="btn-icon"><X size={18} /></button>
            </div>
            <div className="modal-body grid grid-cols-2 gap-4 text-sm">
              {[
                ['Vehicle Name', viewing.vehicle_name], ['Type', TYPE_LABEL[viewing.vehicle_type]],
                ['Company', viewing.make_name], ['Model', viewing.model_name],
                ['Chassis No.', viewing.chassis_number], ['Engine No.', viewing.engine_number],
                ['Fuel Type', viewing.fuel_type], ['Capacity', viewing.capacity],
                ['Manufacturing Year', viewing.manufacturing_year], ['Purchase Date', viewing.purchase_date],
                ['Insurance No.', viewing.insurance_number], ['Insurance Expiry', viewing.insurance_expiry],
                ['Fitness Cert. No.', viewing.fitness_certificate_number], ['Fitness Expiry', viewing.fitness_expiry],
                ['Pollution Cert. No.', viewing.pollution_certificate_number], ['Pollution Expiry', viewing.pollution_expiry],
                ['Permit No.', viewing.permit_number], ['Permit Expiry', viewing.permit_expiry],
                ['Driver', `${viewing.driver_name} (${viewing.driver_phone})`], ['Driver License', viewing.driver_license_number],
                ['Conductor', viewing.conductor_name ? `${viewing.conductor_name} (${viewing.conductor_phone})` : '—'],
                ['GPS', viewing.gps_available ? `Yes (${viewing.gps_device_number || '—'})` : 'No'],
              ].map(([label, value]) => (
                <div key={label}><p className="text-[10px] uppercase tracking-wide text-gray-400">{label}</p><p className="text-gray-800">{value || '—'}</p></div>
              ))}
              {viewing.remarks && <div className="col-span-2"><p className="text-[10px] uppercase tracking-wide text-gray-400">Remarks</p><p className="text-gray-800">{viewing.remarks}</p></div>}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
