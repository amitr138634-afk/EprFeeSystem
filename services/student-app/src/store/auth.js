import React, { createContext, useContext, useEffect, useState } from 'react'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { studentApi } from '../api'
import { authEvents } from '../authEvents'

const AuthContext = createContext(null)
export const useAuth = () => useContext(AuthContext)

export function AuthProvider({ children }) {
  const [loading, setLoading] = useState(true)   // hydrating from storage
  const [student, setStudent] = useState(null)
  const [school, setSchool] = useState(null)
  const [session, setSession] = useState(null)
  const [authed, setAuthed] = useState(false)

  // Hydrate persisted session on launch
  useEffect(() => {
    (async () => {
      try {
        const [s, sch, sess, access] = await Promise.all([
          AsyncStorage.getItem('student_profile'),
          AsyncStorage.getItem('student_school'),
          AsyncStorage.getItem('student_session'),
          AsyncStorage.getItem('student_access'),
        ])
        if (access && s) {
          setStudent(JSON.parse(s))
          setSchool(sch ? JSON.parse(sch) : null)
          setSession(sess ? JSON.parse(sess) : null)
          setAuthed(true)
        }
      } catch (_) {}
      setLoading(false)
    })()
  }, [])

  const login = async ({ school_code, username, password }) => {
    const res = await studentApi.login({ school_code, username, password })
    const { access, refresh, student, school, current_session } = res.data
    await AsyncStorage.multiSet([
      ['student_access', access],
      ['student_refresh', refresh || ''],
      ['student_profile', JSON.stringify(student)],
      ['student_school', JSON.stringify(school)],
      ['student_session', JSON.stringify(current_session)],
    ])
    setStudent(student)
    setSchool(school)
    setSession(current_session)
    setAuthed(true)
    return res.data
  }

  const logout = async () => {
    await AsyncStorage.multiRemove([
      'student_access', 'student_refresh', 'student_profile', 'student_school', 'student_session',
    ])
    setStudent(null); setSchool(null); setSession(null); setAuthed(false)
  }

  // Any api.js/adminApi.js request that comes back 401 (expired/invalid
  // token) triggers the same logout, dropping the user back to Login
  // instead of showing a raw backend error string on whatever screen they
  // were on.
  useEffect(() => {
    authEvents.onUnauthorized = logout
    return () => { authEvents.onUnauthorized = null }
  }, [])

  return (
    <AuthContext.Provider value={{ loading, authed, student, school, session, login, logout }}>
      {children}
    </AuthContext.Provider>
  )
}
