import React, { useEffect, useState, useCallback } from 'react'
import { View, Text, StyleSheet, ScrollView, ActivityIndicator, Image, Linking, TouchableOpacity } from 'react-native'
import { studentAcademicsApi } from '../adminApi'
import { useAuth } from '../store/auth'

const isImageUrl = (url) => !!url && /\.(png|jpe?g|gif|webp|bmp)$/i.test(url)
const fmtDate = (d) => {
  if (!d) return '—'
  const p = String(d).split('-')
  return p.length === 3 ? `${p[2]}-${p[1]}-${p[0]}` : d
}

// View-only — homework is assigned from the Admin Panel (Create Homework)
// or the Teacher App, by subject. The backend filters straight off the
// logged-in student's own stu_id, no class/section matching needed here.
export default function ViewHomeworkScreen() {
  const { student } = useAuth()
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const { data } = await studentAcademicsApi.myHomework()
      setItems(data.results || data || [])
    } catch (e) {
      setError(e?.response?.data?.detail || 'Could not load homework.')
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
      <Text style={styles.heading}>Homework</Text>
      <Text style={styles.sub}>
        {student?.class_name ? `For Class ${student.class_name}${student.section_name ? ' - ' + student.section_name : ''}` : 'Your assigned homework'}
      </Text>

      {!!error && <Text style={styles.error}>{error}</Text>}

      {items.length === 0 ? (
        <View style={styles.emptyCard}><Text style={styles.muted}>No homework assigned yet.</Text></View>
      ) : (
        items.map(h => (
          <View key={h.id} style={styles.card}>
            <View style={styles.topRow}>
              <Text style={styles.subject}>{h.subject}</Text>
              <Text style={styles.date}>{fmtDate(h.homework_date)}</Text>
            </View>
            {!!h.description && <Text style={styles.desc}>{h.description}</Text>}
            {isImageUrl(h.file_url) ? (
              <Image source={{ uri: h.file_url }} style={styles.filePreview} resizeMode="cover" />
            ) : !!h.file_url && (
              <TouchableOpacity onPress={() => Linking.openURL(h.file_url)}>
                <Text style={styles.link}>📎 Attached file</Text>
              </TouchableOpacity>
            )}
            {!!h.link && (
              <TouchableOpacity onPress={() => Linking.openURL(h.link)}>
                <Text style={styles.link}>🔗 Open link</Text>
              </TouchableOpacity>
            )}
          </View>
        ))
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
  emptyCard: { backgroundColor: '#fff', borderRadius: 14, padding: 18, alignItems: 'center' },
  card: { backgroundColor: '#fff', borderRadius: 14, padding: 14, marginBottom: 10 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  subject: { fontSize: 14, fontWeight: '700', color: '#111827' },
  date: { fontSize: 11, color: '#9ca3af' },
  desc: { fontSize: 13, color: '#374151', marginTop: 8 },
  link: { fontSize: 12, color: '#16a34a', marginTop: 8 },
  filePreview: { width: '100%', height: 140, borderRadius: 10, marginTop: 8, backgroundColor: '#f3f4f6' },
})
