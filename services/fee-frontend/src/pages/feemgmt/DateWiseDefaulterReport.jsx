import { useState, Fragment } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { CalendarRange, ChevronDown, ChevronRight, CalendarX2 } from 'lucide-react'
import { feeApi, masterApi } from '../../services/api'
import useAuthStore from '../../store/authStore'

const listOf = (r) => r.data.results || r.data

export default function DateWiseDefaulterReport() {
  const navigate = useNavigate()
  const activeSession = useAuthStore(s => s.currentSession?.session_year) || ''
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [className, setClassName] = useState('')
  const [section, setSection] = useState('')
  const [expanded, setExpanded] = useState(new Set())

  const { data: classes = [] } = useQuery({
    queryKey: ['classes-datewise-defaulters'],
    queryFn: () => masterApi.classes().then(listOf),
  })
  const { data: sections = [] } = useQuery({
    queryKey: ['sections-datewise-defaulters'],
    queryFn: () => masterApi.getSectionMaster().then(listOf),
  })

  const params = {
    session: activeSession,
    from_date: fromDate,
    to_date: toDate,
    ...(className && { class_id: className }),
    ...(section && { section_id: section }),
  }

  const { data, isLoading, error } = useQuery({
    queryKey: ['datewise-defaulters', params],
    queryFn: () => feeApi.dateWiseDefaulters(params).then(r => r.data),
    enabled: !!(fromDate && toDate),
  })

  const rows = data?.results || []
  const monthsCovered = data?.months || []

  const totals = rows.reduce((acc, r) => ({
    due: acc.due + r.total_due, paid: acc.paid + r.total_paid, balance: acc.balance + r.total_balance,
  }), { due: 0, paid: 0, balance: 0 })

  const toggleExpand = (studentId) => setExpanded(prev => {
    const next = new Set(prev)
    next.has(studentId) ? next.delete(studentId) : next.add(studentId)
    return next
  })

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-red-50 dark:bg-red-500/15 flex items-center justify-center text-red-600 dark:text-red-400 shrink-0"><CalendarX2 size={20} /></div>
        <div>
          <h1 className="page-title">Defaulter Date-wise</h1>
          <p className="page-sub">Pick a From–To date range — students whose fee due-date falls in that window and still owe balance, with a head-wise breakdown</p>
        </div>
      </div>

      <div className="card p-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="form-label">From Date</label>
            <input type="date" className="form-input" value={fromDate} onChange={e => setFromDate(e.target.value)} />
          </div>
          <div>
            <label className="form-label">To Date</label>
            <input type="date" className="form-input" value={toDate} onChange={e => setToDate(e.target.value)} />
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
        </div>
        {monthsCovered.length > 0 && (
          <p className="text-xs text-gray-400 mt-3 flex items-center gap-1.5">
            <CalendarRange size={13} /> Covers due month(s): {monthsCovered.join(', ')}
          </p>
        )}
      </div>

      {!fromDate || !toDate ? (
        <div className="card flex flex-col items-center justify-center py-16 text-gray-400">
          <CalendarRange size={36} className="mb-3 opacity-30" />
          <p className="font-medium">Select a From and To date to see the defaulter list</p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            <div className="stat-card"><p className="stat-label">Due (Selected Range)</p><p className="stat-value">₹{totals.due.toLocaleString('en-IN')}</p></div>
            <div className="stat-card"><p className="stat-label">Paid</p><p className="stat-value text-green-600">₹{totals.paid.toLocaleString('en-IN')}</p></div>
            <div className="stat-card"><p className="stat-label">Outstanding Balance</p><p className="stat-value text-red-600">₹{totals.balance.toLocaleString('en-IN')}</p></div>
          </div>

          <div className="table-container">
            <table className="data-table">
              <thead>
                <tr>
                  <th></th><th>Admission No</th><th>Student Name</th><th>Class</th><th>Section</th><th>Father Mobile</th>
                  <th className="text-right">Due</th><th className="text-right">Paid</th><th className="text-right">Balance</th>
                </tr>
              </thead>
              <tbody>
                {isLoading && <tr><td colSpan={9} className="text-center py-8 text-gray-400">Loading...</td></tr>}
                {error && <tr><td colSpan={9} className="text-center py-8 text-red-500">{error.response?.data?.detail || 'Failed to load report'}</td></tr>}
                {!isLoading && !error && rows.length === 0 && (
                  <tr><td colSpan={9} className="text-center py-8 text-gray-400">
                    {monthsCovered.length === 0
                      ? "No fee due-date falls within this date range for the current session"
                      : "No defaulters found for this range — everyone's paid up!"}
                  </td></tr>
                )}
                {rows.map(r => (
                  <Fragment key={r.student_id}>
                    <tr className="hover:bg-gray-50 dark:hover:bg-slate-800/50 cursor-pointer" onClick={() => toggleExpand(r.student_id)}>
                      <td className="w-8 text-gray-400">{expanded.has(r.student_id) ? <ChevronDown size={15} /> : <ChevronRight size={15} />}</td>
                      <td className="font-medium text-gray-900 dark:text-white">{r.admission_no}</td>
                      <td>{r.student_name}</td>
                      <td>{r.class_name}</td>
                      <td>{r.section}</td>
                      <td>{r.father_mobile}</td>
                      <td className="text-right">₹{r.total_due.toLocaleString('en-IN')}</td>
                      <td className="text-right text-green-600">₹{r.total_paid.toLocaleString('en-IN')}</td>
                      <td className="text-right font-semibold text-red-600">₹{r.total_balance.toLocaleString('en-IN')}</td>
                    </tr>
                    {expanded.has(r.student_id) && (
                      <tr>
                        <td></td>
                        <td colSpan={8} className="bg-gray-50/60 dark:bg-slate-800/30 py-3">
                          <div className="rounded-lg border border-gray-200 dark:border-slate-700 overflow-hidden max-w-xl">
                            <table className="w-full text-xs">
                              <thead>
                                <tr className="bg-gray-100 dark:bg-slate-800 text-gray-500 dark:text-slate-400">
                                  <th className="text-left px-3 py-1.5 font-semibold uppercase tracking-wide">Fee Head</th>
                                  <th className="text-right px-3 py-1.5 font-semibold uppercase tracking-wide">Due</th>
                                  <th className="text-right px-3 py-1.5 font-semibold uppercase tracking-wide">Discount</th>
                                  <th className="text-right px-3 py-1.5 font-semibold uppercase tracking-wide">Paid</th>
                                  <th className="text-right px-3 py-1.5 font-semibold uppercase tracking-wide">Balance</th>
                                </tr>
                              </thead>
                              <tbody>
                                {r.heads.map((h, i) => (
                                  <tr key={i} className="border-t border-gray-100 dark:border-slate-800">
                                    <td className="px-3 py-1.5 text-gray-700 dark:text-slate-300">{h.head_name}</td>
                                    <td className="px-3 py-1.5 text-right text-gray-500">₹{h.due.toLocaleString('en-IN')}</td>
                                    <td className="px-3 py-1.5 text-right text-amber-600">₹{h.discount.toLocaleString('en-IN')}</td>
                                    <td className="px-3 py-1.5 text-right text-green-600">₹{h.paid.toLocaleString('en-IN')}</td>
                                    <td className="px-3 py-1.5 text-right font-semibold text-red-600">₹{h.balance.toLocaleString('en-IN')}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                          <button
                            onClick={(e) => { e.stopPropagation(); navigate(`/feemgmt/student-profile/${r.student_id}`) }}
                            className="text-xs text-blue-600 hover:underline mt-2"
                          >
                            View full profile →
                          </button>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  )
}
