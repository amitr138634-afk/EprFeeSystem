import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useSearchParams } from 'react-router-dom'
import { Plus, Trash2, Check, Loader2 } from 'lucide-react'
import toast from 'react-hot-toast'
import { libraryApi } from '../../services/api'
import { confirmDelete } from '../../utils/confirmDelete'

const listOf = (r) => r.data.results || r.data
const STATUS_BADGE = {
  available: 'badge-green', issued: 'badge-blue', reserved: 'badge-yellow',
  lost: 'badge-red', damaged: 'badge-yellow', withdrawn: 'badge-gray',
}

export default function LibraryCopies() {
  const qc = useQueryClient()
  const [sp] = useSearchParams()
  const bookFilter = sp.get('book') || ''
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState({ book: bookFilter, accession_no: '', price: '', rack: '' })

  const { data: copies = [], isLoading } = useQuery({
    queryKey: ['lib-copies', bookFilter],
    queryFn: () => libraryApi.copies(bookFilter ? { book_id: bookFilter } : {}).then(listOf),
  })
  const { data: books = [] } = useQuery({ queryKey: ['lib-books-all'], queryFn: () => libraryApi.books().then(listOf) })
  const { data: racks = [] } = useQuery({ queryKey: ['lib-racks'], queryFn: () => libraryApi.racks.list().then(listOf) })

  const saveMut = useMutation({
    mutationFn: () => libraryApi.createCopy({
      book: Number(form.book), accession_no: form.accession_no,
      price: form.price || null, rack: form.rack ? Number(form.rack) : null,
    }),
    onSuccess: () => { qc.invalidateQueries(['lib-copies']); setShowForm(false); setForm({ book: bookFilter, accession_no: '', price: '', rack: '' }); toast.success('Copy added') },
    onError: (e) => toast.error(e.response?.data?.accession_no?.[0] || e.response?.data?.detail || 'Failed (accession must be unique)'),
  })
  const deleteMut = useMutation({ mutationFn: (id) => libraryApi.deleteCopy(id), onSuccess: () => { qc.invalidateQueries(['lib-copies']); toast.success('Deleted') }, onError: () => toast.error('Failed (copy may be issued)') })

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div><h1 className="page-title">Library · Book Copies</h1><p className="page-sub">Physical copies — accession number is the barcode</p></div>
        <button onClick={() => setShowForm(v => !v)} className="btn-primary flex items-center gap-2"><Plus size={16} /> Add Copy</button>
      </div>

      {showForm && (
        <div className="card p-5">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="col-span-2"><label className="form-label">Book *</label><select className="form-select" value={form.book} onChange={e => setForm(p => ({ ...p, book: e.target.value }))}><option value="">Select book</option>{books.map(b => <option key={b.id} value={b.id}>{b.title}</option>)}</select></div>
            <div><label className="form-label">Accession No *</label><input className="form-input" value={form.accession_no} onChange={e => setForm(p => ({ ...p, accession_no: e.target.value }))} /></div>
            <div><label className="form-label">Price</label><input type="number" step="0.01" className="form-input" value={form.price} onChange={e => setForm(p => ({ ...p, price: e.target.value }))} /></div>
            <div><label className="form-label">Rack</label><select className="form-select" value={form.rack} onChange={e => setForm(p => ({ ...p, rack: e.target.value }))}><option value="">—</option>{racks.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}</select></div>
          </div>
          <div className="flex gap-2 mt-4">
            <button onClick={() => saveMut.mutate()} disabled={!form.book || !form.accession_no.trim() || saveMut.isPending} className="btn-primary flex items-center gap-2 disabled:opacity-50">{saveMut.isPending ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />} Save</button>
            <button onClick={() => setShowForm(false)} className="btn-secondary">Cancel</button>
          </div>
        </div>
      )}

      <div className="card overflow-hidden">
        {isLoading ? <div className="p-10 text-center text-sm text-gray-400">Loading…</div> : copies.length === 0 ? <div className="p-10 text-center text-sm text-gray-400">No copies.</div> : (
          <table className="data-table">
            <thead><tr>
              <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Accession No</th>
              <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Book</th>
              <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Rack</th>
              <th className="px-4 py-3 text-center text-xs font-semibold text-gray-500 uppercase">Status</th>
              <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Actions</th>
            </tr></thead>
            <tbody className="divide-y divide-gray-100">
              {copies.map(c => (
                <tr key={c.id} className="hover:bg-gray-50 group">
                  <td className="px-4 py-3 font-mono text-gray-800">{c.accession_no}</td>
                  <td className="px-4 py-3 text-gray-600">{c.book_title}</td>
                  <td className="px-4 py-3 text-gray-500">{c.rack_name || '—'}</td>
                  <td className="px-4 py-3 text-center"><span className={`badge ${STATUS_BADGE[c.status] || 'badge-gray'} capitalize`}>{c.status}</span></td>
                  <td className="px-4 py-3"><button onClick={async () => { if (await confirmDelete('This copy will be permanently deleted.')) deleteMut.mutate(c.id) }} title="Delete" className="p-1.5 hover:bg-red-50 rounded text-red-500 opacity-0 group-hover:opacity-100 transition-opacity"><Trash2 size={14} /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
