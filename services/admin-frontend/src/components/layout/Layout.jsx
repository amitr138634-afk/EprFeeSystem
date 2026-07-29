import { Outlet } from 'react-router-dom'
import TopNav from './TopNav'
import SessionSelector from '../SessionSelector'
import useAuthStore from '../../store/authStore'

export default function Layout() {
  const { user } = useAuthStore()

  return (
    <div className="h-screen bg-gray-50 flex flex-col overflow-hidden">
      <TopNav />
      <main className="flex-1 overflow-y-auto">
        <div className="w-full max-w-screen-2xl mx-auto px-4 sm:px-6 py-6">
          <Outlet />
        </div>
      </main>
      <footer className="shrink-0 bg-white border-t border-gray-200 px-6 py-3">
        <div className="max-w-screen-2xl mx-auto flex items-center justify-between gap-4">
          <p className="text-sm text-gray-600">
            © 2026 Shyam Enterprise. All rights reserved.
          </p>
          <div className="flex items-center gap-4">
            {user && (
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-full bg-gradient-to-br from-green-500 to-emerald-600 text-white flex items-center justify-center font-semibold text-xs shadow-sm">
                  {(user.full_name || 'A').charAt(0).toUpperCase()}
                </div>
                <div className="leading-tight">
                  <p className="text-[13px] font-semibold text-gray-800 leading-none">{user.full_name}</p>
                  <p className="text-[11px] text-gray-400 capitalize leading-none mt-0.5">
                    {user.role?.replace('_', ' ')}
                  </p>
                </div>
              </div>
            )}
            <SessionSelector />
          </div>
        </div>
      </footer>
    </div>
  )
}
