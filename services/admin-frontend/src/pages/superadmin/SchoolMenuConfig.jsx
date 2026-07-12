import { useState, useMemo, useEffect } from 'react'
import { useQuery, useMutation } from '@tanstack/react-query'
import { Loader2, Save, ListChecks } from 'lucide-react'
import toast from 'react-hot-toast'
import { rbacApi, schoolApi } from '../../services/api'

const listOf = (r) => r.data.results || r.data

function toOrderedTree(menus) {
  const byParent = {}
  menus.forEach(m => { (byParent[m.parent_id] = byParent[m.parent_id] || []).push(m) })
  Object.values(byParent).forEach(arr => arr.sort((a, b) => a.display_order - b.display_order))
  const out = []
  const walk = (parent, depth) => {
    (byParent[parent] || []).forEach(m => { out.push({ ...m, depth }); walk(m.id, depth + 1) })
  }
  walk(null, 0)
  return out
}

export default function SchoolMenuConfig() {
  const [schoolId, setSchoolId] = useState('')
  const [panel, setPanel] = useState('admin')
  const [selected, setSelected] = useState(new Set())  // menu ids, across BOTH panels

  const { data: schools = [] } = useQuery({
    queryKey: ['schools-mini'],
    queryFn: () => schoolApi.list().then(listOf),
  })

  const { data, isFetching, refetch } = useQuery({
    queryKey: ['school-active-menus', schoolId],
    queryFn: () => rbacApi.schoolActiveMenus({ school_id: schoolId }).then(r => r.data),
    enabled: !!schoolId,
  })

  useEffect(() => {
    if (data) setSelected(new Set(data.active_menu_ids))
  }, [data])

  const menus = data?.menus || []
  const panelMenus = useMemo(() => toOrderedTree(menus.filter(m => m.panel === panel)), [menus, panel])

  const saveMut = useMutation({
    mutationFn: () => rbacApi.saveSchoolActiveMenus({ school_id: Number(schoolId), active_menu_ids: [...selected] }),
    onSuccess: () => { toast.success('Active menus saved'); refetch() },
    onError: (e) => toast.error(e.response?.data?.detail || 'Failed to save'),
  })

  const toggle = (id) => setSelected(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n })

  // Toggle a whole panel's menus on/off at once
  const allPanelOn = panelMenus.length > 0 && panelMenus.every(m => selected.has(m.id))
  const togglePanelAll = () => setSelected(prev => {
    const n = new Set(prev)
    panelMenus.forEach(m => { allPanelOn ? n.delete(m.id) : n.add(m.id) })
    return n
  })

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-800">School Menu Configuration</h1>
          <p className="text-sm text-gray-500">Choose which menus are active for a school (the hard ceiling for all its users).</p>
        </div>
        {schoolId && (
          <button onClick={() => saveMut.mutate()} disabled={saveMut.isPending} className="btn-primary flex items-center gap-2">
            {saveMut.isPending ? <><Loader2 size={14} className="animate-spin" /> Saving…</> : <><Save size={14} /> Save</>}
          </button>
        )}
      </div>

      <div className="card p-5">
        <label className="form-label">School</label>
        <select className="form-select max-w-sm" value={schoolId} onChange={e => setSchoolId(e.target.value)}>
          <option value="">Select a school</option>
          {schools.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
      </div>

      {!schoolId ? (
        <div className="card p-12 text-center">
          <ListChecks size={36} className="text-gray-300 mx-auto mb-3" />
          <p className="text-sm text-gray-400">Select a school to configure its active menus.</p>
        </div>
      ) : isFetching ? (
        <div className="card p-10 text-center text-sm text-gray-400">Loading…</div>
      ) : (
        <div className="card overflow-hidden">
          <div className="flex items-center justify-between px-5 py-3 border-b border-gray-100">
            <div className="inline-flex rounded-lg border border-gray-200 overflow-hidden">
              {['admin', 'fees'].map(p => (
                <button key={p} onClick={() => setPanel(p)}
                  className={`px-4 py-1.5 text-sm font-medium capitalize transition-colors ${panel === p ? 'bg-blue-600 text-white' : 'bg-white text-gray-600 hover:bg-gray-50'}`}>
                  {p} Panel
                </button>
              ))}
            </div>
            <button onClick={togglePanelAll} className="text-xs font-semibold text-blue-600 hover:text-blue-700">
              {allPanelOn ? 'Clear all in panel' : 'Select all in panel'}
            </button>
          </div>
          <div className="p-3 max-h-[60vh] overflow-y-auto">
            {panelMenus.map(m => (
              <label key={m.id} className="flex items-center gap-2 py-1.5 hover:bg-gray-50 rounded cursor-pointer"
                style={{ paddingLeft: `${8 + m.depth * 22}px` }}>
                <input type="checkbox" className="w-4 h-4 text-blue-600 rounded" checked={selected.has(m.id)} onChange={() => toggle(m.id)} />
                <span className={m.depth === 0 ? 'font-semibold text-gray-800 text-sm' : 'text-gray-600 text-sm'}>{m.label}</span>
              </label>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
