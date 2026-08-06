import React, { useEffect, useState, useCallback } from 'react'
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  ScrollView, ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Image,
} from 'react-native'
import * as DocumentPicker from 'expo-document-picker'
import { teacherApi } from '../api'
import { useAuth } from '../store/auth'

function todayStr() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

// See HomeworkScreen.js for why this must branch by platform — web needs the
// real browser File object (asset.file), native needs {uri, name, type}.
const toFilePart = (asset) => {
  if (!asset) return null
  if (Platform.OS === 'web' && asset.file) return asset.file
  return { uri: asset.uri, name: asset.name, type: asset.mimeType || 'application/octet-stream' }
}
const isImage = (asset) => !!asset?.mimeType?.startsWith('image/')
const isImageUrl = (url) => !!url && /\.(png|jpe?g|gif|webp|bmp)$/i.test(url)

export default function StudentNoticeScreen() {
  const { teacher } = useAuth()
  const notClassTeacher = !teacher?.class_assigned_id || !teacher?.section_assigned_id

  const [date, setDate] = useState(todayStr())
  const [heading, setHeading] = useState('')
  const [message, setMessage] = useState('')
  const [file, setFile] = useState(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const [notices, setNotices] = useState([])
  const [loading, setLoading] = useState(true)

  const [editingId, setEditingId] = useState(null)
  const [editForm, setEditForm] = useState({ heading: '', message: '' })
  const [editFile, setEditFile] = useState(null)
  const [savingEdit, setSavingEdit] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const { data } = await teacherApi.studentNotices()
      setNotices(data.results || data || [])
    } catch (e) {
      setError(e?.response?.data?.detail || 'Could not load notices.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { if (!notClassTeacher) load() }, [load, notClassTeacher])

  const resetForm = () => { setHeading(''); setMessage(''); setFile(null) }

  const onSave = async () => {
    setError(''); setSuccess('')
    if (!date.trim() || !heading.trim()) { setError('Date and Notice Heading are required.'); return }

    const form = new FormData()
    form.append('notice_date', date.trim())
    // class_name is a required, non-read-only field on the serializer — the
    // backend forces it to the teacher's own class regardless of what's
    // sent (can't be spoofed), but DRF still validates the raw payload
    // BEFORE that override runs, so it must be present here or creation
    // fails with "This field is required." even though the value is ignored.
    form.append('class_name', teacher.class_assigned_name || '')
    form.append('section_name', teacher.section_assigned_name || '')
    form.append('heading', heading.trim())
    form.append('message', message.trim())
    if (file) form.append('attachment', toFilePart(file))

    setSaving(true)
    try {
      await teacherApi.createStudentNotice(form)
      setSuccess('Notice posted.')
      resetForm()
      load()
    } catch (e) {
      setError(e?.response?.data?.detail || 'Could not post notice.')
    } finally {
      setSaving(false)
    }
  }

  const openEdit = (n) => {
    setEditingId(n.id === editingId ? null : n.id)
    setEditForm({ heading: n.heading || '', message: n.message || '' })
    setEditFile(null)
  }
  const saveEdit = async (n) => {
    setSavingEdit(true)
    try {
      const form = new FormData()
      form.append('heading', editForm.heading || '')
      form.append('message', editForm.message || '')
      if (editFile) form.append('attachment', toFilePart(editFile))
      await teacherApi.updateStudentNotice(n.id, form)
      setEditingId(null)
      load()
    } catch (e) {
      Alert.alert('Error', e?.response?.data?.detail || 'Could not update notice.')
    } finally {
      setSavingEdit(false)
    }
  }
  const onDelete = (n) => {
    Alert.alert('Delete notice', `Delete "${n.heading}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive', onPress: async () => {
          try { await teacherApi.deleteStudentNotice(n.id); load() }
          catch (_) { Alert.alert('Error', 'Could not delete notice.') }
        },
      },
    ])
  }

  if (notClassTeacher) {
    return (
      <View style={styles.center}>
        <Text style={styles.emptyTitle}>Not a Class Teacher</Text>
        <Text style={styles.muted}>You aren't assigned as the Class Teacher of any class-section, so Student Notice isn't available.</Text>
      </View>
    )
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <Text style={styles.heading}>Student Notice</Text>
        <Text style={styles.sub}>Post a notice for your class — visible to the whole section.</Text>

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

        <View style={styles.card}>
          <Text style={styles.label}>Date</Text>
          <TextInput style={styles.input} value={date} onChangeText={setDate} placeholder="YYYY-MM-DD" placeholderTextColor="#9ca3af" autoCapitalize="none" />

          <Text style={styles.label}>Notice Heading</Text>
          <TextInput style={styles.input} value={heading} onChangeText={setHeading} placeholder="e.g. PTM on Saturday" placeholderTextColor="#9ca3af" />

          <Text style={styles.label}>Message</Text>
          <TextInput style={[styles.input, styles.inputMultiline]} value={message} onChangeText={setMessage} placeholder="Details..." placeholderTextColor="#9ca3af" multiline />

          {isImage(file) && <Image source={{ uri: file.uri }} style={styles.filePreview} resizeMode="cover" />}
          <View style={styles.rowInline}>
            <TouchableOpacity style={styles.fileButton} onPress={async () => {
              const res = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true })
              if (!res.canceled) setFile(res.assets?.[0] || null)
            }}>
              <Text style={styles.fileButtonText} numberOfLines={1}>{file ? file.name : '📎 Attach File'}</Text>
            </TouchableOpacity>
            {file && <TouchableOpacity onPress={() => setFile(null)}><Text style={styles.clearFile}>✕</Text></TouchableOpacity>}
          </View>

          {!!error && <Text style={styles.error}>{error}</Text>}
          {!!success && <Text style={styles.success}>{success}</Text>}

          <TouchableOpacity style={[styles.saveButton, saving && { opacity: 0.7 }]} onPress={onSave} disabled={saving}>
            {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveButtonText}>Post Notice</Text>}
          </TouchableOpacity>
        </View>

        <Text style={styles.sectionTitle}>Notices for {teacher.class_assigned_name}-{teacher.section_assigned_name}</Text>
        {loading ? (
          <ActivityIndicator color="#2563eb" />
        ) : notices.length === 0 ? (
          <View style={styles.emptyCard}><Text style={styles.muted}>No notices posted yet.</Text></View>
        ) : (
          notices.map(n => (
            <View key={n.id} style={styles.noticeCard}>
              <View style={styles.noticeTop}>
                <Text style={styles.noticeHeading}>{n.heading}</Text>
                <View style={styles.noticeActions}>
                  <TouchableOpacity onPress={() => openEdit(n)}><Text style={styles.editText}>{editingId === n.id ? 'Close' : 'Edit'}</Text></TouchableOpacity>
                  <TouchableOpacity onPress={() => onDelete(n)}><Text style={styles.deleteText}>Delete</Text></TouchableOpacity>
                </View>
              </View>
              <Text style={styles.noticeMeta}>{n.notice_date} · {n.section_display ? `Sec ${n.section_display}` : 'All Sections'}</Text>
              {!!n.message && <Text style={styles.noticeMsg}>{n.message}</Text>}
              {isImageUrl(n.attachment_url) ? (
                <Image source={{ uri: n.attachment_url }} style={styles.filePreview} resizeMode="cover" />
              ) : !!n.attachment_url && <Text style={styles.noticeLink}>📎 Attached file</Text>}

              {editingId === n.id && (
                <View style={styles.editBox}>
                  <TextInput style={styles.input} value={editForm.heading} onChangeText={v => setEditForm(f => ({ ...f, heading: v }))} placeholder="Heading" placeholderTextColor="#9ca3af" />
                  <TextInput style={[styles.input, styles.inputMultiline]} value={editForm.message} onChangeText={v => setEditForm(f => ({ ...f, message: v }))} placeholder="Message" placeholderTextColor="#9ca3af" multiline />
                  {isImage(editFile) && <Image source={{ uri: editFile.uri }} style={styles.filePreview} resizeMode="cover" />}
                  <TouchableOpacity style={styles.fileButton} onPress={async () => {
                    const res = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true })
                    if (!res.canceled) setEditFile(res.assets?.[0] || null)
                  }}>
                    <Text style={styles.fileButtonText} numberOfLines={1}>{editFile ? editFile.name : (n.attachment_url ? '📎 Replace File' : '📎 Attach File')}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={[styles.saveButton, savingEdit && { opacity: 0.7 }]} onPress={() => saveEdit(n)} disabled={savingEdit}>
                    {savingEdit ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveButtonText}>Update</Text>}
                  </TouchableOpacity>
                </View>
              )}
            </View>
          ))
        )}
      </ScrollView>
    </KeyboardAvoidingView>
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
  card: { backgroundColor: '#fff', borderRadius: 16, padding: 16, marginBottom: 20 },
  label: { fontSize: 12, fontWeight: '600', color: '#374151', marginBottom: 6, marginTop: 12 },
  muted: { fontSize: 13, color: '#9ca3af' },
  error: { color: '#dc2626', fontSize: 13, marginTop: 10 },
  success: { color: '#16a34a', fontSize: 13, marginTop: 10, fontWeight: '600' },
  input: { borderWidth: 1, borderColor: '#e5e7eb', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 11, fontSize: 15, color: '#111827', backgroundColor: '#fff' },
  inputMultiline: { minHeight: 70, textAlignVertical: 'top' },
  filePreview: { width: '100%', height: 140, borderRadius: 10, marginTop: 10, marginBottom: 10, backgroundColor: '#f3f4f6' },
  rowInline: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 10 },
  fileButton: { flex: 1, borderWidth: 1, borderColor: '#e5e7eb', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, backgroundColor: '#f9fafb' },
  fileButtonText: { fontSize: 12, color: '#374151', fontWeight: '600' },
  clearFile: { color: '#dc2626', fontSize: 16, fontWeight: '800', paddingHorizontal: 6 },
  saveButton: { backgroundColor: '#2563eb', borderRadius: 12, paddingVertical: 14, alignItems: 'center', marginTop: 16 },
  saveButtonText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: '#111827', marginBottom: 10 },
  emptyCard: { backgroundColor: '#fff', borderRadius: 14, padding: 18, alignItems: 'center' },
  emptyTitle: { fontSize: 17, fontWeight: '800', color: '#111827', marginBottom: 6 },
  noticeCard: { backgroundColor: '#fff', borderRadius: 14, padding: 14, marginBottom: 10 },
  noticeTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  noticeHeading: { fontSize: 14, fontWeight: '700', color: '#111827', flex: 1, marginRight: 8 },
  noticeActions: { flexDirection: 'row', gap: 14 },
  editText: { fontSize: 12, fontWeight: '700', color: '#2563eb' },
  deleteText: { fontSize: 12, fontWeight: '700', color: '#dc2626' },
  noticeMeta: { fontSize: 11, color: '#9ca3af', marginTop: 4 },
  noticeMsg: { fontSize: 13, color: '#374151', marginTop: 8 },
  noticeLink: { fontSize: 12, color: '#2563eb', marginTop: 8 },
  editBox: { marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: '#f3f4f6' },
})
