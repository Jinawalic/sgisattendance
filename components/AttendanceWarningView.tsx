'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  AlertTriangle,
  ArrowLeft,
  CalendarDays,
  Clock,
  Hourglass,
  ShieldAlert,
  UserCheck,
} from 'lucide-react';

type WarningReason = 'too_early' | 'already_checked_out' | 'unregistered';

function formatFallbackDate(dateObj: Date): string {
  const day = String(dateObj.getDate()).padStart(2, '0');
  const month = String(dateObj.getMonth() + 1).padStart(2, '0');
  const year = dateObj.getFullYear();
  return `${day}/${month}/${year}`;
}

export default function AttendanceWarningView() {
  const searchParams = useSearchParams();
  const [fallbackDate, setFallbackDate] = useState('--/--/----');

  useEffect(() => {
    setFallbackDate(formatFallbackDate(new Date()));
  }, []);

  const rawReason = searchParams.get('reason');
  const reason: WarningReason =
    rawReason === 'already_checked_out' || rawReason === 'unregistered'
      ? rawReason
      : 'too_early';

  const studentName = searchParams.get('name')?.trim() || 'Student';
  const studentClass = searchParams.get('class')?.trim() || '';
  const admissionNumber = searchParams.get('admission')?.trim() || '';
  const timeIn = searchParams.get('timeIn')?.trim() || 'earlier today';
  const timeOut = searchParams.get('timeOut')?.trim() || 'earlier today';
  const remainingMinutes = Number(searchParams.get('remaining') || '30');
  const uid = searchParams.get('uid')?.trim() || 'Unknown Tag';
  const dateDisplay = searchParams.get('date')?.trim() || fallbackDate;

  const isUnregistered = reason === 'unregistered';
  const isTooEarly = reason === 'too_early';

  const badgeLabel = isUnregistered
    ? 'Unregistered NFC Card'
    : isTooEarly
      ? 'Early Sign-Out Blocked'
      : 'Already Signed Out';

  const headline = isUnregistered
    ? 'Unregistered NFC Card'
    : isTooEarly
      ? 'Sign-Out Not Allowed Yet'
      : 'Already Checked Out Today';

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-amber-50/40 to-rose-50/30 flex flex-col justify-between px-4 py-6 sm:px-6 lg:px-8">
      {/* School Brand Header */}
      <header className="w-full max-w-xl mx-auto flex flex-col items-center text-center pt-1 sm:pt-3">
        <div className="flex items-center gap-3 bg-white/90 backdrop-blur-sm border border-slate-200/80 rounded-2xl px-4 py-2.5 shadow-sm">
          <img
            src="/logo.png"
            alt="Seed of Glory International Schools Logo"
            className="h-9 w-9 sm:h-10 sm:w-10 rounded-xl object-contain bg-white border border-slate-100 p-0.5 shrink-0"
          />
          <div className="text-left">
            <p className="text-xs sm:text-sm font-bold text-slate-900 leading-tight">
              Seed of Glory International Schools
            </p>
            <p className="text-[11px] font-medium text-amber-700 leading-tight">
              SmartGate NFC Attendance Verification
            </p>
          </div>
        </div>
      </header>

      {/* Main Warning Card */}
      <main className="w-full max-w-xl mx-auto my-6 sm:my-8">
        <div
          className={`bg-white rounded-3xl border shadow-xl overflow-hidden ${
            isUnregistered
              ? 'border-rose-200/80 shadow-rose-900/5'
              : 'border-amber-200/80 shadow-amber-900/5'
          }`}
        >
          {/* Top Accent Strip */}
          <div
            className={`h-2 w-full bg-gradient-to-r ${
              isUnregistered
                ? 'from-rose-500 via-red-500 to-amber-500'
                : 'from-amber-400 via-amber-500 to-orange-500'
            }`}
          />

          <div className="p-6 sm:p-8 md:p-10 text-center">
            {/* Warning Icon */}
            <div className="relative inline-flex items-center justify-center mb-5 sm:mb-6">
              <span
                className={`absolute inline-flex h-20 w-20 sm:h-24 sm:w-24 rounded-full animate-ping opacity-35 ${
                  isUnregistered ? 'bg-rose-100' : 'bg-amber-100'
                }`}
              />
              <span
                className={`relative inline-flex h-20 w-20 sm:h-24 sm:w-24 rounded-full items-center justify-center border ${
                  isUnregistered
                    ? 'bg-rose-50 border-rose-200'
                    : 'bg-amber-50 border-amber-200'
                }`}
              >
                {isUnregistered ? (
                  <ShieldAlert className="h-10 w-10 sm:h-12 sm:w-12 text-rose-600" />
                ) : (
                  <AlertTriangle className="h-10 w-10 sm:h-12 sm:w-12 text-amber-600" />
                )}
              </span>
            </div>

            {/* Status Pill */}
            <div className="mb-3">
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${
                  isUnregistered
                    ? 'bg-rose-50 text-rose-700 border-rose-200'
                    : 'bg-amber-50 text-amber-700 border-amber-200'
                }`}
              >
                {isTooEarly ? (
                  <Hourglass className="w-3.5 h-3.5" />
                ) : (
                  <AlertTriangle className="w-3.5 h-3.5" />
                )}
                {badgeLabel}
              </span>
            </div>

            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight mb-4">
              {headline}
            </h1>

            {/* Dynamic Warning Notice Box */}
            <div
              className={`rounded-2xl px-4 py-4 sm:px-6 sm:py-5 mb-6 border ${
                isUnregistered
                  ? 'bg-rose-50/70 border-rose-100'
                  : 'bg-amber-50/70 border-amber-200/70'
              }`}
            >
              {isTooEarly && (
                <p className="text-base sm:text-lg font-medium text-slate-800 leading-relaxed">
                  <span className="font-bold text-slate-900">{studentName}</span>,
                  you cannot sign out yet because your attendance was marked less
                  than <span className="font-bold text-amber-800">30 minutes</span> ago.
                  Please wait{' '}
                  <span className="font-bold text-amber-800">
                    {Number.isFinite(remainingMinutes) ? remainingMinutes : 30}{' '}
                    {remainingMinutes === 1 ? 'minute' : 'minutes'}
                  </span>{' '}
                  before tapping to sign out.
                </p>
              )}

              {reason === 'already_checked_out' && (
                <p className="text-base sm:text-lg font-medium text-slate-800 leading-relaxed">
                  <span className="font-bold text-slate-900">{studentName}</span>,
                  your sign-in and sign-out for today have already been recorded
                  (checked out at{' '}
                  <span className="font-bold text-amber-800">{timeOut}</span>).
                </p>
              )}

              {isUnregistered && (
                <p className="text-base sm:text-lg font-medium text-slate-800 leading-relaxed">
                  No enrolled student record is linked to NFC card UID{' '}
                  <span className="font-mono font-bold text-rose-700">{uid}</span>.
                  Please assign this card UID to a student in the directory or
                  contact the school administrator.
                </p>
              )}

              {(studentClass || admissionNumber) && !isUnregistered && (
                <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-xs text-slate-600">
                  {studentClass && (
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-md bg-white border border-slate-200 font-medium text-slate-700">
                      {studentClass}
                    </span>
                  )}
                  {admissionNumber && (
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-md bg-white border border-slate-200 font-mono text-slate-700">
                      {admissionNumber}
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* Metadata Cards */}
            {isTooEarly ? (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-left mb-6">
                <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 px-4 py-3.5">
                  <div className="h-10 w-10 rounded-xl bg-amber-100/80 text-amber-700 flex items-center justify-center shrink-0">
                    <Clock className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      Time In
                    </p>
                    <p className="text-base font-bold font-mono text-slate-900 truncate">
                      {timeIn}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50/70 px-4 py-3.5">
                  <div className="h-10 w-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                    <Hourglass className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-700">
                      Wait Left
                    </p>
                    <p className="text-base font-bold font-mono text-amber-900 truncate">
                      {Number.isFinite(remainingMinutes) ? remainingMinutes : 30} min
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 px-4 py-3.5">
                  <div className="h-10 w-10 rounded-xl bg-slate-200/70 text-slate-700 flex items-center justify-center shrink-0">
                    <CalendarDays className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      Date
                    </p>
                    <p className="text-base font-bold font-mono text-slate-900 truncate">
                      {dateDisplay}
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-left mb-6">
                <div className="flex items-center gap-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 px-4 py-3.5">
                  <div className="h-10 w-10 rounded-xl bg-amber-100/80 text-amber-700 flex items-center justify-center shrink-0">
                    {isUnregistered ? (
                      <ShieldAlert className="h-5 w-5 text-rose-600" />
                    ) : (
                      <UserCheck className="h-5 w-5" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      {isUnregistered ? 'Scanned Value' : 'Time Out'}
                    </p>
                    <p className="text-base font-bold font-mono text-slate-900 truncate">
                      {isUnregistered ? uid : timeOut}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 px-4 py-3.5">
                  <div className="h-10 w-10 rounded-xl bg-slate-200/70 text-slate-700 flex items-center justify-center shrink-0">
                    <CalendarDays className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      Date
                    </p>
                    <p className="text-base font-bold font-mono text-slate-900 truncate">
                      {dateDisplay}
                    </p>
                  </div>
                </div>
              </div>
            )}

            <Link
              href="/scan"
              className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-sm px-6 py-3.5 shadow-sm transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              Return to NFC Gate Scanner
            </Link>
          </div>
        </div>
      </main>

      {/* Subtle Footer */}
      <footer className="w-full max-w-xl mx-auto text-center pb-1">
        <p className="text-xs text-slate-500">
          2026 © Seed of Glory International Schools • SmartGate NFC System
        </p>
      </footer>
    </div>
  );
}
