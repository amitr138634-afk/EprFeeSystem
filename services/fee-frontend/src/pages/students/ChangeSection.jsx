import { useState, useMemo, useEffect } from 'react'
import { useQuery, useMutation } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import {
  ArrowRight, RefreshCw, Users, CheckSquare, Square,
  Layers, ChevronRight, Search,
} from 'lucide-react'
import { feeApi, masterApi } from '../../services/api'

export default function ChangeSection() {
  const [className, setClassName] = useState('')
  const [fromSection, setFromSection] = useState('')
  const [toSection, setToSection] = useState('')
  const [selected, setSelected] = useState([])
  const [search, setSearch] = useState('')

  /* ── masters ── */
  const { data: classesRaw = [] } = useQuery({
    queryKey: ['classes-master'],
    queryFn: () => masterApi.classes().then(r => Array.isArray(r.data) ? r.data : r.data?.results || []),
    staleTime: 60_000,
  })

  const { data: sectionsRaw = [] } = useQuery({
    queryKey: ['sections-master'],
    queryFn: () => masterApi.getSectionMaster().then(r => Array.isArray(r.data) ? r.data : r.data?.results || []),
    staleTime: 60_000,
  })

  const classes  = classesRaw.filter(c => c.status !== 'inactive')
  const sections = sectionsRaw.filter(s => s.status !== 'inactive')

  /* ── student list ── */
  const {
    data: students = [],
    isLoading: studLoading,
    refetch,
    isFetching,
  } = useQuery({
    queryKey: ['change-section-students', className, fromSection],
    queryFn: () =>
      feeApi.getSectionStudents({ class_id: className, section_id: fromSection })
        .then(r => Array.isArray(r.data) ? r.data : r.data?.results || []),
    enabled: !!(className && fromSection),
    staleTime: 0,
  })

  /* auto-select all when list loads or changes */
  useEffect(() => {
    if (students.length > 0) {
      setSelected(students.map(s => s.id))
    } else {
      setSelected([])
    }
  }, [students])

  /* ── filtered list ── */
  const filtered = useMemo(() => {
    const q = search.toLowerCase()
    return students.filter(s =>
      !q || s.student_name?.toLowerCase().includes(q) || s.admission_no?.includes(q)
    )
  }, [students, search])

  const allChecked = filtered.length > 0 && filtered.every(s => selected.includes(s.id))
  const someChecked = filtered.some(s => selected.includes(s.id))

  const toggleAll = () => {
    if (allChecked) {
      setSelected(prev => prev.filter(id => !filtered.map(s => s.id).includes(id)))
    } else {
      setSelected(prev => [...new Set([...prev, ...filtered.map(s => s.id)])])
    }
  }

  const toggleOne = id => {
    setSelected(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id])
  }

  /* ── convert ── */
  const convertMutation = useMutation({
    mutationFn: () =>
      feeApi.changeSection({ class_id: className, from_section_id: fromSection, to_section_id: toSection, student_ids: selected }),
    onSuccess: res => {
      const count = res.data?.count ?? selected.length
      toast.success(`${count} student${count !== 1 ? 's' : ''} moved to section ${toSection}!`)
      setFromSection('')
      setToSection('')
      setSearch('')
      setSelected([])
    },
    onError: e => toast.error(e.response?.data?.detail || 'Failed to change section'),
  })

  const canConvert =
    className && fromSection && toSection &&
    fromSection !== toSection &&
    selected.length > 0 &&
    !convertMutation.isPending

  /* ── helpers ── */
  const sectionLabel = s => s.section || s.name || s

  return (
    <div className="space-y-5 max-w-4xl">

      {/* Header */}
      <div className="page-header">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-50 flex items-center justify-center text-indigo-500 shrink-0">
            <Layers size={20} />
          </div>
          <div>
            <h1 className="page-title">Change Section</h1>
            <p className="page-sub">Move students from one section to another within the same class</p>
          </div>
        </div>
      </div>

      {/* Step 1 — Select Class + From Section + To Section */}
      <div className="card p-5">
        <p className="text-xs font-bold text-gray-500 uppercase tracking-widest mb-4 flex items-center gap-1.5">
          <ChevronRight size={13} /> Step 1 — Select Filters
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {/* Class */}
          <div>
            <label className="form-label">Class *</label>
            <select
              className="form-select"
              value={className}
              onChange={e => {
                setClassName(e.target.value)
                setFromSection('')
                setToSection('')
                setSearch('')
                setSelected([])
              }}
            >
              <option value="">— Select Class —</option>
              {classes.map(c => (
                <option key={c.id} value={c.class_name}>{c.class_name}</option>
              ))}
            </select>
          </div>

          {/* From Section */}
          <div>
            <label className="form-label">From Section *</label>
            <select
              className="form-select"
              value={fromSection}
              disabled={!className}
              onChange={e => {
                setFromSection(e.target.value)
                setToSection('')
                setSearch('')
                setSelected([])
              }}
            >
              <option value="">— Select Section —</option>
              {sections.map(s => (
                <option key={s.id} value={sectionLabel(s)}>{sectionLabel(s)}</option>
              ))}
            </select>
          </div>

          {/* To Section */}
          <div>
            <label className="form-label">To Section *</label>
            <select
              className="form-select"
              value={toSection}
              disabled={!fromSection}
              onChange={e => setToSection(e.target.value)}
            >
              <option value="">— Select Section —</option>
              {sections
                .filter(s => sectionLabel(s) !== fromSection)
                .map(s => (
                  <option key={s.id} value={sectionLabel(s)}>{sectionLabel(s)}</option>
                ))}
            </select>
          </div>
        </div>

        {/* Arrow indicator */}
        {fromSection && toSection && (
          <div className="mt-4 flex items-center gap-2 text-sm text-gray-600">
            <span className="px-3 py-1 rounded-full bg-indigo-100 text-indigo-700 font-semibold text-xs">
              Class {className} · Section {fromSection}
            </span>
            <ArrowRight size={16} className="text-indigo-400" />
            <span className="px-3 py-1 rounded-full bg-green-100 text-green-700 font-semibold text-xs">
              Section {toSection}
            </span>
          </div>
        )}
      </div>

      {/* Step 2 — Student List */}
      {className && fromSection && (
        <div className="card">
          <div className="flex items-center justify-between px-5 pt-4 pb-3 border-b border-gray-100">
            <div className="flex items-center gap-2">
              <Users size={16} className="text-indigo-500" />
              <p className="text-sm font-semibold text-gray-800">
                Students in Class {className} · Section {fromSection}
              </p>
              {students.length > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700 text-xs font-bold">
                  {students.length}
                </span>
              )}
            </div>
            <button
              onClick={() => refetch()}
              disabled={isFetching}
              className="btn-ghost btn-sm gap-1"
            >
              <RefreshCw size={13} className={isFetching ? 'animate-spin' : ''} />
              Refresh
            </button>
          </div>

          {/* Search + select all */}
          {students.length > 0 && (
            <div className="flex items-center gap-3 px-5 py-3 border-b border-gray-50">
              <div className="relative flex-1">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  className="form-input pl-8 py-1.5 text-sm"
                  placeholder="Search student name or admission no..."
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                />
              </div>
              <button
                type="button"
                onClick={toggleAll}
                className="btn-ghost btn-sm gap-1.5 shrink-0"
              >
                {allChecked ? <CheckSquare size={15} className="text-indigo-500" /> : <Square size={15} className="text-gray-400" />}
                {allChecked ? 'Deselect All' : 'Select All'}
              </button>
            </div>
          )}

          {/* List body */}
          {studLoading ? (
            <div className="flex items-center justify-center py-14">
              <RefreshCw size={20} className="animate-spin text-indigo-400" />
              <span className="ml-3 text-sm text-gray-400">Loading students...</span>
            </div>
          ) : students.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-14 text-gray-400">
              <Users size={36} className="mb-3 opacity-30" />
              <p className="font-medium">No students in this class / section</p>
              <p className="text-sm mt-1">Try a different class or section</p>
            </div>
          ) : (
            <div className="divide-y divide-gray-50">
              {filtered.map((s, i) => {
                const checked = selected.includes(s.id)
                return (
                  <label
                    key={s.id}
                    className={`flex items-center gap-3 px-5 py-3 cursor-pointer transition-colors ${
                      checked ? 'bg-indigo-50/60 hover:bg-indigo-50' : 'hover:bg-gray-50'
                    }`}
                  >
                    <input
                      type="checkbox"
                      className="accent-indigo-500 w-4 h-4 shrink-0"
                      checked={checked}
                      onChange={() => toggleOne(s.id)}
                    />
                    {/* Avatar */}
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                      checked ? 'bg-indigo-100 text-indigo-700' : 'bg-gray-100 text-gray-600'
                    }`}>
                      {s.student_name?.[0] || 'S'}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-gray-900 truncate">{s.student_name}</p>
                      <p className="text-xs text-gray-400">{s.admission_no}{s.father_name ? ` · ${s.father_name}` : ''}</p>
                    </div>
                    <span className={`text-xs px-2 py-0.5 rounded-full font-semibold shrink-0 ${
                      checked ? 'bg-indigo-100 text-indigo-600' : 'bg-gray-100 text-gray-500'
                    }`}>
                      Sec {s.section}
                    </span>
                  </label>
                )
              })}

              {filtered.length === 0 && (
                <div className="py-8 text-center text-sm text-gray-400">No students match your search</div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Step 3 — Convert Button */}
      {className && fromSection && students.length > 0 && (
        <div className="card p-4 flex items-center justify-between gap-4 flex-wrap">
          <div className="text-sm text-gray-600">
            <span className="font-semibold text-gray-900">{selected.length}</span> of{' '}
            <span className="font-semibold">{students.length}</span> student
            {students.length !== 1 ? 's' : ''} selected
            {toSection && fromSection && (
              <span className="ml-2 text-indigo-600 font-medium">
                → Section {toSection}
              </span>
            )}
          </div>
          <button
            className="btn-primary"
            disabled={!canConvert}
            onClick={() => convertMutation.mutate()}
          >
            {convertMutation.isPending ? (
              <>
                <RefreshCw size={14} className="animate-spin" />
                Converting...
              </>
            ) : (
              <>
                <ArrowRight size={14} />
                Convert Section
              </>
            )}
          </button>
        </div>
      )}
    </div>
  )
}
