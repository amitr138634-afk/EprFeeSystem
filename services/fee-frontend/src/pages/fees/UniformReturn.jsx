import { useState, useEffect, useMemo } from 'react'
import { useQuery, useMutation } from '@tanstack/react-query'
import { useSearchParams, useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { RotateCcw, Search } from 'lucide-react'
import { feeApi } from '../../services/api'

const inr = (v) => `₹${Number(v || 0).toLocaleString('en-IN')}`

export default function UniformReturn() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const preselectId = searchParams.get('sale_id')

  const [search, setSearch] = useState('')
  const [saleId, setSaleId] = useState(preselectId || '')
  const [returnQty, setReturnQty] = useState({}) // { sale_item_id: qty }
  const [reason, setReason] = useState('')

  const { data: matches = [] } = useQuery({
    queryKey: ['uniform-return-search', search],
    queryFn: () => feeApi.uniformSales({ search }).then(r => r.data.filter(s => s.status !== 'cancelled')),
    enabled: search.length > 1 && !saleId,
  })

  const { data: sale, isLoading: saleLoading } = useQuery({
    queryKey: ['uniform-return-sale-detail', saleId],
    queryFn: () => feeApi.uniformSaleDetail(saleId).then(r => r.data),
    enabled: !!saleId,
  })

  useEffect(() => { setReturnQty({}) }, [saleId])

  const setQty = (itemId, qty, max) => setReturnQty(prev => ({ ...prev, [itemId]: Math.max(0, Math.min(qty, max)) }))

  const refundTotal = useMemo(() => {
    if (!sale) return 0
    return sale.items.reduce((sum, it) => sum + (Number(returnQty[it.id]) || 0) * Number(it.unit_price), 0)
  }, [sale, returnQty])

  const returnMutation = useMutation({
    mutationFn: () => feeApi.returnUniform({
      sale_id: sale.id,
      items: sale.items
        .filter(it => (returnQty[it.id] || 0) > 0)
        .map(it => ({ sale_item_id: it.id, quantity: returnQty[it.id] })),
      reason,
    }),
    onSuccess: (res) => {
      toast.success(`Return receipt ${res.data.receipt_no} generated`)
      navigate(`/fees/uniforms/returns/${res.data.id}/print`)
    },
    onError: (e) => toast.error(e.response?.data?.detail || 'Failed to process return'),
  })

  const hasAnyQty = Object.values(returnQty).some(q => q > 0)

  return (
    <div className="space-y-6">
      <div className="page-header">
        <div className="flex items-center gap-3">
          <div className="page-icon"><RotateCcw size={20} /></div>
          <div>
            <h1 className="page-title">Return Uniform</h1>
            <p className="page-sub">Select an invoice and return full or partial quantity</p>
          </div>
        </div>
      </div>

      {!saleId ? (
        <div className="card p-5">
          <label className="form-label">Search Invoice No. or Student Name</label>
          <div className="relative max-w-lg">
            <Search size={15} className="absolute left-3 top-3.5 text-gray-400" />
            <input className="form-input pl-9" placeholder="e.g. US20260730123456 or student name" value={search} onChange={e => setSearch(e.target.value)} />
            {matches.length > 0 && search && (
              <div className="absolute z-50 top-full left-0 right-0 mt-1 bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-700 rounded-xl shadow-xl overflow-hidden max-h-72 overflow-y-auto">
                {matches.slice(0, 10).map(s => (
                  <button key={s.id} onMouseDown={() => setSaleId(String(s.id))} className="w-full flex items-center justify-between px-4 py-2.5 hover:bg-green-50 dark:hover:bg-slate-800 text-left">
                    <span className="text-sm font-medium text-gray-900 dark:text-white">{s.receipt_no} — {s.student_name}</span>
                    <span className="text-xs text-gray-400">{inr(s.total_amount)}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : saleLoading ? (
        <div className="card empty-state">Loading invoice...</div>
      ) : !sale ? (
        <div className="card empty-state">Invoice not found.</div>
      ) : (
        <>
          <div className="card p-5 flex items-center justify-between flex-wrap gap-3">
            <div className="text-sm">
              <p className="font-semibold text-gray-900 dark:text-white">{sale.receipt_no} — {sale.student_name}</p>
              <p className="text-gray-400">{sale.admission_no} · Class {sale.class_name}-{sale.section} · {sale.sale_date}</p>
            </div>
            <button onClick={() => { setSaleId(''); setSearch('') }} className="btn-secondary">Change Invoice</button>
          </div>

          <div className="table-container">
            <table className="data-table">
              <thead>
                <tr><th>Product</th><th>Size</th><th className="text-right">Sold Qty</th><th className="text-right">Already Returned</th><th className="text-right">Returnable</th><th className="text-right">Return Qty</th></tr>
              </thead>
              <tbody>
                {sale.items.map(it => {
                  const returnable = it.quantity - it.returned_qty
                  return (
                    <tr key={it.id}>
                      <td className="font-medium text-gray-900 dark:text-white">{it.item_name}</td>
                      <td>{it.item_size || '—'}</td>
                      <td className="text-right">{it.quantity}</td>
                      <td className="text-right">{it.returned_qty}</td>
                      <td className="text-right">{returnable}</td>
                      <td className="text-right">
                        <input
                          type="number"
                          className="form-input w-20 text-center ml-auto"
                          min={0}
                          max={returnable}
                          disabled={returnable <= 0}
                          value={returnQty[it.id] || ''}
                          placeholder="0"
                          onChange={e => setQty(it.id, Number(e.target.value) || 0, returnable)}
                        />
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          <div className="card p-5 space-y-3">
            <div>
              <label className="form-label">Reason (optional)</label>
              <textarea className="form-input" rows={2} value={reason} onChange={e => setReason(e.target.value)} placeholder="e.g. Wrong size, defective item…" />
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-gray-100 dark:border-slate-800">
              <p className="text-sm">Refund Amount: <span className="font-bold text-green-600">{inr(refundTotal)}</span></p>
              <button onClick={() => returnMutation.mutate()} disabled={!hasAnyQty || returnMutation.isPending} className="btn-primary">
                {returnMutation.isPending ? 'Processing...' : 'Process Return'}
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
