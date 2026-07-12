import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Search, Eye, Printer, Receipt } from 'lucide-react'
import { format } from 'date-fns'
import DataTable from '../../components/common/DataTable'
import { feeApi } from '../../services/api'

export default function ReceiptHistory() {
  const [fromDate, setFromDate] = useState(format(new Date(), 'yyyy-MM-01'))
  const [toDate, setToDate] = useState(format(new Date(), 'yyyy-MM-dd'))
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)

  const { data, isLoading } = useQuery({
    queryKey: ['receipts', fromDate, toDate, search, page],
    queryFn: () => feeApi.receipts({ from_date: fromDate, to_date: toDate, page }).then(r => r.data),
    keepPreviousData: true,
  })

  const receipts = data?.results || data || []
  const total = data?.count || receipts.length

  const columns = [
    { key: 'receipt_no', label: 'Receipt No.' },
    { key: 'student_name', label: 'Student Name' },
    { key: 'admission_no', label: 'Adm. No.' },
    { key: 'class_name', label: 'Class' },
    { key: 'payment_date', label: 'Date' },
    {
      key: 'payment_mode',
      label: 'Mode',
      render: (val) => <span className="badge-gray capitalize">{val}</span>,
    },
    {
      key: 'net_amount',
      label: 'Amount',
      render: (val) => <span className="font-semibold text-green-600">₹{Number(val).toLocaleString('en-IN')}</span>,
    },
    {
      key: 'status',
      label: 'Status',
      render: (val) => (
        <span className={val === 'paid' ? 'badge-green' : 'badge-red'}>
          <span className={`badge-dot ${val === 'paid' ? 'bg-green-500' : 'bg-red-500'}`} />
          {val}
        </span>
      ),
    },
    {
      key: 'id',
      label: 'Actions',
      render: (_, row) => (
        <div className="flex gap-1">
          <button className="btn-icon"><Eye size={14} /></button>
          <button className="btn-icon"><Printer size={14} /></button>
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-6">
      <div className="page-header">
        <div className="flex items-center gap-3">
          <div className="page-icon"><Receipt size={20} /></div>
          <div>
            <h1 className="page-title">Receipt History</h1>
            <p className="page-sub">All paid fee receipts within a date range</p>
          </div>
        </div>
      </div>

      <div className="card p-5">
        <div className="flex flex-wrap gap-3">
          <div>
            <label className="form-label">From Date</label>
            <input type="date" value={fromDate} onChange={e => setFromDate(e.target.value)} className="form-input" />
          </div>
          <div>
            <label className="form-label">To Date</label>
            <input type="date" value={toDate} onChange={e => setToDate(e.target.value)} className="form-input" />
          </div>
          <div className="flex-1 min-w-[200px]">
            <label className="form-label">Search</label>
            <div className="relative">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                placeholder="Student name, receipt no..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="form-input pl-9"
              />
            </div>
          </div>
        </div>
      </div>

      <div className="table-container">
        <DataTable
          columns={columns}
          data={receipts}
          loading={isLoading}
          emptyText="No receipts found"
          pagination={{ page, pageSize: 20, total }}
          onPageChange={setPage}
        />
      </div>
    </div>
  )
}
