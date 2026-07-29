import { useState, useEffect, useRef } from 'react'
import { useParams } from 'react-router-dom'
import { useQuery, useMutation } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import jsPDF from 'jspdf'
import html2canvas from 'html2canvas'
import { Save, Printer, FileDown, Award, CheckCircle2, Pencil } from 'lucide-react'
import { feeApi, masterApi } from '../../services/api'

const ROWS = [
  { key: 'name', label: 'Name of Student', type: 'text' },
  { key: 'father_name', label: "Father's Name", type: 'text' },
  { key: 'mother_name', label: "Mother's Name", type: 'text' },
  { key: 'gender', label: 'Gender', type: 'select', options: [['M', 'Male'], ['F', 'Female']] },
  { key: 'village', label: 'Village', type: 'text' },
  { key: 'post_office', label: 'Post Office (P.O.)', type: 'text' },
  { key: 'police_station', label: 'Police Station (P.S.)', type: 'text' },
  { key: 'district', label: 'District', type: 'text' },
  { key: 'known_since_years', label: 'Known since (No. of years)', type: 'text' },
  { key: 'citizenship', label: 'Citizenship (by birth)', type: 'text' },
  { key: 'issue_date', label: 'Date of issue of certificate', type: 'date' },
  { key: 'remarks', label: 'Any other remarks', type: 'textarea' },
]

const emptyForm = () => Object.fromEntries(ROWS.map(r => [r.key, r.key === 'gender' ? 'M' : r.key === 'citizenship' ? 'India' : '']))

function fmtLong(d) {
  if (!d) return '_______________'
  return new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'long', year: 'numeric' })
}

function pronouns(gender) {
  return gender === 'F'
    ? { childOf: 'daughter', he: 'She', him: 'her', his: 'her' }
    : { childOf: 'son', he: 'He', him: 'him', his: 'his' }
}

export default function CharacterCertificateForm() {
  const { studentId } = useParams()
  const certRef = useRef(null)
  const [form, setForm] = useState(emptyForm())
  const [mode, setMode] = useState(null)

  const { data, isLoading, error } = useQuery({
    queryKey: ['character-certificate', studentId],
    queryFn: () => feeApi.getCharacterCertificate(studentId).then(r => r.data),
  })

  const { data: school } = useQuery({
    queryKey: ['school-info-cc'],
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
    mutationFn: () => feeApi.saveCharacterCertificate(studentId, form),
    onSuccess: (res) => {
      setForm(prev => ({ ...prev, ...res.data }))
      setMode('view')
      toast.success(data?.generated ? 'Character Certificate updated!' : 'Character Certificate generated!')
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
    pdf.save(`Character-Certificate-${form.name || studentId}.pdf`)
  }

  if (isLoading || mode === null) {
    return <div className="flex items-center justify-center py-24"><div className="w-8 h-8 border-3 border-blue-600 border-t-transparent rounded-full animate-spin" /></div>
  }
  if (error) {
    return <div className="max-w-xl mx-auto bg-red-50 border border-red-200 text-red-700 rounded-lg p-4 text-sm">{error.response?.data?.detail || 'Failed to load student'}</div>
  }

  const p = pronouns(form.gender)

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-100 dark:bg-blue-500/15 flex items-center justify-center text-blue-600 dark:text-blue-400 shrink-0"><Award size={20} /></div>
          <div>
            <h1 className="text-xl font-bold text-gray-900 dark:text-white">Character Certificate</h1>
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
          className="mx-auto p-10 border-2 border-[#1a3c6b] print:border print:shadow-none bg-white"
          style={{ fontFamily: 'Georgia, "Times New Roman", serif', color: '#1a1a1a', maxWidth: 780 }}
        >
          <div className="text-center mb-4">
            <p className="text-2xl font-bold text-[#1a3c6b] tracking-wide">{school?.school_name || 'School Name'}</p>
            <p className="text-xs text-gray-500 mt-1">
              {[school?.address, school?.city].filter(Boolean).join(', ')}
              {school?.affiliation_board && <> · Affiliated to {school.affiliation_board}</>}
            </p>
            <hr className="my-3 border-[#1a3c6b]" />
          </div>

          <h2 className="text-center text-lg font-bold underline tracking-[0.3em] mb-8">CHARACTER CERTIFICATE</h2>

          <div className="text-[15px] leading-loose text-justify space-y-4">
            <p>
              This is to certify that <b>{form.name}</b>, {p.childOf} of <b>{form.father_name}</b> &amp; <b>{form.mother_name}</b>,
              {' '}Vill- <b>{form.village || '________'}</b>, P.O.- <b>{form.post_office || '________'}</b>, P.S.- <b>{form.police_station || '________'}</b>,
              {' '}Dist- <b>{form.district || '________'}</b>, is known to me for about <b>{form.known_since_years || '____'}</b> years.
              {' '}{p.he} is a citizen of <b>{form.citizenship || 'India'}</b> by birth.
            </p>
            <p>
              To the best of my knowledge, {p.he.toLowerCase()} bears a good moral character and is not involved in such
              activities which are against the state freedom and peace.
            </p>
            {form.remarks && <p>{form.remarks}</p>}
            <p>I wish all success and prosperity in {p.his} life.</p>
          </div>

          <div className="flex justify-between mt-16 text-sm">
            <div>Date: {fmtLong(form.issue_date)}</div>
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
