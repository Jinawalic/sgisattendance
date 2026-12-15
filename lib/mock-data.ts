import { Student, AttendanceRecord, StudentClass } from '@/types/attendance';

export const INITIAL_STUDENTS: Student[] = [
  {
    id: 'std-001',
    admissionNumber: 'SGIS/2024/0142',
    fullName: 'Chioma Grace Okafor',
    className: 'Primary 4',
    parentName: 'Mrs. Ngozi Okafor',
    parentPhone: '+2348029876543',
    nfcCardUid: '04:1A:8F:B2:9C:3E:80',
    gender: 'F',
  },
  {
    id: 'std-002',
    admissionNumber: 'SGIS/2024/0089',
    fullName: 'Tunde Babatunde Adeleke',
    className: 'Primary 6',
    parentName: 'Chief Femi Adeleke',
    parentPhone: '+2348031234567',
    nfcCardUid: '04:2B:9C:D3:A1:4F:91',
    gender: 'M',
  },
  {
    id: 'std-003',
    admissionNumber: 'SGIS/2024/0215',
    fullName: 'Zainab Amina Bello',
    className: 'JSS 2',
    parentName: 'Hajiya Amina Bello',
    parentPhone: '+2348094448877',
    nfcCardUid: '04:3C:A4:E5:B2:50:A2',
    gender: 'F',
  },
  {
    id: 'std-004',
    admissionNumber: 'SGIS/2024/0073',
    fullName: 'Emeka Chukwuma Nnamdi',
    className: 'JSS 3',
    parentName: 'Engr. Chukwuma Nnamdi',
    parentPhone: '+2347061112233',
    nfcCardUid: '04:4D:B5:F6:C3:61:B3',
    gender: 'M',
  },
  {
    id: 'std-005',
    admissionNumber: 'SGIS/2024/0308',
    fullName: 'Oluwaseun David Balogun',
    className: 'Primary 2',
    parentName: 'Dr. Folake Balogun',
    parentPhone: '+2348053339900',
    nfcCardUid: '04:5E:C6:07:D4:72:C4',
    gender: 'M',
  },
  {
    id: 'std-006',
    admissionNumber: 'SGIS/2024/0164',
    fullName: 'Ibrahim Musa Danjuma',
    className: 'Primary 5',
    parentName: 'Alhaji Musa Danjuma',
    parentPhone: '+2348145551212',
    nfcCardUid: '04:6F:D7:18:E5:83:D5',
    gender: 'M',
  },
  {
    id: 'std-007',
    admissionNumber: 'SGIS/2024/0277',
    fullName: 'Kanyinsola Segun Davies',
    className: 'JSS 1',
    parentName: 'Barrister Segun Davies',
    parentPhone: '+2348187776655',
    nfcCardUid: '04:7A:E8:29:F6:94:E6',
    gender: 'F',
  },
  {
    id: 'std-008',
    admissionNumber: 'SGIS/2024/0410',
    fullName: 'Somtochukwu Ifeanyi Eze',
    className: 'Nursery 2',
    parentName: 'Pastor Ifeanyi Eze',
    parentPhone: '+2348021114455',
    nfcCardUid: '04:8B:F9:3A:07:A5:F7',
    gender: 'M',
  },
  {
    id: 'std-009',
    admissionNumber: 'SGIS/2024/0055',
    fullName: 'Fatima Aisha Aliyu',
    className: 'SSS 2',
    parentName: 'Dr. Abdullahi Aliyu',
    parentPhone: '+2348037771122',
    nfcCardUid: '04:9C:0A:4B:18:B6:08',
    gender: 'F',
  },
  {
    id: 'std-010',
    admissionNumber: 'SGIS/2024/0199',
    fullName: 'Damilola Samuel Ajayi',
    className: 'Primary 3',
    parentName: 'Mrs. Funmilayo Ajayi',
    parentPhone: '+2348065554321',
    nfcCardUid: '04:AD:1B:5C:29:C7:19',
    gender: 'M',
  },
];

export const INITIAL_ATTENDANCE: AttendanceRecord[] = [
  {
    id: 'att-001',
    studentId: 'std-001',
    date: '2026-11-26',
    timeIn: '07:32 AM',
    timeInRaw: '2026-11-26T07:32:00',
    signInStatus: 'on_time',
    timeOut: null,
    campusStatus: 'in_school',
    whatsAppStatus: 'in_sent',
    lastMessagePreview: 'Arrival WhatsApp alert delivered to Mrs. Ngozi Okafor at 07:32 AM.',
  },
  {
    id: 'att-002',
    studentId: 'std-002',
    date: '2026-11-26',
    timeIn: '07:45 AM',
    timeInRaw: '2026-11-26T07:45:00',
    signInStatus: 'on_time',
    timeOut: '02:15 PM',
    timeOutRaw: '2026-11-26T14:15:00',
    campusStatus: 'checked_out',
    whatsAppStatus: 'out_sent',
    lastMessagePreview: 'Departure WhatsApp alert delivered to Chief Femi Adeleke at 02:15 PM.',
  },
  {
    id: 'att-003',
    studentId: 'std-003',
    date: '2026-11-26',
    timeIn: '08:24 AM',
    timeInRaw: '2026-11-26T08:24:00',
    signInStatus: 'late',
    timeOut: null,
    campusStatus: 'in_school',
    whatsAppStatus: 'in_sent',
    lastMessagePreview: 'Late arrival WhatsApp alert delivered to Hajiya Amina Bello at 08:24 AM.',
  },
  {
    id: 'att-004',
    studentId: 'std-004',
    date: '2026-11-26',
    timeIn: '07:18 AM',
    timeInRaw: '2026-11-26T07:18:00',
    signInStatus: 'on_time',
    timeOut: '02:30 PM',
    timeOutRaw: '2026-11-26T14:30:00',
    campusStatus: 'checked_out',
    whatsAppStatus: 'out_sent',
    lastMessagePreview: 'Departure WhatsApp alert delivered to Engr. Chukwuma Nnamdi at 02:30 PM.',
  },
  {
    id: 'att-005',
    studentId: 'std-005',
    date: '2026-11-26',
    timeIn: '08:41 AM',
    timeInRaw: '2026-11-26T08:41:00',
    signInStatus: 'late',
    timeOut: null,
    campusStatus: 'in_school',
    whatsAppStatus: 'in_sent',
    lastMessagePreview: 'Late arrival WhatsApp alert delivered to Dr. Folake Balogun at 08:41 AM.',
  },
  {
    id: 'att-006',
    studentId: 'std-006',
    date: '2026-11-26',
    timeIn: '07:50 AM',
    timeInRaw: '2026-11-26T07:50:00',
    signInStatus: 'on_time',
    timeOut: null,
    campusStatus: 'in_school',
    whatsAppStatus: 'in_sent',
    lastMessagePreview: 'Arrival WhatsApp alert delivered to Alhaji Musa Danjuma at 07:50 AM.',
  },
  {
    id: 'att-007',
    studentId: 'std-007',
    date: '2026-11-26',
    timeIn: null,
    signInStatus: 'not_scanned',
    timeOut: null,
    campusStatus: 'absent',
    whatsAppStatus: 'pending',
  },
  {
    id: 'att-008',
    studentId: 'std-008',
    date: '2026-11-26',
    timeIn: null,
    signInStatus: 'not_scanned',
    timeOut: null,
    campusStatus: 'absent',
    whatsAppStatus: 'pending',
  },
  {
    id: 'att-009',
    studentId: 'std-009',
    date: '2026-11-26',
    timeIn: '07:22 AM',
    timeInRaw: '2026-11-26T07:22:00',
    signInStatus: 'on_time',
    timeOut: null,
    campusStatus: 'in_school',
    whatsAppStatus: 'in_sent',
    lastMessagePreview: 'Arrival WhatsApp alert delivered to Dr. Abdullahi Aliyu at 07:22 AM.',
  },
  {
    id: 'att-010',
    studentId: 'std-010',
    date: '2026-11-26',
    timeIn: null,
    signInStatus: 'not_scanned',
    timeOut: null,
    campusStatus: 'absent',
    whatsAppStatus: 'pending',
  },
];

export const CLASS_OPTIONS: StudentClass[] = [
  'Nursery 1',
  'Nursery 2',
  'Primary 1',
  'Primary 2',
  'Primary 3',
  'Primary 4',
  'Primary 5',
  'Primary 6',
  'JSS 1',
  'JSS 2',
  'JSS 3',
  'SSS 1',
  'SSS 2',
  'SSS 3',
];

/**
 * Formats raw Nigerian input phone number to standard international format (+234...)
 * Handles: "08031234567" -> "+2348031234567"
 *          "8031234567"  -> "+2348031234567"
 *          "+234..."     -> cleaned
 */
export function formatNigerianPhone(rawInput: string): string {
  const digits = rawInput.replace(/\D/g, '');
  if (!digits) return '';

  if (digits.startsWith('234') && digits.length >= 13) {
    return `+${digits.slice(0, 13)}`;
  }
  if (digits.startsWith('0')) {
    const withoutZero = digits.slice(1);
    return `+234${withoutZero.slice(0, 10)}`;
  }
  if (digits.length <= 10) {
    return `+234${digits}`;
  }
  return `+${digits.slice(0, 13)}`;
}

/**
 * Nicely display Nigerian phone with spaces: +234 803 123 4567
 */
export function displayFormattedPhone(phone: string): string {
  const cleaned = phone.replace(/\s+/g, '');
  if (cleaned.startsWith('+234') && cleaned.length === 14) {
    return `+234 ${cleaned.slice(4, 7)} ${cleaned.slice(7, 10)} ${cleaned.slice(10)}`;
  }
  return phone;
}

/**
 * Generates a realistic 7-byte hex NFC Card UID like "04:A2:8F:B1:9C:3E:80"
 */
export function generateRandomNfcUid(): string {
  const bytes = ['04']; // NXP Mifare Ultralight / NTAG standard manufacturer prefix
  for (let i = 0; i < 6; i++) {
    const byte = Math.floor(Math.random() * 256)
      .toString(16)
      .toUpperCase()
      .padStart(2, '0');
    bytes.push(byte);
  }
  return bytes.join(':');
}

/**
 * Formats current date nicely, e.g. "Thursday, 26 November 2026"
 */
export function getFormattedDate(): string {
  const options: Intl.DateTimeFormatOptions = {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  };
  return new Date().toLocaleDateString('en-NG', options);
}

/**
 * Formats current time, e.g. "08:15 AM"
 */
export function getCurrentTimeFormatted(dateObj: Date = new Date()): string {
  return dateObj.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

/**
 * Determines whether a given time is On-Time or Late.
 * School arrival cutoff is 08:00 AM.
 */
export function evaluatePunctuality(dateObj: Date = new Date()): 'on_time' | 'late' {
  const hours = dateObj.getHours();
  const minutes = dateObj.getMinutes();
  // Cutoff is 8:00 AM
  if (hours < 8 || (hours === 8 && minutes === 0)) {
    return 'on_time';
  }
  return 'late';
}

/**
 * Generates the authentic WhatsApp alert message text for parents.
 */
export function generateWhatsAppMessage(
  type: 'sign_in' | 'sign_out',
  student: Student,
  timeFormatted: string,
  punctualityStatus?: 'on_time' | 'late'
): string {
  if (type === 'sign_in') {
    const statusText =
      punctualityStatus === 'late'
        ? '⚠️ Status: Late Arrival'
        : '✅ Status: Verified On-Time';

    return `*SMARTGATE NFC ATTENDANCE ALERT*\n` +
      `🏫 *St. Gregory's International Schools*\n\n` +
      `Dear ${student.parentName},\n\n` +
      `Your child, *${student.fullName}* (${student.className}), has arrived safely on campus and tapped in at the school gate.\n\n` +
      `🕒 *Time In:* ${timeFormatted}\n` +
      `${statusText}\n` +
      `💳 *Card UID:* \`${student.nfcCardUid}\`\n\n` +
      `_This automated notification was generated by the SmartGate Gate Kiosk._`;
  } else {
    return `*SMARTGATE NFC ATTENDANCE ALERT*\n` +
      `🏫 *St. Gregory's International Schools*\n\n` +
      `Dear ${student.parentName},\n\n` +
      `Your child, *${student.fullName}* (${student.className}), has officially signed out and departed the school premises.\n\n` +
      `🕒 *Time Out:* ${timeFormatted}\n` +
      `📍 *Status:* Checked Out / Campus Departure\n\n` +
      `_Safe journey home! For any urgent inquiries, please contact the school gate administrator._`;
  }
}
