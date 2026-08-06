import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { CreditCard, CheckSquare, Square, Printer, User } from 'lucide-react'
import { feeApi, masterApi } from '../../services/api'

const listOf = (r) => r.data.results || r.data

const DEFAULTER_OPTIONS = [
  { value: 'all', label: 'All Students' },
  { value: 'without', label: 'Without Defaulter (fees fully paid)' },
  { value: 'with', label: 'Defaulter (fees pending)' },
]

export default function AdmitCard() {
  const navigate = useNavigate()
  const [classId, setClassId] = useState('')
  const [sectionId, setSectionId] = useState('')
  const [testId, setTestId] = useState('')
  const [defaulterFilter, setDefaulterFilter] = useState('all')
  const [selected, setSelected] = useState(new Set())
  const [generating, setGenerating] = useState(false)

  const { data: classes = [] } = useQuery({
    queryKey: ['classes-admit-card'],
    queryFn: () => masterApi.classes().then(listOf),
  })

  const { data: sections = [] } = useQuery({
    queryKey: ['sections-admit-card', classId],
    queryFn: () => masterApi.sections({ class_id: classId }).then(listOf),
    enabled: !!classId,
  })

  const { data: tests = [], isLoading: testsLoading } = useQuery({
    queryKey: ['tests-admit-card', classId, sectionId],
    queryFn: () => feeApi.admitCardTests({ class_id: classId, section_id: sectionId }).then(r => r.data),
    enabled: !!(classId && sectionId),
  })
  const selectedTest = tests.find(t => String(t.id) === String(testId))

  const { data: students = [], isLoading: studentsLoading } = useQuery({
    queryKey: ['admit-card-students', classId, sectionId, defaulterFilter],
    queryFn: () => feeApi.admitCardStudents({ class_id: classId, section_id: sectionId, defaulter_filter: defaulterFilter }).then(r => r.data),
    enabled: !!(classId && sectionId && testId),
  })

  const { data: datesheet = [] } = useQuery({
    queryKey: ['admit-card-datesheet', classId, sectionId, testId],
    queryFn: () => feeApi.admitCardDateSheet({ class_id: classId, section_id: sectionId, test_name: selectedTest?.name }).then(r => r.data),
    enabled: !!(classId && sectionId && testId && selectedTest),
  })

  const onClassChange = (v) => { setClassId(v); setSectionId(''); setTestId(''); setSelected(new Set()) }
  const onSectionChange = (v) => { setSectionId(v); setTestId(''); setSelected(new Set()) }
  const onTestChange = (v) => { setTestId(v); setSelected(new Set()) }
  const onDefaulterChange = (v) => { setDefaulterFilter(v); setSelected(new Set()) }

  const toggleOne = (id) => setSelected(prev => {
    const next = new Set(prev)
    next.has(id) ? next.delete(id) : next.add(id)
    return next
  })
  const allSelected = students.length > 0 && students.every(s => selected.has(s.id))
  const toggleAll = () => setSelected(allSelected ? new Set() : new Set(students.map(s => s.id)))

  const handleGenerate = async () => {
    const selectedStudents = students.filter(s => selected.has(s.id))
    setGenerating(true)
    try {
      await feeApi.admitCardGenerate({
        student_ids: selectedStudents.map(s => s.id),
        test_name: selectedTest?.name || '',
        datesheet,
      })
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed to save admit card record — printing anyway')
    } finally {
      setGenerating(false)
    }

    const payload = {
      students: selectedStudents,
      datesheet,
      testName: selectedTest?.name || '',
      className: students[0]?.class_name || '',
      sectionName: students[0]?.section || '',
    }
    sessionStorage.setItem('admitcard-data', JSON.stringify(payload))
    navigate('/students/admit-card/print')
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-500/15 flex items-center justify-center text-indigo-600 dark:text-indigo-400 shrink-0"><CreditCard size={20} /></div>
        <div>
          <h1 className="page-title">Admit Card</h1>
          <p className="page-sub">Select a class, section, test and defaulter status to generate admit cards</p>
        </div>
      </div>

      <div className="card p-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="form-label">Class</label>
            <select className="form-select" value={classId} onChange={e => onClassChange(e.target.value)}>
              <option value="">Select Class</option>
              {classes.map(c => <option key={c.id} value={c.id}>{c.class_name}</option>)}
            </select>
          </div>
          <div>
            <label className="form-label">Section</label>
            <select className="form-select" value={sectionId} onChange={e => onSectionChange(e.target.value)} disabled={!classId}>
              <option value="">{classId ? 'Select Section' : 'Select a class first'}</option>
              {sections.map(s => <option key={s.id} value={s.id}>{s.section_name}</option>)}
            </select>
          </div>
          <div>
            <label className="form-label">Test</label>
            <select className="form-select" value={testId} onChange={e => onTestChange(e.target.value)} disabled={!(classId && sectionId)}>
              <option value="">{!classId || !sectionId ? 'Select class & section first' : (testsLoading ? 'Loading...' : 'Select Test')}</option>
              {tests.map(t => <option key={t.id} value={t.id}>{t.name}{t.code ? ` (${t.code})` : ''}</option>)}
            </select>
            {classId && sectionId && !testsLoading && tests.length === 0 && (
              <p className="text-xs text-amber-600 mt-1.5">No test has been scheduled for this class-section yet — assign one in the admin panel's Test Schedule master.</p>
            )}
          </div>
          <div>
            <label className="form-label">Defaulter Status</label>
            <select className="form-select" value={defaulterFilter} onChange={e => onDefaulterChange(e.target.value)}>
              {DEFAULTER_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </div>
        </div>
      </div>

      {!(classId && sectionId && testId) ? (
        <div className="card empty-state">Select class, section and test to see eligible students.</div>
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
                {studentsLoading && <tr><td colSpan={7} className="text-center py-8 text-gray-400">Loading...</td></tr>}
                {!studentsLoading && students.length === 0 && <tr><td colSpan={7} className="text-center py-8 text-gray-400">No students found for this selection</td></tr>}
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
              <button onClick={handleGenerate} disabled={selected.size === 0 || generating} className="btn-primary btn-lg">
                <Printer size={18} /> {generating ? 'Saving...' : `Generate Admit Card${selected.size > 1 ? 's' : ''} (${selected.size})`}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  )
}
