import { useState, useEffect, useRef, Fragment } from 'react'
import { useQuery, useMutation } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import {
  X, Search, CreditCard, RefreshCw, CheckCircle,
  ChevronRight, Wallet, IndianRupee,
} from 'lucide-react'
import { feeApi } from '../services/api'

const MONTHS = ['apr','may','jun','jul','aug','sep','oct','nov','dec','jan','feb','mar']
const MONTH_LABELS = { apr:'April',may:'May',jun:'June',jul:'July',aug:'August',sep:'September',oct:'October',nov:'November',dec:'December',jan:'January',feb:'February',mar:'March' }

function loadRazorpayScript() {
  return new Promise(resolve => {
    if (window.Razorpay) { resolve(true); return }
    const s = document.createElement('script')
    s.src = 'https://checkout.razorpay.com/v1/checkout.js'
    s.onload  = () => resolve(true)
    s.onerror = () => resolve(false)
    document.body.appendChild(s)
  })
}

export default function OnlinePaymentModal({ onClose, prefilledStudent = null }) {
  const boxRef = useRef(null)

  /* ── student search ── */
  const [query, setQuery]       = useState(prefilledStudent ? `${prefilledStudent.student_name} (${prefilledStudent.admission_no})` : '')
  const [debQ, setDebQ]         = useState('')
  const [showDrop, setShowDrop] = useState(false)
  const [student, setStudent]   = useState(prefilledStudent)

  /* ── fee month selection (multi) ── */
  const [months, setMonths] = useState([])
  const toggleMonth = (m) => setMonths(prev => prev.includes(m) ? prev.filter(x => x !== m) : [...prev, m])

  useEffect(() => {
    const t = setTimeout(() => setDebQ(query.trim()), 300)
    return () => clearTimeout(t)
  }, [query])

  useEffect(() => {
    const h = e => { if (boxRef.current && !boxRef.current.contains(e.target)) setShowDrop(false) }
    document.addEventListener('mousedown', h)
    return () => document.removeEventListener('mousedown', h)
  }, [])

  const { data: results = [], isFetching: searching } = useQuery({
    queryKey: ['op-student-search', debQ],
    queryFn: () => feeApi.searchStudentsByName({ q: debQ })
      .then(r => Array.isArray(r.data) ? r.data : r.data?.results || []),
    enabled: debQ.length >= 2,
  })

  /* ── student profile / fee structure ── */
  const { data: profile, isLoading: profileLoading } = useQuery({
    queryKey: ['op-profile', student?.id],
    queryFn: () => feeApi.getStudentProfile(student.id).then(r => r.data),
    enabled: !!student?.id,
    staleTime: 30_000,
  })

  /* derive per-month head breakdown for all selected months */
  const monthGroups = (() => {
    if (!profile || months.length === 0) return []
    const structure = profile.fee_structure || []
    return months.map(month => {
      const rows = []
      for (const h of structure) {
        if (h.head_number < 0) continue // transport handled separately
        const monthData = (h.months || []).find(m => m.month === month)
        if (!monthData) continue
        const balance = parseFloat(monthData.balance || 0)
        if (balance <= 0) continue
        rows.push({
          head_number: h.head_number,
          head_name:   h.head_name,
          due:         parseFloat(monthData.due || 0),
          paid:        parseFloat(monthData.paid || 0),
          balance,
        })
      }
      return { month, rows, subtotal: rows.reduce((s, r) => s + r.balance, 0) }
    })
  })()

  const totalBalance = monthGroups.reduce((s, g) => s + g.subtotal, 0)

  /* ── create order + open Razorpay ── */
  const orderMutation = useMutation({
    mutationFn: async () => {
      const loaded = await loadRazorpayScript()
      if (!loaded) throw new Error('Failed to load Razorpay SDK')

      const heads_by_month = {}
      for (const g of monthGroups) {
        if (g.rows.length === 0) continue
        heads_by_month[g.month] = Object.fromEntries(g.rows.map(r => [r.head_number, r.balance]))
      }

      const res = await feeApi.createRazorpayOrder({
        student_id: student.id,
        months: Object.keys(heads_by_month),
        heads_by_month,
      })
      return res.data
    },
    onSuccess: (orderData) => {
      const monthLabel = months.map(m => MONTH_LABELS[m]).join(', ')
      const options = {
        key:         orderData.key_id,
        amount:      orderData.amount,
        currency:    orderData.currency,
        name:        'School Fee Payment',
        description: `Fee for ${monthLabel}`,
        order_id:    orderData.order_id,
        prefill: {
          name: orderData.student_name,
        },
        theme: { color: '#16a34a' },
        handler: (response) => {
          verifyMutation.mutate({
            razorpay_order_id:   response.razorpay_order_id,
            razorpay_payment_id: response.razorpay_payment_id,
            razorpay_signature:  response.razorpay_signature,
          })
        },
        modal: {
          ondismiss: () => toast('Payment cancelled', { icon: '⚠️' }),
        },
      }
      const rzp = new window.Razorpay(options)
      rzp.on('payment.failed', () => toast.error('Payment failed'))
      rzp.open()
    },
    onError: e => toast.error(e.response?.data?.detail || e.message || 'Failed to create order'),
  })

  const verifyMutation = useMutation({
    mutationFn: (data) => feeApi.verifyRazorpayPayment(data).then(r => r.data),
    onSuccess: (data) => {
      const receiptLabel = data.rec_nos?.length > 1 ? data.rec_nos.join(', ') : data.rec_no
      toast.success(`Payment successful! Receipt: ${receiptLabel}`)
      onClose()
    },
    onError: e => toast.error(e.response?.data?.detail || 'Payment verification failed'),
  })

  const busy = orderMutation.isPending || verifyMutation.isPending

  return (
    <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget) onClose() }}>
      <div className="modal-box max-w-lg" ref={boxRef}>

        {/* Header */}
        <div className="modal-header">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-green-50 flex items-center justify-center text-green-600">
              <CreditCard size={18} />
            </div>
            <h2 className="modal-title">Online Fee Payment</h2>
          </div>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-gray-100 text-gray-400">
            <X size={16} />
          </button>
        </div>

        <div className="modal-body space-y-5">

          {/* Step 1 – Student Search */}
          <div className="space-y-2">
            <p className="text-xs font-bold text-gray-500 uppercase tracking-widest">Step 1 — Select Student</p>

            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
              <input
                className="form-input pl-8"
                placeholder="Search by name or admission no..."
                value={query}
                onChange={e => { setQuery(e.target.value); setStudent(null); setMonths([]); setShowDrop(true) }}
                onFocus={() => setShowDrop(true)}
                autoComplete="off"
              />
              {showDrop && debQ.length >= 2 && (
                <div className="absolute z-30 mt-1 w-full bg-white rounded-xl shadow-xl border border-gray-100 max-h-56 overflow-y-auto">
                  {searching && <p className="px-4 py-3 text-sm text-gray-400">Searching...</p>}
                  {!searching && results.length === 0 && <p className="px-4 py-3 text-sm text-gray-400">No students found</p>}
                  {results.map(s => (
                    <button key={s.id} type="button"
                      className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-green-50 text-left transition-colors"
                      onClick={() => { setStudent(s); setQuery(`${s.student_name} (${s.admission_no})`); setShowDrop(false); setMonths([]) }}>
                      <div className="w-8 h-8 rounded-full bg-green-100 flex items-center justify-center text-green-700 font-bold text-xs shrink-0">
                        {s.student_name?.[0]}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-gray-900 truncate">{s.student_name}</p>
                        <p className="text-xs text-gray-400">{s.admission_no} · {s.class_name}-{s.section}</p>
                      </div>
                      <ChevronRight size={13} className="text-gray-300 ml-auto shrink-0" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {student && (
              <div className="flex items-center gap-3 p-3 bg-green-50 rounded-xl border border-green-100">
                <CheckCircle size={15} className="text-green-500 shrink-0" />
                <div>
                  <p className="text-sm font-semibold text-gray-900">{student.student_name}</p>
                  <p className="text-xs text-gray-400">{student.admission_no} · Class {student.class_name}-{student.section}</p>
                </div>
              </div>
            )}
          </div>

          {/* Step 2 – Months (multi-select) */}
          {student && (
            <div className="space-y-2">
              <p className="text-xs font-bold text-gray-500 uppercase tracking-widest">Step 2 — Select Month(s)</p>
              <div className="grid grid-cols-4 gap-2">
                {MONTHS.map(m => (
                  <button key={m} type="button"
                    onClick={() => toggleMonth(m)}
                    className={`py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                      months.includes(m)
                        ? 'bg-green-600 text-white border-green-600'
                        : 'bg-white text-gray-600 border-gray-200 hover:border-green-400 hover:text-green-700'
                    }`}>
                    {MONTH_LABELS[m].slice(0,3)}
                  </button>
                ))}
              </div>
              <p className="text-xs text-gray-400">Tick one or more months to pay together in a single online payment.</p>
            </div>
          )}

          {/* Step 3 – Fee breakdown */}
          {student && months.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-bold text-gray-500 uppercase tracking-widest">Step 3 — Fee Breakdown</p>
              {profileLoading ? (
                <div className="flex items-center gap-2 py-4 text-gray-400 text-sm">
                  <RefreshCw size={14} className="animate-spin" /> Loading fee details...
                </div>
              ) : totalBalance <= 0 ? (
                <div className="py-4 text-center text-sm text-gray-400">No pending dues for the selected month(s)</div>
              ) : (
                <div className="rounded-xl border border-gray-100 overflow-hidden">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="bg-gray-50 border-b border-gray-100">
                        <th className="text-left px-4 py-2.5 text-xs font-semibold text-gray-500 uppercase">Month / Fee Head</th>
                        <th className="text-right px-4 py-2.5 text-xs font-semibold text-gray-500 uppercase">Due</th>
                        <th className="text-right px-4 py-2.5 text-xs font-semibold text-gray-500 uppercase">Balance</th>
                      </tr>
                    </thead>
                    <tbody>
                      {monthGroups.filter(g => g.rows.length > 0).map(g => (
                        <Fragment key={g.month}>
                          <tr className="bg-gray-50/60">
                            <td colSpan={3} className="px-4 py-1.5 text-xs font-bold text-gray-500 uppercase tracking-wide">{MONTH_LABELS[g.month]}</td>
                          </tr>
                          {g.rows.map(r => (
                            <tr key={`${g.month}-${r.head_number}`} className="border-b border-gray-50">
                              <td className="px-4 py-2 pl-6 text-gray-800">{r.head_name}</td>
                              <td className="px-4 py-2 text-right text-gray-500">₹{r.due.toFixed(2)}</td>
                              <td className="px-4 py-2 text-right text-green-700 font-semibold">₹{r.balance.toFixed(2)}</td>
                            </tr>
                          ))}
                        </Fragment>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="bg-green-50">
                        <td className="px-4 py-3 font-bold text-gray-900">Total Payable</td>
                        <td />
                        <td className="px-4 py-3 text-right font-bold text-green-700 text-base">₹{totalBalance.toFixed(2)}</td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="modal-footer">
          <button onClick={onClose} className="btn-secondary">Cancel</button>
          <button
            className="btn-primary"
            disabled={!student || months.length === 0 || totalBalance <= 0 || busy}
            onClick={() => orderMutation.mutate()}
          >
            {busy ? (
              <><RefreshCw size={14} className="animate-spin" /> Processing...</>
            ) : (
              <><Wallet size={14} /> Pay ₹{totalBalance > 0 ? totalBalance.toFixed(2) : '0.00'}</>
            )}
          </button>
        </div>
      </div>
    </div>
  )
}
