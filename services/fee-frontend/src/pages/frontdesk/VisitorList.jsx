import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { Plus, X, Save, UserCheck, LogOut } from 'lucide-react'
import { frontdeskApi } from '../../services/api'

const listOf = (r) => r.data.results || r.data
const EMPTY = { name: '', phone: '', address: '', purpose: 'meeting', whom_to_meet: '', id_proof_type: '', id_proof_no: '', remarks: '' }
const PURPOSE_LABEL = { meeting: 'Meeting', enquiry: 'Enquiry', delivery: 'Delivery', other: 'Other' }

export default function VisitorList() {
  const qc = useQueryClient()
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState(EMPTY)

  const { data: visitors = [], isLoading } = useQuery({
    queryKey: ['visitors'],
    queryFn: () => frontdeskApi.visitors().then(listOf),
  })

  const addMutation = useMutation({
    mutationFn: () => frontdeskApi.addVisitor(form),
    onSuccess: () => {
      toast.success('Visitor recorded!')
      qc.invalidateQueries(['visitors'])
      setForm(EMPTY)
      setShowForm(false)
    },
    onError: (e) => toast.error(e.response?.data?.detail || 'Failed to record visitor'),
  })

  const checkoutMutation = useMutation({
    mutationFn: (id) => frontdeskApi.updateVisitor(id, { out_time: new Date().toTimeString().split(' ')[0] }),
    onSuccess: () => { toast.success('Checked out!'); qc.invalidateQueries(['visitors']) },
    onError: () => toast.error('Failed to check out visitor'),
  })

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!form.name || !form.phone || !form.whom_to_meet) { toast.error('Name, phone, and whom-to-meet are required'); return }
    addMutation.mutate()
  }

  return (
    <div className="space-y-6">
      <div className="page-header">
        <div className="flex items-center gap-3">
          <div className="page-icon"><UserCheck size={20} /></div>
          <div>
            <h1 className="page-title">Visitor Management</h1>
            <p className="page-sub">Record visitor check-ins and check-outs at the front desk</p>
          </div>
        </div>
        <button onClick={() => setShowForm(v => !v)} className="btn-primary">
          {showForm ? <X size={16} /> : <Plus size={16} />} {showForm ? 'Cancel' : 'Record Visit'}
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="card p-5 space-y-4 border-l-4 border-l-green-600">
          <h2 className="section-title mb-0">New Visitor</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div><label className="form-label">Name *</label><input className="form-input" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} required autoFocus /></div>
            <div><label className="form-label">Phone *</label><input className="form-input" value={form.phone} onChange={e => setForm(f => ({ ...f, phone: e.target.value }))} required /></div>
            <div><label className="form-label">Whom to Meet *</label><input className="form-input" value={form.whom_to_meet} onChange={e => setForm(f => ({ ...f, whom_to_meet: e.target.value }))} required /></div>
            <div>
              <label className="form-label">Purpose</label>
              <select className="form-select" value={form.purpose} onChange={e => setForm(f => ({ ...f, purpose: e.target.value }))}>
                {Object.entries(PURPOSE_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </div>
            <div><label className="form-label">ID Proof Type</label><input className="form-input" value={form.id_proof_type} onChange={e => setForm(f => ({ ...f, id_proof_type: e.target.value }))} placeholder="e.g., Aadhar, License" /></div>
            <div><label className="form-label">ID Proof No.</label><input className="form-input" value={form.id_proof_no} onChange={e => setForm(f => ({ ...f, id_proof_no: e.target.value }))} /></div>
            <div className="sm:col-span-3"><label className="form-label">Address</label><input className="form-input" value={form.address} onChange={e => setForm(f => ({ ...f, address: e.target.value }))} /></div>
            <div className="sm:col-span-3"><label className="form-label">Remarks</label><input className="form-input" value={form.remarks} onChange={e => setForm(f => ({ ...f, remarks: e.target.value }))} /></div>
          </div>
          <div className="flex gap-3">
            <button type="submit" disabled={addMutation.isPending} className="btn-primary"><Save size={16} /> {addMutation.isPending ? 'Saving...' : 'Save Visitor'}</button>
            <button type="button" onClick={() => setShowForm(false)} className="btn-secondary">Cancel</button>
          </div>
        </form>
      )}

      <div className="table-container">
        <table className="data-table">
          <thead>
            <tr>
              <th>Name</th><th>Phone</th><th>Purpose</th><th>Whom to Meet</th>
              <th>In Time</th><th>Out Time</th><th className="text-center">Action</th>
            </tr>
          </thead>
          <tbody>
            {isLoading && <tr><td colSpan={7} className="text-center py-8 text-gray-400">Loading...</td></tr>}
            {!isLoading && visitors.length === 0 && <tr><td colSpan={7} className="text-center py-8 text-gray-400">No visitors recorded yet</td></tr>}
            {visitors.map(v => (
              <tr key={v.id}>
                <td className="font-medium text-gray-900">{v.name}</td>
                <td>{v.phone}</td>
                <td><span className="badge-gray">{PURPOSE_LABEL[v.purpose] || v.purpose}</span></td>
                <td>{v.whom_to_meet}</td>
                <td>{v.in_time}</td>
                <td>{v.out_time || <span className="badge-green"><span className="badge-dot bg-green-500" /> In Premises</span>}</td>
                <td className="text-center">
                  {!v.out_time && (
                    <button onClick={() => checkoutMutation.mutate(v.id)} className="btn-secondary btn-sm">
                      <LogOut size={12} /> Check Out
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
