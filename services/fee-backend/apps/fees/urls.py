from django.urls import path
from . import views

urlpatterns = [
    path('heads/', views.FeeHeadListCreateView.as_view(), name='fee-head-list'),
    path('heads/<int:pk>/', views.FeeHeadDetailView.as_view(), name='fee-head-detail'),
    path('heads/promote/', views.PromoteFeeHeadsView.as_view(), name='fee-heads-promote'),
    path('amounts/', views.FeeAmountListCreateView.as_view(), name='fee-amount-list'),
    path('amounts/<int:pk>/', views.FeeAmountDetailView.as_view(), name='fee-amount-detail'),
    path('amounts/bulk-update/', views.FeeAmountBulkUpdateView.as_view(), name='fee-amount-bulk-update'),
    path('structures/', views.FeeStructureListCreateView.as_view(), name='fee-structure-list'),
    path('structures/<int:pk>/', views.FeeStructureDetailView.as_view(), name='fee-structure-detail'),
    path('discounts/heads/', views.DiscountHeadListCreateView.as_view(), name='discount-head-list'),
    path('discounts/heads/<int:pk>/', views.DiscountHeadDetailView.as_view(), name='discount-head-detail'),
    path('discounts/students/', views.StudentFeeDiscountView.as_view(), name='student-discount-list'),
    path('discounts/categories/', views.DiscountCategoryListCreateView.as_view(), name='discount-category-list'),
    path('discounts/categories/<int:pk>/', views.DiscountCategoryDetailView.as_view(), name='discount-category-detail'),
    path('discounts/categories/<int:pk>/preview/', views.DiscountCategoryPreviewView.as_view(), name='discount-category-preview'),
    path('pay/', views.PayFeeView.as_view(), name='pay-fee'),
    path('receipts/', views.FeeReceiptListView.as_view(), name='receipt-list'),
    path('receipts/<int:pk>/', views.FeeReceiptDetailView.as_view(), name='receipt-detail'),
    path('receipts/<int:pk>/cancel/', views.CancelReceiptView.as_view(), name='receipt-cancel'),
    path('reports/daily/', views.DailyCollectionReportView.as_view(), name='daily-collection'),
    path('reports/monthly/', views.MonthlyCollectionReportView.as_view(), name='monthly-collection'),
    path('reports/classwise/', views.ClasswiseCollectionReportView.as_view(), name='classwise-collection'),
    path('reports/headwise/', views.HeadwiseCollectionReportView.as_view(), name='headwise-collection'),
    path('defaulters/', views.FeeDefaulterView.as_view(), name='fee-defaulters'),
    path('books/sets/', views.BookSetListCreateView.as_view(), name='book-set-list'),
    path('books/sets/<int:pk>/', views.BookSetDetailView.as_view(), name='book-set-detail'),
    path('books/', views.BookListCreateView.as_view(), name='book-list'),
    path('books/<int:pk>/', views.BookDetailView.as_view(), name='book-detail'),
    path('books/sell/', views.BookSaleView.as_view(), name='book-sale'),
    path('uniforms/', views.UniformItemListCreateView.as_view(), name='uniform-list'),
    path('uniforms/<int:pk>/', views.UniformItemDetailView.as_view(), name='uniform-detail'),
    path('uniforms/sell/', views.UniformSaleView.as_view(), name='uniform-sale'),
    path('deposits/', views.DepositFeeListCreateView.as_view(), name='deposit-list'),
    path('deposits/<int:pk>/', views.DepositFeeDetailView.as_view(), name='deposit-detail'),
    path('additional/', views.AdditionalFeeListCreateView.as_view(), name='additional-fee-list'),
    path('additional/<int:pk>/', views.AdditionalFeeDetailView.as_view(), name='additional-fee-detail'),
    
    # Admission Queries
    path('admission-queries/', views.AdmissionQueryListCreateView.as_view(), name='admission-query-list'),
    path('admission-queries/<int:pk>/', views.AdmissionQueryDetailView.as_view(), name='admission-query-detail'),
    path('admission-queries/<int:pk>/status/', views.AdmissionQueryStatusUpdateView.as_view(), name='admission-query-status'),
    path('admission-queries/pay-registration/', views.PayRegistrationFeeView.as_view(), name='pay-registration-fee'),
    path('admission-queries/cancelled/', views.CancelledAdmissionsReportView.as_view(), name='cancelled-admissions'),
    path('admission-queries/<int:pk>/receipt/', views.RegistrationReceiptView.as_view(), name='registration-receipt'),
    path('admission-queries/<int:pk>/approve/', views.ApproveAdmissionView.as_view(), name='approve-admission'),
    path('admission-queries/<int:pk>/unapprove/', views.UnapproveAdmissionView.as_view(), name='unapprove-admission'),
    
    # Student Management
    path('students/change-admission-no/', views.ChangeAdmissionNoView.as_view(), name='change-admission-no'),
    path('students/search/', views.StudentSearchView.as_view(), name='student-search'),
    path('students/search-by-name/', views.StudentNameSearchView.as_view(), name='student-search-by-name'),
    path('students/strength/', views.ClasswiseStrengthView.as_view(), name='student-strength'),
    path('students/list/', views.StudentListReportView.as_view(), name='student-list-report'),
    path('students/id-card/', views.StudentIdCardListView.as_view(), name='student-id-card-list'),
    path('students/dynamic-report/', views.DynamicStudentReportView.as_view(), name='student-dynamic-report'),
    path('students/dynamic-report/<int:pk>/', views.DynamicStudentReportView.as_view(), name='student-dynamic-report-update'),
    path('students/<int:student_id>/profile/', views.StudentProfileView.as_view(), name='student-profile'),
    path('students/by-class/', views.StudentsByClassView.as_view(), name='students-by-class'),
    path('students/promote-class/', views.PromoteStudentsView.as_view(), name='promote-students'),
    path('students/change-section/', views.ChangeSectionView.as_view(), name='change-section'),

    # Sibling Management
    path('siblings/', views.SiblingGroupListView.as_view(), name='sibling-list'),
    path('siblings/generate/', views.GenerateSiblingsView.as_view(), name='sibling-generate'),
    path('siblings/<int:group_id>/', views.SiblingGroupDetailView.as_view(), name='sibling-detail'),
    path('students/<int:student_id>/pay/', views.PayStudentFeeView.as_view(), name='student-pay-fee'),
    path('students/<int:student_id>/detail/', views.StudentDetailUpdateView.as_view(), name='student-detail-update'),
    path('students/<int:student_id>/certificates/', views.StudentCertificateView.as_view(), name='student-certificates'),
    path('students/<int:student_id>/transfer-certificate/', views.TransferCertificateView.as_view(), name='student-transfer-certificate'),
    path('transfer-certificates/', views.TransferCertificateListView.as_view(), name='transfer-certificate-list'),
    path('students/tc-issued/', views.TcIssuedReportView.as_view(), name='tc-issued-report'),
    path('students/<int:student_id>/character-certificate/', views.CharacterCertificateView.as_view(), name='student-character-certificate'),
    path('character-certificates/', views.CharacterCertificateListView.as_view(), name='character-certificate-list'),
    path('students/<int:student_id>/bonafide-certificate/', views.BonafideCertificateView.as_view(), name='student-bonafide-certificate'),
    path('bonafide-certificates/', views.BonafideCertificateListView.as_view(), name='bonafide-certificate-list'),

    # Per-head, per-month discounts
    path('discounts/monthly/', views.StudentFeeHeadMonthDiscountView.as_view(), name='student-monthly-discount'),
    path('discounts/approvals/', views.DiscountApprovalListView.as_view(), name='discount-approval-list'),
    path('discounts/approvals/<int:pk>/action/', views.DiscountApprovalActionView.as_view(), name='discount-approval-action'),
    path('discounts/report/', views.DiscountReportView.as_view(), name='discount-report'),

    # Fee Management — Summary & Transactions
    path('summary/', views.FeeSummaryView.as_view(), name='fee-summary'),
    path('summary/head-names/', views.FeeHeadNamesView.as_view(), name='fee-summary-head-names'),
    path('transactions/', views.FeeTransactionView.as_view(), name='fee-transactions'),
    path('defaulters/period/', views.PeriodDefaulterView.as_view(), name='fee-defaulters-period'),
    path('defaulters/datewise/', views.DateWiseDefaulterView.as_view(), name='fee-defaulters-datewise'),

    # Student Ledger
    path('ledger/', views.StudentLedgerListView.as_view(), name='student-ledger-list'),
    path('ledger/<int:student_id>/', views.StudentLedgerDetailView.as_view(), name='student-ledger-detail'),
    path('bill/students/', views.FeeBillStudentsView.as_view(), name='fee-bill-students'),
    path('dashboard/', views.FeeDashboardView.as_view(), name='fee-dashboard'),
    path('activity-log/', views.ActivityLogView.as_view(), name='activity-log'),

    # Staff salary (reads admin-backend's tables via managed=False models)
    path('staff/departments/', views.StaffDepartmentListView.as_view(), name='staff-departments'),
    path('staff/salary/', views.StaffSalaryView.as_view(), name='staff-salary-list'),
    path('staff/salary/<int:staff_id>/', views.StaffSalaryView.as_view(), name='staff-salary-save'),

    # Razorpay online payment
    path('online-payment/create-order/', views.RazorpayCreateOrderView.as_view(), name='razorpay-create-order'),
    path('online-payment/verify/',       views.RazorpayVerifyPaymentView.as_view(), name='razorpay-verify'),
    path('online-payment/list/',         views.FeePaidOnlineListView.as_view(), name='fee-paid-online-list'),
]
