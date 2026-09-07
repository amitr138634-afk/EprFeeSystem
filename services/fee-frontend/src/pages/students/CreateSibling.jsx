import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import {
  Search, Users, Sparkles, Plus, Eye, Edit, Trash2, X, UserPlus,
} from 'lucide-react'
import { feeApi, masterApi } from '../../services/api'
import { confirmDelete } from '../../utils/confirmDelete'

const listOf = (r) => r.data.results || r.data

/* ── Student picker (used by both Manual Create and Edit-group modals) ── */
function StudentPicker({ excludeIds = [], selected, onToggle }) {
  const [q, setQ] = useState('')
  const [classId, setClassId] = useState('')

  const { data: classes = [] } = useQuery({
    queryKey: ['classes-sibling-picker'],
    queryFn: () => masterApi.classes().then(listOf),
  })

  const { data: byName = [], isFetching } = useQuery({
    queryKey: ['sibling-picker-search', q],
    queryFn: () => feeApi.searchStudentsByName({ q }).then(r => r.data),
    enabled: q.length > 1,
  })

  const { data: byClass = [] } = useQuery({
    queryKey: ['sibling-picker-class', classId],
    queryFn: () => feeApi.getStudentsByClass(classId).then(r => r.data),
    enabled: !!classId && q.length < 2,
  })

  const results = (q.length > 1 ? byName : byClass).filter(s => !excludeIds.includes(s.id))

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="relative">
          <Search size={15} className="absolute left-2.5 top-2.5 text-gray-400" />
          <input
            className="form-input pl-8 text-sm"
            placeholder="Search by name or admission no..."
            value={q}
            onChange={e => setQ(e.target.value)}
          />
        </div>
        <select className="form-select text-sm" value={classId} onChange={e => setClassId(e.target.value)}>
          <option value="">Browse by Class</option>
          {classes.map(c => <option key={c.id} value={c.id}>{c.class_name}</option>)}
        </select>
      </div>

      <div className="border border-gray-200 dark:border-slate-700 rounded-lg max-h-56 overflow-y-auto divide-y divide-gray-100 dark:divide-slate-800">
        {isFetching && <p className="px-3 py-3 text-xs text-gray-400">Searching...</p>}
        {!isFetching && results.length === 0 && (
          <p className="px-3 py-3 text-xs text-gray-400">Search a name/admission no. or pick a class to browse students</p>
        )}
        {results.map(s => {
          const isSelected = selected.some(x => x.id === s.id)
          return (
            <button
              key={s.id} type="button" onClick={() => onToggle(s)}
              className={`w-full flex items-center gap-2.5 px-3 py-2 text-left text-sm transition-colors ${isSelected ? 'bg-indigo-50 dark:bg-indigo-500/10' : 'hover:bg-gray-50 dark:hover:bg-slate-800'}`}
            >
              <input type="checkbox" checked={isSelected} onChange={() => {}} className="shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="font-medium text-gray-900 dark:text-white truncate">{s.student_name}</p>
                <p className="text-xs text-gray-400">{s.admission_no} · Class {s.class_name}-{s.section}</p>
              </div>
            </button>
          )
        })}
      </div>

      {selected.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {selected.map(s => (
            <span key={s.id} className="inline-flex items-center gap-1 badge-blue">
              {s.student_name}
              <button type="button" onClick={() => onToggle(s)}><X size={11} /></button>
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

/* ── Manual Create modal ── */
function ManualCreateModal({ onClose, onCreated }) {
  const [selected, setSelected] = useState([])
  const toggle = (s) => setSelected(prev => prev.some(x => x.id === s.id) ? prev.filter(x => x.id !== s.id) : [...prev, s])

  const createMutation = useMutation({
    mutationFn: () => feeApi.createSiblingGroup(selected.map(s => s.id)),
    onSuccess: () => { toast.success('Sibling group created!'); onCreated() },
    onError: (err) => toast.error(err.response?.data?.detail || 'Failed to create sibling group'),
  })

  return (
    <div className="modal-overlay">
      <div className="modal-box max-w-lg">
        <div className="modal-header">
          <h3 className="modal-title flex items-center gap-2"><UserPlus size={16} className="text-indigo-600" /> Manual Sibling Creation</h3>
          <button onClick={onClose} className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-slate-800 text-gray-400"><X size={16} /></button>
        </div>
        <div className="modal-body space-y-3">
          <p className="text-xs text-gray-400">Select 2 or more students to group as siblings — parents' names don't need to match.</p>
          <StudentPicker selected={selected} onToggle={toggle} />
        </div>
        <div className="modal-footer">
          <button onClick={onClose} className="btn-secondary">Cancel</button>
          <button
            onClick={() => createMutation.mutate()}
            disabled={selected.length < 2 || createMutation.isPending}
            className="btn-primary"
          >
            {createMutation.isPending ? 'Creating...' : `Create Group (${selected.length})`}
          </button>
        </div>
      </div>
    </div>
  )
}

/* ── View / Edit group modal ── */
function GroupModal({ groupId, readOnly, onClose, onChanged }) {
  const qc = useQueryClient()
  const [addSelected, setAddSelected] = useState([])

  const { data, isLoading } = useQuery({
    queryKey: ['sibling-group-detail', groupId],
    queryFn: () => feeApi.getSiblingGroup(groupId).then(r => r.data),
  })

  const removeMutation = useMutation({
    mutationFn: (stuId) => feeApi.updateSiblingGroup(groupId, { remove: [stuId] }),
    onSuccess: (res) => {
      toast.success(res.data.dissolved ? 'Group dissolved (fewer than 2 members left)' : 'Student removed from group')
      qc.invalidateQueries(['sibling-group-detail', groupId])
      onChanged()
      if (res.data.dissolved) onClose()
    },
    onError: (err) => toast.error(err.response?.data?.detail || 'Failed to remove student'),
  })

  const addMutation = useMutation({
    mutationFn: () => feeApi.updateSiblingGroup(groupId, { add: addSelected.map(s => s.id) }),
    onSuccess: () => {
      toast.success('Student(s) added to group')
      setAddSelected([])
      qc.invalidateQueries(['sibling-group-detail', groupId])
      onChanged()
    },
    onError: (err) => toast.error(err.response?.data?.detail || 'Failed to add student'),
  })

  const members = data?.members || []

  return (
    <div className="modal-overlay">
      <div className="modal-box max-w-lg">
        <div className="modal-header">
          <h3 className="modal-title flex items-center gap-2"><Users size={16} className="text-indigo-600" /> {readOnly ? 'View' : 'Edit'} Sibling Group {data?.group_code ? `— ${data.group_code}` : ''}</h3>
          <button onClick={onClose} className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-slate-800 text-gray-400"><X size={16} /></button>
        </div>
        <div className="modal-body space-y-4">
          {isLoading ? (
            <p className="text-sm text-gray-400">Loading...</p>
          ) : (
            <div className="border border-gray-200 dark:border-slate-700 rounded-lg divide-y divide-gray-100 dark:divide-slate-800">
              {members.map(m => (
                <div key={m.student_id} className="flex items-center justify-between px-3 py-2.5 text-sm">
                  <div>
                    <p className="font-medium text-gray-900 dark:text-white">{m.student_name}</p>
                    <p className="text-xs text-gray-400">{m.admission_no} · Class {m.class_name}-{m.section}</p>
                  </div>
                  {!readOnly && (
                    <button onClick={() => removeMutation.mutate(m.student_id)} className="btn-icon-delete">
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}

          {!readOnly && (
            <div className="pt-2 border-t border-gray-100 dark:border-slate-800 space-y-3">
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Add Student to this Group</p>
              <StudentPicker
                excludeIds={members.map(m => m.student_id)}
                selected={addSelected}
                onToggle={(s) => setAddSelected(prev => prev.some(x => x.id === s.id) ? prev.filter(x => x.id !== s.id) : [...prev, s])}
              />
              <button
                onClick={() => addMutation.mutate()}
                disabled={addSelected.length === 0 || addMutation.isPending}
                className="btn-secondary btn-sm"
              >
                <Plus size={14} /> Add {addSelected.length > 0 ? `(${addSelected.length})` : ''}
              </button>
            </div>
          )}
        </div>
        <div className="modal-footer">
          <button onClick={onClose} className="btn-secondary">Close</button>
        </div>
      </div>
    </div>
  )
}

export default function CreateSibling() {
  const qc = useQueryClient()
  const [className, setClassName] = useState('')
  const [section, setSection] = useState('')
  const [search, setSearch] = useState('')
  const [showManualCreate, setShowManualCreate] = useState(false)
  const [viewGroup, setViewGroup] = useState(null) // { id, readOnly }

  const { data: classes = [] } = useQuery({
    queryKey: ['classes-sibling'],
    queryFn: () => masterApi.classes().then(listOf),
  })
  const { data: sections = [] } = useQuery({
    queryKey: ['sections-sibling'],
    queryFn: () => masterApi.getSectionMaster().then(listOf),
  })

  const params = {
    ...(className && { class_id: className }),
    ...(section && { section_id: section }),
    ...(search && { search }),
  }

  const { data: rows = [], isLoading, error } = useQuery({
    queryKey: ['sibling-list', params],
    queryFn: () => feeApi.siblingList(params).then(r => r.data),
  })

  const generateMutation = useMutation({
    mutationFn: () => feeApi.generateSiblings({
      ...(className && { class_id: className }),
      ...(section && { section_id: section }),
    }),
    onSuccess: (res) => {
      toast.success(res.data.detail)
      qc.invalidateQueries(['sibling-list'])
    },
    onError: (err) => toast.error(err.response?.data?.detail || 'Failed to generate siblings'),
  })

  const deleteMutation = useMutation({
    mutationFn: (groupId) => feeApi.deleteSiblingGroup(groupId),
    onSuccess: () => { toast.success('Sibling group deleted'); qc.invalidateQueries(['sibling-list']) },
    onError: (err) => toast.error(err.response?.data?.detail || 'Failed to delete sibling group'),
  })

  const refreshAfterModal = () => qc.invalidateQueries(['sibling-list'])

  return (
    <div className="space-y-6">
      <div className="page-header">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-500/15 flex items-center justify-center text-indigo-600 dark:text-indigo-400 shrink-0"><Users size={20} /></div>
          <div>
            <h1 className="page-title">Create Sibling</h1>
            <p className="page-sub">Auto-detect or manually group students as siblings</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => setShowManualCreate(true)} className="btn-secondary">
            <UserPlus size={16} /> Manual Create
          </button>
          <button onClick={() => generateMutation.mutate()} disabled={generateMutation.isPending} className="btn-primary">
            <Sparkles size={16} /> {generateMutation.isPending ? 'Generating...' : 'Generate Sibling'}
          </button>
        </div>
      </div>

      <div className="card p-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="form-label">Class</label>
            <select className="form-select" value={className} onChange={e => setClassName(e.target.value)}>
              <option value="">All Classes</option>
              {classes.map(c => <option key={c.id} value={c.id}>{c.class_name}</option>)}
            </select>
          </div>
          <div>
            <label className="form-label">Section</label>
            <select className="form-select" value={section} onChange={e => setSection(e.target.value)}>
              <option value="">All Sections</option>
              {sections.map(s => <option key={s.id} value={s.id}>{s.section}</option>)}
            </select>
          </div>
          <div className="sm:col-span-2 lg:col-span-2">
            <label className="form-label">Search</label>
            <div className="relative">
              <Search size={15} className="absolute left-2.5 top-2.5 text-gray-400" />
              <input className="form-input pl-8" value={search} onChange={e => setSearch(e.target.value)} placeholder="Student name or admission no." />
            </div>
          </div>
        </div>
        <p className="text-xs text-gray-400 mt-3">
          "Generate Sibling" scans students matching the Class/Section filters above (or the whole school if left blank) and groups those with matching Father's + Mother's name.
        </p>
      </div>

      <div className="table-container">
        <table className="data-table">
          <thead>
            <tr>
              <th>Sibling Group ID</th><th>Student Name</th><th>Admission No</th><th>Class</th><th>Section</th>
              <th>Father's Name</th><th>Mother's Name</th><th>Total Siblings</th><th>Action</th>
            </tr>
          </thead>
          <tbody>
            {isLoading && <tr><td colSpan={9} className="text-center py-8 text-gray-400">Loading...</td></tr>}
            {error && <tr><td colSpan={9} className="text-center py-8 text-red-500">{error.response?.data?.detail || 'Failed to load sibling groups'}</td></tr>}
            {!isLoading && !error && rows.length === 0 && (
              <tr><td colSpan={9} className="text-center py-8 text-gray-400">No sibling groups yet — click "Generate Sibling" or create one manually</td></tr>
            )}
            {rows.map(r => (
              <tr key={`${r.group_id}-${r.student_id}`} className="hover:bg-gray-50 dark:hover:bg-slate-800/50">
                <td className="font-mono text-xs text-indigo-600 dark:text-indigo-400">{r.group_code}</td>
                <td className="font-medium text-gray-900 dark:text-white">{r.student_name}</td>
                <td>{r.admission_no}</td>
                <td>{r.class_name}</td>
                <td>{r.section}</td>
                <td>{r.father_name}</td>
                <td>{r.mother_name}</td>
                <td><span className="badge-blue">{r.total_siblings}</span></td>
                <td>
                  <div className="flex items-center gap-1">
                    <button onClick={() => setViewGroup({ id: r.group_id, readOnly: true })} className="p-1.5 text-gray-400 hover:text-blue-600" title="View"><Eye size={14} /></button>
                    <button onClick={() => setViewGroup({ id: r.group_id, readOnly: false })} className="btn-icon-edit" title="Edit"><Edit size={14} /></button>
                    <button
                      onClick={async () => { if (await confirmDelete(`Sibling group ${r.group_code} and all ${r.total_siblings} member(s) will be removed from the group.`)) deleteMutation.mutate(r.group_id) }}
                      className="btn-icon-delete" title="Delete"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showManualCreate && (
        <ManualCreateModal onClose={() => setShowManualCreate(false)} onCreated={() => { setShowManualCreate(false); refreshAfterModal() }} />
      )}
      {viewGroup && (
        <GroupModal groupId={viewGroup.id} readOnly={viewGroup.readOnly} onClose={() => setViewGroup(null)} onChanged={refreshAfterModal} />
      )}
    </div>
  )
}
