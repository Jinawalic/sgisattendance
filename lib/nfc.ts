import { generateRandomNfcUid } from '@/lib/mock-data';

export interface NdefReadingEvent {
  serialNumber?: string;
  message?: {
    records?: Array<{
      recordType?: string;
      data?: DataView;
    }>;
  };
}

export interface NdefReaderInstance {
  scan: (options?: { signal?: AbortSignal }) => Promise<void>;
  addEventListener: (
    type: 'reading' | 'readingerror',
    listener: (event: NdefReadingEvent) => void,
    options?: { signal?: AbortSignal }
  ) => void;
}

/**
 * Formats a raw Web NFC serialNumber (e.g. "04:a2:8f:b1:9c:3e:80" or "04a28fb19c3e80")
 * into uppercase colon-separated hex bytes (e.g. "04:A2:8F:B1:9C:3E:80").
 */
export function formatNfcSerial(rawSerial: string): string {
  const cleanHex = rawSerial.replace(/[^a-fA-F0-9]/g, '').toUpperCase();
  if (!cleanHex) {
    return rawSerial.trim().toUpperCase();
  }
  const pairs: string[] = [];
  for (let i = 0; i < cleanHex.length; i += 2) {
    pairs.push(cleanHex.slice(i, i + 2));
  }
  return pairs.join(':');
}

export function isWebNfcSupported(): boolean {
  return typeof window !== 'undefined' && 'NDEFReader' in window;
}

interface StartWebNfcScanOptions {
  signal: AbortSignal;
  onStatus: (message: string) => void;
  onUidCaptured: (uid: string, source: 'hardware' | 'fallback') => void;
  onError: (message: string) => void;
}

/**
 * Starts a Web NFC scan session on supported Android Chrome devices.
 * Falls back cleanly on desktop browsers without Web NFC hardware.
 */
export async function startWebNfcScan({
  signal,
  onStatus,
  onUidCaptured,
  onError,
}: StartWebNfcScanOptions): Promise<void> {
  if (!isWebNfcSupported()) {
    onStatus('Desktop browser detected — generating demo NFC UID...');
    const timer = setTimeout(() => {
      if (!signal.aborted) {
        const uid = generateRandomNfcUid();
        onUidCaptured(uid, 'fallback');
      }
    }, 450);

    signal.addEventListener('abort', () => clearTimeout(timer), { once: true });
    return;
  }

  try {
    const NDEFReaderCtor = (
      window as unknown as { NDEFReader: new () => NdefReaderInstance }
    ).NDEFReader;
    const ndef = new NDEFReaderCtor();

    ndef.addEventListener(
      'reading',
      (event: NdefReadingEvent) => {
        if (signal.aborted) return;

        let extractedUid = '';
        if (event.serialNumber && event.serialNumber.trim()) {
          extractedUid = formatNfcSerial(event.serialNumber);
        } else if (event.message?.records?.length) {
          // Fallback to first text record if serialNumber is omitted by reader
          const textRecord = event.message.records.find(
            (r) => r.recordType === 'text' && r.data
          );
          if (textRecord?.data) {
            const decoder = new TextDecoder();
            extractedUid = decoder.decode(textRecord.data).trim().toUpperCase();
          }
        }

        if (extractedUid) {
          onUidCaptured(extractedUid, 'hardware');
        } else {
          onError('NFC tag detected, but no UID was readable. Hold card steady and try again.');
        }
      },
      { signal }
    );

    ndef.addEventListener(
      'readingerror',
      () => {
        if (!signal.aborted) {
          onError('Could not read NFC card. Hold the card flat against the back of the phone.');
        }
      },
      { signal }
    );

    onStatus('Hold the NFC card close to the back of your phone...');
    await ndef.scan({ signal });
  } catch (err: unknown) {
    if (signal.aborted) return;
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.toLowerCase().includes('permission') || msg.toLowerCase().includes('notallowed')) {
      onError('NFC permission denied. Allow NFC access in Chrome and try again.');
    } else if (msg.toLowerCase().includes('notsupported') || msg.toLowerCase().includes('adapter')) {
      onError('Phone NFC is turned off or unsupported. Turn on NFC in Android settings and retry.');
    } else {
      onError(`Unable to start NFC scanner: ${msg}`);
    }
  }
}
