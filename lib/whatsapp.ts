import crypto from 'node:crypto';
import type { PrismaClient } from '@/lib/generated/prisma/client';
import type {
  Student,
  WhatsAppAlertStatus,
  WhatsAppDeliveryInfo,
} from '@/types/attendance';

export interface NormalizedWhatsAppPhone {
  e164: string;
  waDigits: string;
  formatted: string;
}

const DOUBLE_TAP_WINDOW_MS = 3000;
const recentDispatchTimestamps = new Map<string, number>();

export function clearRecentScanDedupeForStudent(studentId: string): void {
  for (const key of recentDispatchTimestamps.keys()) {
    if (key.startsWith(`${studentId}:`)) {
      recentDispatchTimestamps.delete(key);
    }
  }
}

export function clearAllRecentScanDedupe(): void {
  recentDispatchTimestamps.clear();
}

function isAccidentalDoubleTap(
  studentId: string,
  type: 'sign_in' | 'sign_out'
): boolean {
  const key = `${studentId}:${type}`;
  const now = Date.now();
  const previousAt = recentDispatchTimestamps.get(key);
  if (previousAt && now - previousAt < DOUBLE_TAP_WINDOW_MS) {
    return true;
  }
  recentDispatchTimestamps.set(key, now);
  return false;
}

/**
 * Normalizes Nigerian or international phone inputs into E.164 and wa.me digits.
 * Example: 08031234567 -> 2348031234567
 */
export function normalizeWhatsAppPhone(
  rawInput: string | null | undefined
): NormalizedWhatsAppPhone | null {
  const digits = String(rawInput || '').replace(/\D/g, '');
  if (!digits) return null;

  let e164Digits = digits;
  if (digits.startsWith('2340') && digits.length >= 14) {
    e164Digits = `234${digits.slice(4, 14)}`;
  } else if (digits.startsWith('234') && digits.length >= 13) {
    e164Digits = digits.slice(0, 13);
  } else if (digits.startsWith('0') && digits.length >= 10) {
    e164Digits = `234${digits.slice(1, 11)}`;
  } else if (digits.length === 10) {
    e164Digits = `234${digits}`;
  }

  const e164 = `+${e164Digits}`;
  const formatted =
    e164.startsWith('+234') && e164.length === 14
      ? `+234 ${e164.slice(4, 7)} ${e164.slice(7, 10)} ${e164.slice(10)}`
      : e164;

  return {
    e164,
    waDigits: e164Digits,
    formatted,
  };
}

function getLagosDateString(dateObj: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Africa/Lagos',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(dateObj);

  const map: Record<string, string> = {};
  for (const part of parts) {
    map[part.type] = part.value;
  }

  return `${map.day || '01'}/${map.month || '01'}/${map.year || dateObj.getUTCFullYear()
    }`;
}

export function getLagosTodayUtc(dateObj: Date = new Date()): {
  todayStr: string;
  todayDate: Date;
} {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Africa/Lagos',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(dateObj);

  const map: Record<string, string> = {};
  for (const part of parts) {
    map[part.type] = part.value;
  }

  const year = map.year || String(dateObj.getUTCFullYear());
  const month = map.month || String(dateObj.getUTCMonth() + 1).padStart(2, '0');
  const day = map.day || String(dateObj.getUTCDate()).padStart(2, '0');
  const todayStr = `${year}-${month}-${day}`;
  return {
    todayStr,
    todayDate: new Date(`${todayStr}T00:00:00.000Z`),
  };
}

/**
 * Builds the customized WhatsApp message preview for Seed of Glory International Schools.
 */
export function buildCustomWhatsAppMessage(params: {
  type: 'sign_in' | 'sign_out';
  student: Pick<
    Student,
    'fullName' | 'className' | 'admissionNumber' | 'parentName' | 'nfcCardUid'
  >;
  timeFormatted: string;
  dateFormatted?: string;
  punctualityStatus?: 'on_time' | 'late';
}): string {
  const {
    type,
    student,
    timeFormatted,
    dateFormatted = getLagosDateString(),
    punctualityStatus = 'on_time',
  } = params;

  const parentLabel = student.parentName?.trim() || 'Parent/Guardian';
  const firstName = student.fullName.trim().split(/\s+/)[0] || student.fullName;
  const cardLabel = student.nfcCardUid || 'Manual Verification';

  if (type === 'sign_in') {
    const statusText =
      punctualityStatus === 'late'
        ? '⚠️ *Status:* Late Arrival'
        : '✅ *Status:* Verified On-Time';

    return (
      `🏫 *Seed of Glory International Schools*\n` +
      `*SmartGate NFC Attendance Alert*\n\n` +
      `Dear *${parentLabel}*,\n\n` +
      `This is to notify you that your child, *${student.fullName}* (${student.className} | ${student.admissionNumber}), has arrived safely and *signed in* at school today.\n\n` +
      `📅 *Date:* ${dateFormatted}\n` +
      `🕒 *Time In:* ${timeFormatted}\n` +
      `${statusText}\n` +
      `💳 *NFC Card UID:* \`${cardLabel}\`\n\n` +
      `_Automated attendance confirmation from Seed of Glory International Schools._`
    );
  }

  return (
    `🏫 *Seed of Glory International Schools*\n` +
    `*SmartGate NFC Departure Alert*\n\n` +
    `Dear *${parentLabel}*,\n\n` +
    `This is to notify you that your child, *${student.fullName}* (${student.className} | ${student.admissionNumber}), has officially *signed out* and departed school today.\n\n` +
    `📅 *Date:* ${dateFormatted}\n` +
    `🕒 *Time Out:* ${timeFormatted}\n` +
    `📍 *Status:* Checked Out / Campus Departure\n` +
    `💳 *NFC Card UID:* \`${cardLabel}\`\n\n` +
    `We wish *${firstName}* a safe journey home!`
  );
}

/**
 * Builds a pre-filled WhatsApp click-to-forward link for a parent's registered number.
 */
export function buildWhatsAppForwardUrl(
  rawPhone: string | null | undefined,
  messageText: string
): string | undefined {
  const normalized = normalizeWhatsAppPhone(rawPhone);
  if (!normalized) return undefined;
  return `https://wa.me/${normalized.waDigits}?text=${encodeURIComponent(
    messageText
  )}`;
}

export interface ForwardWhatsAppResult {
  whatsAppStatus: WhatsAppAlertStatus;
  delivery: WhatsAppDeliveryInfo;
}

/**
 * Sends a WhatsApp notification for a single attendance event using Meta Cloud API (`attendance_alert`).
 */
export async function forwardWhatsAppNotification(params: {
  eventId?: string;
  type: 'sign_in' | 'sign_out';
  student: Student;
  timeFormatted: string;
  dateFormatted?: string;
  punctualityStatus?: 'on_time' | 'late';
}): Promise<ForwardWhatsAppResult> {
  const {
    eventId = crypto.randomUUID(),
    type,
    student,
    timeFormatted,
    dateFormatted,
    punctualityStatus,
  } = params;

  const messageText = buildCustomWhatsAppMessage({
    type,
    student,
    timeFormatted,
    dateFormatted,
    punctualityStatus,
  });

  const normalizedPhone = normalizeWhatsAppPhone(student.parentPhone);
  const recipientName = student.parentName?.trim() || 'Parent/Guardian';

  if (!normalizedPhone) {
    console.log(
        `[WhatsApp][${eventId}] Skipped notification for ${student.fullName}: parent_phone is empty.`
    );
    return {
      whatsAppStatus: 'failed',
      delivery: {
        delivered: false,
        mode: 'no_phone',
        recipientName,
        recipientPhone: '',
        messageText,
        error: 'No registered parent WhatsApp number found for this student.',
      },
    };
  }

  const whatsappUrl = `https://wa.me/${normalizedPhone.waDigits
    }?text=${encodeURIComponent(messageText)}`;

  const templateStatus = type === 'sign_in' ? 'arrived at' : 'left';
  const templateTime = timeFormatted.trim().replace(/^0(?=\d:)/, '');

  // 1. Meta WhatsApp Cloud API (`WHATSAPP_TOKEN`)
  const cloudToken =
    process.env.WHATSAPP_TOKEN?.trim() ||
    process.env.WHATSAPP_CLOUD_ACCESS_TOKEN?.trim();
  const phoneNumberId =
    process.env.WHATSAPP_PHONE_NUMBER_ID?.trim() || '1570491272804793';
  const apiVersion = process.env.WHATSAPP_API_VERSION?.trim() || 'v21.0';

  if (cloudToken) {
    try {
      const response = await fetch(
        `https://graph.facebook.com/${apiVersion}/${phoneNumberId}/messages`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${cloudToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            messaging_product: 'whatsapp',
            to: normalizedPhone.waDigits,
            type: 'template',
            template: {
              name: 'attendance_alert',
              language: { code: 'en_US' },
              components: [
                {
                  type: 'body',
                  parameters: [
                    {
                      type: 'text',
                      parameter_name: 'parent_name',
                      text: recipientName,
                    },
                    {
                      type: 'text',
                      parameter_name: 'student_name',
                      text: student.fullName,
                    },
                    {
                      type: 'text',
                      parameter_name: 'status',
                      text: templateStatus,
                    },
                    {
                      type: 'text',
                      parameter_name: 'time',
                      text: templateTime,
                    },
                  ],
                },
              ],
            },
          }),
          signal: AbortSignal.timeout(8000),
        }
      );

      const rawResponseText = await response.text().catch(() => '');
      let data: {
        messages?: Array<{ id?: string }>;
        error?: { message?: string };
    } = { };
    try {
      data = rawResponseText ? JSON.parse(rawResponseText) : {};
    } catch {
      data = {};
    }

    if (response.ok) {
        console.log(`[WhatsApp][${eventId}] attendance_alert sent successfully:`, {
          eventId,
          to: normalizedPhone.waDigits,
          parentName: recipientName,
          studentName: student.fullName,
          status: templateStatus,
          time: templateTime,
          messageId: data.messages?.[0]?.id,
        });
        return {
          whatsAppStatus: type === 'sign_in' ? 'in_sent' : 'out_sent',
          delivery: {
            delivered: true,
            mode: 'cloud_api',
            recipientName,
            recipientPhone: normalizedPhone.e164,
            messageText,
            whatsappUrl,
            providerMessageId: data.messages?.[0]?.id,
          },
        };
      }

      const errorDetail =
        data.error?.message ||
        rawResponseText ||
        `WhatsApp Cloud API responded with status ${response.status}`;
        console.error(`[WhatsApp][${eventId}] Meta API failure:`, {
          eventId,
          to: normalizedPhone.waDigits,
          httpStatus: response.status,
          metaResponse: data,
          rawResponse: rawResponseText,
        });

        return {
          whatsAppStatus: 'failed',
          delivery: {
            delivered: false,
            mode: 'failed',
            recipientName,
            recipientPhone: normalizedPhone.e164,
            messageText,
            whatsappUrl,
            error: errorDetail,
          },
        };
      } catch (error) {
        const errorMessage =
          error instanceof Error
            ? error.message
            : 'Failed to reach WhatsApp Cloud API';
          console.error(`[WhatsApp][${eventId}] attendance_alert request exception:`, {
            eventId,
            to: normalizedPhone.waDigits,
            error,
          });
          return {
            whatsAppStatus: 'failed',
            delivery: {
              delivered: false,
              mode: 'failed',
              recipientName,
              recipientPhone: normalizedPhone.e164,
              messageText,
              whatsappUrl,
              error: errorMessage,
            },
          };
        }
  } else {
    console.error(
            `[WhatsApp][${eventId}] WHATSAPP_TOKEN is not configured; cannot send WhatsApp message.`
          );
      }

      // 2. Custom WhatsApp Gateway / Webhook (optional if configured)
      const webhookUrl = process.env.WHATSAPP_WEBHOOK_URL?.trim();
      const webhookToken = process.env.WHATSAPP_WEBHOOK_TOKEN?.trim();

      if (webhookUrl) {
        try {
          const headers: Record<string, string> = {
            'Content-Type': 'application/json',
          };
          if (webhookToken) {
            headers.Authorization = `Bearer ${webhookToken}`;
          }

          const response = await fetch(webhookUrl, {
            method: 'POST',
            headers,
            body: JSON.stringify({
              eventId,
              event: type,
              to: normalizedPhone.e164,
              waDigits: normalizedPhone.waDigits,
              recipientName,
              studentName: student.fullName,
              className: student.className,
              admissionNumber: student.admissionNumber,
              time: timeFormatted,
              date: dateFormatted || getLagosDateString(),
              message: messageText,
            }),
            signal: AbortSignal.timeout(8000),
          });

          if (response.ok) {
            console.log(`[WhatsApp][${eventId}] Webhook dispatched successfully:`, {
              eventId,
              to: normalizedPhone.e164,
              event: type,
            });
            return {
              whatsAppStatus: type === 'sign_in' ? 'in_sent' : 'out_sent',
              delivery: {
                delivered: true,
                mode: 'webhook',
                recipientName,
                recipientPhone: normalizedPhone.e164,
                messageText,
                whatsappUrl,
              },
            };
          }

          const webhookBody = await response.text().catch(() => '');
          console.error(`[WhatsApp][${eventId}] Webhook error:`, {
            eventId,
            status: response.status,
            body: webhookBody,
          });
          return {
            whatsAppStatus: 'failed',
            delivery: {
              delivered: false,
              mode: 'failed',
              recipientName,
              recipientPhone: normalizedPhone.e164,
              messageText,
              whatsappUrl,
              error: `WhatsApp webhook responded with status ${response.status}`,
            },
          };
        } catch (error) {
          console.error(`[WhatsApp][${eventId}] Webhook exception:`, {
            eventId,
            error,
          });
          return {
            whatsAppStatus: 'failed',
            delivery: {
              delivered: false,
              mode: 'failed',
              recipientName,
              recipientPhone: normalizedPhone.e164,
              messageText,
              whatsappUrl,
              error:
                error instanceof Error
                  ? error.message
                  : 'Failed to reach WhatsApp webhook',
            },
          };
        }
      }

      // 3. Direct link fallback / unconfigured token state (never mark as sent)
      return {
        whatsAppStatus: 'failed',
        delivery: {
          delivered: false,
          mode: 'wa_link',
          recipientName,
          recipientPhone: normalizedPhone.e164,
          messageText,
          whatsappUrl,
          error: 'WHATSAPP_TOKEN is not configured.',
        },
      };
    }

    /**
     * Shared attendance-event WhatsApp dispatcher used by BOTH NFC scans and manual admin marks.
     * - Uses a unique eventId per attendance event (never "once per student per day")
     * - Guards only against accidental duplicate fires within 3 seconds for the exact same event
     * - Updates DB row safely only if that row still belongs to this eventTimestampRaw (so cleared rows are never overwritten)
     */
    export async function dispatchAttendanceWhatsAppEvent(params: {
      prisma: PrismaClient;
      recordId: string;
      eventId: string;
      eventTimestampRaw: string;
      type: 'sign_in' | 'sign_out';
      student: Student;
      timeFormatted: string;
      dateFormatted: string;
      punctualityStatus?: 'on_time' | 'late';
    }): Promise<ForwardWhatsAppResult | null> {
      const {
        prisma,
        recordId,
        eventId,
        eventTimestampRaw,
        type,
        student,
        timeFormatted,
        dateFormatted,
        punctualityStatus,
      } = params;

      if (isAccidentalDoubleTap(student.id, type)) {
        console.log(
          `[WhatsApp][${eventId}] Suppressed accidental double-fire within 3s for ${student.fullName} (${type}).`
        );
        return null;
      }

      const forwarded = await forwardWhatsAppNotification({
        eventId,
        type,
        student,
        timeFormatted,
        dateFormatted,
        punctualityStatus,
      });

      // Update only if the DB record still belongs to this exact event (not cleared/replaced in the meantime)
      await prisma.attendanceRecord.updateMany({
        where: {
          id: recordId,
          ...(type === 'sign_in'
            ? { timeInRaw: eventTimestampRaw }
            : { timeOutRaw: eventTimestampRaw }),
        },
        data: {
          whatsAppStatus: forwarded.whatsAppStatus,
          ...(forwarded.whatsAppStatus === 'failed' && forwarded.delivery.error
            ? {
              lastMessagePreview: `[WhatsApp Failed] ${forwarded.delivery.error}`,
            }
            : {}),
        },
      });

      return forwarded;
    }
