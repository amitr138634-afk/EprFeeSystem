import { useState, useEffect } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { feeApi, masterApi } from '../../services/api'
import useAuthStore from '../../store/authStore'
import toast from 'react-hot-toast'
import { Save, ChevronRight, Calculator } from 'lucide-react'

const MONTHS = ['apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec', 'jan', 'feb', 'mar']
const MONTH_LABELS = ['Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec', 'Jan', 'Feb', 'Mar']

// FeeAmount is one wide row per class+type+session — head1_apr..head20_mar —
// same convention as StudentFeeDetail. Head identity/order comes from that
// session's Fee Heads (FeeHead.head1..head20), not stored on FeeAmount itself.
function emptyHeadAmounts() {
  const amounts = {}
  for (let i = 1; i <= 20; i++) {
    for (const m of MONTHS) amounts[`head${i}_${m}`] = 0
  }
  return amounts
}

export default function DefineFeeAmount() {
  const queryClient = useQueryClient()
  // The active session (from the logged-in JWT) still scopes every query and
  // gets injected into every created row server-side — it's just no longer a
  // UI-editable field. Included in query keys so switching sessions refetches.
  const activeSession = useAuthStore(s => s.currentSession?.session_year) || ''
  const [filters, setFilters] = useState({
    class_id: '',
    type: ''
  })
  const [showTable, setShowTable] = useState(false)
  const [recordId, setRecordId] = useState(null)
  const [headNames, setHeadNames] = useState([])
  const [amounts, setAmounts] = useState(emptyHeadAmounts())

  // Fetch classes
  const { data: classes = [] } = useQuery({
    queryKey: ['class-master'],
    queryFn: () => masterApi.classes().then(r => r.data.results || r.data)
  })

  // Fetch fee heads
  const { data: feeHeadsData } = useQuery({
    queryKey: ['fee-heads', activeSession],
    queryFn: () => feeApi.heads().then(r => r.data.results || r.data),
    enabled: !!activeSession
  })

  // Fetch existing fee amount row for this class+type (at most one — unique
  // per class+type+session)
  const { data: existingAmounts = [], refetch } = useQuery({
    queryKey: ['fee-amounts', activeSession, filters],
    queryFn: () => feeApi.amounts(filters).then(r => r.data.results || r.data),
    enabled: showTable && !!filters.class_id && !!filters.type
  })

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => feeApi.updateAmount(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries(['fee-amounts'])
      toast.success('Fee amounts saved successfully!')
      refetch()
    },
    onError: () => toast.error('Failed to save fee amounts')
  })

  const createMutation = useMutation({
    mutationFn: (data) => feeApi.createAmount(data),
    onSuccess: (res) => {
      const created = Array.isArray(res.data) ? res.data[0] : res.data
      setRecordId(created?.id ?? null)
      queryClient.invalidateQueries(['fee-amounts'])
      toast.success('Fee amounts created successfully!')
      refetch()
    },
    onError: () => toast.error('Failed to save fee amounts')
  })

  const handleSubmit = (e) => {
    e.preventDefault()

    if (!filters.class_id || !filters.type) {
      toast.error('Please select class and type')
      return
    }

    const names = []
    if (feeHeadsData && feeHeadsData.length > 0) {
      const headData = feeHeadsData[0]
      for (let i = 1; i <= 20; i++) {
        const headName = headData[`head${i}`]
        if (headName && headName.trim()) names.push(headName.trim())
      }
    }

    const existing = existingAmounts[0]
    setRecordId(existing?.id ?? null)
    const initialAmounts = emptyHeadAmounts()
    if (existing) {
      for (let i = 1; i <= 20; i++) {
        for (const m of MONTHS) {
          const key = `head${i}_${m}`
          if (existing[key] !== undefined) initialAmounts[key] = existing[key]
        }
      }
    }

    setHeadNames(names)
    setAmounts(initialAmounts)
    setShowTable(true)
  }

  // existingAmounts arrives async (after showTable flips true) — reconcile
  // once the query resolves so re-submitting the same class/type reloads
  // saved values instead of a blank grid.
  useEffect(() => {
    if (!showTable) return
    const existing = existingAmounts[0]
    setRecordId(existing?.id ?? null)
    if (existing) {
      setAmounts(prev => {
        const next = { ...prev }
        for (let i = 1; i <= 20; i++) {
          for (const m of MONTHS) {
            const key = `head${i}_${m}`
            if (existing[key] !== undefined) next[key] = existing[key]
          }
        }
        return next
      })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [existingAmounts, showTable])

  const handleAmountChange = (headIndex, month, value) => {
    setAmounts(prev => ({ ...prev, [`head${headIndex}_${month}`]: parseFloat(value) || 0 }))
  }

  const handleSave = async () => {
    if (headNames.length === 0) {
      toast.error('No fee amounts to save')
      return
    }

    const payload = {
      class_id: parseInt(filters.class_id),
      type: filters.type,
      ...amounts,
    }

    if (recordId) {
      await updateMutation.mutateAsync({ id: recordId, data: payload })
    } else {
      await createMutation.mutateAsync(payload)
    }
  }

  const saving = updateMutation.isPending || createMutation.isPending

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="page-icon"><Calculator size={20} /></div>
        <div>
          <h1 className="page-title">Define Fee Amount</h1>
          <p className="page-sub">Set fee amounts for each class</p>
        </div>
      </div>

      <div className="card p-5">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="form-label">Select Class *</label>
              <select
                value={filters.class_id}
                onChange={(e) => setFilters({ ...filters, class_id: e.target.value })}
                className="form-select"
                required
              >
                <option value="">-- Select Class --</option>
                {classes.filter(c => c.status).map(cls => (
                  <option key={cls.id} value={cls.id}>{cls.class_name}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="form-label">Type *</label>
              <select
                value={filters.type}
                onChange={(e) => setFilters({ ...filters, type: e.target.value })}
                className="form-select"
                required
              >
                <option value="">-- Select Type --</option>
                <option value="old">Old</option>
                <option value="new">New</option>
              </select>
            </div>
          </div>

          <button type="submit" className="btn-primary">Submit <ChevronRight size={16} /></button>
        </form>
      </div>

      {showTable && headNames.length > 0 && (
        <div className="table-container">
          <div className="px-5 py-4 border-b border-gray-100 flex justify-between items-center">
            <h2 className="section-title mb-0">Fee Structure</h2>
            <button onClick={handleSave} disabled={saving} className="btn-primary btn-sm">
              <Save size={14} /> {saving ? 'Saving...' : 'Save All'}
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th className="w-40">Fee Head</th>
                  {MONTH_LABELS.map((month, idx) => (
                    <th key={idx} className="text-center w-28 px-1.5">{month}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {headNames.map((name, headIdx) => {
                  const headIndex = headIdx + 1
                  return (
                    <tr key={headIndex}>
                      <td className="font-medium text-gray-900 px-2 py-2">{name}</td>
                      {MONTHS.map((month) => (
                        <td key={month} className="px-1.5 py-2">
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={amounts[`head${headIndex}_${month}`]}
                            onChange={(e) => handleAmountChange(headIndex, month, e.target.value)}
                            className="form-input no-spinner text-xs py-1.5 px-1.5 text-right w-full min-w-0"
                          />
                        </td>
                      ))}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {showTable && headNames.length === 0 && (
        <div className="card empty-state">
          No fee heads configured for this session. Please define fee heads first.
        </div>
      )}
    </div>
  )
}
