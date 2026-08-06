import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { FileText, Printer, ArrowLeft, Clock } from 'lucide-react'
import { academicsApi, studentsApi } from '../../services/api'
import ReportCardDoc from './ReportCardDoc'

const listOf = (r) => r.data.results || r.data

const TERM_OPTIONS = [
  { value: 'term1', label: 'First Term' },
  { value: 'term2', label: 'Second Term' },
]

export default function GenerateReportCard() {
  const [classId, setClassId] = useState('')
  const [sectionId, setSectionId] = useState('')
  const [term, setTerm] = useState('')
  const [submitted, setSubmitted] = useState(null) // {classId, sectionId, term}

  const { data: classes = [] } = useQuery({
    queryKey: ['rc-classes'],
    queryFn: () => studentsApi.classMasters().then(listOf),
  })
  const { data: sections = [] } = useQuery({
    queryKey: ['rc-sections', classId],
    queryFn: () => studentsApi.sectionMasters({ class_id: classId }).then(listOf),
    enabled: !!classId,
  })

  const { data, isLoading } = useQuery({
    queryKey: ['report-card', submitted?.classId, submitted?.sectionId, submitted?.term],
    queryFn: () => academicsApi.reportCard({ class_id: submitted.classId, section_id: submitted.sectionId, term: submitted.term }).then(r => r.data),
    enabled: !!submitted && submitted.term === 'term1',
  })

  const onClassChange = (v) => { setClassId(v); setSectionId(''); setSubmitted(null) }
  const onSectionChange = (v) => { setSectionId(v); setSubmitted(null) }
  const onTermChange = (v) => { setTerm(v); setSubmitted(null) }
  const canSubmit = classId && sectionId && term

  /* ── Report cards view ────────────────────────────────────────────────── */
  if (submitted) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between print:hidden">
          <button onClick={() => setSubmitted(null)} className="btn-secondary flex items-center gap-1.5">
            <ArrowLeft size={15} /> Back to filters
          </button>
          {submitted.term === 'term1' && (
            <button onClick={() => window.print()} disabled={!data?.students?.length} className="btn-primary flex items-center gap-1.5">
              <Printer size={15} /> Print
            </button>
          )}
        </div>

        {submitted.term !== 'term1' ? (
          <div className="card p-16 text-center">
            <Clock size={40} className="text-gray-300 mx-auto mb-3" />
            <p className="text-sm text-gray-400">Second Term report cards aren't available yet — check back once Second Term marks are entered.</p>
          </div>
        ) : isLoading ? (
          <div className="card p-12 text-center text-sm text-gray-400">Loading report cards…</div>
        ) : !data?.students?.length ? (
          <div className="card p-12 text-center text-sm text-gray-400">No active students found for this class/section.</div>
        ) : (
          <div className="space-y-10 max-w-3xl mx-auto">
            {data.students.map(card => (
              <div key={card.student_id} className="report-card-page">
                <ReportCardDoc card={card} meta={data} />
              </div>
            ))}
          </div>
        )}

        <style>{`
          @media print {
            .report-card-page { break-after: page; }
            .report-card-page:last-child { break-after: auto; }
          }
        `}</style>
      </div>
    )
  }

  /* ── Filter form ───────────────────────────────────────────────────────── */
  return (
    <div className="space-y-4">
      <div>
        <h1 className="page-title">Generate Report Card</h1>
        <p className="page-sub">Select a class, section and exam type, then submit to open every student's report card.</p>
      </div>

      <div className="card p-5">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="form-label">Class</label>
            <select className="form-select" value={classId} onChange={e => onClassChange(e.target.value)}>
              <option value="">Select Class</option>
              {classes.map(c => <option key={c.id} value={c.id}>{c.class_name}</option>)}
            </select>
          </div>
          <div>
            <label className="form-label">Section</label>
            <select className="form-select" value={sectionId} disabled={!classId} onChange={e => onSectionChange(e.target.value)}>
              <option value="">{classId ? 'Select Section' : 'Select a class first'}</option>
              {sections.map(s => <option key={s.id} value={s.id}>{s.section_name}</option>)}
            </select>
          </div>
          <div>
            <label className="form-label">Exam Type</label>
            <select className="form-select" value={term} onChange={e => onTermChange(e.target.value)}>
              <option value="">Select Exam Type</option>
              {TERM_OPTIONS.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
            </select>
          </div>
        </div>
        <div className="mt-4 pt-4 border-t border-gray-100">
          <button onClick={() => setSubmitted({ classId, sectionId, term })} disabled={!canSubmit} className="btn-primary">
            Submit
          </button>
        </div>
      </div>

      <div className="card p-12 text-center">
        <FileText size={40} className="text-gray-300 mx-auto mb-3" />
        <p className="text-sm text-gray-400">Select class, section and exam type, then submit to view report cards.</p>
      </div>
    </div>
  )
}
