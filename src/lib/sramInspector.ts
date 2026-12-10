/**
 * Nintendo DS SRAM (.sav / .dsv) inspector for The Sims 2 DS.
 * Inspects save size, occupancy, DeSmuME footer presence, and printable profile strings
 * so players and developers can verify saves before migrating or backing up.
 */

export interface SramInspectionReport {
  byteLength: number;
  format: 'raw-sav' | 'desmume-dsv';
  nonEmptyBytes: number;
  occupancyPercent: number;
  hasSaveData: boolean;
  detectedProfiles: string[];
}

const DESMUME_FOOTER = '|-DESMUME SAVE-|';

export function inspectSramBytes(bytes: Uint8Array): SramInspectionReport {
  const byteLength = bytes.byteLength;
  const tailText =
    byteLength >= 32
      ? new TextDecoder('ascii', { fatal: false }).decode(bytes.subarray(byteLength - 32))
      : '';
  const isDsv = tailText.includes(DESMUME_FOOTER);
  const payloadEnd = isDsv ? Math.max(0, byteLength - 122) : byteLength;

  let nonEmpty = 0;
  for (let i = 0; i < payloadEnd; i++) {
    const b = bytes[i];
    if (b !== 0x00 && b !== 0xff) nonEmpty++;
  }

  // Extract plausible ASCII name/header strings (4..18 chars) from the first 16 KB
  const scanLimit = Math.min(payloadEnd, 16384);
  const found = new Set<string>();
  let run = '';
  for (let i = 0; i < scanLimit; i++) {
    const c = bytes[i];
    if ((c >= 0x41 && c <= 0x5a) || (c >= 0x61 && c <= 0x7a) || c === 0x20 || (c >= 0x30 && c <= 0x39)) {
      run += String.fromCharCode(c);
    } else {
      const trimmed = run.trim();
      if (trimmed.length >= 4 && trimmed.length <= 18 && /[A-Za-z]{3,}/.test(trimmed)) {
        found.add(trimmed);
        if (found.size >= 6) break;
      }
      run = '';
    }
  }

  const occupancyPercent =
    payloadEnd > 0 ? Math.round((nonEmpty / payloadEnd) * 1000) / 10 : 0;

  return {
    byteLength,
    format: isDsv ? 'desmume-dsv' : 'raw-sav',
    nonEmptyBytes: nonEmpty,
    occupancyPercent,
    hasSaveData: nonEmpty >= 64,
    detectedProfiles: Array.from(found),
  };
}
