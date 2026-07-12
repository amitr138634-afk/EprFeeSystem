import { Outlet } from 'react-router-dom'
import TopNav from './TopNav'

export default function Layout() {
  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] dark:bg-[#020617]">
      <TopNav />
      <main className="flex-1 px-4 sm:px-6 py-6">
        <Outlet />
      </main>
    </div>
  )
}
