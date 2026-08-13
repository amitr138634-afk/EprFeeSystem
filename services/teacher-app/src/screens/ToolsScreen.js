import React, { useState } from 'react'
import { View, Text, TouchableOpacity, StyleSheet, ScrollView } from 'react-native'
import ViewTimetableScreen from './ViewTimetableScreen'
import EnterMarksScreen from './EnterMarksScreen'
import HomeworkScreen from './HomeworkScreen'
import StudentNoticeScreen from './StudentNoticeScreen'
import NewsfeedScreen from './NewsfeedScreen'
import EventCalendarScreen from './EventCalendarScreen'
import ViewStaffNoticeScreen from './ViewStaffNoticeScreen'
import ApplyLeaveScreen from './ApplyLeaveScreen'
import StudentAttendanceScreen from './StudentAttendanceScreen'
import MonthlyAttendanceScreen from './MonthlyAttendanceScreen'
import DefaulterListScreen from './DefaulterListScreen'
import TransportAttendanceScreen from './TransportAttendanceScreen'

// One flat grid, no "Head Teacher tools" / "Teacher Tools" section headings —
// tapping a tile opens that tool in-place with a Back button, same
// hand-rolled navigation pattern MainScreen.js already uses one level up.
const TOOLS = [
  { key: 'timetable', label: 'Timetable', icon: '📅', color: '#0ea5e9', component: ViewTimetableScreen },
  { key: 'attendance', label: 'Student Attendance', icon: '✅', color: '#0891b2', component: StudentAttendanceScreen },
  { key: 'attendanceregister', label: 'Attendance Register', icon: '📋', color: '#0d9488', component: MonthlyAttendanceScreen },
  { key: 'defaulters', label: 'Fee Defaulters', icon: '💰', color: '#dc2626', component: DefaulterListScreen },
  { key: 'transportattendance', label: 'Transport Attendance', icon: '🚌', color: '#ea580c', component: TransportAttendanceScreen },
  { key: 'marks', label: 'Marks Feeding', icon: '📝', color: '#ec4899', component: EnterMarksScreen },
  { key: 'homework', label: 'Homework', icon: '📚', color: '#f59e0b', component: HomeworkScreen },
  { key: 'notice', label: 'Student Notice', icon: '📢', color: '#ef4444', component: StudentNoticeScreen },
  { key: 'newsfeed', label: 'Newsfeed', icon: '🗞️', color: '#0d9488', component: NewsfeedScreen },
  { key: 'eventcalendar', label: 'Event Calendar', icon: '📆', color: '#7c3aed', component: EventCalendarScreen },
  { key: 'staffnotice', label: 'Staff Notice', icon: '📰', color: '#8b5cf6', component: ViewStaffNoticeScreen },
  { key: 'leave', label: 'Apply Leave', icon: '🗓️', color: '#16a34a', component: ApplyLeaveScreen },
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
  backText: { color: '#2563eb', fontWeight: '700', fontSize: 14 },
  subHeaderTitle: { fontSize: 15, fontWeight: '800', color: '#111827' },
})
