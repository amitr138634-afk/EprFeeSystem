import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { Search, BookOpenCheck, ArrowRight } from 'lucide-react'
import { feeApi, masterApi } from '../../services/api'
import useAuthStore from '../../store/authStore'

const listOf = (r) => r.data.results || r.data

const STATUS_BADGE = {
  paid: 'badge-green',
  partial: 'badge-yellow',
  unpaid: 'badge-red',
}
const STATUS_LABEL = { paid: 'Paid', partial: 'Partial', unpaid: 'Unpaid' }

export default function StudentLedgerList() {
  const navigate = useNavigate()
  const activeSession = useAuthStore(s => s.currentSession?.session_year) || ''
  const [className, setClassName] = useState('')
  const [section, setSection] = useState('')
  const [search, setSearch] = useState('')

  const { data: classes = [] } = useQuery({
    queryKey: ['classes-student-ledger'],
    queryFn: () => masterApi.classes().then(listOf),
  })
  const { data: sections = [] } = useQuery({
    queryKey: ['sections-student-ledger'],
    queryFn: () => masterApi.getSectionMaster().then(listOf),
  })

  const params = {
    session: activeSession,
    ...(className && { class_id: className }),
    ...(section && { section_id: section }),
    ...(search && { search }),
  }

  const { data: rows = [], isLoading, error } = useQuery({
    queryKey: ['student-ledger-list', params],
    queryFn: () => feeApi.studentLedgerList(params).then(r => r.data),
  })

  const totals = rows.reduce((acc, r) => ({
    fee: acc.fee + r.total_fee, paid: acc.paid + r.total_paid, balance: acc.balance + r.balance,
  }), { fee: 0, paid: 0, balance: 0 })

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-500/15 flex items-center justify-center text-indigo-600 dark:text-indigo-400 shrink-0"><BookOpenCheck size={20} /></div>
        <div>
          <h1 className="page-title">Student Ledger</h1>
          <p className="page-sub">Every student's complete fee ledger — click "View Ledger" for the full running account</p>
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

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        <div className="stat-card"><p className="stat-label">Total Fee</p><p className="stat-value">₹{totals.fee.toLocaleString('en-IN')}</p></div>
        <div className="stat-card"><p className="stat-label">Total Paid</p><p className="stat-value text-green-600">₹{totals.paid.toLocaleString('en-IN')}</p></div>
        <div className="stat-card"><p className="stat-label">Outstanding Balance</p><p className="stat-value text-red-600">₹{totals.balance.toLocaleString('en-IN')}</p></div>
      </div>

      <div className="table-container">
        <table className="data-table">
          <thead>
            <tr>
              <th>Student ID</th><th>Admission No</th><th>Student Name</th><th>Class</th><th>Section</th>
              <th className="text-right">Total Fee</th><th className="text-right">Total Paid</th>
              <th className="text-right">Balance</th><th>Status</th><th></th>
            </tr>
          </thead>
          <tbody>
            {isLoading && <tr><td colSpan={10} className="text-center py-8 text-gray-400">Loading...</td></tr>}
            {error && <tr><td colSpan={10} className="text-center py-8 text-red-500">{error.response?.data?.detail || 'Failed to load student ledger list'}</td></tr>}
            {!isLoading && !error && rows.length === 0 && <tr><td colSpan={10} className="text-center py-8 text-gray-400">No students found</td></tr>}
            {rows.map(r => (
              <tr key={r.student_id} className="hover:bg-gray-50 dark:hover:bg-slate-800/50">
                <td className="text-gray-400 text-xs">#{r.student_id}</td>
                <td className="font-medium text-gray-900 dark:text-white">{r.admission_no}</td>
                <td>{r.student_name}</td>
                <td>{r.class_name}</td>
                <td>{r.section}</td>
                <td className="text-right">₹{r.total_fee.toLocaleString('en-IN')}</td>
                <td className="text-right text-green-600">₹{r.total_paid.toLocaleString('en-IN')}</td>
                <td className="text-right font-semibold text-red-600">₹{r.balance.toLocaleString('en-IN')}</td>
                <td><span className={STATUS_BADGE[r.status] || 'badge-gray'}>{STATUS_LABEL[r.status] || r.status}</span></td>
                <td>
                  <button
                    onClick={() => navigate(`/feemgmt/student-ledger/${r.student_id}`)}
                    className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 flex items-center gap-1"
                  >
                    View Ledger <ArrowRight size={12} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
