import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Plus, Search, CreditCard, ToggleLeft, ToggleRight, Loader2, X } from 'lucide-react'
import toast from 'react-hot-toast'
import { libraryApi } from '../../services/api'

const listOf = (r) => r.data.results || r.data

function AddMemberModal({ onClose, onDone }) {
  const [type, setType] = useState('student')
  const [q, setQ] = useState('')
  const { data: candidates = [], isFetching } = useQuery({
    queryKey: ['lib-member-search', type, q],
    queryFn: () => libraryApi.memberSearch({ type, q }).then(r => r.data),
  })
  const createMut = useMutation({
    mutationFn: (cand) => libraryApi.createMember({ member_type: type, member_id: cand.member_id }),
    onSuccess: () => { toast.success('Member card created'); onDone() },
    onError: (e) => toast.error(e.response?.data?.member_id?.[0] || e.response?.data?.detail || 'Failed'),
  })
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.45)' }}>
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <h2 className="font-bold text-gray-900">Enroll Member</h2>
          <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-lg text-gray-400"><X size={16} /></button>
        </div>
        <div className="p-6 space-y-3">
          <div className="inline-flex rounded-lg border border-gray-200 overflow-hidden">
            {['student', 'staff'].map(t => (
              <button key={t} onClick={() => setType(t)} className={`px-4 py-1.5 text-sm font-medium capitalize ${type === t ? 'bg-blue-600 text-white' : 'bg-white text-gray-600'}`}>{t}</button>
            ))}
          </div>
          <div className="relative">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input autoFocus className="form-input pl-9" placeholder={`Search ${type} by name / code`} value={q} onChange={e => setQ(e.target.value)} />
          </div>
          <div className="max-h-72 overflow-y-auto divide-y divide-gray-100 border border-gray-100 rounded-lg">
            {isFetching ? <p className="p-4 text-sm text-gray-400">Searching…</p> : candidates.length === 0 ? <p className="p-4 text-sm text-gray-400">No matches (or already enrolled).</p> : candidates.map(c => (
              <div key={c.member_id} className="flex items-center justify-between px-3 py-2 hover:bg-gray-50">
                <div><p className="text-sm font-medium text-gray-800">{c.name}</p><p className="text-xs text-gray-400">{c.code} {c.detail && `· ${c.detail}`}</p></div>
                <button onClick={() => createMut.mutate(c)} disabled={createMut.isPending} className="btn-primary text-xs py-1">Enroll</button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

export default function LibraryMembers() {
  const qc = useQueryClient()
  const [search, setSearch] = useState('')
  const [showAdd, setShowAdd] = useState(false)
  const { data: members = [], isLoading } = useQuery({ queryKey: ['lib-members', search], queryFn: () => libraryApi.members({ search }).then(listOf) })

  const toggleMut = useMutation({
    mutationFn: (m) => libraryApi.updateMember(m.id, { status: m.status === 'active' ? 'inactive' : 'active' }),
    onSuccess: () => qc.invalidateQueries(['lib-members']),
  })

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div><h1 className="page-title">Library · Members</h1><p className="page-sub">Library cards for students & staff</p></div>
        <button onClick={() => setShowAdd(true)} className="btn-primary flex items-center gap-2"><Plus size={16} /> Enroll Member</button>
      </div>

      <div className="card p-3">
        <div className="relative max-w-sm">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input className="form-input pl-9" placeholder="Search name / card / code" value={search} onChange={e => setSearch(e.target.value)} />
        </div>
      </div>

      <div className="card overflow-hidden">
        {isLoading ? <div className="p-10 text-center text-sm text-gray-400">Loading…</div> : members.length === 0 ? (
          <div className="p-12 text-center"><div className="w-16 h-16 bg-indigo-100 rounded-2xl flex items-center justify-center mx-auto mb-4"><CreditCard size={26} className="text-indigo-500" /></div><p className="text-sm text-gray-400">No members yet.</p></div>
        ) : (
          <table className="data-table">
            <thead><tr>
              <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Card No</th>
              <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Name</th>
              <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Type</th>
              <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Code</th>
              <th className="px-4 py-3 text-center text-xs font-semibold text-gray-500 uppercase">Status</th>
            </tr></thead>
            <tbody className="divide-y divide-gray-100">
              {members.map(m => (
                <tr key={m.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 font-mono text-gray-800">{m.card_no}</td>
                  <td className="px-4 py-3 font-medium text-gray-800">{m.member_name}</td>
                  <td className="px-4 py-3"><span className="badge badge-gray capitalize">{m.member_type}</span></td>
                  <td className="px-4 py-3 text-gray-500">{m.member_code || '—'}</td>
                  <td className="px-4 py-3 text-center">
                    <button onClick={() => toggleMut.mutate(m)} className="inline-flex items-center gap-1.5 text-xs">
                      {m.status === 'active' ? <><ToggleRight size={20} className="text-green-500" /><span className="badge badge-green">Active</span></> : <><ToggleLeft size={20} className="text-gray-400" /><span className="badge badge-gray capitalize">{m.status}</span></>}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {showAdd && <AddMemberModal onClose={() => setShowAdd(false)} onDone={() => { setShowAdd(false); qc.invalidateQueries(['lib-members']) }} />}
    </div>
  )
}
