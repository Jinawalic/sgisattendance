'use client';

import React, { useState, useRef, useEffect } from 'react';
import { useAttendance } from '@/context/AttendanceContext';
import {
  X,
  CreditCard,
  Radio,
  Check,
  AlertCircle,
  Phone,
  User,
  GraduationCap,
  Hash,
} from 'lucide-react';
import {
  CLASS_OPTIONS,
  formatNigerianPhone,
  displayFormattedPhone,
  generateRandomNfcUid,
} from '@/lib/mock-data';
import { isWebNfcSupported, startWebNfcScan } from '@/lib/nfc';
import { StudentClass } from '@/types/attendance';

export default function EnrollStudentModal() {
  const { isEnrollModalOpen, setIsEnrollModalOpen, enrollStudent } = useAttendance();

  const [fullName, setFullName] = useState('');
  const [className, setClassName] = useState<StudentClass>('Primary 4');
  const [admissionNumber, setAdmissionNumber] = useState('');
  const [parentName, setParentName] = useState('');
  const [rawPhone, setRawPhone] = useState('');
  const [gender, setGender] = useState<'M' | 'F'>('M');
  const [nfcCardUid, setNfcCardUid] = useState('');
  const [isScanningNfc, setIsScanningNfc] = useState(false);
  const [nfcFeedbackMessage, setNfcFeedbackMessage] = useState<string | null>(null);
  const [nfcScanError, setNfcScanError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGeneratingId, setIsGeneratingId] = useState(false);
  const scanAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!isEnrollModalOpen && scanAbortRef.current) {
      scanAbortRef.current.abort();
      scanAbortRef.current = null;
      setIsScanningNfc(false);
    }
    return () => {
      scanAbortRef.current?.abort();
    };
  }, [isEnrollModalOpen]);

  if (!isEnrollModalOpen) return null;

  const formattedPhone = formatNigerianPhone(rawPhone);

  const stopNfcScan = () => {
    scanAbortRef.current?.abort();
    scanAbortRef.current = null;
    setIsScanningNfc(false);
    setNfcFeedbackMessage('NFC scan cancelled.');
  };

  const handleScanCard = async () => {
    if (isScanningNfc) {
      stopNfcScan();
      return;
    }

    scanAbortRef.current?.abort();
    const controller = new AbortController();
    scanAbortRef.current = controller;

    setIsScanningNfc(true);
    setNfcFeedbackMessage(null);
    setNfcScanError(null);

    await startWebNfcScan({
      signal: controller.signal,
      onStatus: (msg) => setNfcFeedbackMessage(msg),
      onUidCaptured: (uid, source) => {
        setNfcCardUid(uid);
        setIsScanningNfc(false);
        setNfcScanError(null);
        scanAbortRef.current = null;
        setNfcFeedbackMessage(
          source === 'hardware'
            ? `Card captured from NFC tap: ${uid}`
            : `Desktop demo UID generated: ${uid}`
        );
      },
      onError: (errMsg) => {
        setIsScanningNfc(false);
        setNfcScanError(errMsg);
        scanAbortRef.current = null;
      },
    });
  };

  const handleGenerateAdmissionNo = async () => {
    setIsGeneratingId(true);
    setFormError(null);
    try {
      const res = await fetch('/api/students/next-admission', { cache: 'no-store' });
      const body = (await res.json()) as { admissionNumber?: string };
      if (res.ok && body.admissionNumber) {
        setAdmissionNumber(body.admissionNumber);
      }
    } catch {
      const year = new Date().getFullYear();
      setAdmissionNumber(`SGIS/${year}/0001`);
    } finally {
      setIsGeneratingId(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!fullName.trim()) {
      setFormError('Please enter the child full name.');
      return;
    }
    if (!parentName.trim()) {
      setFormError('Please enter Parent/Guardian Name.');
      return;
    }
    if (!formattedPhone || formattedPhone.length < 13) {
      setFormError('Please provide a valid Nigerian parent WhatsApp number (e.g. 0803 123 4567).');
      return;
    }

    setIsSubmitting(true);
    try {
      const student = await enrollStudent({
        fullName,
        className,
        admissionNumber: admissionNumber.trim(),
        parentName,
        parentPhone: formattedPhone,
        nfcCardUid: nfcCardUid.trim(),
        gender,
      });

      setSuccessNotice(
        student.nfcCardUid
          ? `Successfully enrolled ${student.fullName}! Linked to card ${student.nfcCardUid}`
          : `Successfully enrolled ${student.fullName} (${student.admissionNumber})!`
      );
      setTimeout(() => {
        setIsEnrollModalOpen(false);
        // Reset form
        setFullName('');
        setAdmissionNumber('');
        setParentName('');
        setRawPhone('');
        setNfcCardUid('');
        setSuccessNotice(null);
        setNfcFeedbackMessage(null);
      }, 900);
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Error saving student enrollment.';
      setFormError(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white rounded-3xl max-w-xl w-full max-h-[92vh] overflow-y-auto border border-slate-200 shadow-2xl p-5 sm:p-8 relative">
        {/* Close Button */}
        <button
          onClick={() => setIsEnrollModalOpen(false)}
          className="absolute right-5 top-5 p-2 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Header */}
        <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
          <div className="w-12 h-12 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shadow-md shadow-emerald-500/25">
            <CreditCard className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl font-extrabold text-slate-900">
              Enroll New Student
            </h2>
            <p className="text-xs text-slate-500 font-medium">
              Assign smart NFC card &amp; connect parent WhatsApp notifications
            </p>
          </div>
        </div>

        {/* Form Alerts */}
        {formError && (
          <div className="mt-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
            <span>{formError}</span>
          </div>
        )}

        {successNotice && (
          <div className="mt-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
            <Check className="w-4 h-4 shrink-0 text-emerald-600" />
            <span>{successNotice}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {/* 1. Student Full Name */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5 flex items-center gap-1.5">
              <User className="w-3.5 h-3.5 text-slate-500" />
              Child Full Name
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Babatunde Adeleke"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 font-medium"
            />
          </div>

          {/* 2. Class & Gender Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5 flex items-center gap-1.5">
                <GraduationCap className="w-3.5 h-3.5 text-slate-500" />
                Class / Grade
              </label>
              <select
                value={className}
                onChange={(e) => setClassName(e.target.value as StudentClass)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 font-medium text-slate-800"
              >
                {CLASS_OPTIONS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                Gender
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setGender('M')}
                  className={`py-2 text-xs font-bold rounded-xl border transition-all ${gender === 'M'
                      ? 'bg-emerald-50 border-emerald-500 text-emerald-800'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                >
                  Male
                </button>
                <button
                  type="button"
                  onClick={() => setGender('F')}
                  className={`py-2 text-xs font-bold rounded-xl border transition-all ${gender === 'F'
                      ? 'bg-emerald-50 border-emerald-500 text-emerald-800'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                >
                  Female
                </button>
              </div>
            </div>
          </div>

          {/* 3. Admission Number */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                <Hash className="w-3.5 h-3.5 text-slate-500" />
                Admission Number
              </label>
              <button
                type="button"
                onClick={handleGenerateAdmissionNo}
                disabled={isGeneratingId}
                className="text-[11px] font-semibold text-emerald-600 hover:text-emerald-700 hover:underline disabled:opacity-60 cursor-pointer"
              >
                {isGeneratingId ? 'Generating...' : 'Auto Generate ID'}
              </button>
            </div>
            <input
              type="text"
              placeholder="e.g. SGIS/2026/0001 (leave blank to auto-assign)"
              value={admissionNumber}
              onChange={(e) => setAdmissionNumber(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          {/* 4. Parent / Guardian Name */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
              Parent / Guardian Name
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Chief Femi Adeleke or Mrs. Ngozi Okafor"
              value={parentName}
              onChange={(e) => setParentName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 font-medium"
            />
          </div>

          {/* 5. Parent WhatsApp Number (with auto-formatting) */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5 flex items-center gap-1.5">
              <Phone className="w-3.5 h-3.5 text-slate-500" />
              Parent WhatsApp Number
            </label>
            <div className="relative">
              <input
                type="tel"
                required
                placeholder="e.g. 0803 123 4567 or 080..."
                value={rawPhone}
                onChange={(e) => setRawPhone(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 font-mono"
              />
            </div>
            {formattedPhone && (
              <p className="mt-1.5 text-xs text-emerald-700 font-medium flex items-center gap-1">
                <span>WhatsApp Destination:</span>
                <span className="font-mono font-bold bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
                  {displayFormattedPhone(formattedPhone)}
                </span>
                <span className="text-[11px] text-slate-400">(International Format)</span>
              </p>
            )}
          </div>

          {/* 6. Interactive NFC Card Binding Box */}
          <div className="mt-6 p-3.5 sm:p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <label className="text-xs font-extrabold uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                  <Radio className={`w-4 h-4 text-emerald-600 ${isScanningNfc ? 'animate-ping' : 'animate-pulse'}`} />
                  NFC Card Binding (Optional)
                </label>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Optional: tap Scan Card and hold the NFC card near your phone, or leave blank to link later.
                </p>
              </div>
              <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 border border-emerald-200 shrink-0">
                13.56 MHz RFID
              </span>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <input
                type="text"
                placeholder="Card UID (e.g. 04:A2:8F:B1:9C:3E:80)"
                value={nfcCardUid}
                onChange={(e) => setNfcCardUid(e.target.value.toUpperCase())}
                className={`flex-1 min-w-0 px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm font-mono font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500 transition-colors ${nfcCardUid
                    ? 'border-emerald-300 bg-emerald-50/40'
                    : 'border-slate-200 bg-white'
                  }`}
              />
            </div>

            {nfcFeedbackMessage && !nfcScanError && (
              <p className="text-xs text-emerald-700 font-semibold">
                {nfcFeedbackMessage}
              </p>
            )}

            {nfcScanError && (
              <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs flex flex-wrap items-center justify-between gap-2">
                <span className="font-medium">{nfcScanError}</span>
                {isWebNfcSupported() && (
                  <button
                    type="button"
                    onClick={() => {
                      const demoUid = generateRandomNfcUid();
                      setNfcCardUid(demoUid);
                      setNfcScanError(null);
                      setNfcFeedbackMessage(`Simulated UID assigned: ${demoUid}`);
                    }}
                    className="font-bold underline text-amber-900 cursor-pointer"
                  >
                    Use Demo UID
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Modal Action Buttons */}
          <div className="pt-4 flex flex-col-reverse sm:flex-row items-stretch sm:items-center sm:justify-end gap-2 sm:gap-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setIsEnrollModalOpen(false)}
              className="px-4 py-2.5 text-xs sm:text-sm font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2.5 text-xs sm:text-sm font-bold bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 disabled:opacity-60 text-white rounded-xl shadow-md shadow-emerald-600/30 transition-all cursor-pointer"
            >
              {isSubmitting ? 'Enrolling...' : 'Complete Enrollment'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
