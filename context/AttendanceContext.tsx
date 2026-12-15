'use client';

import React, { createContext, useContext, useState, useEffect, useMemo, useCallback } from 'react';
import {
  Student,
  AttendanceRecord,
  ScanResult,
  KpiSummary,
  StudentClass,
} from '@/types/attendance';
import {
  INITIAL_STUDENTS,
  INITIAL_ATTENDANCE,
  getCurrentTimeFormatted,
  evaluatePunctuality,
  generateWhatsAppMessage,
  displayFormattedPhone,
} from '@/lib/mock-data';

interface EnrollStudentInput {
  fullName: string;
  className: StudentClass;
  admissionNumber: string;
  parentName: string;
  parentPhone: string;
  nfcCardUid: string;
  gender?: 'M' | 'F';
}

export interface ToastMessage {
  id: number;
  title: string;
  message: string;
  type: 'success' | 'error';
}

interface AttendanceContextType {
  students: Student[];
  attendance: AttendanceRecord[];
  activeView: 'dashboard' | 'directory';
  setActiveView: (view: 'dashboard' | 'directory') => void;
  lastScannedStudentId: string | null;
  lastScanResult: ScanResult | null;
  setLastScanResult: (result: ScanResult | null) => void;
  kpiStats: KpiSummary;
  isNfcListening: boolean;
  nfcSupported: boolean;
  nfcStatusText: string;
  toggleNfcListening: () => Promise<void>;
  handleCardTap: (cardUid: string) => ScanResult;
  updateAttendanceStatus: (
    studentId: string,
    status: 'on_time' | 'late' | 'checked_out' | 'not_scanned'
  ) => void;
  enrollStudent: (data: EnrollStudentInput) => Student;
  bulkEnrollStudents: (rows: EnrollStudentInput[]) => Student[];
  updateStudent: (studentId: string, data: Partial<Student>) => void;
  deleteStudent: (studentId: string) => void;
  reassignCard: (studentId: string, newUid: string) => void;
  exportCsv: () => void;
  resetToMockData: () => void;
  isEnrollModalOpen: boolean;
  setIsEnrollModalOpen: (open: boolean) => void;
  toast: ToastMessage | null;
  showToast: (title: string, message: string, type?: 'success' | 'error') => void;
  clearToast: () => void;
  isAuthenticated: boolean;
  isAuthReady: boolean;
  adminUsername: string;
  login: (username: string, rememberMe?: boolean) => void;
  logout: () => void;
}

const AttendanceContext = createContext<AttendanceContextType | undefined>(undefined);

export function AttendanceProvider({ children }: { children: React.ReactNode }) {
  const [students, setStudents] = useState<Student[]>(INITIAL_STUDENTS);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>(INITIAL_ATTENDANCE);
  const [activeView, setActiveView] = useState<'dashboard' | 'directory'>('dashboard');
  const [lastScannedStudentId, setLastScannedStudentId] = useState<string | null>(null);
  const [lastScanResult, setLastScanResult] = useState<ScanResult | null>(null);
  const [isEnrollModalOpen, setIsEnrollModalOpen] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isAuthReady, setIsAuthReady] = useState(false);
  const [adminUsername, setAdminUsername] = useState('Gate Administrator');

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const saved =
        window.localStorage.getItem('smartgate_auth') ||
        window.sessionStorage.getItem('smartgate_auth');
      if (saved) {
        const parsed = JSON.parse(saved) as { username?: string };
        setIsAuthenticated(true);
        if (parsed.username) {
          setAdminUsername(parsed.username);
        }
      }
    } catch {
      // Ignore storage parsing errors
    } finally {
      setIsAuthReady(true);
    }
  }, []);

  const login = useCallback((username: string, rememberMe = true) => {
    const cleanUser = username.trim() || 'Admin';
    setIsAuthenticated(true);
    setAdminUsername(cleanUser);
    if (typeof window !== 'undefined') {
      const payload = JSON.stringify({ username: cleanUser });
      window.localStorage.removeItem('smartgate_auth');
      window.sessionStorage.removeItem('smartgate_auth');
      if (rememberMe) {
        window.localStorage.setItem('smartgate_auth', payload);
      } else {
        window.sessionStorage.setItem('smartgate_auth', payload);
      }
    }
  }, []);

  const logout = useCallback(() => {
    setIsAuthenticated(false);
    setAdminUsername('');
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem('smartgate_auth');
      window.sessionStorage.removeItem('smartgate_auth');
    }
  }, []);

  const showToast = useCallback(
    (title: string, message: string, type: 'success' | 'error' = 'success') => {
      setToast({ id: Date.now(), title, message, type });
    },
    []
  );

  const clearToast = useCallback(() => {
    setToast(null);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => {
      setToast(null);
    }, 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  // Web NFC state
  const [isNfcListening, setIsNfcListening] = useState(false);
  const [nfcSupported, setNfcSupported] = useState(false);
  const [nfcStatusText, setNfcStatusText] = useState('NFC Standby');

  // Check Web NFC availability on client mount
  useEffect(() => {
    if (typeof window !== 'undefined' && 'NDEFReader' in window) {
      setNfcSupported(true);
      setNfcStatusText('Web NFC Ready (Android Chrome)');
    } else {
      setNfcSupported(false);
      setNfcStatusText('Desktop Demo Mode (Web NFC requires Android Chrome)');
    }
  }, []);

  // Clear live row highlight after 5 seconds
  useEffect(() => {
    if (lastScannedStudentId) {
      const timer = setTimeout(() => {
        setLastScannedStudentId(null);
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [lastScannedStudentId]);

  // Derived KPI statistics
  const kpiStats = useMemo<KpiSummary>(() => {
    const totalEnrolled = students.length;
    const activeNfcCards = students.filter((s) => Boolean(s.nfcCardUid)).length;

    let signedInToday = 0;
    let onTimeCount = 0;
    let lateCount = 0;
    let signedOutCount = 0;
    let stillOnCampusCount = 0;
    let notYetScannedCount = 0;

    attendance.forEach((rec) => {
      if (rec.timeIn) {
        signedInToday += 1;
        if (rec.signInStatus === 'on_time') onTimeCount += 1;
        if (rec.signInStatus === 'late') lateCount += 1;
      } else {
        notYetScannedCount += 1;
      }

      if (rec.campusStatus === 'checked_out') {
        signedOutCount += 1;
      } else if (rec.campusStatus === 'in_school') {
        stillOnCampusCount += 1;
      }
    });

    return {
      totalEnrolled,
      activeNfcCards,
      signedInToday,
      onTimeCount,
      lateCount,
      signedOutCount,
      stillOnCampusCount,
      notYetScannedCount,
    };
  }, [students, attendance]);

  // Main Card Tap Processor (Used by both physical Web NFC and UI tap simulator)
  const handleCardTap = useCallback(
    (cardUid: string): ScanResult => {
      const normalizedUid = cardUid.trim().toUpperCase();
      const now = new Date();
      const timeFormatted = getCurrentTimeFormatted(now);
      const punctuality = evaluatePunctuality(now);

      // Find bound student
      const student = students.find(
        (s) => s.nfcCardUid.toUpperCase() === normalizedUid
      );

      // Case 1: Unregistered Card UID
      if (!student) {
        const result: ScanResult = {
          timestamp: timeFormatted,
          cardUid: normalizedUid,
          action: 'unregistered_card',
          statusBadge: {
            label: 'Unregistered Card',
            variant: 'rose',
          },
          headline: 'Card Not Recognized',
          subtext: `UID [${normalizedUid}] is not mapped to any registered student. Enroll student first.`,
        };
        setLastScanResult(result);
        return result;
      }

      // Check current attendance record for this student
      const existingRecordIndex = attendance.findIndex((a) => a.studentId === student.id);
      const existingRecord = existingRecordIndex !== -1 ? attendance[existingRecordIndex] : null;

      // Case 2: First Tap of the Day -> Sign In
      if (!existingRecord || !existingRecord.timeIn) {
        const whatsAppMsg = generateWhatsAppMessage(
          'sign_in',
          student,
          timeFormatted,
          punctuality
        );

        const updatedRecord: AttendanceRecord = {
          id: existingRecord ? existingRecord.id : `att-${Date.now()}`,
          studentId: student.id,
          date: new Date().toISOString().split('T')[0],
          timeIn: timeFormatted,
          timeInRaw: now.toISOString(),
          signInStatus: punctuality,
          timeOut: null,
          campusStatus: 'in_school',
          whatsAppStatus: 'in_sent',
          lastMessagePreview: `Arrival alert dispatched to ${student.parentName} (${displayFormattedPhone(student.parentPhone)}).`,
        };

        if (existingRecordIndex !== -1) {
          setAttendance((prev) => {
            const next = [...prev];
            next[existingRecordIndex] = updatedRecord;
            return next;
          });
        } else {
          setAttendance((prev) => [updatedRecord, ...prev]);
        }

        const isLate = punctuality === 'late';
        const result: ScanResult = {
          timestamp: timeFormatted,
          cardUid: normalizedUid,
          action: 'sign_in',
          student,
          record: updatedRecord,
          statusBadge: {
            label: isLate ? 'Verified (Late Arrival)' : 'Verified (On-Time)',
            variant: isLate ? 'amber' : 'emerald',
          },
          headline: `Welcome, ${student.fullName.split(' ')[0]}!`,
          subtext: `Signed in at ${timeFormatted} • Class: ${student.className}`,
          whatsAppPreview: {
            recipient: student.parentName,
            phoneNumber: student.parentPhone,
            timestamp: timeFormatted,
            messageText: whatsAppMsg,
          },
        };

        setLastScannedStudentId(student.id);
        setLastScanResult(result);
        return result;
      }

      // Case 3: Second Tap of the Day -> Sign Out
      if (existingRecord.timeIn && !existingRecord.timeOut) {
        const whatsAppMsg = generateWhatsAppMessage('sign_out', student, timeFormatted);

        const updatedRecord: AttendanceRecord = {
          ...existingRecord,
          timeOut: timeFormatted,
          timeOutRaw: now.toISOString(),
          campusStatus: 'checked_out',
          whatsAppStatus: 'out_sent',
          lastMessagePreview: `Departure alert dispatched to ${student.parentName} (${displayFormattedPhone(student.parentPhone)}).`,
        };

        setAttendance((prev) => {
          const next = [...prev];
          next[existingRecordIndex] = updatedRecord;
          return next;
        });

        const result: ScanResult = {
          timestamp: timeFormatted,
          cardUid: normalizedUid,
          action: 'sign_out',
          student,
          record: updatedRecord,
          statusBadge: {
            label: 'Checked Out of Campus',
            variant: 'blue',
          },
          headline: `Goodbye, ${student.fullName.split(' ')[0]}!`,
          subtext: `Signed out at ${timeFormatted} • Safe journey home`,
          whatsAppPreview: {
            recipient: student.parentName,
            phoneNumber: student.parentPhone,
            timestamp: timeFormatted,
            messageText: whatsAppMsg,
          },
        };

        setLastScannedStudentId(student.id);
        setLastScanResult(result);
        return result;
      }

      // Case 4: Already Checked Out
      const result: ScanResult = {
        timestamp: timeFormatted,
        cardUid: normalizedUid,
        action: 'already_checked_out',
        student,
        record: existingRecord,
        statusBadge: {
          label: 'Already Checked Out',
          variant: 'amber',
        },
        headline: 'Student Already Departed',
        subtext: `${student.fullName} checked out earlier today at ${existingRecord.timeOut}.`,
        whatsAppPreview: {
          recipient: student.parentName,
          phoneNumber: student.parentPhone,
          timestamp: timeFormatted,
          messageText: `ℹ️ Notice: Card tapped again for ${student.fullName}, who is recorded as already checked out today at ${existingRecord.timeOut}.`,
        },
      };

      setLastScannedStudentId(student.id);
      setLastScanResult(result);
      return result;
    },
    [students, attendance]
  );

  // Web NFC Toggle for Real Hardware (Android Chrome)
  const toggleNfcListening = useCallback(async () => {
    if (isNfcListening) {
      setIsNfcListening(false);
      setNfcStatusText('NFC Paused');
      return;
    }

    if (typeof window !== 'undefined' && 'NDEFReader' in window) {
      try {
        setNfcStatusText('Requesting NFC Sensor Permission...');
        const NDEFReaderClass = (window as unknown as { NDEFReader: new () => { scan: () => Promise<void>; onreading: ((event: { serialNumber?: string }) => void) | null; onreadingerror: (() => void) | null } }).NDEFReader;
        const ndef = new NDEFReaderClass();
        await ndef.scan();
        setIsNfcListening(true);
        setNfcStatusText('Gate Radar Active — Hold Card to Device Back');

        ndef.onreading = (event: { serialNumber?: string }) => {
          if (event.serialNumber) {
            // Format raw serial "04:a2:..." or "04a2..." into uppercase colon format
            const clean = event.serialNumber.replace(/[^a-zA-Z0-9]/g, '');
            const chunks: string[] = [];
            for (let i = 0; i < clean.length; i += 2) {
              chunks.push(clean.slice(i, i + 2).toUpperCase());
            }
            const formatted = chunks.join(':');
            handleCardTap(formatted);
          }
        };

        ndef.onreadingerror = () => {
          setNfcStatusText('NFC Read Error — Tap card firmly again');
        };
      } catch (err: unknown) {
        setIsNfcListening(false);
        const errorMsg = err instanceof Error ? err.message : String(err);
        setNfcStatusText(`NFC Inactive: ${errorMsg}`);
      }
    } else {
      // Toggle simulated radar for desktop
      setIsNfcListening(!isNfcListening);
      setNfcStatusText(
        !isNfcListening
          ? 'Virtual Radar Active — Tap any student card below'
          : 'Desktop Demo Mode Ready'
      );
    }
  }, [isNfcListening, handleCardTap]);

  // Manual Attendance / Status Update from Dashboard Table
  const updateAttendanceStatus = useCallback(
    (
      studentId: string,
      status: 'on_time' | 'late' | 'checked_out' | 'not_scanned'
    ) => {
      const student = students.find((s) => s.id === studentId);
      if (!student) return;

      const now = new Date();
      const timeFormatted = getCurrentTimeFormatted(now);

      setAttendance((prev) => {
        const idx = prev.findIndex((a) => a.studentId === studentId);
        const existing = idx !== -1 ? prev[idx] : null;

        let nextRecord: AttendanceRecord;

        if (status === 'not_scanned') {
          nextRecord = {
            id: existing ? existing.id : `att-${Date.now()}`,
            studentId,
            date: new Date().toISOString().split('T')[0],
            timeIn: null,
            signInStatus: 'not_scanned',
            timeOut: null,
            campusStatus: 'absent',
            whatsAppStatus: 'pending',
          };
        } else if (status === 'checked_out') {
          nextRecord = {
            id: existing ? existing.id : `att-${Date.now()}`,
            studentId,
            date: new Date().toISOString().split('T')[0],
            timeIn: existing?.timeIn || timeFormatted,
            timeInRaw: existing?.timeInRaw || now.toISOString(),
            signInStatus:
              existing?.signInStatus && existing.signInStatus !== 'not_scanned'
                ? existing.signInStatus
                : 'on_time',
            timeOut: existing?.timeOut || timeFormatted,
            timeOutRaw: existing?.timeOutRaw || now.toISOString(),
            campusStatus: 'checked_out',
            whatsAppStatus: 'out_sent',
            lastMessagePreview: `Departure alert dispatched to ${student.parentName} (${displayFormattedPhone(student.parentPhone)}).`,
          };
        } else {
          // 'on_time' or 'late'
          nextRecord = {
            id: existing ? existing.id : `att-${Date.now()}`,
            studentId,
            date: new Date().toISOString().split('T')[0],
            timeIn: existing?.timeIn || timeFormatted,
            timeInRaw: existing?.timeInRaw || now.toISOString(),
            signInStatus: status,
            timeOut: null,
            campusStatus: 'in_school',
            whatsAppStatus: 'in_sent',
            lastMessagePreview: `Arrival alert dispatched to ${student.parentName} (${displayFormattedPhone(student.parentPhone)}).`,
          };
        }

        if (idx !== -1) {
          const updated = [...prev];
          updated[idx] = nextRecord;
          return updated;
        }
        return [nextRecord, ...prev];
      });

      if (status !== 'not_scanned') {
        setLastScannedStudentId(studentId);
      }
    },
    [students]
  );

  // Student Enrollment
  const enrollStudent = useCallback((data: EnrollStudentInput): Student => {
    const newStudent: Student = {
      id: `std-${Date.now().toString().slice(-4)}`,
      admissionNumber: data.admissionNumber.trim().toUpperCase(),
      fullName: data.fullName.trim(),
      className: data.className,
      parentName: data.parentName.trim(),
      parentPhone: data.parentPhone.trim(),
      nfcCardUid: data.nfcCardUid.trim().toUpperCase(),
      gender: data.gender || 'M',
    };

    setStudents((prev) => [newStudent, ...prev]);

    // Also register an empty attendance record for today
    const newRecord: AttendanceRecord = {
      id: `att-${Date.now().toString().slice(-4)}`,
      studentId: newStudent.id,
      date: new Date().toISOString().split('T')[0],
      timeIn: null,
      signInStatus: 'not_scanned',
      timeOut: null,
      campusStatus: 'absent',
      whatsAppStatus: 'pending',
    };

    setAttendance((prev) => [newRecord, ...prev]);
    return newStudent;
  }, []);

  // Bulk Student Enrollment
  const bulkEnrollStudents = useCallback((rows: EnrollStudentInput[]): Student[] => {
    const timestamp = Date.now();
    const todayStr = new Date().toISOString().split('T')[0];

    const newStudents: Student[] = rows.map((data, index) => ({
      id: `std-${timestamp}-${index}`,
      admissionNumber: data.admissionNumber.trim().toUpperCase(),
      fullName: data.fullName.trim(),
      className: data.className,
      parentName: data.parentName.trim(),
      parentPhone: data.parentPhone.trim(),
      nfcCardUid: data.nfcCardUid.trim().toUpperCase(),
      gender: data.gender || 'M',
    }));

    const newRecords: AttendanceRecord[] = newStudents.map((student, index) => ({
      id: `att-${timestamp}-${index}`,
      studentId: student.id,
      date: todayStr,
      timeIn: null,
      signInStatus: 'not_scanned',
      timeOut: null,
      campusStatus: 'absent',
      whatsAppStatus: 'pending',
    }));

    setStudents((prev) => [...newStudents, ...prev]);
    setAttendance((prev) => [...newRecords, ...prev]);
    return newStudents;
  }, []);

  // Update Student
  const updateStudent = useCallback((studentId: string, data: Partial<Student>) => {
    setStudents((prev) =>
      prev.map((s) => (s.id === studentId ? { ...s, ...data } : s))
    );
  }, []);

  // Delete Student
  const deleteStudent = useCallback((studentId: string) => {
    setStudents((prev) => prev.filter((s) => s.id !== studentId));
    setAttendance((prev) => prev.filter((a) => a.studentId !== studentId));
  }, []);

  // Reassign Card UID
  const reassignCard = useCallback((studentId: string, newUid: string) => {
    setStudents((prev) =>
      prev.map((s) =>
        s.id === studentId ? { ...s, nfcCardUid: newUid.trim().toUpperCase() } : s
      )
    );
  }, []);

  // Export Attendance Register as CSV
  const exportCsv = useCallback(() => {
    const rows = [
      [
        'Admission No',
        'Child Name',
        'Class',
        'Parent Name',
        'Parent WhatsApp',
        'NFC Card UID',
        'Time In',
        'Sign In Status',
        'Time Out',
        'Campus Status',
        'WhatsApp Alert Status',
      ],
    ];

    attendance.forEach((record) => {
      const student = students.find((s) => s.id === record.studentId);
      if (!student) return;

      rows.push([
        student.admissionNumber,
        student.fullName,
        student.className,
        student.parentName,
        student.parentPhone,
        student.nfcCardUid,
        record.timeIn || '—',
        record.signInStatus === 'on_time'
          ? 'On-Time'
          : record.signInStatus === 'late'
          ? 'Late'
          : 'Pending Arrival',
        record.timeOut || '—',
        record.campusStatus === 'in_school'
          ? 'In School'
          : record.campusStatus === 'checked_out'
          ? 'Checked Out'
          : 'Absent / Pending',
        record.whatsAppStatus === 'in_sent'
          ? 'In Alert Sent'
          : record.whatsAppStatus === 'out_sent'
          ? 'Out Alert Sent'
          : 'Pending',
      ]);
    });

    const csvContent =
      'data:text/csv;charset=utf-8,' +
      rows.map((e) => e.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(',')).join('\n');

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    const todayStr = new Date().toISOString().split('T')[0];
    link.setAttribute('download', `SmartGate_Attendance_${todayStr}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }, [attendance, students]);

  // Reset to initial mock data
  const resetToMockData = useCallback(() => {
    setStudents(INITIAL_STUDENTS);
    setAttendance(INITIAL_ATTENDANCE);
    setLastScanResult(null);
    setLastScannedStudentId(null);
  }, []);

  return (
    <AttendanceContext.Provider
      value={{
        students,
        attendance,
        activeView,
        setActiveView,
        lastScannedStudentId,
        lastScanResult,
        setLastScanResult,
        kpiStats,
        isNfcListening,
        nfcSupported,
        nfcStatusText,
        toggleNfcListening,
        handleCardTap,
        updateAttendanceStatus,
        enrollStudent,
        bulkEnrollStudents,
        updateStudent,
        deleteStudent,
        reassignCard,
        exportCsv,
        resetToMockData,
        isEnrollModalOpen,
        setIsEnrollModalOpen,
        toast,
        showToast,
        clearToast,
        isAuthenticated,
        isAuthReady,
        adminUsername,
        login,
        logout,
      }}
    >
      {children}
    </AttendanceContext.Provider>
  );
}

export function useAttendance() {
  const context = useContext(AttendanceContext);
  if (!context) {
    throw new Error('useAttendance must be used within an AttendanceProvider');
  }
  return context;
}
