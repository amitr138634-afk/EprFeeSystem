import { useState, useMemo, useRef, useEffect } from 'react'
import { useQuery } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import {
  UserCog, Filter, CheckSquare, Square, ChevronDown, Search,
  RefreshCw, Users, Columns, Eye,
} from 'lucide-react'
import { feeApi, masterApi } from '../../services/api'
import Dropdown from '../../components/common/Dropdown'

const listOf = r => r.data.results || r.data

/* Same field catalogue as Dynamic Report, minus the editable/read-only
 * distinction — nothing on this page is ever editable, only viewable. */
const ALL_FIELDS = [
  { key: 'admission_no',  label: 'Admission No.' },
  { key: 'roll_no',       label: 'Roll No.' },
  { key: 'student_name',  label: 'Student Name' },
  { key: 'father_name',   label: "Father's Name" },
  { key: 'mother_name',   label: "Mother's Name" },
  { key: 'father_mobile', label: "Father's Mobile" },
  { key: 'mother_mobile', label: "Mother's Mobile" },
  { key: 'father_email',  label: "Father's Email" },
  { key: 'mother_email',  label: "Mother's Email" },
  { key: 'date_of_birth', label: 'Date of Birth' },
  { key: 'gender',        label: 'Gender' },
  { key: 'blood_group',   label: 'Blood Group' },
  { key: 'house',         label: 'House' },
  { key: 'class_name',    label: 'Class' },
  { key: 'section',       label: 'Section' },
  { key: 'type',          label: 'Student Type' },
  { key: 'admission_date',label: 'Admission Date' },
  { key: 'is_shown',      label: 'Status' },
  { key: 'tc_issue',      label: 'TC Issued' },
  { key: 'session',       label: 'Session' },
]

const DEFAULT_FIELDS = [
  'admission_no', 'roll_no', 'student_name', 'father_name', 'father_mobile',
  'gender', 'class_name', 'section', 'is_shown',
]

/* ── Field multi-select picker ────────────────────────────────────── */
function FieldPicker({ selected, onChange }) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const ref = useRef(null)

  useEffect(() => {
    if (!open) return
    const onClick = e => { if (ref.current && !ref.current.contains(e.target)) setOpen(false) }
    document.addEventListener('mousedown', onClick)
    return () => document.removeEventListener('mousedown', onClick)
  }, [open])

  const filtered = ALL_FIELDS.filter(f => f.label.toLowerCase().includes(search.toLowerCase()))
  const isSelected = key => selected.includes(key)
  const toggle = key => onChange(isSelected(key) ? selected.filter(k => k !== key) : [...selected, key])
  const selectAll = () => onChange(ALL_FIELDS.map(f => f.key))
  const clearAll  = () => onChange([])

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen(v => !v)}
        className="form-select flex items-center justify-between gap-2 text-left"
      >
        <span className="flex items-center gap-2 truncate">
          <Columns size={15} className="text-gray-400 shrink-0" />
          <span>{selected.length === 0 ? 'Select fields…' : `${selected.length} field${selected.length > 1 ? 's' : ''} selected`}</span>
        </span>
        <ChevronDown size={14} className={`text-gray-400 transition-transform duration-150 shrink-0 ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className="absolute top-[calc(100%+6px)] left-0 z-50 w-80 bg-white dark:bg-slate-800 rounded-2xl border border-gray-200 dark:border-slate-700 shadow-[0_8px_30px_rgba(0,0,0,0.12)] dark:shadow-[0_8px_30px_rgba(0,0,0,0.5)] overflow-hidden">
          <div className="p-3 border-b border-gray-100 dark:border-slate-700">
            <div className="relative">
              <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                autoFocus
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Search fields…"
                className="w-full pl-8 pr-3 py-2 text-sm rounded-xl border border-gray-200 dark:border-slate-700 bg-gray-50 dark:bg-slate-900 text-gray-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
              />
            </div>
            <div className="flex gap-2 mt-2">
              <button type="button" onClick={selectAll} className="flex-1 py-1.5 text-xs font-medium text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-xl transition-colors">Select All</button>
              <button type="button" onClick={clearAll}  className="flex-1 py-1.5 text-xs font-medium text-gray-500 hover:bg-gray-100 dark:hover:bg-slate-700 rounded-xl transition-colors">Clear All</button>
            </div>
          </div>
          <div className="max-h-56 overflow-y-auto scrollbar-hide p-2">
            {filtered.map(f => (
              <label key={f.key} className="flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-gray-50 dark:hover:bg-slate-700 cursor-pointer transition-colors">
                <button type="button" onClick={() => toggle(f.key)} className="shrink-0">
                  {isSelected(f.key)
                    ? <CheckSquare size={16} className="text-blue-600" />
                    : <Square size={16} className="text-gray-300 dark:text-slate-600" />}
                </button>
                <span className="text-sm text-gray-700 dark:text-slate-300">{f.label}</span>
              </label>
            ))}
            {filtered.length === 0 && <p className="text-sm text-gray-400 text-center py-4">No fields match</p>}
          </div>
        </div>
      )}
    </div>
  )
}

/* ── Cell display formatting ──────────────────────────────────────── */
function displayValue(key, val, houses, bloodGroups) {
  if (val === null || val === undefined || val === '') return '—'
  if (key === 'gender') return { M: 'Male', F: 'Female', O: 'Other' }[val] || val
  if (key === 'is_shown') return { YES: 'Active', NO: 'Inactive' }[val] || val
  if (key === 'tc_issue') return { YES: 'Yes', NO: 'No' }[val] || val
  if (key === 'type')   return { new: 'New', old: 'Old' }[val] || val
  if (key === 'house')  return (houses || []).find(h => String(h.id) === String(val))?.house_name || String(val)
  if (key === 'blood_group') return (bloodGroups || []).find(b => String(b.id) === String(val))?.name || String(val)
  if (key === 'date_of_birth' || key === 'admission_date') {
    try { return new Date(val).toLocaleDateString('en-IN') } catch { return val }
  }
  return String(val)
}

/* ══════════════════════════════════════════════════════════════════ */
export default function StudentEditMaster() {
  const [className, setClassName]   = useState('')
  const [section, setSection]       = useState('')
  const [search, setSearch]         = useState('')
  const [selectedFields, setSelectedFields] = useState(DEFAULT_FIELDS)
  const [generated, setGenerated]   = useState(false)
  const [queryParams, setQueryParams] = useState(null)

  const { data: classes  = [] } = useQuery({ queryKey: ['classes-edit-master'],  queryFn: () => masterApi.classes().then(listOf) })
  const { data: sections = [] } = useQuery({ queryKey: ['sections-edit-master'], queryFn: () => masterApi.getSectionMaster().then(listOf) })
  const { data: houses = [] } = useQuery({ queryKey: ['houses-edit-master'], queryFn: () => masterApi.getHouseMaster().then(listOf) })
  const { data: bloodGroups = [] } = useQuery({ queryKey: ['blood-groups-edit-master'], queryFn: () => masterApi.getBloodGroupMaster().then(listOf) })

  // No session param — the backend (same endpoint Dynamic Report uses)
  // defaults to the active session on its own when none is passed.
  const { data: report, isLoading, isFetching } = useQuery({
    queryKey: ['student-edit-master-report', queryParams],
    queryFn:  () => feeApi.studentDynamicReport(queryParams).then(r => r.data),
    enabled:  !!queryParams,
  })

  const rows = report?.results || []
  const orderedCols = ALL_FIELDS.filter(f => selectedFields.includes(f.key))

  const filtered = useMemo(() => {
    if (!search.trim()) return rows
    const q = search.toLowerCase()
    return rows.filter(r => Object.values(r).some(v => String(v || '').toLowerCase().includes(q)))
  }, [rows, search])

  const handleGenerate = () => {
    if (!className) { toast.error('Please select a class'); return }
    if (selectedFields.length === 0) { toast.error('Please select at least one field'); return }
    setQueryParams({
      class_id: className,
      section_id: section || undefined,
      fields: ['id', ...selectedFields].join(','),
    })
    setGenerated(true)
  }

  return (
    <div className="space-y-5">
      <div className="page-header">
        <div className="flex items-center gap-3">
          <div className="page-icon"><UserCog size={20} /></div>
          <div>
            <h1 className="page-title">Student Edit Master</h1>
            <p className="page-sub">View student details by class, section and field — view only</p>
          </div>
        </div>
      </div>

      <div className="card p-5">
        <div className="flex items-center gap-2 mb-4">
          <Filter size={15} className="text-gray-400" />
          <h2 className="section-title mb-0">Filters</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-5">
          <div>
            <label className="form-label">Class *</label>
            <Dropdown
              value={className}
              onChange={v => { setClassName(v); setGenerated(false) }}
              options={[{ value: '', label: 'Select Class' }, ...classes.map(c => ({ value: c.id, label: c.class_name }))]}
            />
          </div>
          <div>
            <label className="form-label">Section</label>
            <Dropdown
              value={section}
              onChange={v => { setSection(v); setGenerated(false) }}
              options={[{ value: '', label: 'All Sections' }, ...sections.map(s => ({ value: s.id, label: s.section }))]}
            />
          </div>
          <div>
            <label className="form-label">Fields to View *</label>
            <FieldPicker selected={selectedFields} onChange={setSelectedFields} />
          </div>
        </div>

        {selectedFields.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mb-5">
            {ALL_FIELDS.filter(f => selectedFields.includes(f.key)).map(f => (
              <span key={f.key} className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-medium bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-400 border border-blue-100 dark:border-blue-800">
                {f.label}
              </span>
            ))}
          </div>
        )}

        <button onClick={handleGenerate} disabled={!className || selectedFields.length === 0} className="btn-primary">
          <RefreshCw size={15} className={isFetching ? 'animate-spin' : ''} />
          {generated ? 'Refresh' : 'View Students'}
        </button>
      </div>

      {generated && (
        <div className="card overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 dark:border-slate-800">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-blue-50 dark:bg-blue-900/20 text-blue-600 flex items-center justify-center">
                <Users size={15} />
              </div>
              <div>
                <p className="text-sm font-semibold text-gray-900 dark:text-white">
                  {isLoading ? 'Loading…' : `${filtered.length} Student${filtered.length !== 1 ? 's' : ''}`}
                </p>
                {className && <p className="text-[11px] text-gray-400 mt-0.5">Class {classes.find(c => String(c.id) === String(className))?.class_name}{section ? `-${sections.find(s => String(s.id) === String(section))?.section}` : ''}</p>}
              </div>
            </div>
            <div className="relative w-56">
              <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                value={search} onChange={e => setSearch(e.target.value)}
                placeholder="Quick search…"
                className="w-full pl-8 pr-3 py-2 text-xs rounded-xl border border-gray-200 dark:border-slate-700 bg-gray-50 dark:bg-slate-800 text-gray-700 dark:text-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
              />
            </div>
          </div>

          <div className="px-5 py-2 bg-gray-50 dark:bg-slate-800/40 border-b border-gray-100 dark:border-slate-800 text-[11px] text-gray-500 dark:text-slate-400 flex items-center gap-1.5">
            <Eye size={11} /> View only — this page does not edit or save any student data.
          </div>

          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th className="w-10 text-center">#</th>
                  {orderedCols.map(f => <th key={f.key} className="whitespace-nowrap">{f.label}</th>)}
                </tr>
              </thead>
              <tbody>
                {isLoading && <tr><td colSpan={orderedCols.length + 1} className="text-center py-8 text-gray-400">Loading...</td></tr>}
                {!isLoading && filtered.length === 0 && (
                  <tr><td colSpan={orderedCols.length + 1} className="text-center py-8 text-gray-400">No students found for the selected filters</td></tr>
                )}
                {filtered.map((row, i) => (
                  <tr key={row.id}>
                    <td className="text-center text-gray-400">{i + 1}</td>
                    {orderedCols.map(f => (
                      <td key={f.key} className="whitespace-nowrap">{displayValue(f.key, row[f.key], houses, bloodGroups)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}
