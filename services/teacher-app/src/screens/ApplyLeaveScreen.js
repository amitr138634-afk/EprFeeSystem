import React, { useEffect, useState, useCallback } from 'react'
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  ScrollView, ActivityIndicator, KeyboardAvoidingView, Platform,
} from 'react-native'
import { teacherApi } from '../api'

const STATUS_STYLE = {
  pending:  { bg: '#fef9c3', fg: '#854d0e' },
  approved: { bg: '#dcfce7', fg: '#166534' },
  rejected: { bg: '#fee2e2', fg: '#991b1b' },
}

function daysBetween(from, to) {
  try {
    const a = new Date(from), b = new Date(to)
    const d = Math.round((b - a) / 86400000) + 1
    return d > 0 ? d : null
  } catch (_) { return null }
}

export default function ApplyLeaveScreen() {
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const [types, setTypes] = useState([])
  const [leaves, setLeaves] = useState([])

  const [leaveType, setLeaveType] = useState(null)
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [reason, setReason] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [t, l] = await Promise.all([teacherApi.leaveTypes(), teacherApi.myLeaves()])
      setTypes(t.data || [])
      setLeaves(l.data || [])
    } catch (e) {
      setError(e?.response?.data?.detail || 'Could not load leave data.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  const resetForm = () => {
    setLeaveType(null); setFromDate(''); setToDate(''); setReason('')
  }

  const onSubmit = async () => {
    setError(''); setSuccess('')
    if (!leaveType || !fromDate.trim() || !toDate.trim() || !reason.trim()) {
      setError('Please select a leave type and fill all fields.')
      return
    }
    setSubmitting(true)
    try {
      await teacherApi.applyLeave({
        leave_type: leaveType,
        from_date: fromDate.trim(),
        to_date: toDate.trim(),
        reason: reason.trim(),
      })
      setSuccess('Leave request submitted.')
      resetForm()
      const l = await teacherApi.myLeaves()
      setLeaves(l.data || [])
    } catch (e) {
      const d = e?.response?.data
      setError((d && (d.detail || d.to_date || d.leave_type)) || 'Could not submit leave request.')
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) {
    return <View style={styles.center}><ActivityIndicator size="large" color="#2563eb" /></View>
  }

  const preview = daysBetween(fromDate, toDate)

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <Text style={styles.heading}>Apply Leave</Text>
        <Text style={styles.sub}>Submit a leave request for approval.</Text>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>New Request</Text>

          <Text style={styles.label}>Leave Type</Text>
          {types.length === 0 ? (
            <Text style={styles.muted}>No leave types configured. Contact your admin.</Text>
          ) : (
            <View style={styles.chips}>
              {types.map(t => {
                const on = leaveType === t.id
                return (
                  <TouchableOpacity
                    key={t.id}
                    style={[styles.chip, on && styles.chipOn]}
                    onPress={() => setLeaveType(t.id)}
                    activeOpacity={0.7}
                  >
                    <Text style={[styles.chipText, on && styles.chipTextOn]}>{t.name}</Text>
                  </TouchableOpacity>
                )
              })}
            </View>
          )}

          <Text style={styles.label}>From Date</Text>
          <TextInput style={styles.input} value={fromDate} onChangeText={setFromDate}
            placeholder="YYYY-MM-DD" placeholderTextColor="#9ca3af" autoCapitalize="none" />

          <Text style={styles.label}>To Date</Text>
          <TextInput style={styles.input} value={toDate} onChangeText={setToDate}
            placeholder="YYYY-MM-DD" placeholderTextColor="#9ca3af" autoCapitalize="none" />

          {preview ? <Text style={styles.daysHint}>{preview} day(s)</Text> : null}

          <Text style={styles.label}>Reason</Text>
          <TextInput style={[styles.input, styles.inputMultiline]} value={reason} onChangeText={setReason}
            placeholder="Reason for leave" placeholderTextColor="#9ca3af" multiline />

          {!!error && <Text style={styles.error}>{error}</Text>}
          {!!success && <Text style={styles.success}>{success}</Text>}

          <TouchableOpacity style={[styles.button, submitting && { opacity: 0.7 }]} onPress={onSubmit} disabled={submitting}>
            {submitting ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Submit Request</Text>}
          </TouchableOpacity>
        </View>

        <Text style={styles.sectionTitle}>My Leave Requests</Text>
        {leaves.length === 0 ? (
          <View style={styles.emptyCard}><Text style={styles.muted}>No leave requests yet.</Text></View>
        ) : (
          leaves.map(lv => {
            const st = STATUS_STYLE[lv.status] || STATUS_STYLE.pending
            return (
              <View key={lv.id} style={styles.leaveCard}>
                <View style={styles.leaveTop}>
                  <Text style={styles.leaveType}>{lv.leave_type_name || 'Leave'}</Text>
                  <View style={[styles.badge, { backgroundColor: st.bg }]}>
                    <Text style={[styles.badgeText, { color: st.fg }]}>{lv.status}</Text>
                  </View>
                </View>
                <Text style={styles.leaveDates}>
                  {lv.from_date} → {lv.to_date}{lv.days ? `  ·  ${lv.days} day(s)` : ''}
                </Text>
                {!!lv.reason && <Text style={styles.leaveReason}>{lv.reason}</Text>}
              </View>
            )
          })
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#f3f4f6' },
  heading: { fontSize: 22, fontWeight: '800', color: '#111827' },
  sub: { fontSize: 13, color: '#6b7280', marginTop: 4, marginBottom: 16 },
  card: { backgroundColor: '#fff', borderRadius: 16, padding: 16, marginBottom: 20 },
  cardTitle: { fontSize: 13, fontWeight: '800', color: '#111827', marginBottom: 4, textTransform: 'uppercase', letterSpacing: 0.4 },
  label: { fontSize: 12, fontWeight: '600', color: '#374151', marginBottom: 6, marginTop: 14 },
  input: { borderWidth: 1, borderColor: '#e5e7eb', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 11, fontSize: 15, color: '#111827', backgroundColor: '#fff' },
  inputMultiline: { minHeight: 70, textAlignVertical: 'top' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: '#e5e7eb', backgroundColor: '#fff' },
  chipOn: { backgroundColor: '#2563eb', borderColor: '#2563eb' },
  chipText: { fontSize: 13, color: '#374151', fontWeight: '600' },
  chipTextOn: { color: '#fff' },
  daysHint: { fontSize: 12, color: '#2563eb', fontWeight: '700', marginTop: 8 },
  error: { color: '#dc2626', fontSize: 13, marginTop: 12 },
  success: { color: '#16a34a', fontSize: 13, marginTop: 12, fontWeight: '600' },
  button: { backgroundColor: '#2563eb', borderRadius: 12, paddingVertical: 15, alignItems: 'center', marginTop: 18 },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: '#111827', marginBottom: 10 },
  emptyCard: { backgroundColor: '#fff', borderRadius: 14, padding: 18, alignItems: 'center' },
  muted: { fontSize: 13, color: '#9ca3af' },
  leaveCard: { backgroundColor: '#fff', borderRadius: 14, padding: 14, marginBottom: 10 },
  leaveTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  leaveType: { fontSize: 14, fontWeight: '700', color: '#111827' },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  badgeText: { fontSize: 11, fontWeight: '800', textTransform: 'capitalize' },
  leaveDates: { fontSize: 12, color: '#6b7280', marginTop: 6 },
  leaveReason: { fontSize: 13, color: '#374151', marginTop: 6 },
})
