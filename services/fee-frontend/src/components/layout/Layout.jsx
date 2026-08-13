import { Outlet } from 'react-router-dom'
import TopNav from './TopNav'
import SessionSelector from '../SessionSelector'
import CopilotWidget from '../CopilotWidget'

export default function Layout() {
  // Viewport-fixed shell: navbar and footer always stay visible, only this
  // middle content area scrolls (h-screen + overflow-hidden here, min-h-0 +
  // overflow-y-auto on <main> — the min-h-0 is required because flex items
  // default to min-height:auto, which would otherwise stop <main> from ever
  // shrinking enough for its own scrollbar to kick in).
  // print:h-auto/overflow-visible undoes all of that for printing — this
  // Layout also wraps ReceiptView/BankLetterPrint, and overflow-hidden would
  // otherwise clip a receipt taller than one screen when printed.
  return (
    <div className="h-screen overflow-hidden print:h-auto print:overflow-visible flex flex-col bg-[#F8FAFC] dark:bg-[#020617]">
      <TopNav />
      <main className="flex-1 min-h-0 overflow-y-auto print:overflow-visible px-4 sm:px-6 py-6">
        <Outlet />
      </main>
      <footer className="print:hidden shrink-0 border-t border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 py-3 px-4 sm:px-6">
        <div className="max-w-[1400px] mx-auto flex items-center justify-between flex-wrap gap-2">
          <p className="text-xs text-gray-400">© 2026 Shyam ERP Services · Fee Panel</p>
          <SessionSelector />
        </div>
      </footer>

      {/* Mounted once here so every routed page gets the copilot for free. */}
      <CopilotWidget />
    </div>
  )
}
