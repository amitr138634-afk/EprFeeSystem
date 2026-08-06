import { useState, useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { Landmark, CheckSquare, Square, Printer, RefreshCw } from 'lucide-react'
import { salaryMonthlyApi } from '../../services/api'
import useAuthStore from '../../store/authStore'

const MONTHS = [
  { v: 'apr', l: 'April' }, { v: 'may', l: 'May' }, { v: 'jun', l: 'June' }, { v: 'jul', l: 'July' },
  { v: 'aug', l: 'August' }, { v: 'sep', l: 'September' }, { v: 'oct', l: 'October' }, { v: 'nov', l: 'November' },
  { v: 'dec', l: 'December' }, { v: 'jan', l: 'January' }, { v: 'feb', l: 'February' }, { v: 'mar', l: 'March' },
]

const fmt = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`

// Reads the same month-wise payroll (StaffSalaryMonthly) Generate Salary
// writes to — a bank letter can only be produced for a month that's
// already been generated (nothing new is stored here).
export default function BankLetter() {
  const navigate = useNavigate()
  const activeSession = useAuthStore(s => s.currentSession?.session_year) || ''
  const [month, setMonth] = useState('apr')
  const [selected, setSelected] = useState(new Set())

  const { data, isLoading } = useQuery({
    queryKey: ['salary-monthly', month],
    queryFn: () => salaryMonthlyApi.list(month).then(r => r.data),
  })
  const rows = data?.salaries || []

  const bankReady = useMemo(() => rows.filter(r => r.bank_name && r.account_no && r.ifsc_code), [rows])

  const toggleOne = (id) => setSelected(prev => {
    const next = new Set(prev)
    next.has(id) ? next.delete(id) : next.add(id)
    return next
  })
  const allSelected = bankReady.length > 0 && bankReady.every(r => selected.has(r.id))
  const toggleAll = () => setSelected(allSelected ? new Set() : new Set(bankReady.map(r => r.id)))

  const handleGenerate = () => {
    const chosen = rows.filter(r => selected.has(r.id))
    sessionStorage.setItem('bankletter-data', JSON.stringify({ rows: chosen, month: MONTHS.find(m => m.v === month)?.l, session: activeSession }))
    navigate('/administration/bank-letter/print')
  }

  return (
    <div className="space-y-5">
      <div className="page-header">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-500/10 flex items-center justify-center text-indigo-600 dark:text-indigo-400 shrink-0">
            <Landmark size={20} />
          </div>
          <div>
            <h1 className="page-title">Bank Letter</h1>
            <p className="page-sub">Select staff from a generated month's payroll to produce bank transfer letters</p>
          </div>
        </div>
      </div>

      <div className="card p-5">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="form-label">Month</label>
            <select className="form-select" value={month} onChange={e => { setMonth(e.target.value); setSelected(new Set()) }}>
              {MONTHS.map(m => <option key={m.v} value={m.v}>{m.l}</option>)}
            </select>
          </div>
          <div>
            <label className="form-label">Session</label>
            <input className="form-input" value={activeSession} disabled />
          </div>
        </div>
      </div>

      <div className="table-container">
        {isLoading ? (
          <div className="flex items-center justify-center py-16">
            <RefreshCw size={20} className="animate-spin text-indigo-400" />
            <span className="ml-3 text-sm text-gray-400">Loading...</span>
          </div>
        ) : rows.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-gray-400">
            <Landmark size={36} className="mb-3 opacity-30" />
            <p className="font-medium">No salary generated for this month yet</p>
            <p className="text-sm mt-1">Generate salary from Administration → Generate Salary first.</p>
          </div>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th className="w-10">
                  <button onClick={toggleAll} className="btn-icon">
                    {allSelected ? <CheckSquare size={16} className="text-indigo-600" /> : <Square size={16} />}
                  </button>
                </th>
                <th>Staff</th><th>Department</th><th>Bank</th><th>Account No</th><th>IFSC</th>
                <th className="text-right">Net Salary</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(r => {
                const ready = r.bank_name && r.account_no && r.ifsc_code
                return (
                  <tr
                    key={r.id}
                    className={ready ? 'cursor-pointer' : 'opacity-40'}
                    onClick={() => ready && toggleOne(r.id)}
                    title={ready ? '' : 'Missing bank details — set them in Salary Detail first'}
                  >
                    <td onClick={e => e.stopPropagation()}>
                      <button onClick={() => ready && toggleOne(r.id)} className="btn-icon" disabled={!ready}>
                        {selected.has(r.id) ? <CheckSquare size={16} className="text-indigo-600" /> : <Square size={16} />}
                      </button>
                    </td>
                    <td>
                      <p className="text-sm font-medium text-gray-900 dark:text-slate-100">{r.full_name}</p>
                      <p className="text-xs text-gray-400 dark:text-slate-500">{r.employee_id}</p>
                    </td>
                    <td>
                      <p className="text-sm text-gray-700 dark:text-slate-300">{r.department || '—'}</p>
                      <p className="text-xs text-gray-400 dark:text-slate-500">{r.designation}</p>
                    </td>
                    <td className="text-sm text-gray-700 dark:text-slate-300">{r.bank_name || '—'}</td>
                    <td className="text-sm text-gray-700 dark:text-slate-300">{r.account_no || '—'}</td>
                    <td className="text-sm text-gray-700 dark:text-slate-300">{r.ifsc_code || '—'}</td>
                    <td className="text-right font-bold text-green-700 dark:text-green-400 whitespace-nowrap">{fmt(r.net_salary)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>

      {rows.length > 0 && (
        <div className="flex justify-end">
          <button onClick={handleGenerate} disabled={selected.size === 0} className="btn-primary btn-lg">
            <Printer size={18} /> Generate Bank Letter{selected.size > 1 ? 's' : ''} ({selected.size})
          </button>
        </div>
      )}
    </div>
  )
}
