'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  CheckCircle2,
  Loader2,
  Nfc,
  Radio,
  Search,
  Smartphone,
  WifiOff,
} from 'lucide-react';
import { useAttendance } from '@/context/AttendanceContext';
import {
  isWebNfcSupported,
  startWebNfcScan,
  WebNfcTagReadPayload,
} from '@/lib/nfc';

export default function StudentScanView() {
  const router = useRouter();
  const { processNfcTap } = useAttendance();

  const [isScanning, setIsScanning] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [webNfcAvailable, setWebNfcAvailable] = useState(false);
  const [statusMessage, setStatusMessage] = useState(
    'Tap "Activate NFC Scanner" and hold the student NFC card behind your phone.'
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [manualCardUid, setManualCardUid] = useState('');
  const [clockDisplay, setClockDisplay] = useState('--:--');
  const [lastTagInfo, setLastTagInfo] = useState<string | null>(null);

  const abortControllerRef = useRef<AbortController | null>(null);
  const processingRef = useRef(false);
  const lastReadRef = useRef<{ key: string; at: number } | null>(null);

  useEffect(() => {
    setWebNfcAvailable(isWebNfcSupported());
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
    const interval = window.setInterval(updateClock, 15000);
    return () => {
      window.clearInterval(interval);
      abortControllerRef.current?.abort();
    };
  }, []);

  const submitTapToBackend = useCallback(
    async (payload: { cardUid: string }) => {
      if (processingRef.current) return;
      processingRef.current = true;
      setIsSubmitting(true);
      setErrorMessage(null);

      try {
        const res = await processNfcTap(payload);

        // Stop continuous NFC radar before navigating away
        abortControllerRef.current?.abort();
        abortControllerRef.current = null;
        setIsScanning(false);

        if (res.status === 'success' && res.student) {
          const params = new URLSearchParams({
            name: res.student.fullName,
            time: res.timeDisplay || res.result?.timestamp || '',
            date: res.dateDisplay || '',
            class: res.student.className,
            admission: res.student.admissionNumber,
            type: res.action,
          });
          router.push(`/attendance_sucess?${params.toString()}`);
          return;
        }

        if (res.action === 'early_signout_warning' && res.student) {
          const params = new URLSearchParams({
            reason: 'too_early',
            name: res.student.fullName,
            admission: res.student.admissionNumber,
            class: res.student.className,
            timeIn: res.timeIn || res.record?.timeIn || '',
            remaining: String(res.remainingMinutes ?? 30),
            date: res.dateDisplay || '',
          });
          router.push(`/attendance_warning?${params.toString()}`);
          return;
        }

        if (res.action === 'already_checked_out' && res.student) {
          const params = new URLSearchParams({
            reason: 'already_checked_out',
            name: res.student.fullName,
            admission: res.student.admissionNumber,
            class: res.student.className,
            timeOut: res.timeOut || res.record?.timeOut || '',
            date: res.dateDisplay || '',
          });
          router.push(`/attendance_warning?${params.toString()}`);
          return;
        }

        const params = new URLSearchParams({
          reason: 'unregistered',
          uid: res.identifier || payload.cardUid || 'Unknown',
          date: res.dateDisplay || '',
        });
        router.push(`/attendance_warning?${params.toString()}`);
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : 'Unable to record attendance. Please try again.';
        setErrorMessage(message);
        setStatusMessage('Error communicating with server. Tap again to retry.');
      } finally {
        processingRef.current = false;
        setIsSubmitting(false);
      }
    },
    [processNfcTap, router]
  );

  const handleTagRead = useCallback(
    (tag: WebNfcTagReadPayload) => {
      const scannedUid = tag.cardUid?.trim().toUpperCase();
      if (!scannedUid) {
        setErrorMessage('Could not read NFC Card UID from this tag. Hold card steady and try again.');
        return;
      }

      const now = Date.now();
      if (
        lastReadRef.current &&
        lastReadRef.current.key === scannedUid &&
        now - lastReadRef.current.at < 2500
      ) {
        return;
      }
      lastReadRef.current = { key: scannedUid, at: now };

      const detectedLabel = `NFC Card UID: ${scannedUid}`;
      setLastTagInfo(detectedLabel);
      setStatusMessage(`${detectedLabel} — Recording attendance...`);

      void submitTapToBackend({
        cardUid: scannedUid,
      });
    },
    [submitTapToBackend]
  );

  const handleToggleScan = async () => {
    if (isScanning) {
      abortControllerRef.current?.abort();
      abortControllerRef.current = null;
      setIsScanning(false);
      setStatusMessage('NFC scanner paused. Tap the button to reactivate.');
      return;
    }

    setErrorMessage(null);
    const controller = new AbortController();
    abortControllerRef.current = controller;
    setIsScanning(true);

    await startWebNfcScan({
      signal: controller.signal,
      continuous: true,
      onStatus: (msg) => setStatusMessage(msg),
      onTagRead: handleTagRead,
      onError: (errMsg) => {
        setIsScanning(false);
        abortControllerRef.current = null;
        setErrorMessage(errMsg);
        setStatusMessage('NFC reader stopped. Tap the scanner button or enter card UID below.');
      },
    });
  };

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = manualCardUid.trim().toUpperCase();
    if (!cleaned || isSubmitting) return;
    await submitTapToBackend({
      cardUid: cleaned,
    });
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

      {/* Main Scanner Card */}
      <main className="w-full max-w-xl mx-auto my-6">
        <div className="bg-white rounded-3xl border border-slate-200/90 shadow-xl shadow-slate-900/5 overflow-hidden">
          <div className="h-2 w-full bg-gradient-to-r from-emerald-500 via-teal-500 to-emerald-600" />

          <div className="p-6 sm:p-8 text-center">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 mb-4">
              {webNfcAvailable ? (
                <>
                  <Radio className="w-3.5 h-3.5" />
                  Android Web NFC Ready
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
              read your NFC card UID and record attendance.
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
                        : 'Activate NFC Scanner'}
                  </span>
                  <span
                    className={`text-[11px] mt-1 font-medium ${
                      isScanning ? 'text-emerald-100' : 'text-emerald-600'
                    }`}
                  >
                    {isScanning ? 'Tap to Pause' : 'Tap to Start'}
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
              ) : lastTagInfo && !errorMessage ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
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
