'use client';

import React, { useState, useMemo, useRef, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useAttendance } from '@/context/AttendanceContext';
import {
  Search,
  Plus,
  Bell,
  X,
  CheckCircle2,
  Clock,
  LogOut,
  ShieldCheck,
  Settings,
  User,
  Lock,
  Eye,
  EyeOff,
  Save,
  Loader2,
} from 'lucide-react';

interface NavbarProps {
  onOpenMobileSidebar?: () => void;
  onToggleDesktopSidebar?: () => void;
}

export default function Navbar({
  onOpenMobileSidebar,
  onToggleDesktopSidebar,
}: NavbarProps) {
  const {
    students,
    attendance,
    kpiStats,
    setIsEnrollModalOpen,
    adminUsername,
    adminRole,
    updateAdminProfile,
    logout,
  } = useAttendance();

  const pathname = usePathname();
  const router = useRouter();

  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isMobileSearchVisible, setIsMobileSearchVisible] = useState(false);
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [editUsername, setEditUsername] = useState('');
  const [editRole, setEditRole] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const searchRef = useRef<HTMLDivElement | null>(null);
  const notifRef = useRef<HTMLDivElement | null>(null);
  const profileRef = useRef<HTMLDivElement | null>(null);

  const pageTitle = useMemo(() => {
    if (pathname === '/students') return 'Students';
    if (pathname === '/bulk-upload') return 'Bulk Students Upload';
    return 'Dashboard';
  }, [pathname]);

  // Close popovers on outside click or Escape
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (searchRef.current && !searchRef.current.contains(target)) {
        setIsSearchOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(target)) {
        setIsNotifOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(target)) {
        setIsProfileOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsSearchOpen(false);
        setIsNotifOpen(false);
        setIsProfileOpen(false);
        setIsProfileModalOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  // Quick search results across students
  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return students
      .filter(
        (s) =>
          s.fullName.toLowerCase().includes(q) ||
          s.admissionNumber.toLowerCase().includes(q) ||
          s.className.toLowerCase().includes(q) ||
          s.nfcCardUid.toLowerCase().includes(q)
      )
      .slice(0, 5);
  }, [searchQuery, students]);

  // Recent gate notifications derived from today's attendance
  const recentAlerts = useMemo(() => {
    return attendance
      .filter((a) => a.timeIn !== null)
      .map((record) => {
        const student = students.find((s) => s.id === record.studentId);
        return { record, student };
      })
      .filter((item): item is { record: typeof item.record; student: NonNullable<typeof item.student> } =>
        Boolean(item.student)
      )
      .slice(0, 5);
  }, [attendance, students]);

  const handleMenuClick = () => {
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      onOpenMobileSidebar?.();
    } else {
      onToggleDesktopSidebar?.();
    }
  };

  return (
    <>
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 sm:h-[72px] gap-3">
          {/* Left: Circular Sidebar Toggle + Page Title */}
          <div className="flex items-center gap-3.5 min-w-0">
            <button
              type="button"
              onClick={handleMenuClick}
              aria-label="Toggle navigation sidebar"
              className="w-10 h-10 rounded-full border border-slate-200 bg-white hover:border-emerald-300 hover:bg-emerald-50 text-slate-700 hover:text-emerald-700 flex items-center justify-center transition-colors shrink-0 cursor-pointer"
            >
              {/* Staggered 3-line menu icon */}
              <svg
                width="16"
                height="12"
                viewBox="0 0 16 12"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                aria-hidden="true"
              >
                <path
                  d="M1 1.5H11"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                />
                <path
                  d="M1 6H15"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                />
                <path
                  d="M1 10.5H7.5"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                />
              </svg>
            </button>

            <h2 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight truncate">
              {pageTitle}
            </h2>
          </div>

          {/* Right: Search Input + (+) + Notification Bell + Profile Avatar */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            {/* Mobile Search Toggle (< sm) */}
            <button
              type="button"
              onClick={() => {
                setIsMobileSearchVisible((prev) => !prev);
                setIsNotifOpen(false);
                setIsProfileOpen(false);
              }}
              aria-label="Toggle search"
              className={`sm:hidden w-9 h-9 rounded-full border flex items-center justify-center transition-colors cursor-pointer ${isMobileSearchVisible
                ? 'border-emerald-500 bg-emerald-50 text-emerald-700'
                : 'border-slate-200 bg-white text-slate-700'
                }`}
            >
              <Search className="w-4 h-4" />
            </button>

            {/* Desktop/Tablet Search Box (sm+) */}
            <div ref={searchRef} className="relative hidden sm:block">
              <div className="flex items-center h-10 w-48 md:w-64 rounded-xl border border-slate-200 bg-white focus-within:border-emerald-500 focus-within:ring-2 focus-within:ring-emerald-500/20 px-3 gap-2 transition-all">
                <Search className="w-4 h-4 text-slate-500 shrink-0" />
                <input
                  type="text"
                  placeholder="Search"
                  value={searchQuery}
                  onFocus={() => setIsSearchOpen(true)}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setIsSearchOpen(true);
                  }}
                  aria-label="Quick search students"
                  className="w-full bg-transparent text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear search"
                    className="text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Quick Search Dropdown */}
              {isSearchOpen && searchQuery.trim() !== '' && (
                <div className="absolute right-0 mt-2 w-72 sm:w-80 bg-white rounded-2xl border border-slate-200 shadow-xl py-2 z-50 animate-in fade-in zoom-in-95 duration-150">
                  <p className="px-3.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Matching Students ({searchResults.length})
                  </p>
                  {searchResults.length === 0 ? (
                    <p className="px-3.5 py-3 text-xs text-slate-400">
                      No students match &ldquo;{searchQuery}&rdquo;
                    </p>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {searchResults.map((student) => (
                        <button
                          key={student.id}
                          type="button"
                          onClick={() => {
                            setIsSearchOpen(false);
                            setSearchQuery('');
                            router.push('/students');
                          }}
                          className="w-full px-3.5 py-2.5 text-left hover:bg-emerald-50/70 transition-colors flex items-center justify-between gap-2 cursor-pointer"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-slate-900 truncate">
                              {student.fullName}
                            </p>
                            <p className="text-[11px] font-mono text-slate-400 truncate">
                              {student.admissionNumber} • {student.nfcCardUid}
                            </p>
                          </div>
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                            {student.className}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Notifications Circular Button */}
            <div ref={notifRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setIsNotifOpen((prev) => !prev);
                  setIsProfileOpen(false);
                }}
                title="Gate Attendance Alerts"
                aria-label="Gate Attendance Alerts"
                className={`w-9 h-9 sm:w-10 sm:h-10 rounded-full border flex items-center justify-center relative transition-colors shrink-0 cursor-pointer ${isNotifOpen
                  ? 'border-emerald-500 bg-emerald-50 text-emerald-700'
                  : 'border-slate-200 bg-white hover:border-emerald-300 hover:bg-emerald-50 text-slate-800 hover:text-emerald-700'
                  }`}
              >
                <Bell className="w-4 h-4 fill-current" />
                {kpiStats.signedInToday > 0 && (
                  <span className="absolute top-1.5 right-2 sm:top-2 sm:right-2.5 w-2 h-2 rounded-full bg-emerald-600 ring-2 ring-white" />
                )}
              </button>

              {isNotifOpen && (
                <div className="absolute right-0 mt-2 w-72 sm:w-80 bg-white rounded-2xl border border-slate-200 shadow-xl py-2 z-50 animate-in fade-in zoom-in-95 duration-150">
                  <div className="px-4 py-2 border-b border-slate-100 flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-900">
                      Recent Gate Alerts
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                      {kpiStats.signedInToday} Today
                    </span>
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                    {recentAlerts.length === 0 ? (
                      <p className="px-4 py-6 text-center text-xs text-slate-400">
                        No gate scans recorded yet today.
                      </p>
                    ) : (
                      recentAlerts.map(({ record, student }) => (
                        <div
                          key={record.id}
                          className="px-4 py-2.5 flex items-start gap-2.5 hover:bg-slate-50/70"
                        >
                          <div className="mt-0.5 shrink-0">
                            {record.campusStatus === 'checked_out' ? (
                              <LogOut className="w-4 h-4 text-blue-600" />
                            ) : record.signInStatus === 'late' ? (
                              <Clock className="w-4 h-4 text-amber-500" />
                            ) : (
                              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-semibold text-slate-900 truncate">
                              {student.fullName}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              {record.campusStatus === 'checked_out'
                                ? `Checked out at ${record.timeOut}`
                                : `Signed in at ${record.timeIn}`}
                            </p>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Admin Profile Avatar */}
            <div ref={profileRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setIsProfileOpen((prev) => !prev);
                  setIsNotifOpen(false);
                }}
                title="Admin Account"
                aria-label="Admin Account"
                className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white p-1 shadow-xs flex items-center justify-center overflow-hidden transition-all shrink-0 cursor-pointer"
              >
                <img
                  src="/logo.png"
                  alt="Seed of Glory Admin"
                  className="w-full h-full object-contain"
                />
              </button>

              {isProfileOpen && (
                <div className="absolute right-0 mt-2 w-64 bg-white rounded-2xl border border-slate-200 shadow-xl py-2 z-50 animate-in fade-in zoom-in-95 duration-150">
                  <div className="px-4 py-2.5 border-b border-slate-100 flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-white p-1 shrink-0">
                      <img
                        src="/logo.png"
                        alt="Seed of Glory"
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-bold text-slate-900 truncate">
                          {adminUsername || 'Gate Administrator'}
                        </span>
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-emerald-50 text-emerald-700 shrink-0">
                          <ShieldCheck className="w-3 h-3" />
                          Online
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5 truncate">
                        Seed of Glory International Schools
                      </p>
                    </div>
                  </div>

                  <div className="py-1">
                    <button
                      type="button"
                      onClick={() => {
                        setIsProfileOpen(false);
                        setEditUsername(adminUsername || 'admin');
                        setEditRole(adminRole || 'admin');
                        setCurrentPassword('');
                        setNewPassword('');
                        setConfirmPassword('');
                        setProfileError(null);
                        setShowPasswords(false);
                        setIsProfileModalOpen(true);
                      }}
                      className="w-full px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-emerald-50 hover:text-emerald-800 flex items-center gap-2 transition-colors cursor-pointer"
                    >
                      <Settings className="w-3.5 h-3.5" />
                      <span>Profile Settings</span>
                    </button>
                    <button
                      type="button"
                      disabled={isLoggingOut}
                      onClick={async () => {
                        setIsLoggingOut(true);
                        setIsProfileOpen(false);
                        try {
                          await logout();
                          router.push('/login');
                        } finally {
                          setIsLoggingOut(false);
                        }
                      }}
                      className="w-full px-4 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 disabled:opacity-60 flex items-center gap-2 transition-colors border-t border-slate-100 mt-1 pt-2 cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>{isLoggingOut ? 'Signing Out...' : 'Sign Out'}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Expandable Mobile Search Bar (< sm) */}
        {isMobileSearchVisible && (
          <div className="sm:hidden pb-3 animate-in fade-in slide-in-from-top-1 duration-150">
            <div className="flex items-center h-10 rounded-xl border border-slate-200 bg-white focus-within:border-emerald-500 focus-within:ring-2 focus-within:ring-emerald-500/20 px-3 gap-2">
              <Search className="w-4 h-4 text-slate-500 shrink-0" />
              <input
                type="text"
                placeholder="Search students, admission no, or UID..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-transparent text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            {searchQuery.trim() !== '' && (
              <div className="mt-2 bg-white rounded-2xl border border-slate-200 shadow-lg py-1.5 divide-y divide-slate-100">
                {searchResults.length === 0 ? (
                  <p className="px-3.5 py-2.5 text-xs text-slate-400">
                    No students match &ldquo;{searchQuery}&rdquo;
                  </p>
                ) : (
                  searchResults.map((student) => (
                    <button
                      key={student.id}
                      type="button"
                      onClick={() => {
                        setIsMobileSearchVisible(false);
                        setSearchQuery('');
                        router.push('/students');
                      }}
                      className="w-full px-3.5 py-2 text-left hover:bg-emerald-50 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-slate-900 truncate">
                          {student.fullName}
                        </p>
                        <p className="text-[10px] font-mono text-slate-400 truncate">
                          {student.admissionNumber}
                        </p>
                      </div>
                      <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-50 text-emerald-700 shrink-0">
                        {student.className}
                      </span>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </header>

      {/* Editable Dynamic Profile Settings Modal */}
      {isProfileModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl max-w-md w-full border border-slate-200 shadow-2xl p-6 relative max-h-[92vh] overflow-y-auto">
            <button
              type="button"
              onClick={() => !isSavingProfile && setIsProfileModalOpen(false)}
              aria-label="Close profile settings"
              className="absolute right-4 top-4 p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
              <div className="w-11 h-11 rounded-xl bg-emerald-50 border border-emerald-200 p-1.5 shrink-0">
                <img
                  src="/logo.png"
                  alt="Seed of Glory"
                  className="w-full h-full object-contain"
                />
              </div>
              <div className="min-w-0 pr-6">
                <h3 className="font-bold text-base text-slate-900">
                  Profile Settings
                </h3>
                <p className="text-xs text-slate-500">
                  Edit your administrator account details &amp; password
                </p>
              </div>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (isSavingProfile) return;
                setProfileError(null);

                if (!editUsername.trim()) {
                  setProfileError('Username is required.');
                  return;
                }
                if (!editRole.trim()) {
                  setProfileError('Role title is required.');
                  return;
                }
                if (newPassword || confirmPassword || currentPassword) {
                  if (!currentPassword) {
                    setProfileError('Enter your current password to change password.');
                    return;
                  }
                  if (newPassword.length < 6) {
                    setProfileError('New password must be at least 6 characters.');
                    return;
                  }
                  if (newPassword !== confirmPassword) {
                    setProfileError('New password and confirmation do not match.');
                    return;
                  }
                }

                setIsSavingProfile(true);
                try {
                  await updateAdminProfile({
                    username: editUsername.trim(),
                    role: editRole.trim(),
                    currentPassword: currentPassword || undefined,
                    newPassword: newPassword || undefined,
                  });
                  setIsProfileModalOpen(false);
                } catch (err) {
                  setProfileError(
                    err instanceof Error
                      ? err.message
                      : 'Failed to save profile settings.'
                  );
                } finally {
                  setIsSavingProfile(false);
                }
              }}
              className="mt-4 space-y-3.5"
            >
              {profileError && (
                <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                  {profileError}
                </div>
              )}

              <div>
                <label
                  htmlFor="profile-username"
                  className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5"
                >
                  Username
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="profile-username"
                    type="text"
                    value={editUsername}
                    onChange={(e) => setEditUsername(e.target.value)}
                    placeholder="Enter admin username"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-9 pr-3.5 py-2.5 text-xs sm:text-sm font-medium text-slate-900 focus:bg-white focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-100"
                    required
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="profile-role"
                  className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5"
                >
                  Role / Title
                </label>
                <div className="relative">
                  <ShieldCheck className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="profile-role"
                    type="text"
                    value={editRole}
                    onChange={(e) => setEditRole(e.target.value)}
                    placeholder="e.g. Gate Administrator"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-9 pr-3.5 py-2.5 text-xs sm:text-sm font-medium text-slate-900 focus:bg-white focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-100"
                    required
                  />
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Change Password (Optional)
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowPasswords((prev) => !prev)}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 hover:text-emerald-800 cursor-pointer"
                  >
                    {showPasswords ? (
                      <>
                        <EyeOff className="w-3.5 h-3.5" />
                        Hide
                      </>
                    ) : (
                      <>
                        <Eye className="w-3.5 h-3.5" />
                        Show
                      </>
                    )}
                  </button>
                </div>

                <div>
                  <label
                    htmlFor="profile-current-password"
                    className="block text-[11px] font-medium text-slate-500 mb-1"
                  >
                    Current Password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      id="profile-current-password"
                      type={showPasswords ? 'text' : 'password'}
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      placeholder="Leave blank to keep current password"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-9 pr-3.5 py-2 text-xs sm:text-sm text-slate-900 focus:bg-white focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-100"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label
                      htmlFor="profile-new-password"
                      className="block text-[11px] font-medium text-slate-500 mb-1"
                    >
                      New Password
                    </label>
                    <input
                      id="profile-new-password"
                      type={showPasswords ? 'text' : 'password'}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Min 6 characters"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs sm:text-sm text-slate-900 focus:bg-white focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-100"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="profile-confirm-password"
                      className="block text-[11px] font-medium text-slate-500 mb-1"
                    >
                      Confirm Password
                    </label>
                    <input
                      id="profile-confirm-password"
                      type={showPasswords ? 'text' : 'password'}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Repeat new password"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs sm:text-sm text-slate-900 focus:bg-white focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-100"
                    />
                  </div>
                </div>
              </div>

              <div className="pt-3 flex flex-col-reverse sm:flex-row items-stretch sm:items-center sm:justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsProfileModalOpen(false)}
                  disabled={isSavingProfile}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer disabled:opacity-60"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingProfile}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white rounded-xl shadow-sm transition-colors cursor-pointer"
                >
                  {isSavingProfile ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <Save className="w-3.5 h-3.5" />
                      Save Changes
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
