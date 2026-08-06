import React, { useState } from 'react'
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  ScrollView, ActivityIndicator, Platform,
} from 'react-native'
import { Picker } from '@react-native-picker/picker'
import { teacherApi } from '../api'
import { useAuth } from '../store/auth'

function todayStr() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const STATUS_LABEL = { P: 'Present', A: 'Absent', L: 'Late', HD: 'Half Day', LV: 'Leave' }
const STATUS_COLOR = { P: '#16a34a', A: '#dc2626', L: '#d97706', HD: '#ea580c', LV: '#7c3aed' }

// Native HTML5 date input on web — real calendar picker, no manual typing.
// Same technique already used in student-app's ApplyHalfDayScreen.js.
const webDateInputStyle = {
  width: '100%', boxSizing: 'border-box', border: '1px solid #e5e7eb', borderRadius: 12,
  padding: '11px 14px', fontSize: 15, color: '#111827', backgroundColor: '#fff',
  fontFamily: 'inherit', outline: 'none', marginBottom: 10,
}

// Same module as Admin Panel's Mark Attendance (StudentAttendance.jsx) —
// class/section are fixed to this teacher's own Class Teacher assignment
// (same pattern as Homework/Marks Feeding/Student Notice), never a picker.
export default function StudentAttendanceScreen() {
  const { teacher } = useAuth()
  const notClassTeacher = !teacher?.class_assigned_id || !teacher?.section_assigned_id

  const [date, setDate] = useState(todayStr())
  const [loaded, setLoaded] = useState(false)
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const [students, setStudents] = useState([])
  // { [stu_id]: { status, remarks } } — populated once per "Get Data" click,
  // not reactively from a query — avoids the stale-effect re-render bug the
  // Admin Panel version of this screen had (see attendance-module-known-bugs).
  const [attendance, setAttendance] = useState({})

  const getData = async () => {
    if (!date) { setError('Pick a date.'); return }
    setLoading(true); setError(''); setSuccess('')
    try {
      const [stuRes, attRes] = await Promise.all([
        teacherApi.homeworkStudents(),
        teacherApi.attendanceList({ date }),
      ])
      const stus = stuRes.data || []
      const existing = attRes.data?.results || attRes.data || []
      const byId = {}
      existing.forEach(a => { byId[a.stu] = { status: a.status, remarks: a.remarks || '' } })
      const initial = {}
      stus.forEach(s => { initial[s.id] = byId[s.id] || { status: 'P', remarks: '' } })
      setStudents(stus)
      setAttendance(initial)
      setLoaded(true)
      if (stus.length === 0) setError('No active students found for your class.')
    } catch (e) {
      setError(e?.response?.data?.detail || 'Could not load attendance data.')
    } finally {
      setLoading(false)
    }
  }

  const setStatus = (id, status) => setAttendance(prev => ({ ...prev, [id]: { ...prev[id], status } }))
  const setRemarks = (id, remarks) => setAttendance(prev => ({ ...prev, [id]: { ...prev[id], remarks } }))
  const markAll = (status) => setAttendance(prev => {
    const next = {}
    students.forEach(s => { next[s.id] = { ...prev[s.id], status } })
    return next
  })

  const stats = { total: students.length }
  Object.keys(STATUS_LABEL).forEach(code => {
    stats[code] = Object.values(attendance).filter(a => a.status === code).length
  })

  const onSave = async () => {
    setSaving(true); setError(''); setSuccess('')
    try {
      const payload = {
        date,
        attendance: students.map(s => ({
          stu: s.id,
          status: attendance[s.id]?.status || 'P',
          remarks: attendance[s.id]?.remarks || '',
        })),
      }
      const { data } = await teacherApi.bulkMarkAttendance(payload)
      setSuccess(data.detail || 'Attendance saved.')
    } catch (e) {
      setError(e?.response?.data?.detail || 'Could not save attendance.')
    } finally {
      setSaving(false)
    }
  }

  if (notClassTeacher) {
    return (
      <View style={styles.center}>
        <Text style={styles.emptyTitle}>Not a Class Teacher</Text>
        <Text style={styles.muted}>You aren't assigned as the Class Teacher of any class-section, so Student Attendance isn't available.</Text>
      </View>
    )
  }

  return (
    <ScrollView style={{ flex: 1, backgroundColor: '#f3f4f6' }} contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
      <Text style={styles.heading}>Student Attendance</Text>
      <Text style={styles.sub}>Mark daily attendance for your class.</Text>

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

      <Text style={styles.label}>Date</Text>
      {Platform.OS === 'web' ? (
        <input
          type="date"
          value={date}
          onChange={(e) => { setDate(e.target.value); setLoaded(false) }}
          style={webDateInputStyle}
        />
      ) : (
        <TextInput
          style={styles.input}
          value={date}
          onChangeText={v => { setDate(v); setLoaded(false) }}
          placeholder="YYYY-MM-DD"
          placeholderTextColor="#9ca3af"
          autoCapitalize="none"
        />
      )}

      <TouchableOpacity style={[styles.loadButton, loading && { opacity: 0.7 }]} onPress={getData} disabled={loading}>
        {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.loadButtonText}>Get Data</Text>}
      </TouchableOpacity>

      {!!error && <Text style={styles.error}>{error}</Text>}
      {!!success && <Text style={styles.success}>{success}</Text>}

      {loaded && (
        <>
          <View style={styles.statsRow}>
            {Object.keys(STATUS_LABEL).map(code => (
              <View key={code} style={styles.statCard}>
                <Text style={[styles.statValue, { color: STATUS_COLOR[code] }]}>{stats[code] || 0}</Text>
                <Text style={styles.statLabel}>{STATUS_LABEL[code]}</Text>
              </View>
            ))}
          </View>

          <Text style={styles.sectionTitle}>Quick Mark All As</Text>
          <View style={styles.quickRow}>
            {Object.keys(STATUS_LABEL).map(code => (
              <TouchableOpacity key={code} style={[styles.quickBtn, { backgroundColor: STATUS_COLOR[code] }]} onPress={() => markAll(code)}>
                <Text style={styles.quickBtnText}>{STATUS_LABEL[code]}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={styles.sectionTitle}>Students ({students.length})</Text>
          {students.length === 0 ? (
            <View style={styles.emptyCard}><Text style={styles.muted}>No active students found for your class.</Text></View>
          ) : (
            students.map(s => {
              const a = attendance[s.id] || { status: 'P', remarks: '' }
              return (
                <View key={s.id} style={styles.card}>
                  <View style={styles.cardTop}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.cardTitle}>{s.student_name}</Text>
                      <Text style={styles.cardSub}>{s.admission_no}</Text>
                    </View>
                    <View style={[styles.pickerWrap, { borderColor: STATUS_COLOR[a.status] }]}>
                      <Picker
                        selectedValue={a.status}
                        onValueChange={v => setStatus(s.id, v)}
                        style={Platform.OS === 'web' ? { height: 40, width: 130, fontSize: 13 } : { width: 150 }}
                      >
                        {Object.entries(STATUS_LABEL).map(([code, label]) => (
                          <Picker.Item key={code} label={label} value={code} />
                        ))}
                      </Picker>
                    </View>
                  </View>
                  <TextInput
                    style={styles.remarksInput}
                    value={a.remarks}
                    onChangeText={v => setRemarks(s.id, v)}
                    placeholder="Remarks (optional)"
                    placeholderTextColor="#9ca3af"
                  />
                </View>
              )
            })
          )}

          <TouchableOpacity style={[styles.saveButton, saving && { opacity: 0.7 }]} onPress={onSave} disabled={saving}>
            {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveButtonText}>Save Attendance</Text>}
          </TouchableOpacity>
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
  success: { color: '#16a34a', fontSize: 13, marginTop: 10, fontWeight: '600' },
  input: { borderWidth: 1, borderColor: '#e5e7eb', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 11, fontSize: 15, color: '#111827', backgroundColor: '#fff', marginBottom: 10 },
  loadButton: { backgroundColor: '#2563eb', borderRadius: 12, paddingVertical: 14, alignItems: 'center', marginTop: 4 },
  loadButtonText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: '#111827', marginTop: 22, marginBottom: 10 },
  emptyCard: { backgroundColor: '#fff', borderRadius: 14, padding: 18, alignItems: 'center' },
  statsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 20 },
  statCard: { flexBasis: '18%', flexGrow: 1, backgroundColor: '#fff', borderRadius: 12, paddingVertical: 10, alignItems: 'center' },
  statValue: { fontSize: 18, fontWeight: '800' },
  statLabel: { fontSize: 10, color: '#6b7280', fontWeight: '600', marginTop: 2 },
  quickRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  quickBtn: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10 },
  quickBtnText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  card: { backgroundColor: '#fff', borderRadius: 14, padding: 12, marginBottom: 10 },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  cardTitle: { fontSize: 14, fontWeight: '700', color: '#111827' },
  cardSub: { fontSize: 11, color: '#9ca3af', marginTop: 2 },
  pickerWrap: { borderWidth: 1.5, borderRadius: 10, overflow: 'hidden', backgroundColor: '#fff' },
  remarksInput: { borderWidth: 1, borderColor: '#f3f4f6', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8, fontSize: 13, color: '#111827', backgroundColor: '#f9fafb', marginTop: 10 },
  saveButton: { backgroundColor: '#16a34a', borderRadius: 12, paddingVertical: 14, alignItems: 'center', marginTop: 18 },
  saveButtonText: { color: '#fff', fontSize: 15, fontWeight: '700' },
})
