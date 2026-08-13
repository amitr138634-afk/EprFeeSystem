import { useState, useMemo } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ChevronLeft, ChevronRight, X, Save, Trash2, CalendarDays, RefreshCw, CheckSquare, Square } from 'lucide-react'
import toast from 'react-hot-toast'
import { academicsApi } from '../../services/api'
import { confirmDelete } from '../../utils/confirmDelete'

const listOf = (r) => r.data.results || r.data || []

const COLORS = ['#3b82f6', '#ef4444', '#22c55e', '#f59e0b', '#8b5cf6', '#ec4899', '#06b6d4', '#64748b']
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

const pad = (n) => String(n).padStart(2, '0')
const toISO = (y, m, d) => `${y}-${pad(m + 1)}-${pad(d)}`

// month is 0-indexed. Returns a flat array of {day, iso} | null (padding),
// always a multiple of 7 so the grid renders full weeks only.
function buildMonthCells(year, month) {
  const startWeekday = new Date(year, month, 1).getDay()
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const cells = []
  for (let i = 0; i < startWeekday; i++) cells.push(null)
  for (let d = 1; d <= daysInMonth; d++) cells.push({ day: d, iso: toISO(year, month, d) })
  while (cells.length % 7 !== 0) cells.push(null)
  return cells
}

function EventFormModal({ initialDate, event, onClose, onSaved, onDeleted }) {
  const isEdit = !!event
  const [title, setTitle] = useState(event?.title || '')
  const [description, setDescription] = useState(event?.description || '')
  const [startDate, setStartDate] = useState(event?.start_date || initialDate)
  const [endDate, setEndDate] = useState(event?.end_date || initialDate)
  const [startTime, setStartTime] = useState(event?.start_time || '')
  const [endTime, setEndTime] = useState(event?.end_time || '')
  const [color, setColor] = useState(event?.color || COLORS[0])
  const [eventStatus, setEventStatus] = useState(event?.status || 'published')
  const [showToStudents, setShowToStudents] = useState(event?.show_to_students ?? true)
  const [showToTeachers, setShowToTeachers] = useState(event?.show_to_teachers ?? false)
  const [selectedKeys, setSelectedKeys] = useState(new Set())
  const [saving, setSaving] = useState(false)

  const { data: classSections = [] } = useQuery({
    queryKey: ['event-class-sections'],
    queryFn: () => academicsApi.eventClassSections().then(listOf),
    enabled: !isEdit,
  })

  const toggleWholeClass = (classId) => {
    setSelectedKeys(prev => {
      const next = new Set(prev)
      const key = `${classId}:all`
      const cls = classSections.find(c => c.class_id === classId)
      if (next.has(key)) next.delete(key)
      else { next.add(key); cls?.sections.forEach(s => next.delete(`${classId}:${s.section_id}`)) }
      return next
    })
  }
  const toggleSection = (classId, sectionId) => {
    setSelectedKeys(prev => {
      const next = new Set(prev)
      const key = `${classId}:${sectionId}`
      if (next.has(key)) next.delete(key)
      else { next.add(key); next.delete(`${classId}:all`) }
      return next
    })
  }
  const allWholeClassSelected = classSections.length > 0 && classSections.every(c => selectedKeys.has(`${c.class_id}:all`))
  const toggleSelectAll = () => {
    setSelectedKeys(allWholeClassSelected ? new Set() : new Set(classSections.map(c => `${c.class_id}:all`)))
  }

  const targets = useMemo(() => {
    const out = []
    for (const key of selectedKeys) {
      const [classId, sectionKey] = key.split(':')
      out.push({ class_id: Number(classId), section_id: sectionKey === 'all' ? null : Number(sectionKey) })
    }
    return out
  }, [selectedKeys])

  const onSave = async () => {
    if (!title.trim() || !startDate) { toast.error('Title and start date are required.'); return }
    if (endDate < startDate) { toast.error('End date cannot be before start date.'); return }
    if (!showToStudents && !showToTeachers) {
      toast.error('Select at least one audience: Student App and/or Teacher App.'); return
    }
    setSaving(true)
    try {
      if (isEdit) {
        await academicsApi.updateEvent(event.id, {
          title: title.trim(), description, start_date: startDate, end_date: endDate,
          start_time: startTime || null, end_time: endTime || null, color, status: eventStatus,
          show_to_students: showToStudents, show_to_teachers: showToTeachers,
        })
        toast.success('Event updated')
      } else {
        await academicsApi.createEvent({
          title: title.trim(), description, start_date: startDate, end_date: endDate,
          start_time: startTime || null, end_time: endTime || null, color, status: eventStatus,
          show_to_students: showToStudents, show_to_teachers: showToTeachers,
          targets: JSON.stringify(targets),
        })
        toast.success('Event created')
      }
      onSaved()
    } catch (e) {
      toast.error(e?.response?.data?.detail || 'Could not save event.')
    } finally {
      setSaving(false)
    }
  }

  const onDelete = async () => {
    if (!(await confirmDelete(`"${event.title}" will be permanently deleted.`))) return
    try {
      await academicsApi.deleteEvent(event.id)
      toast.success('Event deleted')
      onDeleted()
    } catch { toast.error('Could not delete event.') }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 sticky top-0 bg-white rounded-t-2xl">
          <h2 className="text-lg font-bold text-gray-800 flex items-center gap-2"><CalendarDays size={18} />{isEdit ? 'Edit Event' : 'New Event'}</h2>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-gray-100"><X size={18} /></button>
        </div>

        <div className="p-5 space-y-4">
          <div>
            <label className="form-label">Title *</label>
            <input className="form-input" value={title} onChange={e => setTitle(e.target.value)} placeholder="e.g. Annual Sports Day" />
          </div>
          <div>
            <label className="form-label">Description</label>
            <textarea className="form-input" rows={3} value={description} onChange={e => setDescription(e.target.value)} placeholder="Details..." />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="form-label">Start Date *</label>
              <input type="date" className="form-input" value={startDate} onChange={e => setStartDate(e.target.value)} />
            </div>
            <div>
              <label className="form-label">End Date *</label>
              <input type="date" className="form-input" value={endDate} onChange={e => setEndDate(e.target.value)} min={startDate} />
            </div>
            <div>
              <label className="form-label">Start Time</label>
              <input type="time" className="form-input" value={startTime} onChange={e => setStartTime(e.target.value)} />
            </div>
            <div>
              <label className="form-label">End Time</label>
              <input type="time" className="form-input" value={endTime} onChange={e => setEndTime(e.target.value)} />
            </div>
          </div>

          <div>
            <label className="form-label">Color</label>
            <div className="flex gap-2">
              {COLORS.map(c => (
                <button
                  key={c} type="button" onClick={() => setColor(c)}
                  className="w-7 h-7 rounded-full border-2"
                  style={{ backgroundColor: c, borderColor: color === c ? '#111827' : 'transparent' }}
                />
              ))}
            </div>
          </div>

          <div>
            <label className="form-label">Status</label>
            <select className="form-input" value={eventStatus} onChange={e => setEventStatus(e.target.value)}>
              <option value="published">Published</option>
              <option value="draft">Draft</option>
            </select>
          </div>

          <div className="flex gap-6">
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input type="checkbox" checked={showToStudents} onChange={e => setShowToStudents(e.target.checked)} />
              <span className="text-sm font-semibold text-gray-700">Show in Student App</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input type="checkbox" checked={showToTeachers} onChange={e => setShowToTeachers(e.target.checked)} />
              <span className="text-sm font-semibold text-gray-700">Show in Teacher App</span>
            </label>
          </div>

          {isEdit ? (
            <div className="bg-gray-50 rounded-xl p-3 text-sm text-gray-600">
              {showToStudents && (
                <p>Student App audience: {event.show_to_students ? `${event.student_count} student(s)` : 'will broadcast to every active student on save'}
                  {event.targets?.length > 0 && ` (classes: ${event.targets.map(t => `${t.class_display}${t.section_display && t.section_display !== 'All Sections' ? '-' + t.section_display : ''}`).join(', ')})`}
                </p>
              )}
              {showToTeachers && (
                <p>Teacher App audience: {event.show_to_teachers ? `${event.staff_count} staff member(s)` : 'will broadcast to every active staff member on save'}</p>
              )}
              <p className="text-xs text-gray-400 mt-1">Turning an audience on/off re-broadcasts or clears it — the class/section targets themselves can't be changed here.</p>
            </div>
          ) : (
            <>
              {showToStudents && (
                <div className="border border-gray-200 rounded-xl p-3">
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-sm font-semibold text-gray-700">Target Classes / Sections</p>
                    {classSections.length > 0 && (
                      <label className="flex items-center gap-1.5 cursor-pointer select-none text-xs">
                        {allWholeClassSelected ? <CheckSquare size={14} className="text-purple-600" /> : <Square size={14} className="text-gray-400" />}
                        <input type="checkbox" className="hidden" checked={allWholeClassSelected} onChange={toggleSelectAll} />
                        <span className="font-semibold text-gray-600">Select All</span>
                      </label>
                    )}
                  </div>
                  <p className="text-xs text-gray-400 mb-2">Leave every class/section unchecked to broadcast to every active student.</p>
                  <div className="grid grid-cols-2 gap-2 max-h-40 overflow-y-auto mb-3">
                    {classSections.map(cls => {
                      const wholeSelected = selectedKeys.has(`${cls.class_id}:all`)
                      return (
                        <div key={cls.class_id} className="border border-gray-100 rounded-lg p-2">
                          <label className="flex items-center gap-1.5 cursor-pointer select-none mb-1">
                            {wholeSelected ? <CheckSquare size={13} className="text-purple-600" /> : <Square size={13} className="text-gray-400" />}
                            <input type="checkbox" className="hidden" checked={wholeSelected} onChange={() => toggleWholeClass(cls.class_id)} />
                            <span className="text-xs font-semibold text-gray-800">{cls.class_name}</span>
                          </label>
                          {cls.sections.length > 0 && (
                            <div className="flex flex-wrap gap-1 pl-1">
                              {cls.sections.map(sec => {
                                const checked = selectedKeys.has(`${cls.class_id}:${sec.section_id}`)
                                return (
                                  <label key={sec.section_id} className={`text-[10px] px-1.5 py-0.5 rounded border cursor-pointer ${checked ? 'bg-purple-50 border-purple-300 text-purple-700 font-semibold' : 'bg-white border-gray-200 text-gray-600'} ${wholeSelected ? 'opacity-40 pointer-events-none' : ''}`}>
                                    <input type="checkbox" className="hidden" checked={checked} onChange={() => toggleSection(cls.class_id, sec.section_id)} />
                                    {sec.section_name}
                                  </label>
                                )
                              })}
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}

              {showToTeachers && (
                <p className="text-xs text-gray-400 px-1">This event will be shown to every active staff member in the Teacher App.</p>
              )}
            </>
          )}
        </div>

        <div className="flex items-center justify-between px-5 py-4 border-t border-gray-100 sticky bottom-0 bg-white rounded-b-2xl">
          {isEdit ? (
            <button onClick={onDelete} className="px-3 py-2 rounded-lg text-red-600 hover:bg-red-50 flex items-center gap-1.5 text-sm font-semibold">
              <Trash2 size={15} /> Delete
            </button>
          ) : <span />}
          <div className="flex gap-2">
            <button onClick={onClose} className="px-4 py-2 rounded-lg text-gray-600 hover:bg-gray-100 text-sm font-semibold">Cancel</button>
            <button onClick={onSave} disabled={saving} className="btn-primary flex items-center gap-1.5">
              {saving ? <RefreshCw size={14} className="animate-spin" /> : <Save size={14} />} Save
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

export default function EventCalendar() {
  const queryClient = useQueryClient()
  const today = new Date()
  const [viewYear, setViewYear] = useState(today.getFullYear())
  const [viewMonth, setViewMonth] = useState(today.getMonth())
  const [createDate, setCreateDate] = useState(null)
  const [editingEvent, setEditingEvent] = useState(null)

  const { data: eventsData, isLoading } = useQuery({
    queryKey: ['events', viewYear, viewMonth],
    queryFn: () => academicsApi.events({ month: viewMonth + 1, year: viewYear }).then(listOf),
  })
  const events = eventsData || []

  const eventsByDate = useMemo(() => {
    const map = {}
    events.forEach(ev => {
      let d = new Date(ev.start_date + 'T00:00:00')
      const end = new Date(ev.end_date + 'T00:00:00')
      while (d <= end) {
        const key = toISO(d.getFullYear(), d.getMonth(), d.getDate())
        ;(map[key] ||= []).push(ev)
        d.setDate(d.getDate() + 1)
      }
    })
    return map
  }, [events])

  const cells = buildMonthCells(viewYear, viewMonth)
  const monthLabel = new Date(viewYear, viewMonth).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
  const todayIso = toISO(today.getFullYear(), today.getMonth(), today.getDate())

  const goPrev = () => {
    if (viewMonth === 0) { setViewYear(y => y - 1); setViewMonth(11) } else setViewMonth(m => m - 1)
  }
  const goNext = () => {
    if (viewMonth === 11) { setViewYear(y => y + 1); setViewMonth(0) } else setViewMonth(m => m + 1)
  }

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['events'] })

  return (
    <div className="p-6 max-w-6xl mx-auto">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-800 flex items-center gap-2"><CalendarDays className="w-6 h-6" />Event Calendar</h1>
          <p className="text-gray-600 mt-1">Click a date to create an event; click an event to view/edit it.</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={goPrev} className="p-2 rounded-lg border border-gray-200 hover:bg-gray-50"><ChevronLeft size={18} /></button>
          <span className="font-semibold text-gray-800 w-40 text-center">{monthLabel}</span>
          <button onClick={goNext} className="p-2 rounded-lg border border-gray-200 hover:bg-gray-50"><ChevronRight size={18} /></button>
        </div>
      </div>

      <div className="card overflow-hidden">
        <div className="grid grid-cols-7 bg-gray-50 border-b border-gray-200">
          {WEEKDAYS.map(w => (
            <div key={w} className="px-2 py-2 text-center text-xs font-semibold text-gray-500 uppercase">{w}</div>
          ))}
        </div>
        {isLoading ? (
          <div className="p-10 text-center text-gray-400">Loading calendar...</div>
        ) : (
          <div className="grid grid-cols-7">
            {cells.map((cell, idx) => (
              <div
                key={idx}
                onClick={() => cell && setCreateDate(cell.iso)}
                className={`min-h-[100px] border-b border-r border-gray-100 p-1.5 ${cell ? 'cursor-pointer hover:bg-gray-50' : 'bg-gray-50/40'} ${cell?.iso === todayIso ? 'bg-blue-50/50' : ''}`}
              >
                {cell && (
                  <>
                    <span className={`text-xs font-semibold ${cell.iso === todayIso ? 'text-blue-600' : 'text-gray-500'}`}>{cell.day}</span>
                    <div className="mt-1 space-y-0.5">
                      {(eventsByDate[cell.iso] || []).slice(0, 3).map(ev => (
                        <button
                          key={ev.id}
                          onClick={(e) => { e.stopPropagation(); setEditingEvent(ev) }}
                          className="w-full text-left text-[10px] px-1.5 py-0.5 rounded truncate text-white font-medium"
                          style={{ backgroundColor: ev.color }}
                          title={ev.title}
                        >
                          {ev.title}
                        </button>
                      ))}
                      {(eventsByDate[cell.iso] || []).length > 3 && (
                        <p className="text-[10px] text-gray-400 pl-1">+{(eventsByDate[cell.iso] || []).length - 3} more</p>
                      )}
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {createDate && (
        <EventFormModal
          initialDate={createDate}
          onClose={() => setCreateDate(null)}
          onSaved={() => { setCreateDate(null); refresh() }}
        />
      )}
      {editingEvent && (
        <EventFormModal
          event={editingEvent}
          onClose={() => setEditingEvent(null)}
          onSaved={() => { setEditingEvent(null); refresh() }}
          onDeleted={() => { setEditingEvent(null); refresh() }}
        />
      )}
    </div>
  )
}
