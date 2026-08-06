import React, { useEffect, useState, useCallback } from 'react'
import {
  View, Text, StyleSheet, ScrollView, ActivityIndicator, TouchableOpacity,
} from 'react-native'
import { studentAccountApi } from '../adminApi'

// Reads the same Timetable rows the Admin Panel's Add/Update Timetable
// manages (via /auth/student/timetable/, backend-scoped to this student's
// own class-section) — any admin edit shows up here on next load, no
// separate copy kept anywhere.
export default function ViewTimetableScreen() {
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [days, setDays] = useState([])
  const [classSection, setClassSection] = useState({ class_name: '', section_name: '' })
  const [session, setSession] = useState('')
  const [activeDay, setActiveDay] = useState(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const { data } = await studentAccountApi.timetable()
      const d = data.days || []
      setDays(d)
      setClassSection({ class_name: data.class_name, section_name: data.section_name })
      setSession(data.session_year || '')
      const todayCode = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'][new Date().getDay()]
      const withPeriods = d.filter(x => (x.periods || []).length > 0)
      const today = d.find(x => x.code === todayCode && (x.periods || []).length > 0)
      setActiveDay((today || withPeriods[0] || d[0])?.code || null)
    } catch (e) {
      setError(e?.response?.data?.detail || 'Could not load your timetable.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  if (loading) {
    return <View style={styles.center}><ActivityIndicator size="large" color="#16a34a" /></View>
  }

  const current = days.find(d => d.code === activeDay) || days[0]
  const periods = current?.periods || []
  const totalClasses = days.reduce((n, d) => n + (d.periods?.filter(p => !p.is_break).length || 0), 0)

  return (
    <ScrollView style={{ flex: 1, backgroundColor: '#f3f4f6' }} contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
      <Text style={styles.heading}>My Timetable</Text>
      <Text style={styles.sub}>
        {classSection.class_name ? `Class ${classSection.class_name}${classSection.section_name ? ' - ' + classSection.section_name : ''}` : 'Your class'}
        {session ? ` · Session ${session}` : ''} · {totalClasses} class(es) / week
      </Text>

      {/* Day selector */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.dayRow} contentContainerStyle={{ gap: 8 }}>
        {days.map(d => {
          const on = d.code === activeDay
          const count = d.periods?.length || 0
          return (
            <TouchableOpacity
              key={d.code}
              onPress={() => setActiveDay(d.code)}
              activeOpacity={0.7}
              style={[styles.dayChip, on && styles.dayChipOn]}
            >
              <Text style={[styles.dayChipText, on && styles.dayChipTextOn]}>{d.label.slice(0, 3)}</Text>
              {count > 0 && <View style={[styles.dayDot, on && styles.dayDotOn]} />}
            </TouchableOpacity>
          )
        })}
      </ScrollView>

      {!!error && <Text style={styles.error}>{error}</Text>}

      {periods.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.muted}>No classes scheduled for {current?.label || 'this day'}.</Text>
        </View>
      ) : (
        periods.map(p => (
          <View key={p.id} style={[styles.card, p.is_break && styles.breakCard]}>
            <View style={styles.timeCol}>
              <Text style={styles.time}>{p.start_time}</Text>
              <View style={styles.timeLine} />
              <Text style={styles.time}>{p.end_time}</Text>
            </View>
            <View style={styles.info}>
              {p.is_break ? (
                <Text style={styles.breakText}>{p.period || 'Break'}</Text>
              ) : (
                <>
                  <View style={styles.rowTop}>
                    <Text style={styles.subject}>{p.subject || 'Class'}</Text>
                    <Text style={styles.periodBadge}>{p.period}</Text>
                  </View>
                  <Text style={styles.meta}>
                    {p.teacher_name || 'No teacher assigned'}{p.room ? ` · Room ${p.room}` : ''}
                  </Text>
                </>
              )}
            </View>
          </View>
        ))
      )}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#f3f4f6' },
  heading: { fontSize: 22, fontWeight: '800', color: '#111827' },
  sub: { fontSize: 13, color: '#6b7280', marginTop: 4, marginBottom: 14 },
  dayRow: { marginBottom: 16, flexGrow: 0 },
  dayChip: { paddingHorizontal: 16, paddingVertical: 9, borderRadius: 999, backgroundColor: '#fff', borderWidth: 1, borderColor: '#e5e7eb', flexDirection: 'row', alignItems: 'center', gap: 6 },
  dayChipOn: { backgroundColor: '#16a34a', borderColor: '#16a34a' },
  dayChipText: { fontSize: 13, fontWeight: '700', color: '#374151' },
  dayChipTextOn: { color: '#fff' },
  dayDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#16a34a' },
  dayDotOn: { backgroundColor: '#fff' },
  error: { color: '#dc2626', fontSize: 13, marginBottom: 10 },
  emptyCard: { backgroundColor: '#fff', borderRadius: 14, padding: 22, alignItems: 'center' },
  muted: { fontSize: 13, color: '#9ca3af' },
  card: { flexDirection: 'row', backgroundColor: '#fff', borderRadius: 14, padding: 14, marginBottom: 10, alignItems: 'stretch' },
  breakCard: { backgroundColor: '#fffbeb' },
  timeCol: { alignItems: 'center', marginRight: 14, minWidth: 46 },
  time: { fontSize: 11, fontWeight: '700', color: '#16a34a' },
  timeLine: { flex: 1, width: 2, backgroundColor: '#e5e7eb', marginVertical: 4, borderRadius: 1 },
  info: { flex: 1, justifyContent: 'center' },
  rowTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  subject: { fontSize: 15, fontWeight: '700', color: '#111827', flex: 1 },
  periodBadge: { fontSize: 11, fontWeight: '700', color: '#6b7280', backgroundColor: '#f3f4f6', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, overflow: 'hidden' },
  meta: { fontSize: 12, color: '#6b7280', marginTop: 4 },
  breakText: { fontSize: 14, fontWeight: '700', color: '#b45309' },
})
