import React, { useState } from 'react'
import { View, Text, TouchableOpacity, StyleSheet, ScrollView } from 'react-native'
import ViewNoticeScreen from './ViewNoticeScreen'
import ViewTimetableScreen from './ViewTimetableScreen'
import ViewDateSheetScreen from './ViewDateSheetScreen'
import ViewAdmitCardScreen from './ViewAdmitCardScreen'
import ViewIDCardScreen from './ViewIDCardScreen'
import ApplyHalfDayScreen from './ApplyHalfDayScreen'
import HalfDayHistoryScreen from './HalfDayHistoryScreen'
import PayFeeScreen from './PayFeeScreen'
import ReceiptsScreen from './ReceiptsScreen'
import ViewHomeworkScreen from './ViewHomeworkScreen'
import ViewAttendanceScreen from './ViewAttendanceScreen'
import ViewNewsfeedScreen from './ViewNewsfeedScreen'
import EventCalendarScreen from './EventCalendarScreen'
import ClassmatesScreen from './ClassmatesScreen'
import TransportScreen from './TransportScreen'
import TeachersScreen from './TeachersScreen'

// Same hand-rolled icon-grid pattern as teacher-app's ToolsScreen.js —
// tapping a tile opens that tool in-place with a Back button. More tiles
// get added here as student features are built.
const TOOLS = [
  { key: 'payfee', label: 'Pay Fee', icon: '💳', color: '#059669', component: PayFeeScreen },
  { key: 'receipts', label: 'Receipts', icon: '🧾', color: '#0d9488', component: ReceiptsScreen },
  { key: 'admitcard', label: 'Admit Card', icon: '🎫', color: '#16a34a', component: ViewAdmitCardScreen },
  { key: 'idcard', label: 'ID Card', icon: '🪪', color: '#0369a1', component: ViewIDCardScreen },
  { key: 'classmates', label: 'Classmates', icon: '🧑‍🤝‍🧑', color: '#db2777', component: ClassmatesScreen },
  { key: 'transport', label: 'Transport', icon: '🚌', color: '#ea580c', component: TransportScreen },
  { key: 'teachers', label: 'Teachers', icon: '🍎', color: '#4f46e5', component: TeachersScreen },
  { key: 'notice', label: 'View Notice', icon: '📢', color: '#ef4444', component: ViewNoticeScreen },
  { key: 'newsfeed', label: 'Newsfeed', icon: '🗞️', color: '#0d9488', component: ViewNewsfeedScreen },
  { key: 'eventcalendar', label: 'Event Calendar', icon: '📆', color: '#7c3aed', component: EventCalendarScreen },
  { key: 'homework', label: 'Homework', icon: '📚', color: '#7c3aed', component: ViewHomeworkScreen },
  { key: 'attendance', label: 'Attendance', icon: '✅', color: '#0891b2', component: ViewAttendanceScreen },
  { key: 'timetable', label: 'Timetable', icon: '📅', color: '#0ea5e9', component: ViewTimetableScreen },
  { key: 'datesheet', label: 'Date Sheet', icon: '🗓️', color: '#8b5cf6', component: ViewDateSheetScreen },
  { key: 'halfday', label: 'Half Day', icon: '🚪', color: '#f97316', component: ApplyHalfDayScreen },
  { key: 'halfdayhistory', label: 'Half Day History', icon: '📖', color: '#0891b2', component: HalfDayHistoryScreen },
]

export default function ToolsScreen() {
  const [active, setActive] = useState(null)

  if (active) {
    const tool = TOOLS.find(t => t.key === active)
    const ActiveComponent = tool.component
    return (
      <View style={{ flex: 1 }}>
        <View style={styles.subHeader}>
          <TouchableOpacity onPress={() => setActive(null)} style={styles.backBtn} activeOpacity={0.7}>
            <Text style={styles.backText}>← Back</Text>
          </TouchableOpacity>
          <Text style={styles.subHeaderTitle}>{tool.label}</Text>
          <View style={styles.backBtn} />
        </View>
        <ActiveComponent />
      </View>
    )
  }

  return (
    <ScrollView style={{ flex: 1, backgroundColor: '#f3f4f6' }} contentContainerStyle={{ padding: 20 }}>
      <Text style={styles.heading}>Tools</Text>
      <View style={styles.grid}>
        {TOOLS.map(t => (
          <TouchableOpacity key={t.key} style={styles.tile} onPress={() => setActive(t.key)} activeOpacity={0.8}>
            <View style={[styles.iconBox, { backgroundColor: t.color }]}>
              <Text style={styles.iconText}>{t.icon}</Text>
            </View>
            <Text style={styles.tileLabel}>{t.label}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  heading: { fontSize: 22, fontWeight: '800', color: '#111827', marginBottom: 20 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-start', gap: 12 },
  tile: { width: '30%', alignItems: 'center', marginBottom: 20 },
  iconBox: { width: 60, height: 60, borderRadius: 18, alignItems: 'center', justifyContent: 'center', marginBottom: 8, shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 6, shadowOffset: { width: 0, height: 3 }, elevation: 2 },
  iconText: { fontSize: 26 },
  tileLabel: { fontSize: 12, fontWeight: '600', color: '#374151', textAlign: 'center' },
  subHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingVertical: 14, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#e5e7eb' },
  backBtn: { width: 64 },
  backText: { color: '#16a34a', fontWeight: '700', fontSize: 14 },
  subHeaderTitle: { fontSize: 15, fontWeight: '800', color: '#111827' },
})
