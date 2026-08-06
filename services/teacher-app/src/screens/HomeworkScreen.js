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

// A picked expo-document-picker asset -> the value FormData needs for a real
// file part. This MUST branch by platform:
//  - Web: expo-document-picker gives back `asset.file`, the actual browser
//    File object, alongside a base64 data: URL as `asset.uri`. Browser
//    FormData only accepts a real Blob/File — appending the plain
//    {uri,name,type} object instead just stringifies it to "[object
//    Object]", silently corrupting the upload (this was the actual cause of
//    "image not showing in admin panel": on web the file was never really
//    uploaded, not a display bug).
//  - Native (Android/iOS): there's no File object; RN's FormData polyfill
//    specifically expects {uri, name, type} and reads the file at that uri.
const toFilePart = (asset) => {
  if (!asset) return null
  if (Platform.OS === 'web' && asset.file) return asset.file
  return { uri: asset.uri, name: asset.name, type: asset.mimeType || 'application/octet-stream' }
}
const isImage = (asset) => !!asset?.mimeType?.startsWith('image/')
// Existing saved homework only gives back a URL (no mimeType) — guess from extension.
const isImageUrl = (url) => !!url && /\.(png|jpe?g|gif|webp|bmp)$/i.test(url)

export default function HomeworkScreen() {
  const { teacher } = useAuth()
  const notClassTeacher = !teacher?.class_assigned_id || !teacher?.section_assigned_id

  const [date, setDate] = useState(todayStr())
  const [loaded, setLoaded] = useState(false)
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const [rows, setRows] = useState([]) // [{ id (subject_id), name, description, link, file }]
  const [students, setStudents] = useState([])
  const [selected, setSelected] = useState(new Set())

  const [existing, setExisting] = useState([])
  const [historyLoading, setHistoryLoading] = useState(true)

  const [editingId, setEditingId] = useState(null)
  const [editForm, setEditForm] = useState({ description: '', link: '' })
  const [editFile, setEditFile] = useState(null)
  const [savingEdit, setSavingEdit] = useState(false)

  const loadHistory = useCallback(async (d) => {
    setHistoryLoading(true)
    try {
      const { data } = await teacherApi.homeworkList({ date: d })
      setExisting(data.results || data || [])
    } catch (_) { /* non-fatal — history is a secondary panel */ }
    finally { setHistoryLoading(false) }
  }, [])

  useEffect(() => { if (!notClassTeacher) loadHistory(date) }, [date, loadHistory, notClassTeacher])

  const getData = async () => {
    if (!date.trim()) { setError('Enter a date.'); return }
    setLoading(true); setError(''); setSuccess('')
    try {
      const [subjRes, stuRes] = await Promise.all([teacherApi.homeworkSubjects(), teacherApi.homeworkStudents()])
      const subs = subjRes.data || []
      const stus = stuRes.data || []
      setRows(subs.map(s => ({ id: s.id, name: s.name, description: '', link: '', file: null })))
      setStudents(stus)
      setSelected(new Set(stus.map(s => s.id))) // default: all selected, matches Admin Panel
      setLoaded(true)
      if (subs.length === 0) setError('No subjects assigned to you in the timetable for your class-section.')
    } catch (e) {
      setError(e?.response?.data?.detail || 'Could not load homework setup.')
    } finally {
      setLoading(false)
    }
  }

  const setRow = (i, key, val) => setRows(rs => rs.map((r, idx) => idx === i ? { ...r, [key]: val } : r))

  const pickFile = async (i) => {
    const res = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true })
    if (res.canceled) return
    setRow(i, 'file', res.assets?.[0] || null)
  }

  const toggleStudent = (id) => setSelected(prev => {
    const n = new Set(prev)
    n.has(id) ? n.delete(id) : n.add(id)
    return n
  })
  const allSelected = students.length > 0 && students.every(s => selected.has(s.id))
  const toggleAll = () => setSelected(allSelected ? new Set() : new Set(students.map(s => s.id)))

  const onSave = async () => {
    setError(''); setSuccess('')
    const filled = rows.filter(r => r.description.trim() || r.link.trim() || r.file)
    if (filled.length === 0) { setError('Add homework (description / file / link) for at least one subject.'); return }
    if (selected.size === 0) { setError('Select at least one student.'); return }

    const form = new FormData()
    form.append('homework_date', date.trim())
    form.append('class_name', teacher.class_assigned_name || '')
    form.append('section_name', teacher.section_assigned_name || '')
    const chosen = students.filter(s => selected.has(s.id)).map(s => ({ id: s.id, student_name: s.student_name, admission_no: s.admission_no }))
    form.append('student_ids', JSON.stringify(chosen))
    form.append('subjects', JSON.stringify(rows.map(r => ({ subject_id: r.id, description: r.description, link: r.link }))))
    rows.forEach((r, i) => { if (r.file) form.append(`file_${i}`, toFilePart(r.file)) })

    setSaving(true)
    try {
      const res = await teacherApi.createHomework(form)
      setSuccess(res.data?.detail || 'Homework saved.')
      setLoaded(false); setRows([]); setStudents([]); setSelected(new Set())
      loadHistory(date)
    } catch (e) {
      setError(e?.response?.data?.detail || 'Could not save homework.')
    } finally {
      setSaving(false)
    }
  }

  const openEdit = (hw) => {
    setEditingId(hw.id === editingId ? null : hw.id)
    setEditForm({ description: hw.description || '', link: hw.link || '' })
    setEditFile(null)
  }
  const saveEdit = async (hw) => {
    setSavingEdit(true)
    try {
      const form = new FormData()
      form.append('description', editForm.description || '')
      form.append('link', editForm.link || '')
      if (editFile) form.append('file', toFilePart(editFile))
      await teacherApi.updateHomework(hw.id, form)
      setEditingId(null)
      loadHistory(date)
    } catch (e) {
      Alert.alert('Error', e?.response?.data?.detail || 'Could not update homework.')
    } finally {
      setSavingEdit(false)
    }
  }

  const onDelete = (hw) => {
    Alert.alert('Delete homework', `Delete homework for ${hw.subject_display}?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive', onPress: async () => {
          try { await teacherApi.deleteHomework(hw.id); loadHistory(date) }
          catch (_) { Alert.alert('Error', 'Could not delete homework.') }
        },
      },
    ])
  }

  if (notClassTeacher) {
    return (
      <View style={styles.center}>
        <Text style={styles.emptyTitle}>Not a Class Teacher</Text>
        <Text style={styles.muted}>You aren't assigned as the Class Teacher of any class-section, so Homework isn't available.</Text>
      </View>
    )
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <Text style={styles.heading}>Homework</Text>
        <Text style={styles.sub}>Pick a date and load the sheet — one card per subject you teach.</Text>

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
        <TextInput
          style={styles.input}
          value={date}
          onChangeText={v => { setDate(v); setLoaded(false) }}
          placeholder="YYYY-MM-DD"
          placeholderTextColor="#9ca3af"
          autoCapitalize="none"
        />

        <TouchableOpacity style={[styles.loadButton, loading && { opacity: 0.7 }]} onPress={getData} disabled={loading}>
          {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.loadButtonText}>Get Data</Text>}
        </TouchableOpacity>

        {!!error && <Text style={styles.error}>{error}</Text>}
        {!!success && <Text style={styles.success}>{success}</Text>}

        {loaded && (
          <>
            <Text style={styles.sectionTitle}>Subjects ({rows.length})</Text>
            {rows.length === 0 ? (
              <View style={styles.emptyCard}><Text style={styles.muted}>No subjects assigned to you in the timetable for this class-section.</Text></View>
            ) : (
              rows.map((r, i) => (
                <View key={r.name + i} style={styles.card}>
                  <Text style={styles.cardTitle}>{r.name}</Text>
                  <TextInput
                    style={[styles.input, styles.inputMultiline]}
                    value={r.description}
                    onChangeText={v => setRow(i, 'description', v)}
                    placeholder={`Homework for ${r.name}...`}
                    placeholderTextColor="#9ca3af"
                    multiline
                  />
                  {isImage(r.file) && <Image source={{ uri: r.file.uri }} style={styles.filePreview} resizeMode="cover" />}
                  <View style={styles.rowInline}>
                    <TouchableOpacity style={styles.fileButton} onPress={() => pickFile(i)}>
                      <Text style={styles.fileButtonText} numberOfLines={1}>{r.file ? r.file.name : '📎 Attach File'}</Text>
                    </TouchableOpacity>
                    {r.file && (
                      <TouchableOpacity onPress={() => setRow(i, 'file', null)}><Text style={styles.clearFile}>✕</Text></TouchableOpacity>
                    )}
                  </View>
                  <TextInput
                    style={styles.input}
                    value={r.link}
                    onChangeText={v => setRow(i, 'link', v)}
                    placeholder="Link (YouTube / Drive) — optional"
                    placeholderTextColor="#9ca3af"
                    autoCapitalize="none"
                  />
                </View>
              ))
            )}

            <View style={styles.studentsHeader}>
              <Text style={styles.sectionTitle}>Students ({selected.size}/{students.length})</Text>
              <TouchableOpacity onPress={toggleAll}><Text style={styles.selectAll}>{allSelected ? 'Clear all' : 'Select all'}</Text></TouchableOpacity>
            </View>
            {students.length === 0 ? (
              <View style={styles.emptyCard}><Text style={styles.muted}>No active students found for your class.</Text></View>
            ) : (
              <View style={styles.studentGrid}>
                {students.map(s => {
                  const on = selected.has(s.id)
                  return (
                    <TouchableOpacity key={s.id} style={[styles.studentChip, on && styles.studentChipOn]} onPress={() => toggleStudent(s.id)} activeOpacity={0.7}>
                      <Text style={[styles.studentChipText, on && styles.studentChipTextOn]}>{s.student_name}</Text>
                    </TouchableOpacity>
                  )
                })}
              </View>
            )}

            <TouchableOpacity style={[styles.saveButton, saving && { opacity: 0.7 }]} onPress={onSave} disabled={saving}>
              {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveButtonText}>Save Homework</Text>}
            </TouchableOpacity>
          </>
        )}

        <Text style={styles.sectionTitle}>Existing Homework — {date}</Text>
        {historyLoading ? (
          <ActivityIndicator color="#2563eb" />
        ) : existing.length === 0 ? (
          <View style={styles.emptyCard}><Text style={styles.muted}>Nothing saved for this date yet.</Text></View>
        ) : (
          existing.map(hw => (
            <View key={hw.id} style={styles.hwCard}>
              <View style={styles.hwTop}>
                <Text style={styles.hwSubject}>{hw.subject_display}</Text>
                <View style={styles.hwActions}>
                  <TouchableOpacity onPress={() => openEdit(hw)}><Text style={styles.editText}>{editingId === hw.id ? 'Close' : 'Edit'}</Text></TouchableOpacity>
                  <TouchableOpacity onPress={() => onDelete(hw)}><Text style={styles.deleteText}>Delete</Text></TouchableOpacity>
                </View>
              </View>
              {!!hw.description && <Text style={styles.hwDesc}>{hw.description}</Text>}
              {!!hw.link && <Text style={styles.hwLink}>{hw.link}</Text>}
              {isImageUrl(hw.file_url) ? (
                <Image source={{ uri: hw.file_url }} style={styles.filePreview} resizeMode="cover" />
              ) : !!hw.file_url && <Text style={styles.hwLink}>📎 Attached file</Text>}
              <Text style={styles.hwMeta}>{hw.assigned_count} student(s)</Text>

              {editingId === hw.id && (
                <View style={styles.editBox}>
                  <TextInput
                    style={[styles.input, styles.inputMultiline]}
                    value={editForm.description}
                    onChangeText={v => setEditForm(f => ({ ...f, description: v }))}
                    placeholder="Description"
                    placeholderTextColor="#9ca3af"
                    multiline
                  />
                  <TextInput
                    style={styles.input}
                    value={editForm.link}
                    onChangeText={v => setEditForm(f => ({ ...f, link: v }))}
                    placeholder="Link"
                    placeholderTextColor="#9ca3af"
                    autoCapitalize="none"
                  />
                  {isImage(editFile) ? (
                    <Image source={{ uri: editFile.uri }} style={styles.filePreview} resizeMode="cover" />
                  ) : (!editFile && isImageUrl(hw.file_url)) ? (
                    <Image source={{ uri: hw.file_url }} style={styles.filePreview} resizeMode="cover" />
                  ) : null}
                  <TouchableOpacity style={styles.fileButton} onPress={async () => {
                    const res = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true })
                    if (!res.canceled) setEditFile(res.assets?.[0] || null)
                  }}>
                    <Text style={styles.fileButtonText} numberOfLines={1}>{editFile ? editFile.name : (hw.file_url ? '📎 Replace File' : '📎 Attach File')}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={[styles.saveButton, savingEdit && { opacity: 0.7 }]} onPress={() => saveEdit(hw)} disabled={savingEdit}>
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
  label: { fontSize: 12, fontWeight: '600', color: '#374151', marginBottom: 6 },
  muted: { fontSize: 13, color: '#9ca3af' },
  error: { color: '#dc2626', fontSize: 13, marginTop: 10 },
  success: { color: '#16a34a', fontSize: 13, marginTop: 10, fontWeight: '600' },
  input: { borderWidth: 1, borderColor: '#e5e7eb', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 11, fontSize: 15, color: '#111827', backgroundColor: '#fff', marginBottom: 10 },
  inputMultiline: { minHeight: 60, textAlignVertical: 'top' },
  loadButton: { backgroundColor: '#2563eb', borderRadius: 12, paddingVertical: 14, alignItems: 'center', marginTop: 4 },
  loadButtonText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: '#111827', marginTop: 22, marginBottom: 10 },
  emptyCard: { backgroundColor: '#fff', borderRadius: 14, padding: 18, alignItems: 'center' },
  emptyTitle: { fontSize: 17, fontWeight: '800', color: '#111827', marginBottom: 6 },
  card: { backgroundColor: '#fff', borderRadius: 14, padding: 14, marginBottom: 10 },
  cardTitle: { fontSize: 14, fontWeight: '700', color: '#111827', marginBottom: 8 },
  filePreview: { width: '100%', height: 140, borderRadius: 10, marginBottom: 10, backgroundColor: '#f3f4f6' },
  rowInline: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 },
  fileButton: { flex: 1, borderWidth: 1, borderColor: '#e5e7eb', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, backgroundColor: '#f9fafb' },
  fileButtonText: { fontSize: 12, color: '#374151', fontWeight: '600' },
  clearFile: { color: '#dc2626', fontSize: 16, fontWeight: '800', paddingHorizontal: 6 },
  studentsHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 22 },
  selectAll: { fontSize: 12, fontWeight: '700', color: '#2563eb' },
  studentGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 },
  studentChip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10, borderWidth: 1, borderColor: '#e5e7eb', backgroundColor: '#fff' },
  studentChipOn: { backgroundColor: '#dbeafe', borderColor: '#2563eb' },
  studentChipText: { fontSize: 12, color: '#6b7280', fontWeight: '600' },
  studentChipTextOn: { color: '#1d4ed8' },
  saveButton: { backgroundColor: '#16a34a', borderRadius: 12, paddingVertical: 14, alignItems: 'center', marginTop: 18 },
  saveButtonText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  hwCard: { backgroundColor: '#fff', borderRadius: 14, padding: 14, marginBottom: 10 },
  hwTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  hwSubject: { fontSize: 14, fontWeight: '700', color: '#111827' },
  hwActions: { flexDirection: 'row', gap: 14 },
  editText: { fontSize: 12, fontWeight: '700', color: '#2563eb' },
  deleteText: { fontSize: 12, fontWeight: '700', color: '#dc2626' },
  hwDesc: { fontSize: 13, color: '#374151', marginTop: 6 },
  hwLink: { fontSize: 12, color: '#2563eb', marginTop: 4 },
  hwMeta: { fontSize: 11, color: '#9ca3af', marginTop: 6 },
  editBox: { marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: '#f3f4f6' },
})
