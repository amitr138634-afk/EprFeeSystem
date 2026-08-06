import { useEffect } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useParams, useNavigate, useSearchParams } from 'react-router-dom'
import { Printer, ArrowLeft } from 'lucide-react'
import { feeApi, masterApi } from '../../services/api'
import useAuthStore from '../../store/authStore'

const MONTH_LABELS = {
  apr: 'April', may: 'May', jun: 'June', jul: 'July', aug: 'August', sep: 'September',
  oct: 'October', nov: 'November', dec: 'December', jan: 'January', feb: 'February', mar: 'March',
}

export default function ReceiptView() {
  const { recNo } = useParams()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const user = useAuthStore(s => s.user)

  const { data: receipt, isLoading } = useQuery({
    queryKey: ['payment-receipt', recNo],
    queryFn: () => feeApi.getPaymentReceipt(recNo).then(r => r.data),
  })
  // Receipt already carries its own school snapshot (name/address/logo),
  // but fall back to the live school-info endpoint if that ever comes back
  // null (e.g. SchoolMaster wasn't configured yet when this was paid).
  const { data: schoolInfo } = useQuery({
    queryKey: ['school-info-receipt-view'],
    queryFn: () => masterApi.getSchoolInfo().then(r => r.data),
    enabled: !receipt?.school?.name,
  })
  const school = receipt?.school?.name ? receipt.school : schoolInfo

  useEffect(() => {
    if (searchParams.get('print') === '1' && receipt) {
      const t = setTimeout(() => window.print(), 400)
      return () => clearTimeout(t)
    }
  }, [searchParams, receipt])

  if (isLoading) {
    return <div className="flex items-center justify-center py-24"><div className="w-8 h-8 border-3 border-green-600 border-t-transparent rounded-full animate-spin" /></div>
  }
  if (!receipt) {
    return <div className="card p-8 text-center text-gray-400">Receipt not found</div>
  }

  const printedAt = new Date().toLocaleString('en-IN')

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <div className="flex items-center justify-between print:hidden">
        <button onClick={() => navigate(-1)} className="btn-secondary"><ArrowLeft size={16} /> Back</button>
        <button onClick={() => window.print()} className="btn-primary"><Printer size={16} /> Print Receipt</button>
      </div>

      <div className="card p-8">
        {/* School header */}
        <div className="text-center border-b-2 border-gray-800 pb-4 mb-5">
          {school?.logo && <img src={school.logo} alt="" className="h-14 mx-auto mb-2 object-contain" />}
          <h2 className="text-2xl font-bold text-gray-900">{school?.school_name || school?.name || 'School Name'}</h2>
          {school?.address && <p className="text-sm text-gray-500 mt-0.5">{school.address}{school.city ? `, ${school.city}` : ''}</p>}
          <div className="inline-block mt-3 px-4 py-1 bg-gray-900 text-white text-xs font-bold uppercase tracking-widest rounded-full">
            Fee Payment Receipt
          </div>
        </div>

        {/* Student details */}
        <div className="grid grid-cols-2 gap-4 mb-5 text-sm">
          <div><span className="text-gray-400">Receipt No:</span> <span className="font-semibold text-gray-900">{receipt.rec_no}</span></div>
          <div className="text-right"><span className="text-gray-400">Date:</span> <span className="font-semibold text-gray-900">{new Date(receipt.date).toLocaleDateString('en-IN')}</span></div>
          <div><span className="text-gray-400">Admission No:</span> <span className="font-semibold text-gray-900">{receipt.admission_no}</span></div>
          <div className="text-right"><span className="text-gray-400">Class:</span> <span className="font-semibold text-gray-900">{receipt.class_name}{receipt.section ? `-${receipt.section}` : ''}</span></div>
          <div className="col-span-2"><span className="text-gray-400">Student Name:</span> <span className="font-semibold text-gray-900">{receipt.student_name}</span></div>
          <div><span className="text-gray-400">Session:</span> <span className="font-semibold text-gray-900">{receipt.session}</span></div>
          <div className="text-right"><span className="text-gray-400">Mode:</span> <span className="font-semibold text-gray-900 uppercase">{receipt.mode}</span>{receipt.trans_id && <span className="text-gray-400"> ({receipt.trans_id})</span>}</div>
        </div>

        {/* Fee breakdown */}
        <div className="rounded-xl border border-gray-100 overflow-hidden mb-5">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-100">
                <th className="text-left px-4 py-2.5 text-xs font-semibold text-gray-500 uppercase">Month</th>
                <th className="text-left px-4 py-2.5 text-xs font-semibold text-gray-500 uppercase">Fee Head</th>
                <th className="text-right px-4 py-2.5 text-xs font-semibold text-gray-500 uppercase">Amount</th>
              </tr>
            </thead>
            <tbody>
              {receipt.lines.map((l, i) => (
                <tr key={i} className="border-b border-gray-50">
                  <td className="px-4 py-2 text-gray-700">{l.month_name || MONTH_LABELS[l.month] || l.month}</td>
                  <td className="px-4 py-2 text-gray-800">{l.head_name}</td>
                  <td className="px-4 py-2 text-right text-gray-700">₹{l.amount.toLocaleString('en-IN')}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-green-50">
                <td colSpan={2} className="px-4 py-3 font-bold text-gray-900">Total Paid</td>
                <td className="px-4 py-3 text-right font-bold text-green-700 text-base">₹{receipt.total_amount.toLocaleString('en-IN')}</td>
              </tr>
            </tfoot>
          </table>
        </div>

        {receipt.remarks && (
          <div className="mb-5">
            <p className="text-gray-400 text-sm">Remarks:</p>
            <p className="text-sm text-gray-800 mt-0.5">{receipt.remarks}</p>
          </div>
        )}

        {/* Signatures */}
        <div className="grid grid-cols-2 gap-x-8 gap-y-10 mt-12 text-xs text-gray-500">
          <div className="border-t border-gray-300 pt-1 text-center">Received By</div>
          <div className="border-t border-gray-300 pt-1 text-center">Authorized Signatory</div>
        </div>

        {/* Footer */}
        <div className="flex justify-between items-end mt-10 pt-4 border-t border-gray-200 text-[11px] text-gray-400">
          <span>Printed: {printedAt}</span>
          <span>Printed By: {user?.full_name || '—'}</span>
          <span>System Generated Receipt</span>
        </div>
      </div>
    </div>
  )
}
