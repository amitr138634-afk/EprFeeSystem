import { useState, useEffect, useMemo } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import {
  ArrowLeft, User, Phone, Mail, Calendar,
  Wallet, Receipt, CheckCircle2, AlertTriangle, FileEdit, Bus, Percent,
  FileText, CreditCard, Tags, KeyRound, Printer, ChevronRight, TrendingUp,
  GraduationCap, Users, Download, Eye, Sparkles, RefreshCw,
} from 'lucide-react'
import toast from 'react-hot-toast'
import { feeApi } from '../../services/api'
import { confirmDelete } from '../../utils/confirmDelete'
import OnlinePaymentModal from '../../components/OnlinePaymentModal'
import AssignAdditionalHeadModal from '../../components/AssignAdditionalHeadModal'

const MONTH_NAMES = {
  apr: 'Apr', may: 'May', jun: 'Jun', jul: 'Jul', aug: 'Aug', sep: 'Sep',
  oct: 'Oct', nov: 'Nov', dec: 'Dec', jan: 'Jan', feb: 'Feb', mar: 'Mar',
}

const inr = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`
const fmtDate = (d, opts) => d ? new Date(d).toLocaleDateString('en-IN', opts || { day: '2-digit', month: 'short', year: 'numeric' }) : '—'

/* ── small presentational pieces, local to this page ── */

function InfoRow({ icon: Icon, label, value }) {
  return (
    <div className="flex items-start gap-2.5">
      {Icon && <Icon size={14} className="text-gray-400 dark:text-slate-500 mt-0.5 shrink-0" />}
      <div className="min-w-0">
        <p className="text-[11px] font-medium text-gray-400 dark:text-slate-500 uppercase tracking-wide">{label}</p>
        <p className="text-sm font-medium text-gray-900 dark:text-slate-100 truncate">{value || '—'}</p>
      </div>
    </div>
  )
}

function SectionLabel({ icon: Icon, children }) {
  return (
    <div className="flex items-center gap-1.5 mb-3">
      <Icon size={13} className="text-gray-400 dark:text-slate-500" />
      <p className="text-xs font-bold text-gray-500 dark:text-slate-400 uppercase tracking-widest">{children}</p>
    </div>
  )
}

function QuickActionButton({ icon: Icon, label, onClick, disabled, primary }) {
  if (primary) {
    return (
      <button
        onClick={onClick}
        disabled={disabled}
        className="btn-primary rounded-xl px-5 py-3 text-sm font-semibold shadow-sm shadow-green-600/20 sm:min-w-[160px]"
      >
        <Icon size={16} /> {label}
      </button>
    )
  }
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className="group flex flex-col items-center justify-center gap-1.5 rounded-xl border border-gray-200 dark:border-slate-800
                 bg-white dark:bg-slate-900 px-4 py-3 min-w-[92px] transition-all duration-150
                 hover:border-green-300 hover:bg-green-50/50 hover:shadow-sm dark:hover:bg-green-500/5 dark:hover:border-green-500/30
                 disabled:opacity-40 disabled:pointer-events-none"
    >
      <Icon size={17} className="text-gray-500 group-hover:text-green-600 dark:text-slate-400 dark:group-hover:text-green-400 transition-colors" />
      <span className="text-[11px] font-medium text-gray-600 dark:text-slate-400 text-center leading-tight">{label}</span>
    </button>
  )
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
  const [reapplying, setReapplying] = useState(false)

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

  // Re-apply the student's class fee structure (fresh head amounts) and wipe
  // all non-transport discounts. Transport dues + discount stay untouched.
  const handleReapplyStructure = async () => {
    const ok = await confirmDelete(
      'Head amounts fresh laga denge (class structure se). Saare discounts DELETE ho jayenge (transport chhodkar). Transport waise hi rahega.',
      { title: "Class ka fee structure dobara apply karein?", confirmButtonText: 'Yes, re-apply' }
    )
    if (!ok) return
    setReapplying(true)
    try {
      const res = await feeApi.reapplyFeeStructure(studentId)
      toast.success(res.data?.detail || 'Fee structure re-applied')
      await fetchProfile()
    } catch (e) {
      toast.error(e.response?.data?.detail || 'Failed to re-apply structure')
    } finally {
      setReapplying(false)
    }
  }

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

  // Next unpaid month, summed across every fee head — the earliest month
  // (Apr..Mar) that still has balance>0. Real, derived from fee_structure;
  // no fabricated due-date since the API doesn't carry a per-head due day.
  const nextDue = useMemo(() => {
    if (!student?.fee_structure?.length) return null
    for (const [key, label] of Object.entries(MONTH_NAMES)) {
      let sum = 0
      for (const head of student.fee_structure) {
        const m = head.months.find(mm => mm.month === key)
        if (m) sum += m.balance
      }
      if (sum > 0.01) return { monthKey: key, monthLabel: label, amount: sum }
    }
    return null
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
  const latestReceipt = groupedPaymentHistory[0] || null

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
    { label: reapplying ? 'Applying…' : 'Re-apply Structure', icon: RefreshCw, onClick: handleReapplyStructure, disabled: reapplying },
    { label: 'Certificate Upload', icon: FileText, onClick: () => goTo('certificates') },
    !student.username && {
      label: generatingCreds ? 'Generating...' : 'Generate Username/Password',
      icon: KeyRound, onClick: handleGenerateCredentials, disabled: generatingCreds,
    },
  ].filter(Boolean)
  const primaryAction = actions.find(a => a.primary)
  const secondaryActions = actions.filter(a => !a.primary)

  return (
    <>
    <div className="space-y-5 max-w-6xl mx-auto pb-10">

      {/* ── 1. Top header ─────────────────────────────────────────── */}
      <div className="flex items-center justify-between">
        <button onClick={() => navigate('/feemgmt/pay-fee')} className="btn-ghost -ml-2.5 text-sm">
          <ArrowLeft size={16} /> Back to Students
        </button>
        <div className="flex items-center gap-2">
          <button onClick={() => goTo('complete-detail')} className="btn-secondary btn-sm">
            <FileEdit size={13} /> Edit
          </button>
          <button onClick={() => window.print()} className="btn-ghost btn-sm" title="Print profile">
            <Printer size={13} />
          </button>
        </div>
      </div>

      {student.tc_issue === 'yes' && (
        <div className="rounded-2xl border border-red-200 bg-red-50 dark:border-red-500/30 dark:bg-red-500/10 px-5 py-4 flex items-start gap-3">
          <AlertTriangle size={20} className="text-red-500 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold text-red-700 dark:text-red-400">This student has been TC issued</p>
            <p className="text-sm text-red-600 dark:text-red-300 mt-0.5">
              {student.tc_issue_date
                ? `Transfer Certificate issued on ${fmtDate(student.tc_issue_date, { day: '2-digit', month: 'long', year: 'numeric' })}.`
                : 'Transfer Certificate has been issued for this student.'}
              {student.tc_reason_for_leaving && ` Reason: ${student.tc_reason_for_leaving}.`}
            </p>
          </div>
        </div>
      )}

      {/* ── 2. Hero / profile card ────────────────────────────────── */}
      <div className="rounded-2xl border border-gray-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-7">
        <div className="flex flex-col lg:flex-row lg:items-center gap-6">
          <div className="flex items-center gap-5 flex-1 min-w-0">
            {student.photo ? (
              <img src={student.photo} alt={student.student_name} className="w-20 h-20 rounded-2xl object-cover shrink-0 border border-gray-200 dark:border-slate-700" />
            ) : (
              <div className="w-20 h-20 rounded-2xl bg-gray-900 dark:bg-slate-100 flex items-center justify-center text-white dark:text-slate-900 font-bold text-2xl shrink-0">
                {student.student_name?.charAt(0)?.toUpperCase() || '?'}
              </div>
            )}
            <div className="min-w-0">
              <h1 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white truncate">{student.student_name}</h1>
              <div className="flex flex-wrap items-center gap-2 mt-2">
                <span className="badge-gray">{student.admission_no}</span>
                <span className={student.is_shown === 'YES' ? 'badge-green' : 'badge-gray'}>
                  <span className={`w-1.5 h-1.5 rounded-full ${student.is_shown === 'YES' ? 'bg-green-500' : 'bg-gray-400'}`} />
                  {student.tc_issue === 'YES' ? 'TC ISSUED' : (student.is_shown === 'YES' ? 'ACTIVE' : 'INACTIVE')}
                </span>
                {student.transport && <span className="badge-blue"><Bus size={11} /> Transport</span>}
              </div>
              <p className="text-sm text-gray-500 dark:text-slate-400 mt-2">
                Class {student.class_name} - {student.section} &nbsp;·&nbsp; Roll No. {student.roll_no || '—'} &nbsp;·&nbsp; Session {student.session}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-3 lg:gap-4 lg:pl-6 lg:border-l lg:border-gray-100 dark:lg:border-slate-800 shrink-0">
            <div>
              <p className="text-[11px] font-medium text-gray-400 dark:text-slate-500 uppercase tracking-wide">Student ID</p>
              <p className="text-sm font-semibold text-gray-900 dark:text-slate-100">{student.admission_no}</p>
            </div>
            <div>
              <p className="text-[11px] font-medium text-gray-400 dark:text-slate-500 uppercase tracking-wide">Class</p>
              <p className="text-sm font-semibold text-gray-900 dark:text-slate-100">{student.class_name}-{student.section}</p>
            </div>
            <div>
              <p className="text-[11px] font-medium text-gray-400 dark:text-slate-500 uppercase tracking-wide">Roll Number</p>
              <p className="text-sm font-semibold text-gray-900 dark:text-slate-100">{student.roll_no || '—'}</p>
            </div>
            <div>
              <p className="text-[11px] font-medium text-gray-400 dark:text-slate-500 uppercase tracking-wide">Session</p>
              <p className="text-sm font-semibold text-gray-900 dark:text-slate-100">{student.session}</p>
            </div>
          </div>
        </div>
      </div>

      {/* ── 3. Two-column main content ────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-[1.1fr_0.9fr] gap-5">

        {/* Left: Student Information (order-2 on mobile per spec §11) */}
        <div className="order-2 lg:order-1 rounded-2xl border border-gray-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
          <h2 className="text-base font-bold text-gray-900 dark:text-white mb-5">Student Information</h2>

          <div className="space-y-6">
            <div>
              <SectionLabel icon={User}>Personal Details</SectionLabel>
              <div className="grid grid-cols-2 gap-x-4 gap-y-4">
                <InfoRow label="Date of Birth" value={fmtDate(student.date_of_birth)} />
                <InfoRow label="Gender" value={student.gender === 'M' ? 'Male' : student.gender === 'F' ? 'Female' : student.gender} />
                <InfoRow label="Admission Date" value={fmtDate(student.admission_date)} />
                <InfoRow label="Student Type" value={student.type === 'new' ? 'New Admission' : student.type === 'old' ? 'Continuing' : student.type} />
              </div>
            </div>

            <div className="h-px bg-gray-100 dark:bg-slate-800" />

            <div>
              <SectionLabel icon={Users}>Family / Contact</SectionLabel>
              <div className="grid grid-cols-2 gap-x-4 gap-y-4">
                <InfoRow label="Father" value={student.father_name} />
                <InfoRow label="Mother" value={student.mother_name} />
                <InfoRow icon={Phone} label="Phone" value={student.father_mobile || student.mother_mobile} />
                <InfoRow icon={Mail} label="Email" value={student.father_email || student.mother_email} />
              </div>
            </div>

            <div className="h-px bg-gray-100 dark:bg-slate-800" />

            <div>
              <SectionLabel icon={GraduationCap}>Academic</SectionLabel>
              <div className="grid grid-cols-2 gap-x-4 gap-y-4">
                <InfoRow label="Class" value={student.class_name} />
                <InfoRow label="Section" value={student.section} />
                <InfoRow label="Roll Number" value={student.roll_no} />
                <InfoRow label="Session" value={student.session} />
                {student.transport && (
                  <>
                    <InfoRow icon={Bus} label="Transport Route" value={student.transport.route_name} />
                    <InfoRow label="Pickup Point" value={student.transport.stop_name} />
                  </>
                )}
              </div>
            </div>

            {student.username && (
              <>
                <div className="h-px bg-gray-100 dark:bg-slate-800" />
                <div>
                  <SectionLabel icon={KeyRound}>Portal Login</SectionLabel>
                  <div className="grid grid-cols-2 gap-x-4 gap-y-4">
                    <InfoRow label="Username" value={student.username} />
                    <InfoRow label="Password" value={student.password} />
                  </div>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Right: Fee Overview + Recent Payments (order-1 on mobile per spec §11) */}
        <div className="order-1 lg:order-2 space-y-5">
          <div className="rounded-2xl border border-gray-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-base font-bold text-gray-900 dark:text-white">Fee Overview</h2>
              {!student.has_fee_structure && <AlertTriangle size={16} className="text-amber-500" />}
            </div>

            {!student.has_fee_structure ? (
              <div className="text-center py-6">
                <AlertTriangle size={28} className="text-amber-400 mx-auto mb-3" />
                <p className="text-sm font-medium text-gray-700 dark:text-slate-200">No fee structure assigned</p>
                <p className="text-xs text-gray-400 dark:text-slate-500 mt-1">Define it for this class/session before fees can be collected.</p>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-3 gap-3 mb-5">
                  <div>
                    <p className="text-[11px] font-medium text-gray-400 dark:text-slate-500 uppercase tracking-wide">Total Fee</p>
                    <p className="text-lg font-bold text-gray-900 dark:text-white mt-0.5">{inr(student.total_due)}</p>
                  </div>
                  <div>
                    <p className="text-[11px] font-medium text-gray-400 dark:text-slate-500 uppercase tracking-wide">Paid</p>
                    <p className="text-lg font-bold text-green-600 dark:text-green-400 mt-0.5">{inr(student.total_paid)}</p>
                  </div>
                  <div>
                    <p className="text-[11px] font-medium text-gray-400 dark:text-slate-500 uppercase tracking-wide">Pending</p>
                    <p className={`text-lg font-bold mt-0.5 ${student.total_balance > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-green-600 dark:text-green-400'}`}>{inr(student.total_balance)}</p>
                  </div>
                </div>

                <div className="mb-5">
                  <div className="flex justify-between items-baseline mb-2">
                    <span className="text-xs font-semibold text-gray-500 dark:text-slate-400 uppercase tracking-wide">Payment Progress</span>
                    <span className="text-sm font-bold text-gray-900 dark:text-white">{paidPct.toFixed(0)}%</span>
                  </div>
                  <div className="progress-bar h-2">
                    <div
                      className={`progress-fill ${paidPct >= 100 ? 'bg-green-500' : paidPct > 0 ? 'bg-gradient-to-r from-amber-400 to-green-500' : 'bg-amber-400'}`}
                      style={{ width: `${paidPct}%` }}
                    />
                  </div>
                </div>

                {nextDue && (
                  <div className="flex items-center justify-between rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-100 dark:border-amber-500/20 px-4 py-3 mb-5">
                    <div>
                      <p className="text-[11px] font-semibold text-amber-700 dark:text-amber-400 uppercase tracking-wide">Next Due</p>
                      <p className="text-base font-bold text-amber-800 dark:text-amber-300 mt-0.5">{inr(nextDue.amount)}</p>
                    </div>
                    <span className="text-xs font-medium text-amber-600 dark:text-amber-400">{nextDue.monthLabel}</span>
                  </div>
                )}

                <button
                  onClick={() => goTo('pay-fee')}
                  disabled={student.total_balance <= 0}
                  className="btn-primary w-full rounded-xl py-3 text-sm font-semibold shadow-sm shadow-green-600/20"
                >
                  {student.total_balance <= 0 ? <><CheckCircle2 size={16} /> Fully Paid</> : <>Pay Fee <ChevronRight size={16} /></>}
                </button>
              </>
            )}
          </div>

          {/* Recent Payments */}
          <div className="rounded-2xl border border-gray-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-gray-900 dark:text-white">Recent Payments</h2>
              <TrendingUp size={15} className="text-gray-300 dark:text-slate-600" />
            </div>

            {groupedPaymentHistory.length === 0 ? (
              <p className="text-sm text-gray-400 dark:text-slate-500 text-center py-4">No payments recorded yet.</p>
            ) : (
              <div className="space-y-1">
                {groupedPaymentHistory.slice(0, 5).map(p => (
                  <button
                    key={p.rec_no}
                    onClick={() => navigate(`/feemgmt/receipt/${p.rec_no}`)}
                    className="w-full flex items-center justify-between gap-3 py-2.5 px-2 -mx-2 rounded-lg
                               hover:bg-gray-50 dark:hover:bg-slate-800/60 transition-colors text-left"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-8 h-8 rounded-full bg-green-50 dark:bg-green-500/10 flex items-center justify-center shrink-0">
                        <CheckCircle2 size={14} className="text-green-600 dark:text-green-400" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-gray-900 dark:text-slate-100 truncate">{p.rec_no}</p>
                        <p className="text-xs text-gray-400 dark:text-slate-500">
                          {fmtDate(p.date)} &middot; {p.months.map(m => MONTH_NAMES[m] || m).join(', ')}
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-sm font-bold text-gray-900 dark:text-white">{inr(p.amount)}</p>
                      <span className="badge-gray uppercase text-[10px]">{p.mode}</span>
                    </div>
                  </button>
                ))}
              </div>
            )}

            {groupedPaymentHistory.length > 0 && (
              <a
                href="#payment-history"
                onClick={(e) => { e.preventDefault(); document.getElementById('payment-history')?.scrollIntoView({ behavior: 'smooth' }) }}
                className="flex items-center justify-center gap-1 mt-4 pt-4 border-t border-gray-100 dark:border-slate-800 text-sm font-medium text-green-600 dark:text-green-400 hover:text-green-700 dark:hover:text-green-300"
              >
                View All Payments <ChevronRight size={14} />
              </a>
            )}
          </div>
        </div>
      </div>

      {/* ── 6. Quick Actions ──────────────────────────────────────── */}
      <div className="rounded-2xl border border-gray-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
        <h2 className="text-base font-bold text-gray-900 dark:text-white mb-4">Quick Actions</h2>
        <div className="flex flex-wrap items-center gap-3">
          {primaryAction && <QuickActionButton {...primaryAction} />}
          <div className="hidden sm:block w-px self-stretch bg-gray-100 dark:bg-slate-800 mx-1" />
          <div className="flex flex-wrap gap-2.5">
            {secondaryActions.map(a => <QuickActionButton key={a.label} {...a} />)}
          </div>
        </div>
      </div>

      {/* ── Fee Structure summary (rows: School Fee / Transport / Paid / Balance × months) ── */}
      {student.has_fee_structure && student.fee_structure?.length > 0 && (() => {
        const fs = student.fee_structure
        const isTransport = h => h.head_name === 'Transport'
        const field = (h, month, f) => { const c = h.months.find(x => x.month === month); return c ? (c[f] || 0) : 0 }
        const schoolFee = m => fs.filter(h => !isTransport(h)).reduce((s, h) => s + field(h, m, 'due'), 0)
        const transportFee = m => fs.filter(isTransport).reduce((s, h) => s + field(h, m, 'due'), 0)
        const discountM = m => fs.reduce((s, h) => s + field(h, m, 'discount'), 0)
        const paidM = m => fs.reduce((s, h) => s + field(h, m, 'paid'), 0)
        const balanceM = m => fs.reduce((s, h) => s + field(h, m, 'balance'), 0)

        const baseMonths = fs[0]?.months || []
        const monthCols = baseMonths
          .map(m => ({ month: m.month, name: m.month_name }))
          .filter(mc => (schoolFee(mc.month) + transportFee(mc.month) + paidM(mc.month)) > 0)

        const rows = [
          { label: 'School Fee', fn: schoolFee, total: fs.filter(h => !isTransport(h)).reduce((s, h) => s + h.annual_total, 0), cls: 'text-gray-900 dark:text-white' },
          { label: 'Transport Fee', fn: transportFee, total: fs.filter(isTransport).reduce((s, h) => s + h.annual_total, 0), cls: 'text-gray-900 dark:text-white' },
          { label: 'Discount', fn: discountM, total: student.total_discount, cls: 'text-blue-600 dark:text-blue-400' },
          { label: 'Paid', fn: paidM, total: student.total_paid, cls: 'text-green-600 dark:text-green-400' },
          { label: 'Balance', fn: balanceM, total: student.total_balance, cls: 'text-amber-600 dark:text-amber-400' },
        ]

        return (
          <div className="rounded-2xl border border-gray-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="flex items-center gap-2 px-6 py-4 border-b border-gray-100 dark:border-slate-800">
              <Receipt size={16} className="text-gray-400 dark:text-slate-500" />
              <h2 className="text-base font-bold text-gray-900 dark:text-white">Fee Structure</h2>
              <span className="hidden sm:inline text-xs text-gray-400 dark:text-slate-500">— month wise summary</span>
            </div>
            {monthCols.length === 0 ? (
              <p className="px-6 py-6 text-sm text-gray-400 dark:text-slate-500">No monthly fee data.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th className="sticky left-0 z-20 bg-gray-50 dark:bg-slate-800">Particulars</th>
                      {monthCols.map(mc => <th key={mc.month} className="text-right">{mc.name}</th>)}
                      <th className="text-right font-bold">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map(r => (
                      <tr key={r.label}>
                        <td className={`sticky left-0 z-10 bg-white dark:bg-slate-900 font-semibold whitespace-nowrap ${r.cls}`}>{r.label}</td>
                        {monthCols.map(mc => {
                          const v = r.fn(mc.month)
                          return <td key={mc.month} className={`text-right ${v > 0 ? r.cls : 'text-gray-300 dark:text-slate-600'}`}>{v > 0 ? inr(v) : '—'}</td>
                        })}
                        <td className={`text-right font-bold ${r.cls}`}>{inr(r.total)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )
      })()}

      {/* ── 7. Full Payment History ───────────────────────────────── */}
      <div id="payment-history" className="rounded-2xl border border-gray-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden scroll-mt-4">
        <div className="flex items-center gap-2 px-6 py-4 border-b border-gray-100 dark:border-slate-800">
          <Receipt size={16} className="text-gray-400 dark:text-slate-500" />
          <h2 className="text-base font-bold text-gray-900 dark:text-white">Payment History</h2>
        </div>
        {groupedPaymentHistory.length === 0 ? (
          <p className="text-sm text-gray-400 dark:text-slate-500 text-center py-8">No fee payments recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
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
                  <tr key={p.rec_no} className="cursor-pointer" onClick={() => navigate(`/feemgmt/receipt/${p.rec_no}`)}>
                    <td className="font-medium text-gray-900 dark:text-white">{p.rec_no}</td>
                    <td>{fmtDate(p.date)}</td>
                    <td>{p.months.map(m => MONTH_NAMES[m] || m).join(', ')}</td>
                    <td className="text-right font-semibold text-green-600 dark:text-green-400">{inr(p.amount)}</td>
                    <td><span className="badge-gray uppercase">{p.mode}</span></td>
                    <td className="text-gray-500 dark:text-slate-400 text-xs max-w-xs truncate">{p.remarks || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ── 8. Latest Fee Receipt preview ─────────────────────────── */}
      {latestReceipt && (
        <div className="rounded-2xl border border-gray-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
          <div className="flex items-center gap-2 mb-4">
            <Sparkles size={15} className="text-green-500" />
            <h2 className="text-base font-bold text-gray-900 dark:text-white">Latest Fee Receipt</h2>
          </div>

          <div className="relative rounded-xl border border-dashed border-gray-200 dark:border-slate-700 bg-gray-50/60 dark:bg-slate-800/30 p-5">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-4">
              <InfoRow icon={Receipt} label="Receipt No" value={latestReceipt.rec_no} />
              <InfoRow icon={User} label="Student" value={student.student_name} />
              <InfoRow label="Amount" value={inr(latestReceipt.amount)} />
              <InfoRow icon={Calendar} label="Date" value={fmtDate(latestReceipt.date)} />
              <InfoRow icon={CreditCard} label="Mode" value={latestReceipt.mode?.toUpperCase()} />
              <InfoRow label="Month(s)" value={latestReceipt.months.map(m => MONTH_NAMES[m] || m).join(', ')} />
            </div>

            <div className="flex flex-wrap gap-2.5 mt-5 pt-5 border-t border-dashed border-gray-200 dark:border-slate-700">
              <button onClick={() => navigate(`/feemgmt/receipt/${latestReceipt.rec_no}`)} className="btn-secondary btn-sm">
                <Eye size={13} /> View Receipt
              </button>
              <button onClick={() => navigate(`/feemgmt/receipt/${latestReceipt.rec_no}?print=1`)} className="btn-secondary btn-sm">
                <Download size={13} /> Download PDF
              </button>
              <button onClick={() => navigate(`/feemgmt/receipt/${latestReceipt.rec_no}?print=1`)} className="btn-secondary btn-sm">
                <Printer size={13} /> Print
              </button>
            </div>
          </div>
        </div>
      )}
    </div>

    {showOnlinePay && <OnlinePaymentModal prefilledStudent={student} onClose={() => setShowOnlinePay(false)} />}
    {showAdditionalHead && <AssignAdditionalHeadModal student={student} onClose={() => setShowAdditionalHead(false)} />}
    </>
  )
}
