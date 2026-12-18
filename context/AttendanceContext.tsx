'use client';

import React, { createContext, useContext, useState, useEffect, useMemo, useCallback } from 'react';
import {
  Student,
  AttendanceRecord,
  ScanResult,
  KpiSummary,
  StudentClass,
  WhatsAppDeliveryInfo,
} from '@/types/attendance';
import {
  getCurrentTimeFormatted,
  evaluatePunctuality,
  generateWhatsAppMessage,
  displayFormattedPhone,
} from '@/lib/mock-data';

interface EnrollStudentInput {
  fullName: string;
  className: StudentClass;
  admissionNumber?: string;
  parentName: string;
  parentPhone: string;
  nfcCardUid?: string;
  gender?: 'M' | 'F';
}

export interface ToastMessage {
  id: number;
  title: string;
  message: string;
  type: 'success' | 'error';
}

export interface TapApiResponse {
  status: 'success' | 'warning';
  action:
    | 'sign_in'
    | 'sign_out'
    | 'early_signout_warning'
    | 'already_checked_out'
    | 'unregistered_card';
  student?: Student;
  record?: AttendanceRecord;
  timeDisplay?: string;
  dateDisplay?: string;
  timeIn?: string;
  timeOut?: string;
  elapsedMinutes?: number;
  remainingMinutes?: number;
  identifier?: string;
  message?: string;
  whatsappDelivery?: WhatsAppDeliveryInfo;
  result?: ScanResult;
  error?: string;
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
  processNfcTap: (payload: {
    cardUid: string;
  }) => Promise<TapApiResponse>;
  updateAttendanceStatus: (
    studentId: string,
    status: 'on_time' | 'late' | 'checked_out' | 'not_scanned'
  ) => Promise<AttendanceRecord>;
  enrollStudent: (data: EnrollStudentInput) => Promise<Student>;
  bulkEnrollStudents: (rows: EnrollStudentInput[]) => Promise<Student[]>;
  updateStudent: (studentId: string, data: Partial<Student>) => Promise<Student>;
  deleteStudent: (studentId: string) => Promise<void>;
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
  adminId: string;
  adminUsername: string;
  adminRole: string;
  login: (username: string, password: string, rememberMe?: boolean) => Promise<void>;
  updateAdminProfile: (data: {
    username: string;
    role: string;
    currentPassword?: string;
    newPassword?: string;
  }) => Promise<{ id: string; username: string; role: string }>;
  logout: () => Promise<void>;
}

const AttendanceContext = createContext<AttendanceContextType | undefined>(undefined);

export function AttendanceProvider({ children }: { children: React.ReactNode }) {
  const [students, setStudents] = useState<Student[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [activeView, setActiveView] = useState<'dashboard' | 'directory'>('dashboard');
  const [lastScannedStudentId, setLastScannedStudentId] = useState<string | null>(null);
  const [lastScanResult, setLastScanResult] = useState<ScanResult | null>(null);
  const [isEnrollModalOpen, setIsEnrollModalOpen] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isAuthReady, setIsAuthReady] = useState(false);
  const [adminId, setAdminId] = useState('');
  const [adminUsername, setAdminUsername] = useState('Gate Administrator');
  const [adminRole, setAdminRole] = useState('admin');

  useEffect(() => {
    if (typeof window === 'undefined') return;
    let active = true;

    async function hydrateAuth() {
      try {
        const saved =
          window.localStorage.getItem('smartgate_auth') ||
          window.sessionStorage.getItem('smartgate_auth');
        if (saved) {
          const parsed = JSON.parse(saved) as {
            id?: string;
            username?: string;
            role?: string;
          };
          setIsAuthenticated(true);
          if (parsed.id) setAdminId(parsed.id);
          if (parsed.username) setAdminUsername(parsed.username);
          if (parsed.role) setAdminRole(parsed.role);

          const params = new URLSearchParams();
          if (parsed.id) params.set('id', parsed.id);
          if (parsed.username) params.set('username', parsed.username);

          const profileRes = await fetch(
            `/api/auth/profile${params.toString() ? `?${params.toString()}` : ''}`,
            { cache: 'no-store' }
          );
          if (profileRes.ok && active) {
            const profileData = (await profileRes.json()) as {
              ok?: boolean;
              user?: { id: string; username: string; role: string };
            };
            if (profileData.ok && profileData.user) {
              setAdminId(profileData.user.id);
              setAdminUsername(profileData.user.username);
              setAdminRole(profileData.user.role);
            }
          }
        }
      } catch {
        // Ignore storage or offline errors
      } finally {
        if (active) {
          setIsAuthReady(true);
        }
      }
    }

    void hydrateAuth();
    return () => {
      active = false;
    };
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

  const login = useCallback(
    async (
      username: string,
      password: string,
      rememberMe = true
    ): Promise<void> => {
      const cleanUser = username.trim();
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: cleanUser, password }),
      });

      const body = (await res.json()) as {
        ok?: boolean;
        user?: { id: string; username: string; role: string };
        message?: string;
        error?: string;
      };

      if (!res.ok || !body.ok || !body.user) {
        const errMsg = body.error || 'Invalid username or password.';
        showToast('Login Failed', errMsg, 'error');
        throw new Error(errMsg);
      }

      const authenticatedUser = body.user.username;
      setIsAuthenticated(true);
      setAdminId(body.user.id);
      setAdminUsername(authenticatedUser);
      setAdminRole(body.user.role || 'admin');

      if (typeof window !== 'undefined') {
        const payload = JSON.stringify({
          id: body.user.id,
          username: authenticatedUser,
          role: body.user.role,
        });
        window.localStorage.removeItem('smartgate_auth');
        window.sessionStorage.removeItem('smartgate_auth');
        if (rememberMe) {
          window.localStorage.setItem('smartgate_auth', payload);
        } else {
          window.sessionStorage.setItem('smartgate_auth', payload);
        }
      }

      showToast(
        'Login Successful',
        body.message ||
          `Welcome back, ${authenticatedUser}! Opening Seed of Glory Attendance Dashboard...`,
        'success'
      );
    },
    [showToast]
  );

  const updateAdminProfile = useCallback(
    async (data: {
      username: string;
      role: string;
      currentPassword?: string;
      newPassword?: string;
    }): Promise<{ id: string; username: string; role: string }> => {
      const res = await fetch('/api/auth/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: adminId || undefined,
          currentUsername: adminUsername || undefined,
          username: data.username.trim(),
          role: data.role.trim(),
          currentPassword: data.currentPassword || '',
          newPassword: data.newPassword || '',
        }),
      });

      const body = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        user?: { id: string; username: string; role: string };
        message?: string;
        error?: string;
      };

      if (!res.ok || !body.ok || !body.user) {
        const errMsg = body.error || 'Failed to update profile settings.';
        showToast('Update Failed', errMsg, 'error');
        throw new Error(errMsg);
      }

      const updatedUser = body.user;
      setAdminId(updatedUser.id);
      setAdminUsername(updatedUser.username);
      setAdminRole(updatedUser.role);

      if (typeof window !== 'undefined') {
        const payload = JSON.stringify({
          id: updatedUser.id,
          username: updatedUser.username,
          role: updatedUser.role,
        });
        if (window.sessionStorage.getItem('smartgate_auth')) {
          window.sessionStorage.setItem('smartgate_auth', payload);
        } else {
          window.localStorage.setItem('smartgate_auth', payload);
        }
      }

      showToast(
        'Profile Updated',
        body.message || `Profile settings updated for ${updatedUser.username}.`,
        'success'
      );

      return updatedUser;
    },
    [adminId, adminUsername, showToast]
  );

  const logout = useCallback(async (): Promise<void> => {
    let message = 'You have been signed out of the admin portal.';
    try {
      const res = await fetch('/api/auth/logout', { method: 'POST' });
      const data = (await res.json().catch(() => ({}))) as {
        message?: string;
      };
      if (res.ok && data.message) {
        message = data.message;
      }
    } catch {
      // Proceed with local session clear even if offline
    } finally {
      setIsAuthenticated(false);
      setAdminId('');
      setAdminUsername('');
      setAdminRole('');
      if (typeof window !== 'undefined') {
        window.localStorage.removeItem('smartgate_auth');
        window.sessionStorage.removeItem('smartgate_auth');
      }
      showToast('Signed Out', message, 'success');
    }
  }, [showToast]);

  // Web NFC state
  const [isNfcListening, setIsNfcListening] = useState(false);
  const [nfcSupported, setNfcSupported] = useState(false);
  const [nfcStatusText, setNfcStatusText] = useState('NFC Standby');

  // Hydrate students & today's attendance from Neon Postgres on mount and auth change
  useEffect(() => {
    let active = true;
    async function loadFromDatabase() {
      try {
        const res = await fetch('/api/bootstrap', { cache: 'no-store' });
        if (!res.ok) return;
        const data = (await res.json()) as {
          students?: Student[];
          attendance?: AttendanceRecord[];
        };
        if (!active) return;
        if (Array.isArray(data.students)) {
          setStudents(data.students);
        }
        if (Array.isArray(data.attendance)) {
          setAttendance(data.attendance);
        }
      } catch {
        // Keep initial state if offline
      }
    }
    void loadFromDatabase();
    return () => {
      active = false;
    };
  }, [isAuthenticated]);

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

  // Derived KPI statistics across all database students
  const kpiStats = useMemo<KpiSummary>(() => {
    const totalEnrolled = students.length;
    const activeNfcCards = students.filter((s) => Boolean(s.nfcCardUid)).length;
    const attendanceByStudent = new Map(attendance.map((rec) => [rec.studentId, rec]));

    let signedInToday = 0;
    let onTimeCount = 0;
    let lateCount = 0;
    let signedOutCount = 0;
    let stillOnCampusCount = 0;
    let notYetScannedCount = 0;

    students.forEach((student) => {
      const rec = attendanceByStudent.get(student.id);
      if (rec?.timeIn) {
        signedInToday += 1;
        if (rec.signInStatus === 'on_time') onTimeCount += 1;
        if (rec.signInStatus === 'late') lateCount += 1;
      } else {
        notYetScannedCount += 1;
      }

      if (rec?.campusStatus === 'checked_out') {
        signedOutCount += 1;
      } else if (rec?.campusStatus === 'in_school') {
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

      // Find bound student strictly by NFC Card UID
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

        void fetch('/api/attendance/tap', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ cardUid: normalizedUid }),
        })
          .then((r) => (r.ok ? r.json() : null))
          .then((data) => {
            if (data?.record) {
              setAttendance((prev) =>
                prev.map((a) => (a.studentId === student.id ? data.record : a))
              );
            }
          })
          .catch(() => {});

        return result;
      }

      // Case 3: Second Tap of the Day -> Check 30-Minute Minimum Cooldown Before Sign Out
      if (existingRecord.timeIn && !existingRecord.timeOut) {
        const signInTimestamp = existingRecord.timeInRaw
          ? new Date(existingRecord.timeInRaw).getTime()
          : now.getTime();
        const elapsedMs = Math.max(0, now.getTime() - signInTimestamp);
        const cooldownMs = 30 * 60 * 1000;

        if (elapsedMs < cooldownMs) {
          const elapsedMinutes = Math.floor(elapsedMs / 60000);
          const remainingMinutes = Math.max(
            1,
            Math.ceil((cooldownMs - elapsedMs) / 60000)
          );
          const result: ScanResult = {
            timestamp: timeFormatted,
            cardUid: normalizedUid,
            action: 'early_signout_warning',
            student,
            record: existingRecord,
            elapsedMinutes,
            remainingMinutes,
            statusBadge: {
              label: `Cooldown Active (${remainingMinutes}m left)`,
              variant: 'amber',
            },
            headline: 'Early Sign-Out Blocked',
            subtext: `Sign-out requires at least 30 minutes after check-in. Wait ${remainingMinutes} more minute(s).`,
          };
          setLastScannedStudentId(student.id);
          setLastScanResult(result);
          return result;
        }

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

        void fetch('/api/attendance/tap', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ cardUid: normalizedUid }),
        })
          .then((r) => (r.ok ? r.json() : null))
          .then((data) => {
            if (data?.record) {
              setAttendance((prev) =>
                prev.map((a) => (a.studentId === student.id ? data.record : a))
              );
            }
          })
          .catch(() => {});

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

  // Async NFC Tap API Processor (Matches NFC Card UID and updates Neon DB)
  const processNfcTap = useCallback(
    async (payload: {
      cardUid: string;
    }): Promise<TapApiResponse> => {
      const res = await fetch('/api/attendance/tap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = (await res.json()) as TapApiResponse;
      if (!res.ok) {
        throw new Error(data.error || 'Failed to record NFC attendance.');
      }

      if (data.result) {
        setLastScanResult(data.result);
      }

      if (data.student && data.record) {
        const savedRecord = data.record;
        const targetStudentId = data.student.id;
        setLastScannedStudentId(targetStudentId);
        setAttendance((prev) => {
          const exists = prev.some((a) => a.studentId === targetStudentId);
          if (exists) {
            return prev.map((a) =>
              a.studentId === targetStudentId ? savedRecord : a
            );
          }
          return [savedRecord, ...prev];
        });
      }

      return data;
    },
    []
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

  // Manual Attendance / Status Update from Dashboard Table (Dynamic DB + Toast)
  const updateAttendanceStatus = useCallback(
    async (
      studentId: string,
      status: 'on_time' | 'late' | 'checked_out' | 'not_scanned'
    ): Promise<AttendanceRecord> => {
      const student = students.find((s) => s.id === studentId);
      const studentName = student?.fullName || 'Student';

      const res = await fetch(
        `/api/attendance/${encodeURIComponent(studentId)}`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status }),
        }
      );

      const data = (await res.json().catch(() => ({}))) as {
        record?: AttendanceRecord;
        error?: string;
      };

      if (!res.ok || !data.record) {
        const errMsg = data.error || 'Failed to update attendance record.';
        showToast('Attendance Update Failed', errMsg, 'error');
        throw new Error(errMsg);
      }

      const savedRecord = data.record;

      setAttendance((prev) => {
        const exists = prev.some((a) => a.studentId === studentId);
        if (exists) {
          return prev.map((a) => (a.studentId === studentId ? savedRecord : a));
        }
        return [savedRecord, ...prev];
      });

      if (status !== 'not_scanned') {
        setLastScannedStudentId(studentId);
      } else {
        setLastScanResult((prev) =>
          prev?.student?.id === studentId ? null : prev
        );
      }

      if (status === 'not_scanned') {
        showToast(
          'Attendance Cleared',
          `Cleared today's attendance record for ${studentName}.`,
          'success'
        );
      } else if (status === 'checked_out') {
        showToast(
          'Sign-Out Recorded',
          `${studentName} has been signed out at ${savedRecord.timeOut || 'now'}.`,
          'success'
        );
      } else {
        showToast(
          'Sign-In Recorded',
          `${studentName} has been marked ${status === 'late' ? 'Late' : 'On-Time'} at ${savedRecord.timeIn || 'now'}.`,
          'success'
        );
      }

      return savedRecord;
    },
    [students, showToast]
  );

  // Student Enrollment (Prisma API + Success Toast)
  const enrollStudent = useCallback(
    async (data: EnrollStudentInput): Promise<Student> => {
      const payload = {
        admissionNumber: (data.admissionNumber || '').trim().toUpperCase(),
        fullName: data.fullName.trim(),
        className: data.className,
        parentName: data.parentName.trim(),
        parentPhone: data.parentPhone.trim(),
        nfcCardUid: (data.nfcCardUid || '').trim().toUpperCase(),
        gender: data.gender || 'M',
      };

      const res = await fetch('/api/students', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const body = (await res.json()) as {
        student?: Student;
        attendance?: AttendanceRecord;
        message?: string;
        error?: string;
      };

      if (!res.ok || !body.student) {
        const errMsg = body.error || 'Failed to enroll student.';
        showToast('Enrollment Failed', errMsg, 'error');
        throw new Error(errMsg);
      }

      const savedStudent = body.student;
      const savedAttendance = body.attendance;

      setStudents((prev) => [
        savedStudent,
        ...prev.filter((s) => s.id !== savedStudent.id),
      ]);

      if (savedAttendance) {
        setAttendance((prev) => [
          savedAttendance,
          ...prev.filter((a) => a.studentId !== savedStudent.id),
        ]);
      }

      showToast(
        'Student Added',
        body.message ||
          `${savedStudent.fullName} (${savedStudent.admissionNumber}) enrolled successfully.`,
        'success'
      );

      return savedStudent;
    },
    [showToast]
  );

  // Bulk Student Enrollment (Prisma API + Success Toast)
  const bulkEnrollStudents = useCallback(
    async (rows: EnrollStudentInput[]): Promise<Student[]> => {
      const timestamp = Date.now();
      const payloadRows = rows.map((data, index) => ({
        id: `std-${timestamp}-${index}`,
        admissionNumber: (data.admissionNumber || '').trim().toUpperCase(),
        fullName: data.fullName.trim(),
        className: data.className,
        parentName: data.parentName.trim(),
        parentPhone: data.parentPhone.trim(),
        nfcCardUid: (data.nfcCardUid || '').trim().toUpperCase(),
        gender: data.gender || 'M',
      }));

      const res = await fetch('/api/students/bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ students: payloadRows }),
      });

      const body = (await res.json()) as {
        students?: Student[];
        attendance?: AttendanceRecord[];
        count?: number;
        message?: string;
        error?: string;
      };

      if (!res.ok || !Array.isArray(body.students)) {
        const errMsg = body.error || 'Failed to upload students in bulk.';
        showToast('Bulk Upload Failed', errMsg, 'error');
        throw new Error(errMsg);
      }

      const savedStudents = body.students;
      const savedAttendance = Array.isArray(body.attendance)
        ? body.attendance
        : [];

      const uploadedIds = new Set(savedStudents.map((s) => s.id));
      const uploadedStudentIds = new Set(savedAttendance.map((a) => a.studentId));

      setStudents((prev) => [
        ...savedStudents,
        ...prev.filter((s) => !uploadedIds.has(s.id)),
      ]);

      if (savedAttendance.length > 0) {
        setAttendance((prev) => [
          ...savedAttendance,
          ...prev.filter((a) => !uploadedStudentIds.has(a.studentId)),
        ]);
      }

      showToast(
        'Bulk Upload Successful',
        body.message ||
          `${savedStudents.length} student${savedStudents.length === 1 ? '' : 's'} uploaded successfully.`,
        'success'
      );

      return savedStudents;
    },
    [showToast]
  );

  // Update Student (Prisma API + Toast)
  const updateStudent = useCallback(
    async (studentId: string, data: Partial<Student>): Promise<Student> => {
      const res = await fetch(`/api/students/${encodeURIComponent(studentId)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });

      const body = (await res.json()) as {
        student?: Student;
        error?: string;
      };

      if (!res.ok || !body.student) {
        const errMsg = body.error || 'Failed to update student profile.';
        showToast('Update Failed', errMsg, 'error');
        throw new Error(errMsg);
      }

      const savedStudent = body.student;
      setStudents((prev) =>
        prev.map((s) => (s.id === studentId ? savedStudent : s))
      );

      showToast(
        'Student Updated',
        `${savedStudent.fullName} (${savedStudent.admissionNumber}) updated successfully.`,
        'success'
      );

      return savedStudent;
    },
    [showToast]
  );

  // Delete Student (Prisma API + Toast)
  const deleteStudent = useCallback(
    async (studentId: string): Promise<void> => {
      const targetStudent = students.find((s) => s.id === studentId);
      const res = await fetch(`/api/students/${encodeURIComponent(studentId)}`, {
        method: 'DELETE',
      });

      const body = (await res.json()) as {
        ok?: boolean;
        error?: string;
      };

      if (!res.ok) {
        const errMsg = body.error || 'Failed to delete student record.';
        showToast('Delete Failed', errMsg, 'error');
        throw new Error(errMsg);
      }

      setStudents((prev) => prev.filter((s) => s.id !== studentId));
      setAttendance((prev) => prev.filter((a) => a.studentId !== studentId));

      showToast(
        'Student Deleted',
        `${targetStudent?.fullName || 'Student'} has been removed from the database.`,
        'success'
      );
    },
    [students, showToast]
  );

  // Reassign Card UID
  const reassignCard = useCallback((studentId: string, newUid: string) => {
    const cleanUid = newUid.trim().toUpperCase();
    setStudents((prev) =>
      prev.map((s) =>
        s.id === studentId ? { ...s, nfcCardUid: cleanUid } : s
      )
    );

    void fetch(`/api/students/${encodeURIComponent(studentId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nfcCardUid: cleanUid }),
    }).catch(() => {});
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

  // Reset today's attendance records in the database
  const resetToMockData = useCallback(() => {
    setLastScanResult(null);
    setLastScannedStudentId(null);

    void fetch('/api/reset', { method: 'POST' })
      .then(() => fetch('/api/bootstrap', { cache: 'no-store' }))
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.students) setStudents(data.students);
        if (data?.attendance) setAttendance(data.attendance);
      })
      .catch(() => {});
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
        processNfcTap,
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
        adminId,
        adminUsername,
        adminRole,
        login,
        updateAdminProfile,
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
