import { useLocation } from 'react-router-dom'
import { Library as LibraryIcon } from 'lucide-react'

// Temporary placeholder for Library submenus until each real page is built.
// Derives a readable title from the current /library/... path.
function titleFromPath(pathname) {
  const parts = pathname.replace(/^\/library\/?/, '').split('/').filter(Boolean)
  if (parts.length === 0) return 'Library'
  const last = parts[parts.length - 1]
  return last
    .split('-').join(' ')
    .replace(/\b\w/g, c => c.toUpperCase())
}

export default function LibraryPlaceholder() {
  const { pathname } = useLocation()
  const title = titleFromPath(pathname)
  return (
    <div className="space-y-4">
      <div>
        <h1 className="page-title">Library · {title}</h1>
        <p className="page-sub">Library Management module</p>
      </div>
      <div className="card p-12 text-center">
        <div className="w-16 h-16 bg-indigo-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
          <LibraryIcon size={28} className="text-indigo-500" />
        </div>
        <h3 className="font-semibold text-gray-700 mb-1">{title}</h3>
        <p className="text-sm text-gray-400">This Library page is coming soon.</p>
      </div>
    </div>
  )
}
