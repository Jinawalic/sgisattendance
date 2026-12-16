'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Clock,
  Hourglass,
  Loader2,
  LogOut,
  MessageSquare,
  Nfc,
  Radio,
  ScanLine,
  Search,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  WifiOff,
} from 'lucide-react';
import { TapApiResponse, useAttendance } from '@/context/AttendanceContext';
import {
  isWebNfcSupported,
  startWebNfcScan,
  WebNfcTagReadPayload,
} from '@/lib/nfc';

const AUTO_RETURN_SECONDS = 5;

interface ActiveScanDisplay {
  response: TapApiResponse;
  scannedUid: string;
}

export default function StudentScanView() {
  const { processNfcTap } = useAttendance();

  const [isScanning, setIsScanning] = useState(false);
  const [needsGestureStart, setNeedsGestureStart] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [webNfcAvailable, setWebNfcAvailable] = useState(false);
  const [statusMessage, setStatusMessage] = useState(
    'Initializing continuous NFC scanner...'
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [manualCardUid, setManualCardUid] = useState('');
  const [clockDisplay, setClockDisplay] = useState('--:--');
  const [activeDisplay, setActiveDisplay] = useState<ActiveScanDisplay | null>(
    null
  );
  const [countdown, setCountdown] = useState<number>(AUTO_RETURN_SECONDS);

  const abortControllerRef = useRef<AbortController | null>(null);
  const isScanningRef = useRef(false);
  const processingRef = useRef(false);
  const showingResultRef = useRef(false);
  const lastReadRef = useRef<{ key: string; at: number } | null>(null);

  useEffect(() => {
    showingResultRef.current = Boolean(activeDisplay);
  }, [activeDisplay]);

  const startContinuousListening = useCallback(
    async (isAutoAttempt = false) => {
      if (isScanningRef.current) return;

      if (!isWebNfcSupported()) {
        setWebNfcAvailable(false);
        setIsScanning(false);
        isScanningRef.current = false;
        setStatusMessage(
          'Web NFC requires Android Chrome. Use manual Card UID input below on desktop.'
        );
        return;
      }

      setErrorMessage(null);
      const controller = new AbortController();
      abortControllerRef.current = controller;
      isScanningRef.current = true;
      setIsScanning(true);
      setNeedsGestureStart(false);

      await startWebNfcScan({
        signal: controller.signal,
        continuous: true,
        onStatus: (msg) => setStatusMessage(msg),
        onTagRead: (tag: WebNfcTagReadPayload) => {
          // Ignore card reads while submitting or while the 5-second confirmation is visible
          if (processingRef.current || showingResultRef.current) {
            return;
          }

          const scannedUid = tag.cardUid?.trim().toUpperCase();
          if (!scannedUid) {
            setErrorMessage(
              'Could not read NFC Card UID from this tag. Hold card steady and try again.'
            );
            return;
          }

          const now = Date.now();
          if (
            lastReadRef.current &&
            lastReadRef.current.key === scannedUid &&
            now - lastReadRef.current.at < 3000
          ) {
            return;
          }
          lastReadRef.current = { key: scannedUid, at: now };

          void (async () => {
            processingRef.current = true;
            setIsSubmitting(true);
            setErrorMessage(null);
            setStatusMessage(`Card ${scannedUid} detected — Recording attendance...`);

            try {
              const res = await processNfcTap({ cardUid: scannedUid });
              showingResultRef.current = true;
              setCountdown(AUTO_RETURN_SECONDS);
              setActiveDisplay({ response: res, scannedUid });
            } catch (err) {
              const message =
                err instanceof Error
                  ? err.message
                  : 'Unable to record attendance. Please try again.';
              setErrorMessage(message);
              setStatusMessage(
                'Hold NFC card firmly against the back of your phone...'
              );
            } finally {
              processingRef.current = false;
              setIsSubmitting(false);
            }
          })();
        },
        onError: (errMsg) => {
          const lower = errMsg.toLowerCase();
          const isGestureRequired =
            lower.includes('gesture') ||
            lower.includes('user interaction') ||
            lower.includes('not allowed') ||
            lower.includes('notallowederror') ||
            lower.includes('permission');

          const isFatalStartFailure =
            isGestureRequired ||
            lower.includes('not supported') ||
            lower.includes('notsupportederror') ||
            lower.includes('securityerror') ||
            lower.includes('web nfc failed');

          if (isFatalStartFailure) {
            isScanningRef.current = false;
            setIsScanning(false);
            abortControllerRef.current = null;

            if (isAutoAttempt && isGestureRequired) {
              setNeedsGestureStart(true);
              setErrorMessage(null);
              setStatusMessage(
                'Tap once to enable continuous hands-free NFC listening.'
              );
            } else {
              setErrorMessage(errMsg);
              setStatusMessage('Tap the radar button to restart NFC listening.');
            }
          } else {
            // Keep NDEFReader alive on transient tag read errors (onreadingerror)
            setErrorMessage(errMsg);
          }
        },
      });
    },
    [processNfcTap]
  );

  // Clock + automatic Web NFC activation on mount
  useEffect(() => {
    const supported = isWebNfcSupported();
    setWebNfcAvailable(supported);

    const updateClock = () => {
      const now = new Date();
      setClockDisplay(
        now.toLocaleTimeString('en-US', {
          hour: 'numeric',
          minute: '2-digit',
          hour12: true,
        })
      );
    };
    updateClock();
    const clockInterval = window.setInterval(updateClock, 15000);

    if (supported) {
      void startContinuousListening(true);
    } else {
      setStatusMessage(
        'Desktop / Manual Card UID Mode — Enter a Card UID below.'
      );
    }

    return () => {
      window.clearInterval(clockInterval);
      isScanningRef.current = false;
      abortControllerRef.current?.abort();
    };
  }, [startContinuousListening]);

  // Re-arm automatically if user returns to this Chrome tab while paused
  useEffect(() => {
    const handleVisibility = () => {
      if (
        document.visibilityState === 'visible' &&
        isWebNfcSupported() &&
        !isScanningRef.current &&
        !needsGestureStart
      ) {
        void startContinuousListening(true);
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () =>
      document.removeEventListener('visibilitychange', handleVisibility);
  }, [needsGestureStart, startContinuousListening]);

  // 5-second countdown while student attendance/warning is shown, then return automatically to listening
  useEffect(() => {
    if (!activeDisplay) return;

    setCountdown(AUTO_RETURN_SECONDS);
    const interval = window.setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          window.clearInterval(interval);
          showingResultRef.current = false;
          setActiveDisplay(null);
          setManualCardUid('');
          setErrorMessage(null);
          if (lastReadRef.current) {
            lastReadRef.current.at = Date.now();
          }
          setStatusMessage(
            isScanningRef.current
              ? 'Hold NFC card firmly against the back of your phone...'
              : 'Tap the radar button to restart NFC listening.'
          );
          return AUTO_RETURN_SECONDS;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(interval);
  }, [activeDisplay]);

  const handleReturnNow = () => {
    showingResultRef.current = false;
    setActiveDisplay(null);
    setManualCardUid('');
    setErrorMessage(null);
    if (lastReadRef.current) {
      lastReadRef.current.at = Date.now();
    }
    if (webNfcAvailable && !isScanningRef.current) {
      void startContinuousListening(false);
    } else if (isScanningRef.current) {
      setStatusMessage('Hold NFC card firmly against the back of your phone...');
    }
  };

  const handleToggleScan = async () => {
    if (isScanningRef.current) {
      abortControllerRef.current?.abort();
      abortControllerRef.current = null;
      isScanningRef.current = false;
      setIsScanning(false);
      setStatusMessage('NFC scanner paused. Tap to resume automatic listening.');
      return;
    }

    await startContinuousListening(false);
  };

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = manualCardUid.trim().toUpperCase();
    if (!cleaned || isSubmitting || processingRef.current) return;

    processingRef.current = true;
    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const res = await processNfcTap({ cardUid: cleaned });
      showingResultRef.current = true;
      setCountdown(AUTO_RETURN_SECONDS);
      setActiveDisplay({ response: res, scannedUid: cleaned });
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Unable to record attendance. Please try again.';
      setErrorMessage(message);
    } finally {
      processingRef.current = false;
      setIsSubmitting(false);
    }
  };

  // Render inline 5-second Result Screen without unmounting Web NFC reader
  const renderResultScreen = () => {
    if (!activeDisplay) return null;
    const { response, scannedUid } = activeDisplay;
    const progressPercent = Math.max(
      0,
      Math.min(100, (countdown / AUTO_RETURN_SECONDS) * 100)
    );

    if (response.status === 'success' && response.student) {
      const isSignOut = response.action === 'sign_out';
      const student = response.student;
      const displayTime =
        response.timeDisplay ||
        response.result?.timestamp?.toLowerCase().replace(/\s+/g, '') ||
        '—';
      const displayDate = response.dateDisplay || '—';

      return (
        <div className="bg-white rounded-3xl border border-slate-200 shadow-xl shadow-slate-200/60 p-5 sm:p-8 text-center space-y-5 animate-in fade-in zoom-in-95 duration-200">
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

          <div className="space-y-2 px-1">
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 leading-snug tracking-tight break-words">
              <span className={isSignOut ? 'text-blue-700' : 'text-emerald-700'}>
                {student.fullName}
              </span>
              , your {isSignOut ? 'sign-out' : 'attendance'} has been recorded
              successfully.
            </h1>

            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              <span className="px-2.5 py-0.5 rounded-lg text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                {student.className}
              </span>
              <span className="px-2.5 py-0.5 rounded-lg text-xs font-mono font-semibold bg-slate-100 text-slate-600 border border-slate-200">
                {student.admissionNumber}
              </span>
            </div>
          </div>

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

          <div
            className={`rounded-2xl border px-4 py-3 flex items-center justify-center gap-2.5 text-xs font-semibold ${
              isSignOut
                ? 'bg-blue-50/70 border-blue-200/80 text-blue-900'
                : 'bg-emerald-50/70 border-emerald-200/80 text-emerald-900'
            }`}
          >
            <MessageSquare
              className={`w-4 h-4 shrink-0 ${
                isSignOut ? 'text-blue-600' : 'text-emerald-600'
              }`}
            />
            <span>
              WhatsApp {isSignOut ? 'departure' : 'arrival'} notification has been
              sent to parent/guardian.
            </span>
          </div>

          {/* 5-second auto-return bar */}
          <div className="pt-1 space-y-2.5">
            <div className="w-full h-1.5 rounded-full bg-slate-100 overflow-hidden">
              <div
                className="h-full bg-emerald-500 transition-all duration-1000 ease-linear"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-500">
                Returning to NFC scanner in{' '}
                <strong className="font-mono text-slate-800">{countdown}s</strong>
                ...
              </span>
              <button
                type="button"
                onClick={handleReturnNow}
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs px-4 py-2 transition-colors"
              >
                <ScanLine className="w-3.5 h-3.5" />
                Scan Next Now
              </button>
            </div>
          </div>
        </div>
      );
    }

    // Warning display (Too Early < 30m, Already Checked Out, or Unregistered Card)
    const isUnregistered = response.action === 'unregistered_card';
    const isTooEarly = response.action === 'early_signout_warning';
    const studentName = response.student?.fullName || 'Student';
    const remaining = response.remainingMinutes ?? 30;
    const timeIn = response.timeIn || response.record?.timeIn || 'earlier today';
    const timeOut =
      response.timeOut || response.record?.timeOut || 'earlier today';
    const displayDate = response.dateDisplay || '—';

    return (
      <div
        className={`bg-white rounded-3xl border shadow-xl overflow-hidden animate-in fade-in zoom-in-95 duration-200 ${
          isUnregistered ? 'border-rose-200/80' : 'border-amber-200/80'
        }`}
      >
        <div
          className={`h-2 w-full bg-gradient-to-r ${
            isUnregistered
              ? 'from-rose-500 via-red-500 to-amber-500'
              : 'from-amber-400 via-amber-500 to-orange-500'
          }`}
        />

        <div className="p-6 sm:p-8 text-center space-y-5">
          <div className="flex flex-col items-center gap-3">
            <span
              className={`inline-flex h-16 w-16 sm:h-20 sm:w-20 rounded-full items-center justify-center border ${
                isUnregistered
                  ? 'bg-rose-50 border-rose-200'
                  : 'bg-amber-50 border-amber-200'
              }`}
            >
              {isUnregistered ? (
                <ShieldAlert className="h-9 w-9 text-rose-600" />
              ) : (
                <AlertTriangle className="h-9 w-9 text-amber-600" />
              )}
            </span>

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
              {isUnregistered
                ? 'Unregistered NFC Card'
                : isTooEarly
                  ? 'Early Sign-Out Blocked'
                  : 'Already Signed Out'}
            </span>
          </div>

          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
            {isUnregistered
              ? 'Unregistered NFC Card'
              : isTooEarly
                ? 'Sign-Out Not Allowed Yet'
                : 'Already Checked Out Today'}
          </h1>

          <div
            className={`rounded-2xl px-4 py-4 sm:px-5 border ${
              isUnregistered
                ? 'bg-rose-50/70 border-rose-100'
                : 'bg-amber-50/70 border-amber-200/70'
            }`}
          >
            {isTooEarly && (
              <p className="text-sm sm:text-base font-medium text-slate-800 leading-relaxed">
                <span className="font-bold text-slate-900">{studentName}</span>,
                you signed in at <span className="font-bold">{timeIn}</span>.
                Please wait{' '}
                <span className="font-bold text-amber-800">
                  {remaining} {remaining === 1 ? 'minute' : 'minutes'}
                </span>{' '}
                (minimum 30 minutes required) before signing out.
              </p>
            )}
            {response.action === 'already_checked_out' && (
              <p className="text-sm sm:text-base font-medium text-slate-800 leading-relaxed">
                <span className="font-bold text-slate-900">{studentName}</span>,
                your sign-in and sign-out for today were already completed at{' '}
                <span className="font-bold text-amber-800">{timeOut}</span>.
              </p>
            )}
            {isUnregistered && (
              <p className="text-sm sm:text-base font-medium text-slate-800 leading-relaxed">
                No enrolled student record is linked to NFC card UID{' '}
                <span className="font-mono font-bold text-rose-700">
                  {response.identifier || scannedUid}
                </span>
                .
              </p>
            )}
          </div>

          <div className="text-xs text-slate-500 font-mono">
            Date: {displayDate}
          </div>

          <div className="pt-1 space-y-2.5">
            <div className="w-full h-1.5 rounded-full bg-slate-100 overflow-hidden">
              <div
                className={`h-full transition-all duration-1000 ease-linear ${
                  isUnregistered ? 'bg-rose-500' : 'bg-amber-500'
                }`}
                style={{ width: `${progressPercent}%` }}
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-500">
                Returning to NFC scanner in{' '}
                <strong className="font-mono text-slate-800">{countdown}s</strong>
                ...
              </span>
              <button
                type="button"
                onClick={handleReturnNow}
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs px-4 py-2 transition-colors"
              >
                <ScanLine className="w-3.5 h-3.5" />
                Scan Next Now
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-emerald-50/35 to-slate-100 flex flex-col justify-between px-4 py-5 sm:px-6 lg:px-8">
      {/* Top School Header */}
      <header className="w-full max-w-xl mx-auto flex items-center justify-between gap-3 bg-white/90 backdrop-blur-sm border border-slate-200/80 rounded-2xl px-4 py-3 shadow-sm">
        <div className="flex items-center gap-3 min-w-0">
          <img
            src="/logo.png"
            alt="Seed of Glory International Schools Logo"
            className="h-9 w-9 sm:h-10 sm:w-10 rounded-xl object-contain bg-white border border-slate-100 p-0.5 shrink-0"
          />
          <div className="min-w-0">
            <p className="text-xs sm:text-sm font-bold text-slate-900 truncate">
              Seed of Glory International Schools
            </p>
            <p className="text-[11px] font-medium text-emerald-700 truncate">
              Student NFC Gate Check-In &amp; Check-Out
            </p>
          </div>
        </div>

        <div className="shrink-0 text-right">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 font-mono text-xs font-semibold">
            {clockDisplay}
          </span>
        </div>
      </header>

      {/* Main Content Area: Either Active 5s Result OR Always-On NFC Scanner */}
      <main className="w-full max-w-xl mx-auto my-6">
        {activeDisplay ? (
          renderResultScreen()
        ) : (
          <div className="bg-white rounded-3xl border border-slate-200/90 shadow-xl shadow-slate-900/5 overflow-hidden">
            <div className="h-2 w-full bg-gradient-to-r from-emerald-500 via-teal-500 to-emerald-600" />

            <div className="p-6 sm:p-8 text-center">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 mb-4">
                {webNfcAvailable ? (
                  <>
                    <Radio className="w-3.5 h-3.5" />
                    Always-On Android Web NFC
                  </>
                ) : (
                  <>
                    <WifiOff className="w-3.5 h-3.5" />
                    Desktop / Manual Card UID Mode
                  </>
                )}
              </div>

              <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight mb-2">
                Tap Your Student NFC Card
              </h1>
              <p className="text-sm text-slate-600 max-w-md mx-auto mb-7">
                Hold your NFC student ID card close to the back of the phone to
                read your NFC card UID and record attendance automatically.
              </p>

              {/* Interactive NFC Radar Button */}
              <div className="flex flex-col items-center justify-center mb-6">
                <button
                  type="button"
                  onClick={handleToggleScan}
                  disabled={isSubmitting}
                  className={`group relative flex flex-col items-center justify-center w-44 h-44 sm:w-48 sm:h-48 rounded-full transition-all duration-300 focus:outline-none focus:ring-4 focus:ring-emerald-200 ${
                    isScanning
                      ? 'bg-emerald-600 text-white shadow-xl shadow-emerald-600/30 scale-[1.02]'
                      : 'bg-emerald-50 hover:bg-emerald-100/80 text-emerald-800 border-2 border-emerald-200 shadow-md'
                  } disabled:opacity-60`}
                >
                  {isScanning && (
                    <>
                      <span className="absolute inset-0 rounded-full bg-emerald-400/30 animate-ping" />
                      <span className="absolute -inset-3 rounded-full border-2 border-emerald-400/40 animate-pulse" />
                    </>
                  )}

                  <div className="relative z-10 flex flex-col items-center px-4">
                    {isSubmitting ? (
                      <Loader2 className="w-12 h-12 animate-spin mb-2" />
                    ) : (
                      <Nfc
                        className={`w-12 h-12 mb-2 transition-transform group-hover:scale-105 ${
                          isScanning ? 'text-white' : 'text-emerald-600'
                        }`}
                      />
                    )}
                    <span className="text-sm font-bold leading-snug">
                      {isSubmitting
                        ? 'Recording...'
                        : isScanning
                          ? 'Listening for Card...'
                          : needsGestureStart
                            ? 'Tap Once to Start'
                            : 'Activate NFC Scanner'}
                    </span>
                    <span
                      className={`text-[11px] mt-1 font-medium ${
                        isScanning ? 'text-emerald-100' : 'text-emerald-600'
                      }`}
                    >
                      {isScanning
                        ? 'Auto-Ready for Next Scan'
                        : 'Hands-Free Continuous Mode'}
                    </span>
                  </div>
                </button>
              </div>

              {/* Live Status Banner */}
              <div
                className={`rounded-2xl px-4 py-3 text-sm font-medium border mb-6 flex items-center justify-center gap-2 ${
                  errorMessage
                    ? 'bg-rose-50 text-rose-700 border-rose-200'
                    : isScanning
                      ? 'bg-emerald-50/80 text-emerald-800 border-emerald-200'
                      : 'bg-slate-50 text-slate-700 border-slate-200'
                }`}
              >
                {isScanning && !errorMessage ? (
                  <Smartphone className="w-4 h-4 shrink-0 text-emerald-600" />
                ) : null}
                <span>{errorMessage || statusMessage}</span>
              </div>

              {/* Manual / Desktop Fallback Card UID Input */}
              <div className="border-t border-slate-100 pt-5 text-left">
                <label
                  htmlFor="manual-card-uid"
                  className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2"
                >
                  Or Enter NFC Card UID Manually
                </label>
                <form
                  onSubmit={handleManualSubmit}
                  className="flex flex-col sm:flex-row gap-2.5"
                >
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="manual-card-uid"
                      type="text"
                      value={manualCardUid}
                      onChange={(e) => setManualCardUid(e.target.value)}
                      placeholder="e.g. 04:76:68:C8:01:86:23"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50/60 pl-10 pr-4 py-2.5 text-sm font-mono text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-100"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={!manualCardUid.trim() || isSubmitting}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white font-semibold text-sm px-5 py-2.5 transition-colors shrink-0"
                  >
                    {isSubmitting ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      'Verify & Record'
                    )}
                  </button>
                </form>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="w-full max-w-xl mx-auto text-center pb-1">
        <p className="text-xs text-slate-500">
          2026 © Seed of Glory International Schools • SmartGate NFC Gate Kiosk
        </p>
      </footer>
    </div>
  );
}
