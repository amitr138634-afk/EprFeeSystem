import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Search, Ban } from 'lucide-react'
import { feeApi, masterApi } from '../../services/api'
import useAuthStore from '../../store/authStore'

const listOf = (r) => r.data.results || r.data
const fmtDate = (d) => d ? new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'

export default function CancelledAdmissions() {
  const activeSession = useAuthStore(s => s.currentSession?.session_year) || ''
  const [className, setClassName] = useState('')
  const [search, setSearch] = useState('')

  const { data: classes = [] } = useQuery({
    queryKey: ['classes-cancelled-admissions'],
    queryFn: () => masterApi.classes().then(listOf),
  })

  const params = {
    session: activeSession,
    ...(className && { class_name: className }),
    ...(search && { search }),
  }

  const { data: rows = [], isLoading, error } = useQuery({
    queryKey: ['cancelled-admissions', params],
    queryFn: () => feeApi.cancelledAdmissions(params).then(r => r.data),
  })

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-red-100 dark:bg-red-500/15 flex items-center justify-center text-red-600 dark:text-red-400 shrink-0"><Ban size={20} /></div>
        <div>
          <h1 className="page-title">Cancelled Admissions</h1>
          <p className="page-sub">Admission enquiries whose admission was unapproved / cancelled</p>
        </div>
      </div>

      <div className="card p-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label className="form-label">Class</label>
            <select className="form-select" value={className} onChange={e => setClassName(e.target.value)}>
              <option value="">All Classes</option>
              {classes.map(c => <option key={c.id} value={c.id}>{c.class_name}</option>)}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="form-label">Search</label>
            <div className="relative">
              <Search size={15} className="absolute left-2.5 top-2.5 text-gray-400" />
              <input className="form-input pl-8" value={search} onChange={e => setSearch(e.target.value)} placeholder="Student or father's name" />
            </div>
          </div>
        </div>
      </div>

      <div className="stat-card w-fit px-6">
        <p className="stat-label">Total Cancelled</p>
        <p className="stat-value text-red-600">{rows.length}</p>
      </div>

      <div className="table-container">
        <table className="data-table">
          <thead>
            <tr>
              <th>Student Name</th><th>Father Name</th><th>Mother Name</th><th>Mobile</th>
              <th>Class</th><th>Type</th><th>Query Date</th><th>Cancelled On</th><th>Remarks</th>
            </tr>
          </thead>
          <tbody>
            {isLoading && <tr><td colSpan={9} className="text-center py-8 text-gray-400">Loading...</td></tr>}
            {error && <tr><td colSpan={9} className="text-center py-8 text-red-500">{error.response?.data?.detail || 'Failed to load cancelled admissions'}</td></tr>}
            {!isLoading && !error && rows.length === 0 && <tr><td colSpan={9} className="text-center py-8 text-gray-400">No cancelled admissions found</td></tr>}
            {rows.map(r => (
              <tr key={r.id} className="hover:bg-gray-50 dark:hover:bg-slate-800/50">
                <td className="font-medium text-gray-900 dark:text-white">{r.student_name}</td>
                <td>{r.father_name}</td>
                <td>{r.mother_name}</td>
                <td>{r.father_mobile}</td>
                <td>{r.class_name}</td>
                <td><span className={r.type === 'old' ? 'badge-gray' : 'badge-blue'}>{r.type === 'old' ? 'Old' : 'New'}</span></td>
                <td className="whitespace-nowrap">{fmtDate(r.query_date)}</td>
                <td className="whitespace-nowrap">{fmtDate(r.unapproved_at)}</td>
                <td className="max-w-[220px] truncate">{r.remarks || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
