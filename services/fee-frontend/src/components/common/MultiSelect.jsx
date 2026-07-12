import { useState, useRef, useEffect, useMemo, useId } from 'react'
import { ChevronDown, Check, X, Search } from 'lucide-react'
import clsx from 'clsx'

/**
 * Reusable multi-select dropdown.
 *   options   : [{ value, label }]
 *   value     : array of selected values
 *   onChange  : (nextValueArray) => void
 * Features: search, chips (removable), select-all / clear, keyboard (↑/↓/Enter/Esc), ARIA.
 */
export default function MultiSelect({
  options = [],
  value = [],
  onChange,
  placeholder = 'Select...',
  searchable = true,
  disabled = false,
  emptyText = 'No options',
  className,
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const ref = useRef(null)
  const searchRef = useRef(null)
  const listId = useId()

  const selectedSet = useMemo(() => new Set(value.map(String)), [value])
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return q ? options.filter(o => o.label.toLowerCase().includes(q)) : options
  }, [options, query])
  const selectedOptions = options.filter(o => selectedSet.has(String(o.value)))

  useEffect(() => {
    if (!open) return
    const onDoc = e => { if (ref.current && !ref.current.contains(e.target)) setOpen(false) }
    document.addEventListener('mousedown', onDoc)
    return () => document.removeEventListener('mousedown', onDoc)
  }, [open])

  useEffect(() => {
    if (open && searchable) searchRef.current?.focus()
    if (!open) { setQuery(''); setActive(0) }
  }, [open, searchable])

  const toggle = (val) => {
    const v = String(val)
    if (selectedSet.has(v)) onChange(value.filter(x => String(x) !== v))
    else onChange([...value, v])
  }
  const selectAll = () => onChange(filtered.map(o => String(o.value)))
  const clearAll = () => onChange([])

  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive(a => Math.min(a + 1, filtered.length - 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(a => Math.max(a - 1, 0)) }
    else if (e.key === 'Enter') { e.preventDefault(); const opt = filtered[active]; if (opt) toggle(opt.value) }
    else if (e.key === 'Escape') { e.preventDefault(); setOpen(false) }
  }

  return (
    <div className={clsx('relative', className)} ref={ref}>
      {/* Trigger (div so chip-remove buttons can live inside) */}
      <div
        role="button"
        tabIndex={disabled ? -1 : 0}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-disabled={disabled}
        onClick={() => !disabled && setOpen(o => !o)}
        onKeyDown={(e) => {
          if (disabled) return
          if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setOpen(o => !o) }
          else if (e.key === 'ArrowDown' && !open) { e.preventDefault(); setOpen(true) }
        }}
        className={clsx(
          'w-full min-h-[42px] flex items-center gap-1.5 flex-wrap px-3 py-1.5 rounded-xl border cursor-pointer transition-colors outline-none',
          disabled ? 'bg-gray-100 border-gray-200 cursor-not-allowed opacity-70' : 'bg-white border-gray-300 hover:border-green-400 focus-visible:ring-2 focus-visible:ring-green-500/30',
          open && !disabled && 'border-green-500 ring-2 ring-green-500/20'
        )}
      >
        {selectedOptions.length === 0 ? (
          <span className="text-sm text-gray-400 py-1">{placeholder}</span>
        ) : (
          selectedOptions.map(o => (
            <span key={o.value} className="inline-flex items-center gap-1 pl-2 pr-1 py-0.5 rounded-lg bg-green-50 text-green-700 text-xs font-medium border border-green-200">
              {o.label}
              <button
                type="button"
                tabIndex={-1}
                aria-label={`Remove ${o.label}`}
                onClick={(e) => { e.stopPropagation(); toggle(o.value) }}
                className="p-0.5 rounded hover:bg-green-100"
              >
                <X size={12} />
              </button>
            </span>
          ))
        )}
        <ChevronDown size={16} className={clsx('ml-auto shrink-0 text-gray-400 transition-transform duration-200', open && 'rotate-180')} />
      </div>

      {/* Dropdown */}
      {open && !disabled && (
        <div className="absolute z-50 mt-1 w-full bg-white rounded-xl shadow-xl ring-1 ring-black/5 border border-gray-100 overflow-hidden">
          {searchable && (
            <div className="p-2 border-b border-gray-100">
              <div className="relative">
                <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  ref={searchRef}
                  value={query}
                  onChange={e => { setQuery(e.target.value); setActive(0) }}
                  onKeyDown={onKeyDown}
                  placeholder="Search..."
                  className="w-full pl-8 pr-2 py-1.5 text-sm rounded-lg border border-gray-200 focus:outline-none focus:ring-2 focus:ring-green-500/30"
                />
              </div>
            </div>
          )}

          <div className="flex items-center justify-between px-3 py-1.5 border-b border-gray-100">
            <span className="text-[11px] text-gray-400">{value.length} selected</span>
            <div className="flex items-center gap-2">
              <button type="button" onClick={selectAll} className="text-[11px] font-semibold text-green-600 hover:text-green-700">Select all</button>
              <span className="text-gray-200">|</span>
              <button type="button" onClick={clearAll} className="text-[11px] font-semibold text-gray-500 hover:text-gray-700">Clear</button>
            </div>
          </div>

          <ul role="listbox" aria-multiselectable="true" id={listId} className="max-h-56 overflow-y-auto py-1">
            {filtered.length === 0 ? (
              <li className="px-3 py-4 text-center text-sm text-gray-400">{emptyText}</li>
            ) : filtered.map((o, i) => {
              const sel = selectedSet.has(String(o.value))
              return (
                <li key={o.value} role="option" aria-selected={sel}>
                  <button
                    type="button"
                    onMouseEnter={() => setActive(i)}
                    onClick={() => toggle(o.value)}
                    className={clsx(
                      'w-full flex items-center gap-2.5 px-3 py-2 text-sm text-left transition-colors',
                      i === active ? 'bg-gray-50' : '',
                      sel ? 'text-green-700 font-medium' : 'text-gray-700'
                    )}
                  >
                    <span className={clsx('w-4 h-4 rounded border flex items-center justify-center shrink-0', sel ? 'bg-green-600 border-green-600' : 'border-gray-300')}>
                      {sel && <Check size={12} className="text-white" />}
                    </span>
                    {o.label}
                  </button>
                </li>
              )
            })}
          </ul>
        </div>
      )}
    </div>
  )
}
