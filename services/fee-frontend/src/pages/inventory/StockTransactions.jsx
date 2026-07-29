import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import {
  PackagePlus, PackageMinus, SlidersHorizontal, Plus, X, Save,
  Search, RefreshCw, ArrowDownCircle, ArrowUpCircle, Settings2,
} from 'lucide-react'
import { inventoryApi } from '../../services/api'

const listOf = (r) => (Array.isArray(r.data) ? r.data : (r.data?.results ?? []))

const TYPE_META = {
  IN: { label: 'Stock In', icon: ArrowDownCircle, cls: 'badge-green' },
  OUT: { label: 'Stock Out', icon: ArrowUpCircle, cls: 'badge-red' },
  ADJUSTMENT: { label: 'Adjustment', icon: Settings2, cls: 'badge-blue' },
}

/* ── Record transaction modal ── */
function TransactionModal({ books, onClose }) {
  const qc = useQueryClient()
  const [type, setType] = useState('IN')
  const [bookId, setBookId] = useState('')
  const [quantity, setQuantity] = useState('')
  const [direction, setDirection] = useState('increase') // ADJUSTMENT only
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10))
  const [remarks, setRemarks] = useState('')

  const book = books.find(b => String(b.id) === String(bookId))

  const saveMutation = useMutation({
    mutationFn: () => {
      let qty = parseInt(quantity, 10)
      if (type === 'ADJUSTMENT' && direction === 'decrease') qty = -qty
      return inventoryApi.createStockTransaction({
        book: bookId, transaction_type: type, quantity: qty, date, remarks,
      })
    },
    onSuccess: () => {
      qc.invalidateQueries(['inv-stock-transactions'])
      qc.invalidateQueries(['inv-books'])
      qc.invalidateQueries(['inv-dashboard'])
      toast.success('Stock transaction recorded!')
      onClose()
    },
    onError: (e) => toast.error(e.response?.data?.detail || 'Failed to record transaction'),
  })

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!bookId) { toast.error('Select a book'); return }
    const qty = parseInt(quantity, 10)
    if (!qty || qty <= 0) { toast.error('Enter a quantity greater than 0'); return }
    saveMutation.mutate()
  }

  return (
    <div className="modal-overlay">
      <div className="modal-box max-w-md">
        <div className="modal-header">
          <h3 className="modal-title">Record Stock Transaction</h3>
          <button onClick={onClose} className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-slate-800 text-gray-400 hover:text-gray-700 dark:hover:text-slate-200"><X size={16} /></button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="modal-body space-y-4">
            <div className="grid grid-cols-3 gap-2">
              {[
                { v: 'IN', l: 'Stock In', icon: PackagePlus, cls: 'border-green-500 bg-green-50 text-green-700 dark:bg-green-500/10 dark:text-green-400' },
                { v: 'OUT', l: 'Stock Out', icon: PackageMinus, cls: 'border-red-500 bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-400' },
                { v: 'ADJUSTMENT', l: 'Adjustment', icon: SlidersHorizontal, cls: 'border-blue-500 bg-blue-50 text-blue-700 dark:bg-blue-500/10 dark:text-blue-400' },
              ].map(t => (
                <button key={t.v} type="button" onClick={() => setType(t.v)}
                  className={`flex flex-col items-center gap-1 py-3 rounded-xl border-2 text-xs font-semibold transition-colors ${type === t.v ? t.cls : 'border-gray-200 text-gray-500 dark:border-slate-700'}`}>
                  <t.icon size={18} /> {t.l}
                </button>
              ))}
            </div>

            <div>
              <label className="form-label">Book *</label>
              <select className="form-select" value={bookId} onChange={e => setBookId(e.target.value)} required>
                <option value="">Select a book</option>
                {books.map(b => <option key={b.id} value={b.id}>{b.title} ({b.book_code}) — avail: {b.available_quantity}</option>)}
              </select>
              {book && <p className="text-xs text-gray-400 mt-1">Current available: {book.available_quantity} · Total: {book.total_quantity}</p>}
            </div>

            {type === 'ADJUSTMENT' && (
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={() => setDirection('increase')}
                  className={`py-2 rounded-lg text-xs font-semibold border transition-colors ${direction === 'increase' ? 'bg-green-50 border-green-400 text-green-700 dark:bg-green-500/10 dark:text-green-400' : 'border-gray-200 text-gray-500 dark:border-slate-700'}`}>
                  + Increase Stock
                </button>
                <button type="button" onClick={() => setDirection('decrease')}
                  className={`py-2 rounded-lg text-xs font-semibold border transition-colors ${direction === 'decrease' ? 'bg-red-50 border-red-400 text-red-700 dark:bg-red-500/10 dark:text-red-400' : 'border-gray-200 text-gray-500 dark:border-slate-700'}`}>
                  − Decrease Stock
                </button>
              </div>
            )}

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="form-label">Quantity *</label>
                <input type="number" min={1} className="form-input" value={quantity} onChange={e => setQuantity(e.target.value)} required />
              </div>
              <div>
                <label className="form-label">Date</label>
                <input type="date" className="form-input" value={date} onChange={e => setDate(e.target.value)} />
              </div>
            </div>

            <div>
              <label className="form-label">Remarks</label>
              <textarea className="form-input resize-none" rows={2} value={remarks} onChange={e => setRemarks(e.target.value)}
                placeholder={type === 'OUT' ? 'e.g. sold to student' : type === 'IN' ? 'e.g. new purchase from publisher' : 'e.g. decrease — 2 damaged copies found'} />
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={saveMutation.isPending} className="btn-primary">
              <Save size={16} /> {saveMutation.isPending ? 'Saving...' : 'Record Transaction'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default function StockTransactions() {
  const [showModal, setShowModal] = useState(false)
  const [type, setType] = useState('')
  const [search, setSearch] = useState('')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')

  const { data: books = [] } = useQuery({ queryKey: ['inv-books-all'], queryFn: () => inventoryApi.books().then(listOf) })

  const params = {
    ...(type && { transaction_type: type }),
    ...(search && { search }),
    ...(fromDate && { from_date: fromDate }),
    ...(toDate && { to_date: toDate }),
  }

  const { data: transactions = [], isLoading, error } = useQuery({
    queryKey: ['inv-stock-transactions', params],
    queryFn: () => inventoryApi.stockTransactions(params).then(listOf),
  })

  return (
    <div className="space-y-6">
      <div className="page-header">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-500/15 flex items-center justify-center text-blue-600 dark:text-blue-400 shrink-0"><PackagePlus size={20} /></div>
          <div>
            <h1 className="page-title">Stock Transactions</h1>
            <p className="page-sub">Stock In, Stock Out, Adjustments and full history</p>
          </div>
        </div>
        <button onClick={() => setShowModal(true)} className="btn-primary"><Plus size={16} /> Record Transaction</button>
      </div>

      <div className="card p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input className="form-input pl-9" placeholder="Search book, ISBN..." value={search} onChange={e => setSearch(e.target.value)} />
          </div>
          <select className="form-select" value={type} onChange={e => setType(e.target.value)}>
            <option value="">All Types</option>
            <option value="IN">Stock In</option>
            <option value="OUT">Stock Out</option>
            <option value="ADJUSTMENT">Adjustment</option>
          </select>
          <input type="date" className="form-input" value={fromDate} onChange={e => setFromDate(e.target.value)} placeholder="From Date" />
          <input type="date" className="form-input" value={toDate} onChange={e => setToDate(e.target.value)} placeholder="To Date" />
        </div>
      </div>

      <div className="table-container">
        <table className="data-table">
          <thead>
            <tr>
              <th>Date</th><th>Book</th><th>Type</th><th className="text-right">Quantity</th>
              <th>Remarks</th><th>By</th>
            </tr>
          </thead>
          <tbody>
            {isLoading && <tr><td colSpan={6} className="text-center py-8 text-gray-400"><RefreshCw size={16} className="animate-spin inline mr-2" />Loading...</td></tr>}
            {error && <tr><td colSpan={6} className="text-center py-8 text-red-500">{error.response?.data?.detail || 'Failed to load'}</td></tr>}
            {!isLoading && !error && transactions.length === 0 && <tr><td colSpan={6} className="text-center py-8 text-gray-400">No stock transactions found</td></tr>}
            {transactions.map(t => {
              const meta = TYPE_META[t.transaction_type]
              return (
                <tr key={t.id}>
                  <td className="whitespace-nowrap">{new Date(t.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</td>
                  <td>
                    <p className="font-medium text-gray-900 dark:text-white">{t.book_title}</p>
                    <p className="text-xs text-gray-400">{t.book_code}</p>
                  </td>
                  <td><span className={meta?.cls}>{meta?.label}</span></td>
                  <td className={`text-right font-semibold ${t.quantity < 0 ? 'text-red-600' : 'text-gray-800 dark:text-slate-200'}`}>
                    {t.transaction_type === 'OUT' ? '-' : t.quantity > 0 && t.transaction_type === 'ADJUSTMENT' ? '+' : ''}{Math.abs(t.quantity)}
                  </td>
                  <td className="text-gray-500 max-w-xs truncate">{t.remarks || '—'}</td>
                  <td className="text-gray-500 text-xs">{t.user_name || '—'}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {showModal && <TransactionModal books={books} onClose={() => setShowModal(false)} />}
    </div>
  )
}
