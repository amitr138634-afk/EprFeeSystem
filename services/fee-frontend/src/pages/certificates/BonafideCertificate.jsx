import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { Search, GraduationCap, ExternalLink } from 'lucide-react'
import { feeApi } from '../../services/api'

const fmtDate = (d) => d ? new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'

export default function BonafideCertificate() {
  const [q, setQ] = useState('')
  const [listSearch, setListSearch] = useState('')

  const { data: suggestions = [], isFetching } = useQuery({
    queryKey: ['cert-bonafide-search', q],
    queryFn: () => feeApi.searchStudentsByName({ q }).then(r => r.data),
    enabled: q.length > 1,
  })

  const { data: generated = [], isLoading: listLoading, error: listError } = useQuery({
    queryKey: ['bonafide-certificates-list', listSearch],
    queryFn: () => feeApi.listBonafideCertificates(listSearch ? { search: listSearch } : {}).then(r => r.data),
  })

  const openForm = (studentId) => window.open(`/certificates/bonafide/${studentId}`, '_blank', 'width=1000,height=900')

  const handleSelect = (s) => {
    setQ('')
    const already = generated.some(g => g.stu_id === s.id)
    if (already) {
      toast.error(`Bonafide Certificate already generated for ${s.student_name}. Use "View / Edit" from the list below.`)
      return
    }
    openForm(s.id)
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="w-11 h-11 rounded-xl bg-emerald-100 dark:bg-emerald-500/15 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
          <GraduationCap size={22} />
        </div>
        <div>
          <h1 className="text-xl font-bold text-gray-900 dark:text-white">Bonafide Certificate</h1>
          <p className="text-xs text-gray-500 dark:text-slate-400">Search a student to open their Bonafide Certificate form in a new window</p>
        </div>
      </div>

      <div className="card p-6">
        <label className="form-label">Search Student</label>
        <div className="relative max-w-lg">
          <Search size={15} className="absolute left-3 top-3.5 text-gray-400" />
          <input
            className="form-input pl-9"
            placeholder="Type student name or admission no…"
            value={q}
            onChange={e => setQ(e.target.value)}
            autoComplete="off"
          />
          {isFetching && <div className="absolute right-3 top-3.5 w-4 h-4 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" />}
          {suggestions.length > 0 && q && (
            <div className="absolute z-50 top-full left-0 right-0 mt-1 bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-700 rounded-xl shadow-xl overflow-hidden">
              {suggestions.slice(0, 8).map(s => (
                <button
                  key={s.id}
                  onMouseDown={() => handleSelect(s)}
                  className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-emerald-50 dark:hover:bg-slate-800 text-left transition-colors"
                >
                  <div className="w-8 h-8 rounded-full bg-emerald-100 dark:bg-emerald-500/15 flex items-center justify-center text-xs font-bold text-emerald-600 dark:text-emerald-400 shrink-0">
                    {s.student_name?.[0]?.toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-gray-900 dark:text-white truncate">{s.student_name}</p>
                    <p className="text-xs text-gray-400">{s.admission_no} · Class {s.class_name}-{s.section}</p>
                  </div>
                  <ExternalLink size={14} className="text-gray-300 shrink-0" />
                </button>
              ))}
            </div>
          )}
        </div>
        <p className="text-xs text-gray-400 mt-2">Selecting a student opens the Bonafide Certificate form in a new window — fill in the details and click Generate.</p>
      </div>

      <div className="card p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <p className="text-sm font-semibold text-gray-700 dark:text-slate-300">Generated Bonafide Certificates</p>
          <div className="relative w-full sm:w-64">
            <Search size={14} className="absolute left-2.5 top-2.5 text-gray-400" />
            <input
              className="form-input pl-8 py-1.5 text-sm"
              placeholder="Search generated certificates..."
              value={listSearch}
              onChange={e => setListSearch(e.target.value)}
            />
          </div>
        </div>

        <div className="table-container">
          <table className="data-table">
            <thead>
              <tr>
                <th>Admission No</th><th>Name</th><th>Class</th><th>Section</th>
                <th>Issue Date</th><th>Generated On</th><th></th>
              </tr>
            </thead>
            <tbody>
              {listLoading && <tr><td colSpan={7} className="text-center py-8 text-gray-400">Loading...</td></tr>}
              {listError && <tr><td colSpan={7} className="text-center py-8 text-red-500">{listError.response?.data?.detail || 'Failed to load generated certificates'}</td></tr>}
              {!listLoading && !listError && generated.length === 0 && (
                <tr><td colSpan={7} className="text-center py-8 text-gray-400">No Bonafide Certificates generated yet</td></tr>
              )}
              {generated.map(b => (
                <tr key={b.stu_id} className="hover:bg-gray-50 dark:hover:bg-slate-800/50">
                  <td className="font-medium text-gray-900 dark:text-white">{b.admission_no}</td>
                  <td>{b.name}</td>
                  <td>{b.class_name}</td>
                  <td>{b.section}</td>
                  <td className="whitespace-nowrap">{fmtDate(b.issue_date)}</td>
                  <td className="whitespace-nowrap text-gray-400 text-xs">{fmtDate(b.generated_at)}</td>
                  <td>
                    <button onClick={() => openForm(b.stu_id)} className="text-xs font-semibold text-emerald-600 hover:text-emerald-700 flex items-center gap-1">
                      View / Edit <ExternalLink size={12} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
