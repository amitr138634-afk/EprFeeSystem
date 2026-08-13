import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { History, Eye, Printer, Trash2, RotateCcw } from 'lucide-react'
import { feeApi, masterApi } from '../../services/api'
import useAuthStore from '../../store/authStore'
import { confirmDelete } from '../../utils/confirmDelete'

const listOf = (r) => r.data.results || r.data
const inr = (v) => `₹${Number(v || 0).toLocaleString('en-IN')}`

const PAYMENT_STATUS_OPTIONS = [
  { value: '', label: 'All' },
  { value: 'paid', label: 'Paid' },
  { value: 'partial', label: 'Partial' },
  { value: 'unpaid', label: 'Unpaid' },
  { value: 'cancelled', label: 'Cancelled' },
]

function StatusBadge({ sale }) {
  if (sale.status === 'cancelled') return <span className="badge-gray"><span className="badge-dot bg-gray-400" />Cancelled</span>
  if (Number(sale.due_amount) <= 0) return <span className="badge-green"><span className="badge-dot bg-green-500" />Paid</span>
  if (Number(sale.paid_amount) <= 0) return <span className="badge-red"><span className="badge-dot bg-red-500" />Unpaid</span>
  return <span className="badge-yellow"><span className="badge-dot bg-yellow-500" />Partial</span>
}

export default function UniformSaleHistory() {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const isAdmin = ['school_admin', 'super_admin'].includes(useAuthStore(s => s.user?.role))

  const [filters, setFilters] = useState({ from_date: '', to_date: '', search: '', class_name: '', payment_status: '' })
  const update = (k, v) => setFilters(f => ({ ...f, [k]: v }))

  const { data: classes = [] } = useQuery({
    queryKey: ['classes-uniform-history'],
    queryFn: () => masterApi.classes().then(listOf),
  })

  const params = Object.fromEntries(Object.entries(filters).filter(([, v]) => v))
  const { data: sales = [], isLoading } = useQuery({
    queryKey: ['uniform-sale-history', params],
    queryFn: () => feeApi.uniformSales(params).then(r => r.data),
  })

  const cancelMutation = useMutation({
    mutationFn: (id) => feeApi.cancelUniformSale(id, { reason: 'Cancelled from Sale History' }),
    onSuccess: () => { toast.success('Invoice cancelled and stock restored'); qc.invalidateQueries(['uniform-sale-history']) },
    onError: (e) => toast.error(e.response?.data?.detail || 'Failed to cancel invoice'),
  })

  const handleDelete = async (sale) => {
    if (await confirmDelete(`Invoice ${sale.receipt_no} will be cancelled and stock restored for all items. This cannot be undone.`, { title: 'Cancel this invoice?', confirmButtonText: 'Yes, cancel it' })) {
      cancelMutation.mutate(sale.id)
    }
  }

  return (
    <div className="space-y-6">
      <div className="page-header">
        <div className="flex items-center gap-3">
          <div className="page-icon"><History size={20} /></div>
          <div>
            <h1 className="page-title">Uniform Sale History</h1>
            <p className="page-sub">Filter, view, print or cancel past uniform invoices</p>
          </div>
        </div>
      </div>

      <div className="card p-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <div>
            <label className="form-label">From Date</label>
            <input type="date" className="form-input" value={filters.from_date} onChange={e => update('from_date', e.target.value)} />
          </div>
          <div>
            <label className="form-label">To Date</label>
            <input type="date" className="form-input" value={filters.to_date} onChange={e => update('to_date', e.target.value)} />
          </div>
          <div>
            <label className="form-label">Student / Invoice No.</label>
            <input className="form-input" placeholder="Search…" value={filters.search} onChange={e => update('search', e.target.value)} />
          </div>
          <div>
            <label className="form-label">Class</label>
            <select className="form-select" value={filters.class_name} onChange={e => update('class_name', e.target.value)}>
              <option value="">All Classes</option>
              {classes.map(c => <option key={c.id} value={c.class_name}>{c.class_name}</option>)}
            </select>
          </div>
          <div>
            <label className="form-label">Payment Status</label>
            <select className="form-select" value={filters.payment_status} onChange={e => update('payment_status', e.target.value)}>
              {PAYMENT_STATUS_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </div>
        </div>
      </div>

      <div className="table-container">
        <table className="data-table">
          <thead>
            <tr>
              <th>Invoice No.</th><th>Date</th><th>Student</th><th>Class</th>
              <th className="text-right">Total</th><th className="text-right">Paid</th><th className="text-right">Due</th>
              <th>Payment</th><th>Status</th><th className="text-center">Actions</th>
            </tr>
          </thead>
          <tbody>
            {isLoading && <tr><td colSpan={10} className="text-center py-8 text-gray-400">Loading...</td></tr>}
            {!isLoading && sales.length === 0 && <tr><td colSpan={10} className="text-center py-8 text-gray-400">No invoices found</td></tr>}
            {sales.map(sale => (
              <tr key={sale.id}>
                <td className="font-medium text-gray-900 dark:text-white">{sale.receipt_no}</td>
                <td>{sale.sale_date}</td>
                <td>{sale.student_name}<br /><span className="text-xs text-gray-400">{sale.admission_no}</span></td>
                <td>{sale.class_name}-{sale.section}</td>
                <td className="text-right font-semibold">{inr(sale.total_amount)}</td>
                <td className="text-right text-green-600">{inr(sale.paid_amount)}</td>
                <td className={`text-right ${Number(sale.due_amount) > 0 ? 'text-red-600 font-semibold' : ''}`}>{inr(sale.due_amount)}</td>
                <td className="capitalize">{sale.payment_mode?.replace('_', ' ')}</td>
                <td><StatusBadge sale={sale} /></td>
                <td className="text-center">
                  <div className="flex items-center justify-center gap-1">
                    <button onClick={() => navigate(`/fees/uniforms/invoice/${sale.id}`)} className="btn-icon" title="View"><Eye size={14} /></button>
                    <button onClick={() => navigate(`/fees/uniforms/invoice/${sale.id}`)} className="btn-icon" title="Print"><Printer size={14} /></button>
                    {sale.status !== 'cancelled' && (
                      <button onClick={() => navigate(`/fees/uniforms/returns?sale_id=${sale.id}`)} className="btn-icon" title="Return"><RotateCcw size={14} /></button>
                    )}
                    {isAdmin && sale.status !== 'cancelled' && (
                      <button onClick={() => handleDelete(sale)} className="btn-icon-delete" title="Delete / Cancel"><Trash2 size={14} /></button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
