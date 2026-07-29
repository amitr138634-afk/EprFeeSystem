import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import {
  BookOpen, Layers, PenLine, Building2, PackageCheck,
  AlertTriangle, PackageX, Plus, ArrowRight,
} from 'lucide-react'
import { inventoryApi } from '../../services/api'

export default function InventoryDashboard() {
  const { data, isLoading, error } = useQuery({
    queryKey: ['inv-dashboard'],
    queryFn: () => inventoryApi.dashboard().then(r => r.data),
  })

  const cards = [
    { label: 'Total Books', value: data?.total_books ?? 0, icon: BookOpen, color: 'bg-blue-50 dark:bg-blue-500/15 text-blue-600 dark:text-blue-400' },
    { label: 'Categories', value: data?.total_categories ?? 0, icon: Layers, color: 'bg-purple-50 dark:bg-purple-500/15 text-purple-600 dark:text-purple-400' },
    { label: 'Authors', value: data?.total_authors ?? 0, icon: PenLine, color: 'bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-400' },
    { label: 'Publishers', value: data?.total_publishers ?? 0, icon: Building2, color: 'bg-cyan-50 dark:bg-cyan-500/15 text-cyan-600 dark:text-cyan-400' },
    { label: 'Available Stock', value: data?.available_stock ?? 0, icon: PackageCheck, color: 'bg-green-50 dark:bg-green-500/15 text-green-600 dark:text-green-400' },
    { label: 'Low Stock Books', value: data?.low_stock_books ?? 0, icon: AlertTriangle, color: 'bg-amber-50 dark:bg-amber-500/15 text-amber-600 dark:text-amber-400', link: '/feemgmt/inventory/books?stock_status=low_stock' },
    { label: 'Out of Stock Books', value: data?.out_of_stock_books ?? 0, icon: PackageX, color: 'bg-red-50 dark:bg-red-500/15 text-red-600 dark:text-red-400', link: '/feemgmt/inventory/books?stock_status=out_of_stock' },
  ]

  return (
    <div className="space-y-6">
      <div className="page-header">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-500/15 flex items-center justify-center text-blue-600 dark:text-blue-400 shrink-0"><BookOpen size={20} /></div>
          <div>
            <h1 className="page-title">Book Inventory Dashboard</h1>
            <p className="page-sub">Overview of your book stock, categories and low/out-of-stock alerts</p>
          </div>
        </div>
        <Link to="/feemgmt/inventory/books" className="btn-primary"><Plus size={16} /> Add Book</Link>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg p-4 text-sm">
          Failed to load dashboard — {error.response?.data?.detail || error.message}
        </div>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
        {cards.map(c => {
          const Icon = c.icon
          const CardTag = c.link ? Link : 'div'
          return (
            <CardTag key={c.label} to={c.link} className="stat-card flex items-start justify-between hover:shadow-md transition-shadow">
              <div>
                <p className="stat-label">{c.label}</p>
                <p className="stat-value">{isLoading ? '—' : c.value.toLocaleString('en-IN')}</p>
              </div>
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${c.color}`}>
                <Icon size={18} />
              </div>
            </CardTag>
          )
        })}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { to: '/feemgmt/inventory/books', label: 'Manage Books', icon: BookOpen },
          { to: '/feemgmt/inventory/stock', label: 'Stock In / Out', icon: PackageCheck },
          { to: '/feemgmt/inventory/reports', label: 'Inventory Reports', icon: Layers },
          { to: '/feemgmt/inventory/categories', label: 'Categories / Authors / Publishers', icon: Building2 },
        ].map(l => (
          <Link key={l.to} to={l.to} className="card p-4 flex items-center justify-between hover:shadow-md transition-shadow">
            <span className="flex items-center gap-2.5 font-medium text-gray-700 dark:text-slate-200">
              <l.icon size={16} className="text-gray-400" /> {l.label}
            </span>
            <ArrowRight size={15} className="text-gray-300" />
          </Link>
        ))}
      </div>
    </div>
  )
}
