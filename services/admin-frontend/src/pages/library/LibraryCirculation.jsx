import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { BookUp, BookDown, RefreshCw, AlertTriangle, Loader2 } from 'lucide-react'
import toast from 'react-hot-toast'
import { libraryApi } from '../../services/api'

const listOf = (r) => r.data.results || r.data

export default function LibraryCirculation() {
  const qc = useQueryClient()
  const [tab, setTab] = useState('issued')
  const [issueForm, setIssueForm] = useState({ card_no: '', accession_no: '' })
  const [returnAcc, setReturnAcc] = useState('')

  const { data: rows = [], isLoading } = useQuery({
    queryKey: ['lib-issues', tab],
    queryFn: () => libraryApi.issues({ status: tab }).then(listOf),
  })
  const refresh = () => qc.invalidateQueries(['lib-issues'])

  const issueMut = useMutation({
    mutationFn: () => libraryApi.issueBook(issueForm),
    onSuccess: () => { toast.success('Book issued'); setIssueForm({ card_no: '', accession_no: '' }); refresh() },
    onError: (e) => toast.error(e.response?.data?.detail || 'Issue failed'),
  })
  const returnMut = useMutation({
    mutationFn: (acc) => libraryApi.returnBook({ accession_no: acc }),
    onSuccess: (r) => { const f = r.data.fine_amount; toast.success(f ? `Returned · fine ₹${f}` : 'Returned'); setReturnAcc(''); refresh() },
    onError: (e) => toast.error(e.response?.data?.detail || 'Return failed'),
  })
  const renewMut = useMutation({ mutationFn: (id) => libraryApi.renewBook({ issue_id: id }), onSuccess: () => { toast.success('Renewed'); refresh() }, onError: (e) => toast.error(e.response?.data?.detail || 'Renew failed') })
  const lostMut = useMutation({ mutationFn: (id) => libraryApi.markLost({ issue_id: id }), onSuccess: () => { toast.success('Marked lost'); refresh() }, onError: (e) => toast.error(e.response?.data?.detail || 'Failed') })

  const today = new Date().toISOString().slice(0, 10)

  return (
    <div className="space-y-4">
      <div><h1 className="page-title">Library · Circulation</h1><p className="page-sub">Issue, return and renew books</p></div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="card p-5">
          <h3 className="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-2"><BookUp size={16} className="text-blue-500" /> Issue Book</h3>
          <div className="space-y-3">
            <div><label className="form-label">Member Card No</label><input className="form-input" value={issueForm.card_no} onChange={e => setIssueForm(p => ({ ...p, card_no: e.target.value }))} placeholder="e.g. LC00001" /></div>
            <div><label className="form-label">Accession No</label><input className="form-input" value={issueForm.accession_no} onChange={e => setIssueForm(p => ({ ...p, accession_no: e.target.value }))} placeholder="scan / type" /></div>
            <button onClick={() => issueMut.mutate()} disabled={!issueForm.card_no || !issueForm.accession_no || issueMut.isPending} className="btn-primary flex items-center gap-2 disabled:opacity-50">{issueMut.isPending ? <Loader2 size={14} className="animate-spin" /> : <BookUp size={14} />} Issue</button>
          </div>
        </div>
        <div className="card p-5">
          <h3 className="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-2"><BookDown size={16} className="text-green-500" /> Return Book</h3>
          <div className="space-y-3">
            <div><label className="form-label">Accession No</label><input className="form-input" value={returnAcc} onChange={e => setReturnAcc(e.target.value)} placeholder="scan / type" /></div>
            <button onClick={() => returnMut.mutate(returnAcc)} disabled={!returnAcc || returnMut.isPending} className="btn-primary flex items-center gap-2 disabled:opacity-50">{returnMut.isPending ? <Loader2 size={14} className="animate-spin" /> : <BookDown size={14} />} Return</button>
          </div>
        </div>
      </div>

      <div className="card overflow-hidden">
        <div className="flex items-center gap-2 px-5 py-3 border-b border-gray-100">
          {['issued', 'overdue', 'returned'].map(t => (
            <button key={t} onClick={() => setTab(t)} className={`px-3 py-1.5 text-sm font-medium rounded-lg capitalize ${tab === t ? 'bg-blue-600 text-white' : 'text-gray-600 hover:bg-gray-100'}`}>{t}</button>
          ))}
        </div>
        {isLoading ? <div className="p-10 text-center text-sm text-gray-400">Loading…</div> : rows.length === 0 ? <div className="p-10 text-center text-sm text-gray-400">Nothing here.</div> : (
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead><tr>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Accession</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Book</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Member</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Due</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Status</th>
                {tab !== 'returned' && <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Actions</th>}
              </tr></thead>
              <tbody className="divide-y divide-gray-100">
                {rows.map(r => {
                  const overdue = !r.return_date && r.due_date < today
                  return (
                    <tr key={r.id} className="hover:bg-gray-50">
                      <td className="px-4 py-3 font-mono text-gray-700">{r.accession_no}</td>
                      <td className="px-4 py-3 text-gray-800">{r.book_title}</td>
                      <td className="px-4 py-3 text-gray-600">{r.member_name} <span className="text-xs text-gray-400">({r.card_no})</span></td>
                      <td className={`px-4 py-3 ${overdue ? 'text-red-600 font-semibold' : 'text-gray-600'}`}>{r.due_date}{r.renew_count > 0 && <span className="text-xs text-gray-400"> · R{r.renew_count}</span>}</td>
                      <td className="px-4 py-3">{r.return_date ? <span className="badge badge-gray">Returned</span> : overdue ? <span className="badge badge-red">Overdue</span> : <span className="badge badge-blue">Issued</span>}{r.fine_amount > 0 && <span className="ml-1 badge badge-yellow">₹{r.fine_amount}</span>}</td>
                      {tab !== 'returned' && (
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1">
                            <button onClick={() => returnMut.mutate(r.accession_no)} title="Return" className="p-1.5 hover:bg-green-50 rounded text-green-600"><BookDown size={15} /></button>
                            <button onClick={() => renewMut.mutate(r.id)} title="Renew" className="p-1.5 hover:bg-blue-50 rounded text-blue-500"><RefreshCw size={15} /></button>
                            <button onClick={() => { if (confirm('Mark this book lost?')) lostMut.mutate(r.id) }} title="Mark lost" className="p-1.5 hover:bg-red-50 rounded text-red-400"><AlertTriangle size={15} /></button>
                          </div>
                        </td>
                      )}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
