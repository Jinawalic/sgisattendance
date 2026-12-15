'use client';

import React, { useState, useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { AttendanceProvider, useAttendance } from '@/context/AttendanceContext';
import Navbar from '@/components/Navbar';
import Sidebar from '@/components/Sidebar';
import Footer from '@/components/Footer';
import EnrollStudentModal from '@/components/EnrollStudentModal';
import ToastBanner from '@/components/ToastBanner';

function ShellLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { isAuthenticated, isAuthReady } = useAttendance();

  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  const isAuthRoute = pathname === '/login';

  useEffect(() => {
    if (!isAuthReady) return;
    if (!isAuthenticated && !isAuthRoute) {
      router.replace('/login');
    } else if (isAuthenticated && isAuthRoute) {
      router.replace('/dashboard');
    }
  }, [isAuthReady, isAuthenticated, isAuthRoute, router]);

  if (!isAuthReady || (!isAuthenticated && !isAuthRoute)) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 p-6 text-center">
        <ToastBanner />
        <div className="w-16 h-16 rounded-2xl bg-white border border-slate-200 shadow-sm p-2 flex items-center justify-center mb-3 animate-pulse">
          <img
            src="/logo.png"
            alt="Seed of Glory International Schools Logo"
            className="w-full h-full object-contain"
          />
        </div>
        <p className="text-xs font-semibold text-slate-500">
          Verifying admin session...
        </p>
      </div>
    );
  }

  if (isAuthRoute) {
    return (
      <>
        <ToastBanner />
        {children}
      </>
    );
  }

  return (
    <div className="min-h-screen flex bg-slate-50">
      <ToastBanner />

      {/* Left Navigation Sidebar */}
      <Sidebar
        isCollapsed={isSidebarCollapsed}
        onToggleCollapse={() => setIsSidebarCollapsed((prev) => !prev)}
        isMobileOpen={isMobileSidebarOpen}
        onCloseMobile={() => setIsMobileSidebarOpen(false)}
      />

      {/* Right Workspace Shell */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Sticky Top Navigation */}
        <Navbar
          onOpenMobileSidebar={() => setIsMobileSidebarOpen(true)}
          onToggleDesktopSidebar={() => setIsSidebarCollapsed((prev) => !prev)}
        />

        {/* Main Content Area */}
        <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-8">
          {children}
        </main>

        {/* Footer */}
        <Footer />
      </div>

      {/* Global Modals */}
      <EnrollStudentModal />
    </div>
  );
}

export default function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <AttendanceProvider>
      <ShellLayout>{children}</ShellLayout>
    </AttendanceProvider>
  );
}
