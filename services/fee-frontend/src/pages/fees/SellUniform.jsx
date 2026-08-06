import { useState, useMemo } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { Shirt, Search, Plus, Minus, Trash2, User, ShoppingCart } from 'lucide-react'
import { feeApi } from '../../services/api'

const listOf = (r) => r.data.results || r.data
const inr = (v) => `₹${Number(v || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

const PAYMENT_MODES = [
  { value: 'cash', label: 'Cash' },
  { value: 'upi', label: 'UPI' },
  { value: 'card', label: 'Card' },
  { value: 'bank_transfer', label: 'Bank Transfer' },
]

export default function SellUniform() {
  const navigate = useNavigate()
  const qc = useQueryClient()

  const [q, setQ] = useState('')
  const [student, setStudent] = useState(null)
  const [productSearch, setProductSearch] = useState('')
  const [cart, setCart] = useState([]) // [{ uniform_item_id, name, size, gender, price, stock, quantity }]

  const [discountType, setDiscountType] = useState('amount')
  const [discountValue, setDiscountValue] = useState('')
  const [gstEnabled, setGstEnabled] = useState(false)
  const [gstPercent, setGstPercent] = useState('')
  const [paymentMode, setPaymentMode] = useState('cash')
  const [paidAmount, setPaidAmount] = useState('')

  const { data: suggestions = [], isFetching: searchingStudent } = useQuery({
    queryKey: ['uniform-sell-student-search', q],
    queryFn: () => feeApi.searchStudentsByName({ q }).then(r => r.data),
    enabled: q.length > 1,
  })

  const { data: catalog = [], isLoading: catalogLoading } = useQuery({
    queryKey: ['uniform-catalog', productSearch],
    queryFn: () => feeApi.uniforms(productSearch ? { search: productSearch } : {}).then(listOf),
  })

  const selectStudent = (s) => { setStudent(s); setQ('') }
  const changeStudent = () => { setStudent(null); setCart([]) }

  const addToCart = (item) => {
    if (item.stock <= 0) { toast.error(`${item.name} (${item.size}) is out of stock`); return }
    setCart(prev => {
      const existing = prev.find(c => c.uniform_item_id === item.id)
      if (existing) {
        if (existing.quantity >= item.stock) { toast.error(`Only ${item.stock} in stock`); return prev }
        return prev.map(c => c.uniform_item_id === item.id ? { ...c, quantity: c.quantity + 1 } : c)
      }
      return [...prev, { uniform_item_id: item.id, name: item.name, size: item.size, gender: item.gender, price: Number(item.price), stock: item.stock, quantity: 1 }]
    })
  }

  const setQty = (id, qty) => {
    setCart(prev => prev.map(c => {
      if (c.uniform_item_id !== id) return c
      const clamped = Math.max(1, Math.min(qty, c.stock))
      return { ...c, quantity: clamped }
    }))
  }
  const removeFromCart = (id) => setCart(prev => prev.filter(c => c.uniform_item_id !== id))

  const subTotal = useMemo(() => cart.reduce((sum, c) => sum + c.price * c.quantity, 0), [cart])
  const discountAmount = useMemo(() => {
    const v = Number(discountValue) || 0
    const amt = discountType === 'amount' ? v : (subTotal * v) / 100
    return Math.min(Math.max(amt, 0), subTotal)
  }, [discountType, discountValue, subTotal])
  const taxable = subTotal - discountAmount
  const gstAmount = useMemo(() => gstEnabled ? (taxable * (Number(gstPercent) || 0)) / 100 : 0, [gstEnabled, gstPercent, taxable])
  const grandTotal = taxable + gstAmount
  const effectivePaid = paidAmount === '' ? grandTotal : Math.min(Math.max(Number(paidAmount) || 0, 0), grandTotal)
  const dueAmount = Math.max(0, grandTotal - effectivePaid)

  const sellMutation = useMutation({
    mutationFn: () => feeApi.sellUniform({
      student_id: student.id,
      student_name: student.student_name,
      admission_no: student.admission_no,
      class_name: student.class_name,
      section: student.section,
      items: cart.map(c => ({ uniform_item_id: c.uniform_item_id, quantity: c.quantity })),
      discount_type: discountType,
      discount_value: Number(discountValue) || 0,
      gst_percent: gstEnabled ? (Number(gstPercent) || 0) : 0,
      payment_mode: paymentMode,
      paid_amount: effectivePaid,
    }),
    onSuccess: (res) => {
      toast.success(`Invoice ${res.data.receipt_no} generated!`)
      qc.invalidateQueries(['uniform-catalog'])
      navigate(`/fees/uniforms/invoice/${res.data.id}`)
    },
    onError: (e) => toast.error(e.response?.data?.detail || 'Failed to complete sale'),
  })

  const canSell = student && cart.length > 0 && !sellMutation.isPending

  return (
    <div className="space-y-6">
      <div className="page-header">
        <div className="flex items-center gap-3">
          <div className="page-icon"><Shirt size={20} /></div>
          <div>
            <h1 className="page-title">Sell Uniform</h1>
            <p className="page-sub">Search a student, build the cart and generate an invoice</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* ── Left: student + catalog ─────────────────────── */}
        <div className="lg:col-span-2 space-y-6">
          <div className="card p-5">
            <label className="form-label">Student</label>
            {!student ? (
              <div className="relative max-w-lg">
                <Search size={15} className="absolute left-3 top-3.5 text-gray-400" />
                <input
                  className="form-input pl-9"
                  placeholder="Search by admission no, name, roll no…"
                  value={q}
                  onChange={e => setQ(e.target.value)}
                  autoComplete="off"
                />
                {searchingStudent && <div className="absolute right-3 top-3.5 w-4 h-4 border-2 border-green-500 border-t-transparent rounded-full animate-spin" />}
                {suggestions.length > 0 && q && (
                  <div className="absolute z-50 top-full left-0 right-0 mt-1 bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-700 rounded-xl shadow-xl overflow-hidden max-h-72 overflow-y-auto">
                    {suggestions.slice(0, 10).map(s => (
                      <button
                        key={s.id}
                        onMouseDown={() => selectStudent(s)}
                        className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-green-50 dark:hover:bg-slate-800 text-left transition-colors"
                      >
                        {s.photo ? (
                          <img src={s.photo} alt="" className="w-8 h-8 rounded-full object-cover shrink-0" />
                        ) : (
                          <div className="w-8 h-8 rounded-full bg-green-100 dark:bg-green-500/15 flex items-center justify-center text-xs font-bold text-green-600 shrink-0"><User size={14} /></div>
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold text-gray-900 dark:text-white truncate">{s.student_name}</p>
                          <p className="text-xs text-gray-400">{s.admission_no} · Class {s.class_name}-{s.section}</p>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="flex items-start justify-between gap-4 flex-wrap">
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-1.5 text-sm">
                  <p><span className="text-gray-400">Name</span><br /><span className="font-semibold text-gray-900 dark:text-white">{student.student_name}</span></p>
                  <p><span className="text-gray-400">Admission No.</span><br /><span className="font-semibold text-gray-900 dark:text-white">{student.admission_no}</span></p>
                  <p><span className="text-gray-400">Class / Section</span><br /><span className="font-semibold text-gray-900 dark:text-white">{student.class_name}-{student.section}</span></p>
                  <p><span className="text-gray-400">Father's Name</span><br /><span className="font-semibold text-gray-900 dark:text-white">{student.father_name || '—'}</span></p>
                  <p><span className="text-gray-400">Mobile</span><br /><span className="font-semibold text-gray-900 dark:text-white">{student.father_mobile || student.mother_mobile || '—'}</span></p>
                </div>
                <button onClick={changeStudent} className="btn-secondary shrink-0">Change Student</button>
              </div>
            )}
          </div>

          <div className="card p-5">
            <div className="flex items-center justify-between gap-3 mb-3">
              <p className="section-title mb-0">Uniform Products</p>
              <input
                className="form-input max-w-[220px]"
                placeholder="Search product…"
                value={productSearch}
                onChange={e => setProductSearch(e.target.value)}
              />
            </div>
            <div className="table-container">
              <table className="data-table">
                <thead>
                  <tr><th>Product</th><th>Size</th><th className="text-right">Stock</th><th className="text-right">Price</th><th className="text-center">Add</th></tr>
                </thead>
                <tbody>
                  {catalogLoading && <tr><td colSpan={5} className="text-center py-8 text-gray-400">Loading...</td></tr>}
                  {!catalogLoading && catalog.length === 0 && <tr><td colSpan={5} className="text-center py-8 text-gray-400">No uniform items found</td></tr>}
                  {catalog.map(item => (
                    <tr key={item.id}>
                      <td className="font-medium text-gray-900 dark:text-white">{item.name}</td>
                      <td>{item.size || '—'}</td>
                      <td className={`text-right ${item.stock <= 0 ? 'text-red-600 font-semibold' : item.stock <= 5 ? 'text-amber-600 font-semibold' : ''}`}>{item.stock}</td>
                      <td className="text-right font-semibold text-green-600">{inr(item.price)}</td>
                      <td className="text-center">
                        <button
                          onClick={() => addToCart(item)}
                          disabled={item.stock <= 0}
                          className="btn-icon disabled:opacity-30 disabled:cursor-not-allowed"
                          title={item.stock <= 0 ? 'Out of stock' : 'Add to cart'}
                        >
                          <Plus size={15} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* ── Right: cart + billing ───────────────────────── */}
        <div className="space-y-6 lg:sticky lg:top-6 self-start">
          <div className="card p-5">
            <p className="section-title flex items-center gap-2"><ShoppingCart size={16} /> Cart ({cart.length})</p>
            {cart.length === 0 ? (
              <p className="text-sm text-gray-400 py-6 text-center">No items added yet</p>
            ) : (
              <div className="space-y-3">
                {cart.map(c => (
                  <div key={c.uniform_item_id} className="flex items-center gap-2 border-b border-gray-100 dark:border-slate-800 pb-2.5">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-gray-900 dark:text-white truncate">{c.name} {c.size ? `(${c.size})` : ''}</p>
                      <p className="text-xs text-gray-400">{inr(c.price)} × {c.quantity} = <span className="font-semibold text-gray-600 dark:text-slate-300">{inr(c.price * c.quantity)}</span></p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button onClick={() => setQty(c.uniform_item_id, c.quantity - 1)} className="btn-icon"><Minus size={12} /></button>
                      <input
                        type="number"
                        className="form-input w-12 text-center px-1 py-1"
                        value={c.quantity}
                        onChange={e => setQty(c.uniform_item_id, Number(e.target.value) || 1)}
                      />
                      <button onClick={() => setQty(c.uniform_item_id, c.quantity + 1)} className="btn-icon"><Plus size={12} /></button>
                      <button onClick={() => removeFromCart(c.uniform_item_id)} className="btn-icon hover:text-red-600 hover:bg-red-50"><Trash2 size={13} /></button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="card p-5 space-y-3">
            <p className="section-title">Billing</p>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="form-label">Discount</label>
                <div className="flex gap-1">
                  <select className="form-select w-20" value={discountType} onChange={e => setDiscountType(e.target.value)}>
                    <option value="amount">₹</option>
                    <option value="percent">%</option>
                  </select>
                  <input type="number" className="form-input" placeholder="0" value={discountValue} onChange={e => setDiscountValue(e.target.value)} />
                </div>
              </div>
              <div>
                <label className="form-label flex items-center gap-1.5">
                  <input type="checkbox" checked={gstEnabled} onChange={e => setGstEnabled(e.target.checked)} /> GST %
                </label>
                <input type="number" className="form-input" placeholder="0" value={gstPercent} onChange={e => setGstPercent(e.target.value)} disabled={!gstEnabled} />
              </div>
            </div>

            <div className="text-sm space-y-1.5 pt-2 border-t border-gray-100 dark:border-slate-800">
              <div className="flex justify-between"><span className="text-gray-500">Sub Total</span><span className="font-medium text-gray-900 dark:text-white">{inr(subTotal)}</span></div>
              <div className="flex justify-between"><span className="text-gray-500">Discount</span><span className="font-medium text-red-500">-{inr(discountAmount)}</span></div>
              {gstEnabled && <div className="flex justify-between"><span className="text-gray-500">GST ({Number(gstPercent) || 0}%)</span><span className="font-medium text-gray-900 dark:text-white">+{inr(gstAmount)}</span></div>}
              <div className="flex justify-between text-base pt-1.5 border-t border-gray-100 dark:border-slate-800"><span className="font-semibold text-gray-700 dark:text-slate-200">Grand Total</span><span className="font-bold text-green-600">{inr(grandTotal)}</span></div>
            </div>

            <div>
              <label className="form-label">Payment Method</label>
              <select className="form-select" value={paymentMode} onChange={e => setPaymentMode(e.target.value)}>
                {PAYMENT_MODES.map(m => <option key={m.value} value={m.value}>{m.label}</option>)}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="form-label">Paid Amount</label>
                <input type="number" className="form-input" placeholder={grandTotal.toFixed(2)} value={paidAmount} onChange={e => setPaidAmount(e.target.value)} />
              </div>
              <div>
                <label className="form-label">Due Amount</label>
                <input type="text" className="form-input bg-gray-50 dark:bg-slate-800" value={inr(dueAmount)} readOnly />
              </div>
            </div>

            <button onClick={() => sellMutation.mutate()} disabled={!canSell} className="btn-primary w-full justify-center mt-1">
              {sellMutation.isPending ? 'Processing...' : 'Generate Invoice'}
            </button>
            {!student && <p className="text-xs text-amber-600 text-center">Select a student first</p>}
            {student && cart.length === 0 && <p className="text-xs text-amber-600 text-center">Add at least one product</p>}
          </div>
        </div>
      </div>
    </div>
  )
}
