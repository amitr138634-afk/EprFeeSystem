import React, { useState } from 'react'
import {
  View, Text, TouchableOpacity, StyleSheet,
  ScrollView, ActivityIndicator, Platform,
} from 'react-native'
import { Picker } from '@react-native-picker/picker'
import { teacherApi } from '../api'
import { useAuth } from '../store/auth'

const MONTHS = Array.from({ length: 12 }, (_, i) => ({
  value: String(i + 1).padStart(2, '0'),
  label: new Date(2024, i).toLocaleDateString('en-US', { month: 'long' }),
}))

const STATUS_COLOR = { P: '#16a34a', A: '#dc2626', L: '#d97706', HD: '#ea580c', LV: '#7c3aed' }
const DAY_COL_WIDTH = 30
const NAME_COL_WIDTH = 130
const STAT_COL_WIDTH = 42

function currentMonthStr() {
  return String(new Date().getMonth() + 1).padStart(2, '0')
}

// Same Monthly Attendance Register as the Admin Panel — dates across,
// students down, per-student P/A/L/HD/LV totals + attendance % — but with
// class/section fixed to this teacher's own Class Teacher assignment, and
// no Year picker (always the current year), matching the Admin Panel's
// current design.
export default function MonthlyAttendanceScreen() {
  const { teacher } = useAuth()
  const notClassTeacher = !teacher?.class_assigned_id || !teacher?.section_assigned_id
  const year = new Date().getFullYear()

  const [month, setMonth] = useState(currentMonthStr())
  const [loading, setLoading] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const [error, setError] = useState('')
  const [students, setStudents] = useState([])
  const [days, setDays] = useState([])
  const [grid, setGrid] = useState({})

  const getData = async () => {
    setLoading(true); setError('')
    try {
      const { data } = await teacherApi.attendanceRegister({ month, year })
      setStudents(data.students || [])
      setDays(data.days || [])
      setGrid(data.attendance || {})
      setLoaded(true)
      if ((data.students || []).length === 0) setError('No active students found for your class.')
    } catch (e) {
      setError(e?.response?.data?.detail || 'Could not load the attendance register.')
    } finally {
      setLoading(false)
    }
  }

  if (notClassTeacher) {
    return (
      <View style={styles.center}>
        <Text style={styles.emptyTitle}>Not a Class Teacher</Text>
        <Text style={styles.muted}>You aren't assigned as the Class Teacher of any class-section, so the Attendance Register isn't available.</Text>
      </View>
    )
  }

  return (
    <ScrollView style={{ flex: 1, backgroundColor: '#f3f4f6' }} contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
      <Text style={styles.heading}>Attendance Register</Text>
      <Text style={styles.sub}>Monthly register with daily status and attendance summary.</Text>

      <View style={styles.fixedRow}>
        <View style={styles.fixedField}>
          <Text style={styles.fixedLabel}>Class</Text>
          <Text style={styles.fixedValue}>{teacher.class_assigned_name}</Text>
        </View>
        <View style={styles.fixedField}>
          <Text style={styles.fixedLabel}>Section</Text>
          <Text style={styles.fixedValue}>{teacher.section_assigned_name}</Text>
        </View>
      </View>

      <Text style={styles.label}>Month ({year})</Text>
      <View style={styles.pickerWrap}>
        <Picker
          selectedValue={month}
          onValueChange={v => { setMonth(v); setLoaded(false) }}
          style={Platform.OS === 'web' ? { height: 44 } : undefined}
        >
          {MONTHS.map(m => <Picker.Item key={m.value} label={m.label} value={m.value} />)}
        </Picker>
      </View>

      <TouchableOpacity style={[styles.loadButton, loading && { opacity: 0.7 }]} onPress={getData} disabled={loading}>
        {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.loadButtonText}>Get Data</Text>}
      </TouchableOpacity>

      {!!error && <Text style={styles.error}>{error}</Text>}

      {loaded && students.length > 0 && (
        <>
          <View style={styles.legendRow}>
            {Object.entries({ P: 'Present', A: 'Absent', L: 'Late', HD: 'Half Day', LV: 'Leave' }).map(([code, label]) => (
              <View key={code} style={[styles.legendChip, { backgroundColor: STATUS_COLOR[code] + '22' }]}>
                <Text style={[styles.legendText, { color: STATUS_COLOR[code] }]}>{code} = {label}</Text>
              </View>
            ))}
          </View>

          <ScrollView horizontal style={{ marginTop: 14 }} contentContainerStyle={{ flexDirection: 'column' }}>
            <View>
              {/* Header row */}
              <View style={styles.gridRow}>
                <View style={[styles.cell, styles.nameCell, styles.headerCell]}>
                  <Text style={styles.headerText}>Student</Text>
                </View>
                {days.map(d => {
                  const weekend = d.weekday === 'Saturday' || d.weekday === 'Sunday'
                  return (
                    <View key={d.day} style={[styles.cell, styles.dayCell, styles.headerCell, weekend && styles.weekendCell]}>
                      <Text style={styles.headerDayText}>{String(d.day).padStart(2, '0')}</Text>
                      <Text style={styles.headerDaySub}>{d.weekday.slice(0, 1)}</Text>
                    </View>
                  )
                })}
                {['P', 'A', 'L', 'HD', 'LV', '%'].map(code => (
                  <View key={code} style={[styles.cell, styles.statCell, styles.headerCell]}>
                    <Text style={styles.headerText}>{code}</Text>
                  </View>
                ))}
              </View>

              {/* Student rows */}
              {students.map(s => (
                <View key={s.id} style={styles.gridRow}>
                  <View style={[styles.cell, styles.nameCell]}>
                    <Text style={styles.nameText} numberOfLines={1}>{s.student_name}</Text>
                    <Text style={styles.admissionText}>{s.admission_no}</Text>
                  </View>
                  {days.map(d => {
                    const weekend = d.weekday === 'Saturday' || d.weekday === 'Sunday'
                    const status = grid[s.id]?.[d.day]
                    return (
                      <View key={d.day} style={[styles.cell, styles.dayCell, weekend && styles.weekendCell]}>
                        {status ? (
                          <View style={[styles.statusBadge, { backgroundColor: STATUS_COLOR[status] }]}>
                            <Text style={styles.statusBadgeText}>{status}</Text>
                          </View>
                        ) : (
                          <Text style={styles.dashText}>-</Text>
                        )}
                      </View>
                    )
                  })}
                  <View style={[styles.cell, styles.statCell]}><Text style={[styles.statText, { color: STATUS_COLOR.P }]}>{s.present}</Text></View>
                  <View style={[styles.cell, styles.statCell]}><Text style={[styles.statText, { color: STATUS_COLOR.A }]}>{s.absent}</Text></View>
                  <View style={[styles.cell, styles.statCell]}><Text style={[styles.statText, { color: STATUS_COLOR.L }]}>{s.late}</Text></View>
                  <View style={[styles.cell, styles.statCell]}><Text style={[styles.statText, { color: STATUS_COLOR.HD }]}>{s.half_day}</Text></View>
                  <View style={[styles.cell, styles.statCell]}><Text style={[styles.statText, { color: STATUS_COLOR.LV }]}>{s.leave}</Text></View>
                  <View style={[styles.cell, styles.statCell]}>
                    <Text style={styles.pctText}>{s.percentage != null ? `${s.percentage}%` : '—'}</Text>
                  </View>
                </View>
              ))}
            </View>
          </ScrollView>
        </>
      )}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#f3f4f6', padding: 24 },
  heading: { fontSize: 22, fontWeight: '800', color: '#111827' },
  sub: { fontSize: 13, color: '#6b7280', marginTop: 4, marginBottom: 14 },
  fixedRow: { flexDirection: 'row', gap: 10, marginBottom: 14 },
  fixedField: { flex: 1, backgroundColor: '#fff', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10, borderWidth: 1, borderColor: '#e5e7eb' },
  fixedLabel: { fontSize: 10, color: '#9ca3af', fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.3 },
  fixedValue: { fontSize: 15, color: '#111827', fontWeight: '700', marginTop: 2 },
  label: { fontSize: 12, fontWeight: '600', color: '#374151', marginBottom: 6 },
  muted: { fontSize: 13, color: '#9ca3af' },
  emptyTitle: { fontSize: 17, fontWeight: '800', color: '#111827', marginBottom: 6 },
  error: { color: '#dc2626', fontSize: 13, marginTop: 10 },
  pickerWrap: { borderWidth: 1, borderColor: '#e5e7eb', borderRadius: 12, backgroundColor: '#fff', marginBottom: 10, overflow: 'hidden' },
  loadButton: { backgroundColor: '#2563eb', borderRadius: 12, paddingVertical: 14, alignItems: 'center', marginTop: 4 },
  loadButtonText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  legendRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 20 },
  legendChip: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  legendText: { fontSize: 11, fontWeight: '700' },
  gridRow: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: '#f3f4f6' },
  cell: { alignItems: 'center', justifyContent: 'center', paddingVertical: 8 },
  headerCell: { backgroundColor: '#f9fafb' },
  nameCell: { width: NAME_COL_WIDTH, alignItems: 'flex-start', paddingLeft: 10, backgroundColor: '#fff' },
  dayCell: { width: DAY_COL_WIDTH },
  weekendCell: { backgroundColor: '#f9fafb' },
  statCell: { width: STAT_COL_WIDTH },
  headerText: { fontSize: 11, fontWeight: '700', color: '#374151' },
  headerDayText: { fontSize: 10, fontWeight: '700', color: '#374151' },
  headerDaySub: { fontSize: 8, color: '#9ca3af' },
  nameText: { fontSize: 12, fontWeight: '700', color: '#111827', maxWidth: NAME_COL_WIDTH - 12 },
  admissionText: { fontSize: 9, color: '#9ca3af' },
  statusBadge: { width: 22, height: 18, borderRadius: 4, alignItems: 'center', justifyContent: 'center' },
  statusBadgeText: { fontSize: 9, fontWeight: '800', color: '#fff' },
  dashText: { fontSize: 12, color: '#d1d5db' },
  statText: { fontSize: 12, fontWeight: '700' },
  pctText: { fontSize: 11, fontWeight: '800', color: '#111827' },
})
