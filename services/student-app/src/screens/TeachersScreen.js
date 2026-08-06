import React, { useEffect, useState, useCallback } from 'react'
import { View, Text, StyleSheet, ScrollView, ActivityIndicator, Image } from 'react-native'
import { studentApi } from '../api'

const AVATAR_COLORS = ['#16a34a', '#0369a1', '#7c3aed', '#dc2626', '#d97706', '#0d9488', '#db2777', '#4f46e5']
const colorFor = (name) => AVATAR_COLORS[(name || '').charCodeAt(0) % AVATAR_COLORS.length]
const initials = (name) => (name || '?').trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase()

// Class Teacher (this student's own, if their class has one assigned) +
// the full active teaching-staff directory — both server-scoped
// (MyTeachersView), read-only.
export default function TeachersScreen() {
  const [classTeacher, setClassTeacher] = useState(null)
  const [allTeachers, setAllTeachers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const { data } = await studentApi.teachers()
      setClassTeacher(data.class_teacher || null)
      setAllTeachers(data.all_teachers || [])
    } catch (e) {
      setError(e?.response?.data?.detail || 'Could not load teachers.')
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
      <Text style={styles.heading}>Teachers</Text>
      <Text style={styles.sub}>Your Class Teacher and the school's teaching staff</Text>

      {!!error && <Text style={styles.error}>{error}</Text>}

      <Text style={styles.sectionTitle}>Class Teacher</Text>
      {!classTeacher ? (
        <View style={styles.emptyCard}><Text style={styles.muted}>No Class Teacher has been assigned to your class yet.</Text></View>
      ) : (
        <View style={styles.classTeacherCard}>
          <TeacherAvatar t={classTeacher} size={64} />
          <View style={{ flex: 1 }}>
            <Text style={styles.ctName}>{classTeacher.name}</Text>
            <Text style={styles.ctDesignation}>{classTeacher.designation || 'Teacher'}{classTeacher.department ? ` · ${classTeacher.department}` : ''}</Text>
            {!!classTeacher.phone && <Text style={styles.ctContact}>📞 {classTeacher.phone}</Text>}
            {!!classTeacher.email && <Text style={styles.ctContact}>✉️ {classTeacher.email}</Text>}
          </View>
        </View>
      )}

      <Text style={[styles.sectionTitle, { marginTop: 20 }]}>All Teachers ({allTeachers.length})</Text>
      {allTeachers.length === 0 ? (
        <View style={styles.emptyCard}><Text style={styles.muted}>No teachers found.</Text></View>
      ) : (
        allTeachers.map(t => (
          <View key={t.id} style={styles.teacherRow}>
            <TeacherAvatar t={t} size={44} />
            <View style={{ flex: 1 }}>
              <Text style={styles.tName}>{t.name}</Text>
              <Text style={styles.tMeta}>{t.designation || 'Teacher'}{t.department ? ` · ${t.department}` : ''}</Text>
            </View>
          </View>
        ))
      )}
    </ScrollView>
  )
}

function TeacherAvatar({ t, size }) {
  const style = { width: size, height: size, borderRadius: size / 2 }
  if (t.photo) return <Image source={{ uri: t.photo }} style={style} />
  return (
    <View style={[style, styles.avatar, { backgroundColor: colorFor(t.name) }]}>
      <Text style={[styles.avatarText, { fontSize: size / 2.6 }]}>{initials(t.name)}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#f3f4f6' },
  heading: { fontSize: 22, fontWeight: '800', color: '#111827' },
  sub: { fontSize: 13, color: '#6b7280', marginTop: 4, marginBottom: 16 },
  error: { color: '#dc2626', fontSize: 13, marginBottom: 10 },
  muted: { fontSize: 13, color: '#9ca3af' },
  emptyCard: { backgroundColor: '#fff', borderRadius: 14, padding: 18, alignItems: 'center' },
  sectionTitle: { fontSize: 11, fontWeight: '800', color: '#9ca3af', textTransform: 'uppercase', marginBottom: 8 },

  classTeacherCard: {
    flexDirection: 'row', gap: 14, alignItems: 'center', backgroundColor: '#fff', borderRadius: 16, padding: 16,
    borderWidth: 1.5, borderColor: '#16a34a',
  },
  ctName: { fontSize: 15, fontWeight: '800', color: '#111827' },
  ctDesignation: { fontSize: 12, color: '#6b7280', marginTop: 2 },
  ctContact: { fontSize: 12, color: '#374151', marginTop: 4 },

  teacherRow: { flexDirection: 'row', gap: 12, alignItems: 'center', backgroundColor: '#fff', borderRadius: 12, padding: 12, marginBottom: 8 },
  tName: { fontSize: 13, fontWeight: '700', color: '#111827' },
  tMeta: { fontSize: 11, color: '#9ca3af', marginTop: 2 },

  avatar: { alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#fff', fontWeight: '800' },
})
