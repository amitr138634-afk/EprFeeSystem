import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { SlidersHorizontal, Loader2 } from 'lucide-react'
import toast from 'react-hot-toast'
import { rbacApi } from '../../services/api'

// Order flat menus into tree DFS order with depth (parent_id based) — same
// logic as admin-frontend's UserMenuOverride.jsx (see [[rbac-architecture]]
// memory), reimplemented here rather than shared since this codebase
// doesn't share components across the separate frontend apps.
function ordered(menus) {
  const byParent = {}
  menus.forEach(m => { (byParent[m.parent_id] = byParent[m.parent_id] || []).push(m) })
  const ids = new Set(menus.map(m => m.menu_id))
  const roots = menus.filter(m => !ids.has(m.parent_id))
  const byParent2 = { ...byParent, [null]: roots }
  const out = []
  const walk = (parentKey, depth) => {
    (byParent2[parentKey] || []).forEach(m => { out.push({ ...m, depth }); walk(m.menu_id, depth + 1) })
  }
  walk(null, 0)
  return out.length ? out : menus.map(m => ({ ...m, depth: 0 }))
}

// Fees Panel equivalent of admin-frontend's "User Menu Access" page — scoped
// entirely to panel='fees' (see PanelUserListView / UserMenuOverrideView on
// fee-backend, both panel-gated). A Fees Panel Access Control holder here
// may only ever see/manage other Fees Panel users and Fees Panel menus,
// never Admin Panel ones.
export default function UserMenuAccess() {
  const qc = useQueryClient()
  const [userId, setUserId] = useState('')

  const { data: users = [] } = useQuery({
    queryKey: ['my-panel-users', 'fees'],
    queryFn: () => rbacApi.panelUsers({ panel: 'fees' }).then(r => r.data),
  })

  const { data, isFetching } = useQuery({
    queryKey: ['fees-user-overrides', userId],
    queryFn: () => rbacApi.userMenuOverrides(userId, { panel: 'fees' }).then(r => r.data),
    enabled: !!userId,
  })

  const setMut = useMutation({
    mutationFn: ({ menu_id, is_granted }) => rbacApi.setUserMenuOverride(userId, { panel: 'fees', menu_id, is_granted }),
    onSuccess: () => qc.invalidateQueries(['fees-user-overrides', userId]),
    onError: () => toast.error('Failed to update override'),
  })

  const rows = data ? ordered(data.menus) : []

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold text-gray-800 dark:text-white">User Menu Access</h1>
        <p className="text-sm text-gray-500 dark:text-slate-400">Override individual Fees Panel menus for a specific user in your school. Other users with the same role are unaffected.</p>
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
          <p className="text-sm text-gray-400">Select a user to view and override their Fees Panel menu access.</p>
        </div>
      ) : isFetching ? (
        <div className="card p-10 text-center text-sm text-gray-400">Loading…</div>
      ) : (
        <div className="card overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50 dark:bg-slate-800/50 border-b border-gray-200 dark:border-slate-700">
                <th className="px-4 py-2.5 text-left text-xs font-semibold text-gray-500 uppercase">Menu</th>
                <th className="px-4 py-2.5 text-center text-xs font-semibold text-gray-500 uppercase">Effective</th>
                <th className="px-4 py-2.5 text-center text-xs font-semibold text-gray-500 uppercase">Access</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(m => {
                const cur = m.override === null || m.override === undefined ? 'default' : (m.override ? 'on' : 'off')
                return (
                  <tr key={m.menu_id} className="border-b border-gray-100 dark:border-slate-800 hover:bg-gray-50 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-2" style={{ paddingLeft: `${16 + m.depth * 20}px` }}>
                      <span className={m.depth === 0 ? 'font-semibold text-gray-800 dark:text-white' : 'text-gray-600 dark:text-slate-300'}>{m.label}</span>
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
