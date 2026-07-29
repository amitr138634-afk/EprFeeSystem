import { useState, useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'
import * as XLSX from 'xlsx'
import { FileText, FileSpreadsheet, Printer, RefreshCw } from 'lucide-react'
import { inventoryApi } from '../../services/api'

const listOf = (r) => (Array.isArray(r.data) ? r.data : (r.data?.results ?? []))

function exportPDF(title, columns, rows, filename) {
  const doc = new jsPDF()
  doc.setFontSize(14)
  doc.text(title, 14, 15)
  autoTable(doc, {
    head: [columns.map(c => c.label)],
    body: rows.map(r => columns.map(c => String(c.get(r) ?? ''))),
    startY: 20,
    styles: { fontSize: 8 },
    headStyles: { fillColor: [22, 163, 74] },
  })
  doc.save(`${filename}.pdf`)
}

function exportExcel(columns, rows, filename) {
  const data = rows.map(r => Object.fromEntries(columns.map(c => [c.label, c.get(r)])))
  const ws = XLSX.utils.json_to_sheet(data)
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, 'Report')
  XLSX.writeFile(wb, `${filename}.xlsx`)
}

const REPORTS = [
  { key: 'inventory', label: 'Inventory Report' },
  { key: 'stock', label: 'Stock Report' },
  { key: 'low_stock', label: 'Low Stock Report' },
  { key: 'out_of_stock', label: 'Out of Stock Report' },
  { key: 'purchase', label: 'Purchase Report' },
  { key: 'sales', label: 'Sales / Issue Report' },
]

export default function InventoryReports() {
  const [active, setActive] = useState('inventory')

  const bookParams = {}
  if (active === 'low_stock') bookParams.stock_status = 'low_stock'
  if (active === 'out_of_stock') bookParams.stock_status = 'out_of_stock'
  const needsBooks = ['inventory', 'stock', 'low_stock', 'out_of_stock'].includes(active)

  const { data: books = [], isLoading: booksLoading } = useQuery({
    queryKey: ['inv-report-books', active, bookParams],
    queryFn: () => inventoryApi.books(bookParams).then(listOf),
    enabled: needsBooks,
  })

  const txnType = active === 'purchase' ? 'IN' : active === 'sales' ? 'OUT' : null
  const { data: transactions = [], isLoading: txnsLoading } = useQuery({
    queryKey: ['inv-report-txns', txnType],
    queryFn: () => inventoryApi.stockTransactions({ transaction_type: txnType }).then(listOf),
    enabled: !!txnType,
  })

  const columns = useMemo(() => {
    switch (active) {
      case 'inventory':
        return [
          { label: 'Book Code', get: r => r.book_code }, { label: 'ISBN', get: r => r.isbn },
          { label: 'Title', get: r => r.title }, { label: 'Author', get: r => r.author_name },
          { label: 'Category', get: r => r.category_name }, { label: 'Publisher', get: r => r.publisher_name },
          { label: 'Purchase Price', get: r => r.purchase_price }, { label: 'Selling Price', get: r => r.selling_price },
          { label: 'Total Qty', get: r => r.total_quantity }, { label: 'Available Qty', get: r => r.available_quantity },
          { label: 'Status', get: r => r.status },
        ]
      case 'stock':
        return [
          { label: 'Book Code', get: r => r.book_code }, { label: 'Title', get: r => r.title },
          { label: 'Rack Location', get: r => r.rack_location }, { label: 'Total Qty', get: r => r.total_quantity },
          { label: 'Available Qty', get: r => r.available_quantity }, { label: 'Reorder Level', get: r => r.reorder_level },
          { label: 'Stock Status', get: r => r.stock_status },
        ]
      case 'low_stock':
      case 'out_of_stock':
        return [
          { label: 'Book Code', get: r => r.book_code }, { label: 'Title', get: r => r.title },
          { label: 'Rack Location', get: r => r.rack_location }, { label: 'Available Qty', get: r => r.available_quantity },
          { label: 'Reorder Level', get: r => r.reorder_level },
        ]
      case 'purchase':
        return [
          { label: 'Date', get: r => r.date }, { label: 'Book', get: r => r.book_title },
          { label: 'Book Code', get: r => r.book_code }, { label: 'Quantity', get: r => r.quantity },
          { label: 'Remarks', get: r => r.remarks }, { label: 'By', get: r => r.user_name },
        ]
      case 'sales':
        return [
          { label: 'Date', get: r => r.date }, { label: 'Book', get: r => r.book_title },
          { label: 'Book Code', get: r => r.book_code }, { label: 'Quantity', get: r => Math.abs(r.quantity) },
          { label: 'Remarks', get: r => r.remarks }, { label: 'By', get: r => r.user_name },
        ]
      default:
        return []
    }
  }, [active])

  const rows = needsBooks ? books : transactions
  const isLoading = needsBooks ? booksLoading : txnsLoading
  const reportLabel = REPORTS.find(r => r.key === active)?.label || 'Report'

  return (
    <div className="space-y-6">
      <div className="page-header">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-500/15 flex items-center justify-center text-blue-600 dark:text-blue-400 shrink-0"><FileText size={20} /></div>
          <div>
            <h1 className="page-title">Inventory Reports</h1>
            <p className="page-sub">Inventory, stock, low/out-of-stock, purchase and sales reports</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => exportPDF(reportLabel, columns, rows, active)} className="btn-secondary btn-sm"><FileText size={14} /> PDF</button>
          <button onClick={() => exportExcel(columns, rows, active)} className="btn-secondary btn-sm"><FileSpreadsheet size={14} /> Excel</button>
          <button onClick={() => window.print()} className="btn-secondary btn-sm"><Printer size={14} /> Print</button>
        </div>
      </div>

      <div className="tab-bar">
        {REPORTS.map(r => (
          <button key={r.key} onClick={() => setActive(r.key)} className={active === r.key ? 'tab-item-active' : 'tab-item-inactive'}>
            {r.label}
          </button>
        ))}
      </div>

      <div className="table-container">
        <table className="data-table">
          <thead>
            <tr>{columns.map(c => <th key={c.label} className={typeof rows[0]?.[c.label] === 'number' ? 'text-right' : ''}>{c.label}</th>)}</tr>
          </thead>
          <tbody>
            {isLoading && <tr><td colSpan={columns.length} className="text-center py-8 text-gray-400"><RefreshCw size={16} className="animate-spin inline mr-2" />Loading...</td></tr>}
            {!isLoading && rows.length === 0 && <tr><td colSpan={columns.length} className="text-center py-8 text-gray-400">No records found</td></tr>}
            {!isLoading && rows.map((r, i) => (
              <tr key={r.id ?? i}>
                {columns.map(c => <td key={c.label}>{String(c.get(r) ?? '—')}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
