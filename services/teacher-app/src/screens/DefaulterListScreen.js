import React, { useState, useCallback, useEffect } from 'react'
import { View, Text, StyleSheet, ScrollView, ActivityIndicator, TouchableOpacity } from 'react-native'
import { Picker } from '@react-native-picker/picker'
import { feeApi } from '../api'
import { useAuth } from '../store/auth'

const MONTHS = [
  { v: 'apr', l: 'April' }, { v: 'may', l: 'May' }, { v: 'jun', l: 'June' }, { v: 'jul', l: 'July' },
  { v: 'aug', l: 'August' }, { v: 'sep', l: 'September' }, { v: 'oct', l: 'October' }, { v: 'nov', l: 'November' },
  { v: 'dec', l: 'December' }, { v: 'jan', l: 'January' }, { v: 'feb', l: 'February' }, { v: 'mar', l: 'March' },
]

const inr = (v) => `₹${Number(v || 0).toLocaleString('en-IN')}`

// Fee Panel's own Defaulter Report (DefaulterReport.jsx), scoped to this
// teacher's own Class Teacher assignment — class/section are never picked
// here, the backend (TeacherDefaulterListView) derives and enforces them
// from the teacher's own assignment, same pattern as every other screen in
// this app (Attendance/Marks/Homework/Notice).
export default function DefaulterListScreen() {
  const { teacher } = useAuth()
  const notClassTeacher = !teacher?.class_assigned_id

  const [fromMonth, setFromMonth] = useState('')
  const [toMonth, setToMonth] = useState('')
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    if (notClassTeacher) { setLoading(false); return }
    setLoading(true)
    setError('')
    try {
      const params = {}
      if (fromMonth) params.from_month = fromMonth
      if (toMonth) params.to_month = toMonth
      const { data } = await feeApi.myClassDefaulters(params)
      setRows(data.defaulters || [])
    } catch (e) {
      setError(e?.response?.data?.detail || 'Could not load defaulter list.')
    } finally {
      setLoading(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fromMonth, toMonth, notClassTeacher])

  useEffect(() => { load() }, [load])

  const totals = rows.reduce((acc, r) => ({
    due: acc.due + r.total_due, paid: acc.paid + r.total_paid, balance: acc.balance + r.total_balance,
  }), { due: 0, paid: 0, balance: 0 })

  if (notClassTeacher) {
    return (
      <View style={styles.center}>
        <Text style={styles.muted}>You aren't assigned as a Class Teacher for any class, so there's no defaulter list to show here.</Text>
      </View>
    )
  }

  return (
    <ScrollView style={{ flex: 1, backgroundColor: '#f3f4f6' }} contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
      <Text style={styles.heading}>Fee Defaulters</Text>
      <Text style={styles.sub}>
        {rows[0] ? `Class ${rows[0].class_name}-${rows[0].section}` : 'Students who haven’t fully paid'}
      </Text>

      <View style={styles.filterCard}>
        <View style={styles.filterRow}>
          <View style={styles.filterCol}>
            <Text style={styles.label}>From Month</Text>
            <View style={styles.pickerBox}>
              <Picker selectedValue={fromMonth} onValueChange={setFromMonth} style={styles.picker} dropdownIconColor="#6b7280">
                <Picker.Item label="Full Year" value="" />
                {MONTHS.map(m => <Picker.Item key={m.v} label={m.l} value={m.v} />)}
              </Picker>
            </View>
          </View>
          <View style={styles.filterCol}>
            <Text style={styles.label}>To Month</Text>
            <View style={styles.pickerBox}>
              <Picker selectedValue={toMonth} onValueChange={setToMonth} style={styles.picker} dropdownIconColor="#6b7280">
                <Picker.Item label="Full Year" value="" />
                {MONTHS.map(m => <Picker.Item key={m.v} label={m.l} value={m.v} />)}
              </Picker>
            </View>
          </View>
        </View>
      </View>

      {!!error && <Text style={styles.error}>{error}</Text>}

      {loading ? (
        <View style={styles.centerInline}><ActivityIndicator size="large" color="#dc2626" /></View>
      ) : (
        <>
          <View style={styles.statsRow}>
            <View style={styles.statCard}>
              <Text style={styles.statLabel}>Due</Text>
              <Text style={styles.statValue}>{inr(totals.due)}</Text>
            </View>
            <View style={styles.statCard}>
              <Text style={styles.statLabel}>Paid</Text>
              <Text style={[styles.statValue, { color: '#16a34a' }]}>{inr(totals.paid)}</Text>
            </View>
            <View style={styles.statCard}>
              <Text style={styles.statLabel}>Balance</Text>
              <Text style={[styles.statValue, { color: '#dc2626' }]}>{inr(totals.balance)}</Text>
            </View>
          </View>

          {rows.length === 0 ? (
            <View style={styles.emptyCard}><Text style={styles.muted}>No defaulters for this period — everyone's paid up!</Text></View>
          ) : (
            rows.map(r => (
              <View key={r.student_id} style={styles.card}>
                <View style={styles.cardTop}>
                  <Text style={styles.studentName}>{r.student_name}</Text>
                  <Text style={styles.balance}>{inr(r.total_balance)}</Text>
                </View>
                <Text style={styles.meta}>{r.admission_no} · Class {r.class_name}-{r.section}</Text>
                {!!r.father_mobile && <Text style={styles.meta}>📞 {r.father_mobile}</Text>}
                <View style={styles.breakdownRow}>
                  <Text style={styles.breakdownText}>Due: <Text style={styles.breakdownVal}>{inr(r.total_due)}</Text></Text>
                  <Text style={styles.breakdownText}>Paid: <Text style={[styles.breakdownVal, { color: '#16a34a' }]}>{inr(r.total_paid)}</Text></Text>
                </View>
              </View>
            ))
          )}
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
  muted: { fontSize: 13, color: '#9ca3af', textAlign: 'center' },

  filterCard: { backgroundColor: '#fff', borderRadius: 14, padding: 14, marginBottom: 16 },
  filterRow: { flexDirection: 'row', gap: 10 },
  filterCol: { flex: 1 },
  label: { fontSize: 11, fontWeight: '700', color: '#374151', marginBottom: 6, textTransform: 'uppercase' },
  pickerBox: { borderWidth: 1, borderColor: '#e5e7eb', borderRadius: 10, backgroundColor: '#f9fafb', overflow: 'hidden' },
  picker: { height: 42, color: '#111827' },

  statsRow: { flexDirection: 'row', gap: 10, marginBottom: 16 },
  statCard: { flex: 1, backgroundColor: '#fff', borderRadius: 12, padding: 12 },
  statLabel: { fontSize: 10, fontWeight: '700', color: '#9ca3af', textTransform: 'uppercase' },
  statValue: { fontSize: 15, fontWeight: '800', color: '#111827', marginTop: 3 },

  emptyCard: { backgroundColor: '#fff', borderRadius: 14, padding: 22, alignItems: 'center' },
  card: { backgroundColor: '#fff', borderRadius: 14, padding: 14, marginBottom: 10 },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  studentName: { fontSize: 14, fontWeight: '800', color: '#111827', flexShrink: 1 },
  balance: { fontSize: 14, fontWeight: '800', color: '#dc2626' },
  meta: { fontSize: 12, color: '#6b7280', marginTop: 3 },
  breakdownRow: { flexDirection: 'row', gap: 16, marginTop: 8, paddingTop: 8, borderTopWidth: 1, borderTopColor: '#f3f4f6' },
  breakdownText: { fontSize: 12, color: '#9ca3af' },
  breakdownVal: { fontWeight: '700', color: '#374151' },
})
