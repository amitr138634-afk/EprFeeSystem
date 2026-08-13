import { useState, useMemo } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Plus, Edit, Trash2, Save, X, CalendarDays, Search } from 'lucide-react'
import toast from 'react-hot-toast'
import { academicsApi, studentApi, timetableApi } from '../../services/api'
import { confirmDelete } from '../../utils/confirmDelete'

const listOf = (r) => r.data.results || r.data || []
const today = () => new Date().toISOString().split('T')[0]
// DB / inputs use YYYY-MM-DD; lists display DD-MM-YYYY.
const fmtDate = (d) => { if (!d) return '—'; const p = String(d).split('-'); return p.length === 3 ? `${p[2]}-${p[1]}-${p[0]}` : d }
const BLANK = { exam_date: today(), class_id: '', class_name: '', section_name: '', subject: '', test: '', syllabus: '' }

export default function DateSheet() {
  const qc = useQueryClient()
  const [form, setForm] = useState(BLANK)
  const [editingId, setEditingId] = useState(null)
  const [search, setSearch] = useState('')
  const [filterClass, setFilterClass] = useState('')

  const { data: classes = [] } = useQuery({ queryKey: ['ds-classes'], queryFn: () => studentApi.classMasters().then(listOf) })
  const { data: subjects = [] } = useQuery({ queryKey: ['ds-subjects'], queryFn: () => timetableApi.subjects().then(listOf) })
  const { data: tests = [] } = useQuery({ queryKey: ['ds-tests'], queryFn: () => academicsApi.tests().then(listOf) })

  const { data: sections = [] } = useQuery({
    queryKey: ['ds-sections', form.class_id],
    queryFn: () => studentApi.sectionMasters({ class_id: form.class_id }).then(listOf),
    enabled: !!form.class_id,
  })

  const { data: rows = [], isLoading } = useQuery({
    queryKey: ['date-sheets', search, filterClass],
    queryFn: () => academicsApi.dateSheets({ search: search || undefined, class_name: filterClass || undefined }).then(listOf),
  })

  const reset = () => { setForm(BLANK); setEditingId(null) }

  const saveMut = useMutation({
    mutationFn: (payload) => editingId ? academicsApi.updateDateSheet(editingId, payload) : academicsApi.createDateSheet(payload),
    onSuccess: () => { qc.invalidateQueries(['date-sheets']); toast.success(editingId ? 'Date sheet updated' : 'Date sheet saved'); reset() },
    onError: (e) => toast.error(e.response?.data?.detail || 'Failed to save'),
  })

  const delMut = useMutation({
    mutationFn: (id) => academicsApi.deleteDateSheet(id),
    onSuccess: () => { qc.invalidateQueries(['date-sheets']); toast.success('Deleted') },
    onError: () => toast.error('Failed to delete'),
  })

  const selectClass = (id) => {
    const c = classes.find(x => String(x.id) === String(id))
    setForm(f => ({ ...f, class_id: id, class_name: c?.class_name || '', section_name: '' }))
  }

  const onEdit = (r) => {
    const c = classes.find(x => x.class_name === r.class_name)
    setForm({ exam_date: r.exam_date, class_id: c?.id || '', class_name: r.class_name, section_name: r.section_name || '', subject: r.subject, test: r.test, syllabus: r.syllabus || '' })
    setEditingId(r.id)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const onSubmit = (e) => {
    e.preventDefault()
    if (!form.exam_date || !form.class_name || !form.subject || !form.test) { toast.error('Date, Class, Subject and Test are required'); return }
    const { class_id, ...payload } = form
    saveMut.mutate(payload)
  }

  const onDelete = async (id) => { if (await confirmDelete('This date sheet record will be permanently deleted.')) delMut.mutate(id) }

  const classNames = useMemo(() => classes.map(c => c.class_name), [classes])

  return (
    <div className="space-y-6">
      <div className="page-header">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-green-50 flex items-center justify-center text-green-600"><CalendarDays size={20} /></div>
          <div>
            <h1 className="page-title">Date Sheet</h1>
            <p className="page-sub">Create and manage exam date sheets</p>
          </div>
        </div>
      </div>

      {/* Form */}
      <div className="card p-5 border-l-4 border-l-green-600">
        <h2 className="section-title">{editingId ? 'Edit Date Sheet' : 'Add Date Sheet'}</h2>
        <form onSubmit={onSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <div>
              <label className="form-label">Date *</label>
              <input type="date" className="form-input" value={form.exam_date} onChange={e => setForm(f => ({ ...f, exam_date: e.target.value }))} required />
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
                <option value="">All / Select</option>
                {sections.map(s => <option key={s.id} value={s.section_name}>{s.section_name}</option>)}
              </select>
            </div>
            <div>
              <label className="form-label">Subject *</label>
              <select className="form-select" value={form.subject} onChange={e => setForm(f => ({ ...f, subject: e.target.value }))} required>
                <option value="">Select Subject</option>
                {subjects.map(s => <option key={s.id} value={s.name}>{s.name}</option>)}
              </select>
            </div>
            <div>
              <label className="form-label">Test / Exam *</label>
              <select className="form-select" value={form.test} onChange={e => setForm(f => ({ ...f, test: e.target.value }))} required>
                <option value="">Select Test</option>
                {tests.map(t => <option key={t.id} value={t.name}>{t.name}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className="form-label">Syllabus</label>
            <textarea className="form-input" rows={3} value={form.syllabus} onChange={e => setForm(f => ({ ...f, syllabus: e.target.value }))} placeholder="Chapters / topics covered in this exam..." />
          </div>
          <div className="flex gap-3">
            <button type="submit" disabled={saveMut.isPending} className="btn-primary"><Save size={16} /> {saveMut.isPending ? 'Saving...' : editingId ? 'Update' : 'Save'}</button>
            {editingId && <button type="button" onClick={reset} className="btn-secondary"><X size={16} /> Cancel</button>}
          </div>
        </form>
      </div>

      {/* Filters */}
      <div className="card p-4 flex flex-wrap gap-3 items-center">
        <div className="relative flex-1 min-w-[200px]">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input className="form-input pl-9" placeholder="Search subject, test, syllabus..." value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <select className="form-select max-w-[200px]" value={filterClass} onChange={e => setFilterClass(e.target.value)}>
          <option value="">All Classes</option>
          {classNames.map(n => <option key={n} value={n}>{n}</option>)}
        </select>
      </div>

      {/* Table */}
      <div className="table-container">
        <table className="data-table">
          <thead>
            <tr><th>Date</th><th>Class</th><th>Section</th><th>Subject</th><th>Test</th><th>Syllabus</th><th className="text-center">Actions</th></tr>
          </thead>
          <tbody>
            {isLoading && <tr><td colSpan={7} className="text-center py-8 text-gray-400">Loading...</td></tr>}
            {!isLoading && rows.length === 0 && <tr><td colSpan={7} className="text-center py-8 text-gray-400">No date sheet records found.</td></tr>}
            {rows.map(r => (
              <tr key={r.id}>
                <td className="whitespace-nowrap">{fmtDate(r.exam_date)}</td>
                <td className="font-medium">{r.class_name}</td>
                <td>{r.section_name || '—'}</td>
                <td>{r.subject}</td>
                <td>{r.test}</td>
                <td className="max-w-[280px] truncate" title={r.syllabus}>{r.syllabus || '—'}</td>
                <td className="text-center">
                  <div className="flex items-center justify-center gap-1">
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
