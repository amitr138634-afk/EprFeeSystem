import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Plus, Trash2, Loader2, Check } from 'lucide-react'
import toast from 'react-hot-toast'
import { libraryApi } from '../../services/api'

const listOf = (r) => r.data.results || r.data
const ST = { waiting: 'badge-yellow', available: 'badge-green', fulfilled: 'badge-blue', cancelled: 'badge-gray', expired: 'badge-gray' }

export default function LibraryReservations() {
  const qc = useQueryClient()
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState({ member: '', book: '' })

  const { data: rows = [], isLoading } = useQuery({ queryKey: ['lib-reservations'], queryFn: () => libraryApi.reservations().then(listOf) })
  const { data: members = [] } = useQuery({ queryKey: ['lib-members-active'], queryFn: () => libraryApi.members({ status: 'active' }).then(listOf) })
  const { data: books = [] } = useQuery({ queryKey: ['lib-books-all'], queryFn: () => libraryApi.books().then(listOf) })

  const createMut = useMutation({
    mutationFn: () => libraryApi.createReservation({ member: Number(form.member), book: Number(form.book) }),
    onSuccess: () => { qc.invalidateQueries(['lib-reservations']); setShowForm(false); setForm({ member: '', book: '' }); toast.success('Reserved') },
    onError: (e) => toast.error(e.response?.data?.detail || 'Failed'),
  })
  const cancelMut = useMutation({
    mutationFn: (id) => libraryApi.updateReservation(id, { status: 'cancelled' }),
    onSuccess: () => { qc.invalidateQueries(['lib-reservations']); toast.success('Cancelled') },
  })

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div><h1 className="page-title">Library · Reservations</h1><p className="page-sub">Title waiting queue</p></div>
        <button onClick={() => setShowForm(v => !v)} className="btn-primary flex items-center gap-2"><Plus size={16} /> New Reservation</button>
      </div>

      {showForm && (
        <div className="card p-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div><label className="form-label">Member *</label><select className="form-select" value={form.member} onChange={e => setForm(p => ({ ...p, member: e.target.value }))}><option value="">Select member</option>{members.map(m => <option key={m.id} value={m.id}>{m.member_name} ({m.card_no})</option>)}</select></div>
            <div><label className="form-label">Book *</label><select className="form-select" value={form.book} onChange={e => setForm(p => ({ ...p, book: e.target.value }))}><option value="">Select book</option>{books.map(b => <option key={b.id} value={b.id}>{b.title}</option>)}</select></div>
          </div>
          <div className="flex gap-2 mt-4">
            <button onClick={() => createMut.mutate()} disabled={!form.member || !form.book || createMut.isPending} className="btn-primary flex items-center gap-2 disabled:opacity-50">{createMut.isPending ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />} Reserve</button>
            <button onClick={() => setShowForm(false)} className="btn-secondary">Cancel</button>
          </div>
        </div>
      )}

      <div className="card overflow-hidden">
        {isLoading ? <div className="p-10 text-center text-sm text-gray-400">Loading…</div> : rows.length === 0 ? <div className="p-10 text-center text-sm text-gray-400">No reservations.</div> : (
          <table className="data-table">
            <thead><tr>
              <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">#</th>
              <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Book</th>
              <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Member</th>
              <th className="px-4 py-3 text-center text-xs font-semibold text-gray-500 uppercase">Status</th>
              <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Actions</th>
            </tr></thead>
            <tbody className="divide-y divide-gray-100">
              {rows.map(r => (
                <tr key={r.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 text-gray-500">{r.queue_no}</td>
                  <td className="px-4 py-3 text-gray-800">{r.book_title}</td>
                  <td className="px-4 py-3 text-gray-600">{r.member_name} <span className="text-xs text-gray-400">({r.card_no})</span></td>
                  <td className="px-4 py-3 text-center"><span className={`badge ${ST[r.status]} capitalize`}>{r.status}</span></td>
                  <td className="px-4 py-3">{['waiting', 'available'].includes(r.status) && <button onClick={() => cancelMut.mutate(r.id)} title="Cancel reservation" className="p-1.5 hover:bg-red-50 rounded text-red-500"><Trash2 size={14} /></button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
