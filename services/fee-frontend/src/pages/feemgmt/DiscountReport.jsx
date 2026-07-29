import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { Search, Percent, Tag, Shuffle } from 'lucide-react'
import { feeApi, masterApi } from '../../services/api'
import useAuthStore from '../../store/authStore'

const listOf = (r) => r.data.results || r.data

const MONTHS = [
  { v: 'apr', l: 'April' }, { v: 'may', l: 'May' }, { v: 'jun', l: 'June' }, { v: 'jul', l: 'July' },
  { v: 'aug', l: 'August' }, { v: 'sep', l: 'September' }, { v: 'oct', l: 'October' }, { v: 'nov', l: 'November' },
  { v: 'dec', l: 'December' }, { v: 'jan', l: 'January' }, { v: 'feb', l: 'February' }, { v: 'mar', l: 'March' },
]

export default function DiscountReport() {
  const navigate = useNavigate()
  const activeSession = useAuthStore(s => s.currentSession?.session_year) || ''
  const [className, setClassName] = useState('')
  const [category, setCategory] = useState('')
  const [month, setMonth] = useState('')
  const [search, setSearch] = useState('')

  const { data: classes = [] } = useQuery({
    queryKey: ['classes-discount-report'],
    queryFn: () => masterApi.classes().then(listOf),
  })

  const { data: categories = [] } = useQuery({
    queryKey: ['discount-categories-report'],
    queryFn: () => feeApi.discountCategories().then(listOf),
  })

  const params = {
    session: activeSession,
    ...(className && { class_name: className }),
    ...(category && { category }),
    ...(month && { month }),
    ...(search && { search }),
  }

  const { data, isLoading, error } = useQuery({
    queryKey: ['discount-report', params],
    queryFn: () => feeApi.discountReport(params).then(r => r.data),
  })

  const rows = data?.rows || []
  const totalDiscount = data?.total_discount || 0
  const totalCount = data?.total_count || 0
  const byCategory = data?.by_category || []

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-500/15 flex items-center justify-center text-amber-600 dark:text-amber-400 shrink-0"><Percent size={20} /></div>
        <div>
          <h1 className="page-title">Discount Report</h1>
          <p className="page-sub">Which student got how much discount, under which category (or Random/manual entry)</p>
        </div>
      </div>

      <div className="card p-5">
        <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          <div>
            <label className="form-label">Class</label>
            <select className="form-select" value={className} onChange={e => setClassName(e.target.value)}>
              <option value="">All Classes</option>
              {classes.map(c => <option key={c.id} value={c.id}>{c.class_name}</option>)}
            </select>
          </div>
          <div>
            <label className="form-label">Category</label>
            <select className="form-select" value={category} onChange={e => setCategory(e.target.value)}>
              <option value="">All</option>
              <option value="random">Random (manual)</option>
              {categories.map(c => <option key={c.id} value={c.name}>{c.name}</option>)}
            </select>
          </div>
          <div>
            <label className="form-label">Month</label>
            <select className="form-select" value={month} onChange={e => setMonth(e.target.value)}>
              <option value="">All Months</option>
              {MONTHS.map(m => <option key={m.v} value={m.v}>{m.l}</option>)}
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

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="stat-card">
          <p className="stat-label">Total Discount</p>
          <p className="stat-value text-amber-600">₹{totalDiscount.toLocaleString('en-IN')}</p>
        </div>
        <div className="stat-card">
          <p className="stat-label">Records</p>
          <p className="stat-value">{totalCount}</p>
        </div>
        <div className="stat-card">
          <p className="stat-label mb-2">By Category</p>
          {byCategory.length === 0 ? (
            <p className="text-sm text-gray-400">—</p>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {byCategory.map(c => (
                <span key={c.category} className={c.category === 'Random' ? 'badge-gray' : 'badge-green'}>
                  {c.category === 'Random' ? <Shuffle size={11} className="mr-1" /> : <Tag size={11} className="mr-1" />}
                  {c.category}: ₹{c.total.toLocaleString('en-IN')}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="table-container">
        <table className="data-table">
          <thead>
            <tr>
              <th>Admission No</th><th>Student Name</th><th>Class</th><th>Section</th>
              <th>Fee Head</th><th>Month</th><th>Source</th>
              <th className="text-right">Due</th><th className="text-right">Discount</th><th>Date</th>
            </tr>
          </thead>
          <tbody>
            {isLoading && <tr><td colSpan={10} className="text-center py-8 text-gray-400">Loading...</td></tr>}
            {error && <tr><td colSpan={10} className="text-center py-8 text-red-500">{error.response?.data?.detail || 'Failed to load discount report'}</td></tr>}
            {!isLoading && !error && rows.length === 0 && <tr><td colSpan={10} className="text-center py-8 text-gray-400">No discount records found</td></tr>}
            {rows.map(r => (
              <tr key={r.id} className="hover:bg-gray-50 dark:hover:bg-slate-800/50 cursor-pointer" onClick={() => navigate(`/feemgmt/student-profile/${r.student_id}`)}>
                <td className="font-medium text-gray-900 dark:text-white">{r.admission_no}</td>
                <td>{r.student_name}</td>
                <td>{r.class_name}</td>
                <td>{r.section}</td>
                <td>{r.head_name}</td>
                <td>{r.month_name}</td>
                <td>
                  <span className={r.category_name ? 'badge-green' : 'badge-gray'}>
                    {r.category_name ? <Tag size={11} className="mr-1" /> : <Shuffle size={11} className="mr-1" />}
                    {r.category_name || 'Random'}
                  </span>
                </td>
                <td className="text-right text-gray-500">₹{r.actual_amount.toLocaleString('en-IN')}</td>
                <td className="text-right font-semibold text-amber-600">₹{r.discount_amount.toLocaleString('en-IN')}</td>
                <td className="text-gray-400 text-xs whitespace-nowrap">{new Date(r.created_at).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
