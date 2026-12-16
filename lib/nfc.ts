import { generateRandomNfcUid } from '@/lib/mock-data';

export interface WebNfcTagReadPayload {
  matricNumber?: string;
  cardUid?: string;
  rawRecords: string[];
  source: 'hardware' | 'fallback';
}

export interface StartWebNfcScanOptions {
  signal?: AbortSignal;
  continuous?: boolean;
  onStatus?: (message: string) => void;
  onUidCaptured?: (uid: string, source: 'hardware' | 'fallback') => void;
  onTagRead?: (payload: WebNfcTagReadPayload) => void;
  onError?: (message: string) => void;
}

interface WebNfcRecordLike {
  recordType?: string;
  mediaType?: string;
  encoding?: string;
  lang?: string;
  data?: ArrayBuffer | DataView;
}

interface WebNfcReadingEventLike {
  serialNumber?: string;
  message?: {
    records?: WebNfcRecordLike[];
  };
}

interface WebNfcReaderLike {
  scan: (options?: { signal?: AbortSignal }) => Promise<void>;
  onreading: ((event: WebNfcReadingEventLike) => void) | null;
  onreadingerror: (() => void) | null;
}

export function formatNfcSerial(serialNumber: string): string {
  const clean = serialNumber.replace(/[^a-zA-Z0-9]/g, '');
  if (!clean) return '';
  const chunks: string[] = [];
  for (let i = 0; i < clean.length; i += 2) {
    chunks.push(clean.slice(i, i + 2).toUpperCase());
  }
  return chunks.join(':');
}

export function isWebNfcSupported(): boolean {
  return typeof window !== 'undefined' && 'NDEFReader' in window;
}

function decodeNdefRecord(record: WebNfcRecordLike): string | null {
  if (!record.data) return null;

  try {
    const view =
      record.data instanceof DataView
        ? new Uint8Array(record.data.buffer, record.data.byteOffset, record.data.byteLength)
        : new Uint8Array(record.data);

    if (view.byteLength === 0) return null;

    const encoding = record.encoding || 'utf-8';
    const rawText = new TextDecoder(encoding).decode(view).replace(/\0/g, '').trim();
    if (!rawText) return null;

    // If a URL NDEF record contains a matric query param (e.g. ?matric=SGIS/2026/0001), extract it
    if (record.recordType === 'url') {
      try {
        const parsedUrl = new URL(rawText);
        const paramMatric =
          parsedUrl.searchParams.get('matric') ||
          parsedUrl.searchParams.get('admission') ||
          parsedUrl.searchParams.get('id');
        if (paramMatric) return paramMatric.trim();
      } catch {
        // Fall through to rawText if not a full URL
      }
    }

    return rawText;
  } catch {
    return null;
  }
}

function extractMatricFromRecords(records: WebNfcRecordLike[] | undefined): {
  matricNumber?: string;
  rawRecords: string[];
} {
  if (!records || records.length === 0) {
    return { rawRecords: [] };
  }

  const rawRecords: string[] = [];
  for (const record of records) {
    const decoded = decodeNdefRecord(record);
    if (decoded) {
      rawRecords.push(decoded);
    }
  }

  // Prefer a value that looks like a school matric/admission number (e.g., SGIS/2026/0001), else first text payload
  const matricCandidate =
    rawRecords.find((text) => /[A-Za-z0-9]+\/[0-9]{4}\/[0-9]+/i.test(text)) ||
    rawRecords.find((text) => /^(text|url|application\/json)?/i.test(text) && text.length > 0);

  let matricNumber = matricCandidate?.trim();

  // Handle optional JSON payload stored on tag, e.g. {"matric":"SGIS/2026/0001"}
  if (matricNumber && matricNumber.startsWith('{') && matricNumber.endsWith('}')) {
    try {
      const parsed = JSON.parse(matricNumber) as {
        matric?: string;
        matricNumber?: string;
        admissionNumber?: string;
        admissionNo?: string;
      };
      const fromJson =
        parsed.matricNumber || parsed.matric || parsed.admissionNumber || parsed.admissionNo;
      if (fromJson) {
        matricNumber = String(fromJson).trim();
      }
    } catch {
      // Leave original text as-is
    }
  }

  return {
    matricNumber: matricNumber || undefined,
    rawRecords,
  };
}

export async function startWebNfcScan(options: StartWebNfcScanOptions): Promise<void> {
  const { signal, continuous = false, onStatus, onUidCaptured, onTagRead, onError } = options;

  if (typeof window !== 'undefined' && 'NDEFReader' in window) {
    const internalAbort = new AbortController();
    const combinedSignal =
      signal && typeof AbortSignal.any === 'function'
        ? AbortSignal.any([signal, internalAbort.signal])
        : signal ?? internalAbort.signal;

    if (signal) {
      signal.addEventListener('abort', () => internalAbort.abort(), { once: true });
    }

    try {
      onStatus?.('Hold NFC card firmly against the back of your phone...');
      const NDEFReaderClass = (
        window as unknown as {
          NDEFReader: new () => WebNfcReaderLike;
        }
      ).NDEFReader;

      const ndef = new NDEFReaderClass();
      await ndef.scan({ signal: combinedSignal });

      ndef.onreading = (event: WebNfcReadingEventLike) => {
        const formattedUid = event.serialNumber ? formatNfcSerial(event.serialNumber) : undefined;
        const { matricNumber, rawRecords } = extractMatricFromRecords(event.message?.records);

        if (!formattedUid && !matricNumber) {
          onError?.('NFC card detected, but no readable data or UID was found. Tap again.');
          return;
        }

        onTagRead?.({
          matricNumber,
          cardUid: formattedUid,
          rawRecords,
          source: 'hardware',
        });

        if (formattedUid || matricNumber) {
          onUidCaptured?.(formattedUid || matricNumber || '', 'hardware');
        }

        if (!continuous) {
          internalAbort.abort();
        }
      };

      ndef.onreadingerror = () => {
        onError?.('Could not read NFC tag. Hold the card steady behind the device.');
      };
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        return;
      }
      const message =
        error instanceof Error
          ? error.message
          : 'NFC permission denied or hardware unavailable.';
      onError?.(`Web NFC failed: ${message}`);
    }
    return;
  }

  // Fallback UID generator for desktop browsers without Web NFC hardware
  if (!continuous) {
    onStatus?.('Generating simulated NFC UID for desktop preview...');
    const timer = window.setTimeout(() => {
      if (signal?.aborted) return;
      const uid = generateRandomNfcUid();
      onTagRead?.({
        cardUid: uid,
        rawRecords: [],
        source: 'fallback',
      });
      onUidCaptured?.(uid, 'fallback');
    }, 550);

    signal?.addEventListener(
      'abort',
      () => {
        window.clearTimeout(timer);
      },
      { once: true }
    );
  } else {
    onError?.('Web NFC is only supported on Android Chrome over HTTPS.');
  }
}
