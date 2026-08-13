import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Edit, Trash2, Save, X, ClipboardList, Search, Eye, Paperclip } from 'lucide-react'
import toast from 'react-hot-toast'
import { academicsApi, staffApi } from '../../services/api'
import { confirmDelete } from '../../utils/confirmDelete'

const listOf = (r) => r.data.results || r.data || []
const today = () => new Date().toISOString().split('T')[0]
// DB / inputs use YYYY-MM-DD; lists display DD-MM-YYYY.
const fmtDate = (d) => { if (!d) return '—'; const p = String(d).split('-'); return p.length === 3 ? `${p[2]}-${p[1]}-${p[0]}` : d }
const ACCEPT = '.pdf,.doc,.docx,.jpg,.jpeg,.png'
const MAX_MB = 10
const BLANK = { notice_date: today(), heading: '', department: '', message: '' }

export default function StaffNotice() {
  const qc = useQueryClient()
  const [form, setForm] = useState(BLANK)
  const [file, setFile] = useState(null)
  const [editingId, setEditingId] = useState(null)
  const [search, setSearch] = useState('')
  const [filterDept, setFilterDept] = useState('')

  const { data: depts = [] } = useQuery({ queryKey: ['stn-depts'], queryFn: () => staffApi.departments().then(listOf) })
  const { data: rows = [], isLoading } = useQuery({
    queryKey: ['staff-notices', search, filterDept],
    queryFn: () => academicsApi.staffNotices({ search: search || undefined, department: filterDept || undefined }).then(listOf),
  })

  const reset = () => { setForm(BLANK); setFile(null); setEditingId(null) }

  const buildFd = () => {
    const fd = new FormData()
    fd.append('notice_date', form.notice_date)
    fd.append('heading', form.heading)
    fd.append('department', form.department || '')
    fd.append('message', form.message || '')
    if (file) fd.append('attachment', file)
    return fd
  }

  const saveMut = useMutation({
    mutationFn: () => editingId ? academicsApi.updateStaffNotice(editingId, buildFd()) : academicsApi.createStaffNotice(buildFd()),
    onSuccess: () => { qc.invalidateQueries(['staff-notices']); toast.success(editingId ? 'Notice updated' : 'Notice saved'); reset() },
    onError: (e) => toast.error(e.response?.data?.detail || 'Failed to save notice'),
  })
  const delMut = useMutation({
    mutationFn: (id) => academicsApi.deleteStaffNotice(id),
    onSuccess: () => { qc.invalidateQueries(['staff-notices']); toast.success('Deleted') },
    onError: () => toast.error('Failed to delete'),
  })

  const onFile = (e) => {
    const f = e.target.files?.[0]
    if (!f) { setFile(null); return }
    if (f.size > MAX_MB * 1024 * 1024) { toast.error(`File must be under ${MAX_MB}MB`); e.target.value = ''; return }
    setFile(f)
  }

  const onEdit = (r) => {
    // department is input-only at create time (fans out to that
    // department's staff) — it's not stored/editable afterward, since the
    // row is already tied to a specific staff_id. The select stays
    // disabled during edit, same as StudentNotice's Class/Section.
    setForm({ notice_date: r.notice_date, heading: r.heading, department: r.department_display || '', message: r.message || '' })
    setFile(null); setEditingId(r.id)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const onSubmit = (e) => {
    e.preventDefault()
    if (!form.notice_date || !form.heading.trim()) { toast.error('Date and Notice Heading are required'); return }
    saveMut.mutate()
  }

  const onDelete = async (id) => { if (await confirmDelete('This notice will be permanently deleted.')) delMut.mutate(id) }

  return (
    <div className="space-y-6">
      <div className="page-header">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-green-50 flex items-center justify-center text-green-600"><ClipboardList size={20} /></div>
          <div>
            <h1 className="page-title">Staff Notice</h1>
            <p className="page-sub">Publish notices for staff by department</p>
          </div>
        </div>
      </div>

      <div className="card p-5 border-l-4 border-l-green-600">
        <h2 className="section-title">{editingId ? 'Edit Notice' : 'Add Notice'}</h2>
        <form onSubmit={onSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="form-label">Date *</label>
              <input type="date" className="form-input" value={form.notice_date} onChange={e => setForm(f => ({ ...f, notice_date: e.target.value }))} required />
            </div>
            <div className="sm:col-span-2">
              <label className="form-label">Notice Heading *</label>
              <input className="form-input" value={form.heading} onChange={e => setForm(f => ({ ...f, heading: e.target.value }))} placeholder="Notice title" required />
            </div>
            <div>
              <label className="form-label">Department</label>
              <select className="form-select" value={form.department} onChange={e => setForm(f => ({ ...f, department: e.target.value }))} disabled={!!editingId}>
                <option value="">All Departments</option>
                {depts.map(d => <option key={d.id} value={d.name}>{d.name}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className="form-label">Message</label>
            <textarea className="form-input" rows={3} value={form.message} onChange={e => setForm(f => ({ ...f, message: e.target.value }))} placeholder="Notice details..." />
          </div>
          <div>
            <label className="form-label">Attachment (PDF, DOC, DOCX, JPG, PNG — max {MAX_MB}MB)</label>
            <input type="file" accept={ACCEPT} onChange={onFile} className="form-input" />
            {editingId && !file && <p className="text-xs text-gray-400 mt-1">Leave empty to keep the existing attachment.</p>}
          </div>
          <div className="flex gap-3">
            <button type="submit" disabled={saveMut.isPending} className="btn-primary"><Save size={16} /> {saveMut.isPending ? 'Saving...' : editingId ? 'Update' : 'Save'}</button>
            {editingId && <button type="button" onClick={reset} className="btn-secondary"><X size={16} /> Cancel</button>}
          </div>
        </form>
      </div>

      <div className="card p-4 flex flex-wrap gap-3 items-center">
        <div className="relative flex-1 min-w-[200px]">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input className="form-input pl-9" placeholder="Search heading, message..." value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <select className="form-select max-w-[200px]" value={filterDept} onChange={e => setFilterDept(e.target.value)}>
          <option value="">All Departments</option>
          {depts.map(d => <option key={d.id} value={d.name}>{d.name}</option>)}
        </select>
      </div>

      <div className="table-container">
        <table className="data-table">
          <thead>
            <tr><th>Date</th><th>Notice Heading</th><th>Department</th><th>Sender</th><th>Message</th><th>Attachment</th><th className="text-center">Actions</th></tr>
          </thead>
          <tbody>
            {isLoading && <tr><td colSpan={7} className="text-center py-8 text-gray-400">Loading...</td></tr>}
            {!isLoading && rows.length === 0 && <tr><td colSpan={7} className="text-center py-8 text-gray-400">No notices found.</td></tr>}
            {rows.map(r => (
              <tr key={r.id}>
                <td className="whitespace-nowrap">{fmtDate(r.notice_date)}</td>
                <td className="font-medium max-w-[240px] truncate" title={r.heading}>{r.heading}</td>
                <td>{r.department_display || 'All'}</td>
                <td>{r.sender_name || '—'}</td>
                <td className="max-w-[260px] truncate" title={r.message}>{r.message || '—'}</td>
                <td>
                  {r.attachment_url
                    ? <a href={r.attachment_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-green-700 hover:underline text-xs"><Paperclip size={13} /> File</a>
                    : <span className="text-gray-300">—</span>}
                </td>
                <td className="text-center">
                  <div className="flex items-center justify-center gap-1">
                    {r.attachment_url && <a href={r.attachment_url} target="_blank" rel="noreferrer" className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-100 hover:text-green-700" title="View"><Eye size={14} /></a>}
                    <button onClick={() => onEdit(r)} className="p-1.5 hover:bg-blue-50 rounded text-blue-600" title="Edit"><Edit size={14} /></button>
                    <button onClick={() => onDelete(r.id)} className="p-1.5 hover:bg-red-50 rounded text-red-500" title="Delete"><Trash2 size={14} /></button>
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
