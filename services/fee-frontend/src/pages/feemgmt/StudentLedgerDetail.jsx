import { useQuery } from '@tanstack/react-query'
import { useParams, useNavigate } from 'react-router-dom'
import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'
import {
  ArrowLeft, BookOpenCheck, Printer, FileDown, User, GraduationCap,
} from 'lucide-react'
import { feeApi } from '../../services/api'

const fmt = (n) => `₹${Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const fmtDate = (d) => d ? new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'

function downloadLedgerPDF(data) {
  const doc = new jsPDF()
  doc.setFontSize(16)
  doc.text('Student Fee Ledger', 14, 15)
  doc.setFontSize(10)
  doc.text(`${data.student.student_name}  (${data.student.admission_no})  ·  Class ${data.student.class_name}-${data.student.section}  ·  ${data.student.session}`, 14, 22)
  doc.text(`Total Fee: ${fmt(data.total_fee)}   Total Paid: ${fmt(data.total_paid)}   Balance: ${fmt(data.balance)}`, 14, 28)

  autoTable(doc, {
    head: [['Date', 'Voucher No.', 'Particular', 'Debit (Fee)', 'Credit (Payment)', 'Running Balance', 'Mode', 'Remarks']],
    body: data.transactions.map(t => [
      t.date ? fmtDate(t.date) : '—',
      t.voucher_no || '—',
      t.particular,
      t.debit > 0 ? fmt(t.debit) : '—',
      t.credit > 0 ? fmt(t.credit) : '—',
      fmt(t.running_balance),
      t.mode || '—',
      t.remarks || '',
    ]),
    startY: 34,
    styles: { fontSize: 7.5 },
    headStyles: { fillColor: [79, 70, 229] },
  })
  doc.save(`ledger-${data.student.admission_no}.pdf`)
}

export default function StudentLedgerDetail() {
  const { studentId } = useParams()
  const navigate = useNavigate()

  const { data, isLoading, error } = useQuery({
    queryKey: ['student-ledger-detail', studentId],
    queryFn: () => feeApi.studentLedgerDetail(studentId).then(r => r.data),
  })

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-24">
        <div className="w-8 h-8 border-3 border-indigo-600 border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  if (error || !data) {
    return (
      <div className="space-y-4 max-w-xl mx-auto">
        <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg p-4 text-sm">
          {error?.response?.data?.detail || 'Failed to load ledger'}
        </div>
        <button onClick={() => navigate('/feemgmt/student-ledger')} className="btn-secondary"><ArrowLeft size={16} /> Back to Student Ledger</button>
      </div>
    )
  }

  const { student, transactions } = data

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div className="flex items-center justify-between print:hidden">
        <button onClick={() => navigate('/feemgmt/student-ledger')} className="btn-secondary"><ArrowLeft size={16} /> Back to Student Ledger</button>
        <div className="flex items-center gap-2">
          <button onClick={() => window.print()} className="btn-secondary"><Printer size={16} /> Print Ledger</button>
          <button onClick={() => downloadLedgerPDF(data)} className="btn-primary"><FileDown size={16} /> Download PDF</button>
        </div>
      </div>

      <div className="card p-6 print:shadow-none print:border-2 print:border-gray-900">
        {/* Ledger header */}
        <div className="flex items-start justify-between border-b-2 border-gray-900 dark:border-white pb-4 mb-5">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-indigo-600 flex items-center justify-center text-white shrink-0 print:hidden">
              <BookOpenCheck size={22} />
            </div>
            <div>
              <h1 className="text-xl font-bold text-gray-900 dark:text-white">Student Fee Ledger</h1>
              <p className="text-xs text-gray-400">Session {student.session}</p>
            </div>
          </div>
          <div className="text-right text-xs text-gray-400">
            <p>Generated on</p>
            <p className="font-semibold text-gray-700 dark:text-slate-300">{fmtDate(new Date())}</p>
          </div>
        </div>

        {/* Student info */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
          <div className="flex items-start gap-3">
            <User size={16} className="text-gray-400 mt-0.5" />
            <div>
              <p className="font-bold text-gray-900 dark:text-white">{student.student_name}</p>
              <p className="text-xs text-gray-500 dark:text-slate-400">Admission No: {student.admission_no} · Father: {student.father_name}</p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <GraduationCap size={16} className="text-gray-400 mt-0.5" />
            <div>
              <p className="font-bold text-gray-900 dark:text-white">Class {student.class_name}-{student.section}</p>
              <p className="text-xs text-gray-500 dark:text-slate-400">Student ID: #{student.student_id}</p>
            </div>
          </div>
        </div>

        {/* Totals */}
        <div className="grid grid-cols-3 gap-4 mb-6">
          <div className="rounded-xl border border-gray-200 dark:border-slate-700 p-4 text-center">
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Total Fee</p>
            <p className="text-lg font-bold text-gray-900 dark:text-white mt-1">{fmt(data.total_fee)}</p>
          </div>
          <div className="rounded-xl border border-gray-200 dark:border-slate-700 p-4 text-center">
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Total Paid</p>
            <p className="text-lg font-bold text-green-600 mt-1">{fmt(data.total_paid)}</p>
          </div>
          <div className="rounded-xl border border-gray-200 dark:border-slate-700 p-4 text-center">
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Outstanding Balance</p>
            <p className="text-lg font-bold text-red-600 mt-1">{fmt(data.balance)}</p>
          </div>
        </div>

        {/* Running ledger table */}
        <div className="rounded-xl border border-gray-300 dark:border-slate-700 overflow-hidden overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-900 dark:bg-slate-800 text-white">
                <th className="text-left px-3 py-2.5 text-xs font-semibold uppercase tracking-wide whitespace-nowrap">Date</th>
                <th className="text-left px-3 py-2.5 text-xs font-semibold uppercase tracking-wide whitespace-nowrap">Voucher No.</th>
                <th className="text-left px-3 py-2.5 text-xs font-semibold uppercase tracking-wide">Particular</th>
                <th className="text-right px-3 py-2.5 text-xs font-semibold uppercase tracking-wide whitespace-nowrap">Debit (Fee)</th>
                <th className="text-right px-3 py-2.5 text-xs font-semibold uppercase tracking-wide whitespace-nowrap">Credit (Payment)</th>
                <th className="text-right px-3 py-2.5 text-xs font-semibold uppercase tracking-wide whitespace-nowrap">Running Balance</th>
                <th className="text-left px-3 py-2.5 text-xs font-semibold uppercase tracking-wide whitespace-nowrap">Mode</th>
                <th className="text-left px-3 py-2.5 text-xs font-semibold uppercase tracking-wide">Remarks</th>
              </tr>
            </thead>
            <tbody>
              {transactions.map((t, i) => (
                <tr key={i} className={`border-t border-gray-200 dark:border-slate-800 ${i === 0 ? 'bg-gray-50 dark:bg-slate-800/50 font-semibold' : ''}`}>
                  <td className="px-3 py-2 text-gray-600 dark:text-slate-300 whitespace-nowrap">{fmtDate(t.date)}</td>
                  <td className="px-3 py-2 text-gray-500 dark:text-slate-400 whitespace-nowrap">{t.voucher_no || '—'}</td>
                  <td className="px-3 py-2 text-gray-800 dark:text-slate-200">{t.particular}</td>
                  <td className="px-3 py-2 text-right text-red-600">{t.debit > 0 ? fmt(t.debit) : '—'}</td>
                  <td className="px-3 py-2 text-right text-green-600">{t.credit > 0 ? fmt(t.credit) : '—'}</td>
                  <td className="px-3 py-2 text-right font-semibold text-gray-900 dark:text-white whitespace-nowrap">{fmt(t.running_balance)}</td>
                  <td className="px-3 py-2 text-gray-500 dark:text-slate-400 whitespace-nowrap">{t.mode || '—'}</td>
                  <td className="px-3 py-2 text-gray-500 dark:text-slate-400">{t.remarks || ''}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-gray-900 dark:border-white bg-gray-50 dark:bg-slate-800/50">
                <td colSpan={5} className="px-3 py-3 text-right font-bold text-gray-900 dark:text-white">Closing Balance</td>
                <td className="px-3 py-3 text-right font-bold text-red-600 whitespace-nowrap">{fmt(data.balance)}</td>
                <td colSpan={2} />
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  )
}
