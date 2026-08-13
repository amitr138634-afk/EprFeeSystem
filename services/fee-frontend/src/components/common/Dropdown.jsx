import { useState, useRef, useEffect } from 'react'
import { ChevronDown } from 'lucide-react'
import clsx from 'clsx'

/**
 * Drop-in replacement for a native <select> filter (Class, Section, etc).
 *
 * Native <select> popups are rendered by the OS/browser, not the page — no
 * CSS can control their open direction, height, or scrollbar. On a long list
 * (e.g. all classes Nursery..XII) the browser was flipping the popup upward
 * over the navbar whenever there wasn't enough room below. This renders its
 * own panel instead, so it always opens downward, shows ~5 options before
 * scrolling, and the scrollbar is hidden (via the shared .scrollbar-hide
 * utility) while staying mouse/wheel-scrollable.
 *
 * API mirrors a native select for easy drop-in: value/onChange + an
 * options array of { value, label }.
 */
export default function Dropdown({ value, onChange, options, placeholder = 'Select…', className }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)

  useEffect(() => {
    if (!open) return
    const onClick = e => { if (ref.current && !ref.current.contains(e.target)) setOpen(false) }
    const onKey = e => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', onClick)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onClick)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const selected = options.find(o => String(o.value) === String(value))

  return (
    <div className={clsx('relative', className)} ref={ref}>
      <button
        type="button"
        onClick={() => setOpen(v => !v)}
        className="form-select flex items-center justify-between gap-2 text-left"
      >
        <span className={clsx('truncate', !selected && 'text-gray-400 dark:text-slate-500')}>
          {selected ? selected.label : placeholder}
        </span>
        <ChevronDown size={15} className={clsx('shrink-0 text-gray-400 transition-transform duration-150', open && 'rotate-180')} />
      </button>

      {open && (
        <div
          className="absolute top-[calc(100%+6px)] left-0 right-0 z-50 max-h-56 overflow-y-auto scrollbar-hide
                     bg-white dark:bg-slate-800 rounded-xl p-1.5
                     border border-gray-200 dark:border-slate-700
                     shadow-[0_8px_30px_rgba(0,0,0,0.12)] dark:shadow-[0_8px_30px_rgba(0,0,0,0.5)]"
        >
          {options.length === 0 && (
            <p className="px-3 py-2 text-sm text-gray-400">No options</p>
          )}
          {options.map(o => {
            const isSelected = String(o.value) === String(value)
            return (
              <button
                key={o.value}
                type="button"
                onClick={() => { onChange(o.value); setOpen(false) }}
                className={clsx(
                  'w-full text-left px-3 py-2 rounded-lg text-sm transition-colors',
                  isSelected
                    ? 'bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400 font-semibold'
                    : 'text-gray-700 dark:text-slate-300 hover:bg-gray-50 dark:hover:bg-slate-700'
                )}
              >
                {o.label}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
