import { Student, StudentClass } from '@/types/attendance';
import { buildCustomWhatsAppMessage } from '@/lib/whatsapp';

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
 * Formats current date nicely, e.g. "Wednesday, 16 December 2026"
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
  return buildCustomWhatsAppMessage({
    type,
    student,
    timeFormatted,
    punctualityStatus,
  });
}
