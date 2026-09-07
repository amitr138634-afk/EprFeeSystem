import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import {
  BadgeIndianRupee, Wallet, Lock, RefreshCw, Save, X,
  CheckCircle2, TrendingUp, ShieldMinus,
} from 'lucide-react'
import { salaryMonthlyApi } from '../../services/api'
import useAuthStore from '../../store/authStore'
import { confirmDelete } from '../../utils/confirmDelete'

const MONTHS = [
  { v: 'apr', l: 'April' }, { v: 'may', l: 'May' }, { v: 'jun', l: 'June' }, { v: 'jul', l: 'July' },
  { v: 'aug', l: 'August' }, { v: 'sep', l: 'September' }, { v: 'oct', l: 'October' }, { v: 'nov', l: 'November' },
  { v: 'dec', l: 'December' }, { v: 'jan', l: 'January' }, { v: 'feb', l: 'February' }, { v: 'mar', l: 'March' },
]

const fmt = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`
const num = (v) => parseFloat(v) || 0

function EditSalaryModal({ row, onClose }) {
  const qc = useQueryClient()
  const [form, setForm] = useState({
    basic: row.basic, hra: row.hra, ta: row.ta, da: row.da,
    pf: row.pf, esi: row.esi, tds: row.tds, other_deduction: row.other_deduction,
    bank_name: row.bank_name, account_no: row.account_no, ifsc_code: row.ifsc_code,
  })
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }))

  const actualSalary = num(form.basic) + num(form.hra) + num(form.ta) + num(form.da)
  const deductions = num(form.pf) + num(form.esi) + num(form.tds) + num(form.other_deduction)
  const netSalary = actualSalary - deductions

  const saveMutation = useMutation({
    mutationFn: () => salaryMonthlyApi.update(row.id, { ...form, actual_salary: actualSalary, net_salary: netSalary }),
    onSuccess: () => {
      toast.success('Salary updated!')
      qc.invalidateQueries(['salary-monthly'])
      onClose()
    },
    onError: e => toast.error(e.response?.data?.detail || 'Failed to save'),
  })

  const Field = ({ label, name }) => (
    <div>
      <label className="block text-xs font-semibold text-gray-500 dark:text-slate-400 mb-1 uppercase tracking-wide">{label}</label>
      <div className="relative">
        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm">₹</span>
        <input
          type="number" min="0"
          className="w-full border border-gray-300 rounded-lg pl-7 pr-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-100"
          value={form[name]} onChange={e => set(name, e.target.value)}
        />
      </div>
    </div>
  )

  return (
    <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-2xl max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 dark:border-slate-800">
          <div>
            <p className="font-bold text-gray-900 dark:text-white">{row.full_name}</p>
            <p className="text-xs text-gray-400 dark:text-slate-500">{row.employee_id} · {row.department} · {row.designation}</p>
          </div>
          <button onClick={onClose} className="p-2 rounded-lg hover:bg-gray-100 text-gray-400 hover:text-gray-700 dark:hover:bg-slate-800 dark:hover:text-slate-200">
            <X size={18} />
          </button>
        </div>

        <div className="px-6 py-5 space-y-5">
          <div>
            <div className="flex items-center gap-2 mb-3">
              <TrendingUp size={15} className="text-green-600" />
              <p className="text-xs font-bold text-gray-600 dark:text-slate-400 uppercase tracking-widest">Earnings</p>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <Field label="Basic" name="basic" />
              <Field label="HRA" name="hra" />
              <Field label="TA" name="ta" />
              <Field label="DA" name="da" />
            </div>
          </div>

          <div>
            <div className="flex items-center gap-2 mb-3">
              <ShieldMinus size={15} className="text-red-500" />
              <p className="text-xs font-bold text-gray-600 dark:text-slate-400 uppercase tracking-widest">Deductions</p>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <Field label="PF" name="pf" />
              <Field label="ESI" name="esi" />
              <Field label="TDS" name="tds" />
              <Field label="Other" name="other_deduction" />
            </div>
          </div>

          <div className="flex items-center justify-between p-4 bg-green-50 border border-green-200 rounded-xl dark:bg-green-500/10 dark:border-green-500/25">
            <span className="font-bold text-green-800 dark:text-green-300 flex items-center gap-2">
              <Wallet size={16} /> Net Salary
            </span>
            <span className="text-2xl font-bold text-green-700 dark:text-green-400">{fmt(netSalary)}</span>
          </div>

          <div>
            <div className="flex items-center gap-2 mb-3">
              <p className="text-xs font-bold text-gray-600 dark:text-slate-400 uppercase tracking-widest">Bank Details</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                { label: 'Bank Name', name: 'bank_name' },
                { label: 'Account No', name: 'account_no' },
                { label: 'IFSC Code', name: 'ifsc_code' },
              ].map(f => (
                <div key={f.name}>
                  <label className="block text-xs font-semibold text-gray-500 dark:text-slate-400 mb-1 uppercase tracking-wide">{f.label}</label>
                  <input
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-100"
                    value={form[f.name]} onChange={e => set(f.name, e.target.value)}
                  />
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-gray-100 dark:border-slate-800">
          <button onClick={onClose} className="btn-secondary">Cancel</button>
          <button onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending} className="btn-primary">
            {saveMutation.isPending ? <><RefreshCw size={14} className="animate-spin" /> Saving...</> : <><Save size={14} /> Save</>}
          </button>
        </div>
      </div>
    </div>
  )
}

export default function GenerateSalary() {
  const activeSession = useAuthStore(s => s.currentSession?.session_year) || ''
  const [month, setMonth] = useState('apr')
  const [editing, setEditing] = useState(null)
  const qc = useQueryClient()

  const { data, isLoading } = useQuery({
    queryKey: ['salary-monthly', month],
    queryFn: () => salaryMonthlyApi.list(month).then(r => r.data),
  })
  const rows = data?.salaries || []
  const isFinalized = !!data?.is_finalized

  const generateMutation = useMutation({
    mutationFn: () => salaryMonthlyApi.generate(month),
    onSuccess: (res) => {
      toast.success(res.data?.detail || 'Salary generated!')
      qc.invalidateQueries(['salary-monthly'])
    },
    onError: e => toast.error(e.response?.data?.detail || 'Failed to generate salary'),
  })

  const finalizeMutation = useMutation({
    mutationFn: () => salaryMonthlyApi.finalize(month),
    onSuccess: (res) => {
      toast.success(res.data?.detail || 'Salary finalized!')
      qc.invalidateQueries(['salary-monthly'])
    },
    onError: e => toast.error(e.response?.data?.detail || 'Failed to finalize salary'),
  })

  const handleFinalize = async () => {
    const ok = await confirmDelete(
      'Editing and regeneration will be locked after this.',
      { title: `Finalize salary for ${MONTHS.find(m => m.v === month)?.l} ${activeSession}?`, confirmButtonText: 'Yes, finalize' }
    )
    if (ok) finalizeMutation.mutate()
  }

  const totalNet = rows.reduce((s, r) => s + r.net_salary, 0)

  return (
    <div className="space-y-5">
      <div className="page-header">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-500/10 flex items-center justify-center text-blue-600 dark:text-blue-400 shrink-0">
            <BadgeIndianRupee size={20} />
          </div>
          <div>
            <h1 className="page-title">Generate Salary</h1>
            <p className="page-sub">Generate and manage month-wise staff payroll</p>
          </div>
        </div>
      </div>

      <div className="card p-5">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
          <div>
            <label className="form-label">Month</label>
            <select className="form-select" value={month} onChange={e => setMonth(e.target.value)}>
              {MONTHS.map(m => <option key={m.v} value={m.v}>{m.l}</option>)}
            </select>
          </div>
          <div>
            <label className="form-label">Session</label>
            <input className="form-input" value={activeSession} disabled />
            <p className="text-xs text-gray-400 mt-1">Locked to your active session — determined automatically.</p>
          </div>
          <div>
            <button
              onClick={() => generateMutation.mutate()}
              disabled={generateMutation.isPending || isFinalized}
              className="btn-primary w-full"
            >
              {generateMutation.isPending ? <><RefreshCw size={14} className="animate-spin" /> Generating...</> : <><Wallet size={14} /> Generate Salary</>}
            </button>
          </div>
        </div>
        {isFinalized && (
          <div className="mt-4 flex items-center gap-2 text-sm text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 dark:bg-amber-500/10 dark:border-amber-500/25 dark:text-amber-300">
            <Lock size={14} /> This month is finalized — view only. Generation and editing are disabled.
          </div>
        )}
      </div>

      {rows.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          <div className="rounded-xl border p-4 bg-blue-50 border-blue-200 text-blue-700 dark:bg-blue-500/10 dark:border-blue-500/25 dark:text-blue-300">
            <p className="text-xs font-semibold uppercase tracking-wide opacity-70">Staff</p>
            <p className="text-xl font-bold">{rows.length}</p>
          </div>
          <div className="rounded-xl border p-4 bg-green-50 border-green-200 text-green-700 dark:bg-green-500/10 dark:border-green-500/25 dark:text-green-300">
            <p className="text-xs font-semibold uppercase tracking-wide opacity-70">Total Net Payroll</p>
            <p className="text-xl font-bold">{fmt(totalNet)}</p>
          </div>
          <div className={`rounded-xl border p-4 ${isFinalized ? 'bg-gray-50 border-gray-200 text-gray-700 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-300' : 'bg-yellow-50 border-yellow-200 text-yellow-700 dark:bg-yellow-500/10 dark:border-yellow-500/25 dark:text-yellow-300'}`}>
            <p className="text-xs font-semibold uppercase tracking-wide opacity-70">Status</p>
            <p className="text-xl font-bold flex items-center gap-1.5">
              {isFinalized ? <><Lock size={16} /> Finalized</> : 'Draft'}
            </p>
          </div>
        </div>
      )}

      <div className="table-container">
        {isLoading ? (
          <div className="flex items-center justify-center py-16">
            <RefreshCw size={20} className="animate-spin text-blue-400" />
            <span className="ml-3 text-sm text-gray-400">Loading...</span>
          </div>
        ) : rows.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-gray-400">
            <Wallet size={36} className="mb-3 opacity-30" />
            <p className="font-medium">No salary generated for this month yet</p>
            <p className="text-sm mt-1">Click "Generate Salary" above to create it from each staff member's salary structure.</p>
          </div>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>#</th><th>Staff</th><th>Department</th>
                <th>Basic</th><th>HRA</th><th>TA</th><th>DA</th>
                <th>Deductions</th><th>Net Salary</th><th>Bank</th><th>Action</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => {
                const ded = r.pf + r.esi + r.tds + r.other_deduction
                return (
                  <tr key={r.id}>
                    <td className="text-gray-400 text-xs">{i + 1}</td>
                    <td>
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-full bg-blue-100 dark:bg-blue-500/20 flex items-center justify-center text-blue-700 dark:text-blue-300 font-bold text-xs shrink-0">
                          {r.full_name?.[0]}
                        </div>
                        <div>
                          <p className="text-sm font-medium text-gray-900 dark:text-slate-100">{r.full_name}</p>
                          <p className="text-xs text-gray-400 dark:text-slate-500">{r.employee_id}</p>
                        </div>
                      </div>
                    </td>
                    <td>
                      <p className="text-sm text-gray-700 dark:text-slate-300">{r.department || '—'}</p>
                      <p className="text-xs text-gray-400 dark:text-slate-500">{r.designation}</p>
                    </td>
                    <td className="text-sm text-gray-700 dark:text-slate-300 whitespace-nowrap">{fmt(r.basic)}</td>
                    <td className="text-sm text-gray-700 dark:text-slate-300 whitespace-nowrap">{fmt(r.hra)}</td>
                    <td className="text-sm text-gray-700 dark:text-slate-300 whitespace-nowrap">{fmt(r.ta)}</td>
                    <td className="text-sm text-gray-700 dark:text-slate-300 whitespace-nowrap">{fmt(r.da)}</td>
                    <td>
                      {ded > 0 ? (
                        <span className="text-xs px-2 py-0.5 rounded-full bg-red-50 text-red-600 dark:bg-red-500/15 dark:text-red-300 font-semibold">-{fmt(ded)}</span>
                      ) : <span className="text-gray-300 dark:text-slate-600">—</span>}
                    </td>
                    <td className="font-bold text-green-700 dark:text-green-400 whitespace-nowrap">{fmt(r.net_salary)}</td>
                    <td>
                      {r.bank_name ? (
                        <div>
                          <p className="text-xs font-medium text-gray-700 dark:text-slate-300">{r.bank_name}</p>
                          <p className="text-xs text-gray-400 dark:text-slate-500">{r.account_no ? `****${String(r.account_no).slice(-4)}` : '—'}</p>
                        </div>
                      ) : <span className="text-gray-300 dark:text-slate-600 text-xs">—</span>}
                    </td>
                    <td>
                      {isFinalized ? (
                        <span className="inline-flex items-center gap-1 text-xs text-gray-400"><CheckCircle2 size={13} /> Locked</span>
                      ) : (
                        <button
                          onClick={() => setEditing(r)}
                          className="px-3 py-1.5 rounded-lg bg-blue-50 text-blue-600 hover:bg-blue-100 dark:bg-blue-500/15 dark:text-blue-300 dark:hover:bg-blue-500/25 text-xs font-semibold transition-colors"
                        >
                          Edit
                        </button>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>

      {rows.length > 0 && !isFinalized && (
        <div className="flex justify-end">
          <button onClick={handleFinalize} disabled={finalizeMutation.isPending} className="btn-primary btn-lg bg-gray-900 hover:bg-black">
            {finalizeMutation.isPending ? <><RefreshCw size={16} className="animate-spin" /> Finalizing...</> : <><Lock size={16} /> Finalize Salary</>}
          </button>
        </div>
      )}

      {editing && <EditSalaryModal row={editing} onClose={() => setEditing(null)} />}
    </div>
  )
}
