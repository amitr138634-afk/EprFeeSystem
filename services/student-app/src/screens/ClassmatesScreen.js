import React, { useEffect, useState, useCallback } from 'react'
import { View, Text, StyleSheet, ScrollView, ActivityIndicator, Image } from 'react-native'
import { studentApi } from '../api'

const AVATAR_COLORS = ['#16a34a', '#0369a1', '#7c3aed', '#dc2626', '#d97706', '#0d9488', '#db2777', '#4f46e5']
const colorFor = (name) => AVATAR_COLORS[(name || '').charCodeAt(0) % AVATAR_COLORS.length]
const initials = (name) => (name || '?').trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase()

// Read-only directory of everyone in the logged-in student's own class +
// section — server-scoped (MyClassmatesView), nothing to pick here.
export default function ClassmatesScreen() {
  const [classmates, setClassmates] = useState([])
  const [classLabel, setClassLabel] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const { data } = await studentApi.classmates()
      setClassmates(data.classmates || [])
      setClassLabel(data.class_name ? `Class ${data.class_name}${data.section ? '-' + data.section : ''}` : '')
    } catch (e) {
      setError(e?.response?.data?.detail || 'Could not load classmates.')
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
      <Text style={styles.heading}>Classmates</Text>
      <Text style={styles.sub}>{classLabel || 'Everyone in your class'} · {classmates.length} student{classmates.length !== 1 ? 's' : ''}</Text>

      {!!error && <Text style={styles.error}>{error}</Text>}

      {classmates.length === 0 ? (
        <View style={styles.emptyCard}><Text style={styles.muted}>No classmates found yet.</Text></View>
      ) : (
        <View style={styles.grid}>
          {classmates.map(c => (
            <View key={c.id} style={[styles.card, c.is_me && styles.cardMe]}>
              {c.photo ? (
                <Image source={{ uri: c.photo }} style={styles.photo} />
              ) : (
                <View style={[styles.avatar, { backgroundColor: colorFor(c.student_name) }]}>
                  <Text style={styles.avatarText}>{initials(c.student_name)}</Text>
                </View>
              )}
              <Text style={styles.name} numberOfLines={1}>{c.student_name}</Text>
              <Text style={styles.roll}>Roll No: {c.roll_no || '—'}</Text>
              {c.is_me && <View style={styles.meBadge}><Text style={styles.meBadgeText}>You</Text></View>}
            </View>
          ))}
        </View>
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

  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, justifyContent: 'space-between' },
  card: {
    width: '47%', backgroundColor: '#fff', borderRadius: 16, padding: 14, alignItems: 'center',
    shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 1,
  },
  cardMe: { borderWidth: 1.5, borderColor: '#16a34a' },
  photo: { width: 64, height: 64, borderRadius: 32, marginBottom: 8 },
  avatar: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  avatarText: { color: '#fff', fontSize: 20, fontWeight: '800' },
  name: { fontSize: 13, fontWeight: '700', color: '#111827', textAlign: 'center' },
  roll: { fontSize: 11, color: '#9ca3af', marginTop: 3 },
  meBadge: { marginTop: 6, backgroundColor: '#f0fdf4', borderRadius: 20, paddingHorizontal: 10, paddingVertical: 2 },
  meBadgeText: { fontSize: 10, fontWeight: '700', color: '#16a34a' },
})
