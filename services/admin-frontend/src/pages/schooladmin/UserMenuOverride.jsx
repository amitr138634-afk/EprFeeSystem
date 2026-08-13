import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { SlidersHorizontal, Loader2 } from 'lucide-react'
import toast from 'react-hot-toast'
import { rbacApi } from '../../services/api'

// Order flat menus into tree DFS order with depth (parent_id based).
function ordered(menus) {
  const byParent = {}
  menus.forEach(m => { (byParent[m.parent_id] = byParent[m.parent_id] || []).push(m) })
  const out = []
  const walk = (parent, depth) => {
    (byParent[parent] || []).forEach(m => { out.push({ ...m, depth }); walk(m.menu_id, depth + 1) })
  }
  // roots = those whose parent_id isn't among these menus
  const ids = new Set(menus.map(m => m.menu_id))
  const roots = menus.filter(m => !ids.has(m.parent_id))
  const seed = {}
  roots.forEach(m => { (seed[null] = seed[null] || []).push(m) })
  // fallback simple ordering if parent linkage is partial
  const byParent2 = { ...byParent }
  byParent2[null] = roots
  const out2 = []
  const walk2 = (parentKey, depth) => {
    (byParent2[parentKey] || []).forEach(m => { out2.push({ ...m, depth }); walk2(m.menu_id, depth + 1) })
  }
  walk2(null, 0)
  return out2.length ? out2 : menus.map(m => ({ ...m, depth: 0 }))
}

export default function UserMenuOverride() {
  const qc = useQueryClient()
  const [userId, setUserId] = useState('')

  // Scoped to Admin Panel users/menus only — this page lives in the Admin
  // Panel, so an Access Control holder using it may only ever manage
  // Admin Panel users, never Fees Panel ones (see PanelUserListView /
  // UserMenuOverrideView on the backend, both panel-gated now).
  const { data: users = [] } = useQuery({
    queryKey: ['my-panel-users', 'admin'],
    queryFn: () => rbacApi.panelUsers({ panel: 'admin' }).then(r => r.data),
  })

  const { data, isFetching } = useQuery({
    queryKey: ['user-overrides', userId],
    queryFn: () => rbacApi.userMenuOverrides(userId, { panel: 'admin' }).then(r => r.data),
    enabled: !!userId,
  })

  const setMut = useMutation({
    mutationFn: ({ menu_id, is_granted }) => rbacApi.setUserMenuOverride(userId, { panel: 'admin', menu_id, is_granted }),
    onSuccess: () => qc.invalidateQueries(['user-overrides', userId]),
    onError: () => toast.error('Failed to update override'),
  })

  const rows = data ? ordered(data.menus) : []

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold text-gray-800">User Menu Access</h1>
        <p className="text-sm text-gray-500">Override individual menus for a specific user in your school. Other users with the same role are unaffected.</p>
      </div>

      <div className="card p-5">
        <label className="form-label">User</label>
        <select className="form-select max-w-sm" value={userId} onChange={e => setUserId(e.target.value)}>
          <option value="">Select a user</option>
          {users.map(u => (
            <option key={u.id} value={u.id}>{u.full_name} (@{u.username})</option>
          ))}
        </select>
      </div>

      {!userId ? (
        <div className="card p-12 text-center">
          <SlidersHorizontal size={36} className="text-gray-300 mx-auto mb-3" />
          <p className="text-sm text-gray-400">Select a user to view and override their menu access.</p>
        </div>
      ) : isFetching ? (
        <div className="card p-10 text-center text-sm text-gray-400">Loading…</div>
      ) : (
        <div className="card overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200">
                <th className="px-4 py-2.5 text-left text-xs font-semibold text-gray-500 uppercase">Menu</th>
                <th className="px-4 py-2.5 text-center text-xs font-semibold text-gray-500 uppercase">Effective</th>
                <th className="px-4 py-2.5 text-center text-xs font-semibold text-gray-500 uppercase">Access</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(m => {
                const cur = m.override === null || m.override === undefined ? 'default' : (m.override ? 'on' : 'off')
                return (
                  <tr key={m.menu_id} className="border-b border-gray-100 hover:bg-gray-50">
                    <td className="px-4 py-2" style={{ paddingLeft: `${16 + m.depth * 20}px` }}>
                      <span className={m.depth === 0 ? 'font-semibold text-gray-800' : 'text-gray-600'}>{m.label}</span>
                    </td>
                    <td className="px-4 py-2 text-center">
                      {m.effective ? <span className="badge badge-green">Visible</span> : <span className="badge badge-gray">Hidden</span>}
                    </td>
                    <td className="px-4 py-2 text-center">
                      <select className="form-input py-1 text-xs w-32 mx-auto"
                        value={cur}
                        onChange={e => {
                          const v = e.target.value
                          const is_granted = v === 'default' ? null : v === 'on'
                          setMut.mutate({ menu_id: m.menu_id, is_granted })
                        }}>
                        <option value="default">Default (visible)</option>
                        <option value="on">Force show</option>
                        <option value="off">Hide</option>
                      </select>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
