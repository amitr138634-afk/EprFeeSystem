import axios from 'axios'
import { Platform } from 'react-native'
import Constants from 'expo-constants'
import AsyncStorage from '@react-native-async-storage/async-storage'

// Base URL:
//  - Web (PC browser): localhost:8000
//  - Android emulator: 10.0.2.2:8000   | iOS sim: localhost:8000
//  - Real device: app.json -> expo.extra.apiBaseUrl (your PC's LAN IP)
const configured =
  Constants.expoConfig?.extra?.apiBaseUrl ||
  Constants.manifest?.extra?.apiBaseUrl ||
  'http://10.0.2.2:8000/api'
const baseURL = Platform.OS === 'web' ? 'http://localhost:8000/api' : configured

const api = axios.create({ baseURL, timeout: 15000 })

api.interceptors.request.use(async (config) => {
  const token = await AsyncStorage.getItem('teacher_access')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

export const teacherApi = {
  login: (data) => api.post('/auth/teacher-login/', data),
  me: () => api.get('/auth/teacher/me/'),
  updateProfile: (data) => api.patch('/auth/teacher/me/', data),
  leaveTypes: () => api.get('/auth/teacher/leave-types/'),
  myLeaves: () => api.get('/auth/teacher/leaves/'),
  applyLeave: (data) => api.post('/auth/teacher/leaves/', data),
  timetable: () => api.get('/auth/teacher/timetable/'),
}

export default api
