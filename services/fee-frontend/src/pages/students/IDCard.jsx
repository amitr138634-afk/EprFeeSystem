import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { Contact, CheckSquare, Square, Printer, User } from 'lucide-react'
import { feeApi, masterApi } from '../../services/api'
import useAuthStore from '../../store/authStore'

const listOf = (r) => r.data.results || r.data

export default function IDCard() {
  const navigate = useNavigate()
  const activeSession = useAuthStore(s => s.currentSession?.session_year) || ''
  const [className, setClassName] = useState('')
  const [section, setSection] = useState('')
  const [selected, setSelected] = useState(new Set())
  const [generating, setGenerating] = useState(false)

  const { data: classes = [] } = useQuery({
    queryKey: ['classes-id-card'],
    queryFn: () => masterApi.classes().then(listOf),
  })
  const { data: sections = [] } = useQuery({
    queryKey: ['sections-id-card'],
    queryFn: () => masterApi.getSectionMaster().then(listOf),
  })

  const params = { session: activeSession, ...(className && { class_id: className }), ...(section && { section_id: section }) }
  const { data: students = [], isLoading } = useQuery({
    queryKey: ['id-card-students', params],
    queryFn: () => feeApi.studentIdCardList(params).then(r => r.data),
    enabled: !!className,
  })

  const toggleOne = (id) => setSelected(prev => {
    const next = new Set(prev)
    next.has(id) ? next.delete(id) : next.add(id)
    return next
  })
  const allSelected = students.length > 0 && students.every(s => selected.has(s.id))
  const toggleAll = () => setSelected(allSelected ? new Set() : new Set(students.map(s => s.id)))

  const handlePrint = async () => {
    const selectedStudents = students.filter(s => selected.has(s.id))
    setGenerating(true)
    try {
      await feeApi.idCardGenerate({ student_ids: selectedStudents.map(s => s.id) })
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed to save ID card record — printing anyway')
    } finally {
      setGenerating(false)
    }

    sessionStorage.setItem('idcard-students', JSON.stringify(students))
    navigate(`/students/id-card/print?ids=${[...selected].join(',')}`)
  }

  return (
    <div className="space-y-6">
      <div className="page-header">
        <div className="flex items-center gap-3">
          <div className="page-icon"><Contact size={20} /></div>
          <div>
            <h1 className="page-title">ID Card</h1>
            <p className="page-sub">Select a class &amp; section, choose students, and print ID cards</p>
          </div>
        </div>
      </div>

      <div className="card p-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="form-label">Class *</label>
            <select className="form-select" value={className} onChange={e => { setClassName(e.target.value); setSelected(new Set()) }}>
              <option value="">Select Class</option>
              {classes.map(c => <option key={c.id} value={c.id}>{c.class_name}</option>)}
            </select>
          </div>
          <div>
            <label className="form-label">Section</label>
            <select className="form-select" value={section} onChange={e => { setSection(e.target.value); setSelected(new Set()) }}>
              <option value="">All Sections</option>
              {sections.map(s => <option key={s.id} value={s.id}>{s.section}</option>)}
            </select>
          </div>
        </div>
      </div>

      {!className ? (
        <div className="card empty-state">Select a class to see its students.</div>
      ) : (
        <>
          <div className="table-container">
            <table className="data-table">
              <thead>
                <tr>
                  <th className="w-10">
                    <button onClick={toggleAll} className="btn-icon">
                      {allSelected ? <CheckSquare size={16} className="text-green-600" /> : <Square size={16} />}
                    </button>
                  </th>
                  <th>Photo</th><th>Admission No</th><th>Roll No</th><th>Student Name</th><th>Class</th><th>Section</th>
                </tr>
              </thead>
              <tbody>
                {isLoading && <tr><td colSpan={7} className="text-center py-8 text-gray-400">Loading...</td></tr>}
                {!isLoading && students.length === 0 && <tr><td colSpan={7} className="text-center py-8 text-gray-400">No students found</td></tr>}
                {students.map(s => (
                  <tr key={s.id} className="cursor-pointer" onClick={() => toggleOne(s.id)}>
                    <td onClick={e => e.stopPropagation()}>
                      <button onClick={() => toggleOne(s.id)} className="btn-icon">
                        {selected.has(s.id) ? <CheckSquare size={16} className="text-green-600" /> : <Square size={16} />}
                      </button>
                    </td>
                    <td>
                      {s.photo ? (
                        <img src={s.photo} alt="" className="w-8 h-8 rounded-full object-cover" />
                      ) : (
                        <div className="w-8 h-8 rounded-full bg-gray-200 flex items-center justify-center text-gray-500"><User size={14} /></div>
                      )}
                    </td>
                    <td className="font-medium text-gray-900">{s.admission_no}</td>
                    <td>{s.roll_no || '—'}</td>
                    <td>{s.student_name}</td>
                    <td>{s.class_name}</td>
                    <td>{s.section}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {students.length > 0 && (
            <div className="flex justify-end">
              <button onClick={handlePrint} disabled={selected.size === 0 || generating} className="btn-primary btn-lg">
                <Printer size={18} /> {generating ? 'Saving...' : `Print ID Card${selected.size > 1 ? 's' : ''} (${selected.size})`}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  )
}
