import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { Search, User, Users2 } from 'lucide-react'
import { feeApi, masterApi } from '../../services/api'
import Dropdown from '../../components/common/Dropdown'

const listOf = (r) => r.data.results || r.data

export default function StudentListReport() {
  const navigate = useNavigate()
  const [className, setClassName] = useState('')
  const [section, setSection] = useState('')
  const [search, setSearch] = useState('')

  const { data: classes = [] } = useQuery({
    queryKey: ['classes-student-list'],
    queryFn: () => masterApi.classes().then(listOf),
  })
  const { data: sections = [] } = useQuery({
    queryKey: ['sections-student-list'],
    queryFn: () => masterApi.getSectionMaster().then(listOf),
  })

  // No session param — the backend defaults to the active session on its own
  // (StudentListReportView falls back to current_session_year()).
  const params = {
    ...(className && { class_id: className }),
    ...(section && { section_id: section }),
    ...(search && { search }),
  }

  const { data: rows = [], isLoading } = useQuery({
    queryKey: ['student-list-report', params],
    queryFn: () => feeApi.studentListReport(params).then(r => r.data),
  })

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="page-icon"><Users2 size={20} /></div>
        <div>
          <h1 className="page-title">Student List</h1>
          <p className="page-sub">Active students — filter by class and section</p>
        </div>
      </div>

      <div className="card p-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label className="form-label">Class</label>
            <Dropdown
              value={className}
              onChange={setClassName}
              options={[{ value: '', label: 'All Classes' }, ...classes.map(c => ({ value: c.id, label: c.class_name }))]}
            />
          </div>
          <div>
            <label className="form-label">Section</label>
            <Dropdown
              value={section}
              onChange={setSection}
              options={[{ value: '', label: 'All Sections' }, ...sections.map(s => ({ value: s.id, label: s.section }))]}
            />
          </div>
          <div>
            <label className="form-label">Search</label>
            <div className="relative">
              <Search size={15} className="absolute left-2.5 top-2.5 text-gray-400" />
              <input className="form-input pl-8" value={search} onChange={e => setSearch(e.target.value)} placeholder="Name or admission no." />
            </div>
          </div>
        </div>
      </div>

      <div className="table-container">
        <table className="data-table">
          <thead>
            <tr>
              <th></th><th>Admission No</th><th>Roll No</th><th>Student Name</th>
              <th>Class</th><th>Section</th><th>Session</th><th>Type</th>
              <th>Father Name</th><th>Father Mobile</th><th></th>
            </tr>
          </thead>
          <tbody>
            {isLoading && <tr><td colSpan={11} className="text-center py-8 text-gray-400">Loading...</td></tr>}
            {!isLoading && rows.length === 0 && <tr><td colSpan={11} className="text-center py-8 text-gray-400">No students found</td></tr>}
            {rows.map(r => (
              <tr key={r.id} className="hover:bg-gray-50 cursor-pointer" onClick={() => navigate(`/feemgmt/student-profile/${r.id}`)}>
                <td>
                  {r.photo ? (
                    <img src={r.photo} alt={r.student_name} className="w-8 h-8 rounded-full object-cover" />
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-gray-200 flex items-center justify-center text-gray-500"><User size={14} /></div>
                  )}
                </td>
                <td className="font-medium text-gray-900">{r.admission_no}</td>
                <td>{r.roll_no || '—'}</td>
                <td>{r.student_name}</td>
                <td>{r.class_name}</td>
                <td>{r.section}</td>
                <td>{r.session}</td>
                <td><span className={r.type === 'old' ? 'badge-gray' : 'badge-blue'}>{r.type === 'old' ? 'Old' : 'New'}</span></td>
                <td>{r.father_name}</td>
                <td>{r.father_mobile}</td>
                <td className="text-blue-600 text-xs">View →</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
