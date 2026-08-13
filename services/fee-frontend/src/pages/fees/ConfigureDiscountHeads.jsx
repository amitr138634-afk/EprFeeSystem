import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { Percent, Plus, Edit, Trash2, Save, X } from 'lucide-react'
import { feeApi } from '../../services/api'
import useAuthStore from '../../store/authStore'
import { confirmDelete } from '../../utils/confirmDelete'

const listOf = (r) => r.data.results || r.data

export default function ConfigureDiscountHeads() {
  const qc = useQueryClient()
  const activeSession = useAuthStore(s => s.currentSession?.session_year) || ''
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [name, setName] = useState('')
  const [rules, setRules] = useState({}) // { [head_number]: { type: 'percent'|'amount', value: '' } }

  const { data: feeHeadsData } = useQuery({
    queryKey: ['fee-heads-for-discount', activeSession],
    queryFn: () => feeApi.heads().then(listOf),
  })

  const { data: categories = [], isLoading } = useQuery({
    queryKey: ['discount-categories'],
    queryFn: () => feeApi.discountCategories().then(listOf),
  })

  // Distinct head names defined for the session (head1..head20 row -> [{number, name}])
  const heads = []
  if (feeHeadsData && feeHeadsData.length > 0) {
    const row = feeHeadsData[0]
    for (let i = 1; i <= 20; i++) {
      const headName = row[`head${i}`]
      if (headName && headName.trim()) heads.push({ number: i, name: headName.trim() })
    }
  }

  const resetForm = () => {
    setName('')
    setRules({})
    setEditingId(null)
    setShowForm(false)
  }

  const setRule = (headNo, field, value) =>
    setRules(prev => ({ ...prev, [headNo]: { ...(prev[headNo] || { type: 'percent', value: '' }), [field]: value } }))

  const saveMutation = useMutation({
    mutationFn: () => {
      const payload = { name, session: activeSession }
      for (const h of heads) {
        const r = rules[h.number]
        payload[`head${h.number}_type`] = r?.value ? r.type : null
        payload[`head${h.number}_value`] = r?.value ? r.value : null
      }
      return editingId ? feeApi.updateDiscountCategory(editingId, payload) : feeApi.createDiscountCategory(payload)
    },
    onSuccess: () => {
      toast.success(editingId ? 'Category updated!' : 'Category created!')
      qc.invalidateQueries(['discount-categories'])
      resetForm()
    },
    onError: (e) => toast.error(e.response?.data?.detail || 'Failed to save category'),
  })

  const toggleMutation = useMutation({
    mutationFn: (cat) => feeApi.updateDiscountCategory(cat.id, { status: !cat.status }),
    onSuccess: () => qc.invalidateQueries(['discount-categories']),
    onError: () => toast.error('Failed to update status'),
  })

  const deleteMutation = useMutation({
    mutationFn: (id) => feeApi.deleteDiscountCategory(id),
    onSuccess: () => { toast.success('Category deleted'); qc.invalidateQueries(['discount-categories']) },
    onError: () => toast.error('Failed to delete category'),
  })

  const openAdd = () => { resetForm(); setShowForm(true) }
  const openEdit = (cat) => {
    setEditingId(cat.id)
    setName(cat.name)
    const r = {}
    for (const h of heads) {
      const type = cat[`head${h.number}_type`]
      const value = cat[`head${h.number}_value`]
      if (type && value != null) r[h.number] = { type, value: String(value) }
    }
    setRules(r)
    setShowForm(true)
  }

  const ruleCount = (cat) => heads.filter(h => cat[`head${h.number}_type`] && cat[`head${h.number}_value`] != null).length

  return (
    <div className="space-y-6">
      <div className="page-header">
        <div className="flex items-center gap-3">
          <div className="page-icon"><Percent size={20} /></div>
          <div>
            <h1 className="page-title">Configure Discount Heads</h1>
            <p className="page-sub">Define discount categories — each fee head can get its own percent or flat amount rule</p>
          </div>
        </div>
        <button onClick={openAdd} className="btn-primary"><Plus size={16} /> Add Category</button>
      </div>

      {showForm && (
        <div className="card p-5 space-y-5 border-l-4 border-l-green-600">
          <div className="flex items-center justify-between">
            <h3 className="section-title mb-0">{editingId ? 'Edit Category' : 'New Discount Category'}</h3>
            <button onClick={resetForm} className="btn-icon"><X size={16} /></button>
          </div>

          <div className="max-w-sm">
            <label className="form-label">Category Name *</label>
            <input className="form-input" value={name} onChange={e => setName(e.target.value)} placeholder="e.g., Staff Ward, Sibling Discount" autoFocus />
          </div>

          {heads.length === 0 ? (
            <p className="text-sm text-gray-400">No fee heads defined for this session yet. Define them under Fee Setup &gt; Define Fee Heads first.</p>
          ) : (
            <div className="space-y-3">
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Per-Head Discount Rule</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {heads.map(h => {
                  const r = rules[h.number] || { type: 'percent', value: '' }
                  return (
                    <div key={h.number} className="rounded-xl border border-gray-200 p-3 space-y-2">
                      <p className="text-sm font-semibold text-gray-800">{h.name}</p>
                      <div className="flex gap-2">
                        <select className="form-select text-xs py-1.5 w-28" value={r.type} onChange={e => setRule(h.number, 'type', e.target.value)}>
                          <option value="percent">Percent</option>
                          <option value="amount">Amount</option>
                        </select>
                        <input
                          type="number" min="0" step="0.01"
                          className="form-input text-xs py-1.5 flex-1"
                          placeholder={r.type === 'percent' ? '%' : '₹'}
                          value={r.value}
                          onChange={e => setRule(h.number, 'value', e.target.value)}
                        />
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          <div className="flex justify-end gap-3 pt-2 border-t border-gray-100">
            <button onClick={resetForm} className="btn-secondary">Cancel</button>
            <button onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending || !name} className="btn-primary">
              <Save size={16} /> {saveMutation.isPending ? 'Saving...' : 'Save Category'}
            </button>
          </div>
        </div>
      )}

      <div className="table-container">
        <table className="data-table">
          <thead>
            <tr><th>Category Name</th><th>Heads Configured</th><th>Status</th><th className="text-center">Actions</th></tr>
          </thead>
          <tbody>
            {isLoading && <tr><td colSpan={4} className="text-center py-8 text-gray-400">Loading...</td></tr>}
            {!isLoading && categories.length === 0 && <tr><td colSpan={4} className="text-center py-8 text-gray-400">No discount categories defined yet</td></tr>}
            {categories.map(cat => (
              <tr key={cat.id}>
                <td className="font-medium text-gray-900">{cat.name}</td>
                <td><span className="badge-gray">{ruleCount(cat)} head{ruleCount(cat) !== 1 ? 's' : ''}</span></td>
                <td>
                  <button onClick={() => toggleMutation.mutate(cat)} className={cat.status ? 'badge-green' : 'badge-gray'}>
                    <span className={`badge-dot ${cat.status ? 'bg-green-500' : 'bg-gray-400'}`} />
                    {cat.status ? 'Active' : 'Inactive'}
                  </button>
                </td>
                <td className="text-center">
                  <div className="flex items-center justify-center gap-1">
                    <button onClick={() => openEdit(cat)} className="btn-icon-edit"><Edit size={14} /></button>
                    <button onClick={async () => { if (await confirmDelete('This discount category will be permanently deleted.')) deleteMutation.mutate(cat.id) }} className="btn-icon-delete"><Trash2 size={14} /></button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
