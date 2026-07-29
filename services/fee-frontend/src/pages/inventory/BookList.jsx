import { useState, useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { QRCodeSVG } from 'qrcode.react'
import {
  BookOpen, Plus, Pencil, Trash2, Eye, Search, X, Save,
  ImageOff, RefreshCw,
} from 'lucide-react'
import { inventoryApi } from '../../services/api'

const listOf = (r) => (Array.isArray(r.data) ? r.data : (r.data?.results ?? []))

const STOCK_BADGE = {
  in_stock: { label: 'In Stock', cls: 'badge-green' },
  low_stock: { label: 'Low Stock', cls: 'badge-yellow' },
  out_of_stock: { label: 'Out of Stock', cls: 'badge-red' },
}

const emptyForm = {
  isbn: '', title: '', author: '', category: '', publisher: '',
  language: '', edition: '', purchase_price: '', selling_price: '',
  initial_quantity: '', reorder_level: '5', rack_location: '', description: '',
  status: 'active', cover_image: null,
}

/* ── Add / Edit modal ── */
function BookFormModal({ book, categories, authors, publishers, onClose }) {
  const qc = useQueryClient()
  const editing = !!book
  const [form, setForm] = useState(book ? {
    isbn: book.isbn, title: book.title, author: book.author || '', category: book.category || '',
    publisher: book.publisher || '', language: book.language || '', edition: book.edition || '',
    purchase_price: book.purchase_price, selling_price: book.selling_price,
    initial_quantity: '', reorder_level: book.reorder_level, rack_location: book.rack_location || '',
    description: book.description || '', status: book.status, cover_image: null,
  } : emptyForm)
  const [preview, setPreview] = useState(book?.cover_image || null)

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }))

  const handleFile = (e) => {
    const file = e.target.files?.[0]
    set('cover_image', file || null)
    if (file) setPreview(URL.createObjectURL(file))
  }

  const saveMutation = useMutation({
    mutationFn: () => {
      const fd = new FormData()
      Object.entries(form).forEach(([k, v]) => {
        if (v === null || v === '') return
        if (k === 'cover_image' && !(v instanceof File)) return
        fd.append(k, v)
      })
      return editing ? inventoryApi.updateBook(book.id, fd) : inventoryApi.createBook(fd)
    },
    onSuccess: () => {
      qc.invalidateQueries(['inv-books'])
      qc.invalidateQueries(['inv-dashboard'])
      toast.success(editing ? 'Book updated!' : 'Book added!')
      onClose()
    },
    onError: (e) => {
      const data = e.response?.data
      const firstError = data && typeof data === 'object' ? Object.values(data)[0] : null
      toast.error((Array.isArray(firstError) ? firstError[0] : firstError) || data?.detail || 'Failed to save book')
    },
  })

  return (
    <div className="modal-overlay">
      <div className="modal-box max-w-2xl">
        <div className="modal-header">
          <h3 className="modal-title flex items-center gap-2"><BookOpen size={16} className="text-blue-600" /> {editing ? 'Edit Book' : 'Add Book'}</h3>
          <button onClick={onClose} className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-slate-800 text-gray-400 hover:text-gray-700 dark:hover:text-slate-200"><X size={16} /></button>
        </div>
        <form onSubmit={e => { e.preventDefault(); saveMutation.mutate() }}>
          <div className="modal-body space-y-4 max-h-[65vh] overflow-y-auto">
            <div className="flex gap-4">
              <div className="w-24 h-32 rounded-lg border border-gray-200 dark:border-slate-700 flex items-center justify-center overflow-hidden shrink-0 bg-gray-50 dark:bg-slate-800">
                {preview ? <img src={preview} alt="" className="w-full h-full object-cover" /> : <ImageOff size={22} className="text-gray-300" />}
              </div>
              <div className="flex-1 space-y-1.5">
                <label className="form-label">Cover Image</label>
                <input type="file" accept="image/*" onChange={handleFile} className="text-xs" />
                <p className="text-xs text-gray-400">Optional — JPG/PNG</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="form-label">ISBN *</label>
                <input className="form-input" value={form.isbn} onChange={e => set('isbn', e.target.value)} required maxLength={20} />
              </div>
              <div>
                <label className="form-label">Book Title *</label>
                <input className="form-input" value={form.title} onChange={e => set('title', e.target.value)} required maxLength={255} />
              </div>
              <div>
                <label className="form-label">Author</label>
                <select className="form-select" value={form.author} onChange={e => set('author', e.target.value)}>
                  <option value="">Select Author</option>
                  {authors.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
                </select>
              </div>
              <div>
                <label className="form-label">Category</label>
                <select className="form-select" value={form.category} onChange={e => set('category', e.target.value)}>
                  <option value="">Select Category</option>
                  {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div>
                <label className="form-label">Publisher</label>
                <select className="form-select" value={form.publisher} onChange={e => set('publisher', e.target.value)}>
                  <option value="">Select Publisher</option>
                  {publishers.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </div>
              <div>
                <label className="form-label">Language</label>
                <input className="form-input" value={form.language} onChange={e => set('language', e.target.value)} placeholder="e.g. English" />
              </div>
              <div>
                <label className="form-label">Edition</label>
                <input className="form-input" value={form.edition} onChange={e => set('edition', e.target.value)} placeholder="e.g. 3rd Edition" />
              </div>
              <div>
                <label className="form-label">Rack / Shelf Location</label>
                <input className="form-input" value={form.rack_location} onChange={e => set('rack_location', e.target.value)} placeholder="e.g. A-12" />
              </div>
              <div>
                <label className="form-label">Purchase Price *</label>
                <input type="number" min="0" step="0.01" className="form-input" value={form.purchase_price} onChange={e => set('purchase_price', e.target.value)} required />
              </div>
              <div>
                <label className="form-label">Selling Price *</label>
                <input type="number" min="0" step="0.01" className="form-input" value={form.selling_price} onChange={e => set('selling_price', e.target.value)} required />
              </div>
              {!editing && (
                <div>
                  <label className="form-label">Initial Quantity</label>
                  <input type="number" min="0" className="form-input" value={form.initial_quantity} onChange={e => set('initial_quantity', e.target.value)} placeholder="0" />
                </div>
              )}
              <div>
                <label className="form-label">Low Stock Threshold</label>
                <input type="number" min="0" className="form-input" value={form.reorder_level} onChange={e => set('reorder_level', e.target.value)} />
              </div>
              <div>
                <label className="form-label">Status</label>
                <select className="form-select" value={form.status} onChange={e => set('status', e.target.value)}>
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              </div>
            </div>

            <div>
              <label className="form-label">Description</label>
              <textarea className="form-input resize-none" rows={3} value={form.description} onChange={e => set('description', e.target.value)} placeholder="Optional description..." />
            </div>

            {editing && (
              <p className="text-xs text-gray-400 bg-gray-50 dark:bg-slate-800 rounded-lg p-2.5">
                Total/Available quantity can only be changed via Stock In / Out / Adjustment, not from this form — this keeps the stock ledger accurate.
              </p>
            )}
          </div>
          <div className="modal-footer">
            <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={saveMutation.isPending} className="btn-primary">
              <Save size={16} /> {saveMutation.isPending ? 'Saving...' : (editing ? 'Update Book' : 'Save Book')}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

/* ── View modal ── */
function BookViewModal({ book, onClose }) {
  const stock = STOCK_BADGE[book.stock_status]
  return (
    <div className="modal-overlay">
      <div className="modal-box max-w-lg">
        <div className="modal-header">
          <h3 className="modal-title">Book Details</h3>
          <button onClick={onClose} className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-slate-800 text-gray-400 hover:text-gray-700 dark:hover:text-slate-200"><X size={16} /></button>
        </div>
        <div className="modal-body space-y-4">
          <div className="flex gap-4">
            <div className="w-24 h-32 rounded-lg border border-gray-200 dark:border-slate-700 flex items-center justify-center overflow-hidden shrink-0 bg-gray-50 dark:bg-slate-800">
              {book.cover_image ? <img src={book.cover_image} alt="" className="w-full h-full object-cover" /> : <ImageOff size={22} className="text-gray-300" />}
            </div>
            <div className="flex-1 space-y-1">
              <p className="font-bold text-gray-900 dark:text-white text-lg">{book.title}</p>
              <p className="text-sm text-gray-500 dark:text-slate-400">{book.author_name || '—'} · {book.publisher_name || '—'}</p>
              <p className="text-xs text-gray-400">{book.book_code} · ISBN {book.isbn}</p>
              <span className={stock?.cls}>{stock?.label}</span>
            </div>
            <div className="shrink-0 flex flex-col items-center gap-1">
              <QRCodeSVG value={book.isbn || book.book_code} size={64} level="M" />
              <span className="text-[10px] text-gray-400">Scan ISBN</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 text-sm">
            <div><span className="text-gray-400">Category</span><p className="font-medium text-gray-800 dark:text-slate-200">{book.category_name || '—'}</p></div>
            <div><span className="text-gray-400">Language</span><p className="font-medium text-gray-800 dark:text-slate-200">{book.language || '—'}</p></div>
            <div><span className="text-gray-400">Edition</span><p className="font-medium text-gray-800 dark:text-slate-200">{book.edition || '—'}</p></div>
            <div><span className="text-gray-400">Rack Location</span><p className="font-medium text-gray-800 dark:text-slate-200">{book.rack_location || '—'}</p></div>
            <div><span className="text-gray-400">Purchase Price</span><p className="font-medium text-gray-800 dark:text-slate-200">₹{Number(book.purchase_price).toLocaleString('en-IN')}</p></div>
            <div><span className="text-gray-400">Selling Price</span><p className="font-medium text-gray-800 dark:text-slate-200">₹{Number(book.selling_price).toLocaleString('en-IN')}</p></div>
            <div><span className="text-gray-400">Total Quantity</span><p className="font-medium text-gray-800 dark:text-slate-200">{book.total_quantity}</p></div>
            <div><span className="text-gray-400">Available Quantity</span><p className="font-medium text-gray-800 dark:text-slate-200">{book.available_quantity}</p></div>
          </div>

          {book.description && (
            <div>
              <span className="text-gray-400 text-sm">Description</span>
              <p className="text-sm text-gray-700 dark:text-slate-300 mt-1">{book.description}</p>
            </div>
          )}
        </div>
        <div className="modal-footer">
          <button onClick={onClose} className="btn-secondary">Close</button>
        </div>
      </div>
    </div>
  )
}

/* ── Main page ── */
export default function BookList() {
  const qc = useQueryClient()
  const [searchParams, setSearchParams] = useSearchParams()
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')
  const [author, setAuthor] = useState('')
  const [publisher, setPublisher] = useState('')
  const [stockStatus, setStockStatus] = useState(searchParams.get('stock_status') || '')
  const [formBook, setFormBook] = useState(undefined) // undefined=closed, null=add, {}=edit
  const [viewBook, setViewBook] = useState(null)

  useEffect(() => {
    const sp = searchParams.get('stock_status')
    if (sp) setStockStatus(sp)
  }, [searchParams])

  const { data: categories = [] } = useQuery({ queryKey: ['inv-categories'], queryFn: () => inventoryApi.categories().then(listOf) })
  const { data: authors = [] } = useQuery({ queryKey: ['inv-authors'], queryFn: () => inventoryApi.authors().then(listOf) })
  const { data: publishers = [] } = useQuery({ queryKey: ['inv-publishers'], queryFn: () => inventoryApi.publishers().then(listOf) })

  const params = {
    ...(search && { search }),
    ...(category && { category }),
    ...(author && { author }),
    ...(publisher && { publisher }),
    ...(stockStatus && { stock_status: stockStatus }),
  }

  const { data: books = [], isLoading, error } = useQuery({
    queryKey: ['inv-books', params],
    queryFn: () => inventoryApi.books(params).then(listOf),
  })

  const deleteMutation = useMutation({
    mutationFn: (id) => inventoryApi.deleteBook(id),
    onSuccess: () => {
      qc.invalidateQueries(['inv-books'])
      qc.invalidateQueries(['inv-dashboard'])
      toast.success('Book deleted!')
    },
    onError: (e) => toast.error(e.response?.data?.detail || 'Failed to delete book'),
  })

  const clearStockFilter = () => { setStockStatus(''); setSearchParams({}) }

  return (
    <div className="space-y-6">
      <div className="page-header">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-500/15 flex items-center justify-center text-blue-600 dark:text-blue-400 shrink-0"><BookOpen size={20} /></div>
          <div>
            <h1 className="page-title">Books</h1>
            <p className="page-sub">Manage your book inventory catalog</p>
          </div>
        </div>
        <button onClick={() => setFormBook(null)} className="btn-primary"><Plus size={16} /> Add Book</button>
      </div>

      <div className="card p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="relative lg:col-span-2">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input className="form-input pl-9" placeholder="Search title, ISBN, book code..." value={search} onChange={e => setSearch(e.target.value)} />
          </div>
          <select className="form-select" value={category} onChange={e => setCategory(e.target.value)}>
            <option value="">All Categories</option>
            {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <select className="form-select" value={author} onChange={e => setAuthor(e.target.value)}>
            <option value="">All Authors</option>
            {authors.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
          <select className="form-select" value={publisher} onChange={e => setPublisher(e.target.value)}>
            <option value="">All Publishers</option>
            {publishers.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </div>
        {stockStatus && (
          <div className="mt-3">
            <button onClick={clearStockFilter} className="badge-blue">
              Filter: {stockStatus === 'low_stock' ? 'Low Stock' : 'Out of Stock'} <X size={12} className="ml-1.5" />
            </button>
          </div>
        )}
      </div>

      <div className="table-container">
        <table className="data-table">
          <thead>
            <tr>
              <th>Book</th><th>ISBN</th><th>Category</th><th>Author</th>
              <th className="text-right">Selling Price</th><th className="text-center">Qty (Avail/Total)</th>
              <th className="text-center">Stock</th><th className="text-center">Actions</th>
            </tr>
          </thead>
          <tbody>
            {isLoading && <tr><td colSpan={8} className="text-center py-8 text-gray-400"><RefreshCw size={16} className="animate-spin inline mr-2" />Loading...</td></tr>}
            {error && <tr><td colSpan={8} className="text-center py-8 text-red-500">{error.response?.data?.detail || 'Failed to load books'}</td></tr>}
            {!isLoading && !error && books.length === 0 && <tr><td colSpan={8} className="text-center py-8 text-gray-400">No books found</td></tr>}
            {books.map(b => {
              const stock = STOCK_BADGE[b.stock_status]
              return (
                <tr key={b.id}>
                  <td>
                    <p className="font-medium text-gray-900 dark:text-white">{b.title}</p>
                    <p className="text-xs text-gray-400">{b.book_code}</p>
                  </td>
                  <td className="text-gray-500 text-xs">{b.isbn}</td>
                  <td>{b.category_name || '—'}</td>
                  <td>{b.author_name || '—'}</td>
                  <td className="text-right">₹{Number(b.selling_price).toLocaleString('en-IN')}</td>
                  <td className="text-center">{b.available_quantity} / {b.total_quantity}</td>
                  <td className="text-center"><span className={stock?.cls}>{stock?.label}</span></td>
                  <td className="text-center">
                    <div className="flex items-center justify-center gap-1">
                      <button onClick={() => setViewBook(b)} className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-slate-800 text-gray-500" title="View"><Eye size={14} /></button>
                      <button onClick={() => setFormBook(b)} className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-slate-800 text-gray-500" title="Edit"><Pencil size={14} /></button>
                      <button onClick={() => { if (window.confirm(`Delete "${b.title}"?`)) deleteMutation.mutate(b.id) }} className="p-1.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-500/10 text-gray-500 hover:text-red-600" title="Delete"><Trash2 size={14} /></button>
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {formBook !== undefined && (
        <BookFormModal
          book={formBook}
          categories={categories} authors={authors} publishers={publishers}
          onClose={() => setFormBook(undefined)}
        />
      )}
      {viewBook && <BookViewModal book={viewBook} onClose={() => setViewBook(null)} />}
    </div>
  )
}
