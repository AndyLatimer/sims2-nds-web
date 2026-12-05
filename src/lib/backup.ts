import type {
  SaveSlotRecord,
  SlotId,
  SramRecord,
  UserSettings,
} from '../types';

const DESMUME_FOOTER_MAGIC = '|-DESMUME SAVE-|';
const CHUNK_SIZE = 0x8000; // 32 KB chunks avoid call-stack limits

export function bytesToBase64(bytes: Uint8Array): string {
  if (bytes.byteLength === 0) return '';
  let binary = '';
  for (let offset = 0; offset < bytes.byteLength; offset += CHUNK_SIZE) {
    const slice = bytes.subarray(
      offset,
      Math.min(offset + CHUNK_SIZE, bytes.byteLength),
    );
    binary += String.fromCharCode.apply(null, Array.from(slice));
  }
  return btoa(binary);
}

export function base64ToBytes(base64: string): Uint8Array {
  if (!base64) return new Uint8Array(0);
  const binary = atob(base64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

/**
 * Desktop DeSmuME `.dsv` saves append a 122-byte footer ending with `|-DESMUME SAVE-|`.
 * Strip that footer if detected so the raw SRAM payload loads cleanly into EmulatorJS.
 */
export function normalizeImportedSram(
  bytes: Uint8Array,
  filename: string,
): Uint8Array {
  const magicBytes = new TextEncoder().encode(DESMUME_FOOTER_MAGIC);
  if (bytes.byteLength > magicBytes.byteLength) {
    const tailOffset = bytes.byteLength - magicBytes.byteLength;
    let matchesMagic = true;
    for (let i = 0; i < magicBytes.byteLength; i++) {
      if (bytes[tailOffset + i] !== magicBytes[i]) {
        matchesMagic = false;
        break;
      }
    }
    if (matchesMagic) {
      // Standard DeSmuME footer is 122 bytes, leaving power-of-two raw SRAM
      if (bytes.byteLength > 122) {
        const candidateLength = bytes.byteLength - 122;
        if ((candidateLength & (candidateLength - 1)) === 0 || candidateLength >= 512) {
          return bytes.slice(0, candidateLength);
        }
      }
      // Fallback: find nearest power-of-two boundary before footer
      const lowerExt = filename.toLowerCase();
      if (lowerExt.endsWith('.dsv')) {
        let size = 512;
        while (size * 2 < tailOffset) size *= 2;
        return bytes.slice(0, size);
      }
    }
  }
  return bytes;
}

function triggerDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportSramFile(bytes: Uint8Array, label: string): void {
  const safeName = label.replace(/[^a-zA-Z0-9_-]/g, '_');
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  triggerDownload(
    new Blob([copy.buffer], { type: 'application/octet-stream' }),
    `${safeName}.sav`,
  );
}

export function exportStateFile(bytes: Uint8Array, slotName: string): void {
  const safeName = slotName.replace(/[^a-zA-Z0-9_-]/g, '_');
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  triggerDownload(
    new Blob([copy.buffer], { type: 'application/octet-stream' }),
    `${safeName}.state`,
  );
}

export interface FullBackupPayload {
  version: 1;
  app: 'sims2-nds-web';
  exportedAt: number;
  gameKey: string;
  sram: {
    updatedAt: number;
    dataBase64: string;
  } | null;
  slots: Array<{
    slotId: SlotId;
    label: string;
    updatedAt: number;
    screenshotDataUrl?: string;
    dataBase64: string;
  }>;
  settings?: Partial<UserSettings>;
}

export function serializeFullBackup(
  gameKey: string,
  sram: SramRecord | null,
  slots: SaveSlotRecord[],
  settings?: UserSettings,
): string {
  const payload: FullBackupPayload = {
    version: 1,
    app: 'sims2-nds-web',
    exportedAt: Date.now(),
    gameKey,
    sram: sram
      ? {
          updatedAt: sram.updatedAt,
          dataBase64: bytesToBase64(sram.data),
        }
      : null,
    slots: slots.map((slot) => ({
      slotId: slot.slotId,
      label: slot.label,
      updatedAt: slot.updatedAt,
      screenshotDataUrl: slot.screenshotDataUrl,
      dataBase64: bytesToBase64(slot.data),
    })),
    settings,
  };
  return JSON.stringify(payload, null, 2);
}

export function exportFullBackup(
  gameKey: string,
  sram: SramRecord | null,
  slots: SaveSlotRecord[],
  settings?: UserSettings,
): void {
  const json = serializeFullBackup(gameKey, sram, slots, settings);
  const dateTag = new Date().toISOString().slice(0, 10);
  triggerDownload(
    new Blob([json], { type: 'application/json;charset=utf-8' }),
    `sims2-nds-backup-${dateTag}.json`,
  );
}

export function parseFullBackup(jsonText: string): {
  gameKey: string;
  sram: SramRecord | null;
  slots: SaveSlotRecord[];
  settings?: Partial<UserSettings>;
} {
  const parsed = JSON.parse(jsonText) as Partial<FullBackupPayload>;
  if (parsed.app !== 'sims2-nds-web' || parsed.version !== 1 || !parsed.gameKey) {
    throw new Error('El archivo no es una copia de seguridad válida de Los Sims 2 NDS.');
  }
  const sramBytes = parsed.sram ? base64ToBytes(parsed.sram.dataBase64) : null;
  const sram: SramRecord | null =
    parsed.sram && sramBytes
      ? {
          gameKey: parsed.gameKey,
          data: sramBytes,
          updatedAt: parsed.sram.updatedAt,
          byteLength: sramBytes.byteLength,
        }
      : null;

  const slots: SaveSlotRecord[] = (parsed.slots ?? []).map((item) => {
    const data = base64ToBytes(item.dataBase64);
    return {
      id: `${parsed.gameKey}:${item.slotId}`,
      gameKey: parsed.gameKey!,
      slotId: item.slotId,
      label: item.label,
      updatedAt: item.updatedAt,
      byteLength: data.byteLength,
      screenshotDataUrl: item.screenshotDataUrl,
      data,
    };
  });

  return {
    gameKey: parsed.gameKey,
    sram,
    slots,
    settings: parsed.settings,
  };
}
