import { Outlet } from 'react-router-dom'
import TopNav from './TopNav'
import SessionSelector from '../SessionSelector'

export default function Layout() {
  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] dark:bg-[#020617]">
      <div className="print:hidden"><TopNav /></div>
      <main className="flex-1 px-4 sm:px-6 py-6">
        <Outlet />
      </main>
      <footer className="print:hidden border-t border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 py-3 px-4 sm:px-6">
        <div className="max-w-[1400px] mx-auto flex items-center justify-between flex-wrap gap-2">
          <p className="text-xs text-gray-400">© 2026 Shyam ERP Services · Fee Panel</p>
          <SessionSelector />
        </div>
      </footer>
    </div>
  )
}
