import { useState, useEffect } from 'react'
import { useQuery, useMutation } from '@tanstack/react-query'
import { useNavigate, useParams } from 'react-router-dom'
import { UserPlus, Save, Loader2, Eye, EyeOff } from 'lucide-react'
import toast from 'react-hot-toast'
import { authApi, schoolApi } from '../../services/api'

const listOf = (r) => r.data.results || r.data

export default function CreateUser() {
  const navigate = useNavigate()
  const { id } = useParams()
  const isEdit = !!id

  const [form, setForm] = useState({
    school_id: '', first_name: '', last_name: '', username: '', email: '', password: '',
  })
  const [panels, setPanels] = useState({ admin: false, fees: false })
  const [adminCanManageAccess, setAdminCanManageAccess] = useState(false)
  const [feesCanManageAccess, setFeesCanManageAccess] = useState(false)
  const [showPw, setShowPw] = useState(false)

  const { data: schools = [] } = useQuery({
    queryKey: ['schools-mini'],
    queryFn: () => schoolApi.list().then(listOf),
  })

  // Edit mode: load the user and prefill.
  const { data: existing } = useQuery({
    queryKey: ['user-manage', id],
    queryFn: () => authApi.getUser(id).then(r => r.data),
    enabled: isEdit,
  })
  useEffect(() => {
    if (!existing) return
    setForm({
      school_id: String(existing.school_id || ''),
      first_name: existing.first_name || '',
      last_name: existing.last_name || '',
      username: existing.username || '',
      email: (existing.email || '').endsWith('.local') ? '' : (existing.email || ''),
      password: '',
    })
    setPanels({ admin: existing.panels?.includes('admin'), fees: existing.panels?.includes('fees') })
    setAdminCanManageAccess(!!existing.admin_can_manage_access)
    setFeesCanManageAccess(!!existing.fees_can_manage_access)
  }, [existing])

  const set = (k, v) => setForm(p => ({ ...p, [k]: v }))

  const saveMut = useMutation({
    mutationFn: () => {
      const selectedPanels = Object.keys(panels).filter(p => panels[p])
      if (isEdit) {
        const payload = {
          first_name: form.first_name, last_name: form.last_name,
          username: form.username, email: form.email,
          panels: selectedPanels,
          admin_can_manage_access: adminCanManageAccess,
          fees_can_manage_access: feesCanManageAccess,
        }
        if (form.password) payload.password = form.password   // blank = unchanged
        return authApi.updateUser(id, payload)
      }
      return authApi.createUser({
        ...form, school_id: Number(form.school_id), panels: selectedPanels,
        admin_can_manage_access: adminCanManageAccess,
        fees_can_manage_access: feesCanManageAccess,
      })
    },
    onSuccess: () => { toast.success(isEdit ? 'User updated' : 'User created'); navigate('/users') },
    onError: (e) => {
      const d = e.response?.data
      toast.error(d?.detail || d?.username?.[0] || d?.username || d?.email || 'Failed to save user')
    },
  })

  // Password required only on create; school fixed on edit.
  const valid = form.first_name.trim() && form.username.trim() &&
    (panels.admin || panels.fees) &&
    (isEdit ? (form.school_id && (form.password === '' || form.password.length >= 8))
            : (form.school_id && form.password.length >= 8))

  return (
    <div className="space-y-4 max-w-2xl">
      <div>
        <h1 className="text-xl font-bold text-gray-800">{isEdit ? 'Edit User' : 'Create User'}</h1>
        <p className="text-sm text-gray-500">
          {isEdit ? 'Update this user’s details, panel access and Access Control permission.'
                  : 'Create a user for any school with panel access.'}
        </p>
      </div>

      <div className="card p-6 space-y-4">
        <div>
          <label className="form-label">School <span className="text-red-500">*</span></label>
          <select className="form-select" value={form.school_id} disabled={isEdit}
            onChange={e => set('school_id', e.target.value)}>
            <option value="">Select school</option>
            {schools.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          {isEdit && <p className="text-xs text-gray-400 mt-1">School can’t be changed after creation.</p>}
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="form-label">First Name <span className="text-red-500">*</span></label>
            <input className="form-input" value={form.first_name} onChange={e => set('first_name', e.target.value)} />
          </div>
          <div>
            <label className="form-label">Last Name</label>
            <input className="form-input" value={form.last_name} onChange={e => set('last_name', e.target.value)} />
          </div>
          <div>
            <label className="form-label">Username <span className="text-red-500">*</span></label>
            <input className="form-input" value={form.username} onChange={e => set('username', e.target.value)} />
          </div>
          <div>
            <label className="form-label">Email <span className="text-gray-400">(optional)</span></label>
            <input className="form-input" value={form.email} onChange={e => set('email', e.target.value)} />
          </div>
          <div className="col-span-2">
            <label className="form-label">
              Password {isEdit ? <span className="text-gray-400">(leave blank to keep unchanged)</span> : <span className="text-red-500">*</span>}
            </label>
            <div className="relative max-w-xs">
              <input type={showPw ? 'text' : 'password'} className="form-input pr-10" placeholder="Min 8 characters"
                value={form.password} onChange={e => set('password', e.target.value)} />
              <button type="button" onClick={() => setShowPw(v => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400">
                {showPw ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
          </div>
        </div>

        <div className="pt-2 border-t border-gray-100">
          <label className="form-label">Panel Access <span className="text-red-500">*</span></label>
          <div className="flex gap-6 mt-1">
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" className="w-4 h-4 text-blue-600 rounded" checked={panels.admin}
                onChange={e => setPanels(p => ({ ...p, admin: e.target.checked }))} />
              <span className="text-sm">Admin Panel</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" className="w-4 h-4 text-blue-600 rounded" checked={panels.fees}
                onChange={e => setPanels(p => ({ ...p, fees: e.target.checked }))} />
              <span className="text-sm">Fees Panel</span>
            </label>
          </div>
        </div>

        {(panels.admin || panels.fees) && (
          <div className="pt-2 border-t border-gray-100 space-y-2">
            {panels.admin && (
              <div>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" className="w-4 h-4 text-blue-600 rounded" checked={adminCanManageAccess}
                    onChange={e => setAdminCanManageAccess(e.target.checked)} />
                  <span className="text-sm text-gray-700 font-medium">Grant Access Control permission (Admin Panel)</span>
                </label>
                <p className="text-xs text-gray-400 mt-1 ml-6">This user can manage menu access for other Admin Panel users in their school.</p>
              </div>
            )}
            {panels.fees && (
              <div>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" className="w-4 h-4 text-blue-600 rounded" checked={feesCanManageAccess}
                    onChange={e => setFeesCanManageAccess(e.target.checked)} />
                  <span className="text-sm text-gray-700 font-medium">Grant Access Control permission (Fees Panel)</span>
                </label>
                <p className="text-xs text-gray-400 mt-1 ml-6">This user can manage menu access for other Fees Panel users in their school.</p>
              </div>
            )}
          </div>
        )}

        <div className="flex gap-3 pt-2">
          <button onClick={() => saveMut.mutate()} disabled={!valid || saveMut.isPending}
            className="btn-primary flex items-center gap-2 disabled:opacity-50">
            {saveMut.isPending
              ? <><Loader2 size={14} className="animate-spin" /> Saving…</>
              : (isEdit ? <><Save size={15} /> Save Changes</> : <><UserPlus size={15} /> Create User</>)}
          </button>
          <button onClick={() => navigate('/users')} className="btn-secondary">Cancel</button>
        </div>
      </div>
    </div>
  )
}
