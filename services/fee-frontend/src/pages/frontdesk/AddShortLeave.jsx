import { useState, useEffect, useRef } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate, useParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import {
  Search, Clock, CalendarDays, FileText, Save, User,
  ArrowLeft, CheckCircle, UserCheck, ChevronRight,
} from 'lucide-react'
import { feeApi, frontdeskApi } from '../../services/api'

const today = () => new Date().toISOString().split('T')[0]
const nowTime = () => new Date().toTimeString().slice(0, 5)

export default function AddShortLeave() {
  const navigate = useNavigate()
  const { id } = useParams()
  const isEdit = !!id
  const qc = useQueryClient()
  const boxRef = useRef(null)

  const [query, setQuery] = useState('')
  const [debQ, setDebQ] = useState('')
  const [showDrop, setShowDrop] = useState(false)
  const [student, setStudent] = useState(null)

  const [leaveDate, setLeaveDate]     = useState(today())
  const [fromTime, setFromTime]       = useState(nowTime())
  const [toTime, setToTime]           = useState('')
  const [reason, setReason]           = useState('')
  const [authorizedBy, setAuthorizedBy] = useState('')
  const [status, setStatus]           = useState('pending')

  /* ── load existing record for edit ── */
  const { data: existing } = useQuery({
    queryKey: ['short-leave', id],
    queryFn: () => frontdeskApi.updateShortLeave(id, {}).then(r => r.data).catch(() =>
      frontdeskApi.shortLeaves({ student_id: undefined }).then(r =>
        (r.data?.results || r.data || []).find(x => x.id === Number(id))
      )
    ),
    enabled: isEdit,
  })

  useEffect(() => {
    if (!existing) return
    setStudent({
      id: existing.student_id,
      student_name: existing.student_name,
      class_name: existing.class_name,
      section: existing.section_name,
    })
    setQuery(existing.student_name)
    setLeaveDate(existing.leave_date)
    setFromTime(existing.from_time?.slice(0, 5) || '')
    setToTime(existing.to_time?.slice(0, 5) || '')
    setReason(existing.reason || '')
    setAuthorizedBy(existing.authorized_by || '')
    setStatus(existing.status || 'pending')
  }, [existing])

  /* ── debounce search ── */
  useEffect(() => {
    const t = setTimeout(() => setDebQ(query.trim()), 300)
    return () => clearTimeout(t)
  }, [query])

  useEffect(() => {
    const h = e => { if (boxRef.current && !boxRef.current.contains(e.target)) setShowDrop(false) }
    document.addEventListener('mousedown', h)
    return () => document.removeEventListener('mousedown', h)
  }, [])

  const { data: results = [], isFetching } = useQuery({
    queryKey: ['student-search-sl', debQ],
    queryFn: () => feeApi.searchStudentsByName({ q: debQ }).then(r => Array.isArray(r.data) ? r.data : r.data?.results || []),
    enabled: debQ.length >= 2,
  })

  const selectStudent = s => {
    setStudent(s)
    setQuery(`${s.student_name} (${s.admission_no})`)
    setShowDrop(false)
  }

  /* ── save ── */
  const saveMutation = useMutation({
    mutationFn: payload => isEdit
      ? frontdeskApi.updateShortLeave(id, payload)
      : frontdeskApi.addShortLeave(payload),
    onSuccess: () => {
      toast.success(isEdit ? 'Short leave updated!' : 'Short leave recorded!')
      qc.invalidateQueries(['short-leaves'])
      navigate('/frontdesk/short-leaves/list')
    },
    onError: e => toast.error(e.response?.data?.detail || 'Failed to save'),
  })

  const handleSubmit = e => {
    e.preventDefault()
    if (!student)    { toast.error('Please select a student'); return }
    if (!fromTime)   { toast.error('From time is required'); return }
    if (!reason.trim()) { toast.error('Reason is required'); return }
    saveMutation.mutate({
      student_id:   student.id,
      student_name: student.student_name,
      class_name:   student.class_name,
      section_name: student.section,
      leave_date:   leaveDate,
      from_time:    fromTime,
      to_time:      toTime || null,
      reason,
      authorized_by: authorizedBy,
      status,
    })
  }

  return (
    <div className="max-w-2xl space-y-5">

      {/* Header */}
      <div className="page-header">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-orange-50 flex items-center justify-center text-orange-500 shrink-0">
            <Clock size={20} />
          </div>
          <div>
            <h1 className="page-title">{isEdit ? 'Edit Short Leave' : 'Add Short Leave'}</h1>
            <p className="page-sub">Record a student's temporary short leave from school</p>
          </div>
        </div>
        <button type="button" onClick={() => navigate('/frontdesk/short-leaves/list')} className="btn-secondary btn-sm">
          <ArrowLeft size={14} /> Back to List
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">

        {/* Student */}
        <div className="card p-5 space-y-3">
          <p className="text-xs font-bold text-gray-500 uppercase tracking-widest flex items-center gap-2">
            <User size={13} /> Student
          </p>

          {isEdit ? (
            <div className="flex items-center gap-3 p-3 bg-orange-50 rounded-xl border border-orange-100">
              <div className="w-9 h-9 rounded-full bg-orange-100 flex items-center justify-center text-orange-600 font-bold text-sm shrink-0">
                {(student?.student_name || 'S')[0]}
              </div>
              <div>
                <p className="text-sm font-semibold text-gray-900">{student?.student_name}</p>
                <p className="text-xs text-gray-400">Class {student?.class_name}-{student?.section}</p>
              </div>
            </div>
          ) : (
            <div className="relative" ref={boxRef}>
              <label className="form-label">Student Name *</label>
              <div className="relative">
                <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                <input
                  className="form-input pl-9"
                  value={query}
                  onChange={e => { setQuery(e.target.value); setStudent(null); setShowDrop(true) }}
                  onFocus={() => setShowDrop(true)}
                  placeholder="Search by name or admission no..."
                  autoComplete="off"
                />
              </div>

              {student && (
                <div className="mt-2 flex items-center gap-3 p-3 bg-orange-50 rounded-xl border border-orange-100">
                  <CheckCircle size={16} className="text-orange-500 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-gray-900 truncate">{student.student_name}</p>
                    <p className="text-xs text-gray-400">{student.admission_no} · Class {student.class_name}-{student.section}</p>
                  </div>
                </div>
              )}

              {showDrop && debQ.length >= 2 && (
                <div className="absolute z-30 mt-1 w-full bg-white rounded-xl shadow-xl border border-gray-100 max-h-64 overflow-y-auto">
                  {isFetching && <p className="px-4 py-3 text-sm text-gray-400">Searching...</p>}
                  {!isFetching && results.length === 0 && <p className="px-4 py-3 text-sm text-gray-400">No students found</p>}
                  {results.map(s => (
                    <button key={s.id} type="button" onClick={() => selectStudent(s)}
                      className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-orange-50 text-left transition-colors">
                      <div className="w-8 h-8 rounded-full bg-orange-100 flex items-center justify-center text-orange-600 font-bold text-xs shrink-0">
                        {s.student_name[0]}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-gray-900 truncate">{s.student_name}</p>
                        <p className="text-xs text-gray-400">{s.admission_no} · {s.class_name}-{s.section}</p>
                      </div>
                      <ChevronRight size={14} className="text-gray-300 ml-auto shrink-0" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Leave Details */}
        <div className="card p-5 space-y-4">
          <p className="text-xs font-bold text-gray-500 uppercase tracking-widest flex items-center gap-2">
            <Clock size={13} /> Leave Details
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="form-label flex items-center gap-1"><CalendarDays size={12} /> Date *</label>
              <input type="date" className="form-input" value={leaveDate} onChange={e => setLeaveDate(e.target.value)} required />
            </div>
            <div>
              <label className="form-label flex items-center gap-1"><Clock size={12} /> From Time *</label>
              <input type="time" className="form-input" value={fromTime} onChange={e => setFromTime(e.target.value)} required />
            </div>
            <div>
              <label className="form-label flex items-center gap-1"><Clock size={12} /> To Time</label>
              <input type="time" className="form-input" value={toTime} onChange={e => setToTime(e.target.value)} />
              <p className="text-xs text-gray-400 mt-1">Fill when student returns</p>
            </div>
          </div>

          <div>
            <label className="form-label flex items-center gap-1"><FileText size={12} /> Reason *</label>
            <textarea className="form-input resize-none" rows={3} placeholder="Reason for short leave..."
              value={reason} onChange={e => setReason(e.target.value)} required />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="form-label flex items-center gap-1"><UserCheck size={12} /> Authorized By</label>
              <input className="form-input" placeholder="Teacher / Principal name" value={authorizedBy}
                onChange={e => setAuthorizedBy(e.target.value)} />
            </div>
            <div>
              <label className="form-label">Status</label>
              <select className="form-select" value={status} onChange={e => setStatus(e.target.value)}>
                <option value="pending">Pending</option>
                <option value="approved">Approved</option>
                <option value="rejected">Rejected</option>
              </select>
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center justify-end gap-3">
          <button type="button" onClick={() => navigate('/frontdesk/short-leaves/list')} className="btn-secondary">
            Cancel
          </button>
          <button type="submit" className="btn-primary" disabled={saveMutation.isPending}>
            <Save size={15} />
            {saveMutation.isPending ? 'Saving...' : isEdit ? 'Update Record' : 'Save Short Leave'}
          </button>
        </div>
      </form>
    </div>
  )
}
