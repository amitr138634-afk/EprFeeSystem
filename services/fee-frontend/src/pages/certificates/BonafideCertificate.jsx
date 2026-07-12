import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Search, Printer, BadgeCheck } from 'lucide-react'
import { feeApi } from '../../services/api'

const fmtDate = () => new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'long', year: 'numeric' })
const fmtDOB = (d) => d ? new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'long', year: 'numeric' }) : '___________'

const PURPOSES = [
  'Bank Account Opening',
  'Passport Application',
  'Scholarship Application',
  'Fee Concession',
  'Competition / Olympiad',
  'Sports Event',
  'Government Form',
  'Other',
]

export default function BonafideCertificate() {
  const [q, setQ] = useState('')
  const [student, setStudent] = useState(null)
  const [loading, setLoading] = useState(false)
  const [purpose, setPurpose] = useState('Bank Account Opening')
  const [customPurpose, setCustomPurpose] = useState('')

  const { data: suggestions = [], isFetching } = useQuery({
    queryKey: ['cert-bon-search', q],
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

  const resolvedPurpose = purpose === 'Other' ? (customPurpose || '___________') : purpose

  const handlePrint = () => {
    const win = window.open('', '_blank', 'width=820,height:960')
    win.document.write(`<!DOCTYPE html><html><head>
      <title>Bonafide Certificate</title>
      <style>
        * { margin:0; padding:0; box-sizing:border-box; }
        body { font-family:'Times New Roman',Georgia,serif; padding:30px; color:#000; }
        .cert { border:3px double #1a3c6b; padding:44px 48px; max-width:740px; margin:auto; position:relative; }
        .corner { position:absolute; width:18px; height:18px; }
        .tl { top:6px; left:6px; border-top:2px solid #1a3c6b; border-left:2px solid #1a3c6b; }
        .tr { top:6px; right:6px; border-top:2px solid #1a3c6b; border-right:2px solid #1a3c6b; }
        .bl { bottom:6px; left:6px; border-bottom:2px solid #1a3c6b; border-left:2px solid #1a3c6b; }
        .br { bottom:6px; right:6px; border-bottom:2px solid #1a3c6b; border-right:2px solid #1a3c6b; }
        .header { text-align:center; margin-bottom:18px; }
        .school-name { font-size:26px; font-weight:bold; color:#1a3c6b; letter-spacing:1px; }
        .school-sub { font-size:12.5px; color:#555; margin-top:3px; }
        hr { border:none; border-top:1.5px solid #1a3c6b; margin:14px 0; }
        .title { text-align:center; font-size:20px; font-weight:bold; letter-spacing:3px; text-decoration:underline; margin:22px 0 28px; }
        .body { font-size:15px; line-height:2.4; text-align:justify; }
        .body strong { font-size:15.5px; }
        table.info { width:100%; margin:16px 0; font-size:13.5px; border-collapse:collapse; }
        table.info td { padding:5px 4px; }
        table.info td:first-child { width:42%; font-style:italic; color:#333; }
        table.info td:nth-child(2) { width:3%; }
        table.info td:last-child { font-weight:bold; }
        .footer { margin-top:60px; display:flex; justify-content:space-between; font-size:13px; }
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
      <div class="title">BONAFIDE CERTIFICATE</div>
      <div class="body">
        <p>This is to certify that the following student is a bonafide student of this school
        and is currently studying here during the academic session
        <strong>${student.session || '___________'}</strong>.</p>
      </div>
      <table class="info">
        <tr><td>Student Name</td><td>:</td><td>${student.student_name}</td></tr>
        <tr><td>Father's Name</td><td>:</td><td>${student.father_name || '___________'}</td></tr>
        <tr><td>Mother's Name</td><td>:</td><td>${student.mother_name || '___________'}</td></tr>
        <tr><td>Admission Number</td><td>:</td><td>${student.admission_no}</td></tr>
        <tr><td>Date of Birth</td><td>:</td><td>${fmtDOB(student.date_of_birth)}</td></tr>
        <tr><td>Class &amp; Section</td><td>:</td><td>${student.class_name} - ${student.section}</td></tr>
        <tr><td>Roll Number</td><td>:</td><td>${student.roll_no || '___________'}</td></tr>
      </table>
      <div class="body">
        <p>This certificate is being issued for the purpose of
        <strong>${resolvedPurpose}</strong> on the request of the student/parent.
        The school shall not be responsible for any misuse of this certificate.</p>
      </div>
      <div class="footer">
        <div class="sign"><div class="sign-line"></div><div>Class Teacher</div></div>
        <div style="text-align:center;align-self:flex-end;font-size:13px;">Date: ${fmtDate()}</div>
        <div class="sign"><div class="sign-line"></div><div>Principal</div></div>
      </div>
    </div>
    </body></html>`)
    win.document.close()
    setTimeout(() => win.print(), 500)
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="icon-bg-emerald w-11 h-11 rounded-xl flex items-center justify-center">
          <BadgeCheck size={22} className="text-white" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-gray-900 dark:text-white">Bonafide Certificate</h1>
          <p className="text-xs text-gray-500">Search student → select purpose → print</p>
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
          {isFetching && <div className="absolute right-3 top-3 w-4 h-4 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" />}
          {suggestions.length > 0 && q && (
            <div className="absolute z-50 top-full left-0 right-0 mt-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-card overflow-hidden">
              {suggestions.slice(0, 8).map(s => (
                <button key={s.id} onMouseDown={() => handleSelect(s)} className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-emerald-50 dark:hover:bg-gray-700 text-left transition-colors">
                  <div className="w-8 h-8 rounded-full bg-emerald-100 dark:bg-emerald-900 flex items-center justify-center text-xs font-bold text-emerald-600 flex-shrink-0">{s.student_name?.[0]?.toUpperCase()}</div>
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
          <div className="w-5 h-5 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" />
          Loading student details…
        </div>
      )}

      {student && !loading && (
        <>
          <div className="card p-6 space-y-5">
            {/* Student card */}
            <div className="flex items-center gap-4 pb-4 border-b border-gray-100 dark:border-gray-700">
              <div className="w-14 h-14 rounded-2xl bg-emerald-100 dark:bg-emerald-900/40 flex items-center justify-center text-2xl font-bold text-emerald-600 flex-shrink-0">
                {student.student_name?.[0]?.toUpperCase()}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 flex-1 text-sm">
                {[
                  ['Name', student.student_name],
                  ['Adm. No.', student.admission_no],
                  ['Class', `${student.class_name} - ${student.section}`],
                  ['Session', student.session || '—'],
                ].map(([lbl, val]) => (
                  <div key={lbl}>
                    <p className="text-gray-400 text-xs mb-0.5">{lbl}</p>
                    <p className="font-semibold text-gray-900 dark:text-white">{val}</p>
                  </div>
                ))}
              </div>
              <button onClick={() => setStudent(null)} className="text-xs text-gray-400 hover:text-red-500 flex-shrink-0">Change</button>
            </div>

            {/* Purpose */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="label">Purpose of Certificate</label>
                <select className="input w-full" value={purpose} onChange={e => setPurpose(e.target.value)}>
                  {PURPOSES.map(p => <option key={p}>{p}</option>)}
                </select>
              </div>
              {purpose === 'Other' && (
                <div>
                  <label className="label">Specify Purpose</label>
                  <input className="input w-full" placeholder="Enter the exact purpose…" value={customPurpose} onChange={e => setCustomPurpose(e.target.value)} />
                </div>
              )}
            </div>

            <div className="flex justify-end pt-1">
              <button onClick={handlePrint} className="btn-primary flex items-center gap-2">
                <Printer size={16} /> Print Certificate
              </button>
            </div>
          </div>

          {/* Preview */}
          <div className="card p-6">
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-4">Preview</p>
            <div className="border-4 border-double border-blue-800 dark:border-blue-500 p-8 rounded-lg font-serif text-sm text-gray-900 dark:text-gray-100">
              <div className="text-center mb-3">
                <p className="text-2xl font-bold text-blue-800 dark:text-blue-400">Shyam Public School</p>
                <p className="text-xs text-gray-500 mt-1">Affiliated to CBSE · Estd. 2001 · Recognised by Govt. of U.P.</p>
                <hr className="my-3 border-blue-700 dark:border-blue-500" />
              </div>
              <h2 className="text-center font-bold underline tracking-widest mb-5">BONAFIDE CERTIFICATE</h2>
              <p className="leading-7 text-justify mb-4">This is to certify that the following student is a bonafide student of this school and is currently studying here during the academic session <strong>{student.session || '___________'}</strong>.</p>
              <table className="w-full text-sm mb-4 border-collapse">
                <tbody>
                  {[
                    ['Student Name', student.student_name],
                    ["Father's Name", student.father_name || '___________'],
                    ["Mother's Name", student.mother_name || '___________'],
                    ['Admission No.', student.admission_no],
                    ['Date of Birth', fmtDOB(student.date_of_birth)],
                    ['Class & Section', `${student.class_name} - ${student.section}`],
                    ['Roll Number', student.roll_no || '___________'],
                  ].map(([lbl, val]) => (
                    <tr key={lbl} className="border-b border-gray-100 dark:border-gray-700">
                      <td className="py-1.5 pr-4 text-gray-500 italic w-48">{lbl}</td>
                      <td className="py-1.5 pr-3 text-gray-400 w-4">:</td>
                      <td className="py-1.5 font-semibold">{val}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="leading-7 text-justify">This certificate is being issued for the purpose of <strong>{resolvedPurpose}</strong> on the request of the student/parent. The school shall not be responsible for any misuse of this certificate.</p>
              <div className="mt-12 flex justify-between text-xs">
                <div className="text-center"><div className="border-t border-gray-600 dark:border-gray-400 w-40 mb-1" /><p>Class Teacher</p></div>
                <div className="self-end">Date: {fmtDate()}</div>
                <div className="text-center"><div className="border-t border-gray-600 dark:border-gray-400 w-40 mb-1" /><p>Principal</p></div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
