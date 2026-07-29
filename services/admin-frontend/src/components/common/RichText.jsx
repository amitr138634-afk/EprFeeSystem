import { useRef, useEffect } from 'react'
import { Bold, Italic, Underline, List, ListOrdered, Link as LinkIcon, Heading } from 'lucide-react'

/**
 * Lightweight, dependency-free rich-text editor (contentEditable + execCommand).
 * value = HTML string; onChange(html) fires on input.
 */
export default function RichText({ value, onChange, placeholder = 'Write content...' }) {
  const ref = useRef(null)

  useEffect(() => {
    if (ref.current && (value || '') !== ref.current.innerHTML) {
      ref.current.innerHTML = value || ''
    }
  }, [value])

  const emit = () => onChange(ref.current?.innerHTML || '')
  const exec = (cmd, arg) => { document.execCommand(cmd, false, arg); ref.current?.focus(); emit() }
  const addLink = () => { const url = window.prompt('Enter URL:'); if (url) exec('createLink', url) }

  const Btn = ({ icon: Icon, onClick, title }) => (
    <button type="button" title={title} onMouseDown={e => e.preventDefault()} onClick={onClick}
      className="p-1.5 rounded hover:bg-gray-200 text-gray-600">
      <Icon size={15} />
    </button>
  )

  return (
    <div className="border border-gray-200 rounded-lg overflow-hidden focus-within:ring-2 focus-within:ring-green-500 focus-within:border-transparent">
      <div className="flex items-center gap-0.5 border-b border-gray-100 bg-gray-50 px-2 py-1 flex-wrap">
        <Btn icon={Bold} onClick={() => exec('bold')} title="Bold" />
        <Btn icon={Italic} onClick={() => exec('italic')} title="Italic" />
        <Btn icon={Underline} onClick={() => exec('underline')} title="Underline" />
        <Btn icon={Heading} onClick={() => exec('formatBlock', 'H3')} title="Heading" />
        <span className="w-px h-4 bg-gray-200 mx-1" />
        <Btn icon={List} onClick={() => exec('insertUnorderedList')} title="Bullet list" />
        <Btn icon={ListOrdered} onClick={() => exec('insertOrderedList')} title="Numbered list" />
        <Btn icon={LinkIcon} onClick={addLink} title="Insert link" />
      </div>
      <div
        ref={ref}
        contentEditable
        suppressContentEditableWarning
        onInput={emit}
        data-placeholder={placeholder}
        className="min-h-[150px] px-3 py-2 text-sm text-gray-800 leading-relaxed focus:outline-none overflow-y-auto max-h-80 [&:empty:before]:content-[attr(data-placeholder)] [&:empty:before]:text-gray-400 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_a]:text-green-600 [&_a]:underline [&_h3]:font-bold [&_h3]:text-base"
      />
    </div>
  )
}
