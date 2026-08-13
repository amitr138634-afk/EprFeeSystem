import { useState, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  Search, Hash, Users,
  IndianRupee, GraduationCap, AlertCircle, ArrowRight,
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
  const [filter, setFilter]       = useState('')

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

  /* browse by class → show students in a table */
  const searchByClass = async () => {
    if (!classId) { setError('Please select a class'); return }
    setLoading(true); setError(''); setSearched(false); setFilter('')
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

  const visibleStudents = useMemo(() => {
    const q = filter.trim().toLowerCase()
    if (!q) return students
    return students.filter(s =>
      s.student_name?.toLowerCase().includes(q) ||
      s.admission_no?.toLowerCase().includes(q) ||
      s.father_name?.toLowerCase().includes(q)
    )
  }, [students, filter])

  return (
    <div className="space-y-6">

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
              onClick={() => { setTab(t.key); setError(''); setStudents([]); setSearched(false); setFilter('') }}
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
                  onChange={e => { setClassId(e.target.value); setStudents([]); setSearched(false); setError(''); setFilter('') }}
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
          <div className="flex flex-col sm:flex-row sm:items-center justify-end gap-3">
            {students.length > 0 && (
              <div className="relative w-full sm:w-72">
                <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  value={filter}
                  onChange={e => setFilter(e.target.value)}
                  className="form-input pl-9"
                  placeholder="Filter by name, admission no, father name…"
                />
              </div>
            )}
          </div>

          {students.length === 0 ? (
            <div className="card empty-state">
              <Users size={32} className="opacity-20 mb-2" />
              <p>No students found in this class</p>
            </div>
          ) : (
            <div className="table-container">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>S.No</th><th>Admission No</th><th>Student Name</th>
                    <th>Class</th><th>Section</th>
                    <th>Father Name</th><th>Father Mobile</th><th></th>
                  </tr>
                </thead>
                <tbody>
                  {visibleStudents.length === 0 && (
                    <tr><td colSpan={8} className="text-center py-8 text-gray-400">No students match "{filter}"</td></tr>
                  )}
                  {visibleStudents.map((s, i) => (
                    <tr key={s.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/60 cursor-pointer" onClick={() => navigate(`/feemgmt/student-profile/${s.id}`)}>
                      <td className="text-gray-400 font-medium">{i + 1}</td>
                      <td className="font-medium text-gray-900 dark:text-white font-mono">{s.admission_no}</td>
                      <td>
                        <span className="inline-flex items-center gap-1.5">
                          {s.student_name}
                          {s.tc_issue === 'yes' && (
                            <span className="shrink-0 text-[9px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded bg-red-100 text-red-600 dark:bg-red-500/15 dark:text-red-400">
                              TC Issued
                            </span>
                          )}
                        </span>
                      </td>
                      <td>{s.class_name}</td>
                      <td>{s.section || '—'}</td>
                      <td>{s.father_name}</td>
                      <td>{s.father_mobile || '—'}</td>
                      <td className="text-blue-600 dark:text-blue-400 text-xs font-semibold whitespace-nowrap">
                        <span className="inline-flex items-center gap-1">Collect Fee <ArrowRight size={12} /></span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  )
}
