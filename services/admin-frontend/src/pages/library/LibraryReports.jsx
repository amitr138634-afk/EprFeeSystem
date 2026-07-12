import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { BarChart3 } from 'lucide-react'
import { libraryApi } from '../../services/api'

const TABS = [
  { key: 'issued', label: 'Issued' },
  { key: 'overdue', label: 'Overdue' },
  { key: 'lost', label: 'Lost' },
  { key: 'popular', label: 'Popular' },
  { key: 'member_history', label: 'Member History' },
]

export default function LibraryReports() {
  const [tab, setTab] = useState('issued')
  const [memberId, setMemberId] = useState('')
  const listOf = (r) => r.data.results || r.data
  const { data: members = [] } = useQuery({ queryKey: ['lib-members-all'], queryFn: () => libraryApi.members().then(listOf) })

  const params = tab === 'member_history' ? { type: tab, member_id: memberId } : { type: tab }
  const { data = [], isFetching } = useQuery({
    queryKey: ['lib-report', tab, memberId],
    queryFn: () => libraryApi.report(params).then(r => r.data),
    enabled: tab !== 'member_history' || !!memberId,
  })

  const renderTable = () => {
    if (tab === 'popular') return (
      <table className="data-table"><thead><tr><th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Book</th><th className="px-4 py-3 text-right text-xs font-semibold text-gray-500 uppercase">Times Issued</th></tr></thead>
        <tbody className="divide-y divide-gray-100">{data.map(r => <tr key={r.book_id}><td className="px-4 py-3 text-gray-800">{r.title}</td><td className="px-4 py-3 text-right font-semibold">{r.issue_count}</td></tr>)}</tbody></table>
    )
    if (tab === 'lost') return (
      <table className="data-table"><thead><tr><th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Accession</th><th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Book</th></tr></thead>
        <tbody className="divide-y divide-gray-100">{data.map(r => <tr key={r.id}><td className="px-4 py-3 font-mono">{r.accession_no}</td><td className="px-4 py-3 text-gray-800">{r.book_title}</td></tr>)}</tbody></table>
    )
    // issued / overdue / member_history use the issue shape
    return (
      <table className="data-table"><thead><tr>
        <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Accession</th>
        <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Book</th>
        <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Member</th>
        <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Issue</th>
        <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Due</th>
        <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Returned</th>
      </tr></thead>
      <tbody className="divide-y divide-gray-100">{data.map(r => (
        <tr key={r.id}><td className="px-4 py-3 font-mono text-gray-700">{r.accession_no}</td><td className="px-4 py-3 text-gray-800">{r.book_title}</td>
          <td className="px-4 py-3 text-gray-600">{r.member_name}</td><td className="px-4 py-3 text-gray-500">{r.issue_date}</td>
          <td className="px-4 py-3 text-gray-500">{r.due_date}</td><td className="px-4 py-3 text-gray-500">{r.return_date || '—'}</td></tr>
      ))}</tbody></table>
    )
  }

  return (
    <div className="space-y-4">
      <div><h1 className="page-title">Library · Reports</h1><p className="page-sub">Circulation analytics</p></div>
      <div className="card p-3 flex flex-wrap items-center gap-2">
        {TABS.map(t => <button key={t.key} onClick={() => setTab(t.key)} className={`px-3 py-1.5 text-sm rounded-lg ${tab === t.key ? 'bg-blue-600 text-white' : 'text-gray-600 hover:bg-gray-100'}`}>{t.label}</button>)}
        {tab === 'member_history' && (
          <select className="form-input py-1 text-sm w-64 ml-2" value={memberId} onChange={e => setMemberId(e.target.value)}>
            <option value="">Select member…</option>
            {members.map(m => <option key={m.id} value={m.id}>{m.member_name} ({m.card_no})</option>)}
          </select>
        )}
      </div>
      <div className="card overflow-hidden">
        {tab === 'member_history' && !memberId ? <div className="p-10 text-center text-sm text-gray-400">Select a member.</div>
          : isFetching ? <div className="p-10 text-center text-sm text-gray-400">Loading…</div>
          : data.length === 0 ? <div className="p-12 text-center"><BarChart3 size={32} className="text-gray-300 mx-auto mb-3" /><p className="text-sm text-gray-400">No data.</p></div>
          : <div className="overflow-x-auto">{renderTable()}</div>}
      </div>
    </div>
  )
}
