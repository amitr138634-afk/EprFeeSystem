import { useState, useMemo } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import {
  Receipt, Tags, Layers, Landmark, Plus, Edit, Trash2, Save, X,
  Wallet, TrendingDown, TrendingUp, Filter,
} from 'lucide-react'
import { feeApi } from '../../services/api'
import { confirmDelete } from '../../utils/confirmDelete'
import DefineExpenseHeadModal from '../../components/DefineExpenseHeadModal'
import DefineExpenseSubheadModal from '../../components/DefineExpenseSubheadModal'
import DefineExpenseAccountModal from '../../components/DefineExpenseAccountModal'

const listOf = (r) => r.data.results || r.data
const inr = (v) => `₹${Number(v || 0).toLocaleString('en-IN')}`
const today = () => new Date().toISOString().slice(0, 10)
const EMPTY = { date: today(), account: '', head: '', subhead: '', amount: '', paid_to: '', remarks: '' }

export default function DailyExpense() {
  const qc = useQueryClient()
  const [activeModal, setActiveModal] = useState(null) // 'head' | 'subhead' | 'account' | null
  const [showForm, setShowForm] = useState(false)
  const [editId, setEditId] = useState(null)
  const [form, setForm] = useState(EMPTY)
  const [filterAccount, setFilterAccount] = useState('')

  const { data: heads = [] } = useQuery({ queryKey: ['expense-heads'], queryFn: () => feeApi.expenseHeads().then(listOf) })
  const { data: subheads = [] } = useQuery({ queryKey: ['expense-subheads'], queryFn: () => feeApi.expenseSubheads().then(listOf) })
  const { data: accounts = [] } = useQuery({ queryKey: ['expense-accounts'], queryFn: () => feeApi.expenseAccounts().then(listOf) })

  const params = filterAccount ? { account_id: filterAccount } : {}
  const { data: expenses = [], isLoading } = useQuery({
    queryKey: ['daily-expenses', params],
    queryFn: () => feeApi.dailyExpenses(params).then(listOf),
  })

  const subheadsForHead = useMemo(() => subheads.filter(s => String(s.head) === String(form.head)), [subheads, form.head])

  const saveMutation = useMutation({
    mutationFn: () => {
      const payload = { ...form, subhead: form.subhead || null }
      return editId ? feeApi.updateDailyExpense(editId, payload) : feeApi.createDailyExpense(payload)
    },
    onSuccess: () => {
      toast.success(editId ? 'Expense updated!' : 'Expense recorded!')
      qc.invalidateQueries(['daily-expenses'])
      qc.invalidateQueries(['expense-accounts'])
      closeForm()
    },
    onError: (e) => toast.error(e.response?.data?.detail || 'Failed to save expense'),
  })

  const deleteMutation = useMutation({
    mutationFn: (id) => feeApi.deleteDailyExpense(id),
    onSuccess: () => {
      toast.success('Expense deleted')
      qc.invalidateQueries(['daily-expenses'])
      qc.invalidateQueries(['expense-accounts'])
    },
    onError: () => toast.error('Failed to delete expense'),
  })

  const openAdd = () => { setEditId(null); setForm(EMPTY); setShowForm(true) }
  const openEdit = (exp) => {
    setEditId(exp.id)
    setForm({
      date: exp.date, account: String(exp.account), head: String(exp.head),
      subhead: exp.subhead ? String(exp.subhead) : '', amount: exp.amount,
      paid_to: exp.paid_to || '', remarks: exp.remarks || '',
    })
    setShowForm(true)
  }
  const closeForm = () => { setShowForm(false); setEditId(null); setForm(EMPTY) }

  const totalOpening = accounts.reduce((s, a) => s + Number(a.opening_balance || 0), 0)
  const totalBalance = accounts.reduce((s, a) => s + Number(a.balance || 0), 0)
  const totalSpent = totalOpening - totalBalance

  return (
    <div className="space-y-6">
      <div className="page-header">
        <div className="flex items-center gap-3">
          <div className="page-icon"><Receipt size={20} /></div>
          <div>
            <h1 className="page-title">Daily Expense</h1>
            <p className="page-sub">Record day-to-day school expenses against defined heads and accounts</p>
          </div>
        </div>
        <button onClick={openAdd} className="btn-primary"><Plus size={16} /> Add Expense</button>
      </div>

      {/* Define Head / Subhead / Account */}
      <div className="flex flex-wrap gap-3">
        <button onClick={() => setActiveModal('head')} className="btn-secondary"><Tags size={15} /> Define Head</button>
        <button onClick={() => setActiveModal('subhead')} className="btn-secondary"><Layers size={15} /> Define Subheads</button>
        <button onClick={() => setActiveModal('account')} className="btn-secondary"><Landmark size={15} /> Define Accounts</button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        <div className="card p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 icon-bg-blue"><Wallet size={18} /></div>
          <div>
            <p className="text-xl font-semibold text-gray-900 dark:text-white">{inr(totalOpening)}</p>
            <p className="text-[11px] text-gray-400 font-medium uppercase tracking-wide">Opening Balance</p>
          </div>
        </div>
        <div className="card p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 icon-bg-amber"><TrendingDown size={18} /></div>
          <div>
            <p className="text-xl font-semibold text-gray-900 dark:text-white">{inr(totalSpent)}</p>
            <p className="text-[11px] text-gray-400 font-medium uppercase tracking-wide">Total Spent</p>
          </div>
        </div>
        <div className="card p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 icon-bg-emerald"><TrendingUp size={18} /></div>
          <div>
            <p className="text-xl font-semibold text-gray-900 dark:text-white">{inr(totalBalance)}</p>
            <p className="text-[11px] text-gray-400 font-medium uppercase tracking-wide">Net Balance</p>
          </div>
        </div>
      </div>

      {/* Add/Edit Expense form */}
      {showForm && (
        <div className="card p-5 space-y-4 border-l-4 border-l-blue-500">
          <div className="flex items-center justify-between">
            <h3 className="section-title mb-0">{editId ? 'Edit Expense' : 'New Expense'}</h3>
            <button onClick={closeForm} className="btn-icon"><X size={16} /></button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="form-label">Date</label>
              <input type="date" className="form-input" value={form.date} onChange={e => setForm(f => ({ ...f, date: e.target.value }))} />
            </div>
            <div>
              <label className="form-label">Account</label>
              <select className="form-select" value={form.account} onChange={e => setForm(f => ({ ...f, account: e.target.value }))}>
                <option value="">Select Account</option>
                {accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            </div>
            <div>
              <label className="form-label">Amount</label>
              <input type="number" className="form-input" value={form.amount} onChange={e => setForm(f => ({ ...f, amount: e.target.value }))} placeholder="0.00" />
            </div>
            <div>
              <label className="form-label">Head</label>
              <select className="form-select" value={form.head} onChange={e => setForm(f => ({ ...f, head: e.target.value, subhead: '' }))}>
                <option value="">Select Head</option>
                {heads.map(h => <option key={h.id} value={h.id}>{h.name}</option>)}
              </select>
            </div>
            <div>
              <label className="form-label">Subhead (optional)</label>
              <select className="form-select" value={form.subhead} onChange={e => setForm(f => ({ ...f, subhead: e.target.value }))} disabled={!form.head}>
                <option value="">{form.head ? 'None' : 'Select a head first'}</option>
                {subheadsForHead.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
            <div>
              <label className="form-label">Paid To (optional)</label>
              <input className="form-input" value={form.paid_to} onChange={e => setForm(f => ({ ...f, paid_to: e.target.value }))} placeholder="e.g. vendor / person name" />
            </div>
            <div className="sm:col-span-2 lg:col-span-3">
              <label className="form-label">Remarks</label>
              <input className="form-input" value={form.remarks} onChange={e => setForm(f => ({ ...f, remarks: e.target.value }))} placeholder="Optional note" />
            </div>
          </div>
          <div className="flex gap-3">
            <button
              onClick={() => saveMutation.mutate()}
              disabled={!form.account || !form.head || !form.amount || saveMutation.isPending}
              className="btn-primary"
            >
              <Save size={16} /> {saveMutation.isPending ? 'Saving...' : editId ? 'Update Expense' : 'Save Expense'}
            </button>
            <button onClick={closeForm} className="btn-secondary">Cancel</button>
          </div>
        </div>
      )}

      {/* Filter */}
      <div className="flex items-center gap-3">
        <Filter size={14} className="text-gray-400" />
        <select className="form-select max-w-xs" value={filterAccount} onChange={e => setFilterAccount(e.target.value)}>
          <option value="">All Accounts</option>
          {accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
        </select>
      </div>

      {/* Expense list */}
      <div className="table-container">
        <table className="data-table">
          <thead>
            <tr>
              <th>Date</th><th>Account</th><th>Head</th><th>Subhead</th>
              <th>Paid To</th><th className="text-right">Amount</th><th className="text-center">Actions</th>
            </tr>
          </thead>
          <tbody>
            {isLoading && <tr><td colSpan={7} className="text-center py-8 text-gray-400">Loading...</td></tr>}
            {!isLoading && expenses.length === 0 && <tr><td colSpan={7} className="text-center py-8 text-gray-400">No expenses recorded yet</td></tr>}
            {expenses.map(exp => (
              <tr key={exp.id}>
                <td>{exp.date}</td>
                <td>{exp.account_name}</td>
                <td className="font-medium text-gray-900 dark:text-white">{exp.head_name}</td>
                <td>{exp.subhead_name || '—'}</td>
                <td>{exp.paid_to || '—'}</td>
                <td className="text-right font-semibold text-red-600">{inr(exp.amount)}</td>
                <td className="text-center">
                  <div className="flex items-center justify-center gap-1">
                    <button onClick={() => openEdit(exp)} className="btn-icon-edit" title="Edit"><Edit size={14} /></button>
                    <button onClick={async () => { if (await confirmDelete('This expense will be permanently deleted.')) deleteMutation.mutate(exp.id) }} className="btn-icon-delete" title="Delete"><Trash2 size={14} /></button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {activeModal === 'head' && <DefineExpenseHeadModal onClose={() => setActiveModal(null)} />}
      {activeModal === 'subhead' && <DefineExpenseSubheadModal onClose={() => setActiveModal(null)} />}
      {activeModal === 'account' && <DefineExpenseAccountModal onClose={() => setActiveModal(null)} />}
    </div>
  )
}
