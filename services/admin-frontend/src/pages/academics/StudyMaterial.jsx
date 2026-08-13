import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  BookMarked, Layers, FileText, Plus, Edit, Trash2, Save, X, Search,
  Paperclip, Image as ImageIcon, Video, Eye,
} from 'lucide-react'
import toast from 'react-hot-toast'
import { academicsApi, studentApi } from '../../services/api'
import RichText from '../../components/common/RichText'
import { confirmDelete } from '../../utils/confirmDelete'

const listOf = (r) => r.data.results || r.data || []

/* ─────────── Chapters tab ─────────── */
function ChaptersTab({ classes }) {
  const qc = useQueryClient()
  const BLANK = { classId: '', className: '', subject: '', name: '' }
  const [form, setForm] = useState(BLANK)
  const [editId, setEditId] = useState(null)
  const [filter, setFilter] = useState({ search: '', className: '', subject: '' })

  const { data: subjects = [] } = useQuery({
    queryKey: ['sm-ch-subjects', form.classId],
    queryFn: () => academicsApi.homeworkSubjects({ class_id: form.classId }).then(listOf),
    enabled: !!form.classId,
  })
  const { data: rows = [], isLoading } = useQuery({
    queryKey: ['chapters', filter],
    queryFn: () => academicsApi.chapters({ search: filter.search || undefined, class_name: filter.className || undefined, subject: filter.subject || undefined }).then(listOf),
  })

  const reset = () => { setForm(BLANK); setEditId(null) }
  const saveMut = useMutation({
    mutationFn: (p) => editId ? academicsApi.updateChapter(editId, p) : academicsApi.createChapter(p),
    onSuccess: () => { qc.invalidateQueries(['chapters']); toast.success(editId ? 'Chapter updated' : 'Chapter added'); reset() },
    onError: (e) => toast.error(e.response?.data?.detail || Object.values(e.response?.data || {})?.[0] || 'Failed to save'),
  })
  const delMut = useMutation({
    mutationFn: (id) => academicsApi.deleteChapter(id),
    onSuccess: () => { qc.invalidateQueries(['chapters']); toast.success('Deleted') },
    onError: () => toast.error('Failed to delete'),
  })

  const selectClass = (id) => { const c = classes.find(x => String(x.id) === String(id)); setForm(f => ({ ...f, classId: id, className: c?.class_name || '', subject: '' })) }
  const onEdit = (r) => { const c = classes.find(x => x.class_name === r.class_name); setForm({ classId: c?.id || '', className: r.class_name, subject: r.subject, name: r.name }); setEditId(r.id); window.scrollTo({ top: 0, behavior: 'smooth' }) }
  const onSubmit = (e) => { e.preventDefault(); if (!form.className || !form.subject || !form.name.trim()) { toast.error('Class, Subject and Chapter Name are required'); return } saveMut.mutate({ class_name: form.className, subject: form.subject, name: form.name.trim() }) }
  const onDelete = async (id) => { if (await confirmDelete('This chapter and its study materials will be permanently removed.')) delMut.mutate(id) }

  return (
    <div className="space-y-6">
      <div className="card p-5 border-l-4 border-l-green-600">
        <h2 className="section-title">{editId ? 'Edit Chapter' : 'Add Chapter'}</h2>
        <form onSubmit={onSubmit} className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="form-label">Class *</label>
            <select className="form-select" value={form.classId} onChange={e => selectClass(e.target.value)} required>
              <option value="">Select Class</option>
              {classes.map(c => <option key={c.id} value={c.id}>{c.class_name}</option>)}
            </select>
          </div>
          <div>
            <label className="form-label">Subject *</label>
            <select className="form-select" value={form.subject} onChange={e => setForm(f => ({ ...f, subject: e.target.value }))} disabled={!form.classId} required>
              <option value="">Select Subject</option>
              {subjects.map(s => <option key={s.name} value={s.name}>{s.name}</option>)}
            </select>
          </div>
          <div>
            <label className="form-label">Chapter Name *</label>
            <input className="form-input" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="e.g. Chapter 1 - Integers" required />
          </div>
          <div className="sm:col-span-3 flex gap-3">
            <button type="submit" disabled={saveMut.isPending} className="btn-primary"><Save size={16} /> {editId ? 'Update' : 'Save'}</button>
            {editId && <button type="button" onClick={reset} className="btn-secondary"><X size={16} /> Cancel</button>}
          </div>
        </form>
      </div>

      <div className="card p-4 flex flex-wrap gap-3 items-center">
        <div className="relative flex-1 min-w-[200px]">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input className="form-input pl-9" placeholder="Search chapter / subject..." value={filter.search} onChange={e => setFilter(f => ({ ...f, search: e.target.value }))} />
        </div>
        <select className="form-select max-w-[180px]" value={filter.className} onChange={e => setFilter(f => ({ ...f, className: e.target.value }))}>
          <option value="">All Classes</option>
          {classes.map(c => <option key={c.id} value={c.class_name}>{c.class_name}</option>)}
        </select>
      </div>

      <div className="table-container">
        <table className="data-table">
          <thead><tr><th>Class</th><th>Subject</th><th>Chapter</th><th className="text-center">Materials</th><th className="text-center">Actions</th></tr></thead>
          <tbody>
            {isLoading && <tr><td colSpan={5} className="text-center py-8 text-gray-400">Loading...</td></tr>}
            {!isLoading && rows.length === 0 && <tr><td colSpan={5} className="text-center py-8 text-gray-400">No chapters found.</td></tr>}
            {rows.map(r => (
              <tr key={r.id}>
                <td className="font-medium">{r.class_name}</td>
                <td>{r.subject}</td>
                <td>{r.name}</td>
                <td className="text-center"><span className="badge badge-gray">{r.material_count}</span></td>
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

/* ─────────── Study Materials tab ─────────── */
function MaterialsTab({ classes }) {
  const qc = useQueryClient()
  const BLANK = { classId: '', className: '', subject: '', chapterId: '', title: '', description: '', content: '', video_link: '', notes: '', status: 'draft' }
  const [form, setForm] = useState(BLANK)
  const [pdf, setPdf] = useState(null)
  const [img, setImg] = useState(null)
  const [editId, setEditId] = useState(null)
  const [filter, setFilter] = useState({ search: '', className: '', status: '' })
  const [viewing, setViewing] = useState(null)

  const { data: subjects = [] } = useQuery({
    queryKey: ['sm-subjects', form.classId],
    queryFn: () => academicsApi.homeworkSubjects({ class_id: form.classId }).then(listOf),
    enabled: !!form.classId,
  })
  const { data: chapters = [] } = useQuery({
    queryKey: ['sm-chapters', form.className, form.subject],
    queryFn: () => academicsApi.chapters({ class_name: form.className, subject: form.subject }).then(listOf),
    enabled: !!(form.className && form.subject),
  })
  const { data: rows = [], isLoading } = useQuery({
    queryKey: ['study-materials', filter],
    queryFn: () => academicsApi.studyMaterials({ search: filter.search || undefined, class_name: filter.className || undefined, status: filter.status || undefined }).then(listOf),
  })

  const reset = () => { setForm(BLANK); setPdf(null); setImg(null); setEditId(null) }

  const buildFd = () => {
    const fd = new FormData()
    fd.append('chapter', form.chapterId)
    fd.append('title', form.title)
    fd.append('description', form.description || '')
    fd.append('content', form.content || '')
    fd.append('video_link', form.video_link || '')
    fd.append('notes', form.notes || '')
    fd.append('status', form.status)
    if (pdf) fd.append('pdf', pdf)
    if (img) fd.append('image', img)
    return fd
  }

  const saveMut = useMutation({
    mutationFn: () => editId ? academicsApi.updateStudyMaterial(editId, buildFd()) : academicsApi.createStudyMaterial(buildFd()),
    onSuccess: () => { qc.invalidateQueries(['study-materials']); toast.success(editId ? 'Study material updated' : 'Study material saved'); reset() },
    onError: (e) => toast.error(e.response?.data?.detail || Object.values(e.response?.data || {})?.[0] || 'Failed to save'),
  })
  const delMut = useMutation({
    mutationFn: (id) => academicsApi.deleteStudyMaterial(id),
    onSuccess: () => { qc.invalidateQueries(['study-materials']); toast.success('Deleted') },
    onError: () => toast.error('Failed to delete'),
  })

  const selectClass = (id) => { const c = classes.find(x => String(x.id) === String(id)); setForm(f => ({ ...f, classId: id, className: c?.class_name || '', subject: '', chapterId: '' })) }
  const selectSubject = (v) => setForm(f => ({ ...f, subject: v, chapterId: '' }))
  const onEdit = (r) => {
    const c = classes.find(x => x.class_name === r.class_name)
    setForm({ classId: c?.id || '', className: r.class_name, subject: r.subject, chapterId: String(r.chapter), title: r.title, description: r.description || '', content: r.content || '', video_link: r.video_link || '', notes: r.notes || '', status: r.status })
    setPdf(null); setImg(null); setEditId(r.id); window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  const onSubmit = (e) => { e.preventDefault(); if (!form.chapterId || !form.title.trim()) { toast.error('Class, Subject, Chapter and Title are required'); return } saveMut.mutate() }
  const onDelete = async (id) => { if (await confirmDelete('This study material will be permanently deleted.')) delMut.mutate(id) }

  return (
    <div className="space-y-6">
      <div className="card p-5 border-l-4 border-l-green-600">
        <h2 className="section-title">{editId ? 'Edit Study Material' : 'Add Study Material'}</h2>
        <form onSubmit={onSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="form-label">Class *</label>
              <select className="form-select" value={form.classId} onChange={e => selectClass(e.target.value)} required>
                <option value="">Select Class</option>
                {classes.map(c => <option key={c.id} value={c.id}>{c.class_name}</option>)}
              </select>
            </div>
            <div>
              <label className="form-label">Subject *</label>
              <select className="form-select" value={form.subject} onChange={e => selectSubject(e.target.value)} disabled={!form.classId} required>
                <option value="">Select Subject</option>
                {subjects.map(s => <option key={s.name} value={s.name}>{s.name}</option>)}
              </select>
            </div>
            <div>
              <label className="form-label">Chapter *</label>
              <select className="form-select" value={form.chapterId} onChange={e => setForm(f => ({ ...f, chapterId: e.target.value }))} disabled={!form.subject} required>
                <option value="">Select Chapter</option>
                {chapters.map(ch => <option key={ch.id} value={ch.id}>{ch.name}</option>)}
              </select>
              {form.subject && chapters.length === 0 && <p className="text-xs text-amber-600 mt-1">No chapters — add one in the Chapters tab first.</p>}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="form-label">Title *</label>
              <input className="form-input" value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} placeholder="Study material title" required />
            </div>
            <div>
              <label className="form-label">Status *</label>
              <select className="form-select" value={form.status} onChange={e => setForm(f => ({ ...f, status: e.target.value }))}>
                <option value="draft">Draft</option>
                <option value="published">Published</option>
              </select>
            </div>
          </div>

          <div>
            <label className="form-label">Description</label>
            <textarea className="form-input" rows={2} value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} placeholder="Short description..." />
          </div>

          <div>
            <label className="form-label">Rich Text Content</label>
            <RichText value={form.content} onChange={html => setForm(f => ({ ...f, content: html }))} placeholder="Detailed content — format with the toolbar..." />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="form-label flex items-center gap-1"><Paperclip size={12} /> PDF Upload</label>
              <input type="file" accept=".pdf" className="form-input" onChange={e => setPdf(e.target.files?.[0] || null)} />
            </div>
            <div>
              <label className="form-label flex items-center gap-1"><ImageIcon size={12} /> Image (optional)</label>
              <input type="file" accept="image/*" className="form-input" onChange={e => setImg(e.target.files?.[0] || null)} />
            </div>
            <div>
              <label className="form-label flex items-center gap-1"><Video size={12} /> Video Link (optional)</label>
              <input className="form-input" value={form.video_link} onChange={e => setForm(f => ({ ...f, video_link: e.target.value }))} placeholder="https://youtu.be/..." />
            </div>
          </div>

          <div>
            <label className="form-label">Notes (optional)</label>
            <textarea className="form-input" rows={2} value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} placeholder="Internal notes..." />
          </div>

          {editId && (!pdf || !img) && <p className="text-xs text-gray-400">Leave file fields empty to keep the existing PDF / image.</p>}

          <div className="flex gap-3">
            <button type="submit" disabled={saveMut.isPending} className="btn-primary"><Save size={16} /> {saveMut.isPending ? 'Saving...' : editId ? 'Update' : 'Save'}</button>
            {editId && <button type="button" onClick={reset} className="btn-secondary"><X size={16} /> Cancel</button>}
          </div>
        </form>
      </div>

      <div className="card p-4 flex flex-wrap gap-3 items-center">
        <div className="relative flex-1 min-w-[200px]">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input className="form-input pl-9" placeholder="Search title / description..." value={filter.search} onChange={e => setFilter(f => ({ ...f, search: e.target.value }))} />
        </div>
        <select className="form-select max-w-[160px]" value={filter.className} onChange={e => setFilter(f => ({ ...f, className: e.target.value }))}>
          <option value="">All Classes</option>
          {classes.map(c => <option key={c.id} value={c.class_name}>{c.class_name}</option>)}
        </select>
        <select className="form-select max-w-[150px]" value={filter.status} onChange={e => setFilter(f => ({ ...f, status: e.target.value }))}>
          <option value="">All Status</option>
          <option value="draft">Draft</option>
          <option value="published">Published</option>
        </select>
      </div>

      <div className="table-container">
        <table className="data-table">
          <thead><tr><th>Title</th><th>Class</th><th>Subject</th><th>Chapter</th><th className="text-center">Status</th><th>Files</th><th className="text-center">Actions</th></tr></thead>
          <tbody>
            {isLoading && <tr><td colSpan={7} className="text-center py-8 text-gray-400">Loading...</td></tr>}
            {!isLoading && rows.length === 0 && <tr><td colSpan={7} className="text-center py-8 text-gray-400">No study materials found.</td></tr>}
            {rows.map(r => (
              <tr key={r.id}>
                <td className="font-medium max-w-[220px] truncate" title={r.title}>{r.title}</td>
                <td>{r.class_name}</td>
                <td>{r.subject}</td>
                <td>{r.chapter_name}</td>
                <td className="text-center"><span className={`badge ${r.status === 'published' ? 'badge-green' : 'badge-gray'}`}>{r.status}</span></td>
                <td>
                  <div className="flex items-center gap-2">
                    {r.pdf_url && <a href={r.pdf_url} target="_blank" rel="noreferrer" title="PDF" className="text-green-700"><Paperclip size={14} /></a>}
                    {r.image_url && <a href={r.image_url} target="_blank" rel="noreferrer" title="Image" className="text-blue-600"><ImageIcon size={14} /></a>}
                    {r.video_link && <a href={r.video_link} target="_blank" rel="noreferrer" title="Video" className="text-red-500"><Video size={14} /></a>}
                    {!r.pdf_url && !r.image_url && !r.video_link && <span className="text-gray-300">—</span>}
                  </div>
                </td>
                <td className="text-center">
                  <div className="flex items-center justify-center gap-1">
                    <button onClick={() => setViewing(r)} className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-100 hover:text-green-700" title="View"><Eye size={14} /></button>
                    <button onClick={() => onEdit(r)} className="p-1.5 hover:bg-blue-50 rounded text-blue-600" title="Edit"><Edit size={14} /></button>
                    <button onClick={() => onDelete(r.id)} className="p-1.5 hover:bg-red-50 rounded text-red-500" title="Delete"><Trash2 size={14} /></button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {viewing && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setViewing(null)}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
              <div>
                <h3 className="text-base font-bold text-gray-900">{viewing.title}</h3>
                <p className="text-xs text-gray-400">{viewing.class_name} · {viewing.subject} · {viewing.chapter_name} · <span className="capitalize">{viewing.status}</span></p>
              </div>
              <button onClick={() => setViewing(null)} className="p-2 rounded-lg hover:bg-gray-100 text-gray-400"><X size={18} /></button>
            </div>
            <div className="px-6 py-5 space-y-4">
              {viewing.description && <div><p className="text-xs font-semibold text-gray-400 uppercase mb-1">Description</p><p className="text-sm text-gray-800">{viewing.description}</p></div>}
              {viewing.content && <div><p className="text-xs font-semibold text-gray-400 uppercase mb-1">Content</p><div className="prose-sm text-sm text-gray-800 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_a]:text-green-600 [&_a]:underline" dangerouslySetInnerHTML={{ __html: viewing.content }} /></div>}
              {viewing.notes && <div><p className="text-xs font-semibold text-gray-400 uppercase mb-1">Notes</p><p className="text-sm text-gray-600">{viewing.notes}</p></div>}
              <div className="flex flex-wrap gap-3 pt-2">
                {viewing.pdf_url && <a href={viewing.pdf_url} target="_blank" rel="noreferrer" className="btn-secondary text-xs"><Paperclip size={14} /> PDF</a>}
                {viewing.image_url && <a href={viewing.image_url} target="_blank" rel="noreferrer" className="btn-secondary text-xs"><ImageIcon size={14} /> Image</a>}
                {viewing.video_link && <a href={viewing.video_link} target="_blank" rel="noreferrer" className="btn-secondary text-xs"><Video size={14} /> Video</a>}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

/* ─────────── Page ─────────── */
export default function StudyMaterial() {
  const [tab, setTab] = useState('materials')
  const { data: classes = [] } = useQuery({ queryKey: ['sm-classes'], queryFn: () => studentApi.classMasters().then(listOf) })

  return (
    <div className="space-y-6">
      <div className="page-header">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-green-50 flex items-center justify-center text-green-600"><BookMarked size={20} /></div>
          <div>
            <h1 className="page-title">Study Material</h1>
            <p className="page-sub">Manage chapters and study materials by class &amp; subject</p>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-1 border-b border-gray-200">
        <button onClick={() => setTab('materials')} className={`px-4 py-2.5 text-sm font-medium border-b-2 -mb-px flex items-center gap-2 ${tab === 'materials' ? 'border-green-600 text-green-700' : 'border-transparent text-gray-500 hover:text-gray-800'}`}><FileText size={15} /> Study Materials</button>
        <button onClick={() => setTab('chapters')} className={`px-4 py-2.5 text-sm font-medium border-b-2 -mb-px flex items-center gap-2 ${tab === 'chapters' ? 'border-green-600 text-green-700' : 'border-transparent text-gray-500 hover:text-gray-800'}`}><Layers size={15} /> Chapters</button>
      </div>

      {tab === 'chapters' ? <ChaptersTab classes={classes} /> : <MaterialsTab classes={classes} />}
    </div>
  )
}
