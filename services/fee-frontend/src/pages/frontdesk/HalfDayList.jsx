import { useState, useMemo } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import {
  Search, Eye, Edit, Printer, Trash2, Download, ChevronLeft, ChevronRight,
  ArrowUpDown, UserCheck, Plus,
} from 'lucide-react'
import { frontdeskApi, masterApi } from '../../services/api'
import { confirmDelete } from '../../utils/confirmDelete'

const listOf = (r) => r.data.results || r.data
const RETURN_BADGE = { returned: 'badge-green', not_returned: 'badge-red' }
const RETURN_LABEL = { returned: 'Returned', not_returned: 'Not Returned' }
const TAKEN_BY_LABEL = { father: 'Father', mother: 'Mother', guardian: 'Guardian', other: 'Other' }

function toCSV(rows) {
  const headers = ['Date', 'Admission No', 'Student Name', 'Class', 'Section', 'Taken By', 'Person Name', 'Mobile', 'Leave Time', 'Return Status', 'Return Time', 'Reason']
  const lines = [headers.join(',')]
  for (const r of rows) {
    lines.push([
      r.leave_date, r.admission_no, r.student_name, r.class_name, r.section_name,
      TAKEN_BY_LABEL[r.taken_by], r.person_name, r.mobile, r.leave_time,
      RETURN_LABEL[r.return_status], r.actual_return_time || '', `"${(r.reason || '').replace(/"/g, '""')}"`,
    ].join(','))
  }
  return lines.join('\n')
}

export default function HalfDayList() {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [className, setClassName] = useState('')
  const [search, setSearch] = useState('')
  const [takenBy, setTakenBy] = useState('')
  const [returnStatus, setReturnStatus] = useState('')
  const [page, setPage] = useState(1)
  const [sortKey, setSortKey] = useState('leave_date')
  const [sortDir, setSortDir] = useState('desc')

  const { data: classes = [] } = useQuery({
    queryKey: ['classes-half-day'],
    queryFn: () => masterApi.classes().then(listOf),
  })

  const params = {
    page,
    ...(fromDate && toDate && { from_date: fromDate, to_date: toDate }),
    ...(className && { class_name: className }),
    ...(takenBy && { taken_by: takenBy }),
    ...(returnStatus && { return_status: returnStatus }),
    ...(search && { search }),
  }

  const { data, isLoading } = useQuery({
    queryKey: ['half-day-records', params],
    queryFn: () => frontdeskApi.halfDayRecords(params).then(r => r.data),
  })

  const rows = data?.results || data || []
  const count = data?.count ?? rows.length
  const pageSize = 20

  const sortedRows = useMemo(() => {
    const copy = [...rows]
    copy.sort((a, b) => {
      const av = a[sortKey] ?? '', bv = b[sortKey] ?? ''
      if (av < bv) return sortDir === 'asc' ? -1 : 1
      if (av > bv) return sortDir === 'asc' ? 1 : -1
      return 0
    })
    return copy
  }, [rows, sortKey, sortDir])

  const toggleSort = (key) => {
    if (sortKey === key) setSortDir(d => d === 'asc' ? 'desc' : 'asc')
    else { setSortKey(key); setSortDir('asc') }
  }

  const deleteMutation = useMutation({
    mutationFn: (id) => frontdeskApi.deleteHalfDayRecord(id),
    onSuccess: () => { toast.success('Record deleted'); qc.invalidateQueries(['half-day-records']) },
    onError: () => toast.error('Failed to delete record'),
  })

  const handleExport = () => {
    const csv = toCSV(sortedRows)
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `half-day-records-${new Date().toISOString().split('T')[0]}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  const SortTh = ({ label, sortField, className: cls }) => (
    <th className={cls}>
      <button onClick={() => toggleSort(sortField)} className="inline-flex items-center gap-1 hover:text-gray-700">
        {label} <ArrowUpDown size={11} className={sortKey === sortField ? 'text-green-600' : 'text-gray-300'} />
      </button>
    </th>
  )

  return (
    <div className="space-y-6">
      <div className="page-header">
        <div className="flex items-center gap-3">
          <div className="page-icon"><UserCheck size={20} /></div>
          <div>
            <h1 className="page-title">Half Day List</h1>
            <p className="page-sub">All recorded half-day departures — search, filter, export</p>
          </div>
        </div>
        <div className="flex gap-2">
          <button onClick={handleExport} className="btn-secondary"><Download size={16} /> Export CSV</button>
          <button onClick={() => navigate('/frontdesk/half-day/add')} className="btn-primary"><Plus size={16} /> Add Half Day</button>
        </div>
      </div>

      <div className="card p-5">
        <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-6 gap-4">
          <div><label className="form-label">From Date</label><input type="date" className="form-input" value={fromDate} onChange={e => { setFromDate(e.target.value); setPage(1) }} /></div>
          <div><label className="form-label">To Date</label><input type="date" className="form-input" value={toDate} onChange={e => { setToDate(e.target.value); setPage(1) }} /></div>
          <div>
            <label className="form-label">Class</label>
            <select className="form-select" value={className} onChange={e => { setClassName(e.target.value); setPage(1) }}>
              <option value="">All Classes</option>
              {classes.map(c => <option key={c.id} value={c.class_name}>{c.class_name}</option>)}
            </select>
          </div>
          <div>
            <label className="form-label">Taken By</label>
            <select className="form-select" value={takenBy} onChange={e => { setTakenBy(e.target.value); setPage(1) }}>
              <option value="">All</option>
              {Object.entries(TAKEN_BY_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </div>
          <div>
            <label className="form-label">Return Status</label>
            <select className="form-select" value={returnStatus} onChange={e => { setReturnStatus(e.target.value); setPage(1) }}>
              <option value="">All</option>
              <option value="returned">Returned</option>
              <option value="not_returned">Not Returned</option>
            </select>
          </div>
          <div>
            <label className="form-label">Search</label>
            <div className="relative">
              <Search size={15} className="absolute left-2.5 top-2.5 text-gray-400" />
              <input className="form-input pl-8" value={search} onChange={e => { setSearch(e.target.value); setPage(1) }} placeholder="Name or admission no." />
            </div>
          </div>
        </div>
      </div>

      <div className="table-container">
        <table className="data-table">
          <thead>
            <tr>
              <SortTh label="Date" sortField="leave_date" />
              <th>Admission No</th>
              <SortTh label="Student Name" sortField="student_name" />
              <th>Class</th><th>Taken By</th><th>Person</th><th>Mobile</th>
              <th>Leave Time</th><th>Return Status</th><th>Return Time</th><th>Reason</th>
              <th className="text-center">Actions</th>
            </tr>
          </thead>
          <tbody>
            {isLoading && <tr><td colSpan={12} className="text-center py-8 text-gray-400">Loading...</td></tr>}
            {!isLoading && sortedRows.length === 0 && <tr><td colSpan={12} className="text-center py-8 text-gray-400">No half day records found</td></tr>}
            {sortedRows.map(r => (
              <tr key={r.id}>
                <td>{new Date(r.leave_date).toLocaleDateString('en-IN')}</td>
                <td className="font-medium text-gray-900">{r.admission_no}</td>
                <td>{r.student_name}</td>
                <td>{r.class_name}{r.section_name ? `-${r.section_name}` : ''}</td>
                <td><span className="badge-gray">{TAKEN_BY_LABEL[r.taken_by]}</span></td>
                <td>{r.person_name}</td>
                <td>{r.mobile}</td>
                <td>{r.leave_time?.slice(0, 5)}</td>
                <td>
                  <span className={RETURN_BADGE[r.return_status]}>
                    <span className={`badge-dot ${r.return_status === 'returned' ? 'bg-green-500' : 'bg-red-500'}`} />
                    {RETURN_LABEL[r.return_status]}
                  </span>
                </td>
                <td>{r.actual_return_time?.slice(0, 5) || '—'}</td>
                <td className="text-xs text-gray-500 max-w-[160px] truncate" title={r.reason}>{r.reason}</td>
                <td className="text-center">
                  <div className="flex items-center justify-center gap-1">
                    <button onClick={() => navigate(`/frontdesk/half-day/${r.id}`)} className="btn-icon" title="View"><Eye size={14} /></button>
                    <button onClick={() => navigate(`/frontdesk/half-day/${r.id}/edit`)} className="btn-icon-edit" title="Edit"><Edit size={14} /></button>
                    <button onClick={() => navigate(`/frontdesk/half-day/${r.id}?print=1`)} className="btn-icon" title="Print"><Printer size={14} /></button>
                    <button onClick={async () => { if (await confirmDelete('This half day record will be permanently deleted.')) deleteMutation.mutate(r.id) }} className="btn-icon-delete" title="Delete"><Trash2 size={14} /></button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {count > pageSize && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-gray-100">
            <p className="text-sm text-gray-500">
              Showing {((page - 1) * pageSize) + 1}–{Math.min(page * pageSize, count)} of {count}
            </p>
            <div className="flex items-center gap-1">
              <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} className="btn-icon disabled:opacity-40">
                <ChevronLeft size={16} />
              </button>
              <span className="px-3 py-1 text-sm font-medium">{page}</span>
              <button onClick={() => setPage(p => p + 1)} disabled={page * pageSize >= count} className="btn-icon disabled:opacity-40">
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
