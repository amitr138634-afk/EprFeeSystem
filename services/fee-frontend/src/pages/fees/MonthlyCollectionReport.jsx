import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from 'recharts'
import { feeApi, masterApi } from '../../services/api'
import useAuthStore from '../../store/authStore'

const listOf = (r) => r.data.results || r.data
const inr = (v) => `₹${Number(v || 0).toLocaleString('en-IN')}`

export default function MonthlyCollectionReport() {
  const activeSession = useAuthStore(s => s.currentSession?.session_year) || ''
  const [className, setClassName] = useState('')
  const [section, setSection] = useState('')

  const { data: classes = [] } = useQuery({
    queryKey: ['classes-monthly-collection'],
    queryFn: () => masterApi.classes().then(listOf),
  })
  const { data: sections = [] } = useQuery({
    queryKey: ['sections-monthly-collection'],
    queryFn: () => masterApi.getSectionMaster().then(listOf),
  })

  const params = {
    session: activeSession,
    ...(className && { class_id: className }),
    ...(section && { section_id: section }),
  }

  const { data, isLoading } = useQuery({
    queryKey: ['monthly-collection', params],
    queryFn: () => feeApi.monthlyReport(params).then(r => r.data),
  })

  const months = data?.months || []
  const chartData = months.map(m => ({ month: m.month_name.slice(0, 3), amount: m.amount }))

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-800">Monthly Collection Report</h1>
        <p className="text-sm text-gray-500 mt-1">Total fee collected each month, for the active session</p>
      </div>

      <div className="card p-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="stat-card"><p className="stat-label">Total Collected</p><p className="stat-value text-green-600">{inr(data?.total_amount)}</p></div>
        <div className="stat-card"><p className="stat-label">Total Transactions</p><p className="stat-value">{data?.total_receipts || 0}</p></div>
      </div>

      <div className="card p-5">
        <h3 className="text-sm font-bold text-gray-900 mb-4">Month-wise Collection (₹)</h3>
        {isLoading ? (
          <div className="h-[280px] bg-gray-50 rounded animate-pulse" />
        ) : months.length === 0 ? (
          <div className="h-[120px] flex items-center justify-center text-sm text-gray-400">No data</div>
        ) : (
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={chartData} margin={{ top: 0, right: 0, left: -15, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false}
                tickFormatter={v => `₹${(v / 1000).toFixed(0)}k`} />
              <Tooltip contentStyle={{ borderRadius: 10, border: '1px solid #e2e8f0', fontSize: 12 }} formatter={v => inr(v)} />
              <Bar dataKey="amount" name="Collected" fill="#16a34a" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>

      <div className="table-container">
        <table className="data-table">
          <thead>
            <tr><th>Month</th><th className="text-right">Transactions</th><th className="text-right">Amount Collected</th></tr>
          </thead>
          <tbody>
            {isLoading && <tr><td colSpan={3} className="text-center py-8 text-gray-400">Loading...</td></tr>}
            {!isLoading && months.length === 0 && <tr><td colSpan={3} className="text-center py-8 text-gray-400">No records found</td></tr>}
            {months.map(m => (
              <tr key={m.month}>
                <td className="font-medium text-gray-900">{m.month_name}</td>
                <td className="text-right">{m.count}</td>
                <td className="text-right font-semibold text-green-600">{inr(m.amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
