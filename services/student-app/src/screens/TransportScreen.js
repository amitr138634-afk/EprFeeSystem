import React, { useEffect, useState, useCallback } from 'react'
import { View, Text, StyleSheet, ScrollView, ActivityIndicator } from 'react-native'
import { studentApi } from '../api'

const fmtDate = (d) => {
  if (!d) return '—'
  const p = String(d).split('-')
  return p.length === 3 ? `${p[2]}-${p[1]}-${p[0]}` : d
}
const fmtTime = (t) => {
  if (!t) return '—'
  const [h, m] = String(t).split(':')
  const hour = parseInt(h, 10)
  const ampm = hour >= 12 ? 'PM' : 'AM'
  const hour12 = hour % 12 || 12
  return `${hour12}:${m} ${ampm}`
}

// Read-only — shows the logged-in student's own active transport
// assignment (route/stop/vehicle/driver), if Apply Transport has ever been
// used for them (staff-only action, done from the Fee Panel).
export default function TransportScreen() {
  const [transport, setTransport] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const { data } = await studentApi.transport()
      setTransport(data.transport || null)
    } catch (e) {
      setError(e?.response?.data?.detail || 'Could not load transport details.')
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
      <Text style={styles.heading}>Transport</Text>
      <Text style={styles.sub}>Your school transport assignment</Text>

      {!!error && <Text style={styles.error}>{error}</Text>}

      {!transport ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyIcon}>🚌</Text>
          <Text style={styles.muted}>No transport is assigned to you yet.</Text>
        </View>
      ) : (
        <View style={styles.card}>
          <View style={styles.top}>
            <Text style={styles.routeIcon}>🚌</Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.routeName}>{transport.route_name}</Text>
              <Text style={styles.routeCode}>Route Code: {transport.route_code || '—'}</Text>
            </View>
          </View>

          <View style={styles.divider} />

          <Row label="Pickup Stop" value={transport.stop_name} />
          <Row label="Pickup Time" value={fmtTime(transport.pickup_time)} />
          <Row label="Drop Time" value={fmtTime(transport.drop_time)} />
          <Row label="Monthly Fee" value={`₹${Number(transport.monthly_fee || 0).toLocaleString('en-IN')}`} highlight />
          <Row label="Since" value={fmtDate(transport.start_date)} />

          <View style={styles.divider} />

          <Text style={styles.sectionTitle}>Vehicle & Driver</Text>
          <Row label="Bus No" value={transport.vehicle_no} />
          <Row label="Vehicle Type" value={transport.vehicle_type} />
          <Row label="Driver" value={transport.driver_name} />
          <Row label="Driver Contact" value={transport.driver_phone} />
        </View>
      )}
    </ScrollView>
  )
}

function Row({ label, value, highlight }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={[styles.rowValue, highlight && styles.rowValueHighlight]}>{value || '—'}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#f3f4f6' },
  heading: { fontSize: 22, fontWeight: '800', color: '#111827' },
  sub: { fontSize: 13, color: '#6b7280', marginTop: 4, marginBottom: 16 },
  error: { color: '#dc2626', fontSize: 13, marginBottom: 10 },
  muted: { fontSize: 13, color: '#9ca3af', marginTop: 6 },
  emptyCard: { backgroundColor: '#fff', borderRadius: 14, padding: 30, alignItems: 'center' },
  emptyIcon: { fontSize: 34 },

  card: { backgroundColor: '#fff', borderRadius: 16, padding: 16 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  routeIcon: { fontSize: 30 },
  routeName: { fontSize: 16, fontWeight: '800', color: '#111827' },
  routeCode: { fontSize: 12, color: '#9ca3af', marginTop: 2 },
  divider: { height: 1, backgroundColor: '#f3f4f6', marginVertical: 12 },
  sectionTitle: { fontSize: 11, fontWeight: '800', color: '#9ca3af', textTransform: 'uppercase', marginBottom: 6 },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 5 },
  rowLabel: { fontSize: 13, color: '#6b7280' },
  rowValue: { fontSize: 13, fontWeight: '700', color: '#111827' },
  rowValueHighlight: { color: '#16a34a' },
})
