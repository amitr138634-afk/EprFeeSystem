import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { Plus, Edit, Trash2, Check, Loader2, Layers, Search } from 'lucide-react'
import toast from 'react-hot-toast'
import { libraryApi } from '../../services/api'
import { confirmDelete } from '../../utils/confirmDelete'

const listOf = (r) => r.data.results || r.data
const EMPTY = { title: '', isbn: '', author: '', publisher: '', category: '', language: '', edition: '', publication_year: '' }

export default function LibraryBooks() {
  const qc = useQueryClient()
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(EMPTY)

  const { data: books = [], isLoading } = useQuery({ queryKey: ['lib-books', search], queryFn: () => libraryApi.books({ search }).then(listOf) })
  const opt = (apiName, key) => useQuery({ queryKey: ['lib-opt', key], queryFn: () => libraryApi[apiName].list().then(listOf) })
  const { data: authors = [] } = opt('authors', 'authors')
  const { data: publishers = [] } = opt('publishers', 'publishers')
  const { data: categories = [] } = opt('categories', 'categories')
  const { data: languages = [] } = opt('languages', 'languages')

  const clean = (f) => {
    const out = { ...f }
    ;['author', 'publisher', 'category', 'language'].forEach(k => { if (!out[k]) out[k] = null; else out[k] = Number(out[k]) })
    out.publication_year = out.publication_year ? Number(out.publication_year) : null
    return out
  }
  const saveMut = useMutation({
    mutationFn: () => editing ? libraryApi.updateBook(editing.id, clean(form)) : libraryApi.createBook(clean(form)),
    onSuccess: () => { qc.invalidateQueries(['lib-books']); setShowForm(false); setEditing(null); setForm(EMPTY); toast.success(editing ? 'Updated' : 'Book added') },
    onError: (e) => toast.error(e.response?.data?.detail || 'Failed to save'),
  })
  const deleteMut = useMutation({ mutationFn: (id) => libraryApi.deleteBook(id), onSuccess: () => { qc.invalidateQueries(['lib-books']); toast.success('Deleted') }, onError: () => toast.error('Failed (copies may exist)') })

  const openEdit = (b) => {
    setEditing(b)
    setForm({ title: b.title, isbn: b.isbn || '', author: b.author || '', publisher: b.publisher || '', category: b.category || '', language: b.language || '', edition: b.edition || '', publication_year: b.publication_year || '' })
    setShowForm(true)
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div><h1 className="page-title">Library · Books</h1><p className="page-sub">Catalog (bibliographic records)</p></div>
        <button onClick={() => { setEditing(null); setForm(EMPTY); setShowForm(true) }} className="btn-primary flex items-center gap-2"><Plus size={16} /> Add Book</button>
      </div>

      {showForm && (
        <div className="card p-5">
          <h3 className="text-sm font-semibold text-gray-700 mb-3">{editing ? 'Edit' : 'New'} Book</h3>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            <div className="col-span-2 md:col-span-1"><label className="form-label">Title *</label><input className="form-input" value={form.title} onChange={e => setForm(p => ({ ...p, title: e.target.value }))} /></div>
            <div><label className="form-label">ISBN</label><input className="form-input" value={form.isbn} onChange={e => setForm(p => ({ ...p, isbn: e.target.value }))} /></div>
            <div><label className="form-label">Author</label><select className="form-select" value={form.author} onChange={e => setForm(p => ({ ...p, author: e.target.value }))}><option value="">—</option>{authors.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</select></div>
            <div><label className="form-label">Publisher</label><select className="form-select" value={form.publisher} onChange={e => setForm(p => ({ ...p, publisher: e.target.value }))}><option value="">—</option>{publishers.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</select></div>
            <div><label className="form-label">Category</label><select className="form-select" value={form.category} onChange={e => setForm(p => ({ ...p, category: e.target.value }))}><option value="">—</option>{categories.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</select></div>
            <div><label className="form-label">Language</label><select className="form-select" value={form.language} onChange={e => setForm(p => ({ ...p, language: e.target.value }))}><option value="">—</option>{languages.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</select></div>
            <div><label className="form-label">Edition</label><input className="form-input" value={form.edition} onChange={e => setForm(p => ({ ...p, edition: e.target.value }))} /></div>
            <div><label className="form-label">Year</label><input type="number" className="form-input" value={form.publication_year} onChange={e => setForm(p => ({ ...p, publication_year: e.target.value }))} /></div>
          </div>
          <div className="flex gap-2 mt-4">
            <button onClick={() => saveMut.mutate()} disabled={!form.title.trim() || saveMut.isPending} className="btn-primary flex items-center gap-2 disabled:opacity-50">{saveMut.isPending ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />} Save</button>
            <button onClick={() => { setShowForm(false); setEditing(null) }} className="btn-secondary">Cancel</button>
          </div>
        </div>
      )}

      <div className="card p-3">
        <div className="relative max-w-sm">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input className="form-input pl-9" placeholder="Search title / ISBN / author" value={search} onChange={e => setSearch(e.target.value)} />
        </div>
      </div>

      <div className="card overflow-hidden">
        {isLoading ? <div className="p-10 text-center text-sm text-gray-400">Loading…</div> : books.length === 0 ? <div className="p-10 text-center text-sm text-gray-400">No books yet.</div> : (
          <table className="data-table">
            <thead><tr>
              <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Title</th>
              <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Author</th>
              <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">ISBN</th>
              <th className="px-4 py-3 text-center text-xs font-semibold text-gray-500 uppercase">Copies</th>
              <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Actions</th>
            </tr></thead>
            <tbody className="divide-y divide-gray-100">
              {books.map(b => (
                <tr key={b.id} className="hover:bg-gray-50 group">
                  <td className="px-4 py-3 font-medium text-gray-800">{b.title}</td>
                  <td className="px-4 py-3 text-gray-600">{b.author_name || '—'}</td>
                  <td className="px-4 py-3 text-gray-500 font-mono text-sm">{b.isbn || '—'}</td>
                  <td className="px-4 py-3 text-center"><span className="badge badge-green">{b.available_count}</span> <span className="text-gray-400 text-xs">/ {b.copies_count}</span></td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-0.5">
                      <button onClick={() => navigate(`/library/copies?book=${b.id}`)} title="Manage copies" className="p-1.5 hover:bg-indigo-50 rounded text-indigo-500"><Layers size={15} /></button>
                      <button onClick={() => openEdit(b)} title="Edit" className="p-1.5 hover:bg-blue-50 rounded text-blue-600"><Edit size={14} /></button>
                      <button onClick={async () => { if (await confirmDelete('This book will be permanently deleted.')) deleteMut.mutate(b.id) }} title="Delete" className="p-1.5 hover:bg-red-50 rounded text-red-500"><Trash2 size={14} /></button>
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
