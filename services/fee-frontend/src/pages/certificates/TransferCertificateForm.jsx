import { useState, useEffect, useRef } from 'react'
import { useParams } from 'react-router-dom'
import { useQuery, useMutation } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import jsPDF from 'jspdf'
import html2canvas from 'html2canvas'
import { Save, Printer, FileDown, FileText, CheckCircle2, Pencil } from 'lucide-react'
import { feeApi, masterApi } from '../../services/api'

const listOf = (r) => r.data.results || r.data

// type: 'text' | 'textarea' | 'date' | 'date_class' | 'class_section' | 'class' | 'select'
const ROWS = [
  { key: 'nationality', label: 'Nationality', type: 'text' },
  { key: 'sc_st', label: 'Whether the candidate belongs to Schedule Caste or Schedule Tribe', type: 'text' },
  { key: 'first_admission', label: 'Date of first admission in the School with class', type: 'date_class', dateKey: 'first_admission_date', classKey: 'first_admission_class' },
  { key: 'dob_date', label: 'Date of birth (in Christian Era) according to Admission Register', type: 'date' },
  { key: 'last_class', label: 'Class in which the student last studied', type: 'class_section', classKey: 'last_class_studied', sectionKey: 'last_section_studied' },
  { key: 'last_exam_result', label: 'School/Board Annual examination last taken with result', type: 'text' },
  { key: 'failed_details', label: 'Whether failed, if so once/twice in the same class', type: 'text' },
  { key: 'subjects_studied', label: 'Subjects Studied', type: 'textarea' },
  { key: 'qualified_promotion_to', label: 'Whether qualified for promotion to the higher class, if so, to which class', type: 'class' },
  { key: 'dues_paid_upto', label: 'Month upto which the school dues paid', type: 'text' },
  { key: 'fee_concession', label: 'Any fee concession availed of; if so, the nature of such concession', type: 'text' },
  { key: 'total_working_days', label: 'Total No. of Working days', type: 'text' },
  { key: 'working_days_present', label: 'Total No. of working days present', type: 'text' },
  { key: 'ncc_scout_guide', label: 'Whether NCC Cadet/Boy Scout/Girl Guide (details may be given)', type: 'text' },
  { key: 'games_activities', label: 'Games played or extra curricular activities in which the student usually took part', type: 'textarea' },
  { key: 'general_conduct', label: 'General Conduct', type: 'select', options: ['EXCELLENT', 'VERY GOOD', 'GOOD', 'SATISFACTORY'] },
  { key: 'application_date', label: 'Date of application for certificate', type: 'date' },
  { key: 'issue_date', label: 'Date of issue of certificate', type: 'date' },
  { key: 'reason_for_leaving', label: 'Reasons for leaving the school', type: 'text' },
  { key: 'remarks', label: 'Any other remarks', type: 'textarea' },
]

const emptyForm = () => {
  const f = { sl_no: '', admission_no: '', student_name: '', father_guardian_name: '', mother_name: '' }
  for (const row of ROWS) {
    if (row.type === 'date_class') { f[row.dateKey] = ''; f[row.classKey] = '' }
    else if (row.type === 'class_section') { f[row.classKey] = ''; f[row.sectionKey] = '' }
    else f[row.key] = ''
  }
  return f
}

function fmtLong(d) {
  if (!d) return '_______________'
  return new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'long', year: 'numeric' })
}

function buildPreviewRows(form) {
  const rows = [
    ['Name of Student', form.student_name],
    ["Father's/Guardian's Name", form.father_guardian_name],
    ["Mother's Name", form.mother_name],
  ]
  for (const row of ROWS) {
    if (row.type === 'date_class') {
      rows.push([row.label, `${fmtLong(form[row.dateKey])}, ${form[row.classKey] || '____'}`])
    } else if (row.type === 'class_section') {
      rows.push([row.label, `${form[row.classKey] || '____'}${form[row.sectionKey] ? ' - ' + form[row.sectionKey] : ''}`])
    } else if (row.type === 'date') {
      rows.push([row.label, fmtLong(form[row.key])])
    } else {
      rows.push([row.label, form[row.key] || '________'])
    }
  }
  return rows
}

export default function TransferCertificateForm() {
  const { studentId } = useParams()
  const certRef = useRef(null)
  const [form, setForm] = useState(emptyForm())
  const [mode, setMode] = useState(null) // 'form' | 'view' — null until data loads

  const { data, isLoading, error } = useQuery({
    queryKey: ['transfer-certificate', studentId],
    queryFn: () => feeApi.getTransferCertificate(studentId).then(r => r.data),
  })

  const { data: school } = useQuery({
    queryKey: ['school-info-tc'],
    queryFn: () => masterApi.getSchoolInfo().then(r => r.data),
  })

  const { data: classes = [] } = useQuery({
    queryKey: ['classes-tc'],
    queryFn: () => masterApi.classes().then(listOf),
  })
  const { data: sections = [] } = useQuery({
    queryKey: ['sections-tc'],
    queryFn: () => masterApi.getSectionMaster().then(listOf),
  })

  useEffect(() => {
    if (!data) return
    const { student, generated, ...fields } = data
    setForm(prev => ({ ...prev, ...fields }))
    setMode(generated ? 'view' : 'form')
  }, [data])

  const set = (k, v) => setForm(p => ({ ...p, [k]: v }))

  const saveMutation = useMutation({
    mutationFn: () => feeApi.saveTransferCertificate(studentId, form),
    onSuccess: (res) => {
      setForm(prev => ({ ...prev, ...res.data }))
      setMode('view')
      toast.success(data?.generated ? 'Transfer Certificate updated!' : 'Transfer Certificate generated!')
    },
    onError: (err) => toast.error(err.response?.data?.detail || 'Failed to save certificate'),
  })

  const handlePrint = () => window.print()

  const handleDownloadPdf = async () => {
    if (!certRef.current) return
    const canvas = await html2canvas(certRef.current, { scale: 2, backgroundColor: '#f3ecd9' })
    const img = canvas.toDataURL('image/png')
    const pdf = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' })
    const pageWidth = pdf.internal.pageSize.getWidth()
    const pageHeight = (canvas.height * pageWidth) / canvas.width
    pdf.addImage(img, 'PNG', 0, 0, pageWidth, pageHeight)
    pdf.save(`TC-${form.admission_no || studentId}.pdf`)
  }

  if (isLoading || mode === null) {
    return <div className="flex items-center justify-center py-24"><div className="w-8 h-8 border-3 border-rose-600 border-t-transparent rounded-full animate-spin" /></div>
  }
  if (error) {
    return <div className="max-w-xl mx-auto bg-red-50 border border-red-200 text-red-700 rounded-lg p-4 text-sm">{error.response?.data?.detail || 'Failed to load student'}</div>
  }

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-rose-100 dark:bg-rose-500/15 flex items-center justify-center text-rose-600 dark:text-rose-400 shrink-0"><FileText size={20} /></div>
          <div>
            <h1 className="text-xl font-bold text-gray-900 dark:text-white">Transfer Certificate</h1>
            <p className="text-xs text-gray-500 dark:text-slate-400">{form.student_name} · {form.admission_no}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {mode === 'view' ? (
            <>
              <span className="badge-green"><CheckCircle2 size={11} className="mr-1" /> Generated</span>
              <button onClick={() => setMode('form')} className="btn-secondary"><Pencil size={16} /> Edit</button>
              <button onClick={handlePrint} className="btn-secondary"><Printer size={16} /> Print</button>
              <button onClick={handleDownloadPdf} className="btn-primary"><FileDown size={16} /> Download PDF</button>
            </>
          ) : (
            <button onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending} className="btn-primary">
              <Save size={16} /> {saveMutation.isPending ? 'Saving...' : (data?.generated ? 'Update Certificate' : 'Generate Certificate')}
            </button>
          )}
        </div>
      </div>

      {mode === 'form' ? (
        /* Editable form — one field per row */
        <div className="card p-6 space-y-4 print:hidden">
          <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide">Edit details, then Generate</p>

          <div>
            <label className="form-label">Sl. No.</label>
            <input className="form-input" value={form.sl_no} onChange={e => set('sl_no', e.target.value)} />
          </div>
          <div>
            <label className="form-label">Admission No.</label>
            <input className="form-input" value={form.admission_no} onChange={e => set('admission_no', e.target.value)} />
          </div>
          <div>
            <label className="form-label">Name of Student</label>
            <input className="form-input" value={form.student_name} onChange={e => set('student_name', e.target.value)} />
          </div>
          <div>
            <label className="form-label">Father's/Guardian's Name</label>
            <input className="form-input" value={form.father_guardian_name} onChange={e => set('father_guardian_name', e.target.value)} />
          </div>
          <div>
            <label className="form-label">Mother's Name</label>
            <input className="form-input" value={form.mother_name} onChange={e => set('mother_name', e.target.value)} />
          </div>

          {ROWS.map(row => (
            <div key={row.key}>
              <label className="form-label">{row.label}</label>

              {row.type === 'text' && (
                <input className="form-input" value={form[row.key] || ''} onChange={e => set(row.key, e.target.value)} />
              )}

              {row.type === 'textarea' && (
                <textarea className="form-input resize-none" rows={2} value={form[row.key] || ''} onChange={e => set(row.key, e.target.value)} />
              )}

              {row.type === 'date' && (
                <input type="date" className="form-input" value={form[row.key] || ''} onChange={e => set(row.key, e.target.value)} />
              )}

              {row.type === 'select' && (
                <select className="form-select" value={form[row.key] || ''} onChange={e => set(row.key, e.target.value)}>
                  <option value="">Select</option>
                  {row.options.map(o => <option key={o} value={o}>{o}</option>)}
                </select>
              )}

              {row.type === 'class' && (
                <select className="form-select" value={form[row.key] || ''} onChange={e => set(row.key, e.target.value)}>
                  <option value="">Select Class</option>
                  {classes.map(c => <option key={c.id} value={c.class_name}>{c.class_name}</option>)}
                </select>
              )}

              {row.type === 'date_class' && (
                <div className="grid grid-cols-2 gap-3">
                  <input type="date" className="form-input" value={form[row.dateKey] || ''} onChange={e => set(row.dateKey, e.target.value)} />
                  <select className="form-select" value={form[row.classKey] || ''} onChange={e => set(row.classKey, e.target.value)}>
                    <option value="">Select Class</option>
                    {classes.map(c => <option key={c.id} value={c.class_name}>{c.class_name}</option>)}
                  </select>
                </div>
              )}

              {row.type === 'class_section' && (
                <div className="grid grid-cols-2 gap-3">
                  <select className="form-select" value={form[row.classKey] || ''} onChange={e => set(row.classKey, e.target.value)}>
                    <option value="">Select Class</option>
                    {classes.map(c => <option key={c.id} value={c.class_name}>{c.class_name}</option>)}
                  </select>
                  <select className="form-select" value={form[row.sectionKey] || ''} onChange={e => set(row.sectionKey, e.target.value)}>
                    <option value="">Select Section</option>
                    {sections.map(s => <option key={s.id} value={s.section}>{s.section}</option>)}
                  </select>
                </div>
              )}
            </div>
          ))}
        </div>
      ) : (
        /* Generated certificate view — CBSE format, parchment style */
        <div
          ref={certRef}
          className="mx-auto p-10 border-2 border-[#6b5836] print:border print:shadow-none"
          style={{ background: 'radial-gradient(ellipse at center, #f6efdd 0%, #ecdfc0 100%)', fontFamily: 'Georgia, "Times New Roman", serif', color: '#2a2116', maxWidth: 820 }}
        >
          <div className="flex items-start justify-end mb-2">
            {school?.registration_no && <span className="text-xs text-gray-600">AFF: {school.registration_no}</span>}
          </div>
          <div className="text-center mb-3">
            <div className="flex items-center justify-center gap-3">
              {school?.logo && <img src={school.logo} alt="" className="w-14 h-14 object-contain" />}
              <div>
                <p className="text-2xl font-bold tracking-wide">{school?.school_name || 'School Name'}</p>
                <p className="text-xs mt-1">
                  {[school?.address, school?.city].filter(Boolean).join(', ')}
                  {school?.affiliation_board && <> · Affiliated to {school.affiliation_board}</>}
                </p>
              </div>
            </div>
          </div>

          <h2 className="text-center text-lg font-bold underline tracking-[0.3em] mb-5">TRANSFER CERTIFICATE</h2>

          <div className="flex justify-between text-sm mb-3 font-semibold">
            <span>Sl. No. <span className="italic font-normal">{form.sl_no || '________'}</span></span>
            <span>Admission No. <span className="italic font-normal">{form.admission_no}</span></span>
          </div>

          <table className="w-full text-[13.5px] leading-relaxed">
            <tbody>
              {buildPreviewRows(form).map(([label, value], i) => (
                <tr key={i}>
                  <td className="align-top w-5 font-semibold">{i + 1}</td>
                  <td className="align-top">
                    {label} <span className="italic font-bold">{value}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="flex justify-between mt-16 text-sm">
            <div className="text-center">
              <div className="border-t border-gray-700 w-40 mb-1" />
              <p>Class Teacher</p>
            </div>
            <div className="text-center">
              <div className="border-t border-gray-700 w-40 mb-1" />
              <p>Principal</p>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
