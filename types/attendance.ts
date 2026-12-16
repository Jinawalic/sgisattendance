export type StudentClass =
  | 'Nursery 1'
  | 'Nursery 2'
  | 'Primary 1'
  | 'Primary 2'
  | 'Primary 3'
  | 'Primary 4'
  | 'Primary 5'
  | 'Primary 6'
  | 'JSS 1'
  | 'JSS 2'
  | 'JSS 3'
  | 'SSS 1'
  | 'SSS 2'
  | 'SSS 3';

export type AttendanceStatus = 'on_time' | 'late' | 'not_scanned';
export type CampusStatus = 'in_school' | 'checked_out' | 'absent';
export type WhatsAppAlertStatus = 'in_sent' | 'out_sent' | 'pending' | 'failed';

export interface Student {
  id: string;
  admissionNumber: string;
  fullName: string;
  className: StudentClass;
  parentName: string;
  parentPhone: string;
  nfcCardUid: string;
  avatarUrl?: string;
  gender: 'M' | 'F';
}

export interface AttendanceRecord {
  id: string;
  studentId: string;
  date: string; // YYYY-MM-DD
  timeIn: string | null; // e.g. "07:38 AM"
  timeInRaw?: string; // ISO string for sorting
  signInStatus: AttendanceStatus;
  timeOut: string | null; // e.g. "02:45 PM"
  timeOutRaw?: string;
  campusStatus: CampusStatus;
  whatsAppStatus: WhatsAppAlertStatus;
  lastMessagePreview?: string;
  isRecentScan?: boolean;
}

export type ScanActionType =
  | 'sign_in'
  | 'sign_out'
  | 'early_signout_warning'
  | 'already_checked_out'
  | 'unregistered_card';

export interface WhatsAppDeliveryInfo {
  delivered: boolean;
  mode: 'cloud_api' | 'webhook' | 'wa_link' | 'failed' | 'no_phone';
  recipientName: string;
  recipientPhone: string;
  messageText: string;
  whatsappUrl?: string;
  providerMessageId?: string;
  error?: string;
}

export interface ScanResult {
  timestamp: string;
  cardUid: string;
  action: ScanActionType;
  student?: Student;
  record?: AttendanceRecord;
  elapsedMinutes?: number;
  remainingMinutes?: number;
  statusBadge: {
    label: string;
    variant: 'emerald' | 'amber' | 'blue' | 'rose';
  };
  headline: string;
  subtext: string;
  whatsAppPreview?: {
    recipient: string;
    phoneNumber: string;
    timestamp: string;
    messageText: string;
    whatsappUrl?: string;
    delivered?: boolean;
    mode?: WhatsAppDeliveryInfo['mode'];
  };
}

export interface KpiSummary {
  totalEnrolled: number;
  activeNfcCards: number;
  signedInToday: number;
  onTimeCount: number;
  lateCount: number;
  signedOutCount: number;
  stillOnCampusCount: number;
  notYetScannedCount: number;
}
