import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { feeApi, masterApi } from '../../services/api'
import useAuthStore from '../../store/authStore'

const listOf = (r) => r.data.results || r.data
const inr = (v) => `₹${Number(v || 0).toLocaleString('en-IN')}`

export default function ClasswiseCollectionReport() {
  const activeSession = useAuthStore(s => s.currentSession?.session_year) || ''
  const [className, setClassName] = useState('')
  const [section, setSection] = useState('')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')

  const { data: classes = [] } = useQuery({
    queryKey: ['classes-classwise-collection'],
    queryFn: () => masterApi.classes().then(listOf),
  })
  const { data: sections = [] } = useQuery({
    queryKey: ['sections-classwise-collection'],
    queryFn: () => masterApi.getSectionMaster().then(listOf),
  })

  const params = {
    session: activeSession,
    ...(className && { class_id: className }),
    ...(section && { section_id: section }),
    ...(fromDate && toDate && { from_date: fromDate, to_date: toDate }),
  }

  const { data: rows = [], isLoading } = useQuery({
    queryKey: ['classwise-collection', params],
    queryFn: () => feeApi.classwiseReport(params).then(r => r.data),
  })

  const totals = rows.reduce((acc, r) => ({
    students: acc.students + r.student_count,
    receipts: acc.receipts + r.receipt_count,
    amount: acc.amount + r.total_amount,
  }), { students: 0, receipts: 0, amount: 0 })

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-800">Class-wise Collection Report</h1>
        <p className="text-sm text-gray-500 mt-1">Total fee collected, grouped by class and section</p>
      </div>

      <div className="card p-5">
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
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
          <div><label className="form-label">From Date</label><input type="date" className="form-input" value={fromDate} onChange={e => setFromDate(e.target.value)} /></div>
          <div><label className="form-label">To Date</label><input type="date" className="form-input" value={toDate} onChange={e => setToDate(e.target.value)} /></div>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        <div className="stat-card"><p className="stat-label">Students</p><p className="stat-value">{totals.students}</p></div>
        <div className="stat-card"><p className="stat-label">Transactions</p><p className="stat-value">{totals.receipts}</p></div>
        <div className="stat-card"><p className="stat-label">Total Collected</p><p className="stat-value text-green-600">{inr(totals.amount)}</p></div>
      </div>

      <div className="table-container">
        <table className="data-table">
          <thead>
            <tr>
              <th>Class</th><th>Section</th><th className="text-right">Students</th>
              <th className="text-right">Transactions</th><th className="text-right">Amount Collected</th>
            </tr>
          </thead>
          <tbody>
            {isLoading && <tr><td colSpan={5} className="text-center py-8 text-gray-400">Loading...</td></tr>}
            {!isLoading && rows.length === 0 && <tr><td colSpan={5} className="text-center py-8 text-gray-400">No records found</td></tr>}
            {rows.map(r => (
              <tr key={`${r.class_name}-${r.section}`}>
                <td className="font-medium text-gray-900">{r.class_name}</td>
                <td>{r.section || '—'}</td>
                <td className="text-right">{r.student_count}</td>
                <td className="text-right">{r.receipt_count}</td>
                <td className="text-right font-semibold text-green-600">{inr(r.total_amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
