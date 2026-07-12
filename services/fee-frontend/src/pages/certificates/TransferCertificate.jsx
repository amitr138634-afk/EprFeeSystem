import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Search, Printer, FileText } from 'lucide-react'
import { feeApi } from '../../services/api'

const fmtDate = () => new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'long', year: 'numeric' })
const fmtDOB = (d) => d ? new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'long', year: 'numeric' }) : '___________'

export default function TransferCertificate() {
  const [q, setQ] = useState('')
  const [student, setStudent] = useState(null)
  const [loading, setLoading] = useState(false)
  const [form, setForm] = useState({
    tc_no: '', reason: 'Going to another school', last_date: '',
    fee_due: 'No', conduct: 'Good', promoted_to: '', result: 'Passed',
  })
  const set = (k, v) => setForm(p => ({ ...p, [k]: v }))

  const { data: suggestions = [], isFetching } = useQuery({
    queryKey: ['cert-tc-search', q],
    queryFn: () => feeApi.searchStudentsByName({ q }).then(r => r.data),
    enabled: q.length > 1,
  })

  const handleSelect = async (s) => {
    setQ('')
    setLoading(true)
    try {
      const res = await feeApi.getStudentDetail(s.id)
      setStudent(res.data)
    } catch {
      setStudent(s)
    } finally {
      setLoading(false)
    }
  }

  const fmtLastDate = form.last_date
    ? new Date(form.last_date).toLocaleDateString('en-IN', { day: '2-digit', month: 'long', year: 'numeric' })
    : '___________'

  const handlePrint = () => {
    const win = window.open('', '_blank', 'width=820,height:1020')
    win.document.write(`<!DOCTYPE html><html><head>
      <title>Transfer Certificate</title>
      <style>
        * { margin:0; padding:0; box-sizing:border-box; }
        body { font-family:'Times New Roman',Georgia,serif; padding:28px; color:#000; }
        .cert { border:3px double #1a3c6b; padding:36px 44px; max-width:740px; margin:auto; position:relative; }
        .corner { position:absolute; width:18px; height:18px; }
        .tl { top:6px; left:6px; border-top:2px solid #1a3c6b; border-left:2px solid #1a3c6b; }
        .tr { top:6px; right:6px; border-top:2px solid #1a3c6b; border-right:2px solid #1a3c6b; }
        .bl { bottom:6px; left:6px; border-bottom:2px solid #1a3c6b; border-left:2px solid #1a3c6b; }
        .br { bottom:6px; right:6px; border-bottom:2px solid #1a3c6b; border-right:2px solid #1a3c6b; }
        .header { text-align:center; margin-bottom:14px; }
        .school-name { font-size:24px; font-weight:bold; color:#1a3c6b; letter-spacing:1px; }
        .school-sub { font-size:12px; color:#555; margin-top:3px; }
        hr { border:none; border-top:1.5px solid #1a3c6b; margin:12px 0; }
        .title { text-align:center; font-size:18px; font-weight:bold; letter-spacing:3px; text-decoration:underline; margin:18px 0 20px; }
        table { width:100%; border-collapse:collapse; font-size:13.5px; }
        td { padding:6px 4px; vertical-align:top; }
        td:first-child { width:6%; font-weight:bold; white-space:nowrap; }
        td:nth-child(2) { width:45%; }
        td:nth-child(3) { width:3%; padding:6px 8px; }
        td.val { font-weight:bold; }
        .footer { margin-top:52px; display:flex; justify-content:space-between; font-size:13px; }
        .sign { text-align:center; }
        .sign-line { border-top:1px solid #000; width:170px; margin:0 auto 5px; }
      </style>
    </head><body>
    <div class="cert">
      <div class="corner tl"></div><div class="corner tr"></div>
      <div class="corner bl"></div><div class="corner br"></div>
      <div class="header">
        <div class="school-name">Shyam Public School</div>
        <div class="school-sub">Affiliated to CBSE &nbsp;·&nbsp; Estd. 2001 &nbsp;·&nbsp; Recognised by Govt. of U.P.</div>
        <hr/>
      </div>
      <div class="title">TRANSFER CERTIFICATE</div>
      <table>
        <tr><td>1.</td><td>TC Number</td><td>:</td><td class="val">${form.tc_no || '______'}</td></tr>
        <tr><td>2.</td><td>Student Name</td><td>:</td><td class="val">${student.student_name}</td></tr>
        <tr><td>3.</td><td>Father's Name</td><td>:</td><td class="val">${student.father_name || '______'}</td></tr>
        <tr><td>4.</td><td>Mother's Name</td><td>:</td><td class="val">${student.mother_name || '______'}</td></tr>
        <tr><td>5.</td><td>Admission Number</td><td>:</td><td class="val">${student.admission_no}</td></tr>
        <tr><td>6.</td><td>Date of Birth</td><td>:</td><td class="val">${fmtDOB(student.date_of_birth)}</td></tr>
        <tr><td>7.</td><td>Class in which studying</td><td>:</td><td class="val">${student.class_name} - ${student.section}</td></tr>
        <tr><td>8.</td><td>Whether promoted to class</td><td>:</td><td class="val">${form.promoted_to || '______'}</td></tr>
        <tr><td>9.</td><td>Result</td><td>:</td><td class="val">${form.result}</td></tr>
        <tr><td>10.</td><td>Fee dues, if any</td><td>:</td><td class="val">${form.fee_due}</td></tr>
        <tr><td>11.</td><td>General Conduct</td><td>:</td><td class="val">${form.conduct}</td></tr>
        <tr><td>12.</td><td>Reason for leaving</td><td>:</td><td class="val">${form.reason}</td></tr>
        <tr><td>13.</td><td>Date of leaving the school</td><td>:</td><td class="val">${fmtLastDate}</td></tr>
        <tr><td>14.</td><td>Date of issue</td><td>:</td><td class="val">${fmtDate()}</td></tr>
      </table>
      <div class="footer">
        <div class="sign"><div class="sign-line"></div><div>Class Teacher</div></div>
        <div class="sign"><div class="sign-line"></div><div>Principal</div></div>
      </div>
    </div>
    </body></html>`)
    win.document.close()
    setTimeout(() => win.print(), 500)
  }

  const rows = student ? [
    ['1.', 'TC Number', form.tc_no || '______'],
    ['2.', 'Student Name', student.student_name],
    ['3.', "Father's Name", student.father_name || '______'],
    ['4.', "Mother's Name", student.mother_name || '______'],
    ['5.', 'Admission No.', student.admission_no],
    ['6.', 'Date of Birth', fmtDOB(student.date_of_birth)],
    ['7.', 'Class', `${student.class_name} - ${student.section}`],
    ['8.', 'Promoted To Class', form.promoted_to || '______'],
    ['9.', 'Result', form.result],
    ['10.', 'Fee Dues', form.fee_due],
    ['11.', 'General Conduct', form.conduct],
    ['12.', 'Reason for Leaving', form.reason],
    ['13.', 'Date of Leaving', fmtLastDate],
    ['14.', 'Date of Issue', fmtDate()],
  ] : []

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="icon-bg-rose w-11 h-11 rounded-xl flex items-center justify-center">
          <FileText size={22} className="text-white" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-gray-900 dark:text-white">Transfer Certificate</h1>
          <p className="text-xs text-gray-500">Search student → fill details → print TC</p>
        </div>
      </div>

      {/* Search */}
      <div className="card p-6">
        <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">Search Student</label>
        <div className="relative max-w-lg">
          <Search size={15} className="absolute left-3 top-3 text-gray-400" />
          <input
            className="input pl-9 w-full"
            placeholder="Type student name or admission no…"
            value={q}
            onChange={e => setQ(e.target.value)}
            autoComplete="off"
          />
          {isFetching && <div className="absolute right-3 top-3 w-4 h-4 border-2 border-rose-500 border-t-transparent rounded-full animate-spin" />}
          {suggestions.length > 0 && q && (
            <div className="absolute z-50 top-full left-0 right-0 mt-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-card overflow-hidden">
              {suggestions.slice(0, 8).map(s => (
                <button key={s.id} onMouseDown={() => handleSelect(s)} className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-rose-50 dark:hover:bg-gray-700 text-left transition-colors">
                  <div className="w-8 h-8 rounded-full bg-rose-100 dark:bg-rose-900 flex items-center justify-center text-xs font-bold text-rose-600 flex-shrink-0">{s.student_name?.[0]?.toUpperCase()}</div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-gray-900 dark:text-white truncate">{s.student_name}</p>
                    <p className="text-xs text-gray-400">{s.admission_no} · Class {s.class_name}-{s.section}</p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {loading && (
        <div className="card p-8 flex items-center justify-center gap-3 text-gray-500">
          <div className="w-5 h-5 border-2 border-rose-500 border-t-transparent rounded-full animate-spin" />
          Loading student details…
        </div>
      )}

      {student && !loading && (
        <>
          {/* Form */}
          <div className="card p-6 space-y-5">
            <div className="flex items-center gap-4 pb-4 border-b border-gray-100 dark:border-gray-700">
              <div className="w-14 h-14 rounded-2xl bg-rose-100 dark:bg-rose-900/40 flex items-center justify-center text-2xl font-bold text-rose-600 flex-shrink-0">
                {student.student_name?.[0]?.toUpperCase()}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 flex-1 text-sm">
                {[
                  ['Name', student.student_name],
                  ['Adm. No.', student.admission_no],
                  ['Class', `${student.class_name} - ${student.section}`],
                  ['DOB', fmtDOB(student.date_of_birth)],
                ].map(([lbl, val]) => (
                  <div key={lbl}>
                    <p className="text-gray-400 text-xs mb-0.5">{lbl}</p>
                    <p className="font-semibold text-gray-900 dark:text-white">{val}</p>
                  </div>
                ))}
              </div>
              <button onClick={() => setStudent(null)} className="text-xs text-gray-400 hover:text-red-500 flex-shrink-0">Change</button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="label">TC Number</label>
                <input className="input w-full" placeholder="e.g. TC/2025/001" value={form.tc_no} onChange={e => set('tc_no', e.target.value)} />
              </div>
              <div>
                <label className="label">Date of Leaving</label>
                <input type="date" className="input w-full" value={form.last_date} onChange={e => set('last_date', e.target.value)} />
              </div>
              <div>
                <label className="label">Promoted To Class</label>
                <input className="input w-full" placeholder="e.g. XI" value={form.promoted_to} onChange={e => set('promoted_to', e.target.value)} />
              </div>
              <div>
                <label className="label">General Conduct</label>
                <select className="input w-full" value={form.conduct} onChange={e => set('conduct', e.target.value)}>
                  <option>Excellent</option><option>Very Good</option><option>Good</option><option>Satisfactory</option>
                </select>
              </div>
              <div>
                <label className="label">Result</label>
                <select className="input w-full" value={form.result} onChange={e => set('result', e.target.value)}>
                  <option>Passed</option><option>Failed</option><option>Promoted</option><option>Appeared</option>
                </select>
              </div>
              <div>
                <label className="label">Fee Dues</label>
                <select className="input w-full" value={form.fee_due} onChange={e => set('fee_due', e.target.value)}>
                  <option>No</option><option>Yes</option>
                </select>
              </div>
            </div>
            <div>
              <label className="label">Reason for Leaving</label>
              <input className="input w-full" value={form.reason} onChange={e => set('reason', e.target.value)} />
            </div>
            <div className="flex justify-end pt-1">
              <button onClick={handlePrint} className="btn-primary flex items-center gap-2">
                <Printer size={16} /> Print TC
              </button>
            </div>
          </div>

          {/* Preview */}
          <div className="card p-6">
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-4">Preview</p>
            <div className="border-4 border-double border-blue-800 dark:border-blue-500 p-6 rounded-lg font-serif text-sm text-gray-900 dark:text-gray-100">
              <div className="text-center mb-2">
                <p className="text-xl font-bold text-blue-800 dark:text-blue-400">Shyam Public School</p>
                <p className="text-xs text-gray-500 mt-1">Affiliated to CBSE · Estd. 2001 · Recognised by Govt. of U.P.</p>
                <hr className="my-2 border-blue-700 dark:border-blue-500" />
              </div>
              <h2 className="text-center font-bold underline tracking-widest mb-4">TRANSFER CERTIFICATE</h2>
              <table className="w-full text-sm border-collapse">
                <tbody>
                  {rows.map(([n, label, val]) => (
                    <tr key={n} className="border-b border-gray-100 dark:border-gray-700">
                      <td className="py-1.5 pr-2 font-bold w-8 text-gray-500">{n}</td>
                      <td className="py-1.5 pr-3 text-gray-600 dark:text-gray-400">{label}</td>
                      <td className="py-1.5 pr-2 text-gray-400">:</td>
                      <td className="py-1.5 font-semibold">{val}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="mt-10 flex justify-between text-xs">
                <div className="text-center"><div className="border-t border-gray-600 dark:border-gray-400 w-40 mb-1" /><p>Class Teacher</p></div>
                <div className="text-center"><div className="border-t border-gray-600 dark:border-gray-400 w-40 mb-1" /><p>Principal</p></div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
