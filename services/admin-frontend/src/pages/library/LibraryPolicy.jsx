import { useState, useEffect } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Save, Loader2 } from 'lucide-react'
import toast from 'react-hot-toast'
import { libraryApi } from '../../services/api'

const listOf = (r) => r.data.results || r.data
const FIELDS = [
  ['loan_period_days', 'Loan period (days)'], ['max_renewals', 'Max renewals'], ['grace_days', 'Grace days'],
  ['fine_per_day', 'Fine / day (₹)'], ['max_fine', 'Max fine (₹, 0=no cap)'], ['max_books_allowed', 'Max books allowed'],
  ['block_on_pending_fine', 'Block if pending fine > (₹, 0=never)'], ['lost_charge_value', 'Lost charge value (₹)'],
]

function PolicyCard({ memberType, existing }) {
  const qc = useQueryClient()
  const [form, setForm] = useState({})
  useEffect(() => {
    setForm(existing || {
      member_type: memberType, loan_period_days: 14, max_renewals: 1, grace_days: 0,
      fine_per_day: 1, max_fine: 0, max_books_allowed: 3, block_on_pending_fine: 0,
      lost_charge_mode: 'copy_price', lost_charge_value: 0,
    })
  }, [existing, memberType])

  const saveMut = useMutation({
    mutationFn: () => existing ? libraryApi.updatePolicy(existing.id, form) : libraryApi.createPolicy({ ...form, member_type: memberType }),
    onSuccess: () => { qc.invalidateQueries(['lib-policies']); toast.success(`${memberType} policy saved`) },
    onError: (e) => toast.error(e.response?.data?.detail || 'Failed'),
  })

  return (
    <div className="card p-5">
      <h3 className="text-sm font-semibold text-gray-700 mb-3 capitalize">{memberType} Policy</h3>
      <div className="grid grid-cols-2 gap-3">
        {FIELDS.map(([k, label]) => (
          <div key={k}><label className="form-label">{label}</label>
            <input type="number" step="0.01" className="form-input" value={form[k] ?? ''} onChange={e => setForm(p => ({ ...p, [k]: e.target.value }))} /></div>
        ))}
        <div className="col-span-2"><label className="form-label">Lost charge mode</label>
          <select className="form-select" value={form.lost_charge_mode || 'copy_price'} onChange={e => setForm(p => ({ ...p, lost_charge_mode: e.target.value }))}>
            <option value="copy_price">Copy price</option><option value="flat">Flat amount</option><option value="multiple_of_price">Multiple of price</option>
          </select></div>
      </div>
      <button onClick={() => saveMut.mutate()} disabled={saveMut.isPending} className="btn-primary flex items-center gap-2 mt-4">{saveMut.isPending ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />} Save</button>
    </div>
  )
}

export default function LibraryPolicy() {
  const { data: policies = [], isLoading } = useQuery({ queryKey: ['lib-policies'], queryFn: () => libraryApi.policies().then(listOf) })
  const byType = Object.fromEntries(policies.map(p => [p.member_type, p]))
  return (
    <div className="space-y-4">
      <div><h1 className="page-title">Library · Policy</h1><p className="page-sub">Separate loan & fine rules for students and staff</p></div>
      {isLoading ? <div className="card p-10 text-center text-sm text-gray-400">Loading…</div> : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <PolicyCard memberType="student" existing={byType.student} />
          <PolicyCard memberType="staff" existing={byType.staff} />
        </div>
      )}
    </div>
  )
}
