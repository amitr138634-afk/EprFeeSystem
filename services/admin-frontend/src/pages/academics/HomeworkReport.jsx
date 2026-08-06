import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ClipboardList, Search, Eye, Paperclip, Link2, X, RefreshCw, Users } from 'lucide-react'
import { academicsApi, studentApi } from '../../services/api'

const listOf = (r) => r.data.results || r.data || []
const today = () => new Date().toISOString().split('T')[0]
const fmtDate = (d) => { if (!d) return '—'; const p = String(d).split('-'); return p.length === 3 ? `${p[2]}-${p[1]}-${p[0]}` : d }

export default function HomeworkReport() {
  const [filters, setFilters] = useState({ date: '', classId: '', className: '', sectionId: '', sectionName: '' })
  const [applied, setApplied] = useState(null)   // applied filter object (triggers query)
  const [viewing, setViewing] = useState(null)

  const { data: classes = [] } = useQuery({ queryKey: ['hwr-classes'], queryFn: () => studentApi.classMasters().then(listOf) })
  const { data: sections = [] } = useQuery({
    queryKey: ['hwr-sections', filters.classId],
    queryFn: () => studentApi.sectionMasters({ class_id: filters.classId }).then(listOf),
    enabled: !!filters.classId,
  })

  const { data: rows = [], isFetching } = useQuery({
    queryKey: ['homework-report', applied],
    queryFn: () => academicsApi.homeworkList({
      date: applied.date || undefined,
      class_id: applied.classId || undefined,
      section_id: applied.sectionId || undefined,
    }).then(listOf),
    enabled: !!applied,
  })

  const selectClass = (id) => {
    const c = classes.find(x => String(x.id) === String(id))
    setFilters(f => ({ ...f, classId: id, className: c?.class_name || '', sectionId: '', sectionName: '' }))
  }
  const selectSection = (id) => {
    const s = sections.find(x => String(x.id) === String(id))
    setFilters(f => ({ ...f, sectionId: id, sectionName: s?.section_name || '' }))
  }

  const getData = () => setApplied({ ...filters })

  return (
    <div className="space-y-6">
      <div className="page-header">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-green-50 flex items-center justify-center text-green-600"><ClipboardList size={20} /></div>
          <div>
            <h1 className="page-title">Homework Report</h1>
            <p className="page-sub">View, edit and manage assigned homework</p>
          </div>
        </div>
      </div>

      <div className="card p-5">
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 items-end">
          <div>
            <label className="form-label">Date</label>
            <input type="date" className="form-input" value={filters.date} onChange={e => setFilters(f => ({ ...f, date: e.target.value }))} />
          </div>
          <div>
            <label className="form-label">Class</label>
            <select className="form-select" value={filters.classId} onChange={e => selectClass(e.target.value)}>
              <option value="">All Classes</option>
              {classes.map(c => <option key={c.id} value={c.id}>{c.class_name}</option>)}
            </select>
          </div>
          <div>
            <label className="form-label">Section</label>
            <select className="form-select" value={filters.sectionId} onChange={e => selectSection(e.target.value)} disabled={!filters.classId}>
              <option value="">All Sections</option>
              {sections.map(s => <option key={s.id} value={s.id}>{s.section_name}</option>)}
            </select>
          </div>
          <div>
            <button onClick={getData} disabled={isFetching} className="btn-primary w-full justify-center">
              {isFetching ? <RefreshCw size={16} className="animate-spin" /> : <Search size={16} />} Get Data
            </button>
          </div>
        </div>
      </div>

      <div className="table-container">
        <table className="data-table">
          <thead>
            <tr><th>Date</th><th>Class</th><th>Section</th><th>Subject</th><th>Description</th><th>File</th><th>Link</th><th className="text-center">Students</th><th className="text-center">Actions</th></tr>
          </thead>
          <tbody>
            {!applied && <tr><td colSpan={9} className="text-center py-8 text-gray-400">Select filters and click "Get Data".</td></tr>}
            {applied && isFetching && <tr><td colSpan={9} className="text-center py-8 text-gray-400">Loading...</td></tr>}
            {applied && !isFetching && rows.length === 0 && <tr><td colSpan={9} className="text-center py-8 text-gray-400">No homework found.</td></tr>}
            {rows.map(hw => (
              <tr key={hw.id}>
                <td className="whitespace-nowrap">{fmtDate(hw.homework_date)}</td>
                <td className="font-medium">{hw.class_display}</td>
                <td>{hw.section_display || '—'}</td>
                <td className="font-medium">{hw.subject_display}</td>
                <td className="max-w-[220px] truncate" title={hw.description}>{hw.description || '—'}</td>
                <td>{hw.file_url ? <a href={hw.file_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-green-700 hover:underline text-xs"><Paperclip size={13} /> View</a> : <span className="text-gray-300">—</span>}</td>
                <td>{hw.link ? <a href={hw.link} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-blue-600 hover:underline text-xs"><Link2 size={13} /> Open</a> : <span className="text-gray-300">—</span>}</td>
                <td className="text-center"><span className="badge badge-green">{hw.assigned_count}</span></td>
                <td className="text-center">
                  <button onClick={() => setViewing(hw)} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold text-green-700 bg-green-50 hover:bg-green-100" title="View"><Eye size={13} /> View</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* View modal */}
      {viewing && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setViewing(null)}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
              <h3 className="text-base font-bold text-gray-900">{viewing.subject_display} — {viewing.class_display}-{viewing.section_display}</h3>
              <button onClick={() => setViewing(null)} className="p-2 rounded-lg hover:bg-gray-100 text-gray-400"><X size={18} /></button>
            </div>
            <div className="px-6 py-5 space-y-4">
              <div><p className="text-xs font-semibold text-gray-400 uppercase">Date</p><p className="text-sm text-gray-800">{fmtDate(viewing.homework_date)}</p></div>
              <div><p className="text-xs font-semibold text-gray-400 uppercase">Description</p><p className="text-sm text-gray-800 whitespace-pre-wrap">{viewing.description || '—'}</p></div>
              <div className="flex gap-4">
                {viewing.file_url && <a href={viewing.file_url} target="_blank" rel="noreferrer" className="btn-secondary text-xs"><Paperclip size={14} /> File</a>}
                {viewing.link && <a href={viewing.link} target="_blank" rel="noreferrer" className="btn-secondary text-xs"><Link2 size={14} /> Open Link</a>}
              </div>
              <div>
                <p className="text-xs font-semibold text-gray-400 uppercase flex items-center gap-1 mb-2"><Users size={12} /> Assigned Students ({viewing.assigned_count})</p>
                <div className="max-h-52 overflow-y-auto border border-gray-100 rounded-lg divide-y divide-gray-50">
                  {(viewing.assigned_students || []).map(s => (
                    <div key={s.id} className="flex items-center justify-between px-3 py-1.5 text-sm">
                      <span className="text-gray-800">{s.student_name}</span>
                      <span className="text-xs text-gray-400">{s.admission_no}</span>
                    </div>
                  ))}
                  {(!viewing.assigned_students || viewing.assigned_students.length === 0) && <p className="px-3 py-2 text-sm text-gray-400">No students.</p>}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  )
}
