import axios from 'axios'
import { Platform } from 'react-native'
import Constants from 'expo-constants'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { authEvents } from './authEvents'

// Second backend — admin-backend (academics: notices, homework, marks...
// as they get built). Same stored token as fee-backend's api.js: the
// student JWT (minted by fee-backend's StudentLoginView) is independently
// valid here too via admin-backend's chained StudentJWTAuthentication (see
// utils/student_auth.py on the backend) — no separate login needed.
const configured =
  Constants.expoConfig?.extra?.adminApiBaseUrl ||
  Constants.manifest?.extra?.adminApiBaseUrl ||
  'http://10.0.2.2:8000/api'
const baseURL = Platform.OS === 'web' ? 'http://localhost:8000/api' : configured

const adminApi = axios.create({ baseURL, timeout: 15000 })

adminApi.interceptors.request.use(async (config) => {
  const token = await AsyncStorage.getItem('student_access')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

adminApi.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err?.response?.status === 401) authEvents.onUnauthorized?.()
    return Promise.reject(err)
  }
)

export const studentAcademicsApi = {
  myNotices: () => adminApi.get('/academics/my-notices/'),
  myDateSheet: () => adminApi.get('/academics/my-datesheet/'),
  myHomework: () => adminApi.get('/academics/my-homework/'),
  myAttendance: (params) => adminApi.get('/attendance/students/my/', { params }),
  myNewsfeed: () => adminApi.get('/academics/my-newsfeed/'),
  toggleNewsfeedLike: (id) => adminApi.post(`/academics/newsfeed/${id}/like/`),
  newsfeedComments: (id) => adminApi.get(`/academics/newsfeed/${id}/comments/`),
  createNewsfeedComment: (id, data) => adminApi.post(`/academics/newsfeed/${id}/comments/`, data),
  deleteNewsfeedComment: (commentId) => adminApi.delete(`/academics/newsfeed/comments/${commentId}/`),

  // Event Calendar — read-only, events explicitly targeted at this student
  // (stu_id) or broadcast to all students. No create UI (Admin Panel only).
  myEvents: (params) => adminApi.get('/academics/my-events/', { params }),
}

export const studentAccountApi = {
  timetable: () => adminApi.get('/auth/student/timetable/'),
}

export default adminApi
