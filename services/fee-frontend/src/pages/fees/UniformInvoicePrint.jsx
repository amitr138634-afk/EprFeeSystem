import { useQuery } from '@tanstack/react-query'
import { useParams, useNavigate } from 'react-router-dom'
import { ArrowLeft, Printer } from 'lucide-react'
import { feeApi, masterApi } from '../../services/api'

const inr = (v) => `₹${Number(v || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const fmtDateTime = (d) => d ? new Date(d).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—'
const PAYMENT_LABEL = { cash: 'Cash', upi: 'UPI', card: 'Card', bank_transfer: 'Bank Transfer' }

export default function UniformInvoicePrint() {
  const { id } = useParams()
  const navigate = useNavigate()

  const { data: school } = useQuery({
    queryKey: ['school-info-uniform-invoice'],
    queryFn: () => masterApi.getSchoolInfo().then(r => r.data),
  })

  const { data: sale, isLoading } = useQuery({
    queryKey: ['uniform-sale-detail', id],
    queryFn: () => feeApi.uniformSaleDetail(id).then(r => r.data),
  })

  if (isLoading) return <div className="card empty-state">Loading invoice...</div>
  if (!sale) return <div className="card empty-state">Invoice not found.</div>

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between print:hidden">
        <button onClick={() => navigate('/fees/uniforms/sell')} className="btn-secondary"><ArrowLeft size={16} /> Back</button>
        <button onClick={() => window.print()} className="btn-primary"><Printer size={16} /> Print</button>
      </div>

      <div className="invoice-sheet bg-white rounded-xl border border-gray-300 max-w-3xl mx-auto p-8 text-gray-800">
        <div className="text-center border-b border-gray-300 pb-4 mb-4">
          {school?.logo && <img src={school.logo} alt="" className="h-14 mx-auto mb-2 object-contain" />}
          <p className="text-lg font-bold">{school?.school_name || 'School Name'}</p>
          <p className="text-xs text-gray-500">{school?.address || ''}</p>
          {school?.phone && <p className="text-xs text-gray-500">Phone: {school.phone}</p>}
          <p className="text-sm font-semibold underline mt-2">Uniform Sale Invoice</p>
        </div>

        <div className="flex justify-between text-sm mb-4">
          <div>
            <p><span className="text-gray-500">Invoice No.</span> : <span className="font-semibold">{sale.receipt_no}</span></p>
            <p><span className="text-gray-500">Date</span> : <span className="font-semibold">{fmtDateTime(sale.created_at)}</span></p>
          </div>
          {sale.status === 'cancelled' && (
            <div className="text-red-600 font-bold text-lg border-2 border-red-600 rounded px-3 py-1 rotate-6">CANCELLED</div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-x-6 gap-y-1 text-sm mb-5 bg-gray-50 rounded-lg p-3">
          <p><span className="text-gray-500">Student Name</span> : <span className="font-semibold">{sale.student_name}</span></p>
          <p><span className="text-gray-500">Admission No.</span> : <span className="font-semibold">{sale.admission_no || '—'}</span></p>
          <p><span className="text-gray-500">Class / Section</span> : <span className="font-semibold">{sale.class_name}-{sale.section}</span></p>
          <p><span className="text-gray-500">Sale Date</span> : <span className="font-semibold">{sale.sale_date}</span></p>
        </div>

        <table className="w-full text-sm border border-gray-300 mb-4">
          <thead>
            <tr className="bg-gray-100">
              <th className="border border-gray-300 px-2 py-1.5 text-left">#</th>
              <th className="border border-gray-300 px-2 py-1.5 text-left">Product</th>
              <th className="border border-gray-300 px-2 py-1.5 text-left">Size</th>
              <th className="border border-gray-300 px-2 py-1.5 text-right">Qty</th>
              <th className="border border-gray-300 px-2 py-1.5 text-right">Rate</th>
              <th className="border border-gray-300 px-2 py-1.5 text-right">Amount</th>
            </tr>
          </thead>
          <tbody>
            {sale.items.map((it, i) => (
              <tr key={it.id}>
                <td className="border border-gray-300 px-2 py-1.5">{i + 1}</td>
                <td className="border border-gray-300 px-2 py-1.5">{it.item_name}</td>
                <td className="border border-gray-300 px-2 py-1.5">{it.item_size || '—'}</td>
                <td className="border border-gray-300 px-2 py-1.5 text-right">{it.quantity}</td>
                <td className="border border-gray-300 px-2 py-1.5 text-right">{inr(it.unit_price)}</td>
                <td className="border border-gray-300 px-2 py-1.5 text-right">{inr(it.total_price)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="flex justify-end mb-5">
          <div className="w-64 text-sm space-y-1">
            <div className="flex justify-between"><span className="text-gray-500">Sub Total</span><span className="font-medium">{inr(sale.sub_total)}</span></div>
            <div className="flex justify-between"><span className="text-gray-500">Discount</span><span className="font-medium text-red-600">-{inr(sale.discount_amount)}</span></div>
            {Number(sale.gst_amount) > 0 && <div className="flex justify-between"><span className="text-gray-500">GST ({sale.gst_percent}%)</span><span className="font-medium">+{inr(sale.gst_amount)}</span></div>}
            <div className="flex justify-between text-base pt-1 border-t border-gray-300"><span className="font-bold">Grand Total</span><span className="font-bold">{inr(sale.total_amount)}</span></div>
            <div className="flex justify-between"><span className="text-gray-500">Paid ({PAYMENT_LABEL[sale.payment_mode] || sale.payment_mode})</span><span className="font-medium text-green-600">{inr(sale.paid_amount)}</span></div>
            <div className="flex justify-between"><span className="text-gray-500">Due</span><span className={`font-medium ${Number(sale.due_amount) > 0 ? 'text-red-600' : ''}`}>{inr(sale.due_amount)}</span></div>
          </div>
        </div>

        {sale.returns?.length > 0 && (
          <div className="text-xs text-gray-500 border-t border-gray-200 pt-3 mb-3">
            <p className="font-semibold text-gray-600 mb-1">Returns against this invoice:</p>
            {sale.returns.map(r => (
              <p key={r.id}>{r.receipt_no} — {r.return_date} — refund {inr(r.refund_amount)}</p>
            ))}
          </div>
        )}

        <div className="flex justify-between items-end pt-8 text-xs text-gray-500">
          <p>This is a computer-generated invoice.</p>
          <div className="text-center">
            <div className="border-t border-gray-400 w-32 pt-1">Authorized Signatory</div>
          </div>
        </div>
      </div>

      <style>{`@media print { @page { size: A4; margin: 12mm; } }`}</style>
    </div>
  )
}
