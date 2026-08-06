import { useQuery } from '@tanstack/react-query'
import { useParams, useNavigate } from 'react-router-dom'
import { ArrowLeft, Printer } from 'lucide-react'
import { feeApi, masterApi } from '../../services/api'

const inr = (v) => `₹${Number(v || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const fmtDateTime = (d) => d ? new Date(d).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—'

export default function UniformReturnPrint() {
  const { id } = useParams()
  const navigate = useNavigate()

  const { data: school } = useQuery({
    queryKey: ['school-info-uniform-return'],
    queryFn: () => masterApi.getSchoolInfo().then(r => r.data),
  })

  const { data: ret, isLoading } = useQuery({
    queryKey: ['uniform-return-detail', id],
    queryFn: () => feeApi.uniformReturnDetail(id).then(r => r.data),
  })

  if (isLoading) return <div className="card empty-state">Loading return receipt...</div>
  if (!ret) return <div className="card empty-state">Return receipt not found.</div>

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between print:hidden">
        <button onClick={() => navigate('/fees/uniforms/tracking')} className="btn-secondary"><ArrowLeft size={16} /> Back</button>
        <button onClick={() => window.print()} className="btn-primary"><Printer size={16} /> Print</button>
      </div>

      <div className="invoice-sheet bg-white rounded-xl border border-gray-300 max-w-3xl mx-auto p-8 text-gray-800">
        <div className="text-center border-b border-gray-300 pb-4 mb-4">
          {school?.logo && <img src={school.logo} alt="" className="h-14 mx-auto mb-2 object-contain" />}
          <p className="text-lg font-bold">{school?.school_name || 'School Name'}</p>
          <p className="text-xs text-gray-500">{school?.address || ''}</p>
          <p className="text-sm font-semibold underline mt-2">Uniform Return Receipt</p>
        </div>

        <div className="flex justify-between text-sm mb-4">
          <p><span className="text-gray-500">Return Receipt No.</span> : <span className="font-semibold">{ret.receipt_no}</span></p>
          <p><span className="text-gray-500">Date</span> : <span className="font-semibold">{fmtDateTime(ret.created_at)}</span></p>
        </div>

        <div className="grid grid-cols-2 gap-x-6 gap-y-1 text-sm mb-5 bg-gray-50 rounded-lg p-3">
          <p><span className="text-gray-500">Student Name</span> : <span className="font-semibold">{ret.student_name}</span></p>
          <p><span className="text-gray-500">Against Invoice</span> : <span className="font-semibold">{ret.receipt_no_original}</span></p>
        </div>

        <table className="w-full text-sm border border-gray-300 mb-4">
          <thead>
            <tr className="bg-gray-100">
              <th className="border border-gray-300 px-2 py-1.5 text-left">#</th>
              <th className="border border-gray-300 px-2 py-1.5 text-left">Product</th>
              <th className="border border-gray-300 px-2 py-1.5 text-left">Size</th>
              <th className="border border-gray-300 px-2 py-1.5 text-right">Qty Returned</th>
              <th className="border border-gray-300 px-2 py-1.5 text-right">Rate</th>
              <th className="border border-gray-300 px-2 py-1.5 text-right">Refund</th>
            </tr>
          </thead>
          <tbody>
            {ret.items.map((it, i) => (
              <tr key={it.id}>
                <td className="border border-gray-300 px-2 py-1.5">{i + 1}</td>
                <td className="border border-gray-300 px-2 py-1.5">{it.item_name}</td>
                <td className="border border-gray-300 px-2 py-1.5">{it.item_size || '—'}</td>
                <td className="border border-gray-300 px-2 py-1.5 text-right">{it.quantity}</td>
                <td className="border border-gray-300 px-2 py-1.5 text-right">{inr(it.unit_price)}</td>
                <td className="border border-gray-300 px-2 py-1.5 text-right">{inr(it.refund_amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        {ret.reason && <p className="text-sm mb-4"><span className="text-gray-500">Reason</span> : {ret.reason}</p>}

        <div className="flex justify-end mb-5">
          <div className="w-64 text-sm">
            <div className="flex justify-between text-base pt-1 border-t border-gray-300"><span className="font-bold">Total Refund</span><span className="font-bold text-green-600">{inr(ret.refund_amount)}</span></div>
          </div>
        </div>

        <div className="flex justify-between items-end pt-8 text-xs text-gray-500">
          <p>This is a computer-generated receipt.</p>
          <div className="text-center">
            <div className="border-t border-gray-400 w-32 pt-1">Authorized Signatory</div>
          </div>
        </div>
      </div>

      <style>{`@media print { @page { size: A4; margin: 12mm; } }`}</style>
    </div>
  )
}
