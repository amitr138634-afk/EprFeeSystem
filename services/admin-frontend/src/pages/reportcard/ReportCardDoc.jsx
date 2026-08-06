const fmtDate = (d) => d ? new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '—'

function Meta({ label, value }) {
  return (
    <div className="flex text-[13px] py-0.5">
      <span className="text-gray-500 w-32 shrink-0">{label}</span>
      <span>: <span className="font-medium text-gray-900">{value || '—'}</span></span>
    </div>
  )
}

export default function ReportCardDoc({ card, meta }) {
  const school = meta?.school
  const signatures = meta?.signatures || {}

  return (
    <div className="report-card bg-white border border-gray-300 rounded-lg p-6 print:border-0 print:rounded-none">
      {/* School header */}
      <div className="flex items-center gap-3 border-b-2 border-gray-800 pb-3 mb-3">
        {school?.logo && <img src={school.logo} alt="" className="w-14 h-14 object-contain shrink-0" />}
        <div className="text-center flex-1">
          <h2 className="text-xl font-bold text-blue-800 leading-tight">{school?.name || 'School Name'}</h2>
          {school?.affiliation_board && <p className="text-xs text-gray-600">Affiliated to {school.affiliation_board}</p>}
          <p className="text-[11px] text-gray-500">{school?.address}</p>
          {school?.registration_no && <p className="text-[11px] text-gray-500">Affiliation No. {school.registration_no}</p>}
        </div>
      </div>
      <div className="text-center mb-4">
        <p className="text-sm font-bold">SESSION {meta?.session}</p>
        <p className="text-sm font-bold underline">REPORT CARD</p>
      </div>

      {/* Student profile */}
      <div className="border border-gray-400 mb-4">
        <p className="text-center text-xs font-bold bg-gray-100 border-b border-gray-400 py-1">STUDENT'S PROFILE</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 px-4 py-2">
          <div>
            <Meta label="Student's Name" value={card.student_name} />
            <Meta label="D.O.B" value={fmtDate(card.date_of_birth)} />
            <Meta label="Mother's Name" value={card.mother_name} />
            <Meta label="Class & Section" value={`${meta?.class_name} ${meta?.section_name}`} />
            <Meta label="Roll No." value={card.roll_no} />
          </div>
          <div>
            <Meta label="Admission No." value={card.admission_no} />
            <Meta label="Father's Name" value={card.father_name} />
            <Meta label="Attendance" value={card.attendance_total ? `${card.attendance_present} / ${card.attendance_total}` : '—'} />
          </div>
        </div>
      </div>

      {/* Scholastic areas */}
      <table className="w-full border border-gray-400 text-xs mb-4">
        <thead>
          <tr className="bg-gray-100 text-gray-700">
            <th className="border border-gray-400 px-2 py-1.5 text-left">Subjects</th>
            {card.subjects[0]?.columns.map(c => (
              <th key={c.test_id} className="border border-gray-400 px-2 py-1.5 text-center">
                {c.test_name}<br /><span className="font-normal text-gray-500">({c.max_marks})</span>
              </th>
            ))}
            <th className="border border-gray-400 px-2 py-1.5 text-center">Marks<br />Obtained</th>
            <th className="border border-gray-400 px-2 py-1.5 text-center">Grade</th>
          </tr>
        </thead>
        <tbody>
          {card.subjects.length === 0 ? (
            <tr><td colSpan={3} className="border border-gray-400 px-2 py-3 text-center text-gray-400">No subjects/marks configured yet</td></tr>
          ) : card.subjects.map((s, i) => (
            <tr key={i}>
              <td className="border border-gray-400 px-2 py-1 font-medium">{s.subject}</td>
              {s.columns.map(c => (
                <td key={c.test_id} className="border border-gray-400 px-2 py-1 text-center">
                  {c.is_absent ? <span className="text-red-500">AB</span> : (c.obtained ?? '—')}
                </td>
              ))}
              <td className="border border-gray-400 px-2 py-1 text-center font-semibold">{s.total_obtained}</td>
              <td className="border border-gray-400 px-2 py-1 text-center">{s.grade || '—'}</td>
            </tr>
          ))}
        </tbody>
        {card.subjects.length > 0 && (
          <tfoot>
            <tr className="bg-gray-50 font-bold">
              <td className="border border-gray-400 px-2 py-1" colSpan={card.subjects[0]?.columns.length + 1}>Total / Percentage</td>
              <td className="border border-gray-400 px-2 py-1 text-center" colSpan={2}>{card.total_obtained} / {card.total_max} ({card.percentage}%)</td>
            </tr>
          </tfoot>
        )}
      </table>

      {/* Co-scholastic */}
      {card.co_scholastic.length > 0 && (
        <table className="w-full border border-gray-400 text-xs mb-4">
          <thead>
            <tr className="bg-gray-100 text-gray-700">
              <th className="border border-gray-400 px-2 py-1.5 text-left">Co-Scholastic Activities</th>
              <th className="border border-gray-400 px-2 py-1.5 text-center w-24">Grade</th>
            </tr>
          </thead>
          <tbody>
            {card.co_scholastic.map((c, i) => (
              <tr key={i}>
                <td className="border border-gray-400 px-2 py-1">{c.name}</td>
                <td className="border border-gray-400 px-2 py-1 text-center">{c.grade || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {/* Overall + remarks */}
      <div className="flex flex-wrap items-center gap-x-6 gap-y-1 text-sm mb-4">
        <span><strong>Overall Grade:</strong> {card.overall_grade || '—'}</span>
      </div>
      <div className="border border-gray-400 px-3 py-2 text-xs mb-8">
        <span className="font-bold">Class Teacher's Remarks: </span>{card.remarks || '—'}
      </div>

      {/* Signatures */}
      <div className="flex justify-between pt-4 text-xs text-gray-600">
        {[
          { key: 'class_teacher', label: 'Class Teacher' },
          { key: 'principal', label: 'Principal' },
          { key: null, label: 'Parent' },
        ].map(({ key, label }) => (
          <div key={label} className="flex flex-col items-center">
            <div className="h-10 flex items-end justify-center mb-1">
              {key && signatures[key] && <img src={signatures[key]} alt={label} className="h-10 object-contain" />}
            </div>
            <span className="border-t border-gray-400 pt-1 px-8">
              {label}{key === 'class_teacher' && signatures.class_teacher_name ? ` (${signatures.class_teacher_name})` : ''}
            </span>
          </div>
        ))}
      </div>

      {/* Grade scale legend */}
      {meta?.grade_scale?.length > 0 && (
        <div className="mt-6 border-t border-gray-300 pt-3">
          <p className="text-[10px] font-semibold text-gray-500 uppercase mb-1">Grading Scale</p>
          <div className="flex flex-wrap gap-2 text-[10px] text-gray-600">
            {meta.grade_scale.map((g, i) => (
              <span key={i} className="px-2 py-0.5 border border-gray-200 rounded">
                {g.grade}: {g.min_percent}–{g.max_percent}%
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
