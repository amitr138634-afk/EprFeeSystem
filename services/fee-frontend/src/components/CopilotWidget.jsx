import { useState, useRef, useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { Sparkles, X, Send, Bot, User as UserIcon } from 'lucide-react'
import { copilotApi } from '../services/api'

/**
 * Floating AI Copilot. Mounted ONCE in Layout, so it rides along on every
 * page without each page having to add it.
 *
 * Single-turn by design in this MVP — no conversation memory server-side, so
 * the transcript below is purely for display.
 */

const SUGGESTIONS = [
  'Aaj kitni fees collect hui?',
  'Kaun kaun defaulter hai?',
  'School ka overall fee status kya hai?',
]

function Bubble({ role, children }) {
  const isUser = role === 'user'
  return (
    <div className={`flex gap-2 ${isUser ? 'flex-row-reverse' : ''}`}>
      <div className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${
        isUser ? 'bg-gray-200 text-gray-600 dark:bg-slate-700 dark:text-slate-300'
               : 'bg-gradient-to-br from-blue-500 to-blue-600 text-white'}`}>
        {isUser ? <UserIcon size={13} /> : <Bot size={13} />}
      </div>
      <div className={`max-w-[78%] px-3.5 py-2.5 rounded-2xl text-[13px] leading-relaxed whitespace-pre-wrap break-words ${
        isUser ? 'bg-blue-600 text-white rounded-tr-sm'
               : 'bg-gray-100 text-gray-800 rounded-tl-sm dark:bg-slate-800 dark:text-slate-200'}`}>
        {children}
      </div>
    </div>
  )
}

export default function CopilotWidget() {
  const location = useLocation()
  const [open, setOpen]       = useState(false)
  const [input, setInput]     = useState('')
  const [busy, setBusy]       = useState(false)
  const [messages, setMessages] = useState([])
  // Set only while the backend is waiting on a yes/no for a write action.
  const [pending, setPending] = useState(null)
  const endRef = useRef(null)

  useEffect(() => {
    if (open) endRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, busy, open])

  const push = (msg) => setMessages(prev => [...prev, msg])

  const handleResponse = (data) => {
    if (data?.requires_confirmation) {
      // Render as a yes/no prompt instead of a normal reply — nothing has
      // been executed on the server yet at this point.
      push({ role: 'assistant', text: data.message, confirm: true })
      setPending(data.pending_action)
    } else {
      push({ role: 'assistant', text: data?.message || 'Koi jawab nahi mila.' })
      setPending(null)
    }
  }

  const errorText = (err) =>
    err?.response?.data?.message || 'Copilot abhi respond nahi kar pa raha. Thodi der baad try karein.'

  const send = async (text) => {
    const query = (text ?? input).trim()
    if (!query || busy) return
    push({ role: 'user', text: query })
    setInput('')
    setPending(null)
    setBusy(true)
    try {
      const { data } = await copilotApi.chat(query, location.pathname)
      handleResponse(data)
    } catch (err) {
      push({ role: 'assistant', text: errorText(err) })
    } finally {
      setBusy(false)
    }
  }

  const confirm = async () => {
    if (!pending || busy) return
    const token = pending
    setPending(null)
    setMessages(prev => prev.map(m => ({ ...m, confirm: false })))
    push({ role: 'user', text: 'Haan, confirm' })
    setBusy(true)
    try {
      const { data } = await copilotApi.confirm(token, '', location.pathname)
      handleResponse(data)
    } catch (err) {
      push({ role: 'assistant', text: errorText(err) })
    } finally {
      setBusy(false)
    }
  }

  const cancel = () => {
    setPending(null)
    setMessages(prev => prev.map(m => ({ ...m, confirm: false })))
    push({ role: 'assistant', text: 'Theek hai, cancel kar diya. Kuch nahi bheja gaya.' })
  }

  return (
    <div className="print:hidden">
      {/* Launcher */}
      {!open && (
        <button
          onClick={() => setOpen(true)}
          title="AI Copilot"
          className="fixed bottom-20 right-5 z-50 w-14 h-14 rounded-full shadow-lg
                     bg-gradient-to-br from-blue-500 to-blue-700 text-white
                     flex items-center justify-center hover:scale-105 active:scale-95
                     transition-transform duration-200"
        >
          <Sparkles size={22} />
        </button>
      )}

      {/* Panel */}
      {open && (
        <div className="fixed bottom-20 right-5 z-50 w-[min(380px,calc(100vw-2.5rem))] h-[min(560px,calc(100vh-9rem))]
                        flex flex-col rounded-2xl overflow-hidden
                        bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-700
                        shadow-[0_12px_48px_rgba(0,0,0,0.18)]">
          <div className="flex items-center justify-between px-4 py-3 shrink-0
                          bg-gradient-to-r from-blue-600 to-blue-700 text-white">
            <div className="flex items-center gap-2">
              <Sparkles size={16} />
              <div className="leading-none">
                <p className="text-sm font-semibold">AI Copilot</p>
                <p className="text-[10px] text-blue-100 mt-0.5">Fee Panel assistant</p>
              </div>
            </div>
            <button onClick={() => setOpen(false)} className="p-1.5 rounded-lg hover:bg-white/15 transition-colors">
              <X size={16} />
            </button>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto px-4 py-4 space-y-3">
            {messages.length === 0 && (
              <div className="space-y-3">
                <p className="text-[13px] text-gray-500 dark:text-slate-400">
                  Namaste! Fee, collection ya defaulters ke baare mein kuch bhi poochhein.
                </p>
                <div className="space-y-1.5">
                  {SUGGESTIONS.map(s => (
                    <button
                      key={s}
                      onClick={() => send(s)}
                      className="w-full text-left text-[12px] px-3 py-2 rounded-xl border
                                 border-gray-200 dark:border-slate-700 text-gray-600 dark:text-slate-300
                                 hover:bg-gray-50 dark:hover:bg-slate-800 transition-colors"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((m, i) => (
              <div key={i} className="space-y-2">
                <Bubble role={m.role}>{m.text}</Bubble>
                {m.confirm && pending && (
                  <div className="flex gap-2 pl-9">
                    <button onClick={confirm} disabled={busy}
                      className="px-3.5 py-1.5 rounded-xl text-[12px] font-semibold bg-green-600 text-white
                                 hover:bg-green-700 disabled:opacity-50 transition-colors">
                      Haan, bhejo
                    </button>
                    <button onClick={cancel} disabled={busy}
                      className="px-3.5 py-1.5 rounded-xl text-[12px] font-semibold
                                 bg-gray-100 text-gray-700 hover:bg-gray-200
                                 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700
                                 disabled:opacity-50 transition-colors">
                      Nahi
                    </button>
                  </div>
                )}
              </div>
            ))}

            {busy && (
              <Bubble role="assistant">
                <span className="inline-flex gap-1 py-0.5" aria-label="Typing">
                  {[0, 150, 300].map(delay => (
                    <span key={delay}
                      className="w-1.5 h-1.5 rounded-full bg-gray-400 animate-bounce"
                      style={{ animationDelay: `${delay}ms` }} />
                  ))}
                </span>
              </Bubble>
            )}
            <div ref={endRef} />
          </div>

          <form
            onSubmit={e => { e.preventDefault(); send() }}
            className="shrink-0 flex items-center gap-2 p-3 border-t border-gray-100 dark:border-slate-800"
          >
            <input
              value={input}
              onChange={e => setInput(e.target.value)}
              disabled={busy}
              placeholder="Apna sawaal likhein..."
              className="flex-1 px-3.5 py-2 rounded-xl text-[13px] bg-gray-50 dark:bg-slate-800
                         border border-gray-200 dark:border-slate-700 text-gray-800 dark:text-slate-200
                         placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500/40
                         disabled:opacity-60"
            />
            <button type="submit" disabled={busy || !input.trim()}
              className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0
                         hover:bg-blue-700 disabled:opacity-40 transition-colors">
              <Send size={15} />
            </button>
          </form>
        </div>
      )}
    </div>
  )
}
