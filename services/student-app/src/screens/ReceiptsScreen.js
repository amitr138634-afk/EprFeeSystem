import React, { useEffect, useState, useCallback } from 'react'
import { View, Text, StyleSheet, ScrollView, ActivityIndicator, TouchableOpacity, Platform } from 'react-native'
import * as Print from 'expo-print'
import * as Sharing from 'expo-sharing'
import { studentApi } from '../api'
import { useAuth } from '../store/auth'

const inr = (v) => `₹${Number(v || 0).toLocaleString('en-IN')}`
const MONTH_LABELS = {
  apr: 'April', may: 'May', jun: 'June', jul: 'July', aug: 'August', sep: 'September',
  oct: 'October', nov: 'November', dec: 'December', jan: 'January', feb: 'February', mar: 'March',
}

const fmtDate = (d) => {
  if (!d) return '—'
  const p = String(d).split('-')
  return p.length === 3 ? `${p[2]}-${p[1]}-${p[0]}` : d
}

const escapeHtml = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))

// Mirrors the Fee Panel's own Fee Payment Receipt (ReceiptView.jsx) as
// closely as HTML/print allows.
function buildReceiptHtml(r, school) {
  const rows = (r.lines || []).map(l => `
    <tr><td style="padding:6px 8px;border:1px solid #d1d5db;">${escapeHtml(l.month_name)}</td>
        <td style="padding:6px 8px;border:1px solid #d1d5db;">${escapeHtml(l.head_name)}</td>
        <td style="padding:6px 8px;border:1px solid #d1d5db;text-align:right;">₹${l.amount.toLocaleString('en-IN')}</td></tr>
  `).join('')

  return `
    <html><body style="font-family:-apple-system,Helvetica,Arial,sans-serif;padding:24px;color:#111827;">
      <div style="max-width:520px;margin:0 auto;">
        <div style="text-align:center;border-bottom:2px solid #111827;padding-bottom:14px;margin-bottom:18px;">
          ${school?.logo ? `<img src="${school.logo}" style="height:48px;margin-bottom:6px;" />` : ''}
          <p style="margin:0;font-size:18px;font-weight:800;">${escapeHtml(school?.name || 'School')}</p>
          ${school?.address ? `<p style="margin:2px 0 0;font-size:11px;color:#6b7280;">${escapeHtml(school.address)}</p>` : ''}
          <div style="display:inline-block;margin-top:10px;padding:5px 16px;background:#111827;color:#fff;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:1px;border-radius:20px;">Fee Payment Receipt</div>
        </div>

        <table style="width:100%;font-size:13px;margin-bottom:16px;">
          <tr><td style="color:#9ca3af;padding:2px 0;">Receipt No:</td><td style="text-align:right;font-weight:700;">${escapeHtml(r.rec_no)}</td></tr>
          <tr><td style="color:#9ca3af;padding:2px 0;">Date:</td><td style="text-align:right;font-weight:700;">${escapeHtml(fmtDate(r.date))}</td></tr>
          <tr><td style="color:#9ca3af;padding:2px 0;">Admission No:</td><td style="text-align:right;font-weight:700;">${escapeHtml(r.admission_no)}</td></tr>
          <tr><td style="color:#9ca3af;padding:2px 0;">Class:</td><td style="text-align:right;font-weight:700;">${escapeHtml(r.class_name)}${r.section ? '-' + escapeHtml(r.section) : ''}</td></tr>
          <tr><td style="color:#9ca3af;padding:2px 0;">Student Name:</td><td style="text-align:right;font-weight:700;">${escapeHtml(r.student_name)}</td></tr>
          <tr><td style="color:#9ca3af;padding:2px 0;">Mode:</td><td style="text-align:right;font-weight:700;text-transform:uppercase;">${escapeHtml(r.mode)}</td></tr>
        </table>

        <table style="width:100%;border-collapse:collapse;font-size:13px;margin-bottom:16px;">
          <tr><th style="padding:6px 8px;border:1px solid #d1d5db;text-align:left;background:#f9fafb;">Month</th>
              <th style="padding:6px 8px;border:1px solid #d1d5db;text-align:left;background:#f9fafb;">Fee Head</th>
              <th style="padding:6px 8px;border:1px solid #d1d5db;text-align:right;background:#f9fafb;">Amount</th></tr>
          ${rows}
          <tr><td colspan="2" style="padding:8px;border:1px solid #d1d5db;font-weight:800;background:#f0fdf4;">Total Paid</td>
              <td style="padding:8px;border:1px solid #d1d5db;text-align:right;font-weight:800;background:#f0fdf4;color:#16a34a;">₹${r.total_amount.toLocaleString('en-IN')}</td></tr>
        </table>

        <div style="display:flex;justify-content:space-between;margin-top:40px;font-size:11px;color:#4b5563;">
          <div style="text-align:center;"><div style="border-top:1px solid #9ca3af;width:130px;padding-top:3px;">Received By</div></div>
          <div style="text-align:center;"><div style="border-top:1px solid #9ca3af;width:130px;padding-top:3px;">Authorized Signatory</div></div>
        </div>

        <p style="text-align:center;font-size:9px;color:#9ca3af;margin-top:20px;">System Generated Receipt</p>
      </div>
    </body></html>
  `
}

// Fee Payment receipts — one per rec_no, created automatically every time
// a payment is recorded (from the Fee Panel's Pay Fee, or from the app's own
// Pay Fee gateway) — both write to the same FeePaid rows this list reads.
export default function ReceiptsScreen() {
  const { student } = useAuth()
  const [receipts, setReceipts] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [downloadingId, setDownloadingId] = useState(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const { data } = await studentApi.myReceipts()
      setReceipts(data.results || data || [])
    } catch (e) {
      setError(e?.response?.data?.detail || 'Could not load your receipts.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  const onDownload = async (rec) => {
    setDownloadingId(rec.rec_no)
    setError('')
    try {
      const { data: detail } = await studentApi.receiptDetail(rec.rec_no)
      const html = buildReceiptHtml(detail, detail.school)
      if (Platform.OS === 'web') {
        const w = window.open('', '_blank')
        if (!w) throw new Error('popup-blocked')
        w.document.write(html)
        w.document.close()
        w.focus()
        w.print()
      } else {
        const { uri } = await Print.printToFileAsync({ html })
        if (await Sharing.isAvailableAsync()) {
          await Sharing.shareAsync(uri)
        }
      }
    } catch (e) {
      setError(e?.message === 'popup-blocked'
        ? 'Please allow pop-ups for this site to download the receipt.'
        : 'Could not download the receipt.')
    } finally {
      setDownloadingId(null)
    }
  }

  if (loading) {
    return <View style={styles.center}><ActivityIndicator size="large" color="#16a34a" /></View>
  }

  return (
    <ScrollView style={{ flex: 1, backgroundColor: '#f3f4f6' }} contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
      <Text style={styles.heading}>Receipts</Text>
      <Text style={styles.sub}>
        {student?.class_name ? `Class ${student.class_name}${student.section_name ? ' - ' + student.section_name : ''}` : 'Every fee payment receipt for you'}
      </Text>

      {!!error && <Text style={styles.error}>{error}</Text>}

      {receipts.length === 0 ? (
        <View style={styles.emptyCard}><Text style={styles.muted}>No fee payments recorded yet.</Text></View>
      ) : (
        receipts.map(r => (
          <View key={r.rec_no} style={styles.card}>
            <View style={styles.topRow}>
              <Text style={styles.recNo}>{r.rec_no}</Text>
              <Text style={styles.amount}>{inr(r.amount)}</Text>
            </View>
            <Text style={styles.meta}>
              {fmtDate(r.date)} · {r.months.map(m => MONTH_LABELS[m] || m).join(', ')} · {r.mode?.toUpperCase()}
            </Text>

            <TouchableOpacity
              style={[styles.downloadBtn, downloadingId === r.rec_no && { opacity: 0.7 }]}
              onPress={() => onDownload(r)}
              disabled={downloadingId === r.rec_no}
              activeOpacity={0.8}
            >
              {downloadingId === r.rec_no ? <ActivityIndicator color="#fff" size="small" /> : <Text style={styles.downloadBtnText}>⬇ Download Receipt</Text>}
            </TouchableOpacity>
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
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  recNo: { fontSize: 13, fontWeight: '700', color: '#111827' },
  amount: { fontSize: 15, fontWeight: '800', color: '#16a34a' },
  meta: { fontSize: 12, color: '#6b7280', marginTop: 6 },
  downloadBtn: { backgroundColor: '#16a34a', borderRadius: 10, paddingVertical: 10, alignItems: 'center', marginTop: 12 },
  downloadBtnText: { color: '#fff', fontSize: 13, fontWeight: '700' },
})
