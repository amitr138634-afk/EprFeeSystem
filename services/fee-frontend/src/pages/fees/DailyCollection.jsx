import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { CalendarDays } from 'lucide-react'
import { feeApi } from '../../services/api'
import useAuthStore from '../../store/authStore'

const inr = (v) => `₹${Number(v || 0).toLocaleString('en-IN')}`
const today = () => new Date().toISOString().split('T')[0]
const MODE_LABEL = { cash: 'Cash', upi: 'UPI', paytm: 'Paytm', online: 'Online', cheque: 'Cheque', card: 'Card' }

export default function DailyCollection() {
  const activeSession = useAuthStore(s => s.currentSession?.session_year) || ''
  const [date, setDate] = useState(today())

  const { data, isLoading } = useQuery({
    queryKey: ['daily-collection', date, activeSession],
    queryFn: () => feeApi.dailyReport({ date, session: activeSession }).then(r => r.data),
  })

  const byMode = data?.by_payment_mode || []

  return (
    <div className="space-y-6">
      <div className="page-header">
        <div className="flex items-center gap-3">
          <div className="page-icon"><CalendarDays size={20} /></div>
          <div>
            <h1 className="page-title">Daily Collection Report</h1>
            <p className="page-sub">Total fee collected on a chosen date, broken down by payment mode</p>
          </div>
        </div>
      </div>

      <div className="card p-5">
        <div className="max-w-xs">
          <label className="form-label">Date</label>
          <input type="date" className="form-input" value={date} onChange={e => setDate(e.target.value)} />
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        <div className="stat-card"><p className="stat-label">Total Collected</p><p className="stat-value text-green-600">{inr(data?.total_amount)}</p></div>
        <div className="stat-card"><p className="stat-label">Transactions</p><p className="stat-value">{data?.total_receipts || 0}</p></div>
      </div>

      <div className="card p-5">
        <h3 className="section-title">Payment Mode Breakdown</h3>
        {isLoading ? (
          <div className="h-24 skeleton" />
        ) : byMode.length === 0 ? (
          <div className="empty-state">No collections recorded for this date</div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {byMode.map(m => (
              <div key={m.mode} className="rounded-xl border border-gray-100 p-3.5 bg-gray-50/60">
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">{MODE_LABEL[m.mode] || m.mode}</p>
                <p className="text-lg font-bold text-gray-900 mt-1">{inr(m.amount)}</p>
                <p className="text-xs text-gray-400 mt-0.5">{m.count} txn{m.count !== 1 ? 's' : ''}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
