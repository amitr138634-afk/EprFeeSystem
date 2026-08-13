import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Plus, Edit, Trash2, Check, X, Loader2, ToggleLeft, ToggleRight, BookMarked } from 'lucide-react'
import toast from 'react-hot-toast'
import { libraryApi } from '../../services/api'
import { confirmDelete } from '../../utils/confirmDelete'

const listOf = (r) => r.data.results || r.data

// Per-master config: which libraryApi resource + which editable fields.
const MASTERS = {
  authors:    { title: 'Author Master',      api: 'authors',    fields: [{ key: 'name', label: 'Name', required: true }, { key: 'bio', label: 'Bio' }] },
  publishers: { title: 'Publisher Master',   api: 'publishers', fields: [{ key: 'name', label: 'Name', required: true }, { key: 'address', label: 'Address' }] },
  categories: { title: 'Category Master',    api: 'categories', fields: [{ key: 'name', label: 'Name', required: true }] },
  languages:  { title: 'Language Master',    api: 'languages',  fields: [{ key: 'name', label: 'Name', required: true }, { key: 'code', label: 'Code' }] },
  racks:      { title: 'Rack / Shelf Master', api: 'racks',     fields: [{ key: 'name', label: 'Name', required: true }, { key: 'location', label: 'Location' }] },
}

export default function LibraryMaster({ kind }) {
  const cfg = MASTERS[kind]
  const resource = libraryApi[cfg.api]
  const qc = useQueryClient()
  const qkey = ['lib-master', kind]

  const emptyForm = Object.fromEntries(cfg.fields.map(f => [f.key, '']))
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(emptyForm)

  const { data: rows = [], isLoading } = useQuery({
    queryKey: qkey,
    queryFn: () => resource.list().then(listOf),
  })

  const saveMut = useMutation({
    mutationFn: () => editing ? resource.update(editing.id, form) : resource.create(form),
    onSuccess: () => {
      qc.invalidateQueries(qkey)
      setShowForm(false); setEditing(null); setForm(emptyForm)
      toast.success(editing ? 'Updated' : 'Created')
    },
    onError: (e) => toast.error(e.response?.data?.name?.[0] || e.response?.data?.detail || 'Failed to save'),
  })

  const toggleMut = useMutation({
    mutationFn: (row) => resource.update(row.id, { status: !row.status }),
    onSuccess: () => qc.invalidateQueries(qkey),
    onError: () => toast.error('Failed to update'),
  })

  const deleteMut = useMutation({
    mutationFn: (id) => resource.remove(id),
    onSuccess: () => { qc.invalidateQueries(qkey); toast.success('Deleted') },
    onError: () => toast.error('Failed to delete (it may be in use)'),
  })

  const openNew = () => { setEditing(null); setForm(emptyForm); setShowForm(true) }
  const openEdit = (row) => {
    setEditing(row)
    setForm(Object.fromEntries(cfg.fields.map(f => [f.key, row[f.key] ?? ''])))
    setShowForm(true)
  }
  const valid = cfg.fields.filter(f => f.required).every(f => String(form[f.key] || '').trim())

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="page-title">{cfg.title}</h1>
          <p className="page-sub">Library · master data</p>
        </div>
        <button onClick={openNew} className="btn-primary flex items-center gap-2"><Plus size={16} /> Add</button>
      </div>

      {showForm && (
        <div className="card p-5">
          <h3 className="text-sm font-semibold text-gray-700 mb-3">{editing ? 'Edit' : 'New'} {cfg.title}</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {cfg.fields.map(f => (
              <div key={f.key}>
                <label className="form-label">{f.label} {f.required && <span className="text-red-500">*</span>}</label>
                <input className="form-input" value={form[f.key]} autoFocus={f.required}
                  onChange={e => setForm(p => ({ ...p, [f.key]: e.target.value }))} />
              </div>
            ))}
          </div>
          <div className="flex gap-2 mt-4">
            <button onClick={() => saveMut.mutate()} disabled={!valid || saveMut.isPending} className="btn-primary flex items-center gap-2 disabled:opacity-50">
              {saveMut.isPending ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />} Save
            </button>
            <button onClick={() => { setShowForm(false); setEditing(null) }} className="btn-secondary">Cancel</button>
          </div>
        </div>
      )}

      <div className="card overflow-hidden">
        {isLoading ? (
          <div className="p-10 text-center text-sm text-gray-400">Loading…</div>
        ) : rows.length === 0 ? (
          <div className="p-12 text-center">
            <div className="w-16 h-16 bg-indigo-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <BookMarked size={26} className="text-indigo-500" />
            </div>
            <p className="text-sm text-gray-400">No entries yet.</p>
          </div>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                {cfg.fields.map(f => <th key={f.key} className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">{f.label}</th>)}
                <th className="px-4 py-3 text-center text-xs font-semibold text-gray-500 uppercase">Status</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {rows.map(row => (
                <tr key={row.id} className="hover:bg-gray-50 group">
                  {cfg.fields.map(f => (
                    <td key={f.key} className={`px-4 py-3 text-sm ${f.key === 'name' ? 'font-medium text-gray-800' : 'text-gray-600'}`}>
                      {row[f.key] || <span className="text-gray-300">—</span>}
                    </td>
                  ))}
                  <td className="px-4 py-3 text-center">
                    <button onClick={() => toggleMut.mutate(row)} className="inline-flex items-center gap-1.5 text-xs">
                      {row.status
                        ? <><ToggleRight size={20} className="text-green-500" /><span className="badge badge-green">Active</span></>
                        : <><ToggleLeft size={20} className="text-gray-400" /><span className="badge badge-gray">Inactive</span></>}
                    </button>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button onClick={() => openEdit(row)} title="Edit" className="p-1.5 hover:bg-blue-50 rounded text-blue-600"><Edit size={14} /></button>
                      <button onClick={async () => { if (await confirmDelete('This entry will be permanently deleted.')) deleteMut.mutate(row.id) }} title="Delete" className="p-1.5 hover:bg-red-50 rounded text-red-500"><Trash2 size={14} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
