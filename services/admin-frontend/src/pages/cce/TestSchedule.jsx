import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { CalendarCheck, ArrowLeft, X, Check } from 'lucide-react'
import toast from 'react-hot-toast'
import { academicsApi, studentsApi } from '../../services/api'

const listOf = (r) => (Array.isArray(r.data) ? r.data : r.data.results || r.data.data || [])

function AssignClassesModal({ test, classes, onClose }) {
  const qc = useQueryClient()
  const [selected, setSelected] = useState(new Set(test.classes.map(c => c.class_id)))

  const toggle = (classId) => setSelected(prev => {
    const next = new Set(prev)
    next.has(classId) ? next.delete(classId) : next.add(classId)
    return next
  })

  const saveMutation = useMutation({
    mutationFn: () => academicsApi.saveTestSchedule({ test_id: test.id, class_ids: Array.from(selected) }),
    onSuccess: (res) => {
      qc.invalidateQueries(['test-schedule'])
      toast.success(res.data?.detail || 'Test schedule saved!')
      onClose()
    },
    onError: (err) => toast.error(err.response?.data?.detail || 'Failed to save test schedule'),
  })

  return (
    <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[85vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <div>
            <h3 className="font-semibold text-gray-900">Assign Classes — {test.name}</h3>
            <p className="text-xs text-gray-400 mt-0.5">Assigning a class applies to all its sections for the active session.</p>
          </div>
          <button onClick={onClose} className="p-2 rounded-lg hover:bg-gray-100 text-gray-400"><X size={16} /></button>
        </div>

        <div className="px-6 py-5">
          {classes.length === 0 ? (
            <p className="text-sm text-gray-400">No classes defined yet.</p>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {classes.map(c => {
                const checked = selected.has(c.id)
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => toggle(c.id)}
                    className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-sm text-left transition-colors ${
                      checked
                        ? 'bg-blue-50 border-blue-300 text-blue-700'
                        : 'border-gray-200 text-gray-600 hover:border-blue-300'
                    }`}
                  >
                    <span className={`w-4 h-4 rounded flex items-center justify-center border shrink-0 ${checked ? 'bg-blue-600 border-blue-600' : 'border-gray-300'}`}>
                      {checked && <Check size={11} className="text-white" />}
                    </span>
                    {c.class_name}
                  </button>
                )
              })}
            </div>
          )}
          <p className="text-xs text-gray-400 mt-3">
            {selected.size === 0
              ? "No classes selected — this test won't show in Assign Subject & Test for any class until you assign it here."
              : `Selected ${selected.size} class(es).`}
          </p>
        </div>

        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-gray-100">
          <button onClick={onClose} className="btn-secondary">Cancel</button>
          <button onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending} className="btn-primary">
            {saveMutation.isPending ? 'Saving...' : 'Save'}
          </button>
        </div>
      </div>
    </div>
  )
}

export default function TestSchedule() {
  const navigate = useNavigate()
  const [assigning, setAssigning] = useState(null)

  const { data: tests = [], isLoading } = useQuery({
    queryKey: ['test-schedule'],
    queryFn: () => academicsApi.testSchedule().then(listOf),
  })

  const { data: classes = [] } = useQuery({
    queryKey: ['classMasters'],
    queryFn: () => studentsApi.classMasters().then(listOf),
  })

  return (
    <div className="space-y-4">
      <button onClick={() => navigate('/cce/assign-subjects')} className="btn-secondary flex items-center gap-2 w-fit">
        <ArrowLeft size={15} /> Back to Assign Subject &amp; Test
      </button>

      <div className="flex items-center justify-between">
        <div>
          <h1 className="page-title">Test Schedule</h1>
          <p className="page-sub">Assign each test to the classes it applies to — Assign Subject &amp; Test only shows a test for classes it's scheduled for.</p>
        </div>
      </div>

      <div className="table-container">
        <table className="data-table">
          <thead>
            <tr><th>#</th><th>Test Name</th><th>Code</th><th>Assigned Classes</th><th>Actions</th></tr>
          </thead>
          <tbody>
            {isLoading && <tr><td colSpan={5} className="text-center py-8 text-gray-400">Loading...</td></tr>}
            {!isLoading && tests.length === 0 && (
              <tr><td colSpan={5} className="text-center py-8 text-gray-400">No tests defined yet — add one in Test Master first.</td></tr>
            )}
            {tests.map((t, i) => (
              <tr key={t.id}>
                <td className="text-gray-500">{i + 1}</td>
                <td className="font-medium">{t.name}</td>
                <td className="text-gray-600">{t.code || '—'}</td>
                <td>
                  {t.classes.length === 0 ? (
                    <span className="text-xs px-2 py-0.5 rounded-full bg-amber-50 text-amber-600 font-medium">Not assigned — hidden from Assign Subject &amp; Test</span>
                  ) : (
                    <div className="flex flex-wrap gap-1">
                      {t.classes.map(c => (
                        <span key={c.class_id} className="text-xs px-2 py-0.5 rounded-full bg-blue-50 text-blue-600 font-medium">{c.class_name}</span>
                      ))}
                    </div>
                  )}
                </td>
                <td>
                  <button onClick={() => setAssigning(t)} className="btn-secondary btn-sm flex items-center gap-1.5">
                    <CalendarCheck size={13} /> Assign Classes
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {assigning && (
        <AssignClassesModal test={assigning} classes={classes} onClose={() => setAssigning(null)} />
      )}
    </div>
  )
}
