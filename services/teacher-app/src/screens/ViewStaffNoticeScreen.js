import React, { useEffect, useState, useCallback } from 'react'
import { View, Text, StyleSheet, ScrollView, ActivityIndicator, Image } from 'react-native'
import { teacherApi } from '../api'
import { useAuth } from '../store/auth'

const isImageUrl = (url) => !!url && /\.(png|jpe?g|gif|webp|bmp)$/i.test(url)
const fmtDate = (d) => {
  if (!d) return '—'
  const p = String(d).split('-')
  return p.length === 3 ? `${p[2]}-${p[1]}-${p[0]}` : d
}

// View-only — Staff Notices are posted from the Admin Panel. The backend
// already narrows the list to this teacher's own department (+ any "All
// Departments" broadcast), so nothing else needs filtering here.
export default function ViewStaffNoticeScreen() {
  const { teacher } = useAuth()
  const [notices, setNotices] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const { data } = await teacherApi.staffNotices()
      setNotices(data.results || data || [])
    } catch (e) {
      setError(e?.response?.data?.detail || 'Could not load notices.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  if (loading) {
    return <View style={styles.center}><ActivityIndicator size="large" color="#2563eb" /></View>
  }

  return (
    <ScrollView style={{ flex: 1, backgroundColor: '#f3f4f6' }} contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
      <Text style={styles.heading}>Staff Notice</Text>
      <Text style={styles.sub}>
        {teacher?.department_name ? `For ${teacher.department_name} & school-wide notices` : 'School-wide notices'}
      </Text>

      {!!error && <Text style={styles.error}>{error}</Text>}

      {notices.length === 0 ? (
        <View style={styles.emptyCard}><Text style={styles.muted}>No notices posted yet.</Text></View>
      ) : (
        notices.map(n => (
          <View key={n.id} style={styles.noticeCard}>
            <View style={styles.noticeTop}>
              <Text style={styles.noticeHeading}>{n.heading}</Text>
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{n.department_display || 'All Departments'}</Text>
              </View>
            </View>
            <Text style={styles.noticeMeta}>{fmtDate(n.notice_date)}</Text>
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
  noticeTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 },
  noticeHeading: { fontSize: 14, fontWeight: '700', color: '#111827', flex: 1 },
  badge: { backgroundColor: '#eff6ff', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  badgeText: { fontSize: 10, fontWeight: '700', color: '#1d4ed8' },
  noticeMeta: { fontSize: 11, color: '#9ca3af', marginTop: 4 },
  noticeMsg: { fontSize: 13, color: '#374151', marginTop: 8 },
  noticeLink: { fontSize: 12, color: '#2563eb', marginTop: 8 },
  filePreview: { width: '100%', height: 140, borderRadius: 10, marginTop: 8, backgroundColor: '#f3f4f6' },
})
