import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Receipt, Printer, CheckSquare, Square } from 'lucide-react'
import { feeApi, masterApi } from '../../services/api'
import useAuthStore from '../../store/authStore'

const listOf = (r) => r.data.results || r.data
const inr = (v) => `₹${Number(v || 0).toLocaleString('en-IN')}`
const MONTHS = [
  { v: 'apr', l: 'April' }, { v: 'may', l: 'May' }, { v: 'jun', l: 'June' }, { v: 'jul', l: 'July' },
  { v: 'aug', l: 'August' }, { v: 'sep', l: 'September' }, { v: 'oct', l: 'October' }, { v: 'nov', l: 'November' },
  { v: 'dec', l: 'December' }, { v: 'jan', l: 'January' }, { v: 'feb', l: 'February' }, { v: 'mar', l: 'March' },
]

export default function FeeBillGeneration() {
  const activeSession = useAuthStore(s => s.currentSession?.session_year) || ''
  const [className, setClassName] = useState('')
  const [section, setSection] = useState('')
  const [month, setMonth] = useState('')
  const [selected, setSelected] = useState(new Set())
  const [generated, setGenerated] = useState([])

  const { data: classes = [] } = useQuery({
    queryKey: ['classes-bill-generation'],
    queryFn: () => masterApi.classes().then(listOf),
  })
  const { data: sections = [] } = useQuery({
    queryKey: ['sections-bill-generation'],
    queryFn: () => masterApi.getSectionMaster().then(listOf),
  })
  const { data: school } = useQuery({
    queryKey: ['school-info-bill'],
    queryFn: () => masterApi.getSchoolInfo().then(r => r.data),
  })

  const params = {
    session: activeSession, month,
    ...(className && { class_id: className }),
    ...(section && { section_id: section }),
  }
  const { data: students = [], isLoading } = useQuery({
    queryKey: ['fee-bill-students', params],
    queryFn: () => feeApi.billStudents(params).then(r => r.data),
    enabled: !!month,
  })

  const toggleOne = (id) => setSelected(prev => {
    const next = new Set(prev)
    next.has(id) ? next.delete(id) : next.add(id)
    return next
  })
  const allSelected = students.length > 0 && students.every(s => selected.has(s.student_id))
  const toggleAll = () => setSelected(allSelected ? new Set() : new Set(students.map(s => s.student_id)))

  const handleGenerate = () => {
    setGenerated(students.filter(s => selected.has(s.student_id)))
  }

  return (
    <div className="space-y-6">
      <div className="page-header print:hidden">
        <div className="flex items-center gap-3">
          <div className="page-icon"><Receipt size={20} /></div>
          <div>
            <h1 className="page-title">Fee Bill Generation</h1>
            <p className="page-sub">Pick a month — defaulter students for that month appear below, select and generate printable bills</p>
          </div>
        </div>
      </div>

      <div className="card p-5 print:hidden">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="form-label">Month *</label>
            <select className="form-select" value={month} onChange={e => { setMonth(e.target.value); setSelected(new Set()); setGenerated([]) }}>
              <option value="">Select Month</option>
              {MONTHS.map(m => <option key={m.v} value={m.v}>{m.l}</option>)}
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
        </div>
      </div>

      {!month ? (
        <div className="card empty-state print:hidden">Select a month to see defaulter students.</div>
      ) : (
        <>
          <div className="table-container print:hidden">
            <table className="data-table">
              <thead>
                <tr>
                  <th className="w-10">
                    <button onClick={toggleAll} className="btn-icon">
                      {allSelected ? <CheckSquare size={16} className="text-green-600" /> : <Square size={16} />}
                    </button>
                  </th>
                  <th>Admission No</th><th>Student Name</th><th>Class</th><th>Section</th>
                  <th className="text-right">Balance ({MONTHS.find(m => m.v === month)?.l})</th>
                </tr>
              </thead>
              <tbody>
                {isLoading && <tr><td colSpan={6} className="text-center py-8 text-gray-400">Loading...</td></tr>}
                {!isLoading && students.length === 0 && <tr><td colSpan={6} className="text-center py-8 text-gray-400">No defaulters found for this month — everyone's paid up!</td></tr>}
                {students.map(s => (
                  <tr key={s.student_id} className="cursor-pointer" onClick={() => toggleOne(s.student_id)}>
                    <td onClick={e => e.stopPropagation()}>
                      <button onClick={() => toggleOne(s.student_id)} className="btn-icon">
                        {selected.has(s.student_id) ? <CheckSquare size={16} className="text-green-600" /> : <Square size={16} />}
                      </button>
                    </td>
                    <td className="font-medium text-gray-900">{s.admission_no}</td>
                    <td>{s.student_name}</td>
                    <td>{s.class_name}</td>
                    <td>{s.section}</td>
                    <td className="text-right font-semibold text-red-600">{inr(s.total_balance)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {students.length > 0 && (
            <div className="flex justify-end print:hidden">
              <button onClick={handleGenerate} disabled={selected.size === 0} className="btn-primary btn-lg">
                <Receipt size={18} /> Generate {selected.size > 0 ? `${selected.size} ` : ''}Bill{selected.size !== 1 ? 's' : ''}
              </button>
            </div>
          )}
        </>
      )}

      {generated.length > 0 && (
        <div className="space-y-4">
          <div className="flex justify-end print:hidden">
            <button onClick={() => window.print()} className="btn-secondary"><Printer size={16} /> Print Bills</button>
          </div>

          {generated.map((s, idx) => (
            <div key={s.student_id} className={`card p-8 ${idx > 0 ? 'print:break-before-page' : ''}`}>
              <div className="text-center border-b-2 border-gray-800 pb-4 mb-5">
                <h2 className="text-2xl font-bold text-gray-900">{school?.school_name || 'School Name'}</h2>
                {school?.address && <p className="text-sm text-gray-500 mt-0.5">{school.address}{school.city ? `, ${school.city}` : ''}</p>}
                {(school?.phone || school?.email) && (
                  <p className="text-xs text-gray-400 mt-0.5">{[school?.phone, school?.email].filter(Boolean).join(' · ')}</p>
                )}
                <div className="inline-block mt-3 px-4 py-1 bg-gray-900 text-white text-xs font-bold uppercase tracking-widest rounded-full">
                  Fee Bill — {MONTHS.find(m => m.v === s.month)?.l} {activeSession}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 mb-5 text-sm">
                <div><span className="text-gray-400">Student Name:</span> <span className="font-semibold text-gray-900">{s.student_name}</span></div>
                <div><span className="text-gray-400">Admission No:</span> <span className="font-semibold text-gray-900">{s.admission_no}</span></div>
                <div><span className="text-gray-400">Father's Name:</span> <span className="font-semibold text-gray-900">{s.father_name}</span></div>
                <div><span className="text-gray-400">Class:</span> <span className="font-semibold text-gray-900">{s.class_name} - {s.section}</span></div>
              </div>

              <table className="data-table mb-4">
                <thead>
                  <tr><th>Fee Head</th><th className="text-right">Due</th><th className="text-right">Discount</th><th className="text-right">Paid</th><th className="text-right">Balance</th></tr>
                </thead>
                <tbody>
                  {s.heads.map((h, i) => (
                    <tr key={i}>
                      <td className="font-medium text-gray-900">{h.head_name}</td>
                      <td className="text-right">{inr(h.due)}</td>
                      <td className="text-right text-amber-600">{inr(h.discount)}</td>
                      <td className="text-right text-green-600">{inr(h.paid)}</td>
                      <td className="text-right font-semibold text-red-600">{inr(h.balance)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="bg-gray-50 font-bold">
                    <td>TOTAL</td>
                    <td className="text-right">{inr(s.total_due)}</td>
                    <td className="text-right text-amber-600">{inr(s.total_discount)}</td>
                    <td className="text-right text-green-600">{inr(s.total_paid)}</td>
                    <td className="text-right text-red-600">{inr(s.total_balance)}</td>
                  </tr>
                </tfoot>
              </table>

              <div className="flex justify-between items-end mt-10 text-xs text-gray-400">
                <div>
                  <div className="border-t border-gray-300 w-40 pt-1 text-center">Parent/Guardian Signature</div>
                </div>
                <div className="text-right">
                  <div className="border-t border-gray-300 w-40 pt-1 text-center ml-auto">Authorized Signature</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
