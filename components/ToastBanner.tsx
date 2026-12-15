'use client';

import React from 'react';
import { useAttendance } from '@/context/AttendanceContext';
import { CheckCircle2, AlertCircle, X } from 'lucide-react';

export default function ToastBanner() {
  const { toast, clearToast } = useAttendance();

  if (!toast) return null;

  const isSuccess = toast.type === 'success';

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed top-4 left-4 right-4 sm:left-auto sm:top-5 sm:right-5 z-[100] sm:max-w-sm sm:w-full animate-in fade-in slide-in-from-top-3 duration-200"
    >
      <div
        className={`rounded-2xl border p-4 shadow-xl backdrop-blur-md flex items-start gap-3 ${
          isSuccess
            ? 'bg-white/95 border-emerald-200 text-slate-900 shadow-emerald-900/10'
            : 'bg-white/95 border-rose-200 text-slate-900 shadow-rose-900/10'
        }`}
      >
        <div
          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
            isSuccess
              ? 'bg-emerald-100 text-emerald-600'
              : 'bg-rose-100 text-rose-600'
          }`}
        >
          {isSuccess ? (
            <CheckCircle2 className="w-5 h-5" />
          ) : (
            <AlertCircle className="w-5 h-5" />
          )}
        </div>

        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-slate-900">{toast.title}</p>
          <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
            {toast.message}
          </p>
        </div>

        <button
          type="button"
          onClick={clearToast}
          aria-label="Dismiss notification"
          className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors shrink-0 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
