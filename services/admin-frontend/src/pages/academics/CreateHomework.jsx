import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { BookOpen, Search, Save, Paperclip, Link2, Users, RefreshCw, Edit, Trash2, X, ClipboardList } from 'lucide-react'
import toast from 'react-hot-toast'
import { academicsApi, studentApi } from '../../services/api'
import { confirmDelete } from '../../utils/confirmDelete'

const listOf = (r) => r.data.results || r.data || []
const today = () => new Date().toISOString().split('T')[0]
const fmtDate = (d) => { if (!d) return '—'; const p = String(d).split('-'); return p.length === 3 ? `${p[2]}-${p[1]}-${p[0]}` : d }

export default function CreateHomework() {
  const [filters, setFilters] = useState({ date: today(), classId: '', className: '', sectionId: '', sectionName: '' })
  const [loaded, setLoaded] = useState(false)
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [rows, setRows] = useState([])          // [{ id (subject_id), name, description, link, file }]
  const [students, setStudents] = useState([])  // [{ id, student_name, admission_no }]
  const [selected, setSelected] = useState(new Set())

  const { data: classes = [] } = useQuery({ queryKey: ['hw-classes'], queryFn: () => studentApi.classMasters().then(listOf) })
  const { data: sections = [] } = useQuery({
    queryKey: ['hw-sections', filters.classId],
    queryFn: () => studentApi.sectionMasters({ class_id: filters.classId }).then(listOf),
    enabled: !!filters.classId,
  })

  // Existing homework for the selected class/section/date — manage (edit/delete) here.
  const { data: existing = [], refetch: refetchExisting } = useQuery({
    queryKey: ['hw-existing', filters.date, filters.classId, filters.sectionId],
    queryFn: () => academicsApi.homeworkList({
      date: filters.date || undefined,
      class_id: filters.classId || undefined,
      section_id: filters.sectionId || undefined,
    }).then(listOf),
    enabled: !!filters.classId,
  })

  const [editing, setEditing] = useState(null)
  const [editForm, setEditForm] = useState({ description: '', link: '' })
  const [editFile, setEditFile] = useState(null)
  const [savingEdit, setSavingEdit] = useState(false)

  const openEdit = (hw) => { setEditing(hw); setEditForm({ description: hw.description || '', link: hw.link || '' }); setEditFile(null) }
  const saveEdit = async () => {
    setSavingEdit(true)
    try {
      const fd = new FormData()
      fd.append('description', editForm.description || '')
      fd.append('link', editForm.link || '')
      if (editFile) fd.append('file', editFile)
      await academicsApi.updateHomework(editing.id, fd)
      toast.success('Homework updated'); setEditing(null); refetchExisting()
    } catch (e) { toast.error(e.response?.data?.detail || 'Failed to update') } finally { setSavingEdit(false) }
  }
  const onDelete = async (hw) => {
    if (!(await confirmDelete(`Delete homework for ${hw.subject_display} (${fmtDate(hw.homework_date)})?`))) return
    try { await academicsApi.deleteHomework(hw.id); toast.success('Deleted'); refetchExisting() }
    catch { toast.error('Failed to delete') }
  }

  const selectClass = (id) => {
    const c = classes.find(x => String(x.id) === String(id))
    setFilters(f => ({ ...f, classId: id, className: c?.class_name || '', sectionId: '', sectionName: '' }))
    setLoaded(false)
  }
  const selectSection = (id) => {
    const s = sections.find(x => String(x.id) === String(id))
    setFilters(f => ({ ...f, sectionId: id, sectionName: s?.section_name || '' }))
    setLoaded(false)
  }

  const getData = async () => {
    if (!filters.date || !filters.classId || !filters.sectionId) { toast.error('Select Date, Class and Section'); return }
    setLoading(true)
    try {
      const [subjRes, stuRes] = await Promise.all([
        academicsApi.homeworkSubjects({ class_id: filters.classId, section_id: filters.sectionId }),
        academicsApi.homeworkStudents({ class_id: filters.classId, section_name: filters.sectionName }),
      ])
      const subs = listOf(subjRes)
      const stus = listOf(stuRes)
      setRows(subs.map(s => ({ id: s.id, name: s.name, description: '', link: '', file: null })))
      setStudents(stus)
      setSelected(new Set(stus.map(s => s.id)))  // default: all selected
      setLoaded(true)
      if (subs.length === 0) toast('No subjects found for this class/section in the timetable.', { icon: 'ℹ️' })
    } catch (e) {
      toast.error(e.response?.data?.detail || 'Failed to load data')
    } finally {
      setLoading(false)
    }
  }

  const setRow = (i, key, val) => setRows(rs => rs.map((r, idx) => idx === i ? { ...r, [key]: val } : r))

  const toggleStudent = (id) => setSelected(prev => {
    const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n
  })
  const allSelected = students.length > 0 && students.every(s => selected.has(s.id))
  const toggleAll = () => setSelected(allSelected ? new Set() : new Set(students.map(s => s.id)))

  const onSave = async () => {
    const filled = rows.filter(r => r.description.trim() || r.link.trim() || r.file)
    if (filled.length === 0) { toast.error('Add homework (description / file / link) for at least one subject'); return }
    if (selected.size === 0) { toast.error('Select at least one student'); return }

    const fd = new FormData()
    fd.append('homework_date', filters.date)
    fd.append('class_name', filters.className)
    fd.append('section_name', filters.sectionName)
    const chosen = students.filter(s => selected.has(s.id))
      .map(s => ({ id: s.id, student_name: s.student_name, admission_no: s.admission_no }))
    fd.append('student_ids', JSON.stringify(chosen))
    // subjects (index-aligned with file_<i>)
    fd.append('subjects', JSON.stringify(rows.map(r => ({ subject_id: r.id, description: r.description, link: r.link }))))
    rows.forEach((r, i) => { if (r.file) fd.append(`file_${i}`, r.file) })

    setSaving(true)
    try {
      const { data } = await academicsApi.createHomework(fd)
      toast.success(data.detail || 'Homework saved')
      setLoaded(false); setRows([]); setStudents([]); setSelected(new Set())
      refetchExisting()
    } catch (e) {
      toast.error(e.response?.data?.detail || 'Failed to save homework')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="page-header">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-green-50 flex items-center justify-center text-green-600"><BookOpen size={20} /></div>
          <div>
            <h1 className="page-title">Create Homework</h1>
            <p className="page-sub">Assign homework subject-wise to selected students</p>
          </div>
        </div>
      </div>

      {/* Selection bar */}
      <div className="card p-5">
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 items-end">
          <div>
            <label className="form-label">Date *</label>
            <input type="date" className="form-input" value={filters.date} onChange={e => { setFilters(f => ({ ...f, date: e.target.value })); setLoaded(false) }} />
          </div>
          <div>
            <label className="form-label">Class *</label>
            <select className="form-select" value={filters.classId} onChange={e => selectClass(e.target.value)}>
              <option value="">Select Class</option>
              {classes.map(c => <option key={c.id} value={c.id}>{c.class_name}</option>)}
            </select>
          </div>
          <div>
            <label className="form-label">Section *</label>
            <select className="form-select" value={filters.sectionId} onChange={e => selectSection(e.target.value)} disabled={!filters.classId}>
              <option value="">Select Section</option>
              {sections.map(s => <option key={s.id} value={s.id}>{s.section_name}</option>)}
            </select>
          </div>
          <div>
            <button onClick={getData} disabled={loading} className="btn-primary w-full justify-center">
              {loading ? <RefreshCw size={16} className="animate-spin" /> : <Search size={16} />} Get Data
            </button>
          </div>
        </div>
      </div>

      {loaded && (
        <>
          {/* Subjects */}
          <div className="card p-5">
            <h2 className="section-title flex items-center gap-2"><BookOpen size={16} className="text-gray-400" /> Subjects ({rows.length})</h2>
            {rows.length === 0 ? (
              <p className="text-sm text-gray-400 py-4">No subjects in the timetable for this class &amp; section.</p>
            ) : (
              <div className="space-y-4">
                {rows.map((r, i) => (
                  <div key={r.name + i} className="border border-gray-200 rounded-xl p-4">
                    <p className="font-semibold text-gray-800 mb-3">{r.name}</p>
                    <div className="space-y-3">
                      <textarea className="form-input" rows={2} placeholder={`Homework for ${r.name}...`} value={r.description} onChange={e => setRow(i, 'description', e.target.value)} />
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="form-label flex items-center gap-1"><Paperclip size={12} /> File</label>
                          <input type="file" className="form-input" onChange={e => setRow(i, 'file', e.target.files?.[0] || null)} />
                        </div>
                        <div>
                          <label className="form-label flex items-center gap-1"><Link2 size={12} /> Link (YouTube / Drive)</label>
                          <input className="form-input" placeholder="https://..." value={r.link} onChange={e => setRow(i, 'link', e.target.value)} />
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Students */}
          <div className="card p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="section-title mb-0 flex items-center gap-2"><Users size={16} className="text-gray-400" /> Students ({selected.size}/{students.length} selected)</h2>
              {students.length > 0 && (
                <label className="flex items-center gap-2 text-sm font-medium text-gray-700 cursor-pointer select-none">
                  <input type="checkbox" className="w-4 h-4 accent-green-600" checked={allSelected} onChange={toggleAll} /> Select All
                </label>
              )}
            </div>
            {students.length === 0 ? (
              <p className="text-sm text-gray-400 py-4">No students found for this class &amp; section.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {students.map(s => (
                  <label key={s.id} className={`flex items-center gap-2.5 p-2.5 rounded-lg border cursor-pointer transition-colors ${selected.has(s.id) ? 'bg-green-50 border-green-300' : 'bg-white border-gray-200 hover:border-green-200'}`}>
                    <input type="checkbox" className="w-4 h-4 accent-green-600" checked={selected.has(s.id)} onChange={() => toggleStudent(s.id)} />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-gray-800 truncate">{s.student_name}</p>
                      <p className="text-xs text-gray-400">{s.admission_no}</p>
                    </div>
                  </label>
                ))}
              </div>
            )}
          </div>

          <div className="flex justify-end">
            <button onClick={onSave} disabled={saving} className="btn-primary">
              {saving ? <><RefreshCw size={16} className="animate-spin" /> Saving...</> : <><Save size={16} /> Save Homework</>}
            </button>
          </div>
        </>
      )}

      {/* Existing homework for the selected class/section/date — edit / delete */}
      {filters.className && (
        <div className="table-container">
          <div className="px-4 py-3 border-b border-gray-100 flex items-center gap-2">
            <ClipboardList size={16} className="text-gray-400" />
            <h2 className="text-sm font-bold text-gray-900">
              Existing Homework — {filters.className}{filters.sectionName ? `-${filters.sectionName}` : ''} · {fmtDate(filters.date)}
            </h2>
          </div>
          <table className="data-table">
            <thead>
              <tr><th>Subject</th><th>Description</th><th>File</th><th>Link</th><th className="text-center">Students</th><th className="text-center">Actions</th></tr>
            </thead>
            <tbody>
              {existing.length === 0 && <tr><td colSpan={6} className="text-center py-6 text-gray-400">No homework for this selection.</td></tr>}
              {existing.map(hw => (
                <tr key={hw.id}>
                  <td className="font-medium">{hw.subject_display}</td>
                  <td className="max-w-[240px] truncate" title={hw.description}>{hw.description || '—'}</td>
                  <td>{hw.file_url ? <a href={hw.file_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-green-700 hover:underline text-xs"><Paperclip size={13} /> View</a> : <span className="text-gray-300">—</span>}</td>
                  <td>{hw.link ? <a href={hw.link} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-blue-600 hover:underline text-xs"><Link2 size={13} /> Open</a> : <span className="text-gray-300">—</span>}</td>
                  <td className="text-center"><span className="badge badge-green">{hw.assigned_count}</span></td>
                  <td className="text-center">
                    <div className="flex items-center justify-center gap-1">
                      <button onClick={() => openEdit(hw)} className="p-1.5 hover:bg-blue-50 rounded text-blue-600" title="Edit"><Edit size={14} /></button>
                      <button onClick={() => onDelete(hw)} className="p-1.5 hover:bg-red-50 rounded text-red-500" title="Delete"><Trash2 size={14} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Edit modal */}
      {editing && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setEditing(null)}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
              <h3 className="text-base font-bold text-gray-900">Edit Homework — {editing.subject_display}</h3>
              <button onClick={() => setEditing(null)} className="p-2 rounded-lg hover:bg-gray-100 text-gray-400"><X size={18} /></button>
            </div>
            <div className="px-6 py-5 space-y-4">
              <div>
                <label className="form-label">Description</label>
                <textarea className="form-input" rows={3} value={editForm.description} onChange={e => setEditForm(f => ({ ...f, description: e.target.value }))} />
              </div>
              <div>
                <label className="form-label flex items-center gap-1"><Link2 size={12} /> Link</label>
                <input className="form-input" value={editForm.link} onChange={e => setEditForm(f => ({ ...f, link: e.target.value }))} placeholder="https://..." />
              </div>
              <div>
                <label className="form-label flex items-center gap-1"><Paperclip size={12} /> Replace File</label>
                <input type="file" className="form-input" onChange={e => setEditFile(e.target.files?.[0] || null)} />
                {editing.file_url && !editFile && <p className="text-xs text-gray-400 mt-1">Leave empty to keep the current file.</p>}
              </div>
            </div>
            <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-gray-100">
              <button onClick={() => setEditing(null)} className="btn-secondary">Cancel</button>
              <button onClick={saveEdit} disabled={savingEdit} className="btn-primary">
                {savingEdit ? <><RefreshCw size={14} className="animate-spin" /> Saving...</> : <><Save size={14} /> Update</>}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
