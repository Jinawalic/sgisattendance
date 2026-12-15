'use client';

import React, { useState } from 'react';
import { usePathname } from 'next/navigation';
import { AttendanceProvider } from '@/context/AttendanceContext';
import Navbar from '@/components/Navbar';
import Sidebar from '@/components/Sidebar';
import Footer from '@/components/Footer';
import EnrollStudentModal from '@/components/EnrollStudentModal';
import ToastBanner from '@/components/ToastBanner';

function ShellLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  const isAuthRoute = pathname === '/login';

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
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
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
