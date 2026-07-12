import { useState, useEffect, useRef } from 'react'
import { useQuery, useMutation } from '@tanstack/react-query'
import { useNavigate, useParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import { Search, UserCheck, CalendarDays, Clock, FileText, Save, User, ArrowLeft, Camera } from 'lucide-react'
import { feeApi, frontdeskApi } from '../../services/api'
import WebcamCapture from '../../components/WebcamCapture'

const TAKEN_BY = [
  { v: 'father', l: 'Father' }, { v: 'mother', l: 'Mother' },
  { v: 'guardian', l: 'Guardian' }, { v: 'other', l: 'Other' },
]
const today = () => new Date().toISOString().split('T')[0]
const nowTime = () => new Date().toTimeString().slice(0, 5)

export default function AddHalfDay() {
  const navigate = useNavigate()
  const { id } = useParams()
  const isEdit = !!id
  const boxRef = useRef(null)

  const [query, setQuery] = useState('')
  const [debouncedQuery, setDebouncedQuery] = useState('')
  const [showDropdown, setShowDropdown] = useState(false)
  const [student, setStudent] = useState(null)

  const [takenBy, setTakenBy] = useState('father')
  const [personName, setPersonName] = useState('')
  const [mobile, setMobile] = useState('')
  const [relation, setRelation] = useState('')

  const [leaveDate, setLeaveDate] = useState(today())
  const [leaveTime, setLeaveTime] = useState(nowTime())
  const [expectedReturnTime, setExpectedReturnTime] = useState('')
  const [returnStatus, setReturnStatus] = useState('not_returned')
  const [actualReturnTime, setActualReturnTime] = useState('')
  const [reason, setReason] = useState('')
  const [remarks, setRemarks] = useState('')
  const [photo, setPhoto] = useState('')   // base64 data URL (new) or existing image URL (edit)

  const { data: existing } = useQuery({
    queryKey: ['half-day-record', id],
    queryFn: () => frontdeskApi.getHalfDayRecord(id).then(r => r.data),
    enabled: isEdit,
  })

  useEffect(() => {
    if (!existing) return
    setStudent({
      id: existing.student_id, admission_no: existing.admission_no, student_name: existing.student_name,
      class_name: existing.class_name, section: existing.section_name,
    })
    setQuery(`${existing.student_name} (${existing.admission_no})`)
    setTakenBy(existing.taken_by)
    setPersonName(existing.person_name)
    setMobile(existing.mobile)
    setRelation(existing.relation || '')
    setLeaveDate(existing.leave_date)
    setLeaveTime(existing.leave_time?.slice(0, 5) || '')
    setExpectedReturnTime(existing.expected_return_time?.slice(0, 5) || '')
    setReturnStatus(existing.return_status)
    setActualReturnTime(existing.actual_return_time?.slice(0, 5) || '')
    setReason(existing.reason || '')
    setRemarks(existing.remarks || '')
    setPhoto(existing.photo || '')
  }, [existing])

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQuery(query.trim()), 300)
    return () => clearTimeout(t)
  }, [query])

  useEffect(() => {
    const handler = e => { if (boxRef.current && !boxRef.current.contains(e.target)) setShowDropdown(false) }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  const { data: results = [], isFetching } = useQuery({
    queryKey: ['half-day-student-search', debouncedQuery],
    queryFn: () => feeApi.searchStudentsByName({ q: debouncedQuery }).then(r => r.data),
    enabled: debouncedQuery.length > 0,
  })

  const selectStudent = (s) => {
    setStudent(s)
    setQuery(`${s.student_name} (${s.admission_no})`)
    setShowDropdown(false)
    applyTakenBy(takenBy, s)
  }

  const applyTakenBy = (value, s = student) => {
    setTakenBy(value)
    if (value === 'father') { setPersonName(s?.father_name || ''); setMobile(s?.father_mobile || ''); setRelation('') }
    else if (value === 'mother') { setPersonName(s?.mother_name || ''); setMobile(s?.mother_mobile || ''); setRelation('') }
    else { setPersonName(''); setMobile(''); setRelation('') }
  }

  const resetForm = () => {
    setStudent(null); setQuery(''); setTakenBy('father'); setPersonName(''); setMobile(''); setRelation('')
    setLeaveDate(today()); setLeaveTime(nowTime()); setExpectedReturnTime('')
    setReturnStatus('not_returned'); setActualReturnTime(''); setReason(''); setRemarks(''); setPhoto('')
  }

  const saveMutation = useMutation({
    mutationFn: (payload) => isEdit ? frontdeskApi.updateHalfDayRecord(id, payload) : frontdeskApi.addHalfDayRecord(payload),
    onSuccess: () => {
      toast.success(isEdit ? 'Half Day record updated!' : 'Half Day record saved!')
      navigate('/frontdesk/half-day/list')
    },
    onError: (e) => toast.error(e.response?.data?.detail || 'Failed to save Half Day record'),
  })

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!student) { toast.error('Select a student first'); return }
    if (!personName || !mobile) { toast.error('Person name and mobile are required'); return }
    if (!leaveTime) { toast.error('Leave time is required'); return }
    if (!reason.trim()) { toast.error('Reason is required'); return }

    saveMutation.mutate({
      student_id: student.id, admission_no: student.admission_no, student_name: student.student_name,
      class_name: student.class_name, section_name: student.section,
      taken_by: takenBy, person_name: personName, mobile, relation,
      leave_date: leaveDate, leave_time: leaveTime,
      expected_return_time: expectedReturnTime || null,
      return_status: returnStatus,
      actual_return_time: returnStatus === 'returned' ? (actualReturnTime || null) : null,
      reason, remarks,
      // Only a freshly captured webcam image (base64) is uploaded; an unchanged
      // existing photo URL is left as-is on the server.
      ...(photo.startsWith('data:') ? { photo_data: photo } : {}),
    })
  }

  const personFieldsLocked = takenBy === 'father' || takenBy === 'mother'

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="page-header">
        <div className="flex items-center gap-3">
          <div className="page-icon"><UserCheck size={20} /></div>
          <div>
            <h1 className="page-title">{isEdit ? 'Edit Half Day' : 'Half Day'}</h1>
            <p className="page-sub">{isEdit ? 'Update this half-day record' : "Record a student leaving early — who's taking them, when, and why"}</p>
          </div>
        </div>
        <button type="button" onClick={() => navigate('/frontdesk/half-day/list')} className="btn-secondary"><ArrowLeft size={16} /> Back to List</button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Student selection */}
        <div className="card p-5">
          <h3 className="section-title">Student</h3>
          {isEdit ? (
            <p className="text-sm text-gray-700">
              <span className="font-semibold">{student?.student_name}</span> ({student?.admission_no}) — Class {student?.class_name}-{student?.section}
            </p>
          ) : (
          <div className="relative max-w-lg" ref={boxRef}>
            <label className="form-label">Student Name *</label>
            <div className="relative">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                className="form-input pl-9"
                value={query}
                onChange={e => { setQuery(e.target.value); setStudent(null); setShowDropdown(true) }}
                onFocus={() => setShowDropdown(true)}
                placeholder="Type student name or admission no..."
                autoComplete="off"
              />
            </div>
            {showDropdown && debouncedQuery && (
              <div className="absolute z-20 mt-1 w-full bg-white rounded-xl shadow-xl ring-1 ring-black/5 border border-gray-100 max-h-72 overflow-y-auto">
                {isFetching && <p className="px-4 py-3 text-sm text-gray-400">Searching...</p>}
                {!isFetching && results.length === 0 && <p className="px-4 py-3 text-sm text-gray-400">No students found</p>}
                {results.map(s => (
                  <button
                    type="button"
                    key={s.id}
                    onClick={() => selectStudent(s)}
                    className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-green-50 text-left transition-colors"
                  >
                    {s.photo ? (
                      <img src={s.photo} alt="" className="w-8 h-8 rounded-full object-cover shrink-0" />
                    ) : (
                      <div className="w-8 h-8 rounded-full bg-gray-200 flex items-center justify-center text-gray-500 shrink-0"><User size={14} /></div>
                    )}
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-gray-900 truncate">{s.student_name}</p>
                      <p className="text-xs text-gray-400">{s.admission_no} · {s.class_name}-{s.section}</p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
          )}

          {!isEdit && student && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-5 pt-5 border-t border-gray-100">
              <div><p className="text-[10px] uppercase tracking-wide text-gray-400">Admission No</p><p className="text-sm font-semibold text-gray-800">{student.admission_no}</p></div>
              <div><p className="text-[10px] uppercase tracking-wide text-gray-400">Class</p><p className="text-sm font-semibold text-gray-800">{student.class_name}-{student.section}</p></div>
              <div><p className="text-[10px] uppercase tracking-wide text-gray-400">Father Name</p><p className="text-sm text-gray-700">{student.father_name || '—'}</p></div>
              <div><p className="text-[10px] uppercase tracking-wide text-gray-400">Mother Name</p><p className="text-sm text-gray-700">{student.mother_name || '—'}</p></div>
              <div><p className="text-[10px] uppercase tracking-wide text-gray-400">Father Mobile</p><p className="text-sm text-gray-700">{student.father_mobile || '—'}</p></div>
              <div><p className="text-[10px] uppercase tracking-wide text-gray-400">Mother Mobile</p><p className="text-sm text-gray-700">{student.mother_mobile || '—'}</p></div>
            </div>
          )}
        </div>

        {/* Taken by */}
        <div className="card p-5">
          <h3 className="section-title">Taken By</h3>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div>
              <label className="form-label">Taken By *</label>
              <select className="form-select" value={takenBy} onChange={e => applyTakenBy(e.target.value)}>
                {TAKEN_BY.map(t => <option key={t.v} value={t.v}>{t.l}</option>)}
              </select>
            </div>
            <div>
              <label className="form-label">{takenBy === 'other' ? 'Name' : `${TAKEN_BY.find(t => t.v === takenBy)?.l} Name`} *</label>
              <input className="form-input" value={personName} onChange={e => setPersonName(e.target.value)} disabled={personFieldsLocked} placeholder="Name" required />
            </div>
            <div>
              <label className="form-label">Mobile Number *</label>
              <input className="form-input" value={mobile} onChange={e => setMobile(e.target.value)} disabled={personFieldsLocked} placeholder="10-digit mobile" required />
            </div>
            {takenBy === 'other' && (
              <div>
                <label className="form-label">Relation</label>
                <input className="form-input" value={relation} onChange={e => setRelation(e.target.value)} placeholder="e.g., Uncle, Neighbour" />
              </div>
            )}
          </div>
        </div>

        {/* Half day details */}
        <div className="card p-5">
          <h3 className="section-title flex items-center gap-2"><Clock size={14} className="text-gray-400" /> Half Day Details</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="form-label flex items-center gap-1"><CalendarDays size={11} /> Date</label>
              <input type="date" className="form-input" value={leaveDate} onChange={e => setLeaveDate(e.target.value)} required />
            </div>
            <div>
              <label className="form-label">Leave Time *</label>
              <input type="time" className="form-input" value={leaveTime} onChange={e => setLeaveTime(e.target.value)} required />
            </div>
            <div>
              <label className="form-label">Expected Return Time</label>
              <input type="time" className="form-input" value={expectedReturnTime} onChange={e => setExpectedReturnTime(e.target.value)} />
            </div>
            <div>
              <label className="form-label">Return Status</label>
              <select className="form-select" value={returnStatus} onChange={e => setReturnStatus(e.target.value)}>
                <option value="not_returned">Not Returned</option>
                <option value="returned">Returned</option>
              </select>
            </div>
            {returnStatus === 'returned' && (
              <div>
                <label className="form-label">Actual Return Time</label>
                <input type="time" className="form-input" value={actualReturnTime} onChange={e => setActualReturnTime(e.target.value)} />
              </div>
            )}
          </div>
          <div className="grid grid-cols-1 gap-4 mt-4">
            <div>
              <label className="form-label flex items-center gap-1"><FileText size={11} /> Reason *</label>
              <textarea className="form-input" rows={3} value={reason} onChange={e => setReason(e.target.value)} placeholder="Reason for half day..." required />
            </div>
            <div>
              <label className="form-label">Remarks</label>
              <textarea className="form-input" rows={2} value={remarks} onChange={e => setRemarks(e.target.value)} placeholder="Any additional notes..." />
            </div>
          </div>
        </div>

        {/* Webcam photo */}
        <div className="card p-5">
          <h3 className="section-title flex items-center gap-2"><Camera size={14} className="text-gray-400" /> Gate Photo</h3>
          <p className="text-xs text-gray-400 mb-3">Capture a webcam photo at the gate when the student is handed over.</p>
          <WebcamCapture value={photo} onChange={setPhoto} label="Gate Photo" />
        </div>

        <div className="flex justify-end gap-3">
          {!isEdit && <button type="button" onClick={resetForm} className="btn-secondary">Reset</button>}
          <button type="submit" disabled={saveMutation.isPending} className="btn-primary">
            <Save size={16} /> {saveMutation.isPending ? 'Saving...' : isEdit ? 'Update Half Day' : 'Submit Half Day'}
          </button>
        </div>
      </form>
    </div>
  )
}
