import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { BarChart3 } from 'lucide-react'
import { feeApi } from '../../services/api'

const inr = (v) => `₹${Number(v || 0).toLocaleString('en-IN')}`

const TABS = [
  { value: 'daily', label: 'Daily Sales' },
  { value: 'monthly', label: 'Monthly Sales' },
  { value: 'product', label: 'Product-wise' },
  { value: 'student', label: 'Student-wise' },
  { value: 'stock', label: 'Stock Remaining' },
  { value: 'low_stock', label: 'Low Stock' },
]

export default function UniformReports() {
  const [tab, setTab] = useState('daily')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [threshold, setThreshold] = useState(10)

  const params = {
    report_type: tab,
    ...(fromDate && toDate ? { from_date: fromDate, to_date: toDate } : {}),
    ...(tab === 'low_stock' ? { threshold } : {}),
  }

  const { data: rows = [], isLoading } = useQuery({
    queryKey: ['uniform-reports', params],
    queryFn: () => feeApi.uniformReports(params).then(r => r.data),
  })

  const showDateFilter = ['daily', 'monthly', 'product', 'student'].includes(tab)

  return (
    <div className="space-y-6">
      <div className="page-header">
        <div className="flex items-center gap-3">
          <div className="page-icon"><BarChart3 size={20} /></div>
          <div>
            <h1 className="page-title">Uniform Reports</h1>
            <p className="page-sub">Sales and stock reports for the Uniform module</p>
          </div>
        </div>
      </div>

      <div className="card p-2 flex flex-wrap gap-1">
        {TABS.map(t => (
          <button
            key={t.value}
            onClick={() => setTab(t.value)}
            className={`px-3.5 py-1.5 rounded-lg text-sm font-medium transition-colors ${tab === t.value ? 'bg-green-600 text-white' : 'text-gray-600 dark:text-slate-300 hover:bg-gray-100 dark:hover:bg-slate-800'}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {(showDateFilter || tab === 'low_stock') && (
        <div className="card p-4 flex flex-wrap items-end gap-4">
          {showDateFilter && (
            <>
              <div>
                <label className="form-label">From Date</label>
                <input type="date" className="form-input" value={fromDate} onChange={e => setFromDate(e.target.value)} />
              </div>
              <div>
                <label className="form-label">To Date</label>
                <input type="date" className="form-input" value={toDate} onChange={e => setToDate(e.target.value)} />
              </div>
            </>
          )}
          {tab === 'low_stock' && (
            <div>
              <label className="form-label">Threshold (stock ≤)</label>
              <input type="number" className="form-input w-28" value={threshold} onChange={e => setThreshold(Number(e.target.value) || 0)} />
            </div>
          )}
        </div>
      )}

      <div className="table-container">
        <table className="data-table">
          {tab === 'daily' && (
            <>
              <thead><tr><th>Date</th><th className="text-right">Invoices</th><th className="text-right">Amount</th></tr></thead>
              <tbody>
                {rows.map((r, i) => <tr key={i}><td>{r.date}</td><td className="text-right">{r.count}</td><td className="text-right font-semibold">{inr(r.amount)}</td></tr>)}
              </tbody>
            </>
          )}
          {tab === 'monthly' && (
            <>
              <thead><tr><th>Month</th><th className="text-right">Invoices</th><th className="text-right">Amount</th></tr></thead>
              <tbody>
                {rows.map((r, i) => <tr key={i}><td>{new Date(r.month).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}</td><td className="text-right">{r.count}</td><td className="text-right font-semibold">{inr(r.amount)}</td></tr>)}
              </tbody>
            </>
          )}
          {tab === 'product' && (
            <>
              <thead><tr><th>Product</th><th>Size</th><th className="text-right">Qty Sold</th><th className="text-right">Revenue</th></tr></thead>
              <tbody>
                {rows.map((r, i) => <tr key={i}><td className="font-medium text-gray-900 dark:text-white">{r.product}</td><td>{r.size || '—'}</td><td className="text-right">{r.qty_sold}</td><td className="text-right font-semibold">{inr(r.revenue)}</td></tr>)}
              </tbody>
            </>
          )}
          {tab === 'student' && (
            <>
              <thead><tr><th>Student</th><th>Admission No.</th><th className="text-right">Invoices</th><th className="text-right">Amount</th></tr></thead>
              <tbody>
                {rows.map((r, i) => <tr key={i}><td className="font-medium text-gray-900 dark:text-white">{r.student_name}</td><td>{r.admission_no}</td><td className="text-right">{r.invoices}</td><td className="text-right font-semibold">{inr(r.amount)}</td></tr>)}
              </tbody>
            </>
          )}
          {(tab === 'stock' || tab === 'low_stock') && (
            <>
              <thead><tr><th>Product</th><th>Size</th><th className="text-right">Stock</th><th className="text-right">Price</th><th className="text-right">Stock Value</th></tr></thead>
              <tbody>
                {rows.map(r => (
                  <tr key={r.id}>
                    <td className="font-medium text-gray-900 dark:text-white">{r.name}</td>
                    <td>{r.size || '—'}</td>
                    <td className={`text-right ${r.stock <= 5 ? 'text-red-600 font-semibold' : ''}`}>{r.stock}</td>
                    <td className="text-right">{inr(r.price)}</td>
                    <td className="text-right font-semibold">{inr(r.stock_value)}</td>
                  </tr>
                ))}
              </tbody>
            </>
          )}
          {isLoading && <tbody><tr><td colSpan={5} className="text-center py-8 text-gray-400">Loading...</td></tr></tbody>}
          {!isLoading && rows.length === 0 && <tbody><tr><td colSpan={5} className="text-center py-8 text-gray-400">No data found</td></tr></tbody>}
        </table>
      </div>
    </div>
  )
}
