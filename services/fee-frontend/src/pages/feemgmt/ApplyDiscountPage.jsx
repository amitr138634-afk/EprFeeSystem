import { useState, useEffect, useMemo } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useQuery, useMutation } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import {
  ArrowLeft, Save, Plus, Trash2, Percent, Tag, Shuffle,
  Send, CheckCircle2, X, AlertTriangle, Wallet,
} from 'lucide-react'
import { feeApi } from '../../services/api'

const listOf = (r) => r.data.results || r.data

const MONTHS = [
  { v: 'apr', l: 'April' }, { v: 'may', l: 'May' }, { v: 'jun', l: 'June' }, { v: 'jul', l: 'July' },
  { v: 'aug', l: 'August' }, { v: 'sep', l: 'September' }, { v: 'oct', l: 'October' }, { v: 'nov', l: 'November' },
  { v: 'dec', l: 'December' }, { v: 'jan', l: 'January' }, { v: 'feb', l: 'February' }, { v: 'mar', l: 'March' },
]

let rowKeySeq = 0
const blankRandomRow = (headNumber) => ({ key: rowKeySeq++, head_number: headNumber, months: [], discount_amount: '', remarks: '' })
const blankCategoryRow = (headNumber) => ({ key: rowKeySeq++, head_number: headNumber, month: '', discount_amount: '', remarks: '' })

/* ── Apply confirmation modal: choose Send for Approval vs Apply Directly ── */
function ApplyChoiceModal({ rows, headName, totalAmount, remarks, setRemarks, onChoose, pending, onClose }) {
  return (
    <div className="modal-overlay">
      <div className="modal-box max-w-md">
        <div className="modal-header">
          <h3 className="modal-title flex items-center gap-2"><Percent size={16} className="text-amber-600" /> Apply Discount</h3>
          <button onClick={onClose} className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-slate-800 text-gray-400 hover:text-gray-700 dark:hover:text-slate-200"><X size={16} /></button>
        </div>
        <div className="modal-body space-y-4">
          <div className="rounded-xl border border-gray-200 dark:border-slate-800 divide-y divide-gray-100 dark:divide-slate-800 max-h-48 overflow-y-auto">
            {rows.map(r => (
              <div key={r.key} className="flex items-center justify-between px-3 py-2 text-sm">
                <span className="text-gray-600 dark:text-slate-300">
                  {headName(r.head_number)} · {MONTHS.find(m => m.v === r.month)?.l}
                </span>
                <span className="font-semibold text-gray-900 dark:text-white">₹{parseFloat(r.discount_amount).toLocaleString('en-IN')}</span>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between p-3 rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-100 dark:border-amber-500/20">
            <span className="text-sm font-semibold text-amber-800 dark:text-amber-300 flex items-center gap-1.5"><Wallet size={14} /> Total Discount</span>
            <span className="text-lg font-bold text-amber-700 dark:text-amber-300">₹{totalAmount.toLocaleString('en-IN')}</span>
          </div>

          <div>
            <label className="form-label">Note (optional)</label>
            <textarea
              className="form-input resize-none" rows={2}
              placeholder="Reason for this discount..."
              value={remarks}
              onChange={e => setRemarks(e.target.value)}
            />
          </div>
        </div>
        <div className="modal-footer flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <button
            disabled={pending}
            onClick={() => onChoose('approval')}
            className="btn-secondary flex-1 justify-center border-amber-300 text-amber-700 hover:bg-amber-50 dark:border-amber-500/30 dark:text-amber-300 dark:hover:bg-amber-500/10"
          >
            <Send size={15} /> Send for Approval
          </button>
          <button
            disabled={pending}
            onClick={() => onChoose('direct')}
            className="btn-primary flex-1 justify-center"
          >
            <CheckCircle2 size={15} /> Apply Directly
          </button>
        </div>
      </div>
    </div>
  )
}

export default function ApplyDiscountPage() {
  const { studentId } = useParams()
  const navigate = useNavigate()
  const backTo = () => navigate(`/feemgmt/student-profile/${studentId}`)

  const [student, setStudent] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [rows, setRows] = useState([])
  const [tab, setTab] = useState('random') // 'random' | 'category'
  const [showConfirm, setShowConfirm] = useState(false)
  const [note, setNote] = useState('')

  useEffect(() => {
    setLoading(true)
    feeApi.getStudentProfile(studentId)
      .then(res => {
        setStudent(res.data)
        const hasStructure = (res.data.fee_structure || []).length > 0
        setRows(hasStructure ? [blankRandomRow(res.data.fee_structure[0].head_number)] : [])
      })
      .catch(err => setError(err.response?.data?.detail || 'Error loading student profile'))
      .finally(() => setLoading(false))
  }, [studentId])

  const hasFeeStructure = !!student?.fee_structure?.length

  const balanceLookup = useMemo(() => {
    const map = {}
    if (!student) return map
    for (const head of student.fee_structure) {
      for (const m of head.months) map[`${head.head_number}_${m.month}`] = m
    }
    return map
  }, [student])

  const headName = (n) => student?.fee_structure.find(h => h.head_number === n)?.head_name || `Head ${n}`

  const updateRow = (key, field, value) =>
    setRows(prev => prev.map(r => (r.key === key ? { ...r, [field]: value } : r)))

  const toggleMonth = (key, month) =>
    setRows(prev => prev.map(r => (r.key === key
      ? { ...r, months: r.months.includes(month) ? r.months.filter(m => m !== month) : [...r.months, month] }
      : r)))

  // A fee head can only be used once across the whole form (in either tab) —
  // pick more months for it instead of adding it again. usedHeadNumbers is
  // computed per-tab since Random rows carry one head_number per row and
  // Category rows are grouped by head_number for rendering.
  const usedHeadNumbers = (excludeKey) => rows.filter(r => r.key !== excludeKey).map(r => r.head_number)
  const firstUnusedHead = () => {
    const used = new Set(rows.map(r => r.head_number))
    return student.fee_structure.find(h => !used.has(h.head_number))
  }

  const addRow = () => {
    const head = firstUnusedHead()
    if (!head) {
      toast.error('All fee heads have already been added — pick more months on an existing head instead')
      return
    }
    setRows(prev => [...prev, tab === 'random' ? blankRandomRow(head.head_number) : blankCategoryRow(head.head_number)])
  }

  const addMonthToGroup = (headNumber) =>
    setRows(prev => [...prev, blankCategoryRow(headNumber)])

  const changeGroupHead = (oldHeadNumber, newHeadNumber) =>
    setRows(prev => prev.map(r => (r.head_number === oldHeadNumber ? { ...r, head_number: newHeadNumber } : r)))

  const removeGroup = (headNumber) => setRows(prev => prev.filter(r => r.head_number !== headNumber))

  const removeRow = (key) => setRows(prev => prev.filter(r => r.key !== key))

  const [categoryId, setCategoryId] = useState('')
  const { data: categories = [] } = useQuery({
    queryKey: ['discount-categories-active'],
    queryFn: () => feeApi.discountCategories().then(listOf).then(list => list.filter(c => c.status)),
    enabled: hasFeeStructure,
  })

  const previewMutation = useMutation({
    mutationFn: (catId) => feeApi.previewDiscountCategory(catId, studentId),
    onSuccess: (res) => {
      const { rows: previewRows, category_name } = res.data
      if (previewRows.length === 0) {
        toast.error("This category has no applicable discount for this student's fee structure")
        return
      }
      setRows(previewRows.map(r => ({
        key: rowKeySeq++, head_number: r.head_number, month: r.month,
        discount_amount: r.discount_amount, remarks: category_name,
      })))
      toast.success(`Loaded ${previewRows.length} discount row(s) from "${category_name}" — review and apply`)
    },
    onError: () => toast.error('Failed to load category discount'),
  })

  const applyCategory = (id) => {
    setCategoryId(id)
    if (id) previewMutation.mutate(id)
  }

  const switchTab = (next) => {
    setTab(next)
    setCategoryId('')
    setRows([next === 'random' ? blankRandomRow(student.fee_structure[0]?.head_number) : blankCategoryRow(student.fee_structure[0]?.head_number)])
  }

  const applyMutation = useMutation({
    mutationFn: ({ discounts, mode }) => feeApi.applyDiscount(studentId, {
      discounts, mode,
      category_id: categoryId || undefined,
      category_name: categories.find(c => String(c.id) === String(categoryId))?.name || '',
      request_remarks: note,
    }),
    onSuccess: (res) => {
      if (res.data.mode === 'approval') {
        toast.success('Sent for approval — awaiting admin review')
      } else {
        toast.success('Discount applied!')
      }
      backTo()
    },
    onError: (err) => {
      const errors = err.response?.data?.errors
      toast.error(errors ? errors.join(', ') : (err.response?.data?.detail || 'Failed to apply discount'))
      setShowConfirm(false)
    },
  })

  // Flattens Random-tab rows (head + multi-month + single amount) into one
  // entry per selected month — Category-tab rows are already per-month
  // (their amount legitimately varies month to month, so they stay as-is).
  const expandRows = () => {
    if (tab !== 'random') return rows.filter(r => r.month && parseFloat(r.discount_amount) > 0)
    const out = []
    for (const r of rows) {
      const amt = parseFloat(r.discount_amount)
      if (!(amt > 0)) continue
      for (const m of r.months) {
        out.push({ key: `${r.key}_${m}`, head_number: r.head_number, month: m, discount_amount: r.discount_amount, remarks: r.remarks })
      }
    }
    return out
  }

  const validRows = () => {
    const valid = expandRows()
    if (valid.length === 0) {
      toast.error('Add at least one month + discount amount')
      return null
    }

    const seen = new Set()
    for (const r of valid) {
      const dupKey = `${r.head_number}_${r.month}`
      if (seen.has(dupKey)) {
        toast.error(`${headName(r.head_number)} (${MONTHS.find(m => m.v === r.month)?.l}) is selected more than once — remove the duplicate`)
        return null
      }
      seen.add(dupKey)
    }

    for (const r of valid) {
      const info = balanceLookup[`${r.head_number}_${r.month}`]
      const due = info?.due ?? 0
      const amt = parseFloat(r.discount_amount)
      if (amt > due + 0.01) {
        toast.error(`${headName(r.head_number)} (${MONTHS.find(m => m.v === r.month)?.l}): discount ₹${amt.toLocaleString('en-IN')} exceeds fee amount ₹${due.toLocaleString('en-IN')}`)
        return null
      }
    }
    return valid
  }

  const openConfirm = (e) => {
    e.preventDefault()
    if (!validRows()) return
    setShowConfirm(true)
  }

  const handleChoose = (mode) => {
    const valid = validRows()
    if (!valid) { setShowConfirm(false); return }
    applyMutation.mutate({
      discounts: valid.map(r => ({
        head_number: r.head_number, month: r.month,
        discount_amount: parseFloat(r.discount_amount), remarks: r.remarks || note,
      })),
      mode,
    })
  }

  const confirmRows = expandRows()
  const confirmTotal = confirmRows.reduce((s, r) => s + (parseFloat(r.discount_amount) || 0), 0)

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
        <button onClick={backTo} className="btn-secondary"><ArrowLeft size={16} /> Back</button>
      </div>
    )
  }

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <button onClick={backTo} className="btn-secondary"><ArrowLeft size={16} /> Back to Profile</button>

      <div className="card p-6">
        <div className="flex items-center gap-3 mb-5">
          <div className="w-10 h-10 rounded-lg bg-amber-100 dark:bg-amber-500/15 flex items-center justify-center text-amber-600 dark:text-amber-400"><Percent size={20} /></div>
          <div>
            <h1 className="text-xl font-bold text-gray-900 dark:text-white">Apply Discount</h1>
            <p className="text-sm text-gray-500 dark:text-slate-400">{student.student_name} · {student.admission_no}</p>
          </div>
        </div>

        {!hasFeeStructure ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <div className="w-14 h-14 rounded-full bg-amber-50 dark:bg-amber-500/10 flex items-center justify-center text-amber-500 mb-4">
              <AlertTriangle size={26} />
            </div>
            <p className="font-semibold text-gray-800 dark:text-white">No fee structure assigned</p>
            <p className="text-sm text-gray-400 mt-1 max-w-sm">
              This student's class doesn't have a fee structure defined yet, so no discount heads are available. Define a fee structure first (or apply transport) before applying a discount.
            </p>
          </div>
        ) : (
          <>
            {/* Random / Category tabs */}
            <div className="tab-bar">
              <button type="button" onClick={() => switchTab('random')} className={tab === 'random' ? 'tab-item-active' : 'tab-item-inactive'}>
                <span className="flex items-center gap-1.5"><Shuffle size={14} /> Random</span>
              </button>
              <button type="button" onClick={() => switchTab('category')} className={tab === 'category' ? 'tab-item-active' : 'tab-item-inactive'}>
                <span className="flex items-center gap-1.5"><Tag size={14} /> Category</span>
              </button>
            </div>

            {tab === 'random' ? (
              <p className="text-xs text-gray-400 -mt-2 mb-4">Pick a fee head, tick one or more months, and one discount amount applies to every month you ticked. Each head can only be added once — use "Add Fee Head" for a different head.</p>
            ) : (
              <div className="mb-5 p-4 rounded-xl bg-green-50/60 dark:bg-green-500/10 border border-green-100 dark:border-green-500/20">
                <label className="form-label flex items-center gap-1.5"><Tag size={12} /> Discount Category</label>
                <div className="flex gap-3 max-w-md">
                  <select className="form-select" value={categoryId} onChange={e => applyCategory(e.target.value)}>
                    <option value="">Select Category</option>
                    {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
                <p className="text-xs text-gray-400 mt-1.5">
                  {categories.length === 0
                    ? 'No active discount categories configured yet — set them up under Discount Setup.'
                    : "Selecting a category auto-fills the heads/months/amounts it's configured for — review before applying."}
                </p>
              </div>
            )}

            <form onSubmit={openConfirm} className="space-y-3">
              {tab === 'random' ? rows.map(row => {
                const availableHeads = student.fee_structure.filter(
                  h => h.head_number === row.head_number || !usedHeadNumbers(row.key).includes(h.head_number)
                )
                return (
                <div key={row.key} className="rounded-xl border border-gray-200 dark:border-slate-800 p-4 space-y-3">
                  <div className="flex items-start gap-3">
                    <div className="flex-1">
                      <label className="form-label">Fee Head</label>
                      <select
                        className="form-select"
                        value={row.head_number}
                        onChange={e => updateRow(row.key, 'head_number', Number(e.target.value))}
                      >
                        {availableHeads.map(h => <option key={h.head_number} value={h.head_number}>{h.head_name}</option>)}
                      </select>
                    </div>
                    <div className="w-40 shrink-0">
                      <label className="form-label">Amount / month</label>
                      <input
                        type="number" min="0" step="0.01"
                        className="form-input"
                        value={row.discount_amount}
                        onChange={e => updateRow(row.key, 'discount_amount', e.target.value)}
                      />
                    </div>
                    <button type="button" onClick={() => removeRow(row.key)} className="mt-6 p-2 text-gray-400 hover:text-red-500 shrink-0"><Trash2 size={16} /></button>
                  </div>

                  <div>
                    <label className="form-label">Months (select one or more)</label>
                    <div className="flex flex-wrap gap-1.5">
                      {MONTHS.map(m => {
                        const info = balanceLookup[`${row.head_number}_${m.v}`]
                        const due = info?.due ?? 0
                        const selected = row.months.includes(m.v)
                        const disabled = due <= 0
                        return (
                          <button
                            type="button" key={m.v} disabled={disabled}
                            onClick={() => toggleMonth(row.key, m.v)}
                            title={disabled ? 'No due amount for this month' : `Due ₹${due.toLocaleString('en-IN')}`}
                            className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors ${
                              disabled
                                ? 'border-gray-100 text-gray-300 cursor-not-allowed dark:border-slate-800 dark:text-slate-700'
                                : selected
                                  ? 'bg-amber-500 border-amber-500 text-white'
                                  : 'border-gray-200 text-gray-600 hover:border-amber-300 hover:text-amber-600 dark:border-slate-700 dark:text-slate-300'
                            }`}
                          >
                            {m.l.slice(0, 3)}
                          </button>
                        )
                      })}
                    </div>
                    {row.months.length > 0 && (
                      <p className="text-xs text-gray-400 mt-1.5">
                        Due — {row.months.map(m => `${MONTHS.find(x => x.v === m).l.slice(0, 3)}: ₹${(balanceLookup[`${row.head_number}_${m}`]?.due || 0).toLocaleString('en-IN')}`).join(', ')}
                      </p>
                    )}
                  </div>
                </div>
              )}) : (() => {
                const groups = []
                const seenHeads = new Set()
                for (const r of rows) {
                  if (!seenHeads.has(r.head_number)) { seenHeads.add(r.head_number); groups.push(r.head_number) }
                }
                return groups.map(headNumber => {
                  const groupRows = rows.filter(r => r.head_number === headNumber)
                  const availableHeads = student.fee_structure.filter(
                    h => h.head_number === headNumber || !groups.includes(h.head_number)
                  )
                  return (
                    <div key={headNumber} className="rounded-xl border border-gray-200 dark:border-slate-800 p-4 space-y-3">
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex-1 max-w-xs">
                          <label className="form-label">Fee Head</label>
                          <select
                            className="form-select"
                            value={headNumber}
                            onChange={e => changeGroupHead(headNumber, Number(e.target.value))}
                          >
                            {availableHeads.map(h => <option key={h.head_number} value={h.head_number}>{h.head_name}</option>)}
                          </select>
                        </div>
                        <button type="button" onClick={() => removeGroup(headNumber)} className="mt-6 p-2 text-gray-400 hover:text-red-500 shrink-0"><Trash2 size={16} /></button>
                      </div>

                      <div className="space-y-2">
                        {groupRows.map(row => {
                          const info = row.month ? balanceLookup[`${row.head_number}_${row.month}`] : null
                          return (
                            <div key={row.key} className="grid grid-cols-12 gap-2 items-end">
                              <div className="col-span-5">
                                <label className="form-label">Month</label>
                                <select className="form-select" value={row.month} onChange={e => updateRow(row.key, 'month', e.target.value)}>
                                  <option value="">Select Month</option>
                                  {MONTHS.map(m => <option key={m.v} value={m.v}>{m.l}</option>)}
                                </select>
                              </div>
                              <div className="col-span-5">
                                <label className="form-label">Discount Amount {info ? `(due ₹${info.due.toLocaleString('en-IN')})` : ''}</label>
                                <input
                                  type="number" min="0" max={info?.due ?? undefined} step="0.01"
                                  className="form-input"
                                  value={row.discount_amount}
                                  onChange={e => updateRow(row.key, 'discount_amount', e.target.value)}
                                />
                              </div>
                              <div className="col-span-2 flex justify-end">
                                <button type="button" onClick={() => removeRow(row.key)} className="p-2 text-gray-400 hover:text-red-500"><Trash2 size={16} /></button>
                              </div>
                            </div>
                          )
                        })}
                      </div>

                      <button type="button" onClick={() => addMonthToGroup(headNumber)} className="btn-secondary btn-sm flex items-center gap-1">
                        <Plus size={14} /> Add Month
                      </button>
                    </div>
                  )
                })
              })()}

              <button type="button" onClick={addRow} className="btn-secondary btn-sm flex items-center gap-1">
                <Plus size={14} /> Add Fee Head
              </button>

              <div className="flex justify-end gap-3 border-t border-gray-100 dark:border-slate-800 pt-4">
                <button type="button" onClick={backTo} className="btn-secondary">Cancel</button>
                <button type="submit" className="btn-primary">
                  <Save size={16} /> Apply Discount
                </button>
              </div>
            </form>
          </>
        )}
      </div>

      {showConfirm && (
        <ApplyChoiceModal
          rows={confirmRows}
          headName={headName}
          totalAmount={confirmTotal}
          remarks={note}
          setRemarks={setNote}
          onChoose={handleChoose}
          pending={applyMutation.isPending}
          onClose={() => setShowConfirm(false)}
        />
      )}
    </div>
  )
}
