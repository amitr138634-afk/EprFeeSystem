import React, { useEffect, useState, useCallback, useMemo } from 'react'
import { View, Text, StyleSheet, ScrollView, ActivityIndicator, TouchableOpacity, Platform } from 'react-native'
import { studentApi } from '../api'
import { useAuth } from '../store/auth'

const inr = (v) => `₹${Number(v || 0).toLocaleString('en-IN')}`

const MONTHS = [
  { v: 'apr', l: 'Apr' }, { v: 'may', l: 'May' }, { v: 'jun', l: 'Jun' }, { v: 'jul', l: 'Jul' },
  { v: 'aug', l: 'Aug' }, { v: 'sep', l: 'Sep' }, { v: 'oct', l: 'Oct' }, { v: 'nov', l: 'Nov' },
  { v: 'dec', l: 'Dec' }, { v: 'jan', l: 'Jan' }, { v: 'feb', l: 'Feb' }, { v: 'mar', l: 'Mar' },
]

function loadRazorpayScript() {
  return new Promise(resolve => {
    if (Platform.OS !== 'web') { resolve(false); return }
    if (window.Razorpay) { resolve(true); return }
    const s = document.createElement('script')
    s.src = 'https://checkout.razorpay.com/v1/checkout.js'
    s.onload = () => resolve(true)
    s.onerror = () => resolve(false)
    document.body.appendChild(s)
  })
}

// Pay Fee — mirrors the Fee Panel's Online Payment concept (OnlinePaymentModal.jsx):
// a month multi-select (only the student is fixed — this token already IS
// one student, so there's no student-search step), a head-wise breakdown
// for whichever months are ticked, then one Deposit Fee button opens the
// same Razorpay gateway for exactly that amount.
export default function PayFeeScreen() {
  const { student } = useAuth()
  const [summary, setSummary] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [paying, setPaying] = useState(false)
  const [selectedMonths, setSelectedMonths] = useState([])

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const { data } = await studentApi.myFeeSummary()
      setSummary(data)
    } catch (e) {
      setError(e?.response?.data?.detail || 'Could not load your fee details.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  const heads = summary?.fee_structure?.filter(h => h.head_number >= 0) || []  // negative = transport sentinel

  // Only months where at least one head still has a balance are selectable
  // — same "structure months" filtering the Fee Panel's Pay Fee page uses.
  const monthsWithDue = useMemo(() => {
    const set = new Set()
    for (const h of heads) {
      for (const m of h.months || []) {
        if (parseFloat(m.balance || 0) > 0) set.add(m.month)
      }
    }
    return set
  }, [heads])

  const toggleMonth = (m) => {
    if (!monthsWithDue.has(m)) return
    setSelectedMonths(prev => prev.includes(m) ? prev.filter(x => x !== m) : [...prev, m])
  }

  // Head-wise total for just the ticked months, plus the create-order
  // payload shape RazorpayCreateOrderView expects (heads_by_month).
  const { headRows, heads_by_month, totalSelected } = useMemo(() => {
    const rows = []
    const hbm = {}
    let total = 0
    for (const h of heads) {
      let headTotal = 0
      for (const m of h.months || []) {
        if (!selectedMonths.includes(m.month)) continue
        const balance = parseFloat(m.balance || 0)
        if (balance <= 0) continue
        headTotal += balance
        if (!hbm[m.month]) hbm[m.month] = {}
        hbm[m.month][h.head_number] = balance
      }
      if (headTotal > 0) rows.push({ head_number: h.head_number, head_name: h.head_name, amount: headTotal })
      total += headTotal
    }
    return { headRows: rows, heads_by_month: hbm, totalSelected: total }
  }, [heads, selectedMonths])

  const payNow = async () => {
    if (selectedMonths.length === 0 || totalSelected <= 0) return

    if (Platform.OS !== 'web') {
      setError('Online payment from the app is coming soon — please use the school office or the Fee Panel website for now.')
      return
    }

    setPaying(true)
    setError('')
    try {
      const loaded = await loadRazorpayScript()
      if (!loaded) throw new Error('Failed to load the payment gateway. Check your connection and try again.')

      const { data: order } = await studentApi.createFeeOrder({ months: selectedMonths, heads_by_month })

      const options = {
        key: order.key_id,
        amount: order.amount,
        currency: order.currency,
        name: 'School Fee Payment',
        description: `Fee for ${selectedMonths.map(m => MONTHS.find(x => x.v === m)?.l).join(', ')}`,
        order_id: order.order_id,
        prefill: { name: order.student_name },
        theme: { color: '#16a34a' },
        handler: async (response) => {
          try {
            await studentApi.verifyFeePayment({
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            })
            setSelectedMonths([])
            await load()
          } catch (e) {
            setError(e?.response?.data?.detail || 'Payment verification failed.')
          } finally {
            setPaying(false)
          }
        },
        modal: { ondismiss: () => setPaying(false) },
      }
      const rzp = new window.Razorpay(options)
      rzp.on('payment.failed', () => { setError('Payment failed. Please try again.'); setPaying(false) })
      rzp.open()
    } catch (e) {
      setError(e?.response?.data?.detail || e.message || 'Could not start payment.')
      setPaying(false)
    }
  }

  if (loading) {
    return <View style={styles.center}><ActivityIndicator size="large" color="#16a34a" /></View>
  }

  const totalBalance = summary?.total_balance || 0

  return (
    <ScrollView style={{ flex: 1, backgroundColor: '#f3f4f6' }} contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
      <Text style={styles.heading}>Pay Fee</Text>
      <Text style={styles.sub}>
        {student?.class_name ? `Class ${student.class_name}${student.section_name ? ' - ' + student.section_name : ''} · Session ${summary?.session || ''}` : 'Your fee summary'}
      </Text>

      {!!error && <Text style={styles.error}>{error}</Text>}

      {!summary?.has_fee_structure ? (
        <View style={styles.emptyCard}><Text style={styles.muted}>No fee structure has been assigned to your class yet.</Text></View>
      ) : (
        <>
          <View style={styles.statRow}>
            <View style={styles.statCard}>
              <Text style={styles.statLabel}>Total Due</Text>
              <Text style={styles.statValue}>{inr(summary.total_due)}</Text>
            </View>
            <View style={styles.statCard}>
              <Text style={styles.statLabel}>Paid</Text>
              <Text style={[styles.statValue, { color: '#16a34a' }]}>{inr(summary.total_paid)}</Text>
            </View>
            <View style={styles.statCard}>
              <Text style={styles.statLabel}>Balance</Text>
              <Text style={[styles.statValue, { color: totalBalance > 0 ? '#dc2626' : '#16a34a' }]}>{inr(totalBalance)}</Text>
            </View>
          </View>

          <Text style={styles.sectionTitle}>Select Month(s)</Text>
          <View style={styles.monthGrid}>
            {MONTHS.map(m => {
              const enabled = monthsWithDue.has(m.v)
              const active = selectedMonths.includes(m.v)
              return (
                <TouchableOpacity
                  key={m.v}
                  onPress={() => toggleMonth(m.v)}
                  disabled={!enabled}
                  activeOpacity={0.8}
                  style={[styles.monthPill, active && styles.monthPillActive, !enabled && styles.monthPillDisabled]}
                >
                  <Text style={[styles.monthPillText, active && styles.monthPillTextActive, !enabled && styles.monthPillTextDisabled]}>{m.l}</Text>
                </TouchableOpacity>
              )
            })}
          </View>
          <Text style={styles.hint}>Tick one or more months to pay together in a single online payment.</Text>

          {selectedMonths.length > 0 && (
            <>
              <Text style={styles.sectionTitle}>Fee Heads</Text>
              {headRows.length === 0 ? (
                <View style={styles.emptyCard}><Text style={styles.muted}>No pending dues for the selected month(s).</Text></View>
              ) : (
                headRows.map(h => (
                  <View key={h.head_number} style={styles.headCard}>
                    <Text style={styles.headName}>{h.head_name}</Text>
                    <View style={styles.dueBadge}><Text style={styles.dueBadgeText}>{inr(h.amount)}</Text></View>
                  </View>
                ))
              )}
            </>
          )}

          <TouchableOpacity
            style={[styles.payBtn, (selectedMonths.length === 0 || totalSelected <= 0 || paying) && styles.payBtnDisabled]}
            onPress={payNow}
            disabled={selectedMonths.length === 0 || totalSelected <= 0 || paying}
            activeOpacity={0.85}
          >
            {paying ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.payBtnText}>💳 Deposit Fee{totalSelected > 0 ? ` — ${inr(totalSelected)}` : ''}</Text>
            )}
          </TouchableOpacity>
        </>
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

  statRow: { flexDirection: 'row', gap: 10, marginBottom: 20 },
  statCard: { flex: 1, backgroundColor: '#fff', borderRadius: 14, padding: 12, shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 1 },
  statLabel: { fontSize: 10, fontWeight: '700', color: '#9ca3af', textTransform: 'uppercase', letterSpacing: 0.3 },
  statValue: { fontSize: 15, fontWeight: '800', color: '#111827', marginTop: 4 },

  sectionTitle: { fontSize: 13, fontWeight: '800', color: '#374151', marginBottom: 10, marginTop: 4, textTransform: 'uppercase', letterSpacing: 0.4 },
  hint: { fontSize: 11, color: '#9ca3af', marginTop: 8, marginBottom: 16 },

  monthGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  monthPill: { width: '22%', paddingVertical: 9, borderRadius: 10, borderWidth: 1, borderColor: '#e5e7eb', backgroundColor: '#fff', alignItems: 'center' },
  monthPillActive: { backgroundColor: '#16a34a', borderColor: '#16a34a' },
  monthPillDisabled: { backgroundColor: '#f3f4f6', borderColor: '#f3f4f6' },
  monthPillText: { fontSize: 12, fontWeight: '700', color: '#374151' },
  monthPillTextActive: { color: '#fff' },
  monthPillTextDisabled: { color: '#d1d5db' },

  headCard: { backgroundColor: '#fff', borderRadius: 14, padding: 14, marginBottom: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  headName: { fontSize: 14, fontWeight: '700', color: '#111827', flexShrink: 1, paddingRight: 8 },
  dueBadge: { backgroundColor: '#f0fdf4', paddingHorizontal: 10, paddingVertical: 3, borderRadius: 20 },
  dueBadgeText: { fontSize: 12, fontWeight: '700', color: '#16a34a' },

  payBtn: { backgroundColor: '#16a34a', borderRadius: 14, paddingVertical: 16, alignItems: 'center', marginTop: 16, shadowColor: '#16a34a', shadowOpacity: 0.3, shadowRadius: 8, shadowOffset: { width: 0, height: 4 }, elevation: 3 },
  payBtnDisabled: { backgroundColor: '#9ca3af', shadowOpacity: 0 },
  payBtnText: { color: '#fff', fontSize: 16, fontWeight: '800' },
})
