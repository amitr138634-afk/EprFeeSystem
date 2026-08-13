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

// Fee-backend (Fee Panel) — a separate service on its own port. Teacher
// tokens are honoured there too (TeacherJWTAuthentication is chained into
// fee-backend's auth, same token as admin-backend), so this reuses the same
// `teacher_access` token rather than needing a second login.
const configuredFee =
  Constants.expoConfig?.extra?.feeApiBaseUrl ||
  Constants.manifest?.extra?.feeApiBaseUrl ||
  'http://10.0.2.2:8001/api'
const feeBaseURL = Platform.OS === 'web' ? 'http://localhost:8001/api' : configuredFee

const feeApiClient = axios.create({ baseURL: feeBaseURL, timeout: 15000 })

feeApiClient.interceptors.request.use(async (config) => {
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

  // Marks Feeding — same endpoints, same params as the Admin Panel's
  // EnterMarks.jsx. class_id/section_id are NOT sent: the backend derives
  // and enforces them from the teacher's own Class Teacher assignment
  // (Staff.class_assigned/section_assigned), and the subjects dropdown is
  // further narrowed server-side to Staff.subjects — so there's nothing to
  // spoof either way.
  marksFeedingTests: () => api.get('/academics/marks-feeding/tests/'),
  marksFeedingSubjects: (params) => api.get('/academics/marks-feeding/subjects/', { params }),
  marksFeedingGrid: (params) => api.get('/academics/marks-feeding/grid/', { params }),
  saveMarksFeedingGrid: (data) => api.post('/academics/marks-feeding/grid/', data),
  marksFeedingRemarks: () => api.get('/academics/marks-feeding/remarks/'),

  // Homework — same endpoints/shape as Admin Panel's CreateHomework.jsx.
  // homeworkSubjects is further narrowed server-side to Staff.subjects.
  homeworkSubjects: () => api.get('/academics/homework/subjects/'),
  homeworkStudents: () => api.get('/academics/homework/students/'),
  homeworkList: (params) => api.get('/academics/homework/', { params }),
  createHomework: (formData) => api.post('/academics/homework/create/', formData, { headers: { 'Content-Type': 'multipart/form-data' } }),
  updateHomework: (id, formData) => api.patch(`/academics/homework/${id}/`, formData, { headers: { 'Content-Type': 'multipart/form-data' } }),
  deleteHomework: (id) => api.delete(`/academics/homework/${id}/`),

  // Student Notice — same auto-scoping (class_name/section_name forced
  // server-side from the teacher's Class Teacher assignment).
  studentNotices: (params) => api.get('/academics/student-notices/', { params }),
  createStudentNotice: (formData) => api.post('/academics/student-notices/', formData, { headers: { 'Content-Type': 'multipart/form-data' } }),
  updateStudentNotice: (id, formData) => api.patch(`/academics/student-notices/${id}/`, formData, { headers: { 'Content-Type': 'multipart/form-data' } }),
  deleteStudentNotice: (id) => api.delete(`/academics/student-notices/${id}/`),

  // Staff Notice — view-only in the Teacher App (posted from the Admin
  // Panel). Narrowed server-side to the teacher's own department + any
  // "All Departments" broadcast.
  staffNotices: (params) => api.get('/academics/staff-notices/', { params }),

  // Newsfeed — same forced-own-class-section scoping as Homework/Student
  // Notice: targets is never sent (or is ignored if sent), the backend
  // derives class_id/section_id from Staff.class_assigned/section_assigned.
  newsfeedList: (params) => api.get('/academics/newsfeed/', { params }),
  createNewsfeed: (formData) => api.post('/academics/newsfeed/', formData, { headers: { 'Content-Type': 'multipart/form-data' } }),
  deleteNewsfeed: (id) => api.delete(`/academics/newsfeed/${id}/`),
  newsfeedComments: (id) => api.get(`/academics/newsfeed/${id}/comments/`),
  createNewsfeedComment: (id, data) => api.post(`/academics/newsfeed/${id}/comments/`, data),
  pinNewsfeedComment: (commentId) => api.post(`/academics/newsfeed/comments/${commentId}/pin/`),
  deleteNewsfeedComment: (commentId) => api.delete(`/academics/newsfeed/comments/${commentId}/`),

  // Event Calendar — read-only, events explicitly targeted at this teacher
  // (Staff.id) or broadcast to all staff. No create UI (Admin Panel only).
  myEvents: (params) => api.get('/academics/my-teacher-events/', { params }),

  // Student Attendance — same endpoints as the Admin Panel's
  // StudentAttendance.jsx. class_id/section are NOT sent: the backend
  // derives and enforces them from the teacher's own Class Teacher
  // assignment, same as Marks Feeding/Homework — a teacher can only ever
  // mark/view their own class-section's attendance.
  attendanceList: (params) => api.get('/attendance/students/', { params }),
  bulkMarkAttendance: (data) => api.post('/attendance/students/bulk/', data),
  attendanceRegister: (params) => api.get('/attendance/students/register/', { params }),
}

// Fee Panel data (fee-backend) — Defaulter List (scoped to the teacher's
// Class Teacher assignment) and Transport Attendance (scoped to routes
// they're the incharge of via Route Master's Incharge picker) — same
// "server enforces the scope, never a client param" rule as everything
// else in this file.
export const feeApi = {
  myClassDefaulters: (params) => feeApiClient.get('/fees/defaulters/my-class/', { params }),
  myInchargeRoutes: () => feeApiClient.get('/transport/my-incharge-routes/'),
  routeAttendance: (params) => feeApiClient.get('/transport/attendance/route/', { params }),
  saveRouteAttendance: (data) => feeApiClient.post('/transport/attendance/route/', data),
  attendanceStatusOptions: () => feeApiClient.get('/masters/attendance-status/'),
}

export default api
