import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { Shirt, Plus, Edit, Trash2, X } from 'lucide-react'
import { feeApi } from '../../services/api'
import { confirmDelete } from '../../utils/confirmDelete'

const listOf = (r) => r.data.results || r.data
const inr = (v) => `₹${Number(v || 0).toLocaleString('en-IN')}`
const EMPTY = { name: '', size: '', gender: 'U', price: '', stock: '' }
const GENDER_LABEL = { M: 'Male', F: 'Female', U: 'Unisex' }

export default function Uniforms() {
  const qc = useQueryClient()
  const [showForm, setShowForm] = useState(false)
  const [editId, setEditId] = useState(null)
  const [form, setForm] = useState(EMPTY)

  const { data: items = [], isLoading } = useQuery({
    queryKey: ['uniform-items'],
    queryFn: () => feeApi.uniforms().then(listOf),
  })

  const saveMutation = useMutation({
    mutationFn: () => editId ? feeApi.updateUniform(editId, form) : feeApi.createUniform(form),
    onSuccess: () => {
      toast.success(editId ? 'Uniform item updated!' : 'Uniform item added!')
      qc.invalidateQueries(['uniform-items'])
      closeForm()
    },
    onError: (e) => toast.error(e.response?.data?.detail || 'Failed to save uniform item'),
  })

  const toggleMutation = useMutation({
    mutationFn: (item) => feeApi.updateUniform(item.id, { is_active: !item.is_active }),
    onSuccess: () => qc.invalidateQueries(['uniform-items']),
    onError: () => toast.error('Failed to update status'),
  })

  const deleteMutation = useMutation({
    mutationFn: (id) => feeApi.deleteUniform(id),
    onSuccess: () => { toast.success('Uniform item deleted'); qc.invalidateQueries(['uniform-items']) },
    onError: () => toast.error('Failed to delete uniform item'),
  })

  const openAdd = () => { setEditId(null); setForm(EMPTY); setShowForm(true) }
  const openEdit = (item) => {
    setEditId(item.id)
    setForm({ name: item.name, size: item.size || '', gender: item.gender, price: item.price, stock: item.stock })
    setShowForm(true)
  }
  const closeForm = () => { setShowForm(false); setEditId(null); setForm(EMPTY) }

  return (
    <div className="space-y-6">
      <div className="page-header">
        <div className="flex items-center gap-3">
          <div className="page-icon"><Shirt size={20} /></div>
          <div>
            <h1 className="page-title">Uniform Item Master</h1>
            <p className="page-sub">Define uniform items, sizes and prices for sale</p>
          </div>
        </div>
        <button onClick={openAdd} className="btn-primary"><Plus size={16} /> Add Item</button>
      </div>

      {showForm && (
        <div className="card p-5 space-y-4 border-l-4 border-l-green-600">
          <div className="flex items-center justify-between">
            <h3 className="section-title mb-0">{editId ? 'Edit Uniform Item' : 'New Uniform Item'}</h3>
            <button onClick={closeForm} className="btn-icon"><X size={16} /></button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div>
              <label className="form-label">Item Name</label>
              <input className="form-input" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="e.g., Summer Shirt" />
            </div>
            <div>
              <label className="form-label">Size</label>
              <input className="form-input" value={form.size} onChange={e => setForm(f => ({ ...f, size: e.target.value }))} placeholder="e.g., S, M, L, 32" />
            </div>
            <div>
              <label className="form-label">Gender</label>
              <select className="form-select" value={form.gender} onChange={e => setForm(f => ({ ...f, gender: e.target.value }))}>
                <option value="U">Unisex</option>
                <option value="M">Male</option>
                <option value="F">Female</option>
              </select>
            </div>
            <div>
              <label className="form-label">Price</label>
              <input type="number" className="form-input" value={form.price} onChange={e => setForm(f => ({ ...f, price: e.target.value }))} placeholder="0.00" />
            </div>
            <div>
              <label className="form-label">Stock</label>
              <input type="number" className="form-input" value={form.stock} onChange={e => setForm(f => ({ ...f, stock: e.target.value }))} placeholder="0" />
            </div>
          </div>
          <div className="flex justify-end gap-3">
            <button onClick={closeForm} className="btn-secondary">Cancel</button>
            <button
              onClick={() => saveMutation.mutate()}
              disabled={saveMutation.isPending || !form.name || !form.price}
              className="btn-primary"
            >
              {saveMutation.isPending ? 'Saving...' : 'Save Item'}
            </button>
          </div>
        </div>
      )}

      <div className="table-container">
        <table className="data-table">
          <thead>
            <tr><th>Item Name</th><th>Size</th><th>Gender</th><th className="text-right">Price</th><th className="text-right">Stock</th><th>Status</th><th className="text-center">Actions</th></tr>
          </thead>
          <tbody>
            {isLoading && <tr><td colSpan={7} className="text-center py-8 text-gray-400">Loading...</td></tr>}
            {!isLoading && items.length === 0 && <tr><td colSpan={7} className="text-center py-8 text-gray-400">No uniform items added yet</td></tr>}
            {items.map(item => (
              <tr key={item.id}>
                <td className="font-medium text-gray-900">{item.name}</td>
                <td>{item.size || '—'}</td>
                <td><span className="badge-gray">{GENDER_LABEL[item.gender]}</span></td>
                <td className="text-right font-semibold text-green-600">{inr(item.price)}</td>
                <td className={`text-right ${item.stock <= 0 ? 'text-red-600 font-semibold' : ''}`}>{item.stock}</td>
                <td>
                  <button onClick={() => toggleMutation.mutate(item)} className={item.is_active ? 'badge-green' : 'badge-gray'}>
                    <span className={`badge-dot ${item.is_active ? 'bg-green-500' : 'bg-gray-400'}`} />
                    {item.is_active ? 'Active' : 'Inactive'}
                  </button>
                </td>
                <td className="text-center">
                  <div className="flex items-center justify-center gap-1">
                    <button onClick={() => openEdit(item)} className="btn-icon-edit"><Edit size={14} /></button>
                    <button onClick={async () => { if (await confirmDelete('This uniform item will be permanently deleted.')) deleteMutation.mutate(item.id) }} className="btn-icon-delete"><Trash2 size={14} /></button>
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
