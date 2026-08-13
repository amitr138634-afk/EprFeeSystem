import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { UserPlus, ToggleLeft, ToggleRight, Building2, Edit, ShieldCheck } from 'lucide-react'
import toast from 'react-hot-toast'
import { authApi, schoolApi } from '../../services/api'

const listOf = (r) => r.data.results || r.data

function PanelBadges({ panels }) {
  if (!panels || panels.length === 0) return <span className="text-gray-400">—</span>
  const both = panels.includes('admin') && panels.includes('fees')
  if (both) return <span className="badge badge-blue">Both</span>
  if (panels.includes('admin')) return <span className="badge badge-green">Admin</span>
  if (panels.includes('fees')) return <span className="badge badge-yellow">Fees</span>
  return <span className="text-gray-400">—</span>
}

export default function UserList() {
  const navigate = useNavigate()
  const qc = useQueryClient()

  const { data: users = [], isLoading } = useQuery({
    queryKey: ['rbac-users'],
    queryFn: () => authApi.listUsersRbac().then(listOf),
  })
  const { data: schools = [] } = useQuery({
    queryKey: ['schools-mini'],
    queryFn: () => schoolApi.list().then(listOf),
  })
  const schoolMap = Object.fromEntries(schools.map(s => [s.id, s.name]))

  const toggleMut = useMutation({
    mutationFn: (id) => authApi.toggleUserActive(id),
    onSuccess: () => qc.invalidateQueries(['rbac-users']),
    onError: () => toast.error('Failed to toggle user'),
  })

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-800">Users</h1>
          <p className="text-sm text-gray-500">All users across every school, with their panel access.</p>
        </div>
        <button onClick={() => navigate('/users/create')} className="btn-primary flex items-center gap-2">
          <UserPlus size={16} /> Create User
        </button>
      </div>

      <div className="card overflow-hidden">
        {isLoading ? (
          <div className="p-10 text-center text-sm text-gray-400">Loading…</div>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Name</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Username</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">School</th>
                <th className="px-4 py-3 text-center text-xs font-semibold text-gray-500 uppercase">Panel Access</th>
                <th className="px-4 py-3 text-center text-xs font-semibold text-gray-500 uppercase">Access Control</th>
                <th className="px-4 py-3 text-center text-xs font-semibold text-gray-500 uppercase">Status</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {users.map(u => (
                <tr key={u.id} className="hover:bg-gray-50 group">
                  <td className="px-4 py-3 font-medium text-gray-800">{u.full_name}</td>
                  <td className="px-4 py-3 text-violet-600 font-mono text-sm">@{u.username || '—'}</td>
                  <td className="px-4 py-3 text-gray-600">
                    <span className="inline-flex items-center gap-1"><Building2 size={13} className="text-gray-400" />{schoolMap[u.school_id] || (u.school_id ? `#${u.school_id}` : '—')}</span>
                  </td>
                  <td className="px-4 py-3 text-center">
                    {u.role === 'super_admin' ? <span className="badge badge-blue">Super Admin</span> : <PanelBadges panels={u.panels} />}
                  </td>
                  <td className="px-4 py-3 text-center">
                    {u.role === 'super_admin' ? (
                      <span className="text-gray-400">—</span>
                    ) : !u.admin_can_manage_access && !u.fees_can_manage_access ? (
                      <span className="text-gray-400 text-xs">No</span>
                    ) : (
                      <div className="flex items-center justify-center gap-2 text-xs font-medium">
                        {u.admin_can_manage_access && (
                          <span className="inline-flex items-center gap-1 text-green-600"><ShieldCheck size={14} /> Admin</span>
                        )}
                        {u.fees_can_manage_access && (
                          <span className="inline-flex items-center gap-1 text-amber-600"><ShieldCheck size={14} /> Fees</span>
                        )}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-center">
                    {u.role === 'super_admin' ? (
                      <span className="badge badge-gray">—</span>
                    ) : (
                      <button onClick={() => toggleMut.mutate(u.id)} className="inline-flex items-center gap-1.5 text-xs">
                        {u.is_active
                          ? <><ToggleRight size={20} className="text-green-500" /><span className="badge badge-green">Active</span></>
                          : <><ToggleLeft size={20} className="text-gray-400" /><span className="badge badge-gray">Inactive</span></>}
                      </button>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {u.role !== 'super_admin' && (
                      <button onClick={() => navigate(`/users/edit/${u.id}`)} title="Edit user"
                        className="p-1.5 hover:bg-blue-50 rounded text-blue-600 opacity-0 group-hover:opacity-100 transition-opacity">
                        <Edit size={14} />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
