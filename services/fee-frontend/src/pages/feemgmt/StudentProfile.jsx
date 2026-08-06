import { useState, useEffect, useMemo } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import {
  ArrowLeft, User, Phone, Mail, Calendar, Hash, BookOpen,
  Wallet, Receipt, CheckCircle2, AlertTriangle, FileEdit, Bus, Percent, Hash as RollIcon,
  FileText, CreditCard, Tags, KeyRound,
} from 'lucide-react'
import toast from 'react-hot-toast'
import { feeApi } from '../../services/api'
import OnlinePaymentModal from '../../components/OnlinePaymentModal'
import AssignAdditionalHeadModal from '../../components/AssignAdditionalHeadModal'

const MONTH_NAMES = {
  apr: 'Apr', may: 'May', jun: 'Jun', jul: 'Jul', aug: 'Aug', sep: 'Sep',
  oct: 'Oct', nov: 'Nov', dec: 'Dec', jan: 'Jan', feb: 'Feb', mar: 'Mar',
}

export default function StudentProfile() {
  const { studentId } = useParams()
  const navigate = useNavigate()
  const [student, setStudent] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [showOnlinePay, setShowOnlinePay] = useState(false)
  const [showAdditionalHead, setShowAdditionalHead] = useState(false)
  const [generatingCreds, setGeneratingCreds] = useState(false)

  const fetchProfile = async () => {
    setLoading(true)
    setError('')
    try {
      const response = await feeApi.getStudentProfile(studentId)
      setStudent(response.data)
    } catch (err) {
      setError(err.response?.data?.detail || 'Error loading student profile')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { fetchProfile() }, [studentId])

  // Paying several months in one submit creates one FeePaid row per month but
  // they all share a receipt number (rec_no) — group them back into a single
  // receipt line here so a 3-month payment reads as one receipt, not three.
  // Must run unconditionally (before the loading/error early returns below)
  // so hook order stays stable across renders — hence the `student?.` guard.
  const groupedPaymentHistory = useMemo(() => {
    const groups = new Map()
    for (const p of student?.payment_history || []) {
      const key = p.rec_no
      if (!groups.has(key)) {
        groups.set(key, { ...p, months: [p.month], amount: parseFloat(p.amount) || 0 })
      } else {
        const g = groups.get(key)
        g.months.push(p.month)
        g.amount += parseFloat(p.amount) || 0
      }
    }
    return Array.from(groups.values())
  }, [student])

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <div className="w-8 h-8 border-3 border-green-600 border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  if (error || !student) {
    return (
      <div className="space-y-4 max-w-xl mx-auto">
        <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg p-4 text-sm">{error || 'Student not found'}</div>
        <button onClick={() => navigate('/feemgmt/pay-fee')} className="btn-secondary">
          <ArrowLeft size={16} /> Back to Search
        </button>
      </div>
    )
  }

  const paidPct = student.total_due > 0 ? Math.min(100, (student.total_paid / student.total_due) * 100) : 0
  const goTo = (sub) => navigate(`/feemgmt/student-profile/${studentId}/${sub}`)

  const handleGenerateCredentials = async () => {
    setGeneratingCreds(true)
    try {
      const res = await feeApi.generateCredentials(studentId)
      setStudent(prev => ({ ...prev, username: res.data.username, password: res.data.password }))
      toast.success('Login credentials generated')
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed to generate credentials')
    } finally {
      setGeneratingCreds(false)
    }
  }

  const actions = [
    { label: 'Pay Fee', icon: Wallet, onClick: () => goTo('pay-fee'), disabled: student.total_balance <= 0, primary: true },
    { label: 'Online Payment', icon: CreditCard, onClick: () => setShowOnlinePay(true), disabled: !student.has_fee_structure },
    { label: 'Complete Detail', icon: FileEdit, onClick: () => goTo('complete-detail') },
    { label: 'Apply Transport', icon: Bus, onClick: () => goTo('apply-transport') },
    { label: 'Apply Discount', icon: Percent, onClick: () => goTo('apply-discount'), disabled: !student.has_fee_structure },
    { label: 'Additional Head', icon: Tags, onClick: () => setShowAdditionalHead(true) },
    { label: 'Certificate Upload', icon: FileText, onClick: () => goTo('certificates') },
    // Hidden once credentials exist — generated once (manually here, or
    // automatically on the student's first fee payment) and from then on
    // edited via Complete Detail instead of re-rolled from a button.
    !student.username && {
      label: generatingCreds ? 'Generating...' : 'Generate Username/Password',
      icon: KeyRound, onClick: handleGenerateCredentials, disabled: generatingCreds,
    },
  ].filter(Boolean)

  return (
    <>
    <div className="space-y-6 max-w-6xl mx-auto pb-8">
      <button onClick={() => navigate('/feemgmt/pay-fee')} className="btn-secondary">
        <ArrowLeft size={16} /> Back to Search
      </button>

      {student.tc_issue === 'yes' && (
        <div className="rounded-xl border border-red-200 bg-red-50 dark:border-red-500/30 dark:bg-red-500/10 px-5 py-4 flex items-start gap-3">
          <AlertTriangle size={20} className="text-red-500 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold text-red-700 dark:text-red-400">This student has been TC issued</p>
            <p className="text-sm text-red-600 dark:text-red-300 mt-0.5">
              {student.tc_issue_date
                ? `Transfer Certificate issued on ${new Date(student.tc_issue_date).toLocaleDateString('en-IN', { day: '2-digit', month: 'long', year: 'numeric' })}.`
                : 'Transfer Certificate has been issued for this student.'}
              {student.tc_reason_for_leaving && ` Reason: ${student.tc_reason_for_leaving}.`}
            </p>
          </div>
        </div>
      )}

      {/* Card 1: Identity */}
      <div className="card p-6">
        <div className="flex flex-col sm:flex-row gap-5 items-start">
          {student.photo ? (
            <img src={student.photo} alt={student.student_name} className="w-20 h-20 rounded-full object-cover flex-shrink-0 border border-gray-200 dark:border-slate-700" />
          ) : (
            <div className="w-20 h-20 rounded-full bg-green-600 flex items-center justify-center text-white font-bold text-2xl flex-shrink-0">
              {student.student_name?.charAt(0)?.toUpperCase() || '?'}
            </div>
          )}
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <h1 className="text-xl font-bold text-gray-900 dark:text-white">{student.student_name}</h1>
              <span className="badge-gray">{student.admission_no}</span>
              <span className={student.status === 'active' ? 'badge-green' : 'badge-gray'}>{student.status.toUpperCase()}</span>
              {student.transport && <span className="badge-blue flex items-center gap-1"><Bus size={11} /> Transport</span>}
            </div>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1 mt-2 text-sm text-gray-600 dark:text-slate-400">
              <div className="flex items-center gap-1.5"><BookOpen size={14} className="text-gray-400 dark:text-slate-500" /> Class {student.class_name} - {student.section}</div>
              <div className="flex items-center gap-1.5"><RollIcon size={14} className="text-gray-400 dark:text-slate-500" /> Roll No: {student.roll_no || '—'}</div>
              <div className="flex items-center gap-1.5"><Hash size={14} className="text-gray-400 dark:text-slate-500" /> Session: {student.session}</div>
            </div>
          </div>
        </div>
      </div>

      {/* Card 2: Contact details */}
      <div className="card p-6">
        <h2 className="section-title">Contact Details</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-sm text-gray-600 dark:text-slate-400">
          <div className="flex items-center gap-2"><User size={14} className="text-gray-400 dark:text-slate-500" /> Father: {student.father_name}</div>
          <div className="flex items-center gap-2"><User size={14} className="text-gray-400 dark:text-slate-500" /> Mother: {student.mother_name}</div>
          <div className="flex items-center gap-2"><Phone size={14} className="text-gray-400 dark:text-slate-500" /> {student.father_mobile}</div>
          {student.father_email && <div className="flex items-center gap-2"><Mail size={14} className="text-gray-400 dark:text-slate-500" /> {student.father_email}</div>}
          {student.date_of_birth && (
            <div className="flex items-center gap-2"><Calendar size={14} className="text-gray-400 dark:text-slate-500" /> DOB: {new Date(student.date_of_birth).toLocaleDateString('en-IN')}</div>
          )}
          {student.username && (
            <div className="flex items-center gap-2">
              <KeyRound size={14} className="text-gray-400 dark:text-slate-500" />
              Portal Login: <span className="font-mono font-medium text-gray-800 dark:text-slate-200">{student.username}</span>
              {' / '}
              <span className="font-mono font-medium text-gray-800 dark:text-slate-200">{student.password}</span>
            </div>
          )}
        </div>
      </div>

      {/* Card 3: Actions */}
      <div className="card p-6">
        <h2 className="section-title">Actions</h2>
        <div className="flex flex-wrap gap-3">
          {actions.map(({ label, icon: Icon, onClick, disabled, primary }) => (
            <button key={label} onClick={onClick} disabled={disabled} className={primary ? 'btn-primary btn-sm' : 'btn-secondary btn-sm'}>
              <Icon size={14} /> {label}
            </button>
          ))}
        </div>
      </div>

      {/* Fee summary */}
      <div>
        <h2 className="section-title">Fee Summary — Session {student.session}</h2>

        {!student.has_fee_structure ? (
          <div className="card p-8 text-center">
            <AlertTriangle size={32} className="text-yellow-500 mx-auto mb-3" />
            <p className="font-medium text-gray-700 dark:text-slate-200">No fee structure assigned to this class for session {student.session}</p>
            <p className="text-sm text-gray-500 dark:text-slate-400 mt-1">Define the fee structure for this class/session before fees can be collected.</p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-4">
              <div className="stat-card">
                <p className="stat-label">Total Annual Fee</p>
                <p className="stat-value">₹{student.total_due.toLocaleString('en-IN')}</p>
              </div>
              <div className="stat-card">
                <p className="stat-label">Discount</p>
                <p className="stat-value text-amber-600">₹{student.total_discount.toLocaleString('en-IN')}</p>
              </div>
              <div className="stat-card">
                <p className="stat-label">Paid</p>
                <p className="stat-value text-green-600">₹{student.total_paid.toLocaleString('en-IN')}</p>
              </div>
              <div className="stat-card">
                <p className="stat-label">Balance Due</p>
                <p className={`stat-value ${student.total_balance > 0 ? 'text-red-600' : 'text-green-600'}`}>₹{student.total_balance.toLocaleString('en-IN')}</p>
              </div>
            </div>

            <div className="card p-5 mb-4">
              <div className="flex justify-between text-xs font-semibold text-gray-500 dark:text-slate-400 uppercase tracking-wide mb-2">
                <span>Payment Progress</span>
                <span>{paidPct.toFixed(0)}%</span>
              </div>
              <div className="progress-bar">
                <div className="progress-fill bg-green-600" style={{ width: `${paidPct}%` }} />
              </div>
            </div>

            {/* Yearly month-wise breakdown */}
            <div className="card p-0 overflow-hidden mb-4">
              <div className="table-container overflow-x-auto">
                <table className="data-table text-sm">
                  <thead>
                    <tr>
                      <th className="sticky left-0 bg-gray-50 dark:bg-slate-800/50 z-10">Fee Head</th>
                      {Object.values(MONTH_NAMES).map(m => <th key={m} className="text-center">{m}</th>)}
                      <th className="text-right">Annual</th>
                      <th className="text-right">Balance</th>
                    </tr>
                  </thead>
                  <tbody>
                    {student.fee_structure.map(head => (
                      <tr key={head.head_number}>
                        <td className="font-medium text-gray-900 dark:text-white sticky left-0 bg-white dark:bg-slate-900">{head.head_name}</td>
                        {head.months.map(m => (
                          <td key={m.month} className="text-center text-xs">
                            {m.due > 0 ? (
                              <span className={m.balance > 0 ? 'text-gray-700 dark:text-slate-300' : 'text-green-600 dark:text-green-400'}>₹{m.due.toLocaleString('en-IN')}</span>
                            ) : <span className="text-gray-300 dark:text-slate-600">—</span>}
                            {m.discount > 0 && <div className="text-amber-600 dark:text-amber-400">-₹{m.discount.toLocaleString('en-IN')}</div>}
                          </td>
                        ))}
                        <td className="text-right font-medium text-gray-900 dark:text-white">₹{head.annual_total.toLocaleString('en-IN')}</td>
                        <td className={`text-right font-semibold ${head.balance > 0 ? 'text-red-600 dark:text-red-400' : 'text-green-600 dark:text-green-400'}`}>₹{head.balance.toLocaleString('en-IN')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="flex justify-center">
              <button
                onClick={() => goTo('pay-fee')}
                disabled={student.total_balance <= 0}
                className="btn-primary btn-lg"
              >
                {student.total_balance <= 0 ? <><CheckCircle2 size={18} /> Fully Paid</> : <><Wallet size={18} /> Pay Fee</>}
              </button>
            </div>
          </>
        )}
      </div>

      {/* Payment history */}
      <div>
        <h2 className="section-title flex items-center gap-2"><Receipt size={16} className="text-gray-400 dark:text-slate-500" /> Payment History</h2>
        {student.payment_history.length === 0 ? (
          <div className="card p-6 text-center text-sm text-gray-500 dark:text-slate-400">No fee payments recorded yet.</div>
        ) : (
          <div className="card p-0 overflow-hidden">
            <div className="table-container">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Receipt No</th>
                    <th>Date</th>
                    <th>Month</th>
                    <th className="text-right">Amount</th>
                    <th>Mode</th>
                    <th>Remarks</th>
                  </tr>
                </thead>
                <tbody>
                  {groupedPaymentHistory.map((p) => (
                    <tr key={p.rec_no}>
                      <td className="font-medium text-gray-900 dark:text-white">{p.rec_no}</td>
                      <td>{new Date(p.date).toLocaleDateString('en-IN')}</td>
                      <td>{p.months.map(m => MONTH_NAMES[m] || m).join(', ')}</td>
                      <td className="text-right font-semibold text-green-600 dark:text-green-400">₹{p.amount.toLocaleString('en-IN')}</td>
                      <td><span className="badge-gray uppercase">{p.mode}</span></td>
                      <td className="text-gray-500 dark:text-slate-400 text-xs max-w-xs truncate">{p.remarks || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>

    {showOnlinePay && <OnlinePaymentModal prefilledStudent={student} onClose={() => setShowOnlinePay(false)} />}
    {showAdditionalHead && <AssignAdditionalHeadModal student={student} onClose={() => setShowAdditionalHead(false)} />}
    </>
  )
}
