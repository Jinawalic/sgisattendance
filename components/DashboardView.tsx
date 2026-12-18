'use client';

import React, { useState, useMemo, useEffect, useRef } from 'react';
import { useAttendance } from '@/context/AttendanceContext';
import {
  Users,
  UserCheck,
  LogOut,
  Clock,
  Download,
  Search,
  Filter,
  CheckCircle2,
  AlertCircle,
  PlusCircle,
  MoreVertical,
  Check,
  Radio,
  RotateCcw,
  X,
} from 'lucide-react';
import {
  CLASS_OPTIONS,
  evaluatePunctuality,
  getFormattedDate,
} from '@/lib/mock-data';
import { AttendanceRecord, Student } from '@/types/attendance';

interface PendingAttendanceAction {
  student: Student;
  record: AttendanceRecord;
  kind: 'sign_in' | 'sign_out' | 'clear';
  targetStatus: ManualStatus;
}

interface DashboardViewProps {
  onViewWhatsAppMessage?: (title: string, phone: string, text: string) => void;
}

type ManualStatus = 'on_time' | 'late' | 'checked_out' | 'not_scanned';

interface OpenMenuState {
  studentId: string;
  top: number;
  left: number;
}

export default function DashboardView({ onViewWhatsAppMessage: _onViewWhatsAppMessage }: DashboardViewProps) {
  const {
    students,
    attendance,
    kpiStats,
    lastScannedStudentId,
    exportCsv,
    setIsEnrollModalOpen,
    updateAttendanceStatus,
  } = useAttendance();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedClass, setSelectedClass] = useState<string>('ALL');
  const [dateDisplay, setDateDisplay] = useState('Thursday, 26 November 2026');
  const [openMenu, setOpenMenu] = useState<OpenMenuState | null>(null);
  const [pendingAction, setPendingAction] =
    useState<PendingAttendanceAction | null>(null);
  const [isUpdatingAction, setIsUpdatingAction] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setDateDisplay(getFormattedDate());
  }, []);

  // Close status dropdown when clicking outside, scrolling, or pressing Escape
  useEffect(() => {
    if (!openMenu) return;

    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (menuRef.current && !menuRef.current.contains(target) && !target.closest('[data-status-trigger="true"]')) {
        setOpenMenu(null);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenu(null);
    };

    const handleScroll = () => setOpenMenu(null);

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('scroll', handleScroll, true);

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('scroll', handleScroll, true);
    };
  }, [openMenu]);

  // Filter all database students paired with today's attendance record
  const filteredRecords = useMemo(() => {
    const todayStr = new Date().toISOString().split('T')[0];
    const attendanceMap = new Map(attendance.map((rec) => [rec.studentId, rec]));

    return students
      .map((student) => {
        const record: AttendanceRecord = attendanceMap.get(student.id) ?? {
          id: `att-${student.id}-${todayStr}`,
          studentId: student.id,
          date: todayStr,
          timeIn: null,
          signInStatus: 'not_scanned',
          timeOut: null,
          campusStatus: 'absent',
          whatsAppStatus: 'pending',
        };
        return { record, student };
      })
      .filter(({ student }) => {
        const matchesClass =
          selectedClass === 'ALL' || student.className === selectedClass;

        const matchesSearch =
          searchQuery.trim() === '' ||
          student.fullName.toLowerCase().includes(searchQuery.toLowerCase()) ||
          student.admissionNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
          student.nfcCardUid.toLowerCase().includes(searchQuery.toLowerCase());

        return matchesClass && matchesSearch;
      })
      .sort((a, b) => {
        // Newly scanned items float or retain order
        if (a.student.id === lastScannedStudentId) return -1;
        if (b.student.id === lastScannedStudentId) return 1;
        return 0;
      });
  }, [attendance, students, searchQuery, selectedClass, lastScannedStudentId]);

  const getCurrentRowStatus = (record: AttendanceRecord): ManualStatus => {
    if (record.campusStatus === 'checked_out') return 'checked_out';
    if (record.signInStatus === 'on_time') return 'on_time';
    if (record.signInStatus === 'late') return 'late';
    return 'not_scanned';
  };

  const handleToggleMenu = (
    e: React.MouseEvent<HTMLButtonElement>,
    studentId: string
  ) => {
    if (openMenu?.studentId === studentId) {
      setOpenMenu(null);
      return;
    }

    const rect = e.currentTarget.getBoundingClientRect();
    const menuWidth = 236;
    const menuHeight = 290;

    const left = Math.max(12, Math.min(rect.right - menuWidth, window.innerWidth - menuWidth - 12));
    const openUpward = rect.bottom + menuHeight > window.innerHeight - 12;
    const top = openUpward ? Math.max(12, rect.top - menuHeight - 6) : rect.bottom + 6;

    setOpenMenu({ studentId, top, left });
  };

  const activeMenuData: { record: AttendanceRecord; student: Student } | null =
    openMenu
      ? filteredRecords.find((item) => item.student?.id === openMenu.studentId) as
      | { record: AttendanceRecord; student: Student }
      | undefined ?? null
      : null;

  return (
    <div className="space-y-6 sm:space-y-8 animate-in fade-in duration-300">
      {/* 1. Header & Live Indicator */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 pb-2 border-b border-slate-200">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              Today&apos;s Attendance Register
            </h1>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 border border-emerald-200 shadow-xs">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
              </span>
              <span>Real-Time Gate Sync Active</span>
            </div>
          </div>
          <p className="mt-1 text-sm text-slate-600 font-medium">
            {dateDisplay}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => setIsEnrollModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white shadow-sm shadow-emerald-600/30 transition-all cursor-pointer"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Enroll Student</span>
          </button>
        </div>
      </div>

      {/* 2. 4-Column KPI Summary Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
        {/* Card 1: Total Enrolled */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-xs hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Total Enrolled Students
            </span>
            <div className="p-2.5 rounded-xl bg-slate-100 text-slate-700">
              <Users className="w-5 h-5 text-slate-600" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900">
              {kpiStats.totalEnrolled}
            </span>
          </div>
        </div>

        {/* Card 2: Signed In Today */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-xs hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Signed In Today
            </span>
            <div className="p-2.5 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-100">
              <UserCheck className="w-5 h-5 text-emerald-600" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-emerald-700">
              {kpiStats.signedInToday}
            </span>
          </div>
        </div>

        {/* Card 3: Signed Out Today */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-xs hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Signed Out
            </span>
            <div className="p-2.5 rounded-xl bg-blue-50 text-blue-700 border border-blue-100">
              <LogOut className="w-5 h-5 text-blue-600" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-blue-700">
              {kpiStats.signedOutCount}
            </span>
          </div>
        </div>

        {/* Card 4: Not Yet Scanned */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-xs hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Not Yet Scanned
            </span>
            <div className="p-2.5 rounded-xl bg-rose-50 text-rose-700 border border-rose-100">
              <Clock className="w-5 h-5 text-rose-600" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-rose-600">
              {kpiStats.notYetScannedCount}
            </span>
          </div>
        </div>
      </div>

      {/* 3. Digital Attendance Register Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        {/* Table Top Controls */}
        <div className="p-4 sm:p-5 border-b border-slate-200 bg-slate-50/60 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 flex-1">
            {/* Search Input */}
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search by student, admission no, or card UID..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 shadow-2xs font-medium"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-slate-600"
                >
                  Clear
                </button>
              )}
            </div>

            {/* Class Dropdown Filter */}
            <div className="flex items-center gap-2">
              <Filter className="w-4 h-4 text-slate-400 hidden sm:inline" />
              <select
                value={selectedClass}
                onChange={(e) => setSelectedClass(e.target.value)}
                aria-label="Filter by school class"
                className="px-3 py-2 text-xs sm:text-sm bg-white border border-slate-200 rounded-xl font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500 shadow-2xs"
              >
                <option value="ALL">All Classes ({students.length})</option>
                {CLASS_OPTIONS.map((cls) => (
                  <option key={cls} value={cls}>
                    {cls}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Export CSV Button */}
          <div className="flex items-center gap-2 self-end sm:self-auto">
            <span className="text-xs text-slate-500 font-medium">
              Showing {filteredRecords.length} of {students.length}
            </span>
            <button
              onClick={exportCsv}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-xl shadow-2xs transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4 text-slate-600" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>

        {/* Table Content */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-100/70 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4 sm:pl-6 w-14">S/N</th>
                <th className="py-3 px-4">Child Name</th>
                <th className="py-3 px-4">Class</th>
                <th className="py-3 px-4 font-mono">Time In</th>
                <th className="py-3 px-4 font-mono">Time Out</th>
                <th className="py-3 px-4 font-mono">Linked NFC Card UID</th>
                <th className="py-3 px-4 sm:px-6 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
              {filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    <p className="text-base font-semibold text-slate-600">No attendance records found</p>
                    <p className="text-xs text-slate-400 mt-1">Try adjusting your search query or class filter.</p>
                  </td>
                </tr>
              ) : (
                filteredRecords.map(({ record, student }, index) => {
                  if (!student) return null;
                  const isNewlyScanned = student.id === lastScannedStudentId;
                  const rowStatus = getCurrentRowStatus(record);

                  return (
                    <tr
                      key={record.id}
                      className={`transition-all duration-700 ${isNewlyScanned
                        ? 'bg-emerald-50 ring-2 ring-emerald-500/80'
                        : 'hover:bg-slate-50/80'
                        }`}
                    >
                      {/* 1. S/N */}
                      <td className="py-3.5 px-4 sm:pl-6 font-mono text-xs font-semibold text-slate-500 whitespace-nowrap">
                        {index + 1}
                      </td>

                      {/* 2. Child Name */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2 max-w-[200px] sm:max-w-[260px]">
                          <span
                            className="font-semibold text-slate-900 truncate"
                            title={student.fullName}
                          >
                            {student.fullName}
                          </span>
                          {isNewlyScanned && (
                            <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-extrabold bg-emerald-600 text-white animate-pulse shrink-0">
                              JUST TAPPED
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] font-mono text-slate-400">
                          {student.admissionNumber}
                        </div>
                      </td>

                      {/* 3. Class (styled pill badge) */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-semibold bg-slate-100 text-slate-800 border border-slate-200">
                          {student.className}
                        </span>
                      </td>

                      {/* 4. Time In (monospace) */}
                      <td className="py-3.5 px-4 font-mono font-semibold whitespace-nowrap text-slate-800">
                        {record.timeIn ? (
                          <span className="inline-flex items-center gap-1 text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded">
                            {record.timeIn}
                          </span>
                        ) : (
                          <span className="text-slate-300">—</span>
                        )}
                      </td>

                      {/* 5. Time Out (monospace) */}
                      <td className="py-3.5 px-4 font-mono font-semibold whitespace-nowrap text-slate-800">
                        {record.timeOut ? (
                          <span className="inline-flex items-center gap-1 text-blue-800 bg-blue-50 px-2 py-0.5 rounded">
                            {record.timeOut}
                          </span>
                        ) : (
                          <span className="text-slate-300">—</span>
                        )}
                      </td>

                      {/* 6. Linked NFC Card UID */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {student.nfcCardUid ? (
                          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-100 border border-slate-300/80 font-mono text-xs font-bold text-slate-800">
                            <Radio className="w-3 h-3 text-emerald-600" />
                            <span>{student.nfcCardUid}</span>
                          </div>
                        ) : (
                          <span className="inline-flex items-center px-2.5 py-1 rounded-md bg-slate-50 border border-slate-200 text-xs font-medium text-slate-400">
                            Not Assigned
                          </span>
                        )}
                      </td>

                      {/* 6. Status + 3 Vertical Dots Action Menu */}
                      <td className="py-3.5 px-4 sm:px-6 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-2">

                          <button
                            type="button"
                            data-status-trigger="true"
                            onClick={(e) => handleToggleMenu(e, student.id)}
                            aria-label={`Status and attendance options for ${student.fullName}`}
                            title="Status &amp; Mark Attendance"
                            className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${openMenu?.studentId === student.id
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
                              : 'bg-white text-slate-500 hover:text-slate-900 hover:bg-slate-100 border-slate-200'
                              }`}
                          >
                            <MoreVertical className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Fixed-position Status & Mark Attendance Dropdown Menu */}
      {openMenu && activeMenuData && (
        <div
          ref={menuRef}
          style={{ top: openMenu.top, left: openMenu.left }}
          className="fixed z-50 w-[236px] bg-white rounded-2xl border border-slate-200 shadow-xl py-2 text-left animate-in fade-in zoom-in-95 duration-150"
        >
          {/* Student Header */}
          <div className="px-3.5 py-2 border-b border-slate-100">
            <p className="text-xs font-bold text-slate-900 truncate">
              {activeMenuData.student.fullName}
            </p>
            <p className="text-[10px] font-mono text-slate-400">
              {activeMenuData.student.className} • {activeMenuData.student.admissionNumber}
            </p>
          </div>

          {/* Mark Attendance Section */}
          <div className="py-1.5 border-b border-slate-100">
            <p className="px-3.5 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Mark Attendance
            </p>
            <button
              type="button"
              onClick={() => {
                setPendingAction({
                  student: activeMenuData.student,
                  record: activeMenuData.record,
                  kind: 'sign_in',
                  targetStatus: evaluatePunctuality(new Date()),
                });
                setOpenMenu(null);
              }}
              className="w-full px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-emerald-50 hover:text-emerald-800 flex items-center gap-2 transition-colors cursor-pointer"
            >
              <UserCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span>Mark Sign In</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setPendingAction({
                  student: activeMenuData.student,
                  record: activeMenuData.record,
                  kind: 'sign_out',
                  targetStatus: 'checked_out',
                });
                setOpenMenu(null);
              }}
              className="w-full px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-blue-50 hover:text-blue-800 flex items-center gap-2 transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5 text-blue-600 shrink-0" />
              <span>Mark Sign Out</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setPendingAction({
                  student: activeMenuData.student,
                  record: activeMenuData.record,
                  kind: 'clear',
                  targetStatus: 'not_scanned',
                });
                setOpenMenu(null);
              }}
              className="w-full px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 hover:text-slate-900 flex items-center gap-2 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span>Clear Today&apos;s Attendance</span>
            </button>
          </div>

          {/* Status Options Section */}
          <div className="pt-1.5">
            <p className="px-3.5 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Status
            </p>

          </div>
        </div>
      )}

      {/* Attendance Action Confirmation Modal */}
      {pendingAction && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl max-w-md w-full border border-slate-200 shadow-2xl p-6 relative">
            <button
              type="button"
              onClick={() => !isUpdatingAction && setPendingAction(null)}
              aria-label="Close attendance confirmation"
              className="absolute right-4 top-4 p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                  pendingAction.kind === 'clear'
                    ? 'bg-amber-100 text-amber-600'
                    : pendingAction.kind === 'sign_out'
                      ? 'bg-blue-100 text-blue-600'
                      : 'bg-emerald-100 text-emerald-600'
                }`}
              >
                {pendingAction.kind === 'clear' ? (
                  <RotateCcw className="w-5 h-5" />
                ) : pendingAction.kind === 'sign_out' ? (
                  <LogOut className="w-5 h-5" />
                ) : (
                  <Radio className="w-5 h-5" />
                )}
              </div>
              <div className="min-w-0 pr-6">
                <h3 className="font-bold text-base text-slate-900">
                  {pendingAction.kind === 'clear'
                    ? "Clear Today's Attendance?"
                    : pendingAction.kind === 'sign_out'
                      ? 'Confirm Student Sign-Out?'
                      : 'Confirm Student Sign-In?'}
                </h3>
                <p className="text-xs text-slate-500">
                  {pendingAction.kind === 'clear'
                    ? "This will reset today's Time In and Time Out record for this student."
                    : pendingAction.kind === 'sign_out'
                      ? "This will record the student's departure time and notify the parent."
                      : "This will record the student's arrival time and notify the parent."}
                </p>
              </div>
            </div>

            <div className="mt-4 p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
              <p
                className="text-sm font-bold text-slate-900 truncate"
                title={pendingAction.student.fullName}
              >
                {pendingAction.student.fullName}
              </p>
              <p className="text-xs text-slate-500 font-mono">
                {pendingAction.student.admissionNumber} •{' '}
                {pendingAction.student.className}
              </p>
            </div>

            <div className="mt-5 flex flex-col-reverse sm:flex-row items-stretch sm:items-center sm:justify-end gap-2 sm:gap-2.5">
              <button
                type="button"
                onClick={() => setPendingAction(null)}
                disabled={isUpdatingAction}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isUpdatingAction}
                onClick={async () => {
                  setIsUpdatingAction(true);
                  try {
                    await updateAttendanceStatus(
                      pendingAction.student.id,
                      pendingAction.targetStatus
                    );
                    setPendingAction(null);
                  } catch {
                    // Error toast already handled in context
                  } finally {
                    setIsUpdatingAction(false);
                  }
                }}
                className={`px-4 py-2 text-xs font-bold text-white rounded-xl shadow-sm transition-colors cursor-pointer disabled:opacity-60 ${
                  pendingAction.kind === 'clear'
                    ? 'bg-rose-600 hover:bg-rose-700'
                    : pendingAction.kind === 'sign_out'
                      ? 'bg-blue-600 hover:bg-blue-700'
                      : 'bg-emerald-600 hover:bg-emerald-700'
                }`}
              >
                {isUpdatingAction
                  ? 'Updating...'
                  : pendingAction.kind === 'clear'
                    ? 'Yes, Clear Attendance'
                    : pendingAction.kind === 'sign_out'
                      ? 'Confirm Sign Out'
                      : 'Confirm Sign In'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
