import { useEffect } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useParams, useNavigate, useSearchParams } from 'react-router-dom'
import { Printer, ArrowLeft, CheckCircle2, XCircle } from 'lucide-react'
import { frontdeskApi, masterApi } from '../../services/api'
import useAuthStore from '../../store/authStore'

const TAKEN_BY_LABEL = { father: 'Father', mother: 'Mother', guardian: 'Guardian', other: 'Other' }

export default function HalfDaySlip() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const user = useAuthStore(s => s.user)

  const { data: record, isLoading } = useQuery({
    queryKey: ['half-day-record', id],
    queryFn: () => frontdeskApi.getHalfDayRecord(id).then(r => r.data),
  })
  const { data: school } = useQuery({
    queryKey: ['school-info-half-day-slip'],
    queryFn: () => masterApi.getSchoolInfo().then(r => r.data),
  })

  useEffect(() => {
    if (searchParams.get('print') === '1' && record) {
      const t = setTimeout(() => window.print(), 400)
      return () => clearTimeout(t)
    }
  }, [searchParams, record])

  if (isLoading) {
    return <div className="flex items-center justify-center py-24"><div className="w-8 h-8 border-3 border-green-600 border-t-transparent rounded-full animate-spin" /></div>
  }
  if (!record) {
    return <div className="card p-8 text-center text-gray-400">Record not found</div>
  }

  const printedAt = new Date().toLocaleString('en-IN')

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <div className="flex items-center justify-between print:hidden">
        <button onClick={() => navigate('/frontdesk/half-day/list')} className="btn-secondary"><ArrowLeft size={16} /> Back to List</button>
        <button onClick={() => window.print()} className="btn-primary"><Printer size={16} /> Print Slip</button>
      </div>

      <div className="card p-8">
        {/* School header */}
        <div className="text-center border-b-2 border-gray-800 pb-4 mb-5">
          {school?.logo && <img src={school.logo} alt="" className="h-14 mx-auto mb-2 object-contain" />}
          <h2 className="text-2xl font-bold text-gray-900">{school?.school_name || 'School Name'}</h2>
          {school?.address && <p className="text-sm text-gray-500 mt-0.5">{school.address}{school.city ? `, ${school.city}` : ''}</p>}
          {school?.phone && <p className="text-xs text-gray-400 mt-0.5">Contact: {school.phone}</p>}
          <div className="inline-block mt-3 px-4 py-1 bg-gray-900 text-white text-xs font-bold uppercase tracking-widest rounded-full">
            Half Day Permission Slip
          </div>
        </div>

        {/* Student details */}
        <div className="grid grid-cols-2 gap-4 mb-5 text-sm">
          <div><span className="text-gray-400">Slip No:</span> <span className="font-semibold text-gray-900">HD-{String(record.id).padStart(5, '0')}</span></div>
          <div className="text-right"><span className="text-gray-400">Date:</span> <span className="font-semibold text-gray-900">{new Date(record.leave_date).toLocaleDateString('en-IN')}</span></div>
          <div><span className="text-gray-400">Admission No:</span> <span className="font-semibold text-gray-900">{record.admission_no}</span></div>
          <div className="text-right"><span className="text-gray-400">Class:</span> <span className="font-semibold text-gray-900">{record.class_name}{record.section_name ? `-${record.section_name}` : ''}</span></div>
          <div className="col-span-2"><span className="text-gray-400">Student Name:</span> <span className="font-semibold text-gray-900">{record.student_name}</span></div>
        </div>

        {/* Parent/Guardian details */}
        <div className="rounded-xl bg-gray-50 p-4 mb-5">
          <p className="text-xs font-bold uppercase tracking-wide text-gray-400 mb-2">Parent / Guardian Details</p>
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div><span className="text-gray-400">Taken By:</span> <span className="font-semibold text-gray-900">{TAKEN_BY_LABEL[record.taken_by]}</span></div>
            <div><span className="text-gray-400">Mobile:</span> <span className="font-semibold text-gray-900">{record.mobile}</span></div>
            <div><span className="text-gray-400">Person Name:</span> <span className="font-semibold text-gray-900">{record.person_name}</span></div>
            {record.taken_by === 'other' && <div><span className="text-gray-400">Relation:</span> <span className="font-semibold text-gray-900">{record.relation || '—'}</span></div>}
          </div>
        </div>

        {/* Half day details */}
        <div className="mb-5">
          <p className="text-xs font-bold uppercase tracking-wide text-gray-400 mb-2">Half Day Details</p>
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div><span className="text-gray-400">Leave Time:</span> <span className="font-semibold text-gray-900">{record.leave_time?.slice(0, 5)}</span></div>
            <div><span className="text-gray-400">Expected Return:</span> <span className="font-semibold text-gray-900">{record.expected_return_time?.slice(0, 5) || '—'}</span></div>
            <div className="flex items-center gap-1.5">
              <span className="text-gray-400">Return Status:</span>
              {record.return_status === 'returned' ? (
                <span className="inline-flex items-center gap-1 font-semibold text-green-700"><CheckCircle2 size={14} /> Returned</span>
              ) : (
                <span className="inline-flex items-center gap-1 font-semibold text-red-600"><XCircle size={14} /> Not Returned</span>
              )}
            </div>
            <div><span className="text-gray-400">Actual Return:</span> <span className="font-semibold text-gray-900">{record.actual_return_time?.slice(0, 5) || '—'}</span></div>
          </div>
          <div className="mt-3">
            <p className="text-gray-400 text-sm">Reason:</p>
            <p className="text-sm text-gray-800 mt-0.5">{record.reason}</p>
          </div>
          {record.remarks && (
            <div className="mt-3">
              <p className="text-gray-400 text-sm">Remarks:</p>
              <p className="text-sm text-gray-800 mt-0.5">{record.remarks}</p>
            </div>
          )}
        </div>

        {/* Signatures */}
        <div className="grid grid-cols-2 gap-x-8 gap-y-10 mt-12 text-xs text-gray-500">
          <div className="border-t border-gray-300 pt-1 text-center">Parent / Guardian Signature</div>
          <div className="border-t border-gray-300 pt-1 text-center">Class Teacher Signature</div>
          <div className="border-t border-gray-300 pt-1 text-center">Front Desk Signature</div>
          <div className="border-t border-gray-300 pt-1 text-center">Principal / Authorized Signatory</div>
        </div>

        {/* Footer */}
        <div className="flex justify-between items-end mt-10 pt-4 border-t border-gray-200 text-[11px] text-gray-400">
          <span>Printed: {printedAt}</span>
          <span>Printed By: {user?.full_name || '—'}</span>
          <span>System Generated Slip</span>
        </div>
      </div>
    </div>
  )
}
