import axios from 'axios'
import { Platform } from 'react-native'
import Constants from 'expo-constants'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { authEvents } from './authEvents'

// Base URL:
//  - Student login/profile live in fee-backend (port 8001), not admin-backend.
//  - Web (PC browser): localhost:8001
//  - Android emulator: 10.0.2.2:8001   | iOS sim: localhost:8001
//  - Real device: app.json -> expo.extra.apiBaseUrl (your PC's LAN IP)
const configured =
  Constants.expoConfig?.extra?.apiBaseUrl ||
  Constants.manifest?.extra?.apiBaseUrl ||
  'http://10.0.2.2:8001/api'
const baseURL = Platform.OS === 'web' ? 'http://localhost:8001/api' : configured

const api = axios.create({ baseURL, timeout: 15000 })

api.interceptors.request.use(async (config) => {
  const token = await AsyncStorage.getItem('student_access')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

// An expired/invalid token (e.g. the 60-minute access token lifetime has
// passed) comes back as a 401 with a raw backend error message ("Given
// token not valid for any token type") — show the Login screen again
// instead of leaking that string into the UI.
api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err?.response?.status === 401) authEvents.onUnauthorized?.()
    return Promise.reject(err)
  }
)

export const studentApi = {
  login: (data) => api.post('/auth/student-login/', data),
  me: () => api.get('/auth/student/me/'),
  admitCards: () => api.get('/fees/admit-card/my-list/'),
  idCard: () => api.get('/fees/students/id-card/my-card/'),
  myHalfDayRequests: () => api.get('/frontdesk/half-day-requests/my/'),
  applyHalfDay: (data) => api.post('/frontdesk/half-day-requests/my/', data),
  myHalfDayHistory: () => api.get('/frontdesk/half-day/history/'),
  myFeeSummary: () => api.get('/fees/my-fee-summary/'),
  myReceipts: () => api.get('/fees/my-receipts/'),
  receiptDetail: (recNo) => api.get(`/fees/payment-receipt/${recNo}/`),
  createFeeOrder: (data) => api.post('/fees/online-payment/create-order/', data),
  verifyFeePayment: (data) => api.post('/fees/online-payment/verify/', data),
  classmates: () => api.get('/fees/my-classmates/'),
  transport: () => api.get('/fees/my-transport/'),
  teachers: () => api.get('/fees/my-teachers/'),
}

export default api
