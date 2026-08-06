import React, { useEffect, useState, useCallback } from 'react'
import { View, Text, StyleSheet, ScrollView, ActivityIndicator, TouchableOpacity, Platform, Image } from 'react-native'
import { Picker } from '@react-native-picker/picker'
import * as Print from 'expo-print'
import * as Sharing from 'expo-sharing'
import { studentApi } from '../api'

const fmtDate = (d) => {
  if (!d) return '—'
  const p = String(d).split('-')
  return p.length === 3 ? `${p[2]}-${p[1]}-${p[0]}` : d
}
const fmtDateTime = (d) => {
  if (!d) return '—'
  return new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
}

const escapeHtml = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))

// Mirrors the Fee Panel's own admit card print layout (AdmitCardPrint.jsx)
// as closely as HTML/print allows, so a downloaded card looks like the same
// document, not a generic list.
function buildAdmitCardHtml(card, school) {
  const field = (label, value) => `
    <td style="padding:3px 0;font-size:11px;width:50%;"><span style="color:#6b7280;">${escapeHtml(label)}</span> : <b>${escapeHtml(value || '—')}</b></td>
  `
  const datesheetRows = (card.datesheet || []).map(d => `
    <tr><td style="padding:5px 8px;border:1px solid #d1d5db;">${escapeHtml(d.subject)}</td>
        <td style="padding:5px 8px;border:1px solid #d1d5db;color:#16a34a;font-weight:700;">${escapeHtml(fmtDate(d.exam_date))}</td></tr>
  `).join('')

  return `
    <html><body style="font-family:-apple-system,Helvetica,Arial,sans-serif;padding:24px;color:#111827;">
      <div style="max-width:480px;margin:0 auto;border:1px solid #d1d5db;border-radius:10px;overflow:hidden;">
        <div style="text-align:center;border-bottom:1px solid #d1d5db;padding:10px;">
          ${school?.logo ? `<img src="${school.logo}" style="height:36px;margin-bottom:4px;" />` : ''}
          <p style="margin:0;font-size:14px;font-weight:800;">${escapeHtml(school?.name || 'School')}</p>
          <p style="margin:0;font-size:10px;color:#6b7280;">${escapeHtml(school?.address || '')}</p>
          <p style="margin:6px 0 0;font-size:12px;font-weight:700;text-decoration:underline;">${escapeHtml(card.test_name || 'Examination')}</p>
          <p style="margin:0;font-size:10px;font-weight:600;color:#4b5563;">Admit Card</p>
        </div>
        <div style="display:flex;padding:12px;">
          <table style="flex:1;border-collapse:collapse;width:100%;">
            <tr><td colspan="2" style="padding:3px 0;font-size:11px;"><span style="color:#6b7280;">Name</span> : <b>${escapeHtml(card.student_name)}</b></td></tr>
            <tr>${field('Student ID', card.admission_no)}${field('Roll No', card.roll_no)}</tr>
            <tr>${field('Class', card.class_name)}${field('Group', card.group || 'None')}</tr>
            <tr>${field('Section', card.section)}${field('Branch', card.branch)}</tr>
            <tr>${field('Shift', card.shift)}<td></td></tr>
            <tr><td colspan="2" style="padding:3px 0;font-size:11px;"><span style="color:#6b7280;">Session</span> : <b>${escapeHtml(card.session)}</b></td></tr>
          </table>
          <div style="width:64px;height:80px;border:1px solid #d1d5db;border-radius:6px;margin-left:10px;flex-shrink:0;overflow:hidden;">
            ${card.photo ? `<img src="${card.photo}" style="width:100%;height:100%;object-fit:cover;" />` : ''}
          </div>
        </div>
        ${card.datesheet?.length ? `
          <div style="padding:0 12px 10px;">
            <p style="font-size:10px;font-weight:800;color:#374151;margin:0 0 4px;">Date Sheet</p>
            <table style="width:100%;border-collapse:collapse;font-size:11px;">
              <tr><th style="padding:5px 8px;border:1px solid #d1d5db;text-align:left;background:#f9fafb;">Subject</th>
                  <th style="padding:5px 8px;border:1px solid #d1d5db;text-align:left;background:#f9fafb;">Date</th></tr>
              ${datesheetRows}
            </table>
          </div>
        ` : ''}
        <div style="display:flex;justify-content:space-between;padding:16px 12px 12px;font-size:10px;color:#4b5563;">
          <div style="text-align:center;"><div style="border-top:1px solid #9ca3af;width:96px;padding-top:2px;">Class Teacher</div></div>
          <div style="text-align:center;"><div style="border-top:1px solid #9ca3af;width:96px;padding-top:2px;">Principal</div></div>
        </div>
      </div>
      <p style="text-align:center;font-size:9px;color:#9ca3af;margin-top:10px;">Issued ${escapeHtml(fmtDateTime(card.created_at))}</p>
    </body></html>
  `
}

// View-only — admit cards are generated from the Fee Panel's Admit Card
// wizard (Students → Admit Card). Reads the same AdmitCard rows saved there,
// scoped server-side to the logged-in student's own records only. A student
// may have one card per test generated for them — pick a test first.
export default function ViewAdmitCardScreen() {
  const [cards, setCards] = useState([])
  const [school, setSchool] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [testName, setTestName] = useState(null)
  const [downloading, setDownloading] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const { data } = await studentApi.admitCards()
      setCards(data.cards || [])
      setSchool(data.school || null)
    } catch (e) {
      setError(e?.response?.data?.detail || 'Could not load your admit cards.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  const testOptions = [...new Set(cards.map(c => c.test_name).filter(Boolean))]
  const selectedCard = cards.find(c => c.test_name === testName) || null

  const onDownload = async () => {
    if (!selectedCard) return
    setDownloading(true)
    setError('')
    try {
      const html = buildAdmitCardHtml(selectedCard, school)
      if (Platform.OS === 'web') {
        // expo-print's web implementation ignores the `html` param entirely
        // and just calls window.print() on whatever's currently on screen —
        // not usable here. Open the admit card content in its own tab and
        // print THAT instead, so "Save as PDF" in the browser's print
        // dialog only contains the card, not the whole app.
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
        ? 'Please allow pop-ups for this site to download the admit card.'
        : 'Could not download the admit card.')
    } finally {
      setDownloading(false)
    }
  }

  if (loading) {
    return <View style={styles.center}><ActivityIndicator size="large" color="#16a34a" /></View>
  }

  return (
    <ScrollView style={{ flex: 1, backgroundColor: '#f3f4f6' }} contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
      <Text style={styles.heading}>Admit Card</Text>
      <Text style={styles.sub}>Generated for you from the Fee Panel</Text>

      {!!error && <Text style={styles.error}>{error}</Text>}

      {cards.length === 0 ? (
        <View style={styles.emptyCard}><Text style={styles.muted}>No admit card has been generated for you yet.</Text></View>
      ) : (
        <>
          <Text style={styles.label}>Test</Text>
          <View style={styles.pickerBox}>
            <Picker selectedValue={testName} onValueChange={(v) => setTestName(v || null)} style={styles.picker} dropdownIconColor="#6b7280">
              <Picker.Item label="Select a test" value={null} color="#9ca3af" />
              {testOptions.map(t => <Picker.Item key={t} label={t} value={t} />)}
            </Picker>
          </View>

          {!selectedCard ? (
            <View style={styles.emptyCard}><Text style={styles.muted}>Select a test above to view its admit card.</Text></View>
          ) : (
            <View style={styles.admitCard}>
              <View style={styles.cardTop}>
                {school?.logo && <Image source={{ uri: school.logo }} style={styles.schoolLogo} />}
                <Text style={styles.schoolName}>{school?.name || 'School'}</Text>
                {!!school?.address && <Text style={styles.schoolAddress}>{school.address}</Text>}
                <Text style={styles.testName}>{selectedCard.test_name || 'Examination'}</Text>
                <Text style={styles.cardLabel}>Admit Card</Text>
              </View>

              <View style={styles.infoRow}>
                <View style={styles.infoCol}>
                  <Field label="Name" value={selectedCard.student_name} full />
                  <View style={styles.fieldPairRow}>
                    <Field label="Student ID" value={selectedCard.admission_no} />
                    <Field label="Roll No" value={selectedCard.roll_no} />
                  </View>
                  <View style={styles.fieldPairRow}>
                    <Field label="Class" value={selectedCard.class_name} />
                    <Field label="Group" value={selectedCard.group || 'None'} />
                  </View>
                  <View style={styles.fieldPairRow}>
                    <Field label="Section" value={selectedCard.section} />
                    <Field label="Branch" value={selectedCard.branch} />
                  </View>
                  <Field label="Shift" value={selectedCard.shift} />
                  <Field label="Session" value={selectedCard.session} full />
                </View>
                <View style={styles.photoBox}>
                  {selectedCard.photo ? <Image source={{ uri: selectedCard.photo }} style={styles.photoImg} /> : null}
                </View>
              </View>

              {selectedCard.datesheet?.length > 0 && (
                <View style={styles.datesheet}>
                  <Text style={styles.datesheetTitle}>Date Sheet</Text>
                  {selectedCard.datesheet.map((d, i) => (
                    <View key={i} style={styles.datesheetRow}>
                      <Text style={styles.datesheetSubject}>{d.subject}</Text>
                      <Text style={styles.datesheetDate}>{fmtDate(d.exam_date)}</Text>
                    </View>
                  ))}
                </View>
              )}

              <View style={styles.signRow}>
                <View style={styles.signBlock}><Text style={styles.signText}>Class Teacher</Text></View>
                <View style={styles.signBlock}><Text style={styles.signText}>Principal</Text></View>
              </View>

              <Text style={styles.generatedOn}>Issued {fmtDateTime(selectedCard.created_at)}</Text>

              <TouchableOpacity style={[styles.downloadButton, downloading && { opacity: 0.7 }]} onPress={onDownload} disabled={downloading}>
                {downloading ? <ActivityIndicator color="#fff" /> : <Text style={styles.downloadButtonText}>⬇ Download</Text>}
              </TouchableOpacity>
            </View>
          )}
        </>
      )}
    </ScrollView>
  )
}

function Field({ label, value, full }) {
  return (
    <View style={full ? styles.fieldFull : styles.field}>
      <Text style={styles.fieldText}>
        <Text style={styles.fieldLabel}>{label}</Text> : <Text style={styles.fieldValue}>{value || '—'}</Text>
      </Text>
    </View>
  )
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#f3f4f6' },
  heading: { fontSize: 22, fontWeight: '800', color: '#111827' },
  sub: { fontSize: 13, color: '#6b7280', marginTop: 4, marginBottom: 16 },
  error: { color: '#dc2626', fontSize: 13, marginBottom: 10 },
  muted: { fontSize: 13, color: '#9ca3af' },
  emptyCard: { backgroundColor: '#fff', borderRadius: 14, padding: 22, alignItems: 'center' },
  label: { fontSize: 12, fontWeight: '700', color: '#374151', marginBottom: 8, textTransform: 'uppercase', letterSpacing: 0.3 },
  pickerBox: {
    borderWidth: 1, borderColor: '#e5e7eb', borderRadius: 12, backgroundColor: '#fff',
    justifyContent: 'center', marginBottom: 18, overflow: Platform.OS === 'web' ? 'visible' : 'hidden',
  },
  picker: Platform.select({
    web: {
      height: 46, paddingLeft: 14, paddingRight: 14, fontSize: 15, fontWeight: '600',
      color: '#111827', backgroundColor: 'transparent', border: 'none', width: '100%',
    },
    android: { height: 50, color: '#111827', paddingHorizontal: 8 },
    default: { height: 46, color: '#111827' },
  }),

  // Admit card — mirrors the Fee Panel's own admit card print layout.
  admitCard: { backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: '#d1d5db', overflow: 'hidden', marginBottom: 14 },
  cardTop: { alignItems: 'center', paddingVertical: 12, paddingHorizontal: 12, borderBottomWidth: 1, borderBottomColor: '#d1d5db' },
  schoolLogo: { width: 40, height: 40, marginBottom: 4, resizeMode: 'contain' },
  schoolName: { fontSize: 15, fontWeight: '800', color: '#111827', textAlign: 'center' },
  schoolAddress: { fontSize: 10, color: '#6b7280', textAlign: 'center', marginTop: 1 },
  testName: { fontSize: 13, fontWeight: '700', color: '#111827', marginTop: 6, textDecorationLine: 'underline' },
  cardLabel: { fontSize: 10, fontWeight: '600', color: '#4b5563', marginTop: 1 },
  infoRow: { flexDirection: 'row', padding: 12 },
  infoCol: { flex: 1 },
  fieldPairRow: { flexDirection: 'row' },
  field: { flex: 1, paddingVertical: 3 },
  fieldFull: { paddingVertical: 3 },
  fieldText: { fontSize: 11 },
  fieldLabel: { color: '#6b7280' },
  fieldValue: { fontWeight: '700', color: '#111827' },
  photoBox: { width: 64, height: 80, borderWidth: 1, borderColor: '#d1d5db', borderRadius: 6, marginLeft: 10, backgroundColor: '#f9fafb' },
  photoImg: { width: '100%', height: '100%', borderRadius: 5 },
  datesheet: { paddingHorizontal: 12, paddingBottom: 10 },
  datesheetTitle: { fontSize: 10, fontWeight: '800', color: '#374151', marginBottom: 4 },
  datesheetRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4, borderBottomWidth: 1, borderBottomColor: '#f3f4f6' },
  datesheetSubject: { fontSize: 12, color: '#111827', fontWeight: '600' },
  datesheetDate: { fontSize: 11, color: '#16a34a', fontWeight: '700' },
  signRow: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 12, paddingTop: 18, paddingBottom: 12 },
  signBlock: { alignItems: 'center', width: 100, borderTopWidth: 1, borderTopColor: '#9ca3af', paddingTop: 3 },
  signText: { fontSize: 10, color: '#4b5563' },
  generatedOn: { fontSize: 10, color: '#9ca3af', textAlign: 'center', marginBottom: 12 },
  downloadButton: { backgroundColor: '#16a34a', margin: 12, marginTop: 0, borderRadius: 12, paddingVertical: 13, alignItems: 'center' },
  downloadButtonText: { color: '#fff', fontSize: 14, fontWeight: '700' },
})
