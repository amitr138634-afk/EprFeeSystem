import React, { useEffect, useState, useCallback } from 'react'
import { View, Text, StyleSheet, ScrollView, ActivityIndicator } from 'react-native'
import { studentAcademicsApi } from '../adminApi'
import { useAuth } from '../store/auth'

const fmtDate = (d) => {
  if (!d) return '—'
  const p = String(d).split('-')
  return p.length === 3 ? `${p[2]}-${p[1]}-${p[0]}` : d
}

// View-only — the date sheet is managed from the Admin Panel's Date Sheet
// page. The backend already narrows this to the student's own class +
// section (+ any whole-class row), read live off the same table.
export default function ViewDateSheetScreen() {
  const { student } = useAuth()
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const { data } = await studentAcademicsApi.myDateSheet()
      setRows(data.results || data || [])
    } catch (e) {
      setError(e?.response?.data?.detail || 'Could not load the date sheet.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  if (loading) {
    return <View style={styles.center}><ActivityIndicator size="large" color="#16a34a" /></View>
  }

  return (
    <ScrollView style={{ flex: 1, backgroundColor: '#f3f4f6' }} contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
      <Text style={styles.heading}>Date Sheet</Text>
      <Text style={styles.sub}>
        {student?.class_name ? `For Class ${student.class_name}${student.section_name ? ' - ' + student.section_name : ''}` : 'Your exam schedule'}
      </Text>

      {!!error && <Text style={styles.error}>{error}</Text>}

      {rows.length === 0 ? (
        <View style={styles.emptyCard}><Text style={styles.muted}>No date sheet published yet.</Text></View>
      ) : (
        rows.map(r => (
          <View key={r.id} style={styles.card}>
            <View style={styles.dateCol}>
              <Text style={styles.dateText}>{fmtDate(r.exam_date)}</Text>
            </View>
            <View style={styles.info}>
              <View style={styles.rowTop}>
                <Text style={styles.subject}>{r.subject}</Text>
                <Text style={styles.testBadge}>{r.test}</Text>
              </View>
              {!!r.syllabus && <Text style={styles.syllabus}>{r.syllabus}</Text>}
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
  sub: { fontSize: 13, color: '#6b7280', marginTop: 4, marginBottom: 16 },
  error: { color: '#dc2626', fontSize: 13, marginBottom: 10 },
  muted: { fontSize: 13, color: '#9ca3af' },
  emptyCard: { backgroundColor: '#fff', borderRadius: 14, padding: 22, alignItems: 'center' },
  card: { flexDirection: 'row', backgroundColor: '#fff', borderRadius: 14, padding: 14, marginBottom: 10 },
  dateCol: { marginRight: 14, minWidth: 74, justifyContent: 'center' },
  dateText: { fontSize: 12, fontWeight: '700', color: '#16a34a' },
  info: { flex: 1, justifyContent: 'center' },
  rowTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  subject: { fontSize: 15, fontWeight: '700', color: '#111827', flex: 1 },
  testBadge: { fontSize: 11, fontWeight: '700', color: '#6b7280', backgroundColor: '#f3f4f6', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, overflow: 'hidden' },
  syllabus: { fontSize: 12, color: '#6b7280', marginTop: 6 },
})
