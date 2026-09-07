import { useState, useMemo, useRef } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import {
  FileBarChart2, Filter, CheckSquare, Square, Download,
  Pencil, X, ChevronDown, Search, RefreshCw,
  Users, Columns,
} from 'lucide-react'
import { feeApi, masterApi } from '../../services/api'
import useAuthStore from '../../store/authStore'

const listOf = r => r.data.results || r.data

/* ── All available fields with human-readable labels ─────────────── */
const ALL_FIELDS = [
  { key: 'admission_no',  label: 'Admission No.',   editable: false },
  { key: 'roll_no',       label: 'Roll No.',         editable: true  },
  { key: 'student_name',  label: 'Student Name',     editable: true  },
  { key: 'father_name',   label: "Father's Name",    editable: true  },
  { key: 'mother_name',   label: "Mother's Name",    editable: true  },
  { key: 'father_mobile', label: "Father's Mobile",  editable: true  },
  { key: 'mother_mobile', label: "Mother's Mobile",  editable: true  },
  { key: 'father_email',  label: "Father's Email",   editable: true  },
  { key: 'mother_email',  label: "Mother's Email",   editable: true  },
  { key: 'date_of_birth', label: 'Date of Birth',    editable: true  },
  { key: 'gender',        label: 'Gender',           editable: true  },
  { key: 'blood_group',   label: 'Blood Group',      editable: true  },
  { key: 'house',         label: 'House',            editable: true  },
  { key: 'class_name',    label: 'Class',            editable: false },
  { key: 'section',       label: 'Section',          editable: false },
  { key: 'type',          label: 'Student Type',     editable: true  },
  { key: 'admission_date',label: 'Admission Date',   editable: true  },
  { key: 'is_shown',      label: 'Status',           editable: true  },
  { key: 'tc_issue',      label: 'TC Issued',        editable: false },
  { key: 'session',       label: 'Session',          editable: false },
]

const GENDER_OPTIONS = [
  { v: 'M', l: 'Male' }, { v: 'F', l: 'Female' }, { v: 'O', l: 'Other' },
]
const STATUS_OPTIONS = [
  { v: 'YES', l: 'Active' }, { v: 'NO', l: 'Inactive' },
]
const TYPE_OPTIONS = [
  { v: 'new', l: 'New' }, { v: 'old', l: 'Old' },
]

/* ── Field multi-select dropdown ─────────────────────────────────── */
function FieldPicker({ selected, onChange }) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const ref = useRef(null)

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
        className="w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl border border-border dark:border-gray-700 bg-white dark:bg-gray-800 text-sm text-gray-700 dark:text-gray-300 hover:border-blue-400 transition-colors"
      >
        <span className="flex items-center gap-2">
          <Columns size={15} className="text-gray-400 shrink-0" />
          <span>{selected.length === 0 ? 'Select fields…' : `${selected.length} field${selected.length > 1 ? 's' : ''} selected`}</span>
        </span>
        <ChevronDown size={14} className={`text-gray-400 transition-transform duration-200 shrink-0 ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} />
          <div className="absolute top-[calc(100%+6px)] left-0 z-40 w-80 bg-white dark:bg-gray-900 rounded-2xl border border-border dark:border-gray-700 shadow-[0_8px_32px_rgba(0,0,0,0.12)] overflow-hidden">
            <div className="p-3 border-b border-border dark:border-gray-800">
              <div className="relative">
                <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  autoFocus
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  placeholder="Search fields…"
                  className="w-full pl-8 pr-3 py-2 text-sm rounded-xl border border-border dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-800 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500"
                />
              </div>
              <div className="flex gap-2 mt-2">
                <button type="button" onClick={selectAll} className="flex-1 py-1.5 text-xs font-medium text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-xl transition-colors">Select All</button>
                <button type="button" onClick={clearAll}  className="flex-1 py-1.5 text-xs font-medium text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-xl transition-colors">Clear All</button>
              </div>
            </div>
            <div className="max-h-64 overflow-y-auto p-2">
              {filtered.map(f => (
                <label key={f.key} className="flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-800 cursor-pointer transition-colors">
                  <button type="button" onClick={() => toggle(f.key)} className="shrink-0">
                    {isSelected(f.key)
                      ? <CheckSquare size={16} className="text-blue-600" />
                      : <Square size={16} className="text-gray-300 dark:text-gray-600" />}
                  </button>
                  <span className="text-sm text-gray-700 dark:text-gray-300">{f.label}</span>
                  {!f.editable && <span className="ml-auto text-[10px] text-gray-400 bg-gray-100 dark:bg-gray-700 px-1.5 py-0.5 rounded">read-only</span>}
                </label>
              ))}
              {filtered.length === 0 && <p className="text-sm text-gray-400 text-center py-4">No fields match</p>}
            </div>
          </div>
        </>
      )}
    </div>
  )
}

/* ── Inline cell editor ──────────────────────────────────────────── */
function CellEditor({ fieldKey, value, onSave, onCancel, houses, bloodGroups }) {
  const [val, setVal] = useState(value ?? '')

  const commit = () => { if (String(val) !== String(value ?? '')) onSave(val); else onCancel() }
  const onKeyDown = e => { if (e.key === 'Enter') commit(); if (e.key === 'Escape') onCancel() }

  if (fieldKey === 'gender') return (
    <select autoFocus value={val} onChange={e => setVal(e.target.value)} onBlur={commit} className="w-full text-xs rounded-lg border border-blue-400 px-2 py-1 bg-white dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500/40">
      {GENDER_OPTIONS.map(o => <option key={o.v} value={o.v}>{o.l}</option>)}
    </select>
  )
  if (fieldKey === 'is_shown') return (
    <select autoFocus value={val} onChange={e => setVal(e.target.value)} onBlur={commit} className="w-full text-xs rounded-lg border border-blue-400 px-2 py-1 bg-white dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500/40">
      {STATUS_OPTIONS.map(o => <option key={o.v} value={o.v}>{o.l}</option>)}
    </select>
  )
  if (fieldKey === 'type') return (
    <select autoFocus value={val} onChange={e => setVal(e.target.value)} onBlur={commit} className="w-full text-xs rounded-lg border border-blue-400 px-2 py-1 bg-white dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500/40">
      {TYPE_OPTIONS.map(o => <option key={o.v} value={o.v}>{o.l}</option>)}
    </select>
  )
  if (fieldKey === 'house') return (
    <select autoFocus value={val} onChange={e => setVal(e.target.value)} onBlur={commit} className="w-full text-xs rounded-lg border border-blue-400 px-2 py-1 bg-white dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500/40">
      <option value="">Select House</option>
      {(houses || []).map(h => <option key={h.id} value={h.id}>{h.house_name}</option>)}
    </select>
  )
  if (fieldKey === 'blood_group') return (
    <select autoFocus value={val} onChange={e => setVal(e.target.value)} onBlur={commit} className="w-full text-xs rounded-lg border border-blue-400 px-2 py-1 bg-white dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500/40">
      <option value="">Select Blood Group</option>
      {(bloodGroups || []).map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
    </select>
  )
  if (fieldKey === 'date_of_birth' || fieldKey === 'admission_date') return (
    <input type="date" autoFocus value={val} onChange={e => setVal(e.target.value)} onBlur={commit} onKeyDown={onKeyDown}
      className="w-full text-xs rounded-lg border border-blue-400 px-2 py-1 bg-white dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500/40" />
  )
  return (
    <input type="text" autoFocus value={val} onChange={e => setVal(e.target.value)} onBlur={commit} onKeyDown={onKeyDown}
      className="w-full text-xs rounded-lg border border-blue-400 px-2 py-1 bg-white dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500/40" />
  )
}

/* ── Format cell display value ───────────────────────────────────── */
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

/* ── CSV export ──────────────────────────────────────────────────── */
function exportCSV(rows, visibleFields, houses, bloodGroups) {
  const headers = visibleFields.map(k => ALL_FIELDS.find(f => f.key === k)?.label || k)
  const lines   = [headers.join(',')]
  for (const row of rows) {
    lines.push(visibleFields.map(k => {
      const v = displayValue(k, row[k], houses, bloodGroups)
      return v.includes(',') ? `"${v}"` : v
    }).join(','))
  }
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' })
  const url  = URL.createObjectURL(blob)
  const a    = document.createElement('a')
  a.href     = url
  a.download = `dynamic-student-report-${new Date().toISOString().split('T')[0]}.csv`
  a.click()
  URL.revokeObjectURL(url)
}

/* ══════════════════════════════════════════════════════════════════ */
export default function DynamicReport() {
  const session = useAuthStore(s => s.currentSession?.session_year) || ''
  const qc      = useQueryClient()

  /* filter state */
  const [className, setClassName]   = useState('')
  const [section, setSection]       = useState('')
  const [statusF, setStatusF]       = useState('YES')
  const [search, setSearch]         = useState('')
  const [selectedFields, setSelectedFields] = useState([
    'admission_no', 'roll_no', 'student_name', 'father_name', 'father_mobile',
    'gender', 'class_name', 'section', 'is_shown',
  ])
  const [generated, setGenerated]   = useState(false)
  const [queryParams, setQueryParams] = useState(null)

  /* inline editing */
  const [editing, setEditing]       = useState(null) // {rowId, fieldKey}

  /* masters */
  const { data: classes  = [] } = useQuery({ queryKey: ['classes-dyn'],   queryFn: () => masterApi.classes().then(listOf) })
  const { data: sections = [] } = useQuery({ queryKey: ['sections-dyn'],  queryFn: () => masterApi.getSectionMaster().then(listOf) })
  const { data: houses = [] } = useQuery({ queryKey: ['houses-dyn'],      queryFn: () => masterApi.getHouseMaster().then(listOf) })
  const { data: bloodGroups = [] } = useQuery({ queryKey: ['blood-groups-dyn'], queryFn: () => masterApi.getBloodGroupMaster().then(listOf) })

  /* dynamic report query */
  const { data: report, isLoading, isFetching } = useQuery({
    queryKey: ['dynamic-student-report', queryParams],
    queryFn:  () => feeApi.studentDynamicReport(queryParams).then(r => r.data),
    enabled:  !!queryParams,
  })

  /* update mutation */
  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => feeApi.studentDynamicUpdate(id, data),
    onSuccess: () => {
      toast.success('Saved')
      qc.invalidateQueries(['dynamic-student-report'])
    },
    onError: e => toast.error(e.response?.data?.detail || 'Save failed'),
  })

  const rows         = report?.results || []
  const visibleFields = selectedFields.filter(k => k !== 'id')

  /* columns to show (keep original order from ALL_FIELDS) */
  const orderedCols = ALL_FIELDS.filter(f => visibleFields.includes(f.key))

  /* search filter (client-side on top of server results) */
  const filtered = useMemo(() => {
    if (!search.trim()) return rows
    const q = search.toLowerCase()
    return rows.filter(r =>
      Object.values(r).some(v => String(v || '').toLowerCase().includes(q))
    )
  }, [rows, search])

  const handleGenerate = () => {
    if (!className) { toast.error('Please select a class'); return }
    if (selectedFields.length === 0) { toast.error('Please select at least one field'); return }
    const params = {
      session,
      class_id: className,
      section_id: section || undefined,
      is_shown: statusF || undefined,
      fields: ['id', ...selectedFields].join(','),
    }
    setQueryParams(params)
    setGenerated(true)
    setEditing(null)
  }

  const handleCellSave = (rowId, fieldKey, newVal) => {
    updateMutation.mutate({ id: rowId, data: { [fieldKey]: newVal } })
    setEditing(null)
  }

  const isEditable = fieldKey => {
    const f = ALL_FIELDS.find(x => x.key === fieldKey)
    return f?.editable ?? false
  }

  return (
    <div className="space-y-5">

      {/* Page header */}
      <div className="page-header">
        <div className="flex items-center gap-3">
          <div className="page-icon"><FileBarChart2 size={20} /></div>
          <div>
            <h1 className="page-title">Dynamic Student Report</h1>
            <p className="page-sub">Select class, section and any student fields — then view and edit inline</p>
          </div>
        </div>
      </div>

      {/* Filter + Field picker */}
      <div className="card p-5">
        <div className="flex items-center gap-2 mb-4">
          <Filter size={15} className="text-gray-400" />
          <h2 className="section-title mb-0">Report Configuration</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
          <div>
            <label className="form-label">Class *</label>
            <select className="form-select" value={className} onChange={e => { setClassName(e.target.value); setGenerated(false) }}>
              <option value="">Select Class</option>
              {classes.map(c => <option key={c.id} value={c.id}>{c.class_name}</option>)}
            </select>
          </div>
          <div>
            <label className="form-label">Section</label>
            <select className="form-select" value={section} onChange={e => { setSection(e.target.value); setGenerated(false) }}>
              <option value="">All Sections</option>
              {sections.map(s => <option key={s.id} value={s.id}>{s.section}</option>)}
            </select>
          </div>
          <div>
            <label className="form-label">Status</label>
            <select className="form-select" value={statusF} onChange={e => setStatusF(e.target.value)}>
              <option value="">All</option>
              {STATUS_OPTIONS.map(o => <option key={o.v} value={o.v}>{o.l}</option>)}
            </select>
          </div>
          <div>
            <label className="form-label">Session</label>
            <input className="form-input" value={session} readOnly />
          </div>
        </div>

        <div className="mb-5">
          <label className="form-label">Select Fields to Display & Edit</label>
          <FieldPicker selected={selectedFields} onChange={setSelectedFields} />
          {selectedFields.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mt-2.5">
              {ALL_FIELDS.filter(f => selectedFields.includes(f.key)).map(f => (
                <span key={f.key} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-400 border border-blue-100 dark:border-blue-800">
                  {f.label}
                  <button onClick={() => setSelectedFields(selectedFields.filter(k => k !== f.key))} className="hover:text-blue-900 ml-0.5">
                    <X size={11} />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center gap-3">
          <button onClick={handleGenerate} disabled={!className || selectedFields.length === 0}
            className="btn-primary">
            <RefreshCw size={15} className={isFetching ? 'animate-spin' : ''} />
            {generated ? 'Regenerate' : 'Generate Report'}
          </button>
          {generated && rows.length > 0 && (
            <button onClick={() => exportCSV(filtered, visibleFields, houses, bloodGroups)} className="btn-secondary">
              <Download size={15} /> Export CSV
            </button>
          )}
        </div>
      </div>

      {/* Results table */}
      {generated && (
        <div className="card overflow-hidden">
          {/* Table header bar */}
          <div className="flex items-center justify-between px-5 py-4 border-b border-border dark:border-gray-800">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-blue-50 dark:bg-blue-900/20 text-blue-600 flex items-center justify-center">
                <Users size={15} />
              </div>
              <div>
                <p className="text-sm font-semibold text-gray-900 dark:text-white">
                  {isLoading ? 'Loading…' : `${filtered.length} Student${filtered.length !== 1 ? 's' : ''}`}
                </p>
                {className && <p className="text-[11px] text-gray-400 mt-0.5">Class {className}{section ? `-${section}` : ''}</p>}
              </div>
            </div>
            <div className="relative w-56">
              <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                value={search} onChange={e => setSearch(e.target.value)}
                placeholder="Quick search…"
                className="w-full pl-8 pr-3 py-2 text-xs rounded-xl border border-border dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-700 dark:text-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500"
              />
            </div>
          </div>

          {/* Hint */}
          <div className="px-5 py-2 bg-blue-50/50 dark:bg-blue-900/10 border-b border-blue-100 dark:border-blue-900/30 text-[11px] text-blue-600 dark:text-blue-400 flex items-center gap-1.5">
            <Pencil size={11} /> Click on any editable cell (highlighted) to edit it inline. Press Enter or click outside to save.
          </div>

          <div className="overflow-x-auto">
            {isLoading ? (
              <div className="flex items-center justify-center py-16 text-gray-400 gap-2">
                <RefreshCw size={18} className="animate-spin" /> Loading…
              </div>
            ) : filtered.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 text-gray-400 gap-2">
                <Users size={28} className="opacity-30" />
                <p className="text-sm">No students found for the selected filters</p>
              </div>
            ) : (
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="border-b border-border dark:border-gray-800 bg-gray-50/70 dark:bg-gray-800/40">
                    <th className="table-header px-5 py-3.5 text-center w-10">#</th>
                    {orderedCols.map(f => (
                      <th key={f.key} className="table-header px-4 py-3.5 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          {f.label}
                          {f.editable && <Pencil size={9} className="text-blue-400 opacity-60" />}
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((row, i) => (
                    <tr key={row.id} className="border-b border-border/60 dark:border-gray-800/60 last:border-0 hover:bg-gray-50/50 dark:hover:bg-gray-800/20 transition-colors">
                      <td className="px-5 py-3 text-center text-xs text-gray-400">{i + 1}</td>
                      {orderedCols.map(f => {
                        const isEditingThis = editing?.rowId === row.id && editing?.fieldKey === f.key
                        const editable = isEditable(f.key)

                        return (
                          <td key={f.key} className={`px-4 py-3 whitespace-nowrap ${editable ? 'cursor-pointer' : ''}`}
                            onClick={() => editable && !isEditingThis && setEditing({ rowId: row.id, fieldKey: f.key })}>
                            {isEditingThis ? (
                              <div className="min-w-[120px]">
                                <CellEditor
                                  fieldKey={f.key}
                                  value={row[f.key]}
                                  onSave={val => handleCellSave(row.id, f.key, val)}
                                  onCancel={() => setEditing(null)}
                                  houses={houses}
                                  bloodGroups={bloodGroups}
                                />
                              </div>
                            ) : (
                              <div className={`flex items-center gap-1.5 group ${editable ? 'hover:text-blue-600 dark:hover:text-blue-400' : 'text-gray-500 dark:text-gray-500'}`}>
                                <span className={editable ? 'text-gray-800 dark:text-gray-200' : 'text-gray-500 dark:text-gray-500'}>
                                  {displayValue(f.key, row[f.key], houses, bloodGroups)}
                                </span>
                                {editable && (
                                  <Pencil size={11} className="opacity-0 group-hover:opacity-40 text-blue-500 transition-opacity shrink-0" />
                                )}
                              </div>
                            )}
                          </td>
                        )
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          {!isLoading && filtered.length > 0 && (
            <div className="px-5 py-3 border-t border-border dark:border-gray-800 flex items-center justify-between text-xs text-gray-400">
              <span>Showing {filtered.length} of {rows.length} students</span>
              <button onClick={() => exportCSV(filtered, visibleFields, houses, bloodGroups)} className="flex items-center gap-1.5 text-blue-600 hover:text-blue-700 font-medium transition-colors">
                <Download size={12} /> Export CSV
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
