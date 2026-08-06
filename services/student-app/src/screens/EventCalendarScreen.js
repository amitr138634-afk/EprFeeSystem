import React, { useEffect, useState, useCallback, useMemo } from 'react'
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, ActivityIndicator } from 'react-native'
import { studentAcademicsApi } from '../adminApi'

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S']
const pad = (n) => String(n).padStart(2, '0')
const toISO = (y, m, d) => `${y}-${pad(m + 1)}-${pad(d)}`

function buildMonthCells(year, month) {
  const startWeekday = new Date(year, month, 1).getDay()
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const cells = []
  for (let i = 0; i < startWeekday; i++) cells.push(null)
  for (let d = 1; d <= daysInMonth; d++) cells.push({ day: d, iso: toISO(year, month, d) })
  while (cells.length % 7 !== 0) cells.push(null)
  return cells
}

const fmtTime = (t) => {
  if (!t) return ''
  const [h, m] = t.split(':')
  const hour = parseInt(h, 10)
  const ampm = hour >= 12 ? 'PM' : 'AM'
  const h12 = hour % 12 === 0 ? 12 : hour % 12
  return `${h12}:${m} ${ampm}`
}

// Read-only calendar — events are created/edited from the Admin Panel only.
// Shows events explicitly targeted at this student (stu_id) or broadcast to
// every active student (see MyEventsView on the backend).
export default function EventCalendarScreen() {
  const today = new Date()
  const [viewYear, setViewYear] = useState(today.getFullYear())
  const [viewMonth, setViewMonth] = useState(today.getMonth())
  const [events, setEvents] = useState([])
  const [loading, setLoading] = useState(true)
  const [selectedIso, setSelectedIso] = useState(null)

  const load = useCallback(async (year, month) => {
    setLoading(true)
    try {
      const { data } = await studentAcademicsApi.myEvents({ month: month + 1, year })
      setEvents(data.results || data || [])
    } catch (_) {
      setEvents([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load(viewYear, viewMonth) }, [load, viewYear, viewMonth])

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
  const selectedEvents = selectedIso ? (eventsByDate[selectedIso] || []) : []

  const goPrev = () => {
    setSelectedIso(null)
    if (viewMonth === 0) { setViewYear(y => y - 1); setViewMonth(11) } else setViewMonth(m => m - 1)
  }
  const goNext = () => {
    setSelectedIso(null)
    if (viewMonth === 11) { setViewYear(y => y + 1); setViewMonth(0) } else setViewMonth(m => m + 1)
  }

  return (
    <ScrollView style={{ flex: 1, backgroundColor: '#f3f4f6' }} contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
      <Text style={styles.heading}>Event Calendar</Text>
      <Text style={styles.sub}>Tap a date for full details</Text>

      <View style={styles.monthNav}>
        <TouchableOpacity onPress={goPrev} style={styles.navBtn}><Text style={styles.navBtnText}>‹</Text></TouchableOpacity>
        <Text style={styles.monthLabel}>{monthLabel}</Text>
        <TouchableOpacity onPress={goNext} style={styles.navBtn}><Text style={styles.navBtnText}>›</Text></TouchableOpacity>
      </View>

      <View style={styles.card}>
        <View style={styles.weekRow}>
          {WEEKDAYS.map((w, i) => <Text key={i} style={styles.weekLabel}>{w}</Text>)}
        </View>
        {loading ? (
          <ActivityIndicator color="#16a34a" style={{ marginVertical: 20 }} />
        ) : (
          <View style={styles.grid}>
            {cells.map((cell, idx) => {
              const dayEvents = cell ? (eventsByDate[cell.iso] || []) : []
              const isToday = cell?.iso === todayIso
              const isSelected = cell?.iso === selectedIso
              return (
                <TouchableOpacity
                  key={idx}
                  disabled={!cell}
                  onPress={() => setSelectedIso(cell.iso === selectedIso ? null : cell.iso)}
                  style={[styles.dayCell, isSelected && styles.dayCellSelected]}
                  activeOpacity={0.7}
                >
                  {cell && (
                    <>
                      <Text style={[styles.dayText, isToday && styles.dayTextToday]}>{cell.day}</Text>
                      {dayEvents.slice(0, 2).map(ev => (
                        <View key={ev.id} style={[styles.eventPill, { backgroundColor: ev.color }]}>
                          <Text style={styles.eventPillText} numberOfLines={1}>{ev.title}</Text>
                        </View>
                      ))}
                      {dayEvents.length > 2 && <Text style={styles.moreText}>+{dayEvents.length - 2} more</Text>}
                    </>
                  )}
                </TouchableOpacity>
              )
            })}
          </View>
        )}
      </View>

      {selectedIso && (
        <View style={styles.detailBox}>
          <Text style={styles.detailDate}>{new Date(selectedIso + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}</Text>
          {selectedEvents.length === 0 ? (
            <Text style={styles.muted}>No events on this day.</Text>
          ) : (
            selectedEvents.map(ev => (
              <View key={ev.id} style={styles.eventRow}>
                <View style={[styles.eventColorBar, { backgroundColor: ev.color }]} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.eventTitle}>{ev.title}</Text>
                  {(ev.start_time || ev.end_time) && (
                    <Text style={styles.eventTime}>{fmtTime(ev.start_time)}{ev.end_time ? ` - ${fmtTime(ev.end_time)}` : ''}</Text>
                  )}
                  {!!ev.description && <Text style={styles.eventDesc}>{ev.description}</Text>}
                  {!!ev.sender_name && <Text style={styles.eventSender}>Posted by {ev.sender_name}</Text>}
                </View>
              </View>
            ))
          )}
        </View>
      )}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  heading: { fontSize: 22, fontWeight: '800', color: '#111827' },
  sub: { fontSize: 13, color: '#6b7280', marginTop: 4, marginBottom: 14 },
  monthNav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 20, marginBottom: 12 },
  navBtn: { width: 34, height: 34, borderRadius: 17, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#e5e7eb' },
  navBtnText: { fontSize: 18, fontWeight: '700', color: '#16a34a' },
  monthLabel: { fontSize: 15, fontWeight: '800', color: '#111827', width: 150, textAlign: 'center' },
  card: { backgroundColor: '#fff', borderRadius: 16, padding: 10 },
  weekRow: { flexDirection: 'row' },
  weekLabel: { width: `${100 / 7}%`, textAlign: 'center', fontSize: 11, fontWeight: '700', color: '#9ca3af', paddingVertical: 6 },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  dayCell: { width: `${100 / 7}%`, minHeight: 62, alignItems: 'center', paddingTop: 6, paddingHorizontal: 2, borderRadius: 8 },
  dayCellSelected: { backgroundColor: '#f0fdf4' },
  dayText: { fontSize: 12, fontWeight: '600', color: '#374151' },
  dayTextToday: { color: '#16a34a', fontWeight: '800' },
  eventPill: { alignSelf: 'stretch', borderRadius: 4, paddingHorizontal: 3, paddingVertical: 1.5, marginTop: 3 },
  eventPillText: { fontSize: 8.5, fontWeight: '700', color: '#fff' },
  moreText: { fontSize: 8, color: '#9ca3af', marginTop: 2 },
  detailBox: { backgroundColor: '#fff', borderRadius: 16, padding: 14, marginTop: 14 },
  detailDate: { fontSize: 14, fontWeight: '800', color: '#111827', marginBottom: 10 },
  muted: { fontSize: 13, color: '#9ca3af' },
  eventRow: { flexDirection: 'row', marginBottom: 12 },
  eventColorBar: { width: 4, borderRadius: 2, marginRight: 10 },
  eventTitle: { fontSize: 14, fontWeight: '700', color: '#111827' },
  eventTime: { fontSize: 12, color: '#16a34a', fontWeight: '600', marginTop: 2 },
  eventDesc: { fontSize: 13, color: '#6b7280', marginTop: 4 },
  eventSender: { fontSize: 11, color: '#9ca3af', marginTop: 4 },
})
