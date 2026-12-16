'use client';

import React, { useState, useMemo, useRef, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAttendance } from '@/context/AttendanceContext';
import {
  Search,
  Filter,
  CreditCard,
  PlusCircle,
  Radio,
  Pencil,
  Trash2,
  Phone,
  Check,
  X,
  AlertCircle,
  User,
  GraduationCap,
  Hash,
} from 'lucide-react';
import {
  CLASS_OPTIONS,
  displayFormattedPhone,
  formatNigerianPhone,
  generateRandomNfcUid,
} from '@/lib/mock-data';
import { startWebNfcScan } from '@/lib/nfc';
import { Student, StudentClass } from '@/types/attendance';

export default function DirectoryView() {
  const {
    students,
    setIsEnrollModalOpen,
    updateStudent,
    deleteStudent,
    handleCardTap,
  } = useAttendance();

  const router = useRouter();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedClass, setSelectedClass] = useState<string>('ALL');

  // Edit Student Modal State
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [editFullName, setEditFullName] = useState('');
  const [editClassName, setEditClassName] = useState<StudentClass>('Primary 1');
  const [editGender, setEditGender] = useState<'M' | 'F'>('M');
  const [editAdmissionNumber, setEditAdmissionNumber] = useState('');
  const [editParentName, setEditParentName] = useState('');
  const [editParentPhone, setEditParentPhone] = useState('');
  const [editNfcCardUid, setEditNfcCardUid] = useState('');
  const [isCapturingNfc, setIsCapturingNfc] = useState(false);
  const [editNfcMessage, setEditNfcMessage] = useState<string | null>(null);
  const [editError, setEditError] = useState<string | null>(null);
  const [editSuccess, setEditSuccess] = useState(false);
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const editScanAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!editingStudent && editScanAbortRef.current) {
      editScanAbortRef.current.abort();
      editScanAbortRef.current = null;
      setIsCapturingNfc(false);
    }
    return () => {
      editScanAbortRef.current?.abort();
    };
  }, [editingStudent]);

  // Delete Confirmation Modal State
  const [deletingStudent, setDeletingStudent] = useState<Student | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Filter students
  const filteredStudents = useMemo(() => {
    return students.filter((student) => {
      const matchesClass =
        selectedClass === 'ALL' || student.className === selectedClass;

      const matchesSearch =
        searchQuery.trim() === '' ||
        student.fullName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        student.parentName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        student.admissionNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
        student.nfcCardUid.toLowerCase().includes(searchQuery.toLowerCase());

      return matchesClass && matchesSearch;
    });
  }, [students, searchQuery, selectedClass]);

  const openEditModal = (student: Student) => {
    setEditingStudent(student);
    setEditFullName(student.fullName);
    setEditClassName(student.className);
    setEditGender(student.gender);
    setEditAdmissionNumber(student.admissionNumber);
    setEditParentName(student.parentName);
    setEditParentPhone(student.parentPhone);
    setEditNfcCardUid(student.nfcCardUid);
    setEditNfcMessage(null);
    setEditError(null);
    setEditSuccess(false);
  };

  const handleCaptureCard = async () => {
    if (isCapturingNfc) {
      editScanAbortRef.current?.abort();
      editScanAbortRef.current = null;
      setIsCapturingNfc(false);
      setEditNfcMessage('Scan cancelled.');
      return;
    }

    editScanAbortRef.current?.abort();
    const controller = new AbortController();
    editScanAbortRef.current = controller;

    setIsCapturingNfc(true);
    setEditNfcMessage(null);

    await startWebNfcScan({
      signal: controller.signal,
      onStatus: (msg) => setEditNfcMessage(msg),
      onUidCaptured: (uid, source) => {
        setEditNfcCardUid(uid);
        setIsCapturingNfc(false);
        editScanAbortRef.current = null;
        setEditNfcMessage(
          source === 'hardware'
            ? `Card captured: ${uid}`
            : `Demo UID generated: ${uid}`
        );
      },
      onError: (errMsg) => {
        setIsCapturingNfc(false);
        editScanAbortRef.current = null;
        setEditNfcMessage(errMsg);
      },
    });
  };

  const formattedEditPhone = formatNigerianPhone(editParentPhone);

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStudent || isSavingEdit) return;
    setEditError(null);

    if (!editFullName.trim()) {
      setEditError('Please enter the child full name.');
      return;
    }
    if (!editAdmissionNumber.trim()) {
      setEditError('Please enter an admission number.');
      return;
    }
    if (!editParentName.trim()) {
      setEditError('Please enter the parent/guardian name.');
      return;
    }
    if (!formattedEditPhone || formattedEditPhone.length < 13) {
      setEditError(
        'Please provide a valid Nigerian parent WhatsApp number (e.g. 0803 123 4567).'
      );
      return;
    }

    setIsSavingEdit(true);
    try {
      await updateStudent(editingStudent.id, {
        fullName: editFullName.trim(),
        className: editClassName,
        gender: editGender,
        admissionNumber: editAdmissionNumber.trim().toUpperCase(),
        parentName: editParentName.trim(),
        parentPhone: formattedEditPhone,
        nfcCardUid: editNfcCardUid.trim().toUpperCase(),
      });

      setEditSuccess(true);
      setTimeout(() => {
        setEditingStudent(null);
        setEditSuccess(false);
      }, 650);
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Failed to update student.';
      setEditError(msg);
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingStudent || isDeleting) return;
    setIsDeleting(true);
    try {
      await deleteStudent(deletingStudent.id);
      setDeletingStudent(null);
    } catch {
      // Error toast is already displayed by deleteStudent
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 pb-2 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              Student Directory &amp; NFC Cards
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
              {students.length} Enrolled
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-600 font-medium">
            Manage student enrollment profiles, linked NFC smart tags, and verified parent contacts.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => setIsEnrollModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white shadow-sm shadow-emerald-600/30 transition-all cursor-pointer"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Enroll New Student</span>
          </button>
        </div>
      </div>

      {/* Directory Table Card */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        {/* Filter Controls */}
        <div className="p-4 sm:p-5 border-b border-slate-200 bg-slate-50/60 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 flex-1">
            {/* Search */}
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search by student name, parent, admission no, or card UID..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 shadow-2xs font-medium"
              />
            </div>

            {/* Class Dropdown */}
            <div className="flex items-center gap-2">
              <Filter className="w-4 h-4 text-slate-400 hidden sm:inline" />
              <select
                value={selectedClass}
                onChange={(e) => setSelectedClass(e.target.value)}
                aria-label="Filter directory by class"
                className="px-3 py-2 text-xs sm:text-sm bg-white border border-slate-200 rounded-xl font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500 shadow-2xs"
              >
                <option value="ALL">All Grades ({students.length})</option>
                {CLASS_OPTIONS.map((cls) => (
                  <option key={cls} value={cls}>
                    {cls}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="text-xs text-slate-500 font-medium">
            Showing {filteredStudents.length} of {students.length} students
          </div>
        </div>

        {/* Directory Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-100/70 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4 sm:pl-6 w-14">S/N</th>
                <th className="py-3 px-4">Admission No</th>
                <th className="py-3 px-4">Child Name</th>
                <th className="py-3 px-4">Class</th>
                <th className="py-3 px-4 font-mono">Linked NFC Card UID</th>
                <th className="py-3 px-4 sm:px-6 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
              {filteredStudents.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    <p className="text-base font-semibold text-slate-600">No students found</p>
                    <p className="text-xs text-slate-400 mt-1">Try modifying your search or enroll a new student.</p>
                  </td>
                </tr>
              ) : (
                filteredStudents.map((student, index) => {
                  return (
                    <tr key={student.id} className="hover:bg-slate-50/70 transition-colors">
                      {/* S/N */}
                      <td className="py-3.5 px-4 sm:pl-6 font-mono text-xs font-semibold text-slate-500 whitespace-nowrap">
                        {index + 1}
                      </td>

                      {/* Admission No */}
                      <td className="py-3.5 px-4 font-mono font-bold text-slate-800 whitespace-nowrap">
                        {student.admissionNumber}
                      </td>

                      {/* Child Name (truncated cleanly when long) */}
                      <td className="py-3.5 px-4 font-semibold text-slate-900">
                        <div className="flex items-center gap-2.5 min-w-0 max-w-[190px] sm:max-w-[260px]">

                          <span className="truncate" title={student.fullName}>
                            {student.fullName}
                          </span>
                        </div>
                      </td>

                      {/* Class */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-lg text-xs font-semibold bg-slate-100 text-slate-800 border border-slate-200">
                          {student.className}
                        </span>
                      </td>

                      {/* Linked NFC Card UID */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {student.nfcCardUid ? (
                          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-100 border border-slate-300/80 font-mono text-xs font-bold text-slate-800">
                            <Radio className="w-3 h-3 text-emerald-600" />
                            <span>{student.nfcCardUid}</span>
                          </div>
                        ) : (
                          <span className="inline-flex items-center px-2.5 py-1 rounded-md bg-slate-50 border border-slate-200 text-xs font-medium text-slate-400">
                            Not Assigned
                          </span>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-4 sm:px-6 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            onClick={() => openEditModal(student)}
                            title="Edit student details"
                            aria-label={`Edit ${student.fullName}`}
                            className="p-2 rounded-lg text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 border border-slate-200 hover:border-emerald-200 transition-colors cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>

                          <button
                            onClick={() => setDeletingStudent(student)}
                            title="Delete student"
                            aria-label={`Delete ${student.fullName}`}
                            className="p-2 rounded-lg text-slate-500 hover:text-rose-700 hover:bg-rose-50 border border-slate-200 hover:border-rose-200 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Edit Student Modal (Includes Parent Name, Parent WhatsApp & all student details) */}
      {editingStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl max-w-xl w-full max-h-[92vh] overflow-y-auto border border-slate-200 shadow-2xl p-5 sm:p-8 relative">
            <button
              onClick={() => setEditingStudent(null)}
              aria-label="Close edit modal"
              className="absolute right-5 top-5 p-2 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
              <div className="w-11 h-11 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shadow-md shadow-emerald-500/25">
                <Pencil className="w-5 h-5" />
              </div>
              <div className="min-w-0 pr-8">
                <h3 className="font-extrabold text-lg sm:text-xl text-slate-900 truncate">
                  Edit Student Profile
                </h3>
                <p className="text-xs text-slate-500 font-medium truncate">
                  {editingStudent.fullName} • {editingStudent.admissionNumber}
                </p>
              </div>
            </div>

            {editError && (
              <div className="mt-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                <span>{editError}</span>
              </div>
            )}

            {editSuccess && (
              <div className="mt-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
                <Check className="w-4 h-4 shrink-0 text-emerald-600" />
                <span>Student profile updated successfully!</span>
              </div>
            )}

            <form onSubmit={handleSaveEdit} className="mt-5 space-y-4">
              {/* Child Full Name */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5 flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-slate-500" />
                  Child Full Name
                </label>
                <input
                  type="text"
                  required
                  value={editFullName}
                  onChange={(e) => setEditFullName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 font-medium"
                />
              </div>

              {/* Class & Gender */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5 flex items-center gap-1.5">
                    <GraduationCap className="w-3.5 h-3.5 text-slate-500" />
                    Class / Grade
                  </label>
                  <select
                    value={editClassName}
                    onChange={(e) => setEditClassName(e.target.value as StudentClass)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 font-medium text-slate-800"
                  >
                    {CLASS_OPTIONS.map((cls) => (
                      <option key={cls} value={cls}>
                        {cls}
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
                      onClick={() => setEditGender('M')}
                      className={`py-2.5 text-xs font-bold rounded-xl border transition-all cursor-pointer ${editGender === 'M'
                        ? 'bg-emerald-50 border-emerald-500 text-emerald-800'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                        }`}
                    >
                      Male
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditGender('F')}
                      className={`py-2.5 text-xs font-bold rounded-xl border transition-all cursor-pointer ${editGender === 'F'
                        ? 'bg-emerald-50 border-emerald-500 text-emerald-800'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                        }`}
                    >
                      Female
                    </button>
                  </div>
                </div>
              </div>

              {/* Admission Number */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5 flex items-center gap-1.5">
                  <Hash className="w-3.5 h-3.5 text-slate-500" />
                  Admission Number
                </label>
                <input
                  type="text"
                  required
                  value={editAdmissionNumber}
                  onChange={(e) => setEditAdmissionNumber(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              {/* Parent / Guardian Name */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                  Parent / Guardian Name
                </label>
                <input
                  type="text"
                  required
                  value={editParentName}
                  onChange={(e) => setEditParentName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 font-medium"
                />
              </div>

              {/* Parent WhatsApp Number */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5 flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-slate-500" />
                  Parent WhatsApp Number
                </label>
                <input
                  type="tel"
                  required
                  value={editParentPhone}
                  onChange={(e) => setEditParentPhone(e.target.value)}
                  placeholder="e.g. 0803 123 4567"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 font-mono"
                />
                {formattedEditPhone && (
                  <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="text-emerald-700 font-medium flex items-center gap-1.5">
                      <span>WhatsApp Destination:</span>
                      <span className="font-mono font-bold bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
                        {displayFormattedPhone(formattedEditPhone)}
                      </span>
                    </span>
                    <a
                      href={`https://wa.me/${formattedEditPhone.replace(/\+/g, '')}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-emerald-700 hover:underline font-semibold"
                    >
                      Open Chat →
                    </a>
                  </div>
                )}
              </div>

              {/* Linked NFC Card UID */}
              <div className="p-3.5 sm:p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-extrabold uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                    <Radio className={`w-4 h-4 text-emerald-600 ${isCapturingNfc ? 'animate-ping' : ''}`} />
                    Linked NFC Card UID
                  </label>
                  <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 border border-emerald-200">
                    13.56 MHz RFID
                  </span>
                </div>
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                  <input
                    type="text"
                    placeholder="Optional (e.g. 04:A2:8F:B1:9C:3E:80)"
                    value={editNfcCardUid}
                    onChange={(e) => setEditNfcCardUid(e.target.value.toUpperCase())}
                    className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm font-mono font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
                {editNfcMessage && (
                  <p className="text-xs text-slate-600 font-medium">
                    {editNfcMessage}
                  </p>
                )}
              </div>

              {/* Actions */}
              <div className="pt-4 flex flex-col-reverse sm:flex-row items-stretch sm:items-center sm:justify-end gap-2 sm:gap-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditingStudent(null)}
                  className="px-4 py-2.5 text-xs sm:text-sm font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingEdit}
                  className="px-5 py-2.5 text-xs sm:text-sm font-bold bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 disabled:opacity-60 text-white rounded-xl shadow-md shadow-emerald-600/30 transition-all cursor-pointer"
                >
                  {isSavingEdit ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl max-w-md w-full border border-slate-200 shadow-2xl p-6 relative">
            <button
              onClick={() => setDeletingStudent(null)}
              aria-label="Close delete confirmation"
              className="absolute right-4 top-4 p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
              <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div className="min-w-0 pr-6">
                <h3 className="font-extrabold text-base text-slate-900">
                  Delete Student Record?
                </h3>
                <p className="text-xs text-slate-500">
                  This action removes the student from the directory and today&apos;s register.
                </p>
              </div>
            </div>

            <div className="mt-4 p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
              <p className="text-sm font-bold text-slate-900 truncate" title={deletingStudent.fullName}>
                {deletingStudent.fullName}
              </p>
              <p className="text-xs text-slate-500 font-mono">
                {deletingStudent.admissionNumber} • {deletingStudent.className}
              </p>
            </div>

            <div className="mt-5 flex flex-col-reverse sm:flex-row items-stretch sm:items-center sm:justify-end gap-2 sm:gap-2.5">
              <button
                type="button"
                onClick={() => setDeletingStudent(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={isDeleting}
                className="px-4 py-2 text-xs font-bold bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white rounded-xl shadow-sm transition-colors cursor-pointer"
              >
                {isDeleting ? 'Deleting...' : 'Delete Student'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
