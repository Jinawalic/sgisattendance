'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useAttendance } from '@/context/AttendanceContext';
import {
  CheckCircle2,
  Clock,
  Calendar,
  MessageSquare,
  ShieldCheck,
  ScanLine,
  Loader2,
  LogOut,
  ExternalLink,
  CheckCheck,
} from 'lucide-react';
import { Student, WhatsAppDeliveryInfo } from '@/types/attendance';
import {
  buildCustomWhatsAppMessage,
  buildWhatsAppForwardUrl,
  normalizeWhatsAppPhone,
} from '@/lib/whatsapp';

interface LatestAttendanceResponse {
  found: boolean;
  action?: 'sign_in' | 'sign_out';
  student?: Student | null;
  timeDisplay?: string;
  dateDisplay?: string;
  whatsappDelivery?: WhatsAppDeliveryInfo | null;
}

export default function AttendanceSuccessView() {
  const searchParams = useSearchParams();
  const { lastScanResult } = useAttendance();

  const paramName = searchParams.get('name')?.trim();
  const paramTime = searchParams.get('time')?.trim();
  const paramDate = searchParams.get('date')?.trim();
  const paramClass = searchParams.get('class')?.trim();
  const paramAdmission = searchParams.get('admission')?.trim();
  const paramType = searchParams.get('type')?.trim();
  const paramStudentId = searchParams.get('studentId')?.trim();
  const paramUid = searchParams.get('uid')?.trim();

  const hasContextMatch =
    Boolean(lastScanResult?.student) &&
    (lastScanResult?.action === 'sign_in' ||
      lastScanResult?.action === 'sign_out');

  const needsDbFetch = !paramName && !hasContextMatch;

  const [isLoading, setIsLoading] = useState(needsDbFetch);
  const [dbLatest, setDbLatest] = useState<LatestAttendanceResponse | null>(null);

  useEffect(() => {
    if (!needsDbFetch) {
      setIsLoading(false);
      return;
    }

    let active = true;
    async function loadLatest() {
      setIsLoading(true);
      try {
        const query = new URLSearchParams();
        if (paramStudentId) query.set('studentId', paramStudentId);
        if (paramUid) query.set('uid', paramUid);
        if (paramAdmission) query.set('admission', paramAdmission);

        const qs = query.toString();
        const res = await fetch(
          `/api/attendance/latest${qs ? `?${qs}` : ''}`,
          { cache: 'no-store' }
        );
        if (!res.ok) return;
        const data = (await res.json()) as LatestAttendanceResponse;
        if (active) {
          setDbLatest(data);
        }
      } catch {
        // Leave empty state if offline
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    }

    void loadLatest();
    return () => {
      active = false;
    };
  }, [needsDbFetch, paramStudentId, paramUid, paramAdmission]);

  const studentName =
    paramName ||
    (hasContextMatch ? lastScanResult?.student?.fullName : undefined) ||
    dbLatest?.student?.fullName ||
    '';

  const scanType: 'sign_in' | 'sign_out' =
    paramType === 'sign_out'
      ? 'sign_out'
      : paramType === 'sign_in'
        ? 'sign_in'
        : hasContextMatch && lastScanResult?.action === 'sign_out'
          ? 'sign_out'
          : dbLatest?.action === 'sign_out'
            ? 'sign_out'
            : 'sign_in';

  const displayTime =
    paramTime ||
    (hasContextMatch && lastScanResult?.timestamp
      ? lastScanResult.timestamp.toLowerCase().replace(/\s+/g, '')
      : undefined) ||
    dbLatest?.timeDisplay ||
    '—';

  const displayDate = paramDate || dbLatest?.dateDisplay || '—';

  const studentClass =
    paramClass ||
    (hasContextMatch ? lastScanResult?.student?.className : undefined) ||
    dbLatest?.student?.className;

  const admissionNo =
    paramAdmission ||
    (hasContextMatch ? lastScanResult?.student?.admissionNumber : undefined) ||
    dbLatest?.student?.admissionNumber;

  const isSignOut = scanType === 'sign_out';

  const contextPreview = hasContextMatch ? lastScanResult?.whatsAppPreview : undefined;
  const dbDelivery = dbLatest?.whatsappDelivery;

  const fallbackMessageText =
    studentName
      ? buildCustomWhatsAppMessage({
          type: scanType,
          student: {
            fullName: studentName,
            className: (studentClass || 'Nursery 1') as Student['className'],
            admissionNumber: admissionNo || 'N/A',
            parentName:
              contextPreview?.recipient ||
              dbDelivery?.recipientName ||
              'Parent/Guardian',
            nfcCardUid: lastScanResult?.cardUid || '',
          },
          timeFormatted: displayTime,
          dateFormatted: displayDate !== '—' ? displayDate : undefined,
        })
      : '';

  const whatsAppMessageText =
    contextPreview?.messageText || dbDelivery?.messageText || fallbackMessageText;

  const rawParentPhone =
    contextPreview?.phoneNumber ||
    dbDelivery?.recipientPhone ||
    lastScanResult?.student?.parentPhone ||
    dbLatest?.student?.parentPhone ||
    '';

  const normalizedParentPhone = normalizeWhatsAppPhone(rawParentPhone);
  const formattedParentPhone =
    normalizedParentPhone?.formatted || rawParentPhone;

  const parentRecipient =
    contextPreview?.recipient ||
    dbDelivery?.recipientName ||
    lastScanResult?.student?.parentName ||
    dbLatest?.student?.parentName ||
    'Parent/Guardian';

  const whatsAppForwardUrl =
    contextPreview?.whatsappUrl ||
    dbDelivery?.whatsappUrl ||
    buildWhatsAppForwardUrl(rawParentPhone, whatsAppMessageText);

  const whatsAppDelivered =
    contextPreview?.delivered ?? dbDelivery?.delivered ?? false;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-between px-4 py-6 sm:px-6 sm:py-10 relative overflow-hidden">
      {/* Subtle Decorative Accents */}
      <div className="pointer-events-none absolute -top-28 -right-28 w-80 h-80 sm:w-96 sm:h-96 rounded-full bg-emerald-500/10 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-28 -left-28 w-80 h-80 sm:w-96 sm:h-96 rounded-full bg-sky-900/5 blur-3xl" />

      {/* Top School Brand Header */}
      <header className="relative z-10 w-full max-w-lg mx-auto flex items-center justify-center gap-3 pt-1">
        <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-white border border-slate-200 p-1.5 shadow-xs shrink-0">
          <img
            src="/logo.png"
            alt="Seed of Glory International Schools Logo"
            className="w-full h-full object-contain"
          />
        </div>
        <div className="min-w-0 text-left">
          <p className="text-sm sm:text-base font-bold text-slate-900 truncate">
            Seed of Glory International Schools
          </p>
          <p className="text-[11px] sm:text-xs font-semibold text-emerald-700 truncate">
            SmartGate NFC Attendance System
          </p>
        </div>
      </header>

      {/* Main Confirmation Card */}
      <main className="relative z-10 w-full max-w-lg mx-auto my-6 sm:my-10">
        <div className="bg-white rounded-3xl border border-slate-200 shadow-xl shadow-slate-200/60 p-5 sm:p-8 text-center space-y-6 animate-in fade-in zoom-in-95 duration-300">
          {isLoading ? (
            <div className="py-12 flex flex-col items-center justify-center gap-3">
              <Loader2 className="w-9 h-9 text-emerald-600 animate-spin" />
              <p className="text-sm font-medium text-slate-600">
                Loading latest attendance record...
              </p>
            </div>
          ) : !studentName ? (
            <div className="py-8 space-y-4">
              <div className="w-16 h-16 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center mx-auto">
                <ScanLine className="w-8 h-8" />
              </div>
              <div className="space-y-1.5">
                <h1 className="text-xl font-extrabold text-slate-900">
                  No Attendance Recorded Yet
                </h1>
                <p className="text-sm text-slate-600 max-w-sm mx-auto">
                  Tap a student&apos;s NFC card on the gate scanner to record
                  arrival or departure attendance.
                </p>
              </div>
              <Link
                href="/scan"
                className="inline-flex items-center justify-center gap-2 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm px-6 py-3 shadow-sm transition-colors"
              >
                <ScanLine className="w-4 h-4" />
                Open NFC Gate Scanner
              </Link>
            </div>
          ) : (
            <>
              {/* Verified Success Icon */}
              <div className="flex flex-col items-center gap-3">
                <div
                  className={`w-16 h-16 sm:w-20 sm:h-20 rounded-full flex items-center justify-center ring-8 shadow-sm ${
                    isSignOut
                      ? 'bg-blue-100 text-blue-600 ring-blue-50'
                      : 'bg-emerald-100 text-emerald-600 ring-emerald-50'
                  }`}
                >
                  {isSignOut ? (
                    <LogOut className="w-8 h-8 sm:w-10 sm:h-10" />
                  ) : (
                    <CheckCircle2 className="w-9 h-9 sm:w-11 sm:h-11" />
                  )}
                </div>

                <span
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${
                    isSignOut
                      ? 'bg-blue-50 text-blue-700 border-blue-200'
                      : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  }`}
                >
                  <ShieldCheck
                    className={`w-3.5 h-3.5 ${
                      isSignOut ? 'text-blue-600' : 'text-emerald-600'
                    }`}
                  />
                  <span>
                    {isSignOut ? 'Sign-Out Confirmed' : 'Attendance Confirmed'}
                  </span>
                </span>
              </div>

              {/* Dynamic Confirmation Note */}
              <div className="space-y-2 px-1">
                <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 leading-snug tracking-tight break-words">
                  <span
                    className={isSignOut ? 'text-blue-700' : 'text-emerald-700'}
                  >
                    {studentName}
                  </span>
                  , your {isSignOut ? 'sign-out' : 'attendance'} has been
                  recorded successfully.
                </h1>

                {(studentClass || admissionNo) && (
                  <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                    {studentClass && (
                      <span className="px-2.5 py-0.5 rounded-lg text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                        {studentClass}
                      </span>
                    )}
                    {admissionNo && (
                      <span className="px-2.5 py-0.5 rounded-lg text-xs font-mono font-semibold bg-slate-100 text-slate-600 border border-slate-200">
                        {admissionNo}
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* Dynamic Time & Date Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-left">
                <div className="rounded-2xl bg-slate-50 border border-slate-200/90 p-4 flex items-center gap-3.5">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                      isSignOut
                        ? 'bg-blue-100 text-blue-700'
                        : 'bg-emerald-100 text-emerald-700'
                    }`}
                  >
                    <Clock className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Time
                    </p>
                    <p className="text-base sm:text-lg font-mono font-extrabold text-slate-900 truncate">
                      {displayTime}
                    </p>
                  </div>
                </div>

                <div className="rounded-2xl bg-slate-50 border border-slate-200/90 p-4 flex items-center gap-3.5">
                  <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center shrink-0">
                    <Calendar className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Date
                    </p>
                    <p className="text-base sm:text-lg font-mono font-extrabold text-slate-900 truncate">
                      {displayDate}
                    </p>
                  </div>
                </div>
              </div>

              {/* Parent WhatsApp Notification Card */}
              <div
                className={`rounded-2xl border p-4 text-left space-y-3 ${
                  isSignOut
                    ? 'bg-blue-50/60 border-blue-200/80'
                    : 'bg-emerald-50/60 border-emerald-200/90'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div
                    className={`flex items-center gap-2 text-xs font-bold ${
                      isSignOut ? 'text-blue-900' : 'text-emerald-900'
                    }`}
                  >
                    <MessageSquare
                      className={`w-4 h-4 shrink-0 ${
                        isSignOut ? 'text-blue-600' : 'text-emerald-600'
                      }`}
                    />
                    <span>
                      {whatsAppDelivered
                        ? `WhatsApp ${isSignOut ? 'departure' : 'arrival'} alert forwarded`
                        : `Custom WhatsApp ${isSignOut ? 'departure' : 'arrival'} message ready`}
                    </span>
                  </div>
                  {formattedParentPhone && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-mono font-semibold bg-white border border-slate-200 text-slate-800">
                      <CheckCheck className="w-3 h-3 text-emerald-600" />
                      {parentRecipient} • {formattedParentPhone}
                    </span>
                  )}
                </div>

                {whatsAppMessageText && (
                  <div className="rounded-xl bg-white border border-slate-200/80 p-3 text-xs text-slate-700 whitespace-pre-line leading-relaxed max-h-48 overflow-y-auto">
                    {whatsAppMessageText}
                  </div>
                )}

                {whatsAppForwardUrl && !whatsAppDelivered && (
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                    <span className="text-[11px] text-slate-500">
                      Forward directly to parent&apos;s registered WhatsApp number
                    </span>
                    <a
                      href={whatsAppForwardUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#25D366] hover:bg-[#1fb857] text-white font-semibold text-xs px-3.5 py-2 shadow-xs transition-colors shrink-0"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      Forward on WhatsApp
                    </a>
                  </div>
                )}
              </div>

              <div>
                <Link
                  href="/scan"
                  className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-sm px-6 py-3 shadow-sm transition-colors"
                >
                  <ScanLine className="w-4 h-4" />
                  Scan Next Student
                </Link>
              </div>
            </>
          )}
        </div>
      </main>

      {/* Footer */}
      <footer className="relative z-10 w-full max-w-lg mx-auto text-center text-xs text-slate-500 font-medium pb-1">
        <div className="inline-flex items-center justify-center gap-2">
          <img
            src="/logo.png"
            alt="Seed of Glory"
            className="w-4 h-4 object-contain"
          />
          <span>2026 © Seed of Glory International Schools</span>
        </div>
      </footer>
    </div>
  );
}
