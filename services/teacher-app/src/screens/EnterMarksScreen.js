import React, { useEffect, useState, useCallback } from 'react'
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  ScrollView, ActivityIndicator, Platform,
} from 'react-native'
import { Picker } from '@react-native-picker/picker'
import { teacherApi } from '../api'
import { useAuth } from '../store/auth'

const cellKey = (kind, id) => `${kind}_${id}`

const TYPE_OPTIONS = [
  { value: 'scholastic', label: 'Scholastic' },
  { value: 'co_scholastic', label: 'Co-Scholastic' },
  { value: 'general_info', label: 'General Info' },
]

export default function EnterMarksScreen() {
  const { teacher } = useAuth()
  const notClassTeacher = !teacher?.class_assigned_id || !teacher?.section_assigned_id

  const [mode, setMode] = useState('view') // 'view' | 'edit' — matches Admin Panel's View/Edit toggle
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [tests, setTests] = useState([])
  const [testId, setTestId] = useState(null)
  const [type, setType] = useState(null) // 'scholastic' | 'co_scholastic' | 'general_info'

  const [subjectOptions, setSubjectOptions] = useState([])
  const [subjectsLoading, setSubjectsLoading] = useState(false)
  const [selectedSubjects, setSelectedSubjects] = useState([]) // [{id, kind, name, evaluation_mode, max_marks}]

  const [remarkOptions, setRemarkOptions] = useState([])

  const [grid, setGrid] = useState(null) // {columns, students, grades_direct}
  const [gridLoading, setGridLoading] = useState(false)
  const [cells, setCells] = useState({}) // `${student_id}:${kind}_${id}` -> {marks_obtained, grade}
  const [cellStatus, setCellStatus] = useState({})
  const [remarkCells, setRemarkCells] = useState({}) // student_id -> remark_id

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [t, r] = await Promise.all([teacherApi.marksFeedingTests(), teacherApi.marksFeedingRemarks()])
      setTests(t.data || [])
      setRemarkOptions(r.data || [])
    } catch (e) {
      setError(e?.response?.data?.detail || 'Could not load Marks Feeding setup.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { if (!notClassTeacher) load() }, [load, notClassTeacher])

  const resetBelowType = () => { setSelectedSubjects([]); setSubjectOptions([]); setGrid(null) }

  const onSelectTest = (id) => {
    setTestId(id); setType(null); resetBelowType()
  }

  const onSelectType = async (t) => {
    setType(t); setSelectedSubjects([]); setGrid(null)
    if (t === 'general_info') { setSubjectOptions([]); return }
    setSubjectsLoading(true)
    setError('')
    try {
      const { data } = await teacherApi.marksFeedingSubjects({ test_id: testId, type: t })
      setSubjectOptions(data || [])
    } catch (e) {
      setError(e?.response?.data?.detail || 'Could not load subjects for this test.')
    } finally {
      setSubjectsLoading(false)
    }
  }

  const toggleSubject = (opt) => {
    setSelectedSubjects(prev => {
      const exists = prev.some(s => s.kind === opt.kind && s.id === opt.id)
      return exists ? prev.filter(s => !(s.kind === opt.kind && s.id === opt.id)) : [...prev, opt]
    })
    setGrid(null)
  }
  const toggleSelectAll = () => {
    setSelectedSubjects(prev => prev.length === subjectOptions.length ? [] : [...subjectOptions])
    setGrid(null)
  }

  const canSubmit = testId && type && (type === 'general_info' || selectedSubjects.length > 0)

  const loadGrid = async () => {
    setGridLoading(true)
    setError('')
    try {
      const subject_ids = selectedSubjects.filter(s => s.kind === 'subject').map(s => s.id).join(',')
      const co_scholastic_ids = selectedSubjects.filter(s => s.kind === 'co_scholastic').map(s => s.id).join(',')
      const { data } = await teacherApi.marksFeedingGrid({ test_id: testId, subject_ids, co_scholastic_ids, type })
      setGrid(data)
      setMode('view')
      const initial = {}
      const initialRemarks = {}
      data.students.forEach(s => {
        Object.entries(s.marks).forEach(([key, val]) => { initial[`${s.student_id}:${key}`] = val })
        if (s.remark_id != null) initialRemarks[s.student_id] = s.remark_id
      })
      setCells(initial)
      setRemarkCells(initialRemarks)
    } catch (e) {
      setError(e?.response?.data?.detail || 'Could not load the marks sheet.')
    } finally {
      setGridLoading(false)
    }
  }

  const setCell = (studentId, kind, id, field, value) => {
    const k = `${studentId}:${cellKey(kind, id)}`
    setCells(prev => ({ ...prev, [k]: { ...(prev[k] || {}), [field]: value } }))
  }

  const saveCell = async (studentId, kind, id) => {
    const k = `${studentId}:${cellKey(kind, id)}`
    const cell = cells[k] || {}
    setCellStatus(prev => ({ ...prev, [k]: 'saving' }))
    try {
      const res = await teacherApi.saveMarksFeedingGrid({
        test_id: testId,
        entries: [{
          student_id: studentId, kind, ref_id: id,
          marks_obtained: cell.marks_obtained === '' || cell.marks_obtained === undefined ? null : cell.marks_obtained,
          grade: cell.grade || null,
        }],
      })
      setCellStatus(prev => ({ ...prev, [k]: 'saved' }))
      if (res.data?.warnings?.length) setError(res.data.warnings.join(' • '))
    } catch (e) {
      setCellStatus(prev => ({ ...prev, [k]: 'error' }))
      const errors = e?.response?.data?.errors
      setError(errors ? errors.join(' • ') : (e?.response?.data?.detail || 'Failed to save'))
    }
  }

  const saveRemark = async (studentId, remarkId) => {
    const k = `${studentId}:remark`
    setRemarkCells(prev => ({ ...prev, [studentId]: remarkId }))
    setCellStatus(prev => ({ ...prev, [k]: 'saving' }))
    try {
      await teacherApi.saveMarksFeedingGrid({ test_id: testId, student_remarks: [{ student_id: studentId, remark_id: remarkId || null }] })
      setCellStatus(prev => ({ ...prev, [k]: 'saved' }))
    } catch (e) {
      setCellStatus(prev => ({ ...prev, [k]: 'error' }))
    }
  }

  if (notClassTeacher) {
    return (
      <View style={styles.center}>
        <Text style={styles.emptyTitle}>Not a Class Teacher</Text>
        <Text style={styles.muted}>You aren't assigned as the Class Teacher of any class-section, so Marks Feeding isn't available.</Text>
      </View>
    )
  }

  if (loading) {
    return <View style={styles.center}><ActivityIndicator size="large" color="#2563eb" /></View>
  }

  return (
    <ScrollView style={{ flex: 1, backgroundColor: '#f3f4f6' }} contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
      <Text style={styles.heading}>Marks Feeding</Text>
      <Text style={styles.sub}>Configuration comes from Assign Subject & Test — pick test, type and subjects to load the sheet.</Text>

      {/* Class / Section — fixed to the teacher's own assignment, not selectable */}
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

      {!!error && <Text style={styles.error}>{error}</Text>}

      <Text style={styles.label}>Test</Text>
      {tests.length === 0 ? (
        <Text style={styles.muted}>No tests have marks configured for your class yet.</Text>
      ) : (
        <View style={styles.pickerBox}>
          <Picker selectedValue={testId} onValueChange={(v) => v && onSelectTest(v)} style={styles.picker} dropdownIconColor="#6b7280">
            <Picker.Item label="Select a test" value={null} color="#9ca3af" />
            {tests.map(t => <Picker.Item key={t.id} label={t.name} value={t.id} />)}
          </Picker>
        </View>
      )}

      {testId && (
        <>
          <Text style={styles.label}>Type</Text>
          <View style={styles.pickerBox}>
            <Picker selectedValue={type} onValueChange={(v) => v && onSelectType(v)} style={styles.picker} dropdownIconColor="#6b7280">
              <Picker.Item label="Select type" value={null} color="#9ca3af" />
              {TYPE_OPTIONS.map(t => <Picker.Item key={t.value} label={t.label} value={t.value} />)}
            </Picker>
          </View>
        </>
      )}

      {type === 'general_info' && (
        <Text style={styles.muted}>General Info captures only the per-student remark — no subjects to select. Load Sheet to continue.</Text>
      )}

      {(type === 'scholastic' || type === 'co_scholastic') && (
        <>
          <View style={styles.subjectsHeader}>
            <Text style={styles.label}>Subjects</Text>
            {subjectOptions.length > 0 && (
              <TouchableOpacity onPress={toggleSelectAll}>
                <Text style={styles.selectAll}>{selectedSubjects.length === subjectOptions.length ? 'Clear All' : 'Select All'}</Text>
              </TouchableOpacity>
            )}
          </View>
          {subjectsLoading ? (
            <ActivityIndicator color="#2563eb" style={{ marginTop: 8 }} />
          ) : subjectOptions.length === 0 ? (
            <Text style={styles.muted}>No {type === 'scholastic' ? 'scholastic' : 'co-scholastic'} subjects assigned to you for this class/section/test.</Text>
          ) : (
            <View style={styles.chips}>
              {subjectOptions.map(opt => {
                const on = selectedSubjects.some(s => s.kind === opt.kind && s.id === opt.id)
                return (
                  <TouchableOpacity key={`${opt.kind}-${opt.id}`} style={[styles.chip, on && styles.chipOn]} onPress={() => toggleSubject(opt)} activeOpacity={0.7}>
                    <Text style={[styles.chipText, on && styles.chipTextOn]}>{opt.name}</Text>
                  </TouchableOpacity>
                )
              })}
            </View>
          )}
        </>
      )}

      {!!type && (
        <TouchableOpacity
          style={[styles.loadButton, !canSubmit && { opacity: 0.5 }]}
          onPress={loadGrid}
          disabled={!canSubmit || gridLoading}
        >
          {gridLoading ? <ActivityIndicator color="#fff" /> : <Text style={styles.loadButtonText}>Load Sheet</Text>}
        </TouchableOpacity>
      )}

      {grid && !gridLoading && (
        <View style={{ marginTop: 20 }}>
          <View style={styles.gridHeader}>
            <Text style={styles.sectionTitle}>{grid.students.length} student(s)</Text>
            <View style={styles.modeToggle}>
              {['view', 'edit'].map(m => (
                <TouchableOpacity key={m} onPress={() => setMode(m)} style={[styles.modeBtn, mode === m && styles.modeBtnOn]}>
                  <Text style={[styles.modeBtnText, mode === m && styles.modeBtnTextOn]}>{m === 'view' ? 'View' : 'Edit'}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {grid.students.length === 0 ? (
            <View style={styles.emptyCard}><Text style={styles.muted}>No active students found.</Text></View>
          ) : (
            grid.students.map(s => (
              <View key={s.student_id} style={styles.studentCard}>
                <Text style={styles.studentName}>{s.student_name}</Text>
                <Text style={styles.studentMeta}>Roll {s.roll_no || '—'} · {s.admission_no}</Text>

                {type === 'general_info' ? (
                  <View style={{ marginTop: 8 }}>
                    {mode === 'view' ? (
                      <Text style={styles.viewValue}>{remarkOptions.find(r => r.id === remarkCells[s.student_id])?.text || '—'}</Text>
                    ) : (
                      <View style={styles.chips}>
                        {remarkOptions.map(r => {
                          const on = remarkCells[s.student_id] === r.id
                          return (
                            <TouchableOpacity key={r.id} style={[styles.gradeChip, on && styles.gradeChipOn]} onPress={() => saveRemark(s.student_id, r.id)}>
                              <Text style={[styles.gradeChipText, on && styles.gradeChipTextOn]}>{r.text}</Text>
                            </TouchableOpacity>
                          )
                        })}
                      </View>
                    )}
                    {cellStatus[`${s.student_id}:remark`] === 'saving' && <ActivityIndicator size="small" color="#9ca3af" style={{ marginTop: 4 }} />}
                  </View>
                ) : (
                  grid.columns.map(col => {
                    const k = `${s.student_id}:${cellKey(col.kind, col.id)}`
                    const cell = cells[k] || {}
                    const st = cellStatus[k]
                    return (
                      <View key={`${col.kind}-${col.id}`} style={styles.colRow}>
                        <Text style={styles.colLabel}>{col.name}{col.max_marks != null ? ` (/${col.max_marks})` : ''}</Text>
                        <View style={styles.colValue}>
                          {mode === 'view' ? (
                            <Text style={styles.viewValue}>
                              {col.evaluation_mode === 'direct' ? (cell.grade || '—') : (cell.marks_obtained ?? '—')}
                            </Text>
                          ) : col.evaluation_mode === 'direct' ? (
                            <View style={styles.gradeChips}>
                              {grid.grades_direct.map(g => {
                                const on = cell.grade === g.grade_label
                                return (
                                  <TouchableOpacity
                                    key={g.id}
                                    style={[styles.gradeChip, on && styles.gradeChipOn]}
                                    onPress={() => { setCell(s.student_id, col.kind, col.id, 'grade', g.grade_label); saveCell(s.student_id, col.kind, col.id) }}
                                  >
                                    <Text style={[styles.gradeChipText, on && styles.gradeChipTextOn]}>{g.grade_label}</Text>
                                  </TouchableOpacity>
                                )
                              })}
                            </View>
                          ) : (
                            <TextInput
                              style={styles.marksInput}
                              keyboardType="numeric"
                              value={cell.marks_obtained != null ? String(cell.marks_obtained) : ''}
                              onChangeText={v => setCell(s.student_id, col.kind, col.id, 'marks_obtained', v)}
                              onBlur={() => saveCell(s.student_id, col.kind, col.id)}
                              placeholder="—"
                              placeholderTextColor="#9ca3af"
                            />
                          )}
                          {st === 'saving' && <ActivityIndicator size="small" color="#9ca3af" />}
                          {st === 'saved' && <Text style={styles.savedTick}>✓</Text>}
                          {st === 'error' && <Text style={styles.errorTick}>✕</Text>}
                        </View>
                      </View>
                    )
                  })
                )}
              </View>
            ))
          )}
        </View>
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
  label: { fontSize: 12, fontWeight: '700', color: '#374151', marginBottom: 8, marginTop: 14, textTransform: 'uppercase', letterSpacing: 0.3 },
  muted: { fontSize: 13, color: '#9ca3af' },
  error: { color: '#dc2626', fontSize: 13, marginTop: 4, marginBottom: 4 },
  pickerBox: {
    borderWidth: 1, borderColor: '#e5e7eb', borderRadius: 12, backgroundColor: '#fff',
    justifyContent: 'center', overflow: Platform.OS === 'web' ? 'visible' : 'hidden',
  },
  picker: Platform.select({
    web: {
      height: 46, paddingLeft: 14, paddingRight: 14, fontSize: 15, fontWeight: '600',
      color: '#111827', backgroundColor: 'transparent', border: 'none', width: '100%',
    },
    android: { height: 50, color: '#111827', paddingHorizontal: 8 },
    default: { height: 46, color: '#111827' },
  }),
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: '#e5e7eb', backgroundColor: '#fff' },
  chipOn: { backgroundColor: '#2563eb', borderColor: '#2563eb' },
  chipText: { fontSize: 13, color: '#374151', fontWeight: '600' },
  chipTextOn: { color: '#fff' },
  subjectsHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 14 },
  selectAll: { fontSize: 12, fontWeight: '700', color: '#2563eb' },
  loadButton: { backgroundColor: '#2563eb', borderRadius: 12, paddingVertical: 14, alignItems: 'center', marginTop: 18 },
  loadButtonText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  gridHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: '#111827' },
  modeToggle: { flexDirection: 'row', backgroundColor: '#fff', borderRadius: 10, padding: 3, borderWidth: 1, borderColor: '#e5e7eb' },
  modeBtn: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: 8 },
  modeBtnOn: { backgroundColor: '#2563eb' },
  modeBtnText: { fontSize: 12, fontWeight: '700', color: '#6b7280' },
  modeBtnTextOn: { color: '#fff' },
  emptyCard: { backgroundColor: '#fff', borderRadius: 14, padding: 18, alignItems: 'center' },
  emptyTitle: { fontSize: 17, fontWeight: '800', color: '#111827', marginBottom: 6 },
  studentCard: { backgroundColor: '#fff', borderRadius: 14, padding: 14, marginBottom: 10 },
  studentName: { fontSize: 14, fontWeight: '700', color: '#111827' },
  studentMeta: { fontSize: 11, color: '#6b7280', marginTop: 2, marginBottom: 6 },
  colRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 8, borderTopWidth: 1, borderTopColor: '#f3f4f6' },
  colLabel: { fontSize: 12, color: '#374151', fontWeight: '600', flex: 1 },
  colValue: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  viewValue: { fontSize: 14, color: '#111827', fontWeight: '600' },
  marksInput: { width: 64, borderWidth: 1, borderColor: '#e5e7eb', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8, fontSize: 14, textAlign: 'center', color: '#111827', backgroundColor: '#f9fafb' },
  gradeChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, maxWidth: 200, justifyContent: 'flex-end' },
  gradeChip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, borderWidth: 1, borderColor: '#e5e7eb', backgroundColor: '#fff' },
  gradeChipOn: { backgroundColor: '#2563eb', borderColor: '#2563eb' },
  gradeChipText: { fontSize: 12, color: '#374151', fontWeight: '700' },
  gradeChipTextOn: { color: '#fff' },
  savedTick: { color: '#16a34a', fontWeight: '800' },
  errorTick: { color: '#dc2626', fontWeight: '800' },
})
