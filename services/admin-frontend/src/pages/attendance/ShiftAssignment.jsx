import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Plus, Trash2, X, Users } from 'lucide-react'
import toast from 'react-hot-toast'
import { staffApi } from '../../services/api'
import { confirmDelete } from '../../utils/confirmDelete'

const ASSIGNMENT_TYPES = [
  { value: 'permanent', label: 'Permanent' },
  { value: 'temporary', label: 'Temporary' },
  { value: 'date_wise', label: 'Date-wise' },
]

export default function ShiftAssignment() {
  const qc = useQueryClient()
  const [showForm, setShowForm] = useState(false)
  const [mode, setMode] = useState('single') // 'single' | 'bulk'
  const emptyForm = {
    staff: '', staff_ids: [], department: '', shift: '',
    effective_from: '', effective_to: '', assignment_type: 'permanent',
  }
  const [form, setForm] = useState(emptyForm)
  const [filterDept, setFilterDept] = useState('')
  const [filterStatus, setFilterStatus] = useState('active')

  const { data: assignments = [], isLoading } = useQuery({
    queryKey: ['shift-assignments', filterDept, filterStatus],
    queryFn: () => staffApi.shiftAssignments({
      department_id: filterDept || undefined,
      status: filterStatus || undefined,
    }).then(r => r.data.results || r.data),
  })

  const { data: shifts = [] } = useQuery({
    queryKey: ['shifts'],
    queryFn: () => staffApi.shifts().then(r => r.data.results || r.data),
  })

  const { data: departments = [] } = useQuery({
    queryKey: ['departments'],
    queryFn: () => staffApi.departments().then(r => (r.data.results || r.data).filter(d => d.status === 'active')),
  })

  const { data: staffList = [] } = useQuery({
    queryKey: ['staff-active', form.department],
    queryFn: () => staffApi.list({ status: 'active', department_id: form.department || undefined }).then(r => r.data.results || r.data),
  })

  const saveMutation = useMutation({
    mutationFn: (data) => {
      if (mode === 'bulk') {
        return staffApi.bulkAssignShift({
          staff_ids: data.staff_ids, shift: data.shift,
          effective_from: data.effective_from, effective_to: data.effective_to || undefined,
          assignment_type: data.assignment_type,
        })
      }
      return staffApi.createShiftAssignment({
        staff: data.staff, shift: data.shift,
        effective_from: data.effective_from, effective_to: data.effective_to || undefined,
        assignment_type: data.assignment_type,
      })
    },
    onSuccess: (res) => {
      qc.invalidateQueries(['shift-assignments'])
      setShowForm(false); setForm(emptyForm)
      if (mode === 'bulk') {
        const { created, skipped } = res.data
        toast.success(`Assigned to ${created.length} staff.`)
        if (skipped.length > 0) toast.error(`${skipped.length} skipped (overlap or invalid).`)
      } else {
        toast.success('Shift assigned!')
      }
    },
    onError: (err) => {
      const msg = err.response?.data?.non_field_errors?.[0] || err.response?.data?.detail || 'Failed to assign shift'
      toast.error(msg)
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (id) => staffApi.deleteShiftAssignment(id),
    onSuccess: () => { qc.invalidateQueries(['shift-assignments']); toast.success('Removed!') },
    onError: () => toast.error('Failed to remove'),
  })

  const toggleStaffId = (id) => {
    setForm(p => ({
      ...p,
      staff_ids: p.staff_ids.includes(id) ? p.staff_ids.filter(x => x !== id) : [...p.staff_ids, id],
    }))
  }

  const canSave = form.shift && form.effective_from && (mode === 'single' ? form.staff : form.staff_ids.length > 0)

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div><h1 className="page-title">Shift Assignment</h1><p className="page-sub">Assign shifts to staff — single, temporary, date-wise, or bulk by department</p></div>
        <button onClick={() => { setForm(emptyForm); setMode('single'); setShowForm(true) }} className="btn-primary flex items-center gap-2"><Plus size={16} /> Assign Shift</button>
      </div>

      {showForm && (
        <div className="card p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold">Assign Shift</h3>
            <button onClick={() => setShowForm(false)}><X size={16} className="text-gray-400" /></button>
          </div>

          <div className="flex gap-2 mb-4">
            <button
              onClick={() => setMode('single')}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium ${mode === 'single' ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-600'}`}
            >Single Staff</button>
            <button
              onClick={() => setMode('bulk')}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium flex items-center gap-1.5 ${mode === 'bulk' ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-600'}`}
            ><Users size={14} /> Bulk (Department)</button>
          </div>

          <div className="grid grid-cols-2 gap-4 mb-4">
            <div>
              <label className="form-label">Department {mode === 'bulk' ? '*' : '(filters staff list)'}</label>
              <select className="form-input" value={form.department} onChange={e => setForm(p => ({ ...p, department: e.target.value, staff: '', staff_ids: [] }))}>
                <option value="">-- All Departments --</option>
                {departments.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            </div>

            {mode === 'single' ? (
              <div>
                <label className="form-label">Staff *</label>
                <select className="form-input" value={form.staff} onChange={e => setForm(p => ({ ...p, staff: e.target.value }))}>
                  <option value="">-- Select Staff --</option>
                  {staffList.map(s => <option key={s.id} value={s.id}>{s.full_name} ({s.employee_id})</option>)}
                </select>
              </div>
            ) : (
              <div>
                <label className="form-label">Staff * ({form.staff_ids.length} selected)</label>
                <button type="button" onClick={() => setForm(p => ({ ...p, staff_ids: p.staff_ids.length === staffList.length ? [] : staffList.map(s => s.id) }))} className="text-xs font-semibold text-blue-600 hover:text-blue-700">
                  {form.staff_ids.length === staffList.length ? 'Clear All' : 'Select All'}
                </button>
              </div>
            )}
          </div>

          {mode === 'bulk' && (
            <div className="mb-4 max-h-32 overflow-y-auto border border-gray-200 rounded-lg p-2 flex flex-wrap gap-2">
              {staffList.length === 0 && <p className="text-sm text-gray-400 px-1">No active staff{form.department ? ' in this department' : ''}.</p>}
              {staffList.map(s => {
                const checked = form.staff_ids.includes(s.id)
                return (
                  <label key={s.id} className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs cursor-pointer ${checked ? 'bg-blue-50 border-blue-400 text-blue-700' : 'border-gray-200 text-gray-600'}`}>
                    <input type="checkbox" className="hidden" checked={checked} onChange={() => toggleStaffId(s.id)} />
                    {s.full_name}
                  </label>
                )
              })}
            </div>
          )}

          <div className="grid grid-cols-4 gap-4">
            <div>
              <label className="form-label">Shift *</label>
              <select className="form-input" value={form.shift} onChange={e => setForm(p => ({ ...p, shift: e.target.value }))}>
                <option value="">-- Select Shift --</option>
                {shifts.map(s => <option key={s.id} value={s.id}>{s.name} ({s.start_time}-{s.end_time})</option>)}
              </select>
            </div>
            <div>
              <label className="form-label">Effective From *</label>
              <input type="date" className="form-input" value={form.effective_from} onChange={e => setForm(p => ({ ...p, effective_from: e.target.value }))} />
            </div>
            <div>
              <label className="form-label">Effective To</label>
              <input type="date" className="form-input" value={form.effective_to} onChange={e => setForm(p => ({ ...p, effective_to: e.target.value }))} placeholder="Blank = ongoing" />
            </div>
            <div>
              <label className="form-label">Assignment Type</label>
              <select className="form-input" value={form.assignment_type} onChange={e => setForm(p => ({ ...p, assignment_type: e.target.value }))}>
                {ASSIGNMENT_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
              </select>
            </div>
          </div>

          <div className="flex gap-2 mt-4">
            <button onClick={() => saveMutation.mutate(form)} disabled={!canSave || saveMutation.isLoading} className="btn-primary btn-sm disabled:opacity-50">Save</button>
            <button onClick={() => setShowForm(false)} className="btn-secondary btn-sm">Cancel</button>
          </div>
        </div>
      )}

      <div className="card p-4 flex gap-4">
        <div>
          <label className="form-label">Department</label>
          <select className="form-input" value={filterDept} onChange={e => setFilterDept(e.target.value)}>
            <option value="">All Departments</option>
            {departments.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        </div>
        <div>
          <label className="form-label">Status</label>
          <select className="form-input" value={filterStatus} onChange={e => setFilterStatus(e.target.value)}>
            <option value="">All</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </div>
      </div>

      <div className="table-container">
        <table className="data-table">
          <thead>
            <tr><th>#</th><th>Staff</th><th>Shift</th><th>Timing</th><th>Effective From</th><th>Effective To</th><th>Type</th><th>Status</th><th>Actions</th></tr>
          </thead>
          <tbody>
            {isLoading && <tr><td colSpan={9} className="text-center py-8 text-gray-400">Loading...</td></tr>}
            {!isLoading && assignments.length === 0 && <tr><td colSpan={9} className="text-center py-8 text-gray-400">No shift assignments found</td></tr>}
            {assignments.map((a, i) => (
              <tr key={a.id}>
                <td className="text-gray-500">{i + 1}</td>
                <td className="font-medium">{a.staff_name} <span className="text-gray-400 text-xs">({a.employee_id})</span></td>
                <td>{a.shift_name}</td>
                <td className="text-gray-500">{a.shift_timing}</td>
                <td>{a.effective_from}</td>
                <td>{a.effective_to || <span className="text-gray-300">Ongoing</span>}</td>
                <td><span className="badge badge-blue">{ASSIGNMENT_TYPES.find(t => t.value === a.assignment_type)?.label || a.assignment_type}</span></td>
                <td>
                  <span className={`badge ${a.status === 'active' ? 'badge-green' : a.status === 'cancelled' ? 'badge-red' : 'badge-gray'}`}>{a.status}</span>
                </td>
                <td>
                  <button onClick={async () => { if (await confirmDelete('This shift assignment will be permanently removed.')) deleteMutation.mutate(a.id) }} className="p-1.5 hover:bg-red-50 rounded text-red-500"><Trash2 size={14} /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
