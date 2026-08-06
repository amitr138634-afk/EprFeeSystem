import React, { useEffect, useState, useCallback } from 'react'
import { View, Text, StyleSheet, ScrollView, ActivityIndicator, TextInput, TouchableOpacity, Platform } from 'react-native'
import { studentApi } from '../api'
import { useAuth } from '../store/auth'

const STATUS_COLOR = { pending: '#d97706', approved: '#16a34a', rejected: '#dc2626' }
const STATUS_BG = { pending: '#fffbeb', approved: '#f0fdf4', rejected: '#fef2f2' }
const STATUS_LABEL = { pending: 'Pending', approved: 'Approved', rejected: 'Rejected' }
const TAKEN_BY_OPTIONS = [
  { v: 'father', l: 'Father' }, { v: 'mother', l: 'Mother' },
  { v: 'guardian', l: 'Guardian' }, { v: 'other', l: 'Other' },
]
const TAKEN_BY_LABEL = { father: 'Father', mother: 'Mother', guardian: 'Guardian', other: 'Other' }

const fmtDate = (d) => {
  if (!d) return '—'
  const p = String(d).split('-')
  return p.length === 3 ? `${p[2]}-${p[1]}-${p[0]}` : d
}

const fmtTime = (t) => {
  if (!t) return null
  const [h, m] = String(t).split(':')
  const hour = parseInt(h, 10)
  const ampm = hour >= 12 ? 'PM' : 'AM'
  const hour12 = hour % 12 || 12
  return `${hour12}:${m} ${ampm}`
}

// Native HTML5 date/time inputs on web — open the browser's own picker,
// matching the plain-DOM approach already used for the web print path in
// ViewAdmitCardScreen.js. Styled inline since they aren't react-native
// StyleSheet-backed elements.
const webDateInputStyle = {
  width: '100%',
  boxSizing: 'border-box',
  border: '1px solid #e5e7eb',
  borderRadius: 10,
  padding: '10px 12px',
  fontSize: 14,
  color: '#111827',
  backgroundColor: '#f9fafb',
  fontFamily: 'inherit',
  outline: 'none',
}

// Student submits a request here (date + reason) — reviewed by staff on the
// Fee Panel's Half Day Requests page. Separate from the front desk's own
// Half Day gate-pickup log: approval here does not itself create a pickup
// record, staff still log the actual handover at the gate when the day comes.
export default function ApplyHalfDayScreen() {
  const { student } = useAuth()
  const [profile, setProfile] = useState(null)  // father/mother name+mobile — not on the login payload, fetched separately
  const [requests, setRequests] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [requestDate, setRequestDate] = useState('')
  const [leaveTime, setLeaveTime] = useState('')
  const [takenBy, setTakenBy] = useState('father')
  const [personName, setPersonName] = useState('')
  const [mobile, setMobile] = useState('')
  const [relation, setRelation] = useState('')
  const [reason, setReason] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState('')
  const [formSuccess, setFormSuccess] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const { data } = await studentApi.myHalfDayRequests()
      setRequests(data.results || data || [])
    } catch (e) {
      setError(e?.response?.data?.detail || 'Could not load your requests.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    studentApi.me().then(({ data }) => setProfile(data.student)).catch(() => {})
  }, [])

  // Father/Mother's name + mobile are already on file — no need to retype
  // them. Guardian/Other still need typing since we don't have that contact.
  const applyTakenBy = (value) => {
    setTakenBy(value)
    if (value === 'father') { setPersonName(profile?.father_name || ''); setMobile(profile?.father_mobile || ''); setRelation('') }
    else if (value === 'mother') { setPersonName(profile?.mother_name || ''); setMobile(profile?.mother_mobile || ''); setRelation('') }
    else { setPersonName(''); setMobile(''); setRelation('') }
  }

  // Re-apply once the profile finishes loading, so the default 'father'
  // selection also gets prefilled (not just subsequent taps).
  useEffect(() => {
    if (profile) applyTakenBy(takenBy)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile])

  const personFieldsLocked = takenBy === 'father' || takenBy === 'mother'

  useEffect(() => { load() }, [load])

  const submit = async () => {
    setFormError('')
    setFormSuccess('')
    if (!/^\d{4}-\d{2}-\d{2}$/.test(requestDate.trim())) {
      setFormError('Please pick a date.')
      return
    }
    if (!personName.trim() || !mobile.trim()) {
      setFormError('Enter who will pick you up and their mobile number.')
      return
    }
    if (!reason.trim()) {
      setFormError('Please enter a reason.')
      return
    }
    setSubmitting(true)
    try {
      await studentApi.applyHalfDay({
        request_date: requestDate.trim(),
        leave_time: leaveTime.trim() || null,
        taken_by: takenBy,
        person_name: personName.trim(),
        mobile: mobile.trim(),
        relation: takenBy === 'other' ? relation.trim() : '',
        reason: reason.trim(),
      })
      setFormSuccess('Request submitted!')
      setRequestDate('')
      setLeaveTime('')
      applyTakenBy('father')
      setReason('')
      load()
    } catch (e) {
      setFormError(e?.response?.data?.detail || 'Could not submit request.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <ScrollView style={{ flex: 1, backgroundColor: '#f3f4f6' }} contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
      <Text style={styles.heading}>Apply Half Day</Text>
      <Text style={styles.sub}>
        {student?.class_name ? `Class ${student.class_name}${student.section_name ? ' - ' + student.section_name : ''}` : 'Submit a half day request'}
      </Text>

      <View style={styles.formCard}>
        <View style={styles.row}>
          <View style={styles.col}>
            <Text style={styles.label}>Date</Text>
            {Platform.OS === 'web' ? (
              <input type="date" value={requestDate} onChange={(e) => setRequestDate(e.target.value)} style={webDateInputStyle} />
            ) : (
              <TextInput
                style={styles.input}
                placeholder="YYYY-MM-DD"
                placeholderTextColor="#9ca3af"
                value={requestDate}
                onChangeText={setRequestDate}
              />
            )}
          </View>
          <View style={styles.col}>
            <Text style={styles.label}>Leave Time</Text>
            {Platform.OS === 'web' ? (
              <input type="time" value={leaveTime} onChange={(e) => setLeaveTime(e.target.value)} style={webDateInputStyle} />
            ) : (
              <TextInput
                style={styles.input}
                placeholder="HH:MM"
                placeholderTextColor="#9ca3af"
                value={leaveTime}
                onChangeText={setLeaveTime}
              />
            )}
          </View>
        </View>

        <Text style={[styles.label, { marginTop: 12 }]}>Taken By</Text>
        <View style={styles.pillRow}>
          {TAKEN_BY_OPTIONS.map(opt => (
            <TouchableOpacity
              key={opt.v}
              style={[styles.pill, takenBy === opt.v && styles.pillActive]}
              onPress={() => applyTakenBy(opt.v)}
              activeOpacity={0.8}
            >
              <Text style={[styles.pillText, takenBy === opt.v && styles.pillTextActive]}>{opt.l}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.row}>
          <View style={styles.col}>
            <Text style={styles.label}>{takenBy === 'other' ? 'Name' : `${TAKEN_BY_LABEL[takenBy]} Name`}</Text>
            <TextInput
              style={[styles.input, personFieldsLocked && styles.inputLocked]}
              placeholder="Name"
              placeholderTextColor="#9ca3af"
              value={personName}
              onChangeText={setPersonName}
              editable={!personFieldsLocked}
            />
          </View>
          <View style={styles.col}>
            <Text style={styles.label}>Mobile Number</Text>
            <TextInput
              style={[styles.input, personFieldsLocked && styles.inputLocked]}
              placeholder="10-digit mobile"
              placeholderTextColor="#9ca3af"
              value={mobile}
              onChangeText={setMobile}
              keyboardType="phone-pad"
              editable={!personFieldsLocked}
            />
          </View>
        </View>
        {personFieldsLocked && (
          <Text style={styles.hint}>From your student record — switch to Guardian/Other to enter someone else.</Text>
        )}

        {takenBy === 'other' && (
          <>
            <Text style={[styles.label, { marginTop: 12 }]}>Relation</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g., Uncle, Neighbour"
              placeholderTextColor="#9ca3af"
              value={relation}
              onChangeText={setRelation}
            />
          </>
        )}

        <Text style={[styles.label, { marginTop: 12 }]}>Reason</Text>
        <TextInput
          style={[styles.input, styles.textarea]}
          placeholder="Why do you need to leave early?"
          placeholderTextColor="#9ca3af"
          value={reason}
          onChangeText={setReason}
          multiline
          numberOfLines={3}
        />

        {!!formError && <Text style={styles.error}>{formError}</Text>}
        {!!formSuccess && <Text style={styles.success}>{formSuccess}</Text>}

        <TouchableOpacity
          style={[styles.submitBtn, submitting && { opacity: 0.6 }]}
          onPress={submit}
          disabled={submitting}
          activeOpacity={0.8}
        >
          {submitting ? <ActivityIndicator color="#fff" size="small" /> : <Text style={styles.submitText}>Submit Request</Text>}
        </TouchableOpacity>
      </View>

      <Text style={styles.historyHeading}>My Requests</Text>

      {loading ? (
        <View style={styles.center}><ActivityIndicator size="large" color="#16a34a" /></View>
      ) : (
        <>
          {!!error && <Text style={styles.error}>{error}</Text>}
          {requests.length === 0 ? (
            <View style={styles.emptyCard}><Text style={styles.muted}>No requests submitted yet.</Text></View>
          ) : (
            requests.map(r => (
              <View key={r.id} style={styles.reqCard}>
                <View style={styles.reqRow}>
                  <Text style={styles.reqDate}>
                    {fmtDate(r.request_date)}{fmtTime(r.leave_time) ? ` · ${fmtTime(r.leave_time)}` : ''}
                  </Text>
                  <View style={[styles.badge, { backgroundColor: STATUS_BG[r.status] }]}>
                    <Text style={[styles.badgeText, { color: STATUS_COLOR[r.status] }]}>{STATUS_LABEL[r.status] || r.status}</Text>
                  </View>
                </View>
                {!!r.person_name && (
                  <Text style={styles.reqPickup}>
                    Picked up by {TAKEN_BY_LABEL[r.taken_by] || r.taken_by}{r.taken_by === 'other' && r.relation ? ` (${r.relation})` : ''}: {r.person_name}{r.mobile ? ` · ${r.mobile}` : ''}
                  </Text>
                )}
                <Text style={styles.reqReason}>{r.reason}</Text>
                {!!r.review_remarks && (
                  <Text style={styles.reqRemarks}>
                    {r.reviewed_by_name ? `${r.reviewed_by_name}: ` : ''}{r.review_remarks}
                  </Text>
                )}
              </View>
            ))
          )}
        </>
      )}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center', paddingVertical: 30 },
  heading: { fontSize: 22, fontWeight: '800', color: '#111827' },
  sub: { fontSize: 13, color: '#6b7280', marginTop: 4, marginBottom: 16 },
  error: { color: '#dc2626', fontSize: 13, marginTop: 8 },
  success: { color: '#16a34a', fontSize: 13, marginTop: 8 },
  muted: { fontSize: 13, color: '#9ca3af' },
  formCard: { backgroundColor: '#fff', borderRadius: 14, padding: 16, marginBottom: 20 },
  label: { fontSize: 12, fontWeight: '700', color: '#374151', marginBottom: 6 },
  input: { borderWidth: 1, borderColor: '#e5e7eb', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, color: '#111827', backgroundColor: '#f9fafb' },
  inputLocked: { backgroundColor: '#f3f4f6', color: '#6b7280' },
  hint: { fontSize: 11, color: '#9ca3af', marginTop: 6 },
  textarea: { minHeight: 70, textAlignVertical: 'top' },
  row: { flexDirection: 'row', gap: 10 },
  col: { flex: 1 },
  pillRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, borderWidth: 1, borderColor: '#e5e7eb', backgroundColor: '#f9fafb' },
  pillActive: { backgroundColor: '#16a34a', borderColor: '#16a34a' },
  pillText: { fontSize: 13, fontWeight: '600', color: '#374151' },
  pillTextActive: { color: '#fff' },
  submitBtn: { backgroundColor: '#16a34a', borderRadius: 10, paddingVertical: 12, alignItems: 'center', marginTop: 14 },
  submitText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  historyHeading: { fontSize: 15, fontWeight: '800', color: '#111827', marginBottom: 10 },
  emptyCard: { backgroundColor: '#fff', borderRadius: 14, padding: 18, alignItems: 'center' },
  reqCard: { backgroundColor: '#fff', borderRadius: 14, padding: 14, marginBottom: 10 },
  reqRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  reqDate: { fontSize: 14, fontWeight: '700', color: '#111827' },
  badge: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 20 },
  badgeText: { fontSize: 11, fontWeight: '700' },
  reqPickup: { fontSize: 12, color: '#6b7280', marginTop: 6 },
  reqReason: { fontSize: 13, color: '#374151', marginTop: 8 },
  reqRemarks: { fontSize: 12, color: '#6b7280', marginTop: 8, fontStyle: 'italic' },
})
