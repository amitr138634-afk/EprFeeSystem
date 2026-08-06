import React from 'react'
import { View, Text, TouchableOpacity, StyleSheet, ScrollView } from 'react-native'
import { useAuth } from '../store/auth'

export default function HomeScreen() {
  const { student, school, session, logout } = useAuth()

  return (
    <ScrollView style={{ flex: 1, backgroundColor: '#f3f4f6' }} contentContainerStyle={{ padding: 20 }}>
      <View style={styles.header}>
        <View>
          <Text style={styles.hi}>Welcome,</Text>
          <Text style={styles.name}>{student?.full_name || student?.username}</Text>
        </View>
        <TouchableOpacity style={styles.logoutBtn} onPress={logout}>
          <Text style={styles.logoutText}>Logout</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.card}>
        <Row label="School" value={school?.name || '—'} />
        <Row label="Admission No" value={student?.admission_no || '—'} />
        <Row label="Class" value={student ? `${student.class_name || '—'}${student.section_name ? ' - ' + student.section_name : ''}` : '—'} />
        <Row label="Roll No" value={student?.roll_no || '—'} />
        <Row label="Username" value={student?.username || '—'} />
        <View style={styles.sessionRow}>
          <Text style={styles.rowLabel}>Active Session</Text>
          <View style={styles.badge}><Text style={styles.badgeText}>{session?.session_year || 'N/A'}</Text></View>
        </View>
      </View>

      <View style={styles.note}>
        <Text style={styles.noteText}>
          You are signed in. Feature screens (homework, marks/report card, notices, timetable…)
          will appear here. All data is scoped to the active session above.
        </Text>
      </View>
    </ScrollView>
  )
}

function Row({ label, value }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 },
  hi: { fontSize: 13, color: '#6b7280' },
  name: { fontSize: 22, fontWeight: '800', color: '#111827' },
  logoutBtn: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10, backgroundColor: '#fee2e2' },
  logoutText: { color: '#dc2626', fontWeight: '700', fontSize: 13 },
  card: { backgroundColor: '#fff', borderRadius: 18, padding: 18, marginBottom: 16 },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#f3f4f6' },
  sessionRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 12 },
  rowLabel: { fontSize: 13, color: '#6b7280' },
  rowValue: { fontSize: 14, color: '#111827', fontWeight: '600' },
  badge: { backgroundColor: '#dcfce7', paddingHorizontal: 12, paddingVertical: 5, borderRadius: 999 },
  badgeText: { color: '#16a34a', fontWeight: '700', fontSize: 13 },
  note: { backgroundColor: '#eff6ff', borderRadius: 14, padding: 16 },
  noteText: { color: '#1d4ed8', fontSize: 13, lineHeight: 19 },
})
