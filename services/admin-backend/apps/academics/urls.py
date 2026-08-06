from django.urls import path
from . import views

urlpatterns = [
    path('exam-types/', views.ExamTypeListCreateView.as_view(), name='exam-type-list'),
    path('exam-types/<int:pk>/', views.ExamTypeDetailView.as_view(), name='exam-type-detail'),
    # NOTE: SubjectAllocation URLs temporarily disabled
    # path('subject-allocations/', views.SubjectAllocationListCreateView.as_view(), name='subject-allocation-list'),
    # path('subject-allocations/<int:pk>/', views.SubjectAllocationDetailView.as_view(), name='subject-allocation-detail'),
    path('marks/', views.MarksListCreateView.as_view(), name='marks-list'),
    path('marks/bulk/', views.BulkMarksView.as_view(), name='marks-bulk'),
    path('remarks/', views.RemarkListCreateView.as_view(), name='remark-list'),
    path('remarks/<int:pk>/', views.RemarkDetailView.as_view(), name='remark-detail'),
    path('signatures/', views.SignatureMasterListCreateView.as_view(), name='signature-list'),
    path('signatures/<int:pk>/', views.SignatureMasterDetailView.as_view(), name='signature-detail'),
    path('signatures/class-teacher-lookup/', views.ClassTeacherLookupView.as_view(), name='signature-class-teacher-lookup'),
    path('student-subjects/', views.StudentSubjectView.as_view(), name='student-subjects'),
    # Academics
    path('grade-scale/', views.GradeScaleListCreateView.as_view(), name='grade-scale-list'),
    path('grade-scale/<int:pk>/', views.GradeScaleDetailView.as_view(), name='grade-scale-detail'),
    path('calculation/', views.CalculationMasterView.as_view(), name='calculation-master'),
    # CCE — Grade Master, Test Master, Assign Subject & Test
    path('grades/', views.GradeListCreateView.as_view(), name='grade-list'),
    path('grades/<int:pk>/', views.GradeDetailView.as_view(), name='grade-detail'),
    path('tests/', views.TestListCreateView.as_view(), name='test-list'),
    path('tests/<int:pk>/', views.TestDetailView.as_view(), name='test-detail'),
    path('test-schedule/', views.TestScheduleView.as_view(), name='test-schedule'),
    path('co-scholastic-subjects/', views.CoScholasticSubjectListCreateView.as_view(), name='co-scholastic-list'),
    path('co-scholastic-subjects/<int:pk>/', views.CoScholasticSubjectDetailView.as_view(), name='co-scholastic-detail'),
    path('co-scholastic-assignments/', views.CoScholasticAssignmentView.as_view(), name='co-scholastic-assignments'),
    path('assign-subject-test/', views.AssignSubjectTestView.as_view(), name='assign-subject-test'),
    # CCE — Marks Feeding
    path('marks-feeding/tests/', views.MarksFeedingTestsView.as_view(), name='marks-feeding-tests'),
    path('marks-feeding/subjects/', views.MarksFeedingSubjectsView.as_view(), name='marks-feeding-subjects'),
    path('marks-feeding/grid/', views.MarksFeedingGridView.as_view(), name='marks-feeding-grid'),
    path('marks-feeding/remarks/', views.MarksFeedingRemarksView.as_view(), name='marks-feeding-remarks'),
    # Date Sheet & Academic Notices
    path('date-sheets/', views.DateSheetListCreateView.as_view(), name='date-sheet-list'),
    path('date-sheets/<int:pk>/', views.DateSheetDetailView.as_view(), name='date-sheet-detail'),
    path('my-datesheet/', views.StudentDateSheetView.as_view(), name='my-datesheet'),
    path('student-notices/', views.StudentNoticeListCreateView.as_view(), name='student-notice-list'),
    path('student-notices/bulk-delete/', views.StudentNoticeBulkDeleteView.as_view(), name='student-notice-bulk-delete'),
    path('student-notices/<int:pk>/', views.StudentNoticeDetailView.as_view(), name='student-notice-detail'),
    path('my-notices/', views.StudentNoticeViewOnlyView.as_view(), name='my-notices'),
    path('staff-notices/', views.StaffNoticeListCreateView.as_view(), name='staff-notice-list'),
    path('staff-notices/<int:pk>/', views.StaffNoticeDetailView.as_view(), name='staff-notice-detail'),
    # Homework
    path('homework/subjects/', views.HomeworkSubjectsView.as_view(), name='homework-subjects'),
    path('homework/students/', views.HomeworkStudentsView.as_view(), name='homework-students'),
    path('homework/create/', views.HomeworkCreateView.as_view(), name='homework-create'),
    path('homework/', views.HomeworkListView.as_view(), name='homework-list'),
    path('homework/<int:pk>/', views.HomeworkDetailView.as_view(), name='homework-detail'),
    path('my-homework/', views.MyHomeworkView.as_view(), name='my-homework'),
    # Study Material — Chapters & Materials
    path('chapters/', views.ChapterListCreateView.as_view(), name='chapter-list'),
    path('chapters/<int:pk>/', views.ChapterDetailView.as_view(), name='chapter-detail'),
    path('study-materials/', views.StudyMaterialListCreateView.as_view(), name='study-material-list'),
    path('study-materials/<int:pk>/', views.StudyMaterialDetailView.as_view(), name='study-material-detail'),
    # Report Card
    path('report-card/', views.ReportCardView.as_view(), name='report-card'),
    # Newsfeed
    path('newsfeed/class-sections/', views.NewsfeedClassSectionsView.as_view(), name='newsfeed-class-sections'),
    path('newsfeed/', views.NewsfeedListCreateView.as_view(), name='newsfeed-list'),
    path('newsfeed/<int:pk>/', views.NewsfeedDetailView.as_view(), name='newsfeed-detail'),
    path('newsfeed/<int:pk>/likes/', views.NewsfeedLikesView.as_view(), name='newsfeed-likes'),
    path('newsfeed/<int:pk>/like/', views.NewsfeedLikeToggleView.as_view(), name='newsfeed-like-toggle'),
    path('newsfeed/<int:pk>/comments/', views.NewsfeedCommentListCreateView.as_view(), name='newsfeed-comments'),
    path('newsfeed/comments/<int:pk>/pin/', views.NewsfeedCommentPinView.as_view(), name='newsfeed-comment-pin'),
    path('newsfeed/comments/<int:pk>/', views.NewsfeedCommentDeleteView.as_view(), name='newsfeed-comment-delete'),
    path('my-newsfeed/', views.MyNewsfeedView.as_view(), name='my-newsfeed'),
    # Event Calendar — reuses NewsfeedClassSectionsView for the class/section
    # picker (generic, not newsfeed-specific — see that view's docstring).
    path('events/class-sections/', views.NewsfeedClassSectionsView.as_view(), name='event-class-sections'),
    path('events/', views.EventListCreateView.as_view(), name='event-list'),
    path('events/<int:pk>/', views.EventDetailView.as_view(), name='event-detail'),
    path('my-events/', views.MyEventsView.as_view(), name='my-events'),
    path('my-teacher-events/', views.MyTeacherEventsView.as_view(), name='my-teacher-events'),
]
