import { describe, expect, it } from 'vitest';
import {
  base64ToBytes,
  bytesToBase64,
  normalizeImportedSram,
  parseFullBackup,
  serializeFullBackup,
} from '../backup';

describe('backup helpers', () => {
  it('round-trips large binary payloads via chunked base64 without stack overflow', () => {
    const payload = new Uint8Array(128 * 1024);
    for (let i = 0; i < payload.length; i++) {
      payload[i] = (i * 31) & 0xff;
    }
    const encoded = bytesToBase64(payload);
    const decoded = base64ToBytes(encoded);
    expect(decoded.byteLength).toBe(payload.byteLength);
    expect(decoded[0]).toBe(payload[0]);
    expect(decoded[12345]).toBe(payload[12345]);
    expect(decoded[payload.length - 1]).toBe(payload[payload.length - 1]);
  });

  it('strips DeSmuME 122-byte footer from .dsv saves while keeping raw .sav untouched', () => {
    const rawSram = new Uint8Array(8192);
    rawSram.fill(0x5a);

    const untouched = normalizeImportedSram(rawSram, 'sims2.sav');
    expect(untouched.byteLength).toBe(8192);
    expect(untouched[100]).toBe(0x5a);

    const footer = new Uint8Array(122);
    const magic = new TextEncoder().encode('|-DESMUME SAVE-|');
    footer.set(magic, 122 - magic.length);

    const dsv = new Uint8Array(rawSram.byteLength + footer.byteLength);
    dsv.set(rawSram, 0);
    dsv.set(footer, rawSram.byteLength);

    const normalized = normalizeImportedSram(dsv, 'sims2.dsv');
    expect(normalized.byteLength).toBe(8192);
    expect(normalized[8191]).toBe(0x5a);
  });

  it('serializes and parses a full JSON backup preserving SRAM and slots', () => {
    const sramData = new Uint8Array([1, 2, 3, 4, 5]);
    const slotData = new Uint8Array([9, 8, 7, 6]);
    const json = serializeFullBackup(
      'AS2P_1234567890abcdef',
      {
        gameKey: 'AS2P_1234567890abcdef',
        data: sramData,
        updatedAt: 1700000000000,
        byteLength: sramData.byteLength,
      },
      [
        {
          id: 'AS2P_1234567890abcdef:1',
          gameKey: 'AS2P_1234567890abcdef',
          slotId: '1',
          label: 'Día 1 · Recepción',
          updatedAt: 1700000001000,
          byteLength: slotData.byteLength,
          screenshotDataUrl: 'data:image/png;base64,AA==',
          data: slotData,
        },
      ],
    );

    const parsed = parseFullBackup(json);
    expect(parsed.gameKey).toBe('AS2P_1234567890abcdef');
    expect(Array.from(parsed.sram!.data)).toEqual([1, 2, 3, 4, 5]);
    expect(parsed.slots).toHaveLength(1);
    expect(parsed.slots[0].label).toBe('Día 1 · Recepción');
    expect(Array.from(parsed.slots[0].data)).toEqual([9, 8, 7, 6]);
  });
});
