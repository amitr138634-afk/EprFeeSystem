import { useState, useEffect, useRef } from 'react'
import { useParams } from 'react-router-dom'
import { useQuery, useMutation } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import jsPDF from 'jspdf'
import html2canvas from 'html2canvas'
import { Save, Printer, FileDown, GraduationCap, CheckCircle2, Pencil } from 'lucide-react'
import { feeApi, masterApi } from '../../services/api'

const ROWS = [
  { key: 'name', label: 'Name of Student', type: 'text' },
  { key: 'guardian_name', label: "Father's/Guardian's Name", type: 'text' },
  { key: 'gender', label: 'Gender', type: 'select', options: [['M', 'Male'], ['F', 'Female']] },
  { key: 'roll_no', label: 'Roll No.', type: 'text' },
  { key: 'class_course', label: 'Class / Course', type: 'text' },
  { key: 'academic_year', label: 'Academic Year', type: 'text' },
  { key: 'purpose', label: 'Purpose (optional)', type: 'text' },
  { key: 'issue_date', label: 'Date of issue of certificate', type: 'date' },
  { key: 'remarks', label: 'Any other remarks', type: 'textarea' },
]

const emptyForm = () => Object.fromEntries(ROWS.map(r => [r.key, r.key === 'gender' ? 'M' : '']))

function fmtLong(d) {
  if (!d) return '_______________'
  return new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'long', year: 'numeric' })
}

export default function BonafideCertificateForm() {
  const { studentId } = useParams()
  const certRef = useRef(null)
  const [form, setForm] = useState(emptyForm())
  const [mode, setMode] = useState(null)

  const { data, isLoading, error } = useQuery({
    queryKey: ['bonafide-certificate', studentId],
    queryFn: () => feeApi.getBonafideCertificate(studentId).then(r => r.data),
  })

  const { data: school } = useQuery({
    queryKey: ['school-info-bc'],
    queryFn: () => masterApi.getSchoolInfo().then(r => r.data),
  })

  useEffect(() => {
    if (!data) return
    const { student, generated, ...fields } = data
    setForm(prev => ({ ...prev, ...fields }))
    setMode(generated ? 'view' : 'form')
  }, [data])

  const set = (k, v) => setForm(p => ({ ...p, [k]: v }))

  const saveMutation = useMutation({
    mutationFn: () => feeApi.saveBonafideCertificate(studentId, form),
    onSuccess: (res) => {
      setForm(prev => ({ ...prev, ...res.data }))
      setMode('view')
      toast.success(data?.generated ? 'Bonafide Certificate updated!' : 'Bonafide Certificate generated!')
    },
    onError: (err) => toast.error(err.response?.data?.detail || 'Failed to save certificate'),
  })

  const handlePrint = () => window.print()

  const handleDownloadPdf = async () => {
    if (!certRef.current) return
    const canvas = await html2canvas(certRef.current, { scale: 2, backgroundColor: '#ffffff' })
    const img = canvas.toDataURL('image/png')
    const pdf = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' })
    const pageWidth = pdf.internal.pageSize.getWidth()
    const pageHeight = (canvas.height * pageWidth) / canvas.width
    pdf.addImage(img, 'PNG', 0, 0, pageWidth, pageHeight)
    pdf.save(`Bonafide-Certificate-${form.name || studentId}.pdf`)
  }

  if (isLoading || mode === null) {
    return <div className="flex items-center justify-center py-24"><div className="w-8 h-8 border-3 border-emerald-600 border-t-transparent rounded-full animate-spin" /></div>
  }
  if (error) {
    return <div className="max-w-xl mx-auto bg-red-50 border border-red-200 text-red-700 rounded-lg p-4 text-sm">{error.response?.data?.detail || 'Failed to load student'}</div>
  }

  const honorific = form.gender === 'F' ? 'Ms.' : 'Mr.'
  const relation = form.gender === 'F' ? 'D/O' : 'S/O'
  const pronoun = form.gender === 'F' ? 'She' : 'He'

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-500/15 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0"><GraduationCap size={20} /></div>
          <div>
            <h1 className="text-xl font-bold text-gray-900 dark:text-white">Bonafide Certificate</h1>
            <p className="text-xs text-gray-500 dark:text-slate-400">{form.name}</p>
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
        <div className="card p-6 space-y-4 print:hidden">
          <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide">Edit details, then Generate</p>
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
                  {row.options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              )}
            </div>
          ))}
        </div>
      ) : (
        <div
          ref={certRef}
          className="mx-auto p-10 border-2 border-emerald-800 print:border print:shadow-none bg-white"
          style={{ fontFamily: 'Georgia, "Times New Roman", serif', color: '#1a1a1a', maxWidth: 780 }}
        >
          <div className="text-center mb-4">
            <p className="text-2xl font-bold text-emerald-800 tracking-wide">{school?.school_name || 'School Name'}</p>
            <p className="text-xs text-gray-500 mt-1">
              {[school?.address, school?.city].filter(Boolean).join(', ')}
              {school?.affiliation_board && <> · Affiliated to {school.affiliation_board}</>}
            </p>
            <hr className="my-3 border-emerald-800" />
          </div>

          <h2 className="text-center text-lg font-bold underline tracking-[0.3em] mb-8">BONAFIDE CERTIFICATE</h2>

          <div className="text-[15px] leading-loose text-justify space-y-4">
            <p>
              This is to certify that {honorific} <b>{form.name}</b> {relation} of {form.gender === 'F' ? 'Mr./Ms.' : 'Mr./Ms.'} <b>{form.guardian_name}</b>
              {' '}bearing Roll No. <b>{form.roll_no || '________'}</b> is a student of <b>{form.class_course || '________'}</b> for the
              {' '}academic year <b>{form.academic_year || '________'}</b>.
              {' '}{pronoun} is a bonafide student of <b>{school?.school_name || 'this school'}</b>.
            </p>
            {form.purpose && <p>This certificate is issued for the purpose of <b>{form.purpose}</b>.</p>}
            {form.remarks && <p>{form.remarks}</p>}
          </div>

          <div className="flex justify-between mt-16 text-sm">
            <div className="text-center">
              <div className="border-t border-gray-700 w-48 mb-1" />
              <p>Principal / Dean</p>
            </div>
            <div className="text-center">
              <div className="border-t border-gray-700 w-48 mb-1" />
              <p>{school?.school_name || 'School'} — {[school?.address, school?.city].filter(Boolean).join(', ') || 'Address'}</p>
            </div>
            <div className="text-center">
              <div className="border-t border-gray-700 w-32 mb-1" />
              <p>Date: {fmtLong(form.issue_date)}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
