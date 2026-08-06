import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft, Printer } from 'lucide-react'
import { masterApi } from '../../services/api'

const fmt = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`

function BankLetterPage({ r, school, month, session }) {
  const deductions = r.pf + r.esi + r.tds + r.other_deduction

  return (
    <div className="letter-page bg-white">
      <div className="text-center border-b-2 border-gray-800 pb-4 mb-5">
        {school?.logo && <img src={school.logo} alt="" className="h-14 mx-auto mb-2 object-contain" />}
        <h2 className="text-2xl font-bold text-gray-900">{school?.school_name || 'School Name'}</h2>
        {school?.address && <p className="text-sm text-gray-500 mt-0.5">{school.address}{school.city ? `, ${school.city}` : ''}</p>}
        <div className="inline-block mt-3 px-4 py-1 bg-gray-900 text-white text-xs font-bold uppercase tracking-widest rounded-full">
          Bank Transfer Letter — {month} {session}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 mb-5 text-sm">
        <div><span className="text-gray-400">Employee Name:</span> <span className="font-semibold text-gray-900">{r.full_name}</span></div>
        <div className="text-right"><span className="text-gray-400">Employee ID:</span> <span className="font-semibold text-gray-900">{r.employee_id}</span></div>
        <div><span className="text-gray-400">Department:</span> <span className="font-semibold text-gray-900">{r.department || '—'}</span></div>
        <div className="text-right"><span className="text-gray-400">Designation:</span> <span className="font-semibold text-gray-900">{r.designation || '—'}</span></div>
      </div>

      <div className="rounded-xl bg-gray-50 p-4 mb-5">
        <p className="text-xs font-bold uppercase tracking-wide text-gray-400 mb-2">Bank Details</p>
        <div className="grid grid-cols-3 gap-3 text-sm">
          <div><span className="text-gray-400">Bank Name:</span> <span className="font-semibold text-gray-900">{r.bank_name}</span></div>
          <div><span className="text-gray-400">Account No:</span> <span className="font-semibold text-gray-900">{r.account_no}</span></div>
          <div><span className="text-gray-400">IFSC Code:</span> <span className="font-semibold text-gray-900">{r.ifsc_code}</span></div>
        </div>
      </div>

      <div className="mb-5">
        <p className="text-xs font-bold uppercase tracking-wide text-gray-400 mb-2">Salary Breakup</p>
        <table className="w-full text-sm border border-gray-200 rounded-lg overflow-hidden">
          <tbody>
            <tr className="border-b border-gray-100"><td className="px-3 py-2 text-gray-500">Basic</td><td className="px-3 py-2 text-right font-medium text-gray-900">{fmt(r.basic)}</td></tr>
            <tr className="border-b border-gray-100"><td className="px-3 py-2 text-gray-500">HRA</td><td className="px-3 py-2 text-right font-medium text-gray-900">{fmt(r.hra)}</td></tr>
            <tr className="border-b border-gray-100"><td className="px-3 py-2 text-gray-500">TA</td><td className="px-3 py-2 text-right font-medium text-gray-900">{fmt(r.ta)}</td></tr>
            <tr className="border-b border-gray-100"><td className="px-3 py-2 text-gray-500">DA</td><td className="px-3 py-2 text-right font-medium text-gray-900">{fmt(r.da)}</td></tr>
            <tr className="border-b border-gray-200 bg-gray-50"><td className="px-3 py-2 font-semibold text-gray-700">Gross / Actual Salary</td><td className="px-3 py-2 text-right font-bold text-gray-900">{fmt(r.actual_salary)}</td></tr>
            <tr className="border-b border-gray-100"><td className="px-3 py-2 text-gray-500">PF</td><td className="px-3 py-2 text-right text-red-600">-{fmt(r.pf)}</td></tr>
            <tr className="border-b border-gray-100"><td className="px-3 py-2 text-gray-500">ESI</td><td className="px-3 py-2 text-right text-red-600">-{fmt(r.esi)}</td></tr>
            <tr className="border-b border-gray-100"><td className="px-3 py-2 text-gray-500">TDS</td><td className="px-3 py-2 text-right text-red-600">-{fmt(r.tds)}</td></tr>
            <tr className="border-b border-gray-200"><td className="px-3 py-2 text-gray-500">Other Deduction</td><td className="px-3 py-2 text-right text-red-600">-{fmt(r.other_deduction)}</td></tr>
            <tr className="bg-green-50"><td className="px-3 py-2 font-bold text-green-800">Net Salary (Payable)</td><td className="px-3 py-2 text-right font-bold text-green-700 text-base">{fmt(r.net_salary)}</td></tr>
          </tbody>
        </table>
        <p className="text-xs text-gray-400 mt-2">Total Deductions: {fmt(deductions)}</p>
      </div>

      <div className="grid grid-cols-2 gap-x-8 gap-y-10 mt-12 text-xs text-gray-500">
        <div className="border-t border-gray-300 pt-1 text-center">Accounts Signature</div>
        <div className="border-t border-gray-300 pt-1 text-center">Principal / Authorized Signatory</div>
      </div>
    </div>
  )
}

export default function BankLetterPrint() {
  const navigate = useNavigate()
  const { data: school } = useQuery({
    queryKey: ['school-info-bank-letter'],
    queryFn: () => masterApi.getSchoolInfo().then(r => r.data),
  })

  const cached = JSON.parse(sessionStorage.getItem('bankletter-data') || '{}')
  const rows = cached.rows || []

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between print:hidden">
        <button onClick={() => navigate('/administration/bank-letter')} className="btn-secondary"><ArrowLeft size={16} /> Back</button>
        <button onClick={() => window.print()} className="btn-primary"><Printer size={16} /> Print</button>
      </div>

      {rows.length === 0 ? (
        <div className="card empty-state print:hidden">No staff selected — go back and pick staff to generate letters for.</div>
      ) : (
        rows.map(r => (
          <BankLetterPage key={r.id} r={r} school={school} month={cached.month} session={cached.session} />
        ))
      )}

      <style>{`
        .letter-page { max-width: 720px; margin: 0 auto; padding: 32px; border: 1px solid #e5e7eb; border-radius: 12px; }
        @media print {
          .letter-page { border: none; border-radius: 0; page-break-after: always; }
          @page { size: A4; margin: 14mm; }
        }
      `}</style>
    </div>
  )
}
