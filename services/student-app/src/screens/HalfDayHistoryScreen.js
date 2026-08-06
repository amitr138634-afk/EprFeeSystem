import React, { useEffect, useState, useCallback } from 'react'
import { View, Text, StyleSheet, ScrollView, ActivityIndicator, TouchableOpacity, Platform } from 'react-native'
import * as Print from 'expo-print'
import * as Sharing from 'expo-sharing'
import { studentApi } from '../api'
import { useAuth } from '../store/auth'

const STATUS_COLOR = { pending: '#d97706', approved: '#16a34a', rejected: '#dc2626' }
const STATUS_BG = { pending: '#fffbeb', approved: '#f0fdf4', rejected: '#fef2f2' }
const STATUS_LABEL = { pending: 'Pending', approved: 'Approved', rejected: 'Rejected' }
const RETURN_COLOR = { returned: '#16a34a', not_returned: '#d97706' }
const RETURN_BG = { returned: '#f0fdf4', not_returned: '#fffbeb' }
const RETURN_LABEL = { returned: 'Returned', not_returned: 'Not Returned' }
const TAKEN_BY_LABEL = { father: 'Father', mother: 'Mother', guardian: 'Guardian', other: 'Other' }
const SOURCE_LABEL = { self: 'My Request', staff: 'Logged by School' }
const SOURCE_COLOR = { self: '#7c3aed', staff: '#0891b2' }
const SOURCE_BG = { self: '#f5f3ff', staff: '#ecfeff' }

const fmtDate = (d) => {
  if (!d) return '—'
  const p = String(d).split('-')
  return p.length === 3 ? `${p[2]}-${p[1]}-${p[0]}` : d
}

const fmtTime = (t) => {
  if (!t) return null
  const [h, m] = String(t).split(':')
  const hour = parseInt(h, 10)
  const ampm = hour >= 12 ? 'PM' : 'AM'
  const hour12 = hour % 12 || 12
  return `${hour12}:${m} ${ampm}`
}

const escapeHtml = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))

// Mirrors the Fee Panel's own Half Day Permission Slip (HalfDaySlip.jsx) as
// closely as HTML/print allows — a "pass" the student can show at the gate.
// Only offered for entries that actually authorize leaving early: staff
// gate-log records (already happened/confirmed) or self-requests that have
// been approved — never a pending/rejected request.
function buildHalfDayPassHtml(entry, school) {
  const slipNo = `HD-${entry.id}`
  return `
    <html><body style="font-family:-apple-system,Helvetica,Arial,sans-serif;padding:24px;color:#111827;">
      <div style="max-width:520px;margin:0 auto;">
        <div style="text-align:center;border-bottom:2px solid #111827;padding-bottom:14px;margin-bottom:18px;">
          ${school?.logo ? `<img src="${school.logo}" style="height:48px;margin-bottom:6px;" />` : ''}
          <p style="margin:0;font-size:18px;font-weight:800;">${escapeHtml(school?.name || 'School')}</p>
          ${school?.address ? `<p style="margin:2px 0 0;font-size:11px;color:#6b7280;">${escapeHtml(school.address)}</p>` : ''}
          <div style="display:inline-block;margin-top:10px;padding:5px 16px;background:#111827;color:#fff;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:1px;border-radius:20px;">Half Day Permission Slip</div>
        </div>

        <table style="width:100%;font-size:13px;margin-bottom:16px;">
          <tr><td style="color:#9ca3af;padding:2px 0;">Slip No:</td><td style="text-align:right;font-weight:700;">${escapeHtml(slipNo)}</td></tr>
          <tr><td style="color:#9ca3af;padding:2px 0;">Date:</td><td style="text-align:right;font-weight:700;">${escapeHtml(fmtDate(entry.date))}${fmtTime(entry.time) ? ' · ' + escapeHtml(fmtTime(entry.time)) : ''}</td></tr>
          <tr><td style="color:#9ca3af;padding:2px 0;">Admission No:</td><td style="text-align:right;font-weight:700;">${escapeHtml(entry.admission_no)}</td></tr>
          <tr><td style="color:#9ca3af;padding:2px 0;">Class:</td><td style="text-align:right;font-weight:700;">${escapeHtml(entry.class_name)}${entry.section_name ? '-' + escapeHtml(entry.section_name) : ''}</td></tr>
          <tr><td style="color:#9ca3af;padding:2px 0;">Student Name:</td><td style="text-align:right;font-weight:700;">${escapeHtml(entry.student_name)}</td></tr>
        </table>

        <div style="background:#f9fafb;border-radius:10px;padding:12px 14px;margin-bottom:16px;">
          <p style="margin:0 0 6px;font-size:10px;font-weight:800;text-transform:uppercase;letter-spacing:0.5px;color:#9ca3af;">Parent / Guardian Details</p>
          <table style="width:100%;font-size:13px;">
            <tr><td style="color:#9ca3af;padding:2px 0;">Taken By:</td><td style="text-align:right;font-weight:700;">${escapeHtml(TAKEN_BY_LABEL[entry.taken_by] || entry.taken_by)}</td></tr>
            <tr><td style="color:#9ca3af;padding:2px 0;">Name:</td><td style="text-align:right;font-weight:700;">${escapeHtml(entry.person_name)}</td></tr>
            <tr><td style="color:#9ca3af;padding:2px 0;">Mobile:</td><td style="text-align:right;font-weight:700;">${escapeHtml(entry.mobile)}</td></tr>
            ${entry.taken_by === 'other' && entry.relation ? `<tr><td style="color:#9ca3af;padding:2px 0;">Relation:</td><td style="text-align:right;font-weight:700;">${escapeHtml(entry.relation)}</td></tr>` : ''}
          </table>
        </div>

        <div style="margin-bottom:16px;">
          <p style="margin:0 0 4px;font-size:12px;color:#9ca3af;">Reason</p>
          <p style="margin:0;font-size:13px;">${escapeHtml(entry.reason)}</p>
        </div>

        <div style="display:flex;justify-content:space-between;margin-top:40px;font-size:11px;color:#4b5563;">
          <div style="text-align:center;"><div style="border-top:1px solid #9ca3af;width:130px;padding-top:3px;">Parent / Guardian Signature</div></div>
          <div style="text-align:center;"><div style="border-top:1px solid #9ca3af;width:130px;padding-top:3px;">Authorized Signatory</div></div>
        </div>

        <p style="text-align:center;font-size:9px;color:#9ca3af;margin-top:20px;">System Generated Slip</p>
      </div>
    </body></html>
  `
}

// Merged view of Half Day entries from BOTH sources — requests the student
// submitted themselves (Apply Half Day) and gate-pickup records front desk
// staff logged directly in the Fee Panel — so whichever side an entry was
// created from, it always shows up here. Read-only; see
// StudentHalfDayHistoryView on the backend for how the two are merged.
export default function HalfDayHistoryScreen() {
  const { student } = useAuth()
  const [rows, setRows] = useState([])
  const [school, setSchool] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [downloadingId, setDownloadingId] = useState(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const { data } = await studentApi.myHalfDayHistory()
      setRows(data.rows || data.results || data || [])
      setSchool(data.school || null)
    } catch (e) {
      setError(e?.response?.data?.detail || 'Could not load half day history.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  const canDownload = (r) => r.source === 'staff' || r.status === 'approved'

  const onDownload = async (entry) => {
    setDownloadingId(entry.id)
    setError('')
    try {
      const html = buildHalfDayPassHtml(entry, school)
      if (Platform.OS === 'web') {
        // expo-print's web implementation ignores `html` and just calls
        // window.print() on the current page — open the pass in its own tab
        // and print that instead, same approach as ViewAdmitCardScreen.js.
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
        ? 'Please allow pop-ups for this site to download the pass.'
        : 'Could not download the pass.')
    } finally {
      setDownloadingId(null)
    }
  }

  if (loading) {
    return <View style={styles.center}><ActivityIndicator size="large" color="#16a34a" /></View>
  }

  return (
    <ScrollView style={{ flex: 1, backgroundColor: '#f3f4f6' }} contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
      <Text style={styles.heading}>Half Day History</Text>
      <Text style={styles.sub}>
        {student?.class_name ? `Class ${student.class_name}${student.section_name ? ' - ' + student.section_name : ''}` : 'Every half day entry for you'}
      </Text>

      {!!error && <Text style={styles.error}>{error}</Text>}

      {rows.length === 0 ? (
        <View style={styles.emptyCard}><Text style={styles.muted}>No half day entries yet.</Text></View>
      ) : (
        rows.map(r => (
          <View key={r.id} style={styles.card}>
            <View style={styles.topRow}>
              <View style={[styles.badge, { backgroundColor: SOURCE_BG[r.source] }]}>
                <Text style={[styles.badgeText, { color: SOURCE_COLOR[r.source] }]}>{SOURCE_LABEL[r.source] || r.source}</Text>
              </View>
              {r.status && (
                <View style={[styles.badge, { backgroundColor: STATUS_BG[r.status] }]}>
                  <Text style={[styles.badgeText, { color: STATUS_COLOR[r.status] }]}>{STATUS_LABEL[r.status] || r.status}</Text>
                </View>
              )}
              {r.return_status && (
                <View style={[styles.badge, { backgroundColor: RETURN_BG[r.return_status] }]}>
                  <Text style={[styles.badgeText, { color: RETURN_COLOR[r.return_status] }]}>{RETURN_LABEL[r.return_status] || r.return_status}</Text>
                </View>
              )}
            </View>

            <Text style={styles.date}>
              {fmtDate(r.date)}{fmtTime(r.time) ? ` · ${fmtTime(r.time)}` : ''}
            </Text>

            {!!r.person_name && (
              <Text style={styles.pickup}>
                Picked up by {TAKEN_BY_LABEL[r.taken_by] || r.taken_by}{r.taken_by === 'other' && r.relation ? ` (${r.relation})` : ''}: {r.person_name}{r.mobile ? ` · ${r.mobile}` : ''}
              </Text>
            )}

            <Text style={styles.reason}>{r.reason}</Text>
            {!!r.remarks && <Text style={styles.remarks}>{r.remarks}</Text>}
            {!!r.review_remarks && (
              <Text style={styles.remarks}>
                {r.reviewed_by_name ? `${r.reviewed_by_name}: ` : ''}{r.review_remarks}
              </Text>
            )}

            {canDownload(r) && (
              <TouchableOpacity
                style={[styles.downloadBtn, downloadingId === r.id && { opacity: 0.7 }]}
                onPress={() => onDownload(r)}
                disabled={downloadingId === r.id}
                activeOpacity={0.8}
              >
                {downloadingId === r.id ? <ActivityIndicator color="#fff" size="small" /> : <Text style={styles.downloadBtnText}>⬇ Download Pass</Text>}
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
  topRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 8 },
  badge: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 20 },
  badgeText: { fontSize: 11, fontWeight: '700' },
  date: { fontSize: 14, fontWeight: '700', color: '#111827' },
  pickup: { fontSize: 12, color: '#6b7280', marginTop: 6 },
  reason: { fontSize: 13, color: '#374151', marginTop: 8 },
  remarks: { fontSize: 12, color: '#6b7280', marginTop: 6, fontStyle: 'italic' },
  downloadBtn: { backgroundColor: '#16a34a', borderRadius: 10, paddingVertical: 10, alignItems: 'center', marginTop: 12 },
  downloadBtnText: { color: '#fff', fontSize: 13, fontWeight: '700' },
})
