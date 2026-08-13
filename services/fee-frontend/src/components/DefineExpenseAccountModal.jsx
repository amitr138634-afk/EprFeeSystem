import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { Landmark, X, Plus, Edit, Trash2, Save, Sparkles } from 'lucide-react'
import { feeApi } from '../services/api'
import { confirmDelete } from '../utils/confirmDelete'

const listOf = (r) => r.data.results || r.data
const inr = (v) => `₹${Number(v || 0).toLocaleString('en-IN')}`
const EMPTY = { name: '', account_type: 'cash', bank_name: '', account_number: '', opening_balance: '' }

export default function DefineExpenseAccountModal({ onClose }) {
  const qc = useQueryClient()
  const [editId, setEditId] = useState(null)
  const [form, setForm] = useState(EMPTY)

  const { data: accounts = [], isLoading } = useQuery({
    queryKey: ['expense-accounts'],
    queryFn: () => feeApi.expenseAccounts().then(listOf),
  })
  const { data: feeTotal } = useQuery({
    queryKey: ['total-fee-collected'],
    queryFn: () => feeApi.totalFeeCollected().then(r => r.data.total_fee_collected),
  })

  const saveMutation = useMutation({
    mutationFn: () => editId ? feeApi.updateExpenseAccount(editId, form) : feeApi.createExpenseAccount(form),
    onSuccess: () => {
      toast.success(editId ? 'Account updated!' : 'Account added!')
      qc.invalidateQueries(['expense-accounts'])
      setForm(EMPTY); setEditId(null)
    },
    onError: (e) => toast.error(e.response?.data?.name?.[0] || e.response?.data?.detail || 'Failed to save account'),
  })

  const deleteMutation = useMutation({
    mutationFn: (id) => feeApi.deleteExpenseAccount(id),
    onSuccess: () => { toast.success('Account deleted'); qc.invalidateQueries(['expense-accounts']) },
    onError: () => toast.error('Failed to delete — it may have expenses posted against it'),
  })

  const openAdd = () => { setEditId(null); setForm(EMPTY) }
  const openEdit = (a) => {
    setEditId(a.id)
    setForm({ name: a.name, account_type: a.account_type, bank_name: a.bank_name || '', account_number: a.account_number || '', opening_balance: a.opening_balance })
  }
  const cancelEdit = () => { setEditId(null); setForm(EMPTY) }

  // Suggests the school's total fee collected as the opening balance for a
  // NEW account — the money in the till ultimately came from fee collection.
  // Editable before save; only fills the field, never overwrites a typed value.
  const useFeeTotal = () => setForm(f => ({ ...f, opening_balance: feeTotal ?? 0 }))

  return (
    <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget) onClose() }}>
      <div className="modal-box max-w-lg">
        <div className="modal-header">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 flex items-center justify-center text-emerald-600">
              <Landmark size={18} />
            </div>
            <p className="modal-title">Define Accounts</p>
          </div>
          <button onClick={onClose} className="btn-icon"><X size={18} /></button>
        </div>

        <div className="modal-body space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="form-label">Account Name</label>
              <input className="form-input" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="e.g. Cash, SBI Current A/C" />
            </div>
            <div>
              <label className="form-label">Type</label>
              <select className="form-select" value={form.account_type} onChange={e => setForm(f => ({ ...f, account_type: e.target.value }))}>
                <option value="cash">Cash</option>
                <option value="bank">Bank</option>
              </select>
            </div>
            {form.account_type === 'bank' && (
              <>
                <div>
                  <label className="form-label">Bank Name</label>
                  <input className="form-input" value={form.bank_name} onChange={e => setForm(f => ({ ...f, bank_name: e.target.value }))} placeholder="e.g. State Bank of India" />
                </div>
                <div>
                  <label className="form-label">Account Number</label>
                  <input className="form-input" value={form.account_number} onChange={e => setForm(f => ({ ...f, account_number: e.target.value }))} placeholder="Account number" />
                </div>
              </>
            )}
            <div className="sm:col-span-2">
              <div className="flex items-center justify-between mb-1">
                <label className="form-label mb-0">Opening Balance</label>
                {!editId && (
                  <button type="button" onClick={useFeeTotal} className="text-[11px] font-semibold text-blue-600 hover:underline flex items-center gap-1">
                    <Sparkles size={11} /> Use total fee collected ({inr(feeTotal ?? 0)})
                  </button>
                )}
              </div>
              <input type="number" className="form-input" value={form.opening_balance} onChange={e => setForm(f => ({ ...f, opening_balance: e.target.value }))} placeholder="0.00" />
            </div>
          </div>

          <div className="flex gap-2">
            <button
              onClick={() => saveMutation.mutate()}
              disabled={!form.name.trim() || saveMutation.isPending}
              className="btn-primary"
            >
              {editId ? <Save size={15} /> : <Plus size={15} />} {editId ? 'Update Account' : 'Add Account'}
            </button>
            {editId && <button onClick={cancelEdit} className="btn-secondary">Cancel</button>}
            {!editId && form.name && <button onClick={openAdd} className="btn-secondary">Clear</button>}
          </div>

          <div className="max-h-56 overflow-y-auto space-y-1.5 pr-1 pt-2 border-t border-gray-100 dark:border-slate-800">
            {isLoading && <p className="text-sm text-gray-400 py-3 text-center">Loading...</p>}
            {!isLoading && accounts.length === 0 && <p className="text-sm text-gray-400 py-3 text-center">No accounts defined yet</p>}
            {accounts.map(a => (
              <div key={a.id} className="flex items-center justify-between px-3 py-2 rounded-lg border border-gray-200 dark:border-slate-700">
                <div>
                  <p className="text-sm font-medium text-gray-800 dark:text-slate-200">{a.name} <span className="text-gray-400 font-normal">({a.account_type})</span></p>
                  <p className="text-xs text-gray-500">Balance: <span className="font-semibold text-emerald-600">{inr(a.balance)}</span></p>
                </div>
                <div className="flex items-center gap-1">
                  <button onClick={() => openEdit(a)} className="btn-icon-edit" title="Edit"><Edit size={13} /></button>
                  <button onClick={async () => { if (await confirmDelete(`"${a.name}" will be permanently deleted.`)) deleteMutation.mutate(a.id) }} className="btn-icon-delete" title="Delete"><Trash2 size={13} /></button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="modal-footer">
          <button onClick={onClose} className="btn-secondary">Close</button>
        </div>
      </div>
    </div>
  )
}
