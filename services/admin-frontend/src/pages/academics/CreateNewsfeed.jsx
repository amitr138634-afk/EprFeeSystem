import { useState, useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Newspaper, Image as ImageIcon, Film, FileText, X, Save, RefreshCw, CheckSquare, Square } from 'lucide-react'
import toast from 'react-hot-toast'
import { academicsApi } from '../../services/api'

const listOf = (r) => r.data.results || r.data || []

const fileKind = (file) => {
  if (file.type.startsWith('image/')) return 'image'
  if (file.type.startsWith('video/')) return 'video'
  return 'document'
}

const KindIcon = { image: ImageIcon, video: Film, document: FileText }

export default function CreateNewsfeed() {
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [postStatus, setPostStatus] = useState('published')
  // Set of "classId:sectionId" strings, sectionId 'all' = whole class.
  const [selectedKeys, setSelectedKeys] = useState(new Set())
  const [files, setFiles] = useState([]) // [{ file, previewUrl, kind }]
  const [saving, setSaving] = useState(false)

  const { data: classSections = [] } = useQuery({
    queryKey: ['newsfeed-class-sections'],
    queryFn: () => academicsApi.newsfeedClassSections().then(listOf),
  })

  const toggleWholeClass = (classId) => {
    setSelectedKeys(prev => {
      const next = new Set(prev)
      const key = `${classId}:all`
      const cls = classSections.find(c => c.class_id === classId)
      if (next.has(key)) {
        next.delete(key)
      } else {
        next.add(key)
        // Whole class supersedes any individually-picked sections of this class.
        cls?.sections.forEach(s => next.delete(`${classId}:${s.section_id}`))
      }
      return next
    })
  }

  const toggleSection = (classId, sectionId) => {
    setSelectedKeys(prev => {
      const next = new Set(prev)
      const key = `${classId}:${sectionId}`
      if (next.has(key)) {
        next.delete(key)
      } else {
        next.add(key)
        next.delete(`${classId}:all`) // a specific section overrides "whole class"
      }
      return next
    })
  }

  // "Select All" picks every class as a whole-class target in one go
  // (clears any individually-picked sections, same as toggling a single
  // class's "Whole Class" checkbox) — checked state reflects whether every
  // class currently has its whole-class box ticked.
  const allWholeClassSelected = classSections.length > 0 && classSections.every(c => selectedKeys.has(`${c.class_id}:all`))
  const toggleSelectAll = () => {
    setSelectedKeys(allWholeClassSelected ? new Set() : new Set(classSections.map(c => `${c.class_id}:all`)))
  }

  const selectedCount = selectedKeys.size

  const onPickFiles = (e) => {
    const picked = Array.from(e.target.files || [])
    const withPreview = picked.map(file => ({
      file,
      kind: fileKind(file),
      previewUrl: file.type.startsWith('image/') || file.type.startsWith('video/') ? URL.createObjectURL(file) : null,
    }))
    setFiles(prev => [...prev, ...withPreview])
    e.target.value = '' // allow re-picking the same file after removal
  }
  const removeFile = (idx) => setFiles(prev => prev.filter((_, i) => i !== idx))

  const targets = useMemo(() => {
    return Array.from(selectedKeys).map(key => {
      const [classId, sectionPart] = key.split(':')
      return { class_id: Number(classId), section_id: sectionPart === 'all' ? null : Number(sectionPart) }
    })
  }, [selectedKeys])

  const resetForm = () => {
    setTitle(''); setDescription(''); setPostStatus('published')
    setSelectedKeys(new Set())
    files.forEach(f => f.previewUrl && URL.revokeObjectURL(f.previewUrl))
    setFiles([])
  }

  const onSave = async () => {
    if (!title.trim()) { toast.error('Title is required'); return }
    if (targets.length === 0) { toast.error('Select at least one class/section'); return }

    const fd = new FormData()
    fd.append('title', title.trim())
    fd.append('description', description.trim())
    fd.append('status', postStatus)
    fd.append('targets', JSON.stringify(targets))
    files.forEach(f => fd.append('attachments', f.file))

    setSaving(true)
    try {
      await academicsApi.createNewsfeed(fd)
      toast.success('Newsfeed posted')
      resetForm()
    } catch (e) {
      toast.error(e.response?.data?.detail || 'Failed to post newsfeed')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="page-header">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-purple-50 flex items-center justify-center text-purple-600"><Newspaper size={20} /></div>
          <div>
            <h1 className="page-title">Create Newsfeed</h1>
            <p className="page-sub">Post an update with photos, videos or documents to selected classes/sections</p>
          </div>
        </div>
      </div>

      <div className="card p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="sm:col-span-2">
            <label className="form-label">Title *</label>
            <input className="form-input" value={title} onChange={e => setTitle(e.target.value)} placeholder="e.g. Annual Sports Day" />
          </div>
          <div>
            <label className="form-label">Status</label>
            <select className="form-select" value={postStatus} onChange={e => setPostStatus(e.target.value)}>
              <option value="published">Published</option>
              <option value="draft">Draft</option>
            </select>
          </div>
        </div>
        <div>
          <label className="form-label">Description</label>
          <textarea className="form-input" rows={4} value={description} onChange={e => setDescription(e.target.value)} placeholder="Details..." />
        </div>
      </div>

      {/* Class / Section multi-select */}
      <div className="card p-5">
        <div className="flex items-center justify-between mb-3">
          <h2 className="section-title mb-0">Target Classes / Sections ({selectedCount} selected)</h2>
          {classSections.length > 0 && (
            <label className="flex items-center gap-2 cursor-pointer select-none">
              {allWholeClassSelected ? <CheckSquare size={16} className="text-purple-600" /> : <Square size={16} className="text-gray-400" />}
              <input type="checkbox" className="hidden" checked={allWholeClassSelected} onChange={toggleSelectAll} />
              <span className="text-sm font-semibold text-gray-700">Select All</span>
            </label>
          )}
        </div>
        {classSections.length === 0 ? (
          <p className="text-sm text-gray-400 py-4">No classes found.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {classSections.map(cls => {
              const wholeSelected = selectedKeys.has(`${cls.class_id}:all`)
              return (
                <div key={cls.class_id} className="border border-gray-200 rounded-xl p-3">
                  <label className="flex items-center gap-2 cursor-pointer select-none mb-2">
                    {wholeSelected ? <CheckSquare size={16} className="text-purple-600" /> : <Square size={16} className="text-gray-400" />}
                    <input type="checkbox" className="hidden" checked={wholeSelected} onChange={() => toggleWholeClass(cls.class_id)} />
                    <span className="font-semibold text-gray-800 text-sm">{cls.class_name} — Whole Class</span>
                  </label>
                  {cls.sections.length > 0 && (
                    <div className="flex flex-wrap gap-2 pl-1">
                      {cls.sections.map(sec => {
                        const checked = selectedKeys.has(`${cls.class_id}:${sec.section_id}`)
                        return (
                          <label
                            key={sec.section_id}
                            className={`text-xs px-2.5 py-1 rounded-lg border cursor-pointer ${checked ? 'bg-purple-50 border-purple-300 text-purple-700 font-semibold' : 'bg-white border-gray-200 text-gray-600'} ${wholeSelected ? 'opacity-40 pointer-events-none' : ''}`}
                          >
                            <input type="checkbox" className="hidden" checked={checked} disabled={wholeSelected} onChange={() => toggleSection(cls.class_id, sec.section_id)} />
                            {sec.section_name}
                          </label>
                        )
                      })}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Attachments */}
      <div className="card p-5">
        <h2 className="section-title">Attachments</h2>
        <input type="file" multiple accept="image/*,video/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt" className="form-input" onChange={onPickFiles} />
        {files.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 mt-4">
            {files.map((f, i) => {
              const Icon = KindIcon[f.kind]
              return (
                <div key={i} className="relative border border-gray-200 rounded-xl overflow-hidden">
                  <button onClick={() => removeFile(i)} className="absolute top-1 right-1 z-10 bg-white/90 rounded-full p-1 text-gray-500 hover:text-red-600 shadow">
                    <X size={14} />
                  </button>
                  {f.kind === 'image' && <img src={f.previewUrl} alt={f.file.name} className="w-full h-28 object-cover" />}
                  {f.kind === 'video' && <video src={f.previewUrl} className="w-full h-28 object-cover" muted controls />}
                  {f.kind === 'document' && (
                    <div className="w-full h-28 flex items-center justify-center bg-gray-50">
                      <Icon size={32} className="text-gray-400" />
                    </div>
                  )}
                  <p className="text-[11px] text-gray-600 px-2 py-1 truncate flex items-center gap-1">
                    <Icon size={12} className="shrink-0 text-gray-400" /> {f.file.name}
                  </p>
                </div>
              )
            })}
          </div>
        )}
      </div>

      <div className="flex justify-end">
        <button onClick={onSave} disabled={saving} className="btn-primary">
          {saving ? <><RefreshCw size={16} className="animate-spin" /> Posting...</> : <><Save size={16} /> Post Newsfeed</>}
        </button>
      </div>
    </div>
  )
}
