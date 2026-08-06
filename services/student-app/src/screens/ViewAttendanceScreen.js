import React, { useState } from 'react'
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, ActivityIndicator, Platform } from 'react-native'
import { Picker } from '@react-native-picker/picker'
import { studentAcademicsApi } from '../adminApi'
import { useAuth } from '../store/auth'

const MONTHS = Array.from({ length: 12 }, (_, i) => ({
  value: String(i + 1).padStart(2, '0'),
  label: new Date(2024, i).toLocaleDateString('en-US', { month: 'long' }),
}))

const STATUS_LABEL = { P: 'Present', A: 'Absent', L: 'Late', HD: 'Half Day', LV: 'Leave' }
const STATUS_COLOR = { P: '#16a34a', A: '#dc2626', L: '#d97706', HD: '#ea580c', LV: '#7c3aed' }

function currentMonthStr() {
  return String(new Date().getMonth() + 1).padStart(2, '0')
}

// Same Attendance Register the Admin Panel / Teacher App use — but for just
// this one student, filtered server-side by stu_id, no class/section
// matching at all. No Year picker either, matching the same recent
// simplification on the other two apps — always the current year.
export default function ViewAttendanceScreen() {
  const { student } = useAuth()
  const year = new Date().getFullYear()

  const [month, setMonth] = useState(currentMonthStr())
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [days, setDays] = useState([])
  const [summary, setSummary] = useState(null)

  const load = async (m) => {
    setLoading(true); setError('')
    try {
      const { data } = await studentAcademicsApi.myAttendance({ month: m, year })
      setDays(data.days || [])
      setSummary({
        present: data.present, absent: data.absent, late: data.late,
        half_day: data.half_day, leave: data.leave, percentage: data.percentage,
      })
    } catch (e) {
      setError(e?.response?.data?.detail || 'Could not load attendance.')
    } finally {
      setLoading(false)
    }
  }

  React.useEffect(() => { load(month) }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const onMonthChange = (v) => { setMonth(v); load(v) }

  return (
    <ScrollView style={{ flex: 1, backgroundColor: '#f3f4f6' }} contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
      <Text style={styles.heading}>My Attendance</Text>
      <Text style={styles.sub}>
        {student?.class_name ? `Class ${student.class_name}${student.section_name ? ' - ' + student.section_name : ''}` : 'Your monthly attendance'}
      </Text>

      <Text style={styles.label}>Month ({year})</Text>
      <View style={styles.pickerWrap}>
        <Picker selectedValue={month} onValueChange={onMonthChange} style={Platform.OS === 'web' ? { height: 44 } : undefined}>
          {MONTHS.map(m => <Picker.Item key={m.value} label={m.label} value={m.value} />)}
        </Picker>
      </View>

      {!!error && <Text style={styles.error}>{error}</Text>}

      {loading ? (
        <View style={styles.center}><ActivityIndicator size="large" color="#16a34a" /></View>
      ) : (
        <>
          {!!summary && (
            <>
              <View style={styles.pctCard}>
                <Text style={styles.pctValue}>{summary.percentage != null ? `${summary.percentage}%` : '—'}</Text>
                <Text style={styles.pctLabel}>Attendance this month</Text>
              </View>
              <View style={styles.statsRow}>
                {Object.keys(STATUS_LABEL).map(code => (
                  <View key={code} style={styles.statCard}>
                    <Text style={[styles.statValue, { color: STATUS_COLOR[code] }]}>{summary[{P:'present',A:'absent',L:'late',HD:'half_day',LV:'leave'}[code]]}</Text>
                    <Text style={styles.statLabel}>{STATUS_LABEL[code]}</Text>
                  </View>
                ))}
              </View>
            </>
          )}

          <Text style={styles.sectionTitle}>Daily Record</Text>
          {days.filter(d => d.status).length === 0 ? (
            <View style={styles.emptyCard}><Text style={styles.muted}>No attendance marked for this month yet.</Text></View>
          ) : (
            days.map(d => {
              if (!d.status) return null
              return (
                <View key={d.day} style={styles.dayCard}>
                  <View>
                    <Text style={styles.dayDate}>{String(d.day).padStart(2, '0')} {d.weekday}</Text>
                  </View>
                  <View style={[styles.statusBadge, { backgroundColor: STATUS_COLOR[d.status] + '22' }]}>
                    <Text style={[styles.statusBadgeText, { color: STATUS_COLOR[d.status] }]}>{STATUS_LABEL[d.status] || d.status}</Text>
                  </View>
                </View>
              )
            })
          )}
        </>
      )}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center', paddingVertical: 40 },
  heading: { fontSize: 22, fontWeight: '800', color: '#111827' },
  sub: { fontSize: 13, color: '#6b7280', marginTop: 4, marginBottom: 16 },
  label: { fontSize: 12, fontWeight: '600', color: '#374151', marginBottom: 6 },
  pickerWrap: { borderWidth: 1, borderColor: '#e5e7eb', borderRadius: 12, backgroundColor: '#fff', marginBottom: 16, overflow: 'hidden' },
  error: { color: '#dc2626', fontSize: 13, marginBottom: 10 },
  muted: { fontSize: 13, color: '#9ca3af' },
  emptyCard: { backgroundColor: '#fff', borderRadius: 14, padding: 18, alignItems: 'center' },
  pctCard: { backgroundColor: '#fff', borderRadius: 16, padding: 20, alignItems: 'center', marginBottom: 12 },
  pctValue: { fontSize: 32, fontWeight: '900', color: '#16a34a' },
  pctLabel: { fontSize: 12, color: '#6b7280', marginTop: 4, fontWeight: '600' },
  statsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 10 },
  statCard: { flexBasis: '18%', flexGrow: 1, backgroundColor: '#fff', borderRadius: 12, paddingVertical: 12, alignItems: 'center' },
  statValue: { fontSize: 18, fontWeight: '800' },
  statLabel: { fontSize: 10, color: '#6b7280', fontWeight: '600', marginTop: 2, textAlign: 'center' },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: '#111827', marginTop: 16, marginBottom: 10 },
  dayCard: { backgroundColor: '#fff', borderRadius: 12, padding: 12, marginBottom: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  dayDate: { fontSize: 13, fontWeight: '700', color: '#111827' },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  statusBadgeText: { fontSize: 11, fontWeight: '700' },
})
