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

/**
 * Normalizes Nigerian or international phone inputs into E.164 and wa.me digits.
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

  return `${map.day || '01'}/${map.month || '01'}/${
    map.year || dateObj.getUTCFullYear()
  }`;
}

/**
 * Builds the customized WhatsApp message for Seed of Glory International Schools.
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
 * Forwards a customized attendance alert to the parent's registered WhatsApp number.
 * Supports:
 * 1) Meta WhatsApp Cloud API (`WHATSAPP_CLOUD_ACCESS_TOKEN` + `WHATSAPP_PHONE_NUMBER_ID`)
 * 2) Custom WhatsApp Gateway Webhook (`WHATSAPP_WEBHOOK_URL` + optional `WHATSAPP_WEBHOOK_TOKEN`)
 * 3) Pre-filled `wa.me` forwarding link fallback when API credentials are not set.
 */
export async function forwardWhatsAppNotification(params: {
  type: 'sign_in' | 'sign_out';
  student: Student;
  timeFormatted: string;
  dateFormatted?: string;
  punctualityStatus?: 'on_time' | 'late';
}): Promise<ForwardWhatsAppResult> {
  const { type, student, timeFormatted, dateFormatted, punctualityStatus } = params;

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
      `[WhatsApp] Skipped notification for ${student.fullName}: parent_phone is empty.`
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

  const whatsappUrl = `https://wa.me/${
    normalizedPhone.waDigits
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

      const data = (await response.json().catch(() => ({}))) as {
        messages?: Array<{ id?: string }>;
        error?: { message?: string };
      };

      if (response.ok) {
        console.log('[WhatsApp] attendance_alert sent successfully:', {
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
        `WhatsApp Cloud API responded with status ${response.status}`;
      console.log('[WhatsApp] attendance_alert API error:', {
        to: normalizedPhone.waDigits,
        statusCode: response.status,
        error: errorDetail,
        response: data,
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
      console.log('[WhatsApp] attendance_alert request failed:', {
        to: normalizedPhone.waDigits,
        error: errorMessage,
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
    console.log(
      '[WhatsApp] WHATSAPP_TOKEN is not configured; skipping Meta Cloud API send.'
    );
  }

  // 2. Custom WhatsApp Gateway / Webhook (Termii, UltraMsg, Twilio bridge, n8n, etc.)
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

  // 3. Direct WhatsApp link fallback when server API credentials are not configured yet
  return {
    whatsAppStatus: 'pending',
    delivery: {
      delivered: false,
      mode: 'wa_link',
      recipientName,
      recipientPhone: normalizedPhone.e164,
      messageText,
      whatsappUrl,
    },
  };
}
