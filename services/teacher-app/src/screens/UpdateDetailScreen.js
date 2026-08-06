import React, { useEffect, useState, useCallback } from 'react'
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  ScrollView, ActivityIndicator, KeyboardAvoidingView, Platform,
} from 'react-native'
import { teacherApi } from '../api'
import { useAuth } from '../store/auth'

// Sections of the editable form. Only personal/contact details are editable;
// identity/employment fields come from the admin panel and are shown read-only.
const SECTIONS = [
  {
    title: 'Contact',
    fields: [
      { key: 'phone', label: 'Phone', keyboard: 'phone-pad' },
      { key: 'alternate_phone', label: 'Alternate Phone', keyboard: 'phone-pad' },
      { key: 'email', label: 'Email', keyboard: 'email-address', autoCapitalize: 'none' },
    ],
  },
  {
    title: 'Address',
    fields: [
      { key: 'address', label: 'Address', multiline: true },
      { key: 'city', label: 'City' },
      { key: 'state', label: 'State' },
      { key: 'pincode', label: 'Pincode', keyboard: 'number-pad' },
    ],
  },
  {
    title: 'Personal',
    fields: [
      { key: 'blood_group', label: 'Blood Group' },
      { key: 'marital_status', label: 'Marital Status' },
      { key: 'spouse_name', label: 'Spouse Name' },
      { key: 'father_or_husband_name', label: "Father's / Husband's Name" },
      { key: 'mother_name', label: "Mother's Name" },
      { key: 'qualification', label: 'Qualification' },
    ],
  },
  {
    title: 'Emergency Contact',
    fields: [
      { key: 'emergency_contact_person', label: 'Contact Person' },
      { key: 'emergency_contact_number', label: 'Contact Number', keyboard: 'phone-pad' },
    ],
  },
]

const ALL_KEYS = SECTIONS.flatMap(s => s.fields.map(f => f.key))

export default function UpdateDetailScreen() {
  const { logout } = useAuth()
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [readonly, setReadonly] = useState(null)
  const [form, setForm] = useState({})

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const { data } = await teacherApi.me()
      const p = data.profile || {}
      const next = {}
      ALL_KEYS.forEach(k => { next[k] = p[k] == null ? '' : String(p[k]) })
      setForm(next)
      setReadonly({
        full_name: p.full_name,
        employee_id: p.employee_id,
        department: p.department,
        designation: p.designation,
      })
    } catch (e) {
      setError(e?.response?.data?.detail || 'Could not load your details.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  const setField = (k, v) => {
    setForm(prev => ({ ...prev, [k]: v }))
    if (success) setSuccess('')
  }

  const onSave = async () => {
    setError('')
    setSuccess('')
    setSaving(true)
    try {
      const payload = {}
      ALL_KEYS.forEach(k => { payload[k] = form[k] })
      const { data } = await teacherApi.updateProfile(payload)
      const p = data.profile || {}
      const next = {}
      ALL_KEYS.forEach(k => { next[k] = p[k] == null ? '' : String(p[k]) })
      setForm(next)
      setSuccess('Details updated successfully.')
    } catch (e) {
      const d = e?.response?.data
      setError((d && (d.detail || d.email)) || 'Could not save your details.')
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#2563eb" />
      </View>
    )
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <Text style={styles.heading}>Profile</Text>
        <Text style={styles.sub}>Keep your personal and contact information up to date.</Text>

        {readonly && (
          <View style={styles.idCard}>
            <Text style={styles.idName}>{readonly.full_name}</Text>
            <Text style={styles.idMeta}>
              {readonly.employee_id || '—'}
              {readonly.designation ? `  ·  ${readonly.designation}` : ''}
              {readonly.department ? `  ·  ${readonly.department}` : ''}
            </Text>
          </View>
        )}

        {SECTIONS.map(section => (
          <View key={section.title} style={styles.card}>
            <Text style={styles.cardTitle}>{section.title}</Text>
            {section.fields.map(f => (
              <View key={f.key}>
                <Text style={styles.label}>{f.label}</Text>
                <TextInput
                  style={[styles.input, f.multiline && styles.inputMultiline]}
                  value={form[f.key]}
                  onChangeText={t => setField(f.key, t)}
                  keyboardType={f.keyboard || 'default'}
                  autoCapitalize={f.autoCapitalize || 'sentences'}
                  autoCorrect={false}
                  multiline={!!f.multiline}
                  placeholder={f.label}
                  placeholderTextColor="#9ca3af"
                />
              </View>
            ))}
          </View>
        ))}

        {!!error && <Text style={styles.error}>{error}</Text>}
        {!!success && <Text style={styles.success}>{success}</Text>}

        <TouchableOpacity style={[styles.button, saving && { opacity: 0.7 }]} onPress={onSave} disabled={saving}>
          {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Save Changes</Text>}
        </TouchableOpacity>

        <TouchableOpacity style={styles.logoutButton} onPress={logout}>
          <Text style={styles.logoutButtonText}>Logout</Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#f3f4f6' },
  heading: { fontSize: 22, fontWeight: '800', color: '#111827' },
  sub: { fontSize: 13, color: '#6b7280', marginTop: 4, marginBottom: 16 },
  idCard: { backgroundColor: '#eff6ff', borderRadius: 14, padding: 16, marginBottom: 16 },
  idName: { fontSize: 16, fontWeight: '800', color: '#1e3a8a' },
  idMeta: { fontSize: 12, color: '#1d4ed8', marginTop: 3 },
  card: { backgroundColor: '#fff', borderRadius: 16, padding: 16, marginBottom: 14 },
  cardTitle: { fontSize: 13, fontWeight: '800', color: '#111827', marginBottom: 4, textTransform: 'uppercase', letterSpacing: 0.4 },
  label: { fontSize: 12, fontWeight: '600', color: '#374151', marginBottom: 6, marginTop: 12 },
  input: { borderWidth: 1, borderColor: '#e5e7eb', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 11, fontSize: 15, color: '#111827', backgroundColor: '#fff' },
  inputMultiline: { minHeight: 70, textAlignVertical: 'top' },
  error: { color: '#dc2626', fontSize: 13, marginTop: 4, marginBottom: 4 },
  success: { color: '#16a34a', fontSize: 13, marginTop: 4, marginBottom: 4, fontWeight: '600' },
  button: { backgroundColor: '#2563eb', borderRadius: 12, paddingVertical: 15, alignItems: 'center', marginTop: 12 },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  logoutButton: { backgroundColor: '#fee2e2', borderRadius: 12, paddingVertical: 14, alignItems: 'center', marginTop: 14 },
  logoutButtonText: { color: '#dc2626', fontSize: 15, fontWeight: '700' },
})
