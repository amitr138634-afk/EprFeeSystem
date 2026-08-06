import React, { useEffect, useState, useCallback } from 'react'
import { View, Text, StyleSheet, ScrollView, ActivityIndicator, TouchableOpacity, Platform, Image } from 'react-native'
import * as Print from 'expo-print'
import * as Sharing from 'expo-sharing'
import { studentApi } from '../api'

const fmtDate = (d) => {
  if (!d) return '—'
  const p = String(d).split('-')
  return p.length === 3 ? `${p[2]}-${p[1]}-${p[0]}` : d
}

const escapeHtml = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))

// Mirrors the Fee Panel's own ID card layout (IDCardPrint.jsx) as closely as
// HTML/print allows — front (photo/identity) + back (emergency contact,
// transport, instructions). No QR code here (unlike the web version) since
// that needs a DOM QR component with no RN/print-HTML equivalent on hand.
function buildIdCardHtml(card, school) {
  return `
    <html><body style="font-family:-apple-system,Helvetica,Arial,sans-serif;padding:24px;color:#111827;">
      <div style="display:flex;gap:16px;flex-wrap:wrap;justify-content:center;">
        <div style="width:320px;border:1px solid #d1d5db;border-radius:12px;overflow:hidden;">
          <div style="background:linear-gradient(90deg,#15803d,#059669);color:#fff;padding:10px;text-align:center;">
            ${school?.logo ? `<img src="${school.logo}" style="height:28px;margin-bottom:4px;background:#fff;border-radius:99px;padding:2px;" />` : ''}
            <p style="margin:0;font-size:12px;font-weight:800;">${escapeHtml(school?.name || 'School')}</p>
            <p style="margin:0;font-size:9px;opacity:0.9;">${escapeHtml(school?.address || '')}</p>
          </div>
          <div style="padding:10px;display:flex;gap:10px;">
            ${card.photo ? `<img src="${card.photo}" style="width:64px;height:80px;object-fit:cover;border-radius:6px;border:1px solid #e5e7eb;" />`
              : `<div style="width:64px;height:80px;border-radius:6px;border:1px solid #e5e7eb;background:#f3f4f6;"></div>`}
            <div style="font-size:10px;color:#6b7280;line-height:1.6;">
              <p style="margin:0;font-size:12px;font-weight:800;color:#111827;">${escapeHtml(card.student_name)}</p>
              <p style="margin:0;">Adm No: <b style="color:#374151;">${escapeHtml(card.admission_no)}</b></p>
              <p style="margin:0;">Roll No: <b style="color:#374151;">${escapeHtml(card.roll_no || '—')}</b></p>
              <p style="margin:0;">Class: <b style="color:#374151;">${escapeHtml(card.class_name)}-${escapeHtml(card.section)}</b></p>
              <p style="margin:0;">DOB: <b style="color:#374151;">${escapeHtml(fmtDate(card.date_of_birth))}</b></p>
              <p style="margin:0;">${escapeHtml(card.blood_group || '—')} &nbsp; ${escapeHtml(card.house || '—')}</p>
            </div>
          </div>
          <div style="padding:0 10px 10px;font-size:9px;color:#6b7280;">
            <p style="margin:0;">Father: <b style="color:#374151;">${escapeHtml(card.father_name)}</b></p>
            <p style="margin:0;">${escapeHtml(card.father_mobile)}</p>
          </div>
        </div>

        <div style="width:320px;border:1px solid #d1d5db;border-radius:12px;padding:12px;font-size:9px;color:#6b7280;">
          <p style="margin:0 0 4px;font-size:10px;font-weight:800;color:#111827;">Emergency Contact</p>
          <p style="margin:0;">${escapeHtml(school?.phone || '—')}</p>
          <p style="margin:0;">${escapeHtml(school?.address || '')}</p>
          <p style="margin:10px 0 4px;font-size:10px;font-weight:800;color:#111827;">Mother</p>
          <p style="margin:0;">${escapeHtml(card.mother_name || '—')}</p>
          ${card.route_name ? `
            <p style="margin:10px 0 4px;font-size:10px;font-weight:800;color:#111827;">Transport</p>
            <p style="margin:0;">Route: ${escapeHtml(card.route_name)}${card.vehicle_no ? ` (${escapeHtml(card.vehicle_no)})` : ''}</p>
            <p style="margin:0;">Pickup Point: ${escapeHtml(card.stop_name)}</p>
          ` : ''}
          <p style="margin:10px 0 4px;font-size:10px;font-weight:800;color:#111827;">School Instructions</p>
          <p style="margin:0;">This card is the property of the school. If found, please return to the school office. Must be carried daily.</p>
          <p style="margin:14px 0 0;">Valid Till: <b>${escapeHtml(card.session)}</b></p>
        </div>
      </div>
    </body></html>
  `
}

// View-only — the ID card is generated from the Fee Panel's ID Card page
// (Students → ID Card). Reads the same IDCard row saved there, scoped
// server-side to the logged-in student's own record only.
export default function ViewIDCardScreen() {
  const [card, setCard] = useState(null)
  const [school, setSchool] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [downloading, setDownloading] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const { data } = await studentApi.idCard()
      setCard(data.card || null)
      setSchool(data.school || null)
    } catch (e) {
      setError(e?.response?.data?.detail || 'Could not load your ID card.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  const onDownload = async () => {
    if (!card) return
    setDownloading(true)
    setError('')
    try {
      const html = buildIdCardHtml(card, school)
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
        ? 'Please allow pop-ups for this site to download the ID card.'
        : 'Could not download the ID card.')
    } finally {
      setDownloading(false)
    }
  }

  if (loading) {
    return <View style={styles.center}><ActivityIndicator size="large" color="#16a34a" /></View>
  }

  return (
    <ScrollView style={{ flex: 1, backgroundColor: '#f3f4f6' }} contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
      <Text style={styles.heading}>ID Card</Text>
      <Text style={styles.sub}>Generated for you from the Fee Panel</Text>

      {!!error && <Text style={styles.error}>{error}</Text>}

      {!card ? (
        <View style={styles.emptyCard}><Text style={styles.muted}>No ID card has been generated for you yet.</Text></View>
      ) : (
        <View style={styles.idCard}>
          <View style={styles.cardTop}>
            {school?.logo && <Image source={{ uri: school.logo }} style={styles.schoolLogo} />}
            <Text style={styles.schoolName}>{school?.name || 'School'}</Text>
            {!!school?.address && <Text style={styles.schoolAddress}>{school.address}</Text>}
          </View>

          <View style={styles.infoRow}>
            <View style={styles.photoBox}>
              {card.photo ? <Image source={{ uri: card.photo }} style={styles.photoImg} /> : null}
            </View>
            <View style={styles.infoCol}>
              <Text style={styles.studentName}>{card.student_name}</Text>
              <Field label="Adm No" value={card.admission_no} />
              <Field label="Roll No" value={card.roll_no} />
              <Field label="Class" value={`${card.class_name}-${card.section}`} />
              <Field label="DOB" value={fmtDate(card.date_of_birth)} />
              <Field label="Blood Group" value={card.blood_group} />
              <Field label="House" value={card.house} />
            </View>
          </View>

          <View style={styles.divider} />

          <View style={styles.backSection}>
            <Text style={styles.sectionTitle}>Parent Details</Text>
            <Field label="Father" value={card.father_name} />
            <Field label="Mobile" value={card.father_mobile} />
            <Field label="Mother" value={card.mother_name} />

            {!!card.route_name && (
              <>
                <Text style={[styles.sectionTitle, { marginTop: 10 }]}>Transport</Text>
                <Field label="Route" value={`${card.route_name}${card.vehicle_no ? ` (${card.vehicle_no})` : ''}`} />
                <Field label="Pickup Point" value={card.stop_name} />
              </>
            )}

            <Text style={styles.validTill}>Valid Till: {card.session}</Text>
          </View>

          <TouchableOpacity style={[styles.downloadButton, downloading && { opacity: 0.7 }]} onPress={onDownload} disabled={downloading}>
            {downloading ? <ActivityIndicator color="#fff" /> : <Text style={styles.downloadButtonText}>⬇ Download</Text>}
          </TouchableOpacity>
        </View>
      )}
    </ScrollView>
  )
}

function Field({ label, value }) {
  return (
    <Text style={styles.fieldText}>
      <Text style={styles.fieldLabel}>{label}: </Text>
      <Text style={styles.fieldValue}>{value || '—'}</Text>
    </Text>
  )
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#f3f4f6' },
  heading: { fontSize: 22, fontWeight: '800', color: '#111827' },
  sub: { fontSize: 13, color: '#6b7280', marginTop: 4, marginBottom: 16 },
  error: { color: '#dc2626', fontSize: 13, marginBottom: 10 },
  muted: { fontSize: 13, color: '#9ca3af' },
  emptyCard: { backgroundColor: '#fff', borderRadius: 14, padding: 22, alignItems: 'center' },

  idCard: { backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: '#d1d5db', overflow: 'hidden' },
  cardTop: { alignItems: 'center', paddingVertical: 12, paddingHorizontal: 12, backgroundColor: '#15803d' },
  schoolLogo: { width: 32, height: 32, marginBottom: 4, resizeMode: 'contain', borderRadius: 16, backgroundColor: '#fff' },
  schoolName: { fontSize: 14, fontWeight: '800', color: '#fff', textAlign: 'center' },
  schoolAddress: { fontSize: 10, color: '#dcfce7', textAlign: 'center', marginTop: 1 },
  infoRow: { flexDirection: 'row', padding: 14, gap: 12 },
  photoBox: { width: 72, height: 90, borderWidth: 1, borderColor: '#d1d5db', borderRadius: 8, backgroundColor: '#f9fafb' },
  photoImg: { width: '100%', height: '100%', borderRadius: 7 },
  infoCol: { flex: 1 },
  studentName: { fontSize: 15, fontWeight: '800', color: '#111827', marginBottom: 4 },
  fieldText: { fontSize: 12, marginTop: 2 },
  fieldLabel: { color: '#9ca3af' },
  fieldValue: { fontWeight: '700', color: '#111827' },
  divider: { height: 1, backgroundColor: '#e5e7eb' },
  backSection: { padding: 14 },
  sectionTitle: { fontSize: 11, fontWeight: '800', color: '#111827', marginBottom: 4 },
  validTill: { fontSize: 12, fontWeight: '700', color: '#374151', marginTop: 12 },
  downloadButton: { backgroundColor: '#16a34a', margin: 14, marginTop: 0, borderRadius: 12, paddingVertical: 13, alignItems: 'center' },
  downloadButtonText: { color: '#fff', fontSize: 14, fontWeight: '700' },
})
