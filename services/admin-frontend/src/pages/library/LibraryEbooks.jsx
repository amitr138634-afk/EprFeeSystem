import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Plus, Trash2, FileText, Download, Loader2, Check } from 'lucide-react'
import toast from 'react-hot-toast'
import { libraryApi } from '../../services/api'
import { confirmDelete } from '../../utils/confirmDelete'

const listOf = (r) => r.data.results || r.data

export default function LibraryEbooks() {
  const qc = useQueryClient()
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState({ title: '', category: '', allowed_member_types: '', is_public: true })
  const [file, setFile] = useState(null)

  const { data: ebooks = [], isLoading } = useQuery({ queryKey: ['lib-ebooks'], queryFn: () => libraryApi.ebooks().then(listOf) })
  const { data: categories = [] } = useQuery({ queryKey: ['lib-cats'], queryFn: () => libraryApi.categories.list().then(listOf) })

  const createMut = useMutation({
    mutationFn: () => {
      const fd = new FormData()
      fd.append('title', form.title)
      if (form.category) fd.append('category', form.category)
      fd.append('allowed_member_types', form.allowed_member_types)
      fd.append('is_public', form.is_public ? 'true' : 'false')
      if (file) fd.append('file', file)
      return libraryApi.createEbook(fd)
    },
    onSuccess: () => { qc.invalidateQueries(['lib-ebooks']); setShowForm(false); setForm({ title: '', category: '', allowed_member_types: '', is_public: true }); setFile(null); toast.success('E-book uploaded') },
    onError: (e) => toast.error(e.response?.data?.detail || e.response?.data?.file?.[0] || 'Failed'),
  })
  const deleteMut = useMutation({ mutationFn: (id) => libraryApi.deleteEbook(id), onSuccess: () => { qc.invalidateQueries(['lib-ebooks']); toast.success('Deleted') } })

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div><h1 className="page-title">Library · E-Books</h1><p className="page-sub">Digital library (PDF / e-book records)</p></div>
        <button onClick={() => setShowForm(v => !v)} className="btn-primary flex items-center gap-2"><Plus size={16} /> Upload E-Book</button>
      </div>

      {showForm && (
        <div className="card p-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div><label className="form-label">Title *</label><input className="form-input" value={form.title} onChange={e => setForm(p => ({ ...p, title: e.target.value }))} /></div>
            <div><label className="form-label">Category</label><select className="form-select" value={form.category} onChange={e => setForm(p => ({ ...p, category: e.target.value }))}><option value="">—</option>{categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
            <div><label className="form-label">File (PDF/EPUB) *</label><input type="file" accept=".pdf,.epub" className="form-input" onChange={e => setFile(e.target.files?.[0] || null)} /></div>
            <div><label className="form-label">Allowed types (blank = all)</label><input className="form-input" placeholder="student,staff" value={form.allowed_member_types} onChange={e => setForm(p => ({ ...p, allowed_member_types: e.target.value }))} /></div>
            <label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" className="w-4 h-4 rounded" checked={form.is_public} onChange={e => setForm(p => ({ ...p, is_public: e.target.checked }))} /><span className="text-sm text-gray-700">Public (all members)</span></label>
          </div>
          <div className="flex gap-2 mt-4">
            <button onClick={() => createMut.mutate()} disabled={!form.title.trim() || !file || createMut.isPending} className="btn-primary flex items-center gap-2 disabled:opacity-50">{createMut.isPending ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />} Upload</button>
            <button onClick={() => setShowForm(false)} className="btn-secondary">Cancel</button>
          </div>
        </div>
      )}

      <div className="card overflow-hidden">
        {isLoading ? <div className="p-10 text-center text-sm text-gray-400">Loading…</div> : ebooks.length === 0 ? <div className="p-10 text-center text-sm text-gray-400">No e-books yet.</div> : (
          <table className="data-table">
            <thead><tr>
              <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Title</th>
              <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Category</th>
              <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Access</th>
              <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Actions</th>
            </tr></thead>
            <tbody className="divide-y divide-gray-100">
              {ebooks.map(e => (
                <tr key={e.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 font-medium text-gray-800 flex items-center gap-2"><FileText size={15} className="text-indigo-400" /> {e.title}</td>
                  <td className="px-4 py-3 text-gray-600">{e.category_name || '—'}</td>
                  <td className="px-4 py-3">{e.is_public ? <span className="badge badge-green">Public</span> : <span className="badge badge-yellow">{e.allowed_member_types || 'restricted'}</span>}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1">
                      {e.file && <a href={e.file} target="_blank" rel="noreferrer" className="p-1.5 hover:bg-indigo-50 rounded text-indigo-500"><Download size={15} /></a>}
                      <button onClick={async () => { if (await confirmDelete('This e-book will be permanently deleted.')) deleteMut.mutate(e.id) }} title="Delete" className="p-1.5 hover:bg-red-50 rounded text-red-500"><Trash2 size={14} /></button>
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
