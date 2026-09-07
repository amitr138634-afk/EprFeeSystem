import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Search } from 'lucide-react'
import { feeApi, masterApi } from '../../services/api'
import useAuthStore from '../../store/authStore'

const listOf = (r) => r.data.results || r.data
const inr = (v) => `₹${Number(v || 0).toLocaleString('en-IN')}`

export default function HeadwiseCollectionReport() {
  const activeSession = useAuthStore(s => s.currentSession?.session_year) || ''
  const [headName, setHeadName] = useState('')
  const [className, setClassName] = useState('')
  const [section, setSection] = useState('')
  const [search, setSearch] = useState('')

  const { data: headNames = [] } = useQuery({
    queryKey: ['headwise-collection-head-names', activeSession],
    queryFn: () => feeApi.feeSummaryHeadNames({ session: activeSession }).then(r => r.data),
  })
  const { data: classes = [] } = useQuery({
    queryKey: ['classes-headwise-collection'],
    queryFn: () => masterApi.classes().then(listOf),
  })
  const { data: sections = [] } = useQuery({
    queryKey: ['sections-headwise-collection'],
    queryFn: () => masterApi.getSectionMaster().then(listOf),
  })

  const params = {
    session: activeSession,
    ...(headName && { head_name: headName }),
    ...(className && { class_id: className }),
    ...(section && { section_id: section }),
    ...(search && { search }),
  }

  const { data: rows = [], isLoading } = useQuery({
    queryKey: ['headwise-collection', params],
    queryFn: () => feeApi.headwiseReport(params).then(r => r.data),
  })

  const totals = rows.reduce((acc, r) => ({
    due: acc.due + r.total_due, discount: acc.discount + r.total_discount,
    paid: acc.paid + r.total_paid, balance: acc.balance + r.total_balance,
  }), { due: 0, discount: 0, paid: 0, balance: 0 })

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-800">Head-wise Collection Report</h1>
        <p className="text-sm text-gray-500 mt-1">Per fee head — how much each student has paid and still owes</p>
      </div>

      <div className="card p-5">
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          <div>
            <label className="form-label">Fee Head</label>
            <select className="form-select" value={headName} onChange={e => setHeadName(e.target.value)}>
              <option value="">All Heads</option>
              {headNames.map(h => <option key={h} value={h}>{h}</option>)}
            </select>
          </div>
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
          <div>
            <label className="form-label">Search</label>
            <div className="relative">
              <Search size={15} className="absolute left-2.5 top-2.5 text-gray-400" />
              <input className="form-input pl-8" value={search} onChange={e => setSearch(e.target.value)} placeholder="Name or admission no." />
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="stat-card"><p className="stat-label">Total Due</p><p className="stat-value">{inr(totals.due)}</p></div>
        <div className="stat-card"><p className="stat-label">Discount</p><p className="stat-value text-amber-600">{inr(totals.discount)}</p></div>
        <div className="stat-card"><p className="stat-label">Paid</p><p className="stat-value text-green-600">{inr(totals.paid)}</p></div>
        <div className="stat-card"><p className="stat-label">Balance</p><p className="stat-value text-red-600">{inr(totals.balance)}</p></div>
      </div>

      <div className="table-container">
        <table className="data-table">
          <thead>
            <tr>
              <th>Admission No</th><th>Student Name</th><th>Class</th><th>Section</th><th>Fee Head</th>
              <th className="text-right">Due</th><th className="text-right">Discount</th>
              <th className="text-right">Paid</th><th className="text-right">Balance</th>
            </tr>
          </thead>
          <tbody>
            {isLoading && <tr><td colSpan={9} className="text-center py-8 text-gray-400">Loading...</td></tr>}
            {!isLoading && rows.length === 0 && <tr><td colSpan={9} className="text-center py-8 text-gray-400">No records found</td></tr>}
            {rows.map((r, i) => (
              <tr key={`${r.student_id}-${r.head_name}-${i}`}>
                <td className="font-medium text-gray-900">{r.admission_no}</td>
                <td>{r.student_name}</td>
                <td>{r.class_name}</td>
                <td>{r.section}</td>
                <td><span className="badge-gray">{r.head_name}</span></td>
                <td className="text-right">{inr(r.total_due)}</td>
                <td className="text-right text-amber-600">{inr(r.total_discount)}</td>
                <td className="text-right text-green-600">{inr(r.total_paid)}</td>
                <td className={`text-right font-semibold ${r.total_balance > 0 ? 'text-red-600' : 'text-green-600'}`}>{inr(r.total_balance)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
