import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import {
  BookOpen, Plus, Edit, Trash2, X, ChevronDown, ChevronUp,
  IndianRupee, Package, ToggleLeft, ToggleRight, BookMarked,
  Save, GraduationCap,
} from 'lucide-react'
import { feeApi, masterApi } from '../../services/api'
import { confirmDelete } from '../../utils/confirmDelete'

const listOf = r => r.data.results || r.data
const inr    = v => `₹${Number(v || 0).toLocaleString('en-IN')}`
const EMPTY_SET  = { name: '', class_id: '', total_amount: '' }

export default function BookSets() {
  const qc = useQueryClient()

  /* form state */
  const [showForm, setShowForm] = useState(false)
  const [editId,   setEditId]   = useState(null)
  const [form,     setForm]     = useState(EMPTY_SET)
  const [expanded, setExpanded] = useState(null) // which book set is expanded

  const { data: classes  = [] } = useQuery({ queryKey: ['cls-books'],  queryFn: () => masterApi.classes().then(listOf) })
  const { data: bookSets = [], isLoading } = useQuery({ queryKey: ['book-sets'], queryFn: () => feeApi.bookSets().then(listOf) })

  const saveMutation = useMutation({
    mutationFn: () => {
      const cls = classes.find(c => String(c.id) === String(form.class_id))
      const payload = { name: form.name, class_id: form.class_id, class_name: cls?.class_name || '', total_amount: form.total_amount }
      return editId ? feeApi.updateBookSet(editId, payload) : feeApi.createBookSet(payload)
    },
    onSuccess: () => { toast.success(editId ? 'Updated' : 'Book set created'); qc.invalidateQueries(['book-sets']); closeForm() },
    onError:   e  => toast.error(e.response?.data?.detail || 'Failed to save'),
  })

  const toggleMutation = useMutation({
    mutationFn: bs => feeApi.updateBookSet(bs.id, { is_active: !bs.is_active }),
    onSuccess:  ()  => qc.invalidateQueries(['book-sets']),
    onError:    ()  => toast.error('Failed to update status'),
  })

  const deleteMutation = useMutation({
    mutationFn: id => feeApi.deleteBookSet(id),
    onSuccess:  ()  => { toast.success('Deleted'); qc.invalidateQueries(['book-sets']) },
    onError:    ()  => toast.error('Failed to delete'),
  })

  const openAdd  = () => { setEditId(null); setForm(EMPTY_SET); setShowForm(true) }
  const openEdit = bs => { setEditId(bs.id); setForm({ name: bs.name, class_id: String(bs.class_id || ''), total_amount: bs.total_amount }); setShowForm(true) }
  const closeForm = () => { setShowForm(false); setEditId(null); setForm(EMPTY_SET) }
  const set = key => e => setForm(f => ({ ...f, [key]: e.target.value }))

  /* stats */
  const totalSets   = bookSets.length
  const activeSets  = bookSets.filter(b => b.is_active).length
  const totalValue  = bookSets.reduce((s, b) => s + Number(b.total_amount || 0), 0)
  const totalBooks  = bookSets.reduce((s, b) => s + (b.books?.length || 0), 0)

  return (
    <div className="space-y-6">

      {/* Page header */}
      <div className="page-header">
        <div className="flex items-center gap-3">
          <div className="page-icon"><BookOpen size={20} /></div>
          <div>
            <h1 className="page-title">Book Sets</h1>
            <p className="page-sub">Create and manage class-wise book sets with pricing</p>
          </div>
        </div>
        <button onClick={openAdd} className="btn-primary">
          <Plus size={15} /> New Book Set
        </button>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          { label: 'Total Sets',   value: totalSets,          icon: BookMarked,  color: 'icon-bg-blue' },
          { label: 'Active Sets',  value: activeSets,         icon: Package,     color: 'icon-bg-emerald' },
          { label: 'Total Value',  value: inr(totalValue),    icon: IndianRupee, color: 'icon-bg-violet' },
          { label: 'Total Books',  value: totalBooks,         icon: BookOpen,    color: 'icon-bg-amber' },
        ].map(s => (
          <div key={s.label} className="card p-4 flex items-center gap-3">
            <div className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${s.color}`}>
              <s.icon size={18} />
            </div>
            <div>
              <p className="text-xl font-semibold text-gray-900 dark:text-white">{s.value}</p>
              <p className="text-[11px] text-gray-400 font-medium uppercase tracking-wide">{s.label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Add/Edit form */}
      {showForm && (
        <div className="card p-6 border-l-4 border-l-blue-500">
          <div className="flex items-center justify-between mb-5">
            <h3 className="section-title mb-0">{editId ? 'Edit Book Set' : 'New Book Set'}</h3>
            <button onClick={closeForm} className="btn-icon"><X size={16} /></button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-5">
            <div>
              <label className="form-label">Set Name *</label>
              <input className="form-input" value={form.name} onChange={set('name')} placeholder="e.g. Class V Book Set" />
            </div>
            <div>
              <label className="form-label">Class *</label>
              <select className="form-select" value={form.class_id} onChange={set('class_id')}>
                <option value="">Select Class</option>
                {classes.map(c => <option key={c.id} value={c.id}>{c.class_name}</option>)}
              </select>
            </div>
            <div>
              <label className="form-label">Total Amount (₹) *</label>
              <input type="number" className="form-input" value={form.total_amount} onChange={set('total_amount')} placeholder="0.00" min="0" step="0.01" />
            </div>
          </div>
          <div className="flex justify-end gap-3">
            <button onClick={closeForm} className="btn-secondary">Cancel</button>
            <button
              onClick={() => saveMutation.mutate()}
              disabled={saveMutation.isPending || !form.name || !form.class_id || !form.total_amount}
              className="btn-primary"
            >
              <Save size={15} /> {saveMutation.isPending ? 'Saving…' : editId ? 'Update Set' : 'Create Set'}
            </button>
          </div>
        </div>
      )}

      {/* Book Set Cards */}
      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1,2,3].map(i => <div key={i} className="skeleton h-48" />)}
        </div>
      ) : bookSets.length === 0 ? (
        <div className="card empty-state">
          <BookOpen size={36} className="opacity-20 mb-3" />
          <p className="font-medium">No book sets created yet</p>
          <p className="text-sm mt-1">Click "New Book Set" to get started</p>
          <button onClick={openAdd} className="btn-primary btn-sm mt-4"><Plus size={14} /> Create First Set</button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {bookSets.map(bs => {
            const isExpanded = expanded === bs.id
            return (
              <div key={bs.id} className={`card overflow-hidden transition-all duration-200 ${bs.is_active ? '' : 'opacity-60'}`}>
                {/* Card top accent */}
                <div className={`h-1 w-full ${bs.is_active ? 'bg-gradient-to-r from-blue-500 to-blue-600' : 'bg-gray-200 dark:bg-gray-700'}`} />

                <div className="p-5">
                  {/* Header row */}
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-9 h-9 rounded-2xl bg-blue-50 dark:bg-blue-900/20 flex items-center justify-center shrink-0">
                        <BookMarked size={17} className="text-blue-600 dark:text-blue-400" />
                      </div>
                      <div className="min-w-0">
                        <p className="font-semibold text-gray-900 dark:text-white text-sm truncate">{bs.name}</p>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <GraduationCap size={11} className="text-gray-400 shrink-0" />
                          <span className="text-[11px] text-gray-400">{bs.class_name || '—'}</span>
                        </div>
                      </div>
                    </div>
                    {/* Status toggle */}
                    <button
                      onClick={() => toggleMutation.mutate(bs)}
                      title={bs.is_active ? 'Click to deactivate' : 'Click to activate'}
                      className="shrink-0"
                    >
                      {bs.is_active
                        ? <ToggleRight size={26} className="text-blue-500" />
                        : <ToggleLeft  size={26} className="text-gray-300 dark:text-gray-600" />}
                    </button>
                  </div>

                  {/* Stats row */}
                  <div className="grid grid-cols-2 gap-3 mb-4">
                    <div className="rounded-2xl bg-gray-50 dark:bg-gray-800 px-3.5 py-2.5">
                      <p className="text-[10px] text-gray-400 font-medium uppercase tracking-wide">Total Price</p>
                      <p className="text-base font-bold text-gray-900 dark:text-white mt-0.5">{inr(bs.total_amount)}</p>
                    </div>
                    <div className="rounded-2xl bg-gray-50 dark:bg-gray-800 px-3.5 py-2.5">
                      <p className="text-[10px] text-gray-400 font-medium uppercase tracking-wide">Books</p>
                      <p className="text-base font-bold text-gray-900 dark:text-white mt-0.5">{bs.books?.length || 0}</p>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center justify-between pt-3 border-t border-border dark:border-gray-800">
                    <div className="flex gap-1">
                      <button onClick={() => openEdit(bs)} className="btn-icon-edit" title="Edit">
                        <Edit size={14} />
                      </button>
                      <button
                        onClick={async () => { if (await confirmDelete(`"${bs.name}" will be permanently deleted.`)) deleteMutation.mutate(bs.id) }}
                        className="btn-icon-delete"
                        title="Delete"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                    {/* Expand/collapse books */}
                    {(bs.books?.length || 0) > 0 && (
                      <button
                        onClick={() => setExpanded(isExpanded ? null : bs.id)}
                        className="flex items-center gap-1 text-[12px] text-blue-600 dark:text-blue-400 font-medium hover:underline"
                      >
                        {isExpanded ? <><ChevronUp size={13} /> Hide books</> : <><ChevronDown size={13} /> View books</>}
                      </button>
                    )}
                  </div>

                  {/* Expandable book list */}
                  {isExpanded && bs.books?.length > 0 && (
                    <div className="mt-3 pt-3 border-t border-border dark:border-gray-800 space-y-1.5">
                      {bs.books.map((book, i) => (
                        <div key={book.id || i} className="flex items-center justify-between text-[13px]">
                          <div className="flex items-center gap-2">
                            <span className="w-5 h-5 rounded-lg bg-gray-100 dark:bg-gray-800 text-gray-500 text-[10px] font-bold flex items-center justify-center">{i+1}</span>
                            <span className="text-gray-700 dark:text-gray-300 truncate max-w-[140px]">{book.name}</span>
                          </div>
                          {book.price && <span className="text-gray-500 font-medium shrink-0">{inr(book.price)}</span>}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
