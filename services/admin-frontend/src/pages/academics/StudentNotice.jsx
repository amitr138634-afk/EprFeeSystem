import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Plus, Pencil, Trash2, Save, X, Megaphone, Search, Eye, Paperclip } from 'lucide-react'
import toast from 'react-hot-toast'
import { academicsApi, studentApi } from '../../services/api'

const listOf = (r) => r.data.results || r.data || []
const today = () => new Date().toISOString().split('T')[0]
// DB / inputs use YYYY-MM-DD; lists display DD-MM-YYYY.
const fmtDate = (d) => { if (!d) return '—'; const p = String(d).split('-'); return p.length === 3 ? `${p[2]}-${p[1]}-${p[0]}` : d }
const ACCEPT = '.pdf,.doc,.docx,.jpg,.jpeg,.png'
const MAX_MB = 10
const BLANK = { notice_date: today(), class_id: '', class_name: '', section_name: '', heading: '', message: '' }

export default function StudentNotice() {
  const qc = useQueryClient()
  const [form, setForm] = useState(BLANK)
  const [file, setFile] = useState(null)
  const [editingId, setEditingId] = useState(null)
  const [search, setSearch] = useState('')
  const [filterClass, setFilterClass] = useState('')

  const { data: classes = [] } = useQuery({ queryKey: ['sn-classes'], queryFn: () => studentApi.classMasters().then(listOf) })
  const { data: sections = [] } = useQuery({
    queryKey: ['sn-sections', form.class_id],
    queryFn: () => studentApi.sectionMasters({ class_id: form.class_id }).then(listOf),
    enabled: !!form.class_id,
  })
  const { data: rows = [], isLoading } = useQuery({
    queryKey: ['student-notices', search, filterClass],
    queryFn: () => academicsApi.studentNotices({ search: search || undefined, class_name: filterClass || undefined }).then(listOf),
  })

  const reset = () => { setForm(BLANK); setFile(null); setEditingId(null) }

  const buildFd = () => {
    const fd = new FormData()
    fd.append('notice_date', form.notice_date)
    fd.append('class_name', form.class_name)
    fd.append('section_name', form.section_name || '')
    fd.append('heading', form.heading)
    fd.append('message', form.message || '')
    if (file) fd.append('attachment', file)
    return fd
  }

  const saveMut = useMutation({
    mutationFn: () => editingId ? academicsApi.updateStudentNotice(editingId, buildFd()) : academicsApi.createStudentNotice(buildFd()),
    onSuccess: () => { qc.invalidateQueries(['student-notices']); toast.success(editingId ? 'Notice updated' : 'Notice saved'); reset() },
    onError: (e) => toast.error(e.response?.data?.detail || 'Failed to save notice'),
  })
  const delMut = useMutation({
    mutationFn: (id) => academicsApi.deleteStudentNotice(id),
    onSuccess: () => { qc.invalidateQueries(['student-notices']); toast.success('Deleted') },
    onError: () => toast.error('Failed to delete'),
  })

  const selectClass = (id) => {
    const c = classes.find(x => String(x.id) === String(id))
    setForm(f => ({ ...f, class_id: id, class_name: c?.class_name || '', section_name: '' }))
  }

  const onFile = (e) => {
    const f = e.target.files?.[0]
    if (!f) { setFile(null); return }
    if (f.size > MAX_MB * 1024 * 1024) { toast.error(`File must be under ${MAX_MB}MB`); e.target.value = ''; return }
    setFile(f)
  }

  const onEdit = (r) => {
    const c = classes.find(x => x.class_name === r.class_name)
    setForm({ notice_date: r.notice_date, class_id: c?.id || '', class_name: r.class_name, section_name: r.section_name || '', heading: r.heading, message: r.message || '' })
    setFile(null); setEditingId(r.id)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const onSubmit = (e) => {
    e.preventDefault()
    if (!form.notice_date || !form.class_name || !form.heading.trim()) { toast.error('Date, Class and Notice Heading are required'); return }
    saveMut.mutate()
  }

  const onDelete = (id) => { if (window.confirm('Delete this notice?')) delMut.mutate(id) }

  return (
    <div className="space-y-6">
      <div className="page-header">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-green-50 flex items-center justify-center text-green-600"><Megaphone size={20} /></div>
          <div>
            <h1 className="page-title">Student Notice</h1>
            <p className="page-sub">Publish notices for students by class &amp; section</p>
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
            <div>
              <label className="form-label">Class *</label>
              <select className="form-select" value={form.class_id} onChange={e => selectClass(e.target.value)} required>
                <option value="">Select Class</option>
                {classes.map(c => <option key={c.id} value={c.id}>{c.class_name}</option>)}
              </select>
            </div>
            <div>
              <label className="form-label">Section</label>
              <select className="form-select" value={form.section_name} onChange={e => setForm(f => ({ ...f, section_name: e.target.value }))} disabled={!form.class_id}>
                <option value="">All Sections</option>
                {sections.map(s => <option key={s.id} value={s.section_name}>{s.section_name}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className="form-label">Notice Heading *</label>
            <input className="form-input" value={form.heading} onChange={e => setForm(f => ({ ...f, heading: e.target.value }))} placeholder="Notice title" required />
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
          <input className="form-input pl-9" placeholder="Search heading, sender, message..." value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <select className="form-select max-w-[200px]" value={filterClass} onChange={e => setFilterClass(e.target.value)}>
          <option value="">All Classes</option>
          {classes.map(c => <option key={c.id} value={c.class_name}>{c.class_name}</option>)}
        </select>
      </div>

      <div className="table-container">
        <table className="data-table">
          <thead>
            <tr><th>Date</th><th>Class</th><th>Section</th><th>Sender</th><th>Notice Heading</th><th>Attachment</th><th className="text-center">Actions</th></tr>
          </thead>
          <tbody>
            {isLoading && <tr><td colSpan={7} className="text-center py-8 text-gray-400">Loading...</td></tr>}
            {!isLoading && rows.length === 0 && <tr><td colSpan={7} className="text-center py-8 text-gray-400">No notices found.</td></tr>}
            {rows.map(r => (
              <tr key={r.id}>
                <td className="whitespace-nowrap">{fmtDate(r.notice_date)}</td>
                <td className="font-medium">{r.class_name}</td>
                <td>{r.section_name || 'All'}</td>
                <td>{r.sender || '—'}</td>
                <td className="max-w-[240px] truncate" title={r.heading}>{r.heading}</td>
                <td>
                  {r.attachment_url
                    ? <a href={r.attachment_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-green-700 hover:underline text-xs"><Paperclip size={13} /> File</a>
                    : <span className="text-gray-300">—</span>}
                </td>
                <td className="text-center">
                  <div className="flex items-center justify-center gap-1">
                    {r.attachment_url && <a href={r.attachment_url} target="_blank" rel="noreferrer" className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-100 hover:text-green-700" title="View"><Eye size={14} /></a>}
                    <button onClick={() => onEdit(r)} className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-100 hover:text-gray-800" title="Edit"><Pencil size={14} /></button>
                    <button onClick={() => onDelete(r.id)} className="p-1.5 rounded-lg text-gray-500 hover:text-red-600 hover:bg-red-50" title="Delete"><Trash2 size={14} /></button>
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
