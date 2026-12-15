'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useAttendance } from '@/context/AttendanceContext';
import {
  Radio,
  LayoutDashboard,
  Users,
  PlusCircle,
  Download,
  RotateCcw,
  ShieldCheck,
  MessageSquare,
  ChevronLeft,
  ChevronRight,
  X,
  CheckCircle2,
  Clock,
  FileUp,
  LogOut,
} from 'lucide-react';

interface SidebarProps {
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  isMobileOpen: boolean;
  onCloseMobile: () => void;
}

export default function Sidebar({
  isCollapsed,
  onToggleCollapse,
  isMobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const {
    kpiStats,
    logout,
    showToast,
  } = useAttendance();

  const pathname = usePathname();
  const router = useRouter();

  const handleLogout = () => {
    onCloseMobile();
    logout();
    showToast('Signed Out', 'You have been signed out of the admin portal.', 'success');
    router.push('/login');
  };

  const isDashboardActive = pathname === '/' || pathname === '/dashboard';
  const isStudentsActive = pathname === '/students';

  const navItems = [
    {
      id: 'dashboard' as const,
      label: 'Dashboard',
      shortLabel: 'Dashboard',
      href: '/dashboard',
      isActive: isDashboardActive,
      icon: LayoutDashboard,
      badgeColor: isDashboardActive
        ? 'bg-emerald-100 text-emerald-800'
        : 'bg-slate-100 text-slate-600',
    },
    {
      id: 'directory' as const,
      label: 'Students & NFC Cards',
      shortLabel: 'Students',
      href: '/students',
      isActive: isStudentsActive,
      icon: Users,
      badgeColor: isStudentsActive
        ? 'bg-emerald-100 text-emerald-800'
        : 'bg-slate-100 text-slate-600',
    },
  ];

  const arrivalPercent =
    kpiStats.totalEnrolled > 0
      ? Math.round((kpiStats.signedInToday / kpiStats.totalEnrolled) * 100)
      : 0;

  return (
    <>
      {/* Mobile Backdrop */}
      {isMobileOpen && (
        <div
          onClick={onCloseMobile}
          className="fixed inset-0 z-40 bg-slate-900/50 backdrop-blur-xs lg:hidden animate-in fade-in duration-200"
        />
      )}

      {/* Sidebar Container */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-50 lg:z-30 h-screen bg-white border-r border-slate-200 flex flex-col transition-all duration-300 ease-in-out shrink-0 ${isCollapsed ? 'lg:w-20' : 'lg:w-72'
          } w-72 ${isMobileOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full lg:translate-x-0'
          }`}
      >
        {/* Brand Header */}
        <div
          className={`h-16 sm:h-20 px-4 border-b border-slate-200 flex items-center ${isCollapsed ? 'lg:justify-center' : 'justify-between'
            }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-white border border-slate-200 p-1 shadow-xs ring-4 ring-emerald-50 shrink-0">
              <img
                src="/logo.png"
                alt="Seed of Glory International Schools Logo"
                className="w-full h-full object-contain"
              />
            </div>
            {!isCollapsed && (
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="font-bold text-base tracking-tight text-slate-900 truncate">
                    SmartGate <span className="text-emerald-600">NFC</span>
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 truncate font-medium">
                  Seed of Glory International Schools
                </p>
              </div>
            )}
          </div>

          {/* Mobile Close Button */}
          <button
            onClick={onCloseMobile}
            aria-label="Close sidebar"
            className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Links */}
        <div className="flex-1 overflow-y-auto px-3 py-5 space-y-6">
          <div>
            {!isCollapsed && (
              <p className="px-3 mb-2 text-[10px] font-bold uppercase tracking-widest text-slate-400">
                Main Navigation
              </p>
            )}
            <nav className="space-y-1.5">
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = item.isActive;

                return (
                  <Link
                    key={item.id}
                    href={item.href}
                    onClick={onCloseMobile}
                    title={isCollapsed ? item.label : undefined}
                    className={`w-full flex items-center ${isCollapsed ? 'lg:justify-center px-2.5' : 'justify-between px-3'
                      } py-2.5 rounded-xl text-sm font-semibold transition-all duration-150 cursor-pointer ${isActive
                        ? 'bg-emerald-50 text-emerald-800 border border-emerald-200/80 shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/80 border border-transparent'
                      }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`p-1.5 rounded-lg shrink-0 ${isActive
                          ? 'bg-emerald-600 text-white shadow-xs'
                          : 'bg-slate-100 text-slate-500'
                          }`}
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                      {!isCollapsed && (
                        <span className="truncate">{item.label}</span>
                      )}
                    </div>

                  </Link>
                );
              })}
            </nav>
          </div>

          {/* Quick Actions */}
          <div>
            {!isCollapsed && (
              <p className="px-3 mb-2 text-[10px] font-bold uppercase tracking-widest text-slate-400">
                Quick Actions
              </p>
            )}
            <div className="space-y-1.5">
              <Link
                href="/bulk-upload"
                onClick={onCloseMobile}
                title={isCollapsed ? 'Bulk Students Upload' : undefined}
                className={`w-full flex items-center ${isCollapsed ? 'lg:justify-center px-2.5' : 'gap-3 px-3'
                  } py-2.5 rounded-xl text-sm font-semibold transition-all cursor-pointer ${pathname === '/bulk-upload'
                    ? 'bg-emerald-700 text-white shadow-md shadow-emerald-600/30 ring-2 ring-emerald-200'
                    : 'bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white shadow-sm shadow-emerald-600/20'
                  }`}
              >
                <FileUp className="w-4 h-4 shrink-0" />
                {!isCollapsed && <span>Bulk Students Upload</span>}
              </Link>
            </div>
          </div>
        </div>

        {/* Sidebar Footer Status */}
        <div className="p-3 border-t border-slate-200 bg-slate-50/70">
          {!isCollapsed ? (
            <button
              type="button"
              onClick={handleLogout}
              className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl text-xs text-slate-600 hover:text-rose-700 hover:bg-rose-50 font-semibold transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4 text-rose-600 shrink-0" />
              <span className="truncate">Logout</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleLogout}
              title="Logout"
              className="w-full flex items-center justify-center p-2 rounded-xl text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          )}
        </div>
      </aside>
    </>
  );
}
