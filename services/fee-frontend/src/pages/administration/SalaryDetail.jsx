import { useState, useEffect } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import {
  Users, Building2, Wallet, TrendingUp, Search,
  X, Save, BadgeIndianRupee, Landmark,
  ShieldMinus, RefreshCw,
} from 'lucide-react'
import { staffSalaryApi } from '../../services/api'

/* ── helpers ── */
const fmt = (n) => n ? `₹${Number(n).toLocaleString('en-IN')}` : '—'
const num = (v) => parseFloat(v) || 0

/* ── Salary Modal ── */
function SalaryModal({ staff, onClose }) {
  const qc = useQueryClient()
  const sd = staff.salary_detail

  const [form, setForm] = useState({
    ctc:             sd?.ctc           ?? '',
    basic:           sd?.basic         ?? 0,
    hra:             sd?.hra           ?? 0,
    ta:              sd?.ta            ?? 0,
    da:              sd?.da            ?? 0,
    actual_salary:   sd?.actual_salary  ?? 0,
    pf:              sd?.pf            ?? 0,
    esi:             sd?.esi           ?? 0,
    tds:             sd?.tds           ?? 0,
    other_deduction: sd?.other_deduction ?? 0,
    net_salary:      sd?.net_salary     ?? 0,
    bank_name:       sd?.bank_name     ?? '',
    account_no:      sd?.account_no    ?? '',
    ifsc_code:       sd?.ifsc_code     ?? '',
  })

  const ctcMode = form.ctc !== '' && form.ctc !== null

  useEffect(() => {
    if (!ctcMode) return
    const ctc   = num(form.ctc)
    const basic = +(ctc * 0.40).toFixed(2)
    const hra   = +(basic * 0.50).toFixed(2)
    const ta    = +(ctc * 0.05).toFixed(2)
    const da    = +(basic * 0.10).toFixed(2)
    const actual = +(basic + hra + ta + da).toFixed(2)
    const ded    = num(form.pf) + num(form.esi) + num(form.tds) + num(form.other_deduction)
    setForm(f => ({ ...f, basic, hra, ta, da, actual_salary: actual, net_salary: +(actual - ded).toFixed(2) }))
  }, [form.ctc])

  useEffect(() => {
    if (ctcMode) return
    const actual = +(num(form.basic) + num(form.hra) + num(form.ta) + num(form.da)).toFixed(2)
    const ded    = num(form.pf) + num(form.esi) + num(form.tds) + num(form.other_deduction)
    setForm(f => ({ ...f, actual_salary: actual, net_salary: +(actual - ded).toFixed(2) }))
  }, [form.basic, form.hra, form.ta, form.da, form.pf, form.esi, form.tds, form.other_deduction])

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }))

  const saveMutation = useMutation({
    mutationFn: () => staffSalaryApi.save(staff.staff_id, form),
    onSuccess: () => {
      toast.success('Salary saved!')
      qc.invalidateQueries(['salary-detail'])
      onClose()
    },
    onError: e => toast.error(e.response?.data?.detail || 'Failed to save'),
  })

  const Field = ({ label, name, readOnly, highlight }) => (
    <div>
      <label className="block text-xs font-semibold text-gray-500 dark:text-slate-400 mb-1 uppercase tracking-wide">{label}</label>
      <div className="relative">
        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm">₹</span>
        <input
          type="number"
          min="0"
          className={`w-full border rounded-lg pl-7 pr-3 py-2 text-sm transition-all
            ${readOnly
              ? 'bg-gray-50 border-gray-200 text-gray-500 cursor-not-allowed dark:bg-slate-800/60 dark:border-slate-700 dark:text-slate-400'
              : 'bg-white border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-slate-800 dark:border-slate-700 dark:text-slate-100'}
            ${highlight ? 'font-semibold text-green-700 border-green-300 bg-green-50 dark:text-green-300 dark:border-green-500/40 dark:bg-green-500/10' : ''}
          `}
          readOnly={readOnly}
          value={form[name]}
          onChange={e => !readOnly && set(name, e.target.value)}
        />
        {readOnly && <span className="absolute right-2 top-1/2 -translate-y-1/2 text-xs text-gray-400">auto</span>}
      </div>
    </div>
  )

  return (
    <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-2xl max-h-[92vh] overflow-y-auto">

        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-blue-100 dark:bg-blue-500/20 flex items-center justify-center font-bold text-blue-700 dark:text-blue-300 text-sm">
              {staff.full_name?.[0]}
            </div>
            <div>
              <p className="font-bold text-gray-900 dark:text-white">{staff.full_name}</p>
              <p className="text-xs text-gray-400 dark:text-slate-500">{staff.employee_id} · {staff.department} · {staff.designation}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 rounded-lg hover:bg-gray-100 text-gray-400 hover:text-gray-700 dark:hover:bg-slate-800 dark:hover:text-slate-200">
            <X size={18} />
          </button>
        </div>

        <div className="px-6 py-5 space-y-5">

          {/* CTC toggle */}
          <div className="p-4 rounded-xl bg-blue-50 border border-blue-200 dark:bg-blue-500/10 dark:border-blue-500/25">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <BadgeIndianRupee size={16} className="text-blue-600 dark:text-blue-400" />
                <span className="text-sm font-semibold text-blue-800 dark:text-blue-300">CTC Mode</span>
              </div>
              <button
                type="button"
                onClick={() => set('ctc', ctcMode ? '' : '')}
                className="text-xs text-blue-600 dark:text-blue-400 underline"
              >
                {ctcMode ? 'Switch to manual' : 'Enter CTC'}
              </button>
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-500 dark:text-slate-400 mb-1 uppercase tracking-wide">
                CTC (Annual) {ctcMode && <span className="text-blue-500 dark:text-blue-400 ml-1">— auto-calculating all fields</span>}
              </label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm">₹</span>
                <input
                  type="number" min="0"
                  className="w-full border border-blue-300 rounded-lg pl-7 pr-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-slate-800 dark:border-blue-500/40 dark:text-slate-100"
                  placeholder="Enter annual CTC to auto-fill all fields..."
                  value={form.ctc}
                  onChange={e => set('ctc', e.target.value)}
                />
              </div>
            </div>
          </div>

          {/* Earnings */}
          <div>
            <div className="flex items-center gap-2 mb-3">
              <TrendingUp size={15} className="text-green-600" />
              <p className="text-xs font-bold text-gray-600 dark:text-slate-400 uppercase tracking-widest">Earnings</p>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <Field label="Basic"         name="basic"         readOnly={ctcMode} />
              <Field label="HRA"           name="hra"           readOnly={ctcMode} />
              <Field label="TA"            name="ta"            readOnly={ctcMode} />
              <Field label="DA"            name="da"            readOnly={ctcMode} />
              <Field label="Actual Salary" name="actual_salary" readOnly={true} highlight />
            </div>
          </div>

          {/* Deductions */}
          <div>
            <div className="flex items-center gap-2 mb-3">
              <ShieldMinus size={15} className="text-red-500" />
              <p className="text-xs font-bold text-gray-600 dark:text-slate-400 uppercase tracking-widest">Deductions</p>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <Field label="PF"    name="pf" />
              <Field label="ESI"   name="esi" />
              <Field label="TDS"   name="tds" />
              <Field label="Other" name="other_deduction" />
            </div>
          </div>

          {/* Net Salary */}
          <div className="flex items-center justify-between p-4 bg-green-50 border border-green-200 rounded-xl dark:bg-green-500/10 dark:border-green-500/25">
            <span className="font-bold text-green-800 dark:text-green-300 flex items-center gap-2">
              <Wallet size={16} /> Net Salary / Month
            </span>
            <span className="text-2xl font-bold text-green-700 dark:text-green-400">
              ₹{Number(form.net_salary).toLocaleString('en-IN')}
            </span>
          </div>

          {/* Bank Details */}
          <div>
            <div className="flex items-center gap-2 mb-3">
              <Landmark size={15} className="text-indigo-600" />
              <p className="text-xs font-bold text-gray-600 dark:text-slate-400 uppercase tracking-widest">Bank Details</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                { label: 'Bank Name',  name: 'bank_name',  placeholder: 'e.g. SBI',        type: 'text' },
                { label: 'Account No', name: 'account_no', placeholder: 'Account number',  type: 'text' },
                { label: 'IFSC Code',  name: 'ifsc_code',  placeholder: 'e.g. SBIN0001234', type: 'text' },
              ].map(f => (
                <div key={f.name}>
                  <label className="block text-xs font-semibold text-gray-500 dark:text-slate-400 mb-1 uppercase tracking-wide">{f.label}</label>
                  <input
                    type={f.type}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent dark:bg-slate-800 dark:border-slate-700 dark:text-slate-100"
                    placeholder={f.placeholder}
                    value={form[f.name]}
                    onChange={e => set(f.name, e.target.value)}
                  />
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-gray-100 dark:border-slate-800">
          <button onClick={onClose} className="btn-secondary">Cancel</button>
          <button
            onClick={() => saveMutation.mutate()}
            disabled={saveMutation.isPending}
            className="btn-primary"
          >
            {saveMutation.isPending
              ? <><RefreshCw size={14} className="animate-spin" /> Saving...</>
              : <><Save size={14} /> Save Salary</>}
          </button>
        </div>
      </div>
    </div>
  )
}

/* ── Main Page ── */
export default function SalaryDetail() {
  const [deptFilter, setDeptFilter] = useState('')
  const [search, setSearch]         = useState('')
  const [editing, setEditing]       = useState(null)

  const { data: depts = [] } = useQuery({
    queryKey: ['fee-departments'],
    queryFn: () => staffSalaryApi.depts().then(r => {
      const d = r.data
      return Array.isArray(d) ? d : (d?.results ?? [])
    }),
    staleTime: 60_000,
  })

  const { data: rawStaff, isLoading, error: staffError } = useQuery({
    queryKey: ['fee-salary-detail', deptFilter],
    queryFn: () =>
      staffSalaryApi.list({ staff_type: 'teaching', department: deptFilter || undefined })
        .then(r => {
          const d = r.data
          return Array.isArray(d) ? d : (d?.results ?? [])
        }),
    staleTime: 0,
  })
  const staff = Array.isArray(rawStaff) ? rawStaff : []

  const filtered = staff.filter(s => {
    const q = search.toLowerCase()
    return !q || s.full_name?.toLowerCase().includes(q) || s.employee_id?.toLowerCase().includes(q)
  })

  const totalPayroll = staff.reduce((sum, s) => sum + (s.salary_detail?.net_salary || 0), 0)
  const configured   = staff.filter(s => s.salary_detail).length

  return (
    <div className="space-y-5">

      {/* Header */}
      <div className="page-header">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-500/10 flex items-center justify-center text-blue-600 dark:text-blue-400 shrink-0">
            <BadgeIndianRupee size={20} />
          </div>
          <div>
            <h1 className="page-title">Salary Detail</h1>
            <p className="page-sub">Manage teaching staff salary structure &amp; bank details</p>
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Total Staff',     value: staff.length,                                                       color: 'bg-blue-50   border-blue-200   text-blue-700   dark:bg-blue-500/10   dark:border-blue-500/25   dark:text-blue-300',   dot: 'bg-blue-500'   },
          { label: 'Salary Set',      value: configured,                                                          color: 'bg-green-50  border-green-200  text-green-700  dark:bg-green-500/10  dark:border-green-500/25  dark:text-green-300',  dot: 'bg-green-500'  },
          { label: 'Pending',         value: staff.length - configured,                                           color: 'bg-yellow-50 border-yellow-200 text-yellow-700 dark:bg-yellow-500/10 dark:border-yellow-500/25 dark:text-yellow-300', dot: 'bg-yellow-400' },
          { label: 'Monthly Payroll', value: `₹${Number(totalPayroll).toLocaleString('en-IN')}`,                  color: 'bg-indigo-50 border-indigo-200 text-indigo-700 dark:bg-indigo-500/10 dark:border-indigo-500/25 dark:text-indigo-300', dot: 'bg-indigo-500' },
        ].map(s => (
          <div key={s.label} className={`rounded-xl border p-4 ${s.color}`}>
            <div className="flex items-center gap-2 mb-1">
              <span className={`w-2 h-2 rounded-full ${s.dot}`} />
              <p className="text-xs font-semibold uppercase tracking-wide opacity-70">{s.label}</p>
            </div>
            <p className="text-xl font-bold">{s.value}</p>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="card p-4">
        <div className="flex flex-wrap gap-3 items-center">
          <div className="relative flex-1 min-w-[180px]">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input className="form-input pl-9 py-2 text-sm" placeholder="Search staff name or ID..."
              value={search} onChange={e => setSearch(e.target.value)} />
          </div>
          <div className="flex items-center gap-2">
            <Building2 size={15} className="text-gray-400 shrink-0" />
            <select className="form-select py-2 text-sm min-w-[160px]"
              value={deptFilter} onChange={e => setDeptFilter(e.target.value)}>
              <option value="">All Departments</option>
              {depts.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="table-container">
        {staffError ? (
          <div className="flex flex-col items-center justify-center py-16 text-red-500">
            <p className="font-semibold">Failed to load staff data</p>
            <p className="text-sm mt-1 text-gray-400">{staffError?.response?.data?.detail || staffError?.message || 'Unknown error'}</p>
          </div>
        ) : isLoading ? (
          <div className="flex items-center justify-center py-16">
            <RefreshCw size={20} className="animate-spin text-blue-400" />
            <span className="ml-3 text-sm text-gray-400">Loading staff...</span>
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-gray-400">
            <Users size={36} className="mb-3 opacity-30" />
            <p className="font-medium">No teaching staff found</p>
          </div>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Staff</th>
                <th>Department</th>
                <th>Basic</th>
                <th>HRA</th>
                <th>TA</th>
                <th>DA</th>
                <th>Deductions</th>
                <th>Net Salary</th>
                <th>Bank</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((s, i) => {
                const sd = s.salary_detail
                const totalDed = sd ? (sd.pf + sd.esi + sd.tds + sd.other_deduction) : 0
                return (
                  <tr key={s.staff_id}>
                    <td className="text-gray-400 text-xs">{i + 1}</td>

                    <td>
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-full bg-blue-100 dark:bg-blue-500/20 flex items-center justify-center text-blue-700 dark:text-blue-300 font-bold text-xs shrink-0">
                          {s.full_name?.[0]}
                        </div>
                        <div>
                          <p className="text-sm font-medium text-gray-900 dark:text-slate-100">{s.full_name}</p>
                          <p className="text-xs text-gray-400 dark:text-slate-500">{s.employee_id}</p>
                        </div>
                      </div>
                    </td>

                    <td>
                      <div>
                        <p className="text-sm text-gray-700 dark:text-slate-300">{s.department || '—'}</p>
                        <p className="text-xs text-gray-400 dark:text-slate-500">{s.designation || ''}</p>
                      </div>
                    </td>

                    <td className="text-sm text-gray-700 dark:text-slate-300 whitespace-nowrap">{fmt(sd?.basic)}</td>
                    <td className="text-sm text-gray-700 dark:text-slate-300 whitespace-nowrap">{fmt(sd?.hra)}</td>
                    <td className="text-sm text-gray-700 dark:text-slate-300 whitespace-nowrap">{fmt(sd?.ta)}</td>
                    <td className="text-sm text-gray-700 dark:text-slate-300 whitespace-nowrap">{fmt(sd?.da)}</td>

                    <td>
                      {sd && totalDed > 0 ? (
                        <span className="text-xs px-2 py-0.5 rounded-full bg-red-50 text-red-600 dark:bg-red-500/15 dark:text-red-300 font-semibold">
                          -{fmt(totalDed)}
                        </span>
                      ) : <span className="text-gray-300 dark:text-slate-600">—</span>}
                    </td>

                    <td>
                      {sd?.net_salary > 0 ? (
                        <span className="font-bold text-green-700 dark:text-green-400 whitespace-nowrap">{fmt(sd.net_salary)}</span>
                      ) : (
                        <span className="text-xs px-2 py-0.5 rounded-full bg-yellow-100 text-yellow-700 dark:bg-yellow-500/15 dark:text-yellow-300 font-semibold">Not set</span>
                      )}
                    </td>

                    <td>
                      {sd?.bank_name ? (
                        <div>
                          <p className="text-xs font-medium text-gray-700 dark:text-slate-300">{sd.bank_name}</p>
                          <p className="text-xs text-gray-400 dark:text-slate-500">{sd.account_no ? `****${sd.account_no.slice(-4)}` : '—'}</p>
                        </div>
                      ) : <span className="text-gray-300 dark:text-slate-600 text-xs">—</span>}
                    </td>

                    <td>
                      <button
                        onClick={() => setEditing(s)}
                        className="px-3 py-1.5 rounded-lg bg-blue-50 text-blue-600 hover:bg-blue-100 dark:bg-blue-500/15 dark:text-blue-300 dark:hover:bg-blue-500/25 text-xs font-semibold transition-colors"
                      >
                        {sd ? 'Edit' : 'Set Salary'}
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>

      {editing && <SalaryModal staff={editing} onClose={() => setEditing(null)} />}
    </div>
  )
}
