import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Calendar, FileText, Printer, Download } from "lucide-react";
import { attendanceApi, studentsApi } from "../../services/api";

const STATUS_LABEL = { P: 'P', A: 'A', L: 'L', HD: 'HD', LV: 'LV' };
const STATUS_CLASS = {
  P: 'bg-green-100 text-green-700',
  A: 'bg-red-100 text-red-700',
  L: 'bg-yellow-100 text-yellow-700',
  HD: 'bg-orange-100 text-orange-700',
  LV: 'bg-purple-100 text-purple-700',
};

export default function AttendanceRegister() {
  const currentDate = new Date();
  const [filters, setFilters] = useState({
    month: (currentDate.getMonth() + 1).toString().padStart(2, '0'),
    year: currentDate.getFullYear().toString(),
    classId: '',
    section: '',
  });

  // Fetch classes
  const { data: classesResponse } = useQuery({
    queryKey: ['classMasters'],
    queryFn: async () => {
      const response = await studentsApi.classMasters();
      return response.data;
    },
  });

  let classes = [];
  if (Array.isArray(classesResponse)) {
    classes = classesResponse;
  } else if (classesResponse?.results) {
    classes = classesResponse.results;
  } else if (classesResponse?.data) {
    classes = Array.isArray(classesResponse.data) ? classesResponse.data : [];
  }

  // Fetch sections
  const { data: sectionsResponse } = useQuery({
    queryKey: ['sectionMasters', filters.classId],
    queryFn: async () => {
      const response = await studentsApi.sectionMasters({ class_id: filters.classId });
      return response.data;
    },
    enabled: !!filters.classId,
  });

  let sections = [];
  if (Array.isArray(sectionsResponse)) {
    sections = sectionsResponse;
  } else if (sectionsResponse?.results) {
    sections = sectionsResponse.results;
  } else if (sectionsResponse?.data) {
    sections = Array.isArray(sectionsResponse.data) ? sectionsResponse.data : [];
  }

  // Fetch the monthly register matrix
  const { data: registerData, isLoading } = useQuery({
    queryKey: ['attendance-register', filters.classId, filters.section, filters.month, filters.year],
    queryFn: async () => {
      const response = await attendanceApi.register({
        class_id: filters.classId,
        section: filters.section,
        month: filters.month,
        year: filters.year,
      });
      return response.data;
    },
    enabled: !!filters.classId && !!filters.section,
  });

  const students = registerData?.students || [];
  const days = registerData?.days || [];
  const grid = registerData?.attendance || {};

  const handlePrint = () => window.print();

  const handleExport = () => {
    const csvContent = [
      ['Admission No', 'Student Name', ...days.map(d => String(d.day).padStart(2, '0')),
        'Present', 'Absent', 'Late', 'Half Day', 'Leave', 'Attendance %'].join(','),
      ...students.map(s => [
        s.admission_no,
        s.student_name,
        ...days.map(d => grid[s.id]?.[d.day] || ''),
        s.present, s.absent, s.late, s.half_day, s.leave,
        s.percentage != null ? `${s.percentage}%` : '—',
      ].join(',')),
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `attendance-register-${filters.year}-${filters.month}.csv`;
    a.click();
  };

  const selectedClass = classes.find(c => c.id == filters.classId);
  const monthName = new Date(filters.year, filters.month - 1).toLocaleDateString('en-US', { month: 'long' });

  return (
    <div className="p-6 max-w-full mx-auto">
      {/* Header */}
      <div className="mb-6 print:mb-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-800 flex items-center gap-2">
              <FileText className="w-6 h-6" />
              Attendance Register
            </h1>
            <p className="text-gray-600 mt-1">Monthly attendance register — dates down, students across</p>
          </div>
          <div className="flex gap-2 print:hidden">
            <button
              onClick={handlePrint}
              className="px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 flex items-center gap-2"
            >
              <Printer className="w-4 h-4" />
              Print
            </button>
            <button
              onClick={handleExport}
              className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 flex items-center gap-2"
            >
              <Download className="w-4 h-4" />
              Export
            </button>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-lg shadow-sm p-4 mb-6 print:hidden">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              <Calendar className="w-4 h-4 inline mr-1" />
              Month * <span className="text-gray-400 font-normal normal-case">({filters.year})</span>
            </label>
            <select
              value={filters.month}
              onChange={(e) => setFilters({ ...filters, month: e.target.value })}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
            >
              {Array.from({ length: 12 }, (_, i) => (
                <option key={i + 1} value={(i + 1).toString().padStart(2, '0')}>
                  {new Date(2024, i).toLocaleDateString('en-US', { month: 'long' })}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Class *</label>
            <select
              value={filters.classId}
              onChange={(e) => setFilters({ ...filters, classId: e.target.value, section: '' })}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
            >
              <option value="">Select Class</option>
              {classes.map(cls => (
                <option key={cls.id} value={cls.id}>{cls.class_name}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Section *</label>
            <select
              value={filters.section}
              onChange={(e) => setFilters({ ...filters, section: e.target.value })}
              disabled={!filters.classId}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 disabled:bg-gray-100"
            >
              <option value="">Select Section</option>
              {sections.map(sec => (
                <option key={sec.id} value={sec.section_name}>{sec.section_name}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Legend */}
      {students.length > 0 && (
        <div className="flex flex-wrap gap-3 mb-4 print:hidden">
          {Object.entries({ P: 'Present', A: 'Absent', L: 'Late', HD: 'Half Day', LV: 'Leave' }).map(([code, label]) => (
            <span key={code} className={`px-2.5 py-1 rounded text-xs font-medium ${STATUS_CLASS[code]}`}>
              {code} = {label}
            </span>
          ))}
        </div>
      )}

      {/* Register Header for Print */}
      <div className="hidden print:block mb-4 text-center border-b-2 border-gray-300 pb-3">
        <h2 className="text-xl font-bold">Attendance Register</h2>
        <p className="text-sm">Class: {selectedClass?.class_name} - {filters.section} | {monthName} {filters.year}</p>
      </div>

      {/* Register Matrix */}
      <div className="bg-white rounded-lg shadow-sm overflow-hidden">
        {isLoading ? (
          <div className="p-8 text-center text-gray-500">Loading register...</div>
        ) : !filters.classId || !filters.section ? (
          <div className="p-8 text-center text-gray-500">
            Please select month, year, class, and section to view the register
          </div>
        ) : students.length === 0 ? (
          <div className="p-8 text-center text-gray-500">
            No students found in selected class and section
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="text-sm border-collapse">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase sticky left-0 bg-gray-50 z-10 whitespace-nowrap w-48">
                    Student
                  </th>
                  {days.map(d => {
                    const isWeekend = d.weekday === 'Saturday' || d.weekday === 'Sunday';
                    return (
                      <th
                        key={d.day}
                        title={d.weekday}
                        className={`px-1.5 py-2 text-center text-xs font-medium text-gray-500 whitespace-nowrap border-l border-gray-100 ${isWeekend ? 'bg-gray-100' : ''}`}
                      >
                        {String(d.day).padStart(2, '0')}
                        <div className="text-[9px] text-gray-400 font-normal">{d.weekday.slice(0, 1)}</div>
                      </th>
                    );
                  })}
                  <th className="px-2 py-2 text-center text-xs font-medium text-green-700 whitespace-nowrap border-l-2 border-gray-200 bg-green-50">P</th>
                  <th className="px-2 py-2 text-center text-xs font-medium text-red-700 whitespace-nowrap bg-red-50">A</th>
                  <th className="px-2 py-2 text-center text-xs font-medium text-yellow-700 whitespace-nowrap bg-yellow-50">L</th>
                  <th className="px-2 py-2 text-center text-xs font-medium text-orange-700 whitespace-nowrap bg-orange-50">HD</th>
                  <th className="px-2 py-2 text-center text-xs font-medium text-purple-700 whitespace-nowrap bg-purple-50">LV</th>
                  <th className="px-2 py-2 text-center text-xs font-medium text-gray-700 whitespace-nowrap bg-gray-100">%</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {students.map(s => (
                  <tr key={s.id} className="hover:bg-gray-50">
                    <td
                      title={s.student_name}
                      className="px-3 py-1.5 text-xs font-medium text-gray-800 sticky left-0 z-10 whitespace-nowrap bg-white w-48"
                    >
                      {s.student_name}
                      <div className="text-[10px] text-gray-400 font-normal">{s.admission_no}</div>
                    </td>
                    {days.map(d => {
                      const isWeekend = d.weekday === 'Saturday' || d.weekday === 'Sunday';
                      const status = grid[s.id]?.[d.day];
                      return (
                        <td key={d.day} className={`px-1.5 py-1.5 text-center border-l border-gray-50 ${isWeekend ? 'bg-gray-50/60' : ''}`}>
                          {status ? (
                            <span className={`inline-block w-8 rounded text-[11px] font-semibold py-0.5 ${STATUS_CLASS[status] || 'bg-gray-100 text-gray-600'}`}>
                              {STATUS_LABEL[status] || status}
                            </span>
                          ) : (
                            <span className="text-gray-300">-</span>
                          )}
                        </td>
                      );
                    })}
                    <td className="px-2 py-1.5 text-center text-xs font-semibold text-green-700 border-l-2 border-gray-200 bg-green-50/40">{s.present}</td>
                    <td className="px-2 py-1.5 text-center text-xs font-semibold text-red-700 bg-red-50/40">{s.absent}</td>
                    <td className="px-2 py-1.5 text-center text-xs font-semibold text-yellow-700 bg-yellow-50/40">{s.late}</td>
                    <td className="px-2 py-1.5 text-center text-xs font-semibold text-orange-700 bg-orange-50/40">{s.half_day}</td>
                    <td className="px-2 py-1.5 text-center text-xs font-semibold text-purple-700 bg-purple-50/40">{s.leave}</td>
                    <td className="px-2 py-1.5 text-center text-xs font-bold text-gray-800 bg-gray-50">
                      {s.percentage != null ? `${s.percentage}%` : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Print Styles */}
      <style>{`
        @media print {
          .print\\:hidden {
            display: none !important;
          }
          .print\\:block {
            display: block !important;
          }
          body {
            print-color-adjust: exact;
            -webkit-print-color-adjust: exact;
          }
        }
      `}</style>
    </div>
  );
}
