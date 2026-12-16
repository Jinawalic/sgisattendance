import { Suspense } from 'react';
import AttendanceWarningView from '@/components/AttendanceWarningView';

export default function AttendanceWarningPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
          <div className="text-sm font-medium text-slate-500">
            Loading attendance notice...
          </div>
        </div>
      }
    >
      <AttendanceWarningView />
    </Suspense>
  );
}
