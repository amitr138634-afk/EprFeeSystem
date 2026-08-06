import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft, Printer, User } from 'lucide-react'
import { masterApi } from '../../services/api'

const fmtDate = (d) => d ? new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'

function AdmitCardOne({ s, school, testName, datesheet }) {
  return (
    <div className="admit-card bg-white rounded-lg border border-gray-400 overflow-hidden break-inside-avoid">
      <div className="text-center border-b border-gray-400 px-3 py-2">
        {school?.logo && <img src={school.logo} alt="" className="h-10 mx-auto mb-1 object-contain" />}
        <p className="text-sm font-bold text-gray-900">{school?.school_name || 'School Name'}</p>
        <p className="text-[10px] text-gray-500">{school?.address || ''}</p>
        <p className="text-xs font-semibold underline mt-1">{testName || 'Examination'}</p>
        <p className="text-[10px] font-medium text-gray-600">Admit Card</p>
      </div>

      <div className="flex gap-3 px-3 py-2.5">
        <div className="flex-1 grid grid-cols-2 gap-x-2 gap-y-1 text-[11px]">
          <p className="col-span-2"><span className="text-gray-500">Name</span> : <span className="font-semibold text-gray-900">{s.student_name}</span></p>
          <p><span className="text-gray-500">Student ID</span> : <span className="font-semibold text-gray-900">{s.admission_no}</span></p>
          <p><span className="text-gray-500">Roll No</span> : <span className="font-semibold text-gray-900">{s.roll_no || '—'}</span></p>
          <p><span className="text-gray-500">Class</span> : <span className="font-semibold text-gray-900">{s.class_name}</span></p>
          <p><span className="text-gray-500">Group</span> : <span className="font-semibold text-gray-900">{s.group || 'None'}</span></p>
          <p><span className="text-gray-500">Section</span> : <span className="font-semibold text-gray-900">{s.section}</span></p>
          <p><span className="text-gray-500">Branch</span> : <span className="font-semibold text-gray-900">{s.branch || '—'}</span></p>
          <p><span className="text-gray-500">Shift</span> : <span className="font-semibold text-gray-900">{s.shift || '—'}</span></p>
          <p className="col-span-2"><span className="text-gray-500">Session</span> : <span className="font-semibold text-gray-900">{s.session}</span></p>
        </div>
        <div className="shrink-0">
          {s.photo ? (
            <img src={s.photo} alt="" className="w-16 h-20 object-cover rounded border border-gray-300" />
          ) : (
            <div className="w-16 h-20 rounded border border-gray-300 bg-gray-100 flex items-center justify-center text-gray-400"><User size={22} /></div>
          )}
        </div>
      </div>

      {datesheet.length > 0 && (
        <div className="px-3 pb-2">
          <p className="text-[10px] font-bold text-gray-700 mb-1">Date Sheet</p>
          <table className="w-full text-[10px] border border-gray-300">
            <thead>
              <tr className="bg-gray-50">
                <th className="border border-gray-300 px-1.5 py-0.5 text-left">Subject</th>
                <th className="border border-gray-300 px-1.5 py-0.5 text-left">Date</th>
              </tr>
            </thead>
            <tbody>
              {datesheet.map((d, i) => (
                <tr key={i}>
                  <td className="border border-gray-300 px-1.5 py-0.5">{d.subject}</td>
                  <td className="border border-gray-300 px-1.5 py-0.5">{fmtDate(d.exam_date)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="flex items-end justify-between px-3 pb-2.5 pt-3 text-[10px] text-gray-600">
        <div className="text-center">
          <div className="border-t border-gray-400 w-24 mx-auto pt-0.5">Class Teacher</div>
        </div>
        <div className="text-center">
          <div className="border-t border-gray-400 w-24 mx-auto pt-0.5">{school?.principal_name ? 'Principal' : 'Principal'}</div>
        </div>
      </div>
    </div>
  )
}

export default function AdmitCardPrint() {
  const navigate = useNavigate()

  const { data: school } = useQuery({
    queryKey: ['school-info-admit-card'],
    queryFn: () => masterApi.getSchoolInfo().then(r => r.data),
  })

  // No by-ids endpoint exists — the selection page (AdmitCard.jsx) already
  // has the full records + datesheet, so it hands them off via sessionStorage.
  const cached = JSON.parse(sessionStorage.getItem('admitcard-data') || 'null')
  const students = cached?.students || []
  const datesheet = cached?.datesheet || []
  const testName = cached?.testName || ''

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between print:hidden">
        <button onClick={() => navigate('/students/admit-card')} className="btn-secondary"><ArrowLeft size={16} /> Back</button>
        <button onClick={() => window.print()} className="btn-primary"><Printer size={16} /> Print</button>
      </div>

      {students.length === 0 ? (
        <div className="card empty-state print:hidden">No students selected — go back and generate admit cards first.</div>
      ) : (
        <div className="admit-card-sheet grid grid-cols-1 sm:grid-cols-2 gap-4">
          {students.map(s => (
            <AdmitCardOne key={s.id} s={s} school={school} testName={testName} datesheet={datesheet} />
          ))}
        </div>
      )}

      <style>{`
        .admit-card { width: 100%; }
        @media print {
          .admit-card-sheet { grid-template-columns: repeat(2, 1fr); }
          .break-inside-avoid { break-inside: avoid; }
          @page { size: A4; margin: 10mm; }
        }
      `}</style>
    </div>
  )
}
