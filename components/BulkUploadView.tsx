'use client';

import React, { useState, useRef } from 'react';
import Link from 'next/link';
import * as XLSX from 'xlsx';
import { useAttendance } from '@/context/AttendanceContext';
import {
  FileUp,
  FileSpreadsheet,
  UploadCloud,
  Download,
  CheckCircle2,
  AlertCircle,
  X,
  ArrowRight,
  Radio,
  Users,
  Trash2,
} from 'lucide-react';
import {
  CLASS_OPTIONS,
  displayFormattedPhone,
  formatNigerianPhone,
} from '@/lib/mock-data';
import { StudentClass } from '@/types/attendance';

interface ParsedRow {
  fullName: string;
  className: StudentClass;
  admissionNumber: string;
  parentName: string;
  parentPhone: string;
  nfcCardUid: string;
  gender: 'M' | 'F';
}

function normalizeClassName(rawValue: unknown): StudentClass {
  const value = String(rawValue ?? '').trim().toLowerCase();
  const matched = CLASS_OPTIONS.find((cls) => cls.toLowerCase() === value);
  if (matched) return matched;
  return 'Primary 1';
}

function getField(row: Record<string, unknown>, candidates: string[]): string {
  const keys = Object.keys(row);
  for (const candidate of candidates) {
    const foundKey = keys.find(
      (k) => k.trim().toLowerCase().replace(/[\s_/-]+/g, '') === candidate
    );
    if (foundKey !== undefined && row[foundKey] !== undefined && row[foundKey] !== null) {
      const val = String(row[foundKey]).trim();
      if (val) return val;
    }
  }
  return '';
}

export default function BulkUploadView() {
  const { bulkEnrollStudents } = useAttendance();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [isDragging, setIsDragging] = useState(false);
  const [selectedFile, setSelectedFile] = useState<{ name: string; size: number } | null>(
    null
  );
  const [parsedRows, setParsedRows] = useState<ParsedRow[]>([]);
  const [previewStartSeq, setPreviewStartSeq] = useState(1);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [uploadedCount, setUploadedCount] = useState<number | null>(null);
  const [isUploading, setIsUploading] = useState(false);

  const openFilePicker = () => {
    fileInputRef.current?.click();
  };

  const processFile = async (file: File) => {
    setErrorMessage(null);
    setUploadedCount(null);

    const ext = file.name.split('.').pop()?.toLowerCase();
    if (!ext || !['xlsx', 'xls', 'csv'].includes(ext)) {
      setErrorMessage('Please select a valid Excel or CSV file (.xlsx, .xls, or .csv).');
      return;
    }

    try {
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: 'array' });
      const firstSheetName = workbook.SheetNames[0];
      if (!firstSheetName) {
        setErrorMessage('The selected Excel file has no worksheets.');
        return;
      }

      const worksheet = workbook.Sheets[firstSheetName];
      const rawJson = XLSX.utils.sheet_to_json<Record<string, unknown>>(worksheet, {
        defval: '',
      });

      if (rawJson.length === 0) {
        setErrorMessage('No student rows were found in this file.');
        return;
      }

      const mapped: ParsedRow[] = rawJson
        .map((row) => {
          const fullName = getField(row, [
            'fullname',
            'childname',
            'studentname',
            'name',
          ]);
          if (!fullName) return null;

          const classRaw = getField(row, ['classname', 'class', 'grade']);
          const admissionRaw = getField(row, [
            'admissionnumber',
            'admissionno',
            'admno',
            'admissionid',
          ]);
          const parentName =
            getField(row, ['parentname', 'parentguardian', 'parent', 'guardian']) ||
            'Parent / Guardian';
          const phoneRaw = getField(row, [
            'parentphone',
            'parentwhatsapp',
            'whatsapp',
            'phone',
            'phonenumber',
          ]);
          const uidRaw = getField(row, [
            'nfccarduid',
            'carduid',
            'nfcuid',
            'uid',
            'cardid',
          ]);
          const genderRaw = getField(row, ['gender', 'sex']).toLowerCase();

          const formattedPhone = phoneRaw
            ? formatNigerianPhone(phoneRaw)
            : '+2348000000000';

          return {
            fullName,
            className: normalizeClassName(classRaw),
            admissionNumber: admissionRaw.toUpperCase(),
            parentName,
            parentPhone: formattedPhone,
            nfcCardUid: uidRaw ? uidRaw.toUpperCase() : '',
            gender: (genderRaw.startsWith('f') ? 'F' : 'M') as 'M' | 'F',
          };
        })
        .filter((row): row is ParsedRow => row !== null);

      if (mapped.length === 0) {
        setErrorMessage(
          'Could not detect student names. Ensure your Excel file has a "Child Name" or "Full Name" column.'
        );
        return;
      }

      try {
        const nextRes = await fetch('/api/students/next-admission', { cache: 'no-store' });
        if (nextRes.ok) {
          const nextData = (await nextRes.json()) as { nextSeq?: number };
          if (typeof nextData.nextSeq === 'number') {
            setPreviewStartSeq(nextData.nextSeq);
          }
        }
      } catch {
        setPreviewStartSeq(1);
      }

      setSelectedFile({ name: file.name, size: file.size });
      setParsedRows(mapped);
    } catch {
      setErrorMessage(
        'Failed to read the selected file. Please ensure it is a valid .xlsx, .xls, or .csv spreadsheet.'
      );
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void processFile(file);
    }
    e.target.value = '';
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void processFile(file);
    }
  };

  const handleDownloadTemplate = () => {
    const sampleData = [
      {
        'Child Name': 'Chidinma Esther Nwosu',
        Class: 'Primary 4',
        'Admission No': '',
        'Parent Name': 'Mrs. Chika Nwosu',
        'Parent WhatsApp': '08031234567',
        'NFC Card UID': '04:B1:2C:3D:4E:5F:60',
        Gender: 'F',
      },
      {
        'Child Name': 'Yusuf Abdulkareem Lawal',
        Class: 'JSS 1',
        'Admission No': '',
        'Parent Name': 'Alhaji Lawal Kareem',
        'Parent WhatsApp': '08098765432',
        'NFC Card UID': '',
        Gender: 'M',
      },
    ];
    const worksheet = XLSX.utils.json_to_sheet(sampleData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Students');
    XLSX.writeFile(workbook, 'SmartGate_Bulk_Students_Template.xlsx');
  };

  const handleConfirmUpload = async () => {
    if (parsedRows.length === 0 || isUploading) return;
    setErrorMessage(null);
    setIsUploading(true);
    try {
      const inserted = await bulkEnrollStudents(parsedRows);
      setUploadedCount(inserted.length);
      setParsedRows([]);
      setSelectedFile(null);
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Failed to upload students.';
      setErrorMessage(msg);
    } finally {
      setIsUploading(false);
    }
  };

  const handleClearSelection = () => {
    setSelectedFile(null);
    setParsedRows([]);
    setErrorMessage(null);
  };

  const formatBytes = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 pb-2 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              Bulk Students Upload
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 border border-emerald-200">
              Excel / CSV Import
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-600 font-medium">
            Upload an Excel spreadsheet from your device to enroll multiple students and assign NFC cards at once.
          </p>
        </div>

        <button
          type="button"
          onClick={handleDownloadTemplate}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 shadow-2xs transition-colors self-start md:self-auto cursor-pointer"
        >
          <Download className="w-4 h-4 text-emerald-600" />
          <span>Download Excel Template</span>
        </button>
      </div>

      {/* Hidden File Input */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".xlsx,.xls,.csv"
        onChange={handleFileChange}
        className="hidden"
      />

      {/* Success Banner */}
      {uploadedCount !== null && (
        <div className="p-5 rounded-2xl bg-emerald-50 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-bold text-emerald-900">
                {uploadedCount} {uploadedCount === 1 ? 'Student' : 'Students'} Successfully Uploaded!
              </h2>
              <p className="text-xs text-emerald-700 mt-0.5 font-medium">
                All student profiles, parent WhatsApp contacts, and NFC cards are now live across the directory and attendance register.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <Link
              href="/students"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition-colors"
            >
              <Users className="w-3.5 h-3.5" />
              <span>View Students</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      )}

      {/* Error Alert */}
      {errorMessage && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs sm:text-sm font-semibold flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorMessage(null)}
            className="text-rose-500 hover:text-rose-700 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Click-to-Upload Card */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 sm:p-8">
        <div
          role="button"
          tabIndex={0}
          onClick={openFilePicker}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              openFilePicker();
            }
          }}
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`rounded-2xl border-2 border-dashed p-8 sm:p-12 text-center transition-all cursor-pointer select-none ${
            isDragging
              ? 'border-emerald-500 bg-emerald-50/70 scale-[1.01]'
              : 'border-slate-300 hover:border-emerald-500 hover:bg-emerald-50/30 bg-slate-50/50'
          }`}
        >
          <div className="w-16 h-16 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto shadow-xs ring-4 ring-emerald-50">
            <UploadCloud className="w-8 h-8" />
          </div>

          <h2 className="mt-4 text-base sm:text-lg font-bold text-slate-900">
            Click to Upload Excel File
          </h2>
          <p className="mt-1 text-xs sm:text-sm text-slate-500 max-w-md mx-auto">
            Click anywhere here to browse your device and select an{' '}
            <span className="font-semibold text-slate-700">.xlsx</span>,{' '}
            <span className="font-semibold text-slate-700">.xls</span>, or{' '}
            <span className="font-semibold text-slate-700">.csv</span> file, or drag and drop it here.
          </p>

          <div className="mt-5">
            <span className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm shadow-emerald-600/25 transition-colors">
              <FileUp className="w-4 h-4" />
              <span>Select Excel File from Device</span>
            </span>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-2 text-[11px] text-slate-500">
            <span className="font-semibold text-slate-600">Supported columns:</span>
            {['Child Name', 'Class', 'Admission No', 'Parent Name', 'Parent WhatsApp', 'NFC Card UID'].map(
              (col) => (
                <span
                  key={col}
                  className="px-2 py-0.5 rounded-md bg-white border border-slate-200 font-medium text-slate-600"
                >
                  {col}
                </span>
              )
            )}
          </div>
        </div>
      </div>

      {/* Parsed File Preview Table */}
      {selectedFile && parsedRows.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden animate-in fade-in duration-200">
          <div className="p-4 sm:p-5 border-b border-slate-200 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                <FileSpreadsheet className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-slate-900 truncate">
                  {selectedFile.name}
                </p>
                <p className="text-xs text-slate-500 font-medium">
                  {formatBytes(selectedFile.size)} • {parsedRows.length} students ready to import
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={handleClearSelection}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-200/70 bg-white border border-slate-200 transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Remove</span>
              </button>

              <button
                type="button"
                onClick={handleConfirmUpload}
                disabled={isUploading}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white shadow-sm shadow-emerald-600/25 transition-all cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>
                  {isUploading
                    ? 'Uploading...'
                    : `Upload ${parsedRows.length} Students`}
                </span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-100/70 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4 sm:pl-6 w-14">S/N</th>
                  <th className="py-3 px-4">Admission No</th>
                  <th className="py-3 px-4">Child Name</th>
                  <th className="py-3 px-4">Class</th>
                  <th className="py-3 px-4">Parent / Guardian</th>
                  <th className="py-3 px-4 font-mono">Parent WhatsApp</th>
                  <th className="py-3 px-4 sm:pr-6 font-mono">NFC Card UID</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                {parsedRows.map((row, idx) => {
                  const autoOffset = parsedRows
                    .slice(0, idx)
                    .filter((r) => !r.admissionNumber).length;
                  const previewAdm = `SGIS/${new Date().getFullYear()}/${String(previewStartSeq + autoOffset).padStart(4, '0')}`;
                  return (
                  <tr key={`${row.fullName}-${idx}`} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 sm:pl-6 font-mono text-xs font-semibold text-slate-500">
                      {idx + 1}
                    </td>
                    <td className="py-3 px-4 font-mono font-bold text-slate-800 whitespace-nowrap">
                      {row.admissionNumber ? (
                        row.admissionNumber
                      ) : (
                        <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                          Auto: {previewAdm}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 font-semibold text-slate-900">
                      <span
                        className="block truncate max-w-[190px] sm:max-w-[240px]"
                        title={row.fullName}
                      >
                        {row.fullName}
                      </span>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-lg text-xs font-semibold bg-slate-100 text-slate-800 border border-slate-200">
                        {row.className}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-700 font-medium whitespace-nowrap">
                      {row.parentName}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-emerald-700 whitespace-nowrap">
                      {displayFormattedPhone(row.parentPhone)}
                    </td>
                    <td className="py-3 px-4 sm:pr-6 whitespace-nowrap">
                      {row.nfcCardUid ? (
                        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-100 border border-slate-300/80 font-mono text-xs font-bold text-slate-800">
                          <Radio className="w-3 h-3 text-emerald-600" />
                          <span>{row.nfcCardUid}</span>
                        </div>
                      ) : (
                        <span className="inline-flex items-center px-2.5 py-1 rounded-md bg-slate-50 border border-slate-200 text-xs font-medium text-slate-400">
                          Not Assigned
                        </span>
                      )}
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
