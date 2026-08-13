import { useEffect } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import useAuthStore from './store/authStore'
import Layout from './components/layout/Layout'
import Login from './pages/auth/Login'
import Dashboard from './pages/Dashboard'

// Existing fee pages
import FeeHeads from './pages/fees/FeeHeads'
import AdditionalHeadMaster from './pages/fees/AdditionalHeadMaster'
import DefineFeeAmount from './pages/fees/DefineFeeAmount'
import ConfigureDiscountHeads from './pages/fees/ConfigureDiscountHeads'
import FeeBillGeneration from './pages/fees/FeeBillGeneration'
import PayFee from './pages/fees/PayFee'
import ReceiptHistory from './pages/fees/ReceiptHistory'
import DailyCollection from './pages/fees/DailyCollection'
import MonthlyCollectionReport from './pages/fees/MonthlyCollectionReport'
import ClasswiseCollectionReport from './pages/fees/ClasswiseCollectionReport'
import HeadwiseCollectionReport from './pages/fees/HeadwiseCollectionReport'
import FeeDefaulters from './pages/fees/FeeDefaulters'
import BookSets from './pages/fees/BookSets'
import Uniforms from './pages/fees/Uniforms'
import SellUniform from './pages/fees/SellUniform'
import UniformInvoicePrint from './pages/fees/UniformInvoicePrint'
import UniformSaleHistory from './pages/fees/UniformSaleHistory'
import UniformReturn from './pages/fees/UniformReturn'
import UniformReturnPrint from './pages/fees/UniformReturnPrint'
import UniformReports from './pages/fees/UniformReports'
import TransportStudents from './pages/transport/TransportStudents'
import NotUsingTransport from './pages/transport/NotUsingTransport'
import BuswiseList from './pages/transport/BuswiseList'
import RoutewiseList from './pages/transport/RoutewiseList'
import StopwiseList from './pages/transport/StopwiseList'
import TransportAttendance from './pages/transport/TransportAttendance'
import RouteMasterPage from './pages/transport/RouteMasterPage'
import BusMasterPage from './pages/transport/BusMasterPage'
import StopMasterPage from './pages/transport/StopMasterPage'
import VehicleCompanyModelMaster from './pages/transport/VehicleCompanyModelMaster'
import AdmissionList from './pages/students/AdmissionList'
import PromoteStudent from './pages/students/PromoteStudent'
import DemoteStudent from './pages/students/DemoteStudent'
import SearchStudent from './pages/students/SearchStudent'
import DynamicReport from './pages/students/DynamicReport'
import StudentEditMaster from './pages/students/StudentEditMaster'
import IDCard from './pages/students/IDCard'
import IDCardPrint from './pages/students/IDCardPrint'
import ClasswiseStrength from './pages/students/ClasswiseStrength'
import TcIssuedReport from './pages/students/TcIssuedReport'
import AdmitCard from './pages/students/AdmitCard'
import AdmitCardPrint from './pages/students/AdmitCardPrint'
import CancelledAdmissions from './pages/students/CancelledAdmissions'
import CreateSibling from './pages/students/CreateSibling'
import StudentListReport from './pages/students/StudentListReport'
import ChangeAdmissionNo from './pages/students/ChangeAdmissionNo'
import AdmissionQuery from './pages/frontdesk/AdmissionQuery'
import VisitorList from './pages/frontdesk/VisitorList'
import Feedbacks from './pages/frontdesk/Feedbacks'
import AddHRM from './pages/frontdesk/AddHRM'
import ListHRM from './pages/frontdesk/ListHRM'
import AddLetter from './pages/frontdesk/AddLetter'
import AddHalfDay from './pages/frontdesk/AddHalfDay'
import HalfDayList from './pages/frontdesk/HalfDayList'
import HalfDaySlip from './pages/frontdesk/HalfDaySlip'
import HalfDayRequestList from './pages/frontdesk/HalfDayRequestList'
import AddShortLeave from './pages/frontdesk/AddShortLeave'
import ShortLeaveList from './pages/frontdesk/ShortLeaveList'
import ChangeSection from './pages/students/ChangeSection'
import SalaryDetail from './pages/administration/SalaryDetail'
import DailyExpense from './pages/administration/DailyExpense'
import GenerateSalary from './pages/administration/GenerateSalary'
import BankLetter from './pages/administration/BankLetter'
import BankLetterPrint from './pages/administration/BankLetterPrint'
import UserMenuAccess from './pages/administration/UserMenuAccess'
import ClassMaster from './pages/masters/ClassMaster'
import SectionMaster from './pages/masters/SectionMaster'
import SecMaster from './pages/masters/SecMaster'
import SessionMaster from './pages/masters/SessionMaster'
import HouseMaster from './pages/masters/HouseMaster'
import BloodGroupMaster from './pages/masters/BloodGroupMaster'
import SchoolMaster from './pages/masters/SchoolMaster'
import CategoryMaster from './pages/masters/CategoryMaster'
import ReligionMaster from './pages/masters/ReligionMaster'
import CasteMaster from './pages/masters/CasteMaster'
import AttendanceMaster from './pages/masters/AttendanceMaster'
import CertificateMaster from './pages/masters/CertificateMaster'
import ActivityLog from './pages/masters/ActivityLog'
import CharacterCertificate from './pages/certificates/CharacterCertificate'
import CharacterCertificateForm from './pages/certificates/CharacterCertificateForm'
import TransferCertificate from './pages/certificates/TransferCertificate'
import TransferCertificateForm from './pages/certificates/TransferCertificateForm'
import BonafideCertificate from './pages/certificates/BonafideCertificate'
import BonafideCertificateForm from './pages/certificates/BonafideCertificateForm'

// Fee Management
import PayFeeNew from './pages/feemgmt/PayFee'
import StudentProfile from './pages/feemgmt/StudentProfile'
import PayFeePage from './pages/feemgmt/PayFeePage'
import ReceiptView from './pages/feemgmt/ReceiptView'
import CompleteDetailPage from './pages/feemgmt/CompleteDetailPage'
import ApplyTransportPage from './pages/feemgmt/ApplyTransportPage'
import ApplyDiscountPage from './pages/feemgmt/ApplyDiscountPage'
import CertificateUploadPage from './pages/feemgmt/CertificateUploadPage'
import FeeSummary from './pages/feemgmt/FeeSummary'
import FeeTransaction from './pages/feemgmt/FeeTransaction'
import DefaulterReport from './pages/feemgmt/DefaulterReport'
import DateWiseDefaulterReport from './pages/feemgmt/DateWiseDefaulterReport'
import StudentLedgerList from './pages/feemgmt/StudentLedgerList'
import StudentLedgerDetail from './pages/feemgmt/StudentLedgerDetail'
import DiscountApprovals from './pages/feemgmt/DiscountApprovals'
import DiscountReport from './pages/feemgmt/DiscountReport'

// Book Inventory
import InventoryDashboard from './pages/inventory/InventoryDashboard'
import BookList from './pages/inventory/BookList'
import InventoryCategoryMaster from './pages/inventory/CategoryMaster'
import AuthorMaster from './pages/inventory/AuthorMaster'
import PublisherMaster from './pages/inventory/PublisherMaster'
import StockTransactions from './pages/inventory/StockTransactions'
import InventoryReports from './pages/inventory/InventoryReports'

// Placeholder for unbuilt pages
import { Clock } from 'lucide-react'
function CS({ title }) {
  return (
    <div className="flex flex-col items-center justify-center min-h-[400px] text-center px-4">
      <div className="w-20 h-20 bg-teal-100 rounded-3xl flex items-center justify-center mx-auto mb-5 animate-pulse">
        <Clock size={36} className="text-teal-500" />
      </div>
      <h2 className="text-xl font-bold text-gray-800 mb-2">{title || 'Coming Soon'}</h2>
      <p className="text-gray-400 text-sm max-w-xs">This feature is under development.</p>
    </div>
  )
}

function PrivateRoute({ children }) {
  const { isAuthenticated } = useAuthStore()
  return isAuthenticated ? children : <Navigate to="/login" replace />
}

export default function App() {
  const initAuth = useAuthStore((s) => s.initAuth)
  const refreshMenus = useAuthStore((s) => s.refreshMenus)
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  // Cross-panel switch (?access=&refresh= from the other panel) is adopted
  // in authStore.js at module load time, not here — PrivateRoute reads
  // isAuthenticated synchronously on the very first render, before this
  // effect could ever run. By the time initAuth() runs below, the new
  // tokens are already in localStorage and the URL already stripped.
  useEffect(() => {
    initAuth()
  }, [initAuth])
  useEffect(() => { if (isAuthenticated) refreshMenus() }, [isAuthenticated, refreshMenus])

  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/" element={<PrivateRoute><Layout /></PrivateRoute>}>
        <Route index element={<Dashboard />} />

        {/* ── Fee Setup ──────────────────────────────────────────── */}
        <Route path="fees/heads"              element={<FeeHeads />} />
        <Route path="fees/structure"          element={<DefineFeeAmount />} />
        <Route path="fees/setup/teacher-extra"element={<CS title="Teacher Extra Heads" />} />
        <Route path="fees/setup/discounts"    element={<ConfigureDiscountHeads />} />
        <Route path="fees/setup/additional"   element={<AdditionalHeadMaster />} />
        <Route path="fees/setup/deposit"      element={<CS title="Deposit Fee Management" />} />

        {/* ── Fee Collection ─────────────────────────────────────── */}
        <Route path="fees/pay"                element={<PayFee />} />
        <Route path="fees/pay-extra"          element={<CS title="Pay Extra Fee" />} />
        <Route path="fees/late-fine"          element={<CS title="Late Fine Calculation" />} />
        <Route path="fees/reverify"           element={<CS title="Reverify Payment" />} />
        <Route path="fees/bill-generation"    element={<FeeBillGeneration />} />

        {/* ── Fee Management (New) ───────────────────────────────── */}
        <Route path="feemgmt/pay-fee"         element={<PayFeeNew />} />
        <Route path="feemgmt/student-profile/:studentId" element={<StudentProfile />} />
        <Route path="feemgmt/student-profile/:studentId/pay-fee"          element={<PayFeePage />} />
        <Route path="feemgmt/student-profile/:studentId/complete-detail"  element={<CompleteDetailPage />} />
        <Route path="feemgmt/student-profile/:studentId/apply-transport"  element={<ApplyTransportPage />} />
        <Route path="feemgmt/student-profile/:studentId/apply-discount"   element={<ApplyDiscountPage />} />
        <Route path="feemgmt/student-profile/:studentId/certificates"    element={<CertificateUploadPage />} />
        <Route path="feemgmt/receipt/:recNo"  element={<ReceiptView />} />
        <Route path="feemgmt/fee-summary"     element={<FeeSummary />} />
        <Route path="feemgmt/fee-transaction" element={<FeeTransaction />} />
        <Route path="feemgmt/defaulter-report" element={<DefaulterReport />} />
        <Route path="feemgmt/discount-approvals" element={<DiscountApprovals />} />

        {/* ── Book Inventory ──────────────────────────────────────── */}
        <Route path="feemgmt/inventory/dashboard"  element={<InventoryDashboard />} />
        <Route path="feemgmt/inventory/books"      element={<BookList />} />
        <Route path="feemgmt/inventory/categories" element={<InventoryCategoryMaster />} />
        <Route path="feemgmt/inventory/authors"    element={<AuthorMaster />} />
        <Route path="feemgmt/inventory/publishers" element={<PublisherMaster />} />
        <Route path="feemgmt/inventory/stock"      element={<StockTransactions />} />
        <Route path="feemgmt/inventory/reports"    element={<InventoryReports />} />

        {/* ── Books ─────────────────────────────────────────────── */}
        <Route path="fees/books/sets"         element={<BookSets />} />
        <Route path="fees/books/inventory"    element={<CS title="Book Inventory" />} />
        <Route path="fees/books/sell"         element={<CS title="Sell Book Set" />} />
        <Route path="fees/books/receipts"     element={<CS title="Book Sales Receipts" />} />

        {/* ── Uniforms ──────────────────────────────────────────── */}
        <Route path="fees/uniforms"                    element={<Uniforms />} />
        <Route path="fees/uniforms/stock"              element={<CS title="Stock Management" />} />
        <Route path="fees/uniforms/sell"               element={<SellUniform />} />
        <Route path="fees/uniforms/invoice/:id"        element={<UniformInvoicePrint />} />
        <Route path="fees/uniforms/tracking"           element={<UniformSaleHistory />} />
        <Route path="fees/uniforms/returns"            element={<UniformReturn />} />
        <Route path="fees/uniforms/returns/:id/print"  element={<UniformReturnPrint />} />
        <Route path="fees/uniforms/reports"            element={<UniformReports />} />

        {/* ── History & Ledger ───────────────────────────────────── */}
        <Route path="fees/receipts"           element={<ReceiptHistory />} />
        <Route path="fees/late-fine-history"  element={<CS title="Previous Late Fine" />} />
        <Route path="fees/ledger"             element={<StudentLedgerList />} />
        <Route path="feemgmt/student-ledger/:studentId" element={<StudentLedgerDetail />} />

        {/* ── Fee Reports ────────────────────────────────────────── */}
        <Route path="fees/reports/daily"      element={<DailyCollection />} />
        <Route path="fees/reports/monthly"    element={<MonthlyCollectionReport />} />
        <Route path="fees/reports/classwise"  element={<ClasswiseCollectionReport />} />
        <Route path="fees/reports/headwise"   element={<HeadwiseCollectionReport />} />
        <Route path="fees/reports/payment-mode" element={<CS title="Payment Mode Report" />} />
        <Route path="fees/reports/discount"   element={<DiscountReport />} />
        <Route path="fees/reports/cheque"     element={<CS title="Cheque Status Report" />} />
        <Route path="fees/reports/audit"      element={<CS title="Audit Log Report" />} />
        <Route path="fees/defaulters"         element={<FeeDefaulters />} />
        <Route path="fees/defaulters/datewise" element={<DateWiseDefaulterReport />} />

        {/* ── Transport ─────────────────────────────────────────── */}
        <Route path="transport/vehicles"               element={<BusMasterPage />} />
        <Route path="transport/routes"                 element={<RouteMasterPage />} />
        <Route path="transport/students"               element={<TransportStudents />} />
        <Route path="transport/students/not-using"     element={<NotUsingTransport />} />
        <Route path="transport/setup/bus"              element={<BusMasterPage />} />
        <Route path="transport/setup/stop"             element={<StopMasterPage />} />
        <Route path="transport/setup/promote"          element={<CS title="Promote Route / Stop" />} />
        <Route path="transport/setup/vehicle-details"  element={<VehicleCompanyModelMaster />} />
        <Route path="transport/setup/parts"            element={<CS title="Vehicle Parts" />} />
        <Route path="transport/listing/buswise"        element={<BuswiseList />} />
        <Route path="transport/listing/routewise"      element={<RoutewiseList />} />
        <Route path="transport/listing/stopwise"       element={<StopwiseList />} />
        <Route path="transport/listing/bus-count"      element={<CS title="Bus-wise Student Count" />} />
        <Route path="transport/attendance"             element={<TransportAttendance />} />
        <Route path="transport/apply"                  element={<CS title="Apply Transport" />} />

        {/* ── Students ──────────────────────────────────────────── */}
        <Route path="students/admissions"         element={<AdmissionList />} />
        <Route path="students/dynamic-report"     element={<DynamicReport />} />
        <Route path="students/change-admission-no"element={<ChangeAdmissionNo />} />
        <Route path="students/cbse-form"          element={<CS title="CBSE Registration Form" />} />
        <Route path="students/search"             element={<SearchStudent />} />
        <Route path="students/admit-card"         element={<AdmitCard />} />
        <Route path="students/admit-card/print"   element={<AdmitCardPrint />} />
        <Route path="students/id-card"            element={<IDCard />} />
        <Route path="students/id-card/print"      element={<IDCardPrint />} />
        <Route path="students/edit-master"        element={<StudentEditMaster />} />
        <Route path="students/change-section"     element={<ChangeSection />} />
        <Route path="students/sibling"            element={<CreateSibling />} />
        <Route path="students/promote"            element={<PromoteStudent />} />
        <Route path="students/demote"             element={<DemoteStudent />} />
        <Route path="students/reports/strength"   element={<ClasswiseStrength />} />
        <Route path="students/reports/list"       element={<StudentListReport />} />
        <Route path="students/reports/cancelled"  element={<CancelledAdmissions />} />
        <Route path="students/reports/tc"         element={<TcIssuedReport />} />
        <Route path="students/reports/age"        element={<CS title="Age Calculator Report" />} />
        <Route path="students/reports/category"   element={<CS title="Admission Category Report" />} />

        {/* ── Frontdesk ─────────────────────────────────────────── */}
        <Route path="frontdesk/visitors"              element={<VisitorList />} />
        <Route path="frontdesk/feedbacks"             element={<Feedbacks />} />
        <Route path="frontdesk/add-feedback"          element={<CS title="Add Feedback" />} />
        <Route path="frontdesk/setup/authorised"      element={<CS title="Authorised Persons" />} />
        <Route path="frontdesk/setup/followup"        element={<CS title="Follow Up Master" />} />
        <Route path="frontdesk/setup/halfday"         element={<CS title="Halfday Approval Master" />} />
        <Route path="frontdesk/short-leaves/add"          element={<AddShortLeave />} />
        <Route path="frontdesk/short-leaves/edit/:id"    element={<AddShortLeave />} />
        <Route path="frontdesk/short-leaves/list"        element={<ShortLeaveList />} />
        <Route path="frontdesk/enquiry/query"         element={<AdmissionQuery />} />
        <Route path="frontdesk/enquiry/dashboard"     element={<CS title="Enquiry Dashboard" />} />
        <Route path="frontdesk/enquiry/followup"      element={<CS title="Enquiry Follow Up" />} />
        <Route path="frontdesk/enquiry/test-subjects" element={<CS title="Test Subjects" />} />
        <Route path="frontdesk/enquiry/remarks"       element={<CS title="Remark Master" />} />
        <Route path="frontdesk/hrm/add"               element={<AddHRM />} />
        <Route path="frontdesk/hrm/list"              element={<ListHRM />} />
        <Route path="frontdesk/hrm/letter"            element={<AddLetter />} />
        <Route path="frontdesk/half-day/add"          element={<AddHalfDay />} />
        <Route path="frontdesk/half-day/list"         element={<HalfDayList />} />
        <Route path="frontdesk/half-day/requests"     element={<HalfDayRequestList />} />
        <Route path="frontdesk/half-day/:id"          element={<HalfDaySlip />} />
        <Route path="frontdesk/half-day/:id/edit"     element={<AddHalfDay />} />

        {/* ── Certificates ───────────────────────────────────────── */}
        <Route path="certificates/character" element={<CharacterCertificate />} />
        <Route path="certificates/character/:studentId" element={<CharacterCertificateForm />} />
        <Route path="certificates/transfer"  element={<TransferCertificate />} />
        <Route path="certificates/transfer/:studentId" element={<TransferCertificateForm />} />
        <Route path="certificates/bonafide"  element={<BonafideCertificate />} />
        <Route path="certificates/bonafide/:studentId" element={<BonafideCertificateForm />} />

        {/* ── Master ─────────────────────────────────────────────── */}
        <Route path="masters/classes"                 element={<ClassMaster />} />
        <Route path="masters/sec-master"              element={<SecMaster />} />
        <Route path="masters/sections"                element={<SectionMaster />} />
        <Route path="masters/sessions"                element={<SessionMaster />} />
        <Route path="masters/routes"                  element={<RouteMasterPage />} />
        <Route path="masters/buses"                   element={<BusMasterPage />} />
        <Route path="masters/stops"                   element={<StopMasterPage />} />
        <Route path="masters/houses"                  element={<HouseMaster />} />
        <Route path="masters/blood-groups"            element={<BloodGroupMaster />} />
        <Route path="masters/school-info"             element={<SchoolMaster />} />
        <Route path="masters/categories"              element={<CategoryMaster />} />
        <Route path="masters/religions"               element={<ReligionMaster />} />
        <Route path="masters/castes"                  element={<CasteMaster />} />
        <Route path="masters/attendance-status"       element={<AttendanceMaster />} />
        <Route path="masters/certificates"            element={<CertificateMaster />} />
        <Route path="masters/activity-log"            element={<ActivityLog />} />

        {/* ── Administration ─────────────────────────────────────── */}
        <Route path="administration/salary-detail"    element={<SalaryDetail />} />
        <Route path="administration/daily-expense"    element={<DailyExpense />} />
        <Route path="administration/generate-salary"  element={<GenerateSalary />} />
        <Route path="administration/bank-letter"      element={<BankLetter />} />
        <Route path="administration/bank-letter/print" element={<BankLetterPrint />} />
        <Route path="user-access" element={<UserMenuAccess />} />
      </Route>
    </Routes>
  )
}
