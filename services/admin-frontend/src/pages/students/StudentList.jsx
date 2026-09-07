import { useState, useEffect, useMemo, useRef, Fragment } from 'react'
import { useQuery } from '@tanstack/react-query'
import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'
import * as XLSX from 'xlsx'
import {
  Search, Users, Columns, ChevronDown, CheckSquare, Square,
  FileText, FileSpreadsheet, Filter, X, ArrowUpDown,
} from 'lucide-react'
import DataTable from '../../components/common/DataTable'
import { studentApi } from '../../services/api'

/* ── All fields the list/export can show — mirrors what the Student
   table actually has (kept in sync with fee-frontend's DynamicReport
   field list minus house/blood_group, which aren't mirrored into
   admin-backend). ─────────────────────────────────────────────────── */
const ALL_FIELDS = [
  { key: 'admission_no', label: 'Admission No.' },
  { key: 'roll_no', label: 'Roll No.' },
  { key: 'student_name', label: 'Student Name' },
  { key: 'father_name', label: "Father's Name" },
  { key: 'mother_name', label: "Mother's Name" },
  { key: 'father_mobile', label: "Father's Mobile" },
  { key: 'mother_mobile', label: "Mother's Mobile" },
  { key: 'father_email', label: "Father's Email" },
  { key: 'mother_email', label: "Mother's Email" },
  { key: 'date_of_birth', label: 'Date of Birth' },
  { key: 'gender', label: 'Gender' },
  { key: 'class_name', label: 'Class' },
  { key: 'section', label: 'Section' },
  { key: 'type', label: 'Student Type' },
  { key: 'admission_date', label: 'Admission Date' },
  { key: 'status', label: 'Status' },
  { key: 'session', label: 'Session' },
]

const BASIC_FIELDS = [
  'admission_no', 'roll_no', 'student_name', 'father_name', 'father_mobile',
  'gender', 'class_name', 'section', 'status',
]

const ORDER_OPTIONS = [
  { value: 'student_name', label: 'Student Name' },
  { value: 'roll_no', label: 'Roll No.' },
  { value: 'admission_no', label: 'Admission No.' },
]

const fmtDate = (val) => {
  if (!val) return '-'
  try { return new Date(val).toLocaleDateString('en-GB') } catch { return val }
}
const fmtGender = (val) => (val === 'M' ? 'Male' : val === 'F' ? 'Female' : val === 'O' ? 'Other' : '-')
const fmtType = (val) => (val === 'new' ? 'New' : val === 'old' ? 'Old' : val || '-')

function StatusBadge({ val }) {
  return (
    <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
      val === 'active' ? 'bg-green-100 text-green-700' :
      val === 'inactive' ? 'bg-gray-100 text-gray-600' :
      'bg-orange-100 text-orange-700'
    }`}>
      {val === 'active' ? '✓ Active' : val === 'inactive' ? '✕ Inactive' : 'TC Issued'}
    </span>
  )
}

/* ── Field picker dropdown (view-only — chooses columns/export fields,
   no inline editing here unlike fee-frontend's Dynamic Report). ─────── */
function FieldPicker({ selected, onChange }) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const ref = useRef(null)

  useEffect(() => {
    const onClickOutside = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false) }
    document.addEventListener('mousedown', onClickOutside)
    return () => document.removeEventListener('mousedown', onClickOutside)
  }, [])

  const filtered = ALL_FIELDS.filter(f => f.label.toLowerCase().includes(search.toLowerCase()))
  const isSelected = key => selected.includes(key)
  const toggle = key => onChange(isSelected(key) ? selected.filter(k => k !== key) : [...selected, key])
  const selectAll = () => onChange(ALL_FIELDS.map(f => f.key))
  const clearAll = () => onChange([])

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen(v => !v)}
        className="w-full flex items-center justify-between gap-2 px-4 py-2.5 border border-gray-300 rounded-lg text-sm text-gray-700 hover:border-blue-400 transition-colors bg-white min-w-[190px]"
      >
        <span className="flex items-center gap-2">
          <Columns size={15} className="text-gray-400 shrink-0" />
          {selected.length === 0 ? 'Select fields…' : `${selected.length} field${selected.length > 1 ? 's' : ''} selected`}
        </span>
        <ChevronDown size={14} className={`text-gray-400 transition-transform duration-200 shrink-0 ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className="absolute top-[calc(100%+6px)] right-0 z-40 w-80 bg-white rounded-lg border border-gray-200 shadow-xl overflow-hidden">
          <div className="p-3 border-b border-gray-100">
            <div className="relative">
              <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                autoFocus
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Search fields…"
                className="w-full pl-8 pr-3 py-2 text-sm rounded-lg border border-gray-200 bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500"
              />
            </div>
            <div className="flex gap-2 mt-2">
              <button type="button" onClick={selectAll} className="flex-1 py-1.5 text-xs font-medium text-blue-600 hover:bg-blue-50 rounded-lg transition-colors">Select All</button>
              <button type="button" onClick={clearAll} className="flex-1 py-1.5 text-xs font-medium text-gray-500 hover:bg-gray-100 rounded-lg transition-colors">Clear All</button>
            </div>
          </div>
          <div className="max-h-64 overflow-y-auto p-2">
            {filtered.map(f => (
              <label key={f.key} className="flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-gray-50 cursor-pointer transition-colors">
                <button type="button" onClick={() => toggle(f.key)} className="shrink-0">
                  {isSelected(f.key)
                    ? <CheckSquare size={16} className="text-blue-600" />
                    : <Square size={16} className="text-gray-300" />}
                </button>
                <span className="text-sm text-gray-700">{f.label}</span>
              </label>
            ))}
            {filtered.length === 0 && <p className="text-sm text-gray-400 text-center py-4">No fields match</p>}
          </div>
        </div>
      )}
    </div>
  )
}

/* ── Export helpers (same jsPDF/autoTable + xlsx pattern used in
   fee-frontend's InventoryReports.jsx). ──────────────────────────────── */
function exportPDF(fields, rows, filename) {
  const doc = new jsPDF()
  doc.setFontSize(14)
  doc.text('Student List', 14, 15)
  autoTable(doc, {
    head: [fields.map(f => f.label)],
    body: rows.map(r => fields.map(f => String(r[f.key] ?? '-'))),
    startY: 20,
    styles: { fontSize: 8 },
    headStyles: { fillColor: [37, 99, 235] },
  })
  doc.save(`${filename}.pdf`)
}

function exportExcel(fields, rows, filename) {
  const data = rows.map(r => Object.fromEntries(fields.map(f => [f.label, r[f.key] ?? ''])))
  const ws = XLSX.utils.json_to_sheet(data)
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, 'Students')
  XLSX.writeFile(wb, `${filename}.xlsx`)
}

/* ── Grouped view: shown whenever no single Section is picked — one
   heading per class/section (in ClassMaster/SectionMaster display_order,
   since the backend already returns rows sorted that way), students below
   each heading numbered from 1, header row stays put while the list
   scrolls. ────────────────────────────────────────────────────────────── */
function GroupedStudentTable({ rows, fields, renderCell, loading }) {
  const groups = useMemo(() => {
    const out = []
    let current = null
    for (const row of rows) {
      const label = `${row.class_name || '—'} - ${row.section || '—'}`
      if (!current || current.label !== label) {
        current = { label, rows: [] }
        out.push(current)
      }
      current.rows.push(row)
    }
    return out
  }, [rows])

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <div className="animate-spin w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full"></div>
      </div>
    )
  }

  if (rows.length === 0) {
    return <div className="text-center py-12 text-gray-400">No students found</div>
  }

  return (
    <div className="max-h-[70vh] overflow-y-auto overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="sticky top-0 z-10 bg-gray-50 shadow-sm">
          <tr className="border-b border-gray-200">
            <th className="table-header px-4 py-3 text-left w-14">S.No.</th>
            {fields.map(f => (
              <th key={f.key} className="table-header px-4 py-3 text-left">{f.label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {groups.map(group => (
            <Fragment key={group.label}>
              <tr className="bg-blue-50">
                <td colSpan={fields.length + 1} className="px-4 py-2 font-semibold text-blue-800 text-sm border-y border-blue-100">
                  {group.label}
                </td>
              </tr>
              {group.rows.map((row, idx) => (
                <tr key={row.id} className="border-b border-gray-100 hover:bg-gray-50 transition-colors">
                  <td className="px-4 py-3 text-gray-500">{idx + 1}</td>
                  {fields.map(f => (
                    <td key={f.key} className="px-4 py-3 text-gray-700">{renderCell(f.key, row[f.key])}</td>
                  ))}
                </tr>
              ))}
            </Fragment>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default function StudentList() {
  const [search, setSearch] = useState('')
  const [classId, setClassId] = useState('')
  const [sectionId, setSectionId] = useState('')
  const [orderBy, setOrderBy] = useState('student_name')
  const [page, setPage] = useState(1)
  const [selectedFields, setSelectedFields] = useState(BASIC_FIELDS)
  const [exporting, setExporting] = useState(false)

  const { data: classes } = useQuery({
    queryKey: ['class-masters'],
    queryFn: () => studentApi.classMasters().then(r => r.data.results || r.data),
  })

  const { data: sections } = useQuery({
    queryKey: ['section-masters', classId],
    queryFn: () => studentApi.sectionMasters({ class_id: classId }).then(r => r.data.results || r.data),
    enabled: !!classId,
  })

  const fieldsParam = selectedFields.join(',')
  // No single section chosen -> grouped view, which needs class_name/section
  // on every row for its headings even if the user didn't pick those as
  // display columns.
  const grouped = !sectionId
  const groupedFieldsParam = Array.from(new Set([...selectedFields, 'class_name', 'section'])).join(',')

  const flatQuery = useQuery({
    queryKey: ['students', search, classId, sectionId, orderBy, fieldsParam, page],
    queryFn: () => studentApi.list({
      search, class_id: classId, section_id: sectionId || undefined,
      order_by: orderBy, fields: fieldsParam, page,
    }).then(r => r.data),
    keepPreviousData: true,
    enabled: !grouped,
  })

  const groupedQuery = useQuery({
    queryKey: ['students-grouped', search, classId, orderBy, groupedFieldsParam],
    queryFn: () => studentApi.list({
      search, class_id: classId, order_by: orderBy, fields: groupedFieldsParam, all: 1,
    }).then(r => r.data),
    enabled: grouped,
  })

  const { data, isLoading, error } = grouped ? groupedQuery : flatQuery
  const students = data?.results || data || []
  const total = grouped ? students.length : (data?.count || students.length)

  const orderedFields = ALL_FIELDS.filter(f => selectedFields.includes(f.key))

  const renderCell = (key, val) => {
    if (key === 'student_name') return <span className="font-semibold text-gray-900">{val}</span>
    if (key === 'admission_no') return <span className="font-mono text-sm font-semibold text-gray-700">{val}</span>
    if (key === 'class_name') return <span className="px-2 py-1 bg-purple-100 text-purple-700 rounded text-xs font-medium">{val}</span>
    if (key === 'section') return <span className="px-2 py-1 bg-indigo-50 text-indigo-700 rounded text-xs font-medium">{val}</span>
    if (key === 'status') return <StatusBadge val={val} />
    if (key === 'father_mobile' || key === 'mother_mobile') return <span className="font-mono text-sm text-gray-600">{val || '-'}</span>
    if (key === 'admission_date' || key === 'date_of_birth') return <span className="text-sm text-gray-600">{fmtDate(val)}</span>
    if (key === 'gender') return <span className="text-gray-700">{fmtGender(val)}</span>
    if (key === 'type') return <span className="text-gray-700">{fmtType(val)}</span>
    return <span className="text-gray-700">{val || '-'}</span>
  }

  const columns = orderedFields.map(f => ({
    key: f.key,
    label: f.label,
    render: (val) => renderCell(f.key, val),
  }))

  const handleExport = async (type) => {
    if (orderedFields.length === 0) return
    setExporting(true)
    try {
      const res = await studentApi.list({
        search, class_id: classId, section_id: sectionId || undefined,
        order_by: orderBy, fields: fieldsParam, export: 1,
      })
      const rows = res.data.results || res.data || []
      const filename = `student-list-${new Date().toISOString().split('T')[0]}`
      if (type === 'pdf') exportPDF(orderedFields, rows, filename)
      else exportExcel(orderedFields, rows, filename)
    } finally {
      setExporting(false)
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-lg shadow p-6">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0">
              <Users size={20} />
            </div>
            <div>
              <h1 className="text-lg font-bold text-gray-900">Student List</h1>
              <p className="text-sm text-gray-500 mt-0.5">View all enrolled students</p>
            </div>
          </div>
          <div className="flex gap-2 shrink-0">
            <button
              onClick={() => handleExport('pdf')}
              disabled={exporting || orderedFields.length === 0}
              className="p-2.5 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors disabled:opacity-50"
              title="Export PDF"
            >
              <FileText size={18} className="text-red-500" />
            </button>
            <button
              onClick={() => handleExport('excel')}
              disabled={exporting || orderedFields.length === 0}
              className="p-2.5 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors disabled:opacity-50"
              title="Export Excel"
            >
              <FileSpreadsheet size={18} className="text-green-600" />
            </button>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-lg shadow p-6">
        <div className="flex items-center gap-2 mb-4">
          <Filter size={15} className="text-gray-400" />
          <h2 className="text-sm font-semibold text-gray-700">Filters</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-5">
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1.5">Search</label>
            <div className="relative">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                placeholder="Name, admission no, father name, mobile..."
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1) }}
                className="w-full pl-9 pr-3 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1.5">Class</label>
            <select
              value={classId}
              onChange={(e) => { setClassId(e.target.value); setSectionId(''); setPage(1) }}
              className="w-full px-3 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 text-sm"
            >
              <option value="">All Classes</option>
              {classes?.map(cls => (
                <option key={cls.id} value={cls.id}>{cls.class_name}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1.5">Section</label>
            <select
              value={sectionId}
              onChange={(e) => { setSectionId(e.target.value); setPage(1) }}
              disabled={!classId}
              className="w-full px-3 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 text-sm disabled:bg-gray-50 disabled:text-gray-400"
            >
              <option value="">All Sections</option>
              {sections?.map(sec => (
                <option key={sec.id} value={sec.section_master}>{sec.section_name}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1.5">Order By</label>
            <div className="relative">
              <ArrowUpDown size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <select
                value={orderBy}
                onChange={(e) => { setOrderBy(e.target.value); setPage(1) }}
                className="w-full pl-9 pr-3 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 text-sm"
              >
                {ORDER_OPTIONS.map(o => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1.5">Select Fields to Display</label>
          <FieldPicker selected={selectedFields} onChange={setSelectedFields} />
          {selectedFields.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mt-3">
              {orderedFields.map(f => (
                <span key={f.key} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium bg-blue-50 text-blue-700 border border-blue-100">
                  {f.label}
                  <button onClick={() => setSelectedFields(selectedFields.filter(k => k !== f.key))} className="hover:text-blue-900 ml-0.5">
                    <X size={11} />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-lg shadow overflow-hidden">
        {error && (
          <div className="p-6 text-center">
            <div className="text-red-600 mb-2">Error loading students</div>
            <div className="text-sm text-gray-600">{error.message}</div>
          </div>
        )}

        {!error && grouped && (
          <GroupedStudentTable rows={students} fields={orderedFields} renderCell={renderCell} loading={isLoading} />
        )}

        {!error && !grouped && (
          <DataTable
            columns={columns}
            data={students}
            loading={isLoading}
            emptyText="No students found"
            pagination={{ page, pageSize: 20, total }}
            onPageChange={setPage}
          />
        )}
      </div>
    </div>
  )
}
