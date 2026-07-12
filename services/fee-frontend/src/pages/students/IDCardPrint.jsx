import { useQuery } from '@tanstack/react-query'
import { useSearchParams, useNavigate } from 'react-router-dom'
import { QRCodeSVG } from 'qrcode.react'
import { ArrowLeft, Printer, User, Phone, Droplet, Home, Bus } from 'lucide-react'
import { masterApi } from '../../services/api'

function IDCardFront({ s, school }) {
  return (
    <div className="id-card bg-white rounded-xl overflow-hidden border border-gray-300 shadow-sm flex flex-col">
      <div className="bg-gradient-to-r from-green-700 to-emerald-600 text-white px-3 py-2 text-center">
        {school?.logo && <img src={school.logo} alt="" className="h-7 mx-auto mb-1 object-contain bg-white rounded-full p-0.5" />}
        <p className="text-[11px] font-bold leading-tight truncate">{school?.school_name || 'School Name'}</p>
        <p className="text-[8px] opacity-90 truncate">{school?.address || ''}</p>
      </div>
      <div className="flex-1 p-2.5 flex gap-2.5">
        <div className="shrink-0">
          {s.photo ? (
            <img src={s.photo} alt="" className="w-16 h-20 object-cover rounded-md border border-gray-200" />
          ) : (
            <div className="w-16 h-20 rounded-md border border-gray-200 bg-gray-100 flex items-center justify-center text-gray-400"><User size={24} /></div>
          )}
        </div>
        <div className="min-w-0 flex-1 space-y-0.5">
          <p className="text-[11px] font-bold text-gray-900 truncate">{s.student_name}</p>
          <p className="text-[8px] text-gray-500">Adm No: <span className="font-semibold text-gray-700">{s.admission_no}</span></p>
          <p className="text-[8px] text-gray-500">Roll No: <span className="font-semibold text-gray-700">{s.roll_no || '—'}</span></p>
          <p className="text-[8px] text-gray-500">Class: <span className="font-semibold text-gray-700">{s.class_name}-{s.section}</span></p>
          <p className="text-[8px] text-gray-500">DOB: <span className="font-semibold text-gray-700">{s.date_of_birth ? new Date(s.date_of_birth).toLocaleDateString('en-IN') : '—'}</span></p>
          <p className="text-[8px] text-gray-500 flex items-center gap-0.5"><Droplet size={8} /> {s.blood_group || '—'} &nbsp; <Home size={8} /> {s.house || '—'}</p>
        </div>
      </div>
      <div className="px-2.5 pb-2 flex items-center justify-between text-[8px] text-gray-500">
        <div>
          <p>Father: <span className="font-medium text-gray-700">{s.father_name}</span></p>
          <p className="flex items-center gap-0.5"><Phone size={8} /> {s.father_mobile}</p>
        </div>
        <QRCodeSVG value={s.admission_no} size={34} level="M" />
      </div>
    </div>
  )
}

function IDCardBack({ s, school }) {
  return (
    <div className="id-card bg-white rounded-xl overflow-hidden border border-gray-300 shadow-sm flex flex-col p-3 text-[8px] text-gray-600">
      <p className="text-[9px] font-bold text-gray-900 mb-1">Emergency Contact</p>
      <p>{school?.phone || '—'}</p>
      <p className="truncate">{school?.address || ''}</p>

      <p className="text-[9px] font-bold text-gray-900 mt-2 mb-1">Student Address</p>
      <p className="truncate">{s.mother_name ? `Mother: ${s.mother_name}` : ''}</p>

      {s.route_name && (
        <>
          <p className="text-[9px] font-bold text-gray-900 mt-2 mb-1 flex items-center gap-1"><Bus size={9} /> Transport</p>
          <p>Route: {s.route_name} {s.vehicle_no ? `(${s.vehicle_no})` : ''}</p>
          <p>Pickup Point: {s.stop_name}</p>
        </>
      )}

      <p className="text-[9px] font-bold text-gray-900 mt-2 mb-1">School Instructions</p>
      <p>This card is the property of the school. If found, please return to the school office. Must be carried daily.</p>

      <div className="mt-auto pt-2 flex items-center justify-between">
        <p>Valid Till: <span className="font-semibold">{s.session}</span></p>
        <QRCodeSVG value={s.admission_no} size={28} level="M" />
      </div>
    </div>
  )
}

export default function IDCardPrint() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const ids = (searchParams.get('ids') || '').split(',').filter(Boolean).map(Number)

  const { data: school } = useQuery({
    queryKey: ['school-info-id-card'],
    queryFn: () => masterApi.getSchoolInfo().then(r => r.data),
  })

  // No by-ids endpoint exists — the selection page (IDCard.jsx) already has
  // the full records, so it hands them off via sessionStorage on navigate.
  const cached = JSON.parse(sessionStorage.getItem('idcard-students') || '[]')
  const students = cached.filter(s => ids.includes(s.id))

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between print:hidden">
        <button onClick={() => navigate('/students/id-card')} className="btn-secondary"><ArrowLeft size={16} /> Back</button>
        <button onClick={() => window.print()} className="btn-primary"><Printer size={16} /> Print</button>
      </div>

      {students.length === 0 ? (
        <div className="card empty-state print:hidden">No students selected — go back and pick students to print.</div>
      ) : (
        <div className="id-card-sheet grid grid-cols-2 gap-4">
          {students.map(s => (
            <div key={s.id} className="contents">
              <IDCardFront s={s} school={school} />
              <IDCardBack s={s} school={school} />
            </div>
          ))}
        </div>
      )}

      <style>{`
        .id-card { width: 320px; height: 200px; }
        @media print {
          .id-card-sheet { grid-template-columns: repeat(2, 1fr); }
          @page { size: A4; margin: 10mm; }
        }
      `}</style>
    </div>
  )
}
