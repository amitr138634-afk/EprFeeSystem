import { Video } from 'lucide-react'

export default function OnlineClasses() {
  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] text-center px-4">
      <div className="w-20 h-20 rounded-2xl bg-blue-50 flex items-center justify-center mb-5">
        <Video size={36} className="text-blue-500" />
      </div>
      <h1 className="text-2xl font-bold text-gray-800 mb-2">Online Classes</h1>
      <p className="text-gray-400 text-sm max-w-sm">
        This module is coming soon. Online class scheduling, live sessions, and recordings will be available here.
      </p>
      <span className="mt-5 inline-block px-4 py-1.5 rounded-full bg-blue-100 text-blue-600 text-xs font-semibold tracking-wide">
        Coming Soon
      </span>
    </div>
  )
}
