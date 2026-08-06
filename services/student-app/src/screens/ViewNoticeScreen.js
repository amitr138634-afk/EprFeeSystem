import React, { useEffect, useState, useCallback } from 'react'
import { View, Text, StyleSheet, ScrollView, ActivityIndicator, Image } from 'react-native'
import { studentAcademicsApi } from '../adminApi'
import { useAuth } from '../store/auth'

const isImageUrl = (url) => !!url && /\.(png|jpe?g|gif|webp|bmp)$/i.test(url)
const fmtDate = (d) => {
  if (!d) return '—'
  const p = String(d).split('-')
  return p.length === 3 ? `${p[2]}-${p[1]}-${p[0]}` : d
}

// View-only — notices are posted from the Admin Panel (Student Notice page)
// or the Teacher App (by the student's Class Teacher) — same StudentNotice
// records either origin writes to. The backend already narrows the list to
// this student's own class + section (+ any whole-class broadcast).
export default function ViewNoticeScreen() {
  const { student } = useAuth()
  const [notices, setNotices] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const { data } = await studentAcademicsApi.myNotices()
      setNotices(data.results || data || [])
    } catch (e) {
      setError(e?.response?.data?.detail || 'Could not load notices.')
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
      <Text style={styles.heading}>Notices</Text>
      <Text style={styles.sub}>
        {student?.class_name ? `For Class ${student.class_name}${student.section_name ? ' - ' + student.section_name : ''}` : 'Your class notices'}
      </Text>

      {!!error && <Text style={styles.error}>{error}</Text>}

      {notices.length === 0 ? (
        <View style={styles.emptyCard}><Text style={styles.muted}>No notices posted yet.</Text></View>
      ) : (
        notices.map(n => (
          <View key={n.id} style={styles.noticeCard}>
            <Text style={styles.noticeHeading}>{n.heading}</Text>
            <Text style={styles.noticeMeta}>
              {fmtDate(n.notice_date)}{!n.section_display ? ' · Whole Class' : ''}
            </Text>
            {!!n.message && <Text style={styles.noticeMsg}>{n.message}</Text>}
            {isImageUrl(n.attachment_url) ? (
              <Image source={{ uri: n.attachment_url }} style={styles.filePreview} resizeMode="cover" />
            ) : !!n.attachment_url && <Text style={styles.noticeLink}>📎 Attached file</Text>}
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
  noticeCard: { backgroundColor: '#fff', borderRadius: 14, padding: 14, marginBottom: 10 },
  noticeHeading: { fontSize: 14, fontWeight: '700', color: '#111827' },
  noticeMeta: { fontSize: 11, color: '#9ca3af', marginTop: 4 },
  noticeMsg: { fontSize: 13, color: '#374151', marginTop: 8 },
  noticeLink: { fontSize: 12, color: '#16a34a', marginTop: 8 },
  filePreview: { width: '100%', height: 140, borderRadius: 10, marginTop: 8, backgroundColor: '#f3f4f6' },
})
