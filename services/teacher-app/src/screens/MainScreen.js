import React, { useState } from 'react'
import { View, Text, TouchableOpacity, StyleSheet, Platform } from 'react-native'

import HomeScreen from './HomeScreen'
import UpdateDetailScreen from './UpdateDetailScreen'
import ApplyLeaveScreen from './ApplyLeaveScreen'
import ViewTimetableScreen from './ViewTimetableScreen'

// Lightweight, dependency-free bottom tab navigation.
// New tabs/menus are added here — one entry per tab.
const TABS = [
  { key: 'home',      label: 'Home',          icon: '🏠', component: HomeScreen },
  { key: 'timetable', label: 'Timetable',     icon: '📅', component: ViewTimetableScreen },
  { key: 'detail',    label: 'Update Detail', icon: '📝', component: UpdateDetailScreen },
  { key: 'leave',     label: 'Apply Leave',   icon: '🗓️', component: ApplyLeaveScreen },
]

export default function MainScreen() {
  const [active, setActive] = useState('home')
  const current = TABS.find(t => t.key === active) || TABS[0]
  const ActiveScreen = current.component

  return (
    <View style={styles.root}>
      <View style={styles.body}>
        <ActiveScreen />
      </View>

      <View style={styles.tabBar}>
        {TABS.map(tab => {
          const focused = tab.key === active
          return (
            <TouchableOpacity
              key={tab.key}
              style={styles.tabBtn}
              activeOpacity={0.7}
              onPress={() => setActive(tab.key)}
            >
              <Text style={[styles.tabIcon, focused && styles.tabIconActive]}>{tab.icon}</Text>
              <Text style={[styles.tabLabel, focused && styles.tabLabelActive]}>{tab.label}</Text>
            </TouchableOpacity>
          )
        })}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#f3f4f6' },
  body: { flex: 1 },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: '#ffffff',
    borderTopWidth: 1,
    borderTopColor: '#e5e7eb',
    paddingTop: 8,
    paddingBottom: Platform.OS === 'ios' ? 24 : 10,
  },
  tabBtn: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  tabIcon: { fontSize: 20, opacity: 0.5 },
  tabIconActive: { opacity: 1 },
  tabLabel: { fontSize: 11, color: '#9ca3af', marginTop: 2, fontWeight: '600' },
  tabLabelActive: { color: '#2563eb' },
})
