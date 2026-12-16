import { Suspense } from 'react';
import AttendanceSuccessView from '@/components/AttendanceSuccessView';

export default function AttendanceSuccessPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
          <div className="w-12 h-12 rounded-2xl bg-white border border-slate-200 p-2 animate-pulse">
            <img
              src="/logo.png"
              alt="Seed of Glory"
              className="w-full h-full object-contain"
            />
          </div>
        </div>
      }
    >
      <AttendanceSuccessView />
    </Suspense>
  );
}
