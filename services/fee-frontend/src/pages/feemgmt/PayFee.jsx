import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  Search, Hash, Users, ChevronRight, Phone, User,
  IndianRupee, BookOpen, GraduationCap, AlertCircle,
} from 'lucide-react'
import useAuthStore from '../../store/authStore'
import { masterApi } from '../../services/api'
import api from '../../services/api'

const listOf = r => r.data.results || r.data

export default function PayFee() {
  const navigate      = useNavigate()
  const activeSession = useAuthStore(s => s.currentSession?.session_year) || ''

  const [tab, setTab]             = useState('admission') // 'admission' | 'class'
  const [admissionNo, setAdmission] = useState('')
  const [classId, setClassId]     = useState('')
  const [students, setStudents]   = useState([])
  const [loading, setLoading]     = useState(false)
  const [error, setError]         = useState('')
  const [searched, setSearched]   = useState(false)

  const { data: classes = [] } = useQuery({
    queryKey: ['classes-payfee'],
    queryFn:  () => masterApi.classes().then(listOf),
  })

  /* search by admission no → go straight to profile */
  const searchByAdmission = async e => {
    e.preventDefault()
    if (!admissionNo.trim()) { setError('Enter admission number'); return }
    setLoading(true); setError('')
    try {
      const res = await api.get('/fees/students/search/', { params: { admission_no: admissionNo.trim().toUpperCase() } })
      navigate(`/feemgmt/student-profile/${res.data.id}`)
    } catch (err) {
      setError(err.response?.data?.detail || 'Student not found')
    } finally {
      setLoading(false)
    }
  }

  /* browse by class → show student cards */
  const searchByClass = async () => {
    if (!classId) { setError('Please select a class'); return }
    setLoading(true); setError(''); setSearched(false)
    try {
      const res = await api.get('/fees/students/by-class/', { params: { class_name: classId, session: activeSession } })
      setStudents(res.data)
      setSearched(true)
    } catch {
      setError('Failed to load students')
    } finally {
      setLoading(false)
    }
  }

  const selectedClass = classes.find(c => String(c.id) === String(classId))

  return (
    <div className="space-y-6 max-w-5xl">

      {/* Page header */}
      <div className="page-header">
        <div className="flex items-center gap-3">
          <div className="page-icon"><IndianRupee size={20} /></div>
          <div>
            <h1 className="page-title">Collect Fee</h1>
            <p className="page-sub">Search a student by admission number, or browse all students by class</p>
          </div>
        </div>
      </div>

      {/* Search card */}
      <div className="card p-6">
        {/* Tabs */}
        <div className="flex gap-2 mb-6">
          {[
            { key: 'admission', label: 'By Admission No.', icon: Hash },
            { key: 'class',     label: 'Browse by Class',  icon: GraduationCap },
          ].map(t => (
            <button
              key={t.key}
              onClick={() => { setTab(t.key); setError(''); setStudents([]); setSearched(false) }}
              className={[
                'flex items-center gap-2 px-4 py-2.5 rounded-2xl text-sm font-semibold transition-all duration-150',
                tab === t.key
                  ? 'bg-blue-600 text-white shadow-btn'
                  : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700'
              ].join(' ')}
            >
              <t.icon size={15} /> {t.label}
            </button>
          ))}
        </div>

        {/* Admission search */}
        {tab === 'admission' && (
          <form onSubmit={searchByAdmission} className="max-w-md space-y-4">
            <div>
              <label className="form-label">Admission Number</label>
              <div className="relative">
                <Hash size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  value={admissionNo}
                  onChange={e => setAdmission(e.target.value.toUpperCase())}
                  className="form-input pl-9 uppercase tracking-wider font-medium"
                  placeholder="e.g. STU20260001"
                  autoFocus
                />
              </div>
            </div>
            {error && (
              <div className="flex items-center gap-2 text-sm text-red-600 bg-red-50 dark:bg-red-900/20 rounded-2xl px-4 py-3">
                <AlertCircle size={15} className="shrink-0" /> {error}
              </div>
            )}
            <button type="submit" disabled={loading} className="btn-primary btn-lg w-full">
              <Search size={16} /> {loading ? 'Searching…' : 'Search Student'}
            </button>
          </form>
        )}

        {/* Class browse */}
        {tab === 'class' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="flex-1 max-w-xs">
                <label className="form-label">Select Class</label>
                <select
                  className="form-select"
                  value={classId}
                  onChange={e => { setClassId(e.target.value); setStudents([]); setSearched(false); setError('') }}
                >
                  <option value="">Choose a class…</option>
                  {classes.map(c => <option key={c.id} value={c.id}>{c.class_name}</option>)}
                </select>
              </div>
              <div className="flex items-end">
                <button onClick={searchByClass} disabled={loading || !classId} className="btn-primary">
                  <Users size={15} /> {loading ? 'Loading…' : 'Load Students'}
                </button>
              </div>
            </div>
            {error && (
              <div className="flex items-center gap-2 text-sm text-red-600 bg-red-50 dark:bg-red-900/20 rounded-2xl px-4 py-3">
                <AlertCircle size={15} className="shrink-0" /> {error}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Student results */}
      {tab === 'class' && searched && (
        <>
          {/* Result header */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <BookOpen size={16} className="text-gray-400" />
              <h2 className="section-title mb-0">
                {selectedClass?.class_name || 'Class'} — {students.length} Student{students.length !== 1 ? 's' : ''}
              </h2>
            </div>
          </div>

          {students.length === 0 ? (
            <div className="card empty-state">
              <Users size={32} className="opacity-20 mb-2" />
              <p>No students found in this class</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {students.map(s => (
                <div
                  key={s.id}
                  onClick={() => navigate(`/feemgmt/student-profile/${s.id}`)}
                  className="card-hover p-5 cursor-pointer group"
                >
                  <div className="flex items-start gap-3.5">
                    {/* Avatar */}
                    {s.photo ? (
                      <img src={s.photo} alt="" className="w-12 h-12 rounded-2xl object-cover shrink-0 ring-2 ring-border" />
                    ) : (
                      <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-blue-100 to-blue-200 dark:from-blue-900/40 dark:to-blue-800/40 flex items-center justify-center shrink-0">
                        <span className="text-lg font-bold text-blue-600 dark:text-blue-400">
                          {s.student_name?.charAt(0)?.toUpperCase()}
                        </span>
                      </div>
                    )}

                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-gray-900 dark:text-white text-sm truncate group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors flex items-center gap-1.5">
                        <span className="truncate">{s.student_name}</span>
                        {s.tc_issue === 'yes' && (
                          <span className="shrink-0 text-[9px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded bg-red-100 text-red-600 dark:bg-red-500/15 dark:text-red-400">
                            TC Issued
                          </span>
                        )}
                      </p>
                      <p className="text-[11px] text-gray-400 font-mono mt-0.5">{s.admission_no}</p>

                      <div className="mt-2.5 space-y-1">
                        <div className="flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400">
                          <User size={11} className="shrink-0" />
                          <span className="truncate">{s.father_name}</span>
                        </div>
                        {s.father_mobile && (
                          <div className="flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400">
                            <Phone size={11} className="shrink-0" />
                            <span>{s.father_mobile}</span>
                          </div>
                        )}
                      </div>
                    </div>

                    <ChevronRight size={16} className="text-gray-300 group-hover:text-blue-500 transition-colors shrink-0 mt-1" />
                  </div>

                  <div className="mt-4 pt-3 border-t border-border dark:border-gray-800 flex items-center justify-between">
                    <span className="text-xs font-medium text-gray-400">{s.class_name}{s.section ? `-${s.section}` : ''}</span>
                    <span className="text-xs font-semibold text-blue-600 dark:text-blue-400 group-hover:underline">
                      Collect Fee →
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  )
}
