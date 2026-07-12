import React, { createContext, useContext, useEffect, useState } from 'react'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { teacherApi } from '../api'

const AuthContext = createContext(null)
export const useAuth = () => useContext(AuthContext)

export function AuthProvider({ children }) {
  const [loading, setLoading] = useState(true)   // hydrating from storage
  const [teacher, setTeacher] = useState(null)
  const [school, setSchool] = useState(null)
  const [session, setSession] = useState(null)
  const [authed, setAuthed] = useState(false)

  // Hydrate persisted session on launch
  useEffect(() => {
    (async () => {
      try {
        const [t, s, sess, access] = await Promise.all([
          AsyncStorage.getItem('teacher_profile'),
          AsyncStorage.getItem('teacher_school'),
          AsyncStorage.getItem('teacher_session'),
          AsyncStorage.getItem('teacher_access'),
        ])
        if (access && t) {
          setTeacher(JSON.parse(t))
          setSchool(s ? JSON.parse(s) : null)
          setSession(sess ? JSON.parse(sess) : null)
          setAuthed(true)
        }
      } catch (_) {}
      setLoading(false)
    })()
  }, [])

  const login = async ({ school_code, username, password }) => {
    const res = await teacherApi.login({ school_code, username, password })
    const { access, refresh, teacher, school, current_session } = res.data
    await AsyncStorage.multiSet([
      ['teacher_access', access],
      ['teacher_refresh', refresh || ''],
      ['teacher_profile', JSON.stringify(teacher)],
      ['teacher_school', JSON.stringify(school)],
      ['teacher_session', JSON.stringify(current_session)],
    ])
    setTeacher(teacher)
    setSchool(school)
    setSession(current_session)
    setAuthed(true)
    return res.data
  }

  const logout = async () => {
    await AsyncStorage.multiRemove([
      'teacher_access', 'teacher_refresh', 'teacher_profile', 'teacher_school', 'teacher_session',
    ])
    setTeacher(null); setSchool(null); setSession(null); setAuthed(false)
  }

  return (
    <AuthContext.Provider value={{ loading, authed, teacher, school, session, login, logout }}>
      {children}
    </AuthContext.Provider>
  )
}
