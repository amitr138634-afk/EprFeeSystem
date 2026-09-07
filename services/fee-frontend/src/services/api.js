import axios from 'axios'
import { notify, getApiErrorMessage } from '../lib/notify'

const BASE_URL       = import.meta.env.VITE_API_URL       || 'http://localhost:8001/api'
const ADMIN_BASE_URL = import.meta.env.VITE_ADMIN_API_URL || 'http://localhost:8000/api'

const api = axios.create({
  baseURL: BASE_URL,
  headers: { 'Content-Type': 'application/json' },
})

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('access_token')
  // Public pre-login calls (e.g. login page session dropdown) opt out via
  // { skipAuth: true } — a stale/expired token here would 401 the request,
  // since JWT auth rejects bad tokens before AllowAny is even checked.
  if (token && !config.skipAuth) config.headers.Authorization = `Bearer ${token}`
  return config
})

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config || {}

    // One-time token refresh on 401, then replay the original request.
    if (error.response?.status === 401 && !original._retry) {
      original._retry = true
      try {
        const refresh = localStorage.getItem('refresh_token')
        const { data } = await axios.post(`${BASE_URL}/auth/token/refresh/`, { refresh })
        localStorage.setItem('access_token', data.access)
        original.headers.Authorization = `Bearer ${data.access}`
        return api(original)
      } catch {
        localStorage.removeItem('access_token')
        localStorage.removeItem('refresh_token')
        if (window.location.pathname !== '/login') {
          // Surfaced on the login page after the redirect (toast state is lost on reload).
          sessionStorage.setItem('auth_message', 'Your session has expired. Please sign in again.')
          window.location.href = '/login'
        }
        return Promise.reject(error)
      }
    }

    // Global API-failure popup. Opt out per request with { suppressErrorToast: true }.
    if (!original.suppressErrorToast) {
      const message = getApiErrorMessage(error)
      if (message) notify.error(message)
    }
    return Promise.reject(error)
  }
)

export default api

/* Admin-backend (port 8000) — used for staff/salary data */
const adminApi = axios.create({
  baseURL: ADMIN_BASE_URL,
  headers: { 'Content-Type': 'application/json' },
})
adminApi.interceptors.request.use((config) => {
  const token = localStorage.getItem('access_token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})
export { adminApi }

// suppressErrorToast: the widget renders failures inline in the chat thread,
// so the global popup would just duplicate the same message on top of it.
export const copilotApi = {
  // current_page is sent on every turn so the copilot can disambiguate
  // vague questions using the screen the user is actually looking at.
  chat:    (message, currentPage) =>
    api.post('/copilot/chat/', { message, current_page: currentPage }, { suppressErrorToast: true }),
  confirm: (pendingAction, message, currentPage) =>
    api.post('/copilot/confirm/',
      { pending_action: pendingAction, message, current_page: currentPage },
      { suppressErrorToast: true }),
}

export const staffSalaryApi = {
  list:   (params) => api.get('/fees/staff/salary/', { params }),
  save:   (staffId, data) => api.post(`/fees/staff/salary/${staffId}/`, data),
  depts:  () => api.get('/fees/staff/departments/'),
}

export const salaryMonthlyApi = {
  generate: (month) => api.post('/fees/staff/salary-monthly/generate/', { month }),
  list:     (month) => api.get('/fees/staff/salary-monthly/', { params: { month } }),
  update:   (id, data) => api.patch(`/fees/staff/salary-monthly/${id}/`, data),
  finalize: (month) => api.post('/fees/staff/salary-monthly/finalize/', { month }),
}

export const authApi = {
  login:         (data) => api.post('/auth/login/', data, { suppressErrorToast: true, skipAuth: true }),
  logout:        (refresh) => api.post('/auth/logout/', { refresh }),
  profile:       () => api.get('/auth/profile/'),
  listSessions:  () => api.get('/auth/sessions/'),
  changeSession: (data) => api.post('/auth/change-session/', data),
  getSchoolCode: (data) => api.post('/auth/get-school-code/', data, { skipAuth: true }),
  myMenus:       () => api.get('/auth/menus/'),
}

// Tenant RBAC — Fees Panel's own Access Control (User Menu Access) endpoints.
// Same shared tenant tables as the Admin Panel's equivalents, mirrored here
// so a Fees Panel Access Control holder (who may have no Admin Panel role
// at all) can manage Fees Panel users' menu visibility without needing
// admin-frontend access.
export const rbacApi = {
  panelUsers:           (params) => api.get('/rbac-tenant/panel-users/', { params }),
  userMenuOverrides:    (userId, params) => api.get(`/rbac-tenant/users/${userId}/menu-overrides/`, { params }),
  setUserMenuOverride:  (userId, data) => api.put(`/rbac-tenant/users/${userId}/menu-overrides/`, data),
}

export const feeApi = {
  /* Fee heads */
  heads:              () => api.get('/fees/heads/'),
  createHead:         (data) => api.post('/fees/heads/', data),
  updateHead:         (id, data) => api.patch(`/fees/heads/${id}/`, data),
  deleteHead:         (id) => api.delete(`/fees/heads/${id}/`),
  promoteFeeHeads:    () => api.get('/fees/heads/promote/'),
  cloneFeeHeads:      () => api.post('/fees/heads/promote/'),
  /* Fee amounts */
  amounts:            (params) => api.get('/fees/amounts/', { params }),
  createAmount:       (data) => api.post('/fees/amounts/', data),
  updateAmount:       (id, data) => api.patch(`/fees/amounts/${id}/`, data),
  deleteAmount:       (id) => api.delete(`/fees/amounts/${id}/`),
  bulkUpdateAmounts:  (data) => api.post('/fees/amounts/bulk-update/', data),
  /* Fee structures */
  structures:         (params) => api.get('/fees/structures/', { params }),
  createStructure:    (data) => api.post('/fees/structures/', data),
  updateStructure:    (id, data) => api.patch(`/fees/structures/${id}/`, data),
  deleteStructure:    (id) => api.delete(`/fees/structures/${id}/`),
  /* Discounts */
  discountHeads:      () => api.get('/fees/discounts/heads/'),
  createDiscountHead: (data) => api.post('/fees/discounts/heads/', data),
  updateDiscountHead: (id, data) => api.patch(`/fees/discounts/heads/${id}/`, data),
  deleteDiscountHead: (id) => api.delete(`/fees/discounts/heads/${id}/`),
  studentDiscounts:   (params) => api.get('/fees/discounts/students/', { params }),
  /* Payments */
  payFee:             (data) => api.post('/fees/pay/', data),
  /* Receipts */
  receipts:           (params) => api.get('/fees/receipts/', { params }),
  getReceipt:         (id) => api.get(`/fees/receipts/${id}/`),
  cancelReceipt:      (id, reason) => api.post(`/fees/receipts/${id}/cancel/`, { reason }),
  /* Reports */
  dailyReport:        (params) => api.get('/fees/reports/daily/', { params }),
  monthlyReport:      (params) => api.get('/fees/reports/monthly/', { params }),
  classwiseReport:    (params) => api.get('/fees/reports/classwise/', { params }),
  headwiseReport:     (params) => api.get('/fees/reports/headwise/', { params }),
  defaulters:         (params) => api.get('/fees/defaulters/', { params }),
  periodDefaulters:   (params) => api.get('/fees/defaulters/period/', { params }),
  dateWiseDefaulters: (params) => api.get('/fees/defaulters/datewise/', { params }),
  /* Student Ledger */
  studentLedgerList:   (params) => api.get('/fees/ledger/', { params }),
  studentLedgerDetail: (studentId) => api.get(`/fees/ledger/${studentId}/`),
  billStudents:       (params) => api.get('/fees/bill/students/', { params }),
  feeDashboard:       (params) => api.get('/fees/dashboard/', { params }),
  activityLog:        (params) => api.get('/fees/activity-log/', { params }),
  /* Discount Categories (Configure Discount Heads) */
  discountCategories:       (params) => api.get('/fees/discounts/categories/', { params }),
  createDiscountCategory:   (data) => api.post('/fees/discounts/categories/', data),
  updateDiscountCategory:   (id, data) => api.patch(`/fees/discounts/categories/${id}/`, data),
  deleteDiscountCategory:   (id) => api.delete(`/fees/discounts/categories/${id}/`),
  previewDiscountCategory:  (id, studentId) => api.get(`/fees/discounts/categories/${id}/preview/`, { params: { student_id: studentId } }),
  /* Books */
  bookSets:           (params) => api.get('/fees/books/sets/', { params }),
  createBookSet:      (data) => api.post('/fees/books/sets/', data),
  updateBookSet:      (id, data) => api.patch(`/fees/books/sets/${id}/`, data),
  deleteBookSet:      (id) => api.delete(`/fees/books/sets/${id}/`),
  books:              () => api.get('/fees/books/'),
  createBook:         (data) => api.post('/fees/books/', data),
  updateBook:         (id, data) => api.patch(`/fees/books/${id}/`, data),
  deleteBook:         (id) => api.delete(`/fees/books/${id}/`),
  sellBook:           (data) => api.post('/fees/books/sell/', data),
  /* Uniforms */
  uniforms:           (params) => api.get('/fees/uniforms/', { params }),
  createUniform:      (data) => api.post('/fees/uniforms/', data),
  updateUniform:      (id, data) => api.patch(`/fees/uniforms/${id}/`, data),
  deleteUniform:      (id) => api.delete(`/fees/uniforms/${id}/`),
  sellUniform:        (data) => api.post('/fees/uniforms/sell/', data),
  uniformSales:       (params) => api.get('/fees/uniforms/sales/', { params }),
  uniformSaleDetail:  (id) => api.get(`/fees/uniforms/sales/${id}/`),
  cancelUniformSale:  (id, data) => api.post(`/fees/uniforms/sales/${id}/cancel/`, data),
  returnUniform:      (data) => api.post('/fees/uniforms/returns/', data),
  uniformReturnDetail:(id) => api.get(`/fees/uniforms/returns/${id}/`),
  uniformReports:     (params) => api.get('/fees/uniforms/reports/', { params }),
  /* Deposits & Additional */
  deposits:           (params) => api.get('/fees/deposits/', { params }),
  createDeposit:      (data) => api.post('/fees/deposits/', data),
  updateDeposit:      (id, data) => api.patch(`/fees/deposits/${id}/`, data),
  additionalFees:     () => api.get('/fees/additional/'),
  createAdditionalFee:(data) => api.post('/fees/additional/', data),
  updateAdditionalFee:(id, data) => api.patch(`/fees/additional/${id}/`, data),
  deleteAdditionalFee:(id) => api.delete(`/fees/additional/${id}/`),
  studentAdditionalHeads: (studentId) => api.get('/fees/students/additional-heads/', { params: { student_id: studentId } }),
  assignAdditionalHead:   (data) => api.post('/fees/students/additional-heads/assign/', data),
  removeAdditionalHead:   (id) => api.delete(`/fees/students/additional-heads/${id}/`),
  /* Admission Queries */
  queries:            (params) => api.get('/fees/admission-queries/', { params }),
  createQuery:        (data) => api.post('/fees/admission-queries/', data),
  getQuery:           (id) => api.get(`/fees/admission-queries/${id}/`),
  updateQuery:        (id, data) => api.patch(`/fees/admission-queries/${id}/`, data),
  deleteQuery:        (id) => api.delete(`/fees/admission-queries/${id}/`),
  updateQueryStatus:  (id, data) => api.patch(`/fees/admission-queries/${id}/status/`, data),
  payRegistrationFee: (data) => api.post('/fees/admission-queries/pay-registration/', data),
  getRegistrationReceipt: (id) => api.get(`/fees/admission-queries/${id}/receipt/`),
  approveAdmission:   (id) => api.post(`/fees/admission-queries/${id}/approve/`),
  unapproveAdmission: (id, remarks) => api.post(`/fees/admission-queries/${id}/unapprove/`, { remarks }),
  cancelledAdmissions: (params) => api.get('/fees/admission-queries/cancelled/', { params }),
  /* Sibling Management */
  siblingList:      (params) => api.get('/fees/siblings/', { params }),
  createSiblingGroup: (stuIds) => api.post('/fees/siblings/', { stu_ids: stuIds }),
  generateSiblings: (data) => api.post('/fees/siblings/generate/', data),
  getSiblingGroup:  (groupId) => api.get(`/fees/siblings/${groupId}/`),
  updateSiblingGroup: (groupId, data) => api.patch(`/fees/siblings/${groupId}/`, data),
  deleteSiblingGroup: (groupId) => api.delete(`/fees/siblings/${groupId}/`),
  /* Masters - for convenience */
  classes:            (params) => api.get('/masters/classes/', { params }),
  /* Students */
  changeAdmissionNo:  (data) => api.post('/fees/students/change-admission-no/', data),
  searchStudent:      (admissionNo, config) => api.get(`/fees/students/search/?admission_no=${admissionNo}`, config),
  searchStudentsByName: (params) => api.get('/fees/students/search-by-name/', { params }),
  classwiseStrength:  (params) => api.get('/fees/students/strength/', { params }),
  studentListReport:  (params) => api.get('/fees/students/list/', { params }),
  tcIssuedReport:     (params) => api.get('/fees/students/tc-issued/', { params }),
  studentIdCardList:    (params) => api.get('/fees/students/id-card/', { params }),
  idCardGenerate:       (data) => api.post('/fees/students/id-card/generate/', data),
  admitCardTests:       (params) => api.get('/fees/admit-card/tests/', { params }),
  admitCardStudents:    (params) => api.get('/fees/admit-card/students/', { params }),
  admitCardDateSheet:   (params) => api.get('/fees/admit-card/datesheet/', { params }),
  admitCardGenerate:    (data) => api.post('/fees/admit-card/generate/', data),
  admitCardList:        (stuId) => api.get('/fees/admit-card/list/', { params: { stu_id: stuId } }),
  studentDynamicReport: (params) => api.get('/fees/students/dynamic-report/', { params }),
  studentDynamicUpdate: (id, data) => api.patch(`/fees/students/dynamic-report/${id}/`, data),
  getStudentsByClass: (classId) => api.get(`/fees/students/by-class/?class_id=${classId}`),
  promoteClassStudents: (params) => api.get('/fees/students/promote-class/', { params }),
  cloneClassStudents:   (data) => api.post('/fees/students/promote-class/', data),
  getSectionStudents:   (params) => api.get('/fees/students/change-section/', { params }),
  changeSection:        (data)   => api.post('/fees/students/change-section/', data),
  getStudentProfile:  (studentId) => api.get(`/fees/students/${studentId}/profile/`),
  reapplyFeeStructure:(studentId) => api.post(`/fees/students/${studentId}/reapply-structure/`),
  generateCredentials: (studentId) => api.post(`/fees/students/${studentId}/generate-credentials/`),
  /* Razorpay online payment */
  createRazorpayOrder: (data)   => api.post('/fees/online-payment/create-order/', data),
  verifyRazorpayPayment: (data) => api.post('/fees/online-payment/verify/', data),
  feePaidOnlineList:   (params) => api.get('/fees/online-payment/list/', { params }),
  payStudentFee:      (studentId, data) => api.post(`/fees/students/${studentId}/pay/`, data),
  getPaymentReceipt:  (recNo) => api.get(`/fees/payment-receipt/${recNo}/`),
  getClasses:         () => api.get('/masters/classes/'),
  /* Complete Detail (full student edit) */
  getStudentDetail:   (studentId) => api.get(`/fees/students/${studentId}/detail/`),
  updateStudentDetail:(studentId, data, config) => api.patch(`/fees/students/${studentId}/detail/`, data, config),
  /* Per-head, per-month discounts */
  monthlyDiscounts:    (studentId) => api.get('/fees/discounts/monthly/', { params: { student_id: studentId } }),
  applyDiscount:       (studentId, payload) => api.post('/fees/discounts/monthly/', { student_id: studentId, ...payload }),
  /* Discount Approvals */
  discountApprovals:       (params) => api.get('/fees/discounts/approvals/', { params }),
  discountApprovalAction:  (id, data) => api.post(`/fees/discounts/approvals/${id}/action/`, data),
  /* Discount Report */
  discountReport:          (params) => api.get('/fees/discounts/report/', { params }),
  /* Certificate Upload */
  getStudentCertificates:    (studentId) => api.get(`/fees/students/${studentId}/certificates/`),
  uploadStudentCertificate:  (studentId, formData) => api.post(`/fees/students/${studentId}/certificates/`, formData, { headers: { 'Content-Type': 'multipart/form-data' } }),
  deleteStudentCertificate:  (studentId, certificateId) => api.delete(`/fees/students/${studentId}/certificates/`, { params: { certificate_id: certificateId } }),
  /* Transfer Certificate (CBSE format) */
  getTransferCertificate:   (studentId) => api.get(`/fees/students/${studentId}/transfer-certificate/`),
  saveTransferCertificate:  (studentId, data) => api.post(`/fees/students/${studentId}/transfer-certificate/`, data),
  listTransferCertificates: (params) => api.get('/fees/transfer-certificates/', { params }),
  /* Character Certificate */
  getCharacterCertificate:   (studentId) => api.get(`/fees/students/${studentId}/character-certificate/`),
  saveCharacterCertificate:  (studentId, data) => api.post(`/fees/students/${studentId}/character-certificate/`, data),
  listCharacterCertificates: (params) => api.get('/fees/character-certificates/', { params }),
  /* Bonafide Certificate */
  getBonafideCertificate:    (studentId) => api.get(`/fees/students/${studentId}/bonafide-certificate/`),
  saveBonafideCertificate:   (studentId, data) => api.post(`/fees/students/${studentId}/bonafide-certificate/`, data),
  listBonafideCertificates:  (params) => api.get('/fees/bonafide-certificates/', { params }),
  /* Fee Management — Summary & Transactions */
  feeSummary:         (params) => api.get('/fees/summary/', { params }),
  feeSummaryHeadNames:(params) => api.get('/fees/summary/head-names/', { params }),
  feeTransactions:    (params) => api.get('/fees/transactions/', { params }),
  /* Administration > Accounting > Daily Expense */
  expenseHeads:        (params) => api.get('/fees/expense-heads/', { params }),
  createExpenseHead:   (data) => api.post('/fees/expense-heads/', data),
  updateExpenseHead:   (id, data) => api.patch(`/fees/expense-heads/${id}/`, data),
  deleteExpenseHead:   (id) => api.delete(`/fees/expense-heads/${id}/`),
  expenseSubheads:      (params) => api.get('/fees/expense-subheads/', { params }),
  createExpenseSubhead: (data) => api.post('/fees/expense-subheads/', data),
  updateExpenseSubhead: (id, data) => api.patch(`/fees/expense-subheads/${id}/`, data),
  deleteExpenseSubhead: (id) => api.delete(`/fees/expense-subheads/${id}/`),
  expenseAccounts:      (params) => api.get('/fees/expense-accounts/', { params }),
  createExpenseAccount: (data) => api.post('/fees/expense-accounts/', data),
  updateExpenseAccount: (id, data) => api.patch(`/fees/expense-accounts/${id}/`, data),
  deleteExpenseAccount: (id) => api.delete(`/fees/expense-accounts/${id}/`),
  totalFeeCollected:    () => api.get('/fees/expense-accounts/total-fee-collected/'),
  dailyExpenses:        (params) => api.get('/fees/daily-expenses/', { params }),
  createDailyExpense:   (data) => api.post('/fees/daily-expenses/', data),
  updateDailyExpense:   (id, data) => api.patch(`/fees/daily-expenses/${id}/`, data),
  deleteDailyExpense:   (id) => api.delete(`/fees/daily-expenses/${id}/`),
}

export const masterApi = {
  /* Session Master */
  sessions:           () => api.get('/masters/sessions/'),
  /* Class Master */
  classes:            (params) => api.get('/masters/classes/', { params }),
  createClass:        (data) => api.post('/masters/classes/', data),
  updateClass:        (id, data) => api.patch(`/masters/classes/${id}/`, data),
  deleteClass:        (id) => api.delete(`/masters/classes/${id}/`),
  toggleClassStatus:  (id) => api.post(`/masters/classes/${id}/toggle-status/`),
  /* Section Master (Independent) */
  getSectionMaster:       () => api.get('/masters/section-master/'),
  createSectionMaster:    (data) => api.post('/masters/section-master/', data),
  updateSectionMaster:    (id, data) => api.patch(`/masters/section-master/${id}/`, data),
  deleteSectionMaster:    (id) => api.delete(`/masters/section-master/${id}/`),
  toggleSectionMasterStatus: (id) => api.post(`/masters/section-master/${id}/toggle-status/`),
  /* Class Section Master (with class relationship) */
  sections:           (params) => api.get('/masters/sections/', { params }),
  createSection:      (data) => api.post('/masters/sections/', data),
  updateSection:      (id, data) => api.patch(`/masters/sections/${id}/`, data),
  deleteSection:      (id) => api.delete(`/masters/sections/${id}/`),
  toggleSectionStatus:(id) => api.post(`/masters/sections/${id}/toggle-status/`),
  /* House Master */
  getHouseMaster:       () => api.get('/masters/houses/'),
  createHouseMaster:    (data) => api.post('/masters/houses/', data),
  updateHouseMaster:    (id, data) => api.patch(`/masters/houses/${id}/`, data),
  deleteHouseMaster:    (id) => api.delete(`/masters/houses/${id}/`),
  toggleHouseMasterStatus: (id) => api.post(`/masters/houses/${id}/toggle-status/`),
  /* Blood Group Master */
  getBloodGroupMaster:       () => api.get('/masters/blood-groups/'),
  createBloodGroupMaster:    (data) => api.post('/masters/blood-groups/', data),
  updateBloodGroupMaster:    (id, data) => api.patch(`/masters/blood-groups/${id}/`, data),
  deleteBloodGroupMaster:    (id) => api.delete(`/masters/blood-groups/${id}/`),
  toggleBloodGroupMasterStatus: (id) => api.post(`/masters/blood-groups/${id}/toggle-status/`),
  /* School Info Master (singleton) */
  getSchoolInfo:      () => api.get('/masters/school-info/'),
  updateSchoolInfo:   (data, config) => api.patch('/masters/school-info/', data, config),
  /* Category Master */
  getCategoryMaster:       () => api.get('/masters/categories/'),
  createCategoryMaster:    (data) => api.post('/masters/categories/', data),
  updateCategoryMaster:    (id, data) => api.patch(`/masters/categories/${id}/`, data),
  deleteCategoryMaster:    (id) => api.delete(`/masters/categories/${id}/`),
  toggleCategoryMasterStatus: (id) => api.post(`/masters/categories/${id}/toggle-status/`),
  /* Religion Master */
  getReligionMaster:       () => api.get('/masters/religions/'),
  createReligionMaster:    (data) => api.post('/masters/religions/', data),
  updateReligionMaster:    (id, data) => api.patch(`/masters/religions/${id}/`, data),
  deleteReligionMaster:    (id) => api.delete(`/masters/religions/${id}/`),
  toggleReligionMasterStatus: (id) => api.post(`/masters/religions/${id}/toggle-status/`),
  /* Caste Master */
  getCasteMaster:       () => api.get('/masters/castes/'),
  createCasteMaster:    (data) => api.post('/masters/castes/', data),
  updateCasteMaster:    (id, data) => api.patch(`/masters/castes/${id}/`, data),
  deleteCasteMaster:    (id) => api.delete(`/masters/castes/${id}/`),
  toggleCasteMasterStatus: (id) => api.post(`/masters/castes/${id}/toggle-status/`),
  /* Attendance Master */
  getAttendanceMaster:       () => api.get('/masters/attendance-status/'),
  createAttendanceMaster:    (data) => api.post('/masters/attendance-status/', data),
  updateAttendanceMaster:    (id, data) => api.patch(`/masters/attendance-status/${id}/`, data),
  deleteAttendanceMaster:    (id) => api.delete(`/masters/attendance-status/${id}/`),
  toggleAttendanceMasterStatus: (id) => api.post(`/masters/attendance-status/${id}/toggle-status/`),
  /* Certificate Master */
  getCertificateMaster:       () => api.get('/masters/certificates/'),
  createCertificateMaster:    (data) => api.post('/masters/certificates/', data),
  updateCertificateMaster:    (id, data) => api.patch(`/masters/certificates/${id}/`, data),
  deleteCertificateMaster:    (id) => api.delete(`/masters/certificates/${id}/`),
  toggleCertificateMasterStatus: (id) => api.post(`/masters/certificates/${id}/toggle-status/`),
}

export const transportApi = {
  vehicles:             () => api.get('/transport/vehicles/'),
  createVehicle:        (data) => api.post('/transport/vehicles/', data),
  updateVehicle:        (id, data) => api.patch(`/transport/vehicles/${id}/`, data),
  deleteVehicle:        (id) => api.delete(`/transport/vehicles/${id}/`),
  /* Vehicle Company (Make) & Model Master */
  vehicleMakes:         () => api.get('/transport/makes/'),
  createVehicleMake:    (data) => api.post('/transport/makes/', data),
  updateVehicleMake:    (id, data) => api.patch(`/transport/makes/${id}/`, data),
  deleteVehicleMake:    (id) => api.delete(`/transport/makes/${id}/`),
  vehicleModels:        (params) => api.get('/transport/models/', { params }),
  createVehicleModel:   (data) => api.post('/transport/models/', data),
  updateVehicleModel:   (id, data) => api.patch(`/transport/models/${id}/`, data),
  deleteVehicleModel:   (id) => api.delete(`/transport/models/${id}/`),
  routes:               () => api.get('/transport/routes/'),
  createRoute:          (data) => api.post('/transport/routes/', data),
  updateRoute:          (id, data) => api.patch(`/transport/routes/${id}/`, data),
  deleteRoute:          (id) => api.delete(`/transport/routes/${id}/`),
  stops:                (params) => api.get('/transport/stops/', { params }),
  createStop:           (data) => api.post('/transport/stops/', data),
  updateStop:           (id, data) => api.patch(`/transport/stops/${id}/`, data),
  deleteStop:           (id) => api.delete(`/transport/stops/${id}/`),
  studentTransport:     (params) => api.get('/transport/students/', { params }),
  applyTransport:       (data) => api.post('/transport/students/', data),
  updateStudentTransport:(id, data) => api.patch(`/transport/students/${id}/`, data),
  removeStudentTransport:(id) => api.delete(`/transport/students/${id}/`),
  attendance:           (params) => api.get('/transport/attendance/', { params }),
  markAttendance:       (data) => api.post('/transport/attendance/', data),
  routeAttendance:      (params) => api.get('/transport/attendance/route/', { params }),
  saveRouteAttendance:  (data) => api.post('/transport/attendance/route/', data),
  buswiseCount:         (params) => api.get('/transport/buswise-count/', { params }),
  parts:                (params) => api.get('/transport/parts/', { params }),
  createPart:           (data) => api.post('/transport/parts/', data),
  updatePart:           (id, data) => api.patch(`/transport/parts/${id}/`, data),
  deletePart:           (id) => api.delete(`/transport/parts/${id}/`),
  dashboard:            () => api.get('/transport/dashboard/'),
  applyStudentTransport:(data) => api.post('/transport/apply/', data),
  promoteTransport:     () => api.get('/transport/promote/'),
  cloneTransport:       () => api.post('/transport/promote/'),
  /* Reports */
  usingTransportReport:   (params) => api.get('/transport/reports/using/', { params }),
  notUsingTransportReport:(params) => api.get('/transport/reports/not-using/', { params }),
}

export const inventoryApi = {
  dashboard:          () => api.get('/inventory/dashboard/'),
  /* Categories */
  categories:         () => api.get('/inventory/categories/'),
  createCategory:     (data) => api.post('/inventory/categories/', data),
  updateCategory:     (id, data) => api.patch(`/inventory/categories/${id}/`, data),
  deleteCategory:     (id) => api.delete(`/inventory/categories/${id}/`),
  /* Authors */
  authors:            () => api.get('/inventory/authors/'),
  createAuthor:       (data) => api.post('/inventory/authors/', data),
  updateAuthor:       (id, data) => api.patch(`/inventory/authors/${id}/`, data),
  deleteAuthor:       (id) => api.delete(`/inventory/authors/${id}/`),
  /* Publishers */
  publishers:         () => api.get('/inventory/publishers/'),
  createPublisher:    (data) => api.post('/inventory/publishers/', data),
  updatePublisher:    (id, data) => api.patch(`/inventory/publishers/${id}/`, data),
  deletePublisher:    (id) => api.delete(`/inventory/publishers/${id}/`),
  /* Books */
  books:              (params) => api.get('/inventory/books/', { params }),
  getBook:            (id) => api.get(`/inventory/books/${id}/`),
  createBook:         (formData) => api.post('/inventory/books/', formData, { headers: { 'Content-Type': 'multipart/form-data' } }),
  updateBook:         (id, formData) => api.patch(`/inventory/books/${id}/`, formData, { headers: { 'Content-Type': 'multipart/form-data' } }),
  deleteBook:         (id) => api.delete(`/inventory/books/${id}/`),
  /* Stock transactions */
  stockTransactions:  (params) => api.get('/inventory/stock-transactions/', { params }),
  createStockTransaction: (data) => api.post('/inventory/stock-transactions/', data),
}

export const admissionApi = {
  list:      (params) => api.get('/students/admissions/', { params }),
  create:    (data) => api.post('/students/admissions/', data),
  get:       (id) => api.get(`/students/admissions/${id}/`),
  update:    (id, data) => api.patch(`/students/admissions/${id}/`, data),
  delete:    (id) => api.delete(`/students/admissions/${id}/`),
  followUps: (params) => api.get('/students/follow-ups/', { params }),
  addFollowUp:(data) => api.post('/students/follow-ups/', data),
  promote:   (data) => api.post('/students/promote/', data),
}

export const frontdeskApi = {
  visitors:               (params) => api.get('/frontdesk/visitors/', { params }),
  addVisitor:             (data) => api.post('/frontdesk/visitors/', data),
  updateVisitor:          (id, data) => api.patch(`/frontdesk/visitors/${id}/`, data),
  shortLeaves:            (params) => api.get('/frontdesk/short-leaves/', { params }),
  addShortLeave:          (data) => api.post('/frontdesk/short-leaves/', data),
  updateShortLeave:       (id, data) => api.patch(`/frontdesk/short-leaves/${id}/`, data),
  approveShortLeave:      (id, action) => api.post(`/frontdesk/short-leaves/${id}/action/`, { action }),
  feedbacks:              (params) => api.get('/frontdesk/feedbacks/', { params }),
  addFeedback:            (data) => api.post('/frontdesk/feedbacks/', data),
  updateFeedback:         (id, data) => api.patch(`/frontdesk/feedbacks/${id}/`, data),
  authorisedPersons:      (params) => api.get('/frontdesk/authorised-persons/', { params }),
  addAuthorisedPerson:    (data) => api.post('/frontdesk/authorised-persons/', data),
  updateAuthorisedPerson: (id, data) => api.patch(`/frontdesk/authorised-persons/${id}/`, data),
  deleteAuthorisedPerson: (id) => api.delete(`/frontdesk/authorised-persons/${id}/`),
  hrmLetters:             (params) => api.get('/frontdesk/hrm-letters/', { params }),
  addHrmLetter:           (data) => api.post('/frontdesk/hrm-letters/', data),
  updateHrmLetter:        (id, data) => api.patch(`/frontdesk/hrm-letters/${id}/`, data),
  enquiryDashboard:       () => api.get('/frontdesk/enquiry-dashboard/'),
  /* HRM Candidates (Add HRM / List HRM / Add Letter) */
  hrmCandidates:          (params) => api.get('/frontdesk/hrm-candidates/', { params }),
  getHrmCandidate:        (id) => api.get(`/frontdesk/hrm-candidates/${id}/`),
  addHrmCandidate:        (formData) => api.post('/frontdesk/hrm-candidates/', formData, { headers: { 'Content-Type': 'multipart/form-data' } }),
  updateHrmCandidate:     (id, data) => api.patch(`/frontdesk/hrm-candidates/${id}/`, data),
  deleteHrmCandidate:     (id) => api.delete(`/frontdesk/hrm-candidates/${id}/`),
  /* Half Day */
  halfDayRecords:         (params) => api.get('/frontdesk/half-day/', { params }),
  getHalfDayRecord:       (id) => api.get(`/frontdesk/half-day/${id}/`),
  addHalfDayRecord:       (data) => api.post('/frontdesk/half-day/', data),
  updateHalfDayRecord:    (id, data) => api.patch(`/frontdesk/half-day/${id}/`, data),
  deleteHalfDayRecord:    (id) => api.delete(`/frontdesk/half-day/${id}/`),
  /* Half Day Requests — submitted from the Student App, reviewed here */
  halfDayRequests:        (params) => api.get('/frontdesk/half-day-requests/', { params }),
  approveHalfDayRequest:  (id, action, remarks) => api.post(`/frontdesk/half-day-requests/${id}/action/`, { action, remarks }),
}
