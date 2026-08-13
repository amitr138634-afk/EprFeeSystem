import React, { useState, useEffect, useCallback } from 'react'
import { View, Text, StyleSheet, ScrollView, ActivityIndicator, TouchableOpacity, Platform } from 'react-native'
import { Picker } from '@react-native-picker/picker'
import { feeApi } from '../api'

function todayStr() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

// Native HTML5 date input on web — same technique used elsewhere in this
// app (StudentAttendanceScreen.js).
const webDateInputStyle = {
  width: '100%', boxSizing: 'border-box', border: '1px solid #e5e7eb', borderRadius: 12,
  padding: '11px 14px', fontSize: 15, color: '#111827', backgroundColor: '#fff',
  fontFamily: 'inherit', outline: 'none',
}

// Route-wise transport attendance, mirroring the Fee Panel's own Transport
// Attendance page — but the route picker only ever offers routes this
// teacher is the incharge of (Route Master's Incharge field), enforced
// server-side too (MyInchargeRoutesView / RouteAttendanceView), not just
// hidden here.
export default function TransportAttendanceScreen() {
  const [routes, setRoutes] = useState([])
  const [routesLoading, setRoutesLoading] = useState(true)
  const [routeId, setRouteId] = useState('')
  const [tripType, setTripType] = useState('morning')
  const [date, setDate] = useState(todayStr())

  const [statusOptions, setStatusOptions] = useState([])
  const [students, setStudents] = useState([])
  const [statusByStudent, setStatusByStudent] = useState({})
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  useEffect(() => {
    (async () => {
      setRoutesLoading(true)
      try {
        const [{ data: routeData }, { data: statusData }] = await Promise.all([
          feeApi.myInchargeRoutes(),
          feeApi.attendanceStatusOptions(),
        ])
        setRoutes(routeData || [])
        setStatusOptions((statusData?.results || statusData || []).filter(s => s.status))
      } catch (e) {
        setError(e?.response?.data?.detail || 'Could not load your routes.')
      } finally {
        setRoutesLoading(false)
      }
    })()
  }, [])

  const defaultStatusId = statusOptions.find(s => s.status_name?.toLowerCase() === 'present')?.id
    ?? statusOptions[0]?.id ?? ''

  const load = useCallback(async () => {
    if (!routeId) return
    setLoading(true)
    setError('')
    setSuccess('')
    try {
      const { data } = await feeApi.routeAttendance({ route_id: routeId, trip_type: tripType, date })
      const rows = data?.students || []
      setStudents(rows)
      const map = {}
      for (const s of rows) map[s.student_id] = s.status_id
      setStatusByStudent(map)
    } catch (e) {
      setError(e?.response?.data?.detail || 'Could not load students for this route.')
    } finally {
      setLoading(false)
    }
  }, [routeId, tripType, date])

  useEffect(() => { load() }, [load])

  const setStatusFor = (studentId, value) => setStatusByStudent(prev => ({ ...prev, [studentId]: value }))
  const markAll = (statusId) => setStatusByStudent(Object.fromEntries(students.map(s => [s.student_id, statusId])))

  const save = async () => {
    setSaving(true)
    setError('')
    setSuccess('')
    try {
      const { data } = await feeApi.saveRouteAttendance({
        route_id: routeId, trip_type: tripType, date,
        records: students.map(s => ({ student_id: s.student_id, status_id: statusByStudent[s.student_id] ?? defaultStatusId })),
      })
      setSuccess(data?.detail || 'Attendance saved!')
    } catch (e) {
      setError(e?.response?.data?.detail || 'Could not save attendance.')
    } finally {
      setSaving(false)
    }
  }

  const presentOption = statusOptions.find(s => s.status_name?.toLowerCase() === 'present')
  const absentOption = statusOptions.find(s => s.status_name?.toLowerCase() === 'absent')

  if (routesLoading) {
    return <View style={styles.center}><ActivityIndicator size="large" color="#16a34a" /></View>
  }

  if (routes.length === 0) {
    return (
      <View style={styles.center}>
        <Text style={styles.muted}>You aren't the incharge of any transport route, so there's nothing to mark here.</Text>
      </View>
    )
  }

  return (
    <ScrollView style={{ flex: 1, backgroundColor: '#f3f4f6' }} contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
      <Text style={styles.heading}>Transport Attendance</Text>
      <Text style={styles.sub}>Routes you're the incharge of</Text>

      <View style={styles.filterCard}>
        <Text style={styles.label}>Route</Text>
        <View style={styles.pickerBox}>
          <Picker selectedValue={routeId} onValueChange={setRouteId} style={styles.picker} dropdownIconColor="#6b7280">
            <Picker.Item label="Select a route" value="" color="#9ca3af" />
            {routes.map(r => <Picker.Item key={r.id} label={r.name} value={String(r.id)} />)}
          </Picker>
        </View>

        <Text style={[styles.label, { marginTop: 12 }]}>Trip</Text>
        <View style={styles.tripRow}>
          <TouchableOpacity
            style={[styles.tripBtn, tripType === 'morning' && styles.tripBtnActive]}
            onPress={() => setTripType('morning')}
            activeOpacity={0.8}
          >
            <Text style={[styles.tripBtnText, tripType === 'morning' && styles.tripBtnTextActive]}>☀️ Morning</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tripBtn, tripType === 'evening' && styles.tripBtnActive]}
            onPress={() => setTripType('evening')}
            activeOpacity={0.8}
          >
            <Text style={[styles.tripBtnText, tripType === 'evening' && styles.tripBtnTextActive]}>🌆 Evening</Text>
          </TouchableOpacity>
        </View>

        <Text style={[styles.label, { marginTop: 12 }]}>Date</Text>
        {Platform.OS === 'web' ? (
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} style={webDateInputStyle} />
        ) : (
          <Text style={styles.dateText}>{date}</Text>
        )}
      </View>

      {!!error && <Text style={styles.error}>{error}</Text>}
      {!!success && <Text style={styles.success}>{success}</Text>}

      {!routeId ? (
        <View style={styles.emptyCard}><Text style={styles.muted}>Select a route to load its students.</Text></View>
      ) : loading ? (
        <View style={styles.centerInline}><ActivityIndicator size="large" color="#16a34a" /></View>
      ) : students.length === 0 ? (
        <View style={styles.emptyCard}><Text style={styles.muted}>No students are assigned to this route.</Text></View>
      ) : (
        <>
          <View style={styles.markAllRow}>
            {presentOption && (
              <TouchableOpacity style={styles.markAllBtn} onPress={() => markAll(presentOption.id)}>
                <Text style={styles.markAllText}>✓ Mark All Present</Text>
              </TouchableOpacity>
            )}
            {absentOption && (
              <TouchableOpacity style={styles.markAllBtn} onPress={() => markAll(absentOption.id)}>
                <Text style={styles.markAllText}>✕ Mark All Absent</Text>
              </TouchableOpacity>
            )}
          </View>

          {students.map(s => (
            <View key={s.student_id} style={styles.studentCard}>
              <View style={{ flex: 1 }}>
                <Text style={styles.studentName}>{s.student_name}</Text>
                <Text style={styles.studentMeta}>{s.admission_no} · {s.stop_name}</Text>
              </View>
              <View style={styles.statusPickerBox}>
                <Picker
                  selectedValue={statusByStudent[s.student_id] ?? defaultStatusId}
                  onValueChange={(v) => setStatusFor(s.student_id, v)}
                  style={styles.statusPicker}
                  dropdownIconColor="#6b7280"
                >
                  {statusOptions.map(opt => <Picker.Item key={opt.id} label={opt.status_name} value={opt.id} />)}
                </Picker>
              </View>
            </View>
          ))}

          <TouchableOpacity style={[styles.saveBtn, saving && { opacity: 0.6 }]} onPress={save} disabled={saving} activeOpacity={0.8}>
            {saving ? <ActivityIndicator color="#fff" size="small" /> : <Text style={styles.saveBtnText}>Save Attendance</Text>}
          </TouchableOpacity>
        </>
      )}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#f3f4f6', padding: 24 },
  centerInline: { alignItems: 'center', justifyContent: 'center', paddingVertical: 30 },
  heading: { fontSize: 22, fontWeight: '800', color: '#111827' },
  sub: { fontSize: 13, color: '#6b7280', marginTop: 4, marginBottom: 16 },
  error: { color: '#dc2626', fontSize: 13, marginBottom: 10 },
  success: { color: '#16a34a', fontSize: 13, marginBottom: 10 },
  muted: { fontSize: 13, color: '#9ca3af', textAlign: 'center' },

  filterCard: { backgroundColor: '#fff', borderRadius: 14, padding: 14, marginBottom: 16 },
  label: { fontSize: 11, fontWeight: '700', color: '#374151', marginBottom: 6, textTransform: 'uppercase' },
  pickerBox: { borderWidth: 1, borderColor: '#e5e7eb', borderRadius: 10, backgroundColor: '#f9fafb', overflow: 'hidden' },
  picker: { height: 46, color: '#111827' },
  dateText: { fontSize: 14, fontWeight: '600', color: '#111827', paddingVertical: 10 },

  tripRow: { flexDirection: 'row', gap: 10 },
  tripBtn: { flex: 1, paddingVertical: 10, borderRadius: 10, borderWidth: 1, borderColor: '#e5e7eb', backgroundColor: '#f9fafb', alignItems: 'center' },
  tripBtnActive: { backgroundColor: '#16a34a', borderColor: '#16a34a' },
  tripBtnText: { fontSize: 13, fontWeight: '700', color: '#374151' },
  tripBtnTextActive: { color: '#fff' },

  emptyCard: { backgroundColor: '#fff', borderRadius: 14, padding: 22, alignItems: 'center' },
  markAllRow: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  markAllBtn: { flex: 1, paddingVertical: 9, borderRadius: 10, borderWidth: 1, borderColor: '#e5e7eb', backgroundColor: '#fff', alignItems: 'center' },
  markAllText: { fontSize: 12, fontWeight: '700', color: '#374151' },

  studentCard: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#fff', borderRadius: 12, padding: 12, marginBottom: 8 },
  studentName: { fontSize: 13, fontWeight: '700', color: '#111827' },
  studentMeta: { fontSize: 11, color: '#9ca3af', marginTop: 2 },
  statusPickerBox: { width: 130, borderWidth: 1, borderColor: '#e5e7eb', borderRadius: 8, backgroundColor: '#f9fafb', overflow: 'hidden' },
  statusPicker: { height: 40, color: '#111827', fontSize: 12 },

  saveBtn: { backgroundColor: '#16a34a', borderRadius: 12, paddingVertical: 14, alignItems: 'center', marginTop: 8 },
  saveBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
})
