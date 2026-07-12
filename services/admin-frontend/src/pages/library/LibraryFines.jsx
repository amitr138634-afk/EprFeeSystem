import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { IndianRupee, Check, Loader2 } from 'lucide-react'
import toast from 'react-hot-toast'
import { libraryApi } from '../../services/api'

const listOf = (r) => r.data.results || r.data

export default function LibraryFines() {
  const qc = useQueryClient()
  const [filter, setFilter] = useState('outstanding')
  const { data: fines = [], isLoading } = useQuery({
    queryKey: ['lib-fines', filter],
    queryFn: () => libraryApi.fines(filter === 'outstanding' ? { outstanding: 1 } : {}).then(listOf),
  })
  const payMut = useMutation({
    mutationFn: ({ id, amount }) => libraryApi.payFine(id, { amount }),
    onSuccess: () => { qc.invalidateQueries(['lib-fines']); toast.success('Payment recorded') },
    onError: (e) => toast.error(e.response?.data?.detail || 'Failed'),
  })
  const waiveMut = useMutation({
    mutationFn: (id) => libraryApi.waiveFine(id, {}),
    onSuccess: () => { qc.invalidateQueries(['lib-fines']); toast.success('Fine waived') },
    onError: (e) => toast.error(e.response?.data?.detail || 'Failed'),
  })

  return (
    <div className="space-y-4">
      <div><h1 className="page-title">Library · Fines</h1><p className="page-sub">Overdue & lost-book fines</p></div>
      <div className="card p-3 flex gap-2">
        {['outstanding', 'all'].map(f => <button key={f} onClick={() => setFilter(f)} className={`px-3 py-1.5 text-sm rounded-lg capitalize ${filter === f ? 'bg-blue-600 text-white' : 'text-gray-600 hover:bg-gray-100'}`}>{f}</button>)}
      </div>
      <div className="card overflow-hidden">
        {isLoading ? <div className="p-10 text-center text-sm text-gray-400">Loading…</div> : fines.length === 0 ? <div className="p-10 text-center text-sm text-gray-400">No fines.</div> : (
          <table className="data-table">
            <thead><tr>
              <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Member</th>
              <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Book</th>
              <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Type</th>
              <th className="px-4 py-3 text-right text-xs font-semibold text-gray-500 uppercase">Amount</th>
              <th className="px-4 py-3 text-right text-xs font-semibold text-gray-500 uppercase">Balance</th>
              <th className="px-4 py-3 text-center text-xs font-semibold text-gray-500 uppercase">Status</th>
              <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Actions</th>
            </tr></thead>
            <tbody className="divide-y divide-gray-100">
              {fines.map(f => (
                <tr key={f.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 text-gray-800">{f.member_name} <span className="text-xs text-gray-400">({f.card_no})</span></td>
                  <td className="px-4 py-3 text-gray-600">{f.book_title}</td>
                  <td className="px-4 py-3"><span className="badge badge-gray capitalize">{f.fine_type}</span></td>
                  <td className="px-4 py-3 text-right text-gray-700">₹{f.amount}</td>
                  <td className="px-4 py-3 text-right font-semibold text-gray-800">₹{f.balance}</td>
                  <td className="px-4 py-3 text-center"><span className={`badge ${f.status === 'paid' ? 'badge-green' : f.status === 'waived' ? 'badge-blue' : f.status === 'partial' ? 'badge-yellow' : 'badge-red'} capitalize`}>{f.status}</span></td>
                  <td className="px-4 py-3">
                    {f.balance > 0 && (
                      <div className="flex items-center gap-1">
                        <button onClick={() => payMut.mutate({ id: f.id, amount: f.balance })} className="text-xs btn-primary py-1 flex items-center gap-1">{payMut.isPending ? <Loader2 size={11} className="animate-spin" /> : <IndianRupee size={11} />} Pay ₹{f.balance}</button>
                        <button onClick={() => { if (confirm('Waive remaining balance?')) waiveMut.mutate(f.id) }} className="text-xs btn-secondary py-1">Waive</button>
                      </div>
                    )}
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
