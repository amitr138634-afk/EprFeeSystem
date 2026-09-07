import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Search, FileX2, ExternalLink } from 'lucide-react'
import { feeApi, masterApi } from '../../services/api'

const listOf = (r) => r.data.results || r.data
const fmtDate = (d) => d ? new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'

export default function TcIssuedReport() {
  const [className, setClassName] = useState('')
  const [section, setSection] = useState('')
  const [search, setSearch] = useState('')

  const { data: classes = [] } = useQuery({
    queryKey: ['classes-tc-issued'],
    queryFn: () => masterApi.classes().then(listOf),
  })
  const { data: sections = [] } = useQuery({
    queryKey: ['sections-tc-issued'],
    queryFn: () => masterApi.getSectionMaster().then(listOf),
  })

  const params = {
    ...(className && { class_id: className }),
    ...(section && { section_id: section }),
    ...(search && { search }),
  }

  const { data: rows = [], isLoading, error } = useQuery({
    queryKey: ['tc-issued-report', params],
    queryFn: () => feeApi.tcIssuedReport(params).then(r => r.data),
  })

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-rose-100 dark:bg-rose-500/15 flex items-center justify-center text-rose-600 dark:text-rose-400 shrink-0"><FileX2 size={20} /></div>
        <div>
          <h1 className="page-title">TC Issued</h1>
          <p className="page-sub">Students whose Transfer Certificate has been issued</p>
        </div>
      </div>

      <div className="card p-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="form-label">Class</label>
            <select className="form-select" value={className} onChange={e => setClassName(e.target.value)}>
              <option value="">All Classes</option>
              {classes.map(c => <option key={c.id} value={c.id}>{c.class_name}</option>)}
            </select>
          </div>
          <div>
            <label className="form-label">Section</label>
            <select className="form-select" value={section} onChange={e => setSection(e.target.value)}>
              <option value="">All Sections</option>
              {sections.map(s => <option key={s.id} value={s.id}>{s.section}</option>)}
            </select>
          </div>
          <div className="sm:col-span-2 lg:col-span-2">
            <label className="form-label">Search</label>
            <div className="relative">
              <Search size={15} className="absolute left-2.5 top-2.5 text-gray-400" />
              <input className="form-input pl-8" value={search} onChange={e => setSearch(e.target.value)} placeholder="Name or admission no." />
            </div>
          </div>
        </div>
      </div>

      <div className="stat-card w-fit px-6">
        <p className="stat-label">Total TC Issued</p>
        <p className="stat-value text-rose-600">{rows.length}</p>
      </div>

      <div className="table-container">
        <table className="data-table">
          <thead>
            <tr>
              <th>Admission No</th><th>Student Name</th><th>Class</th><th>Section</th>
              <th>Father Name</th><th>Father Mobile</th><th>Admission Date</th>
              <th>Reason for Leaving</th><th>TC Issue Date</th><th></th>
            </tr>
          </thead>
          <tbody>
            {isLoading && <tr><td colSpan={10} className="text-center py-8 text-gray-400">Loading...</td></tr>}
            {error && <tr><td colSpan={10} className="text-center py-8 text-red-500">{error.response?.data?.detail || 'Failed to load TC Issued report'}</td></tr>}
            {!isLoading && !error && rows.length === 0 && <tr><td colSpan={10} className="text-center py-8 text-gray-400">No students with a TC issued</td></tr>}
            {rows.map(r => (
              <tr key={r.student_id} className="hover:bg-gray-50 dark:hover:bg-slate-800/50">
                <td className="font-medium text-gray-900 dark:text-white">{r.admission_no}</td>
                <td>{r.student_name}</td>
                <td>{r.class_name}</td>
                <td>{r.section}</td>
                <td>{r.father_name}</td>
                <td>{r.father_mobile}</td>
                <td className="whitespace-nowrap">{fmtDate(r.admission_date)}</td>
                <td className="max-w-[200px] truncate">{r.reason_for_leaving || '—'}</td>
                <td className="whitespace-nowrap">{fmtDate(r.tc_issue_date)}</td>
                <td>
                  {r.has_tc_record ? (
                    <button
                      onClick={() => window.open(`/certificates/transfer/${r.student_id}`, '_blank', 'width=1000,height=900')}
                      className="text-xs font-semibold text-rose-600 hover:text-rose-700 flex items-center gap-1"
                    >
                      View TC <ExternalLink size={12} />
                    </button>
                  ) : <span className="text-gray-300 text-xs">—</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
