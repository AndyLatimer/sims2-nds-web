import type {
  LocalRomSummary,
  SaveSlotMeta,
  SaveSlotRecord,
  SlotId,
  SramRecord,
} from '../types';
import { bytesToBase64 } from './backup';
import {
  listSlots,
  loadSlot,
  loadSram,
  saveSlot,
  saveSram,
} from './storage';

interface DiskGameIndex {
  sramMeta: { updatedAt: number; byteLength: number } | null;
  slots: SaveSlotMeta[];
}

export async function checkLocalDiskAvailable(): Promise<boolean> {
  if (typeof window !== 'undefined') {
    const host = window.location.hostname;
    if (
      host.endsWith('.github.io') ||
      host.endsWith('.pages.dev') ||
      host.endsWith('.netlify.app') ||
      host.endsWith('.vercel.app')
    ) {
      return false;
    }
  }
  try {
    const res = await fetch('/api/health', { cache: 'no-store' });
    if (!res.ok) return false;
    const contentType = res.headers.get('content-type') ?? '';
    if (!contentType.includes('application/json')) return false;
    const data = (await res.json()) as { ok?: boolean; mode?: string };
    return Boolean(data.ok && data.mode === 'local-disk');
  } catch {
    return false;
  }
}

export async function listLocalRoms(): Promise<LocalRomSummary[]> {
  try {
    const res = await fetch('/api/roms', { cache: 'no-store' });
    if (!res.ok) return [];
    const data = (await res.json()) as LocalRomSummary[];
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

export async function fetchLocalRom(name: string): Promise<ArrayBuffer> {
  const res = await fetch(`/api/roms/${encodeURIComponent(name)}`, {
    cache: 'no-store',
  });
  if (!res.ok) {
    throw new Error(`No se pudo cargar la ROM local "${name}"`);
  }
  return res.arrayBuffer();
}

export async function pushSramToDisk(
  gameKey: string,
  data: Uint8Array,
  updatedAt: number,
): Promise<boolean> {
  try {
    const copy = new Uint8Array(data.byteLength);
    copy.set(data);
    const res = await fetch(`/api/saves/${encodeURIComponent(gameKey)}/sram`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/octet-stream',
        'X-Updated-At': String(updatedAt),
      },
      body: copy.buffer,
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function pushSlotToDisk(
  gameKey: string,
  slot: SaveSlotRecord,
): Promise<boolean> {
  try {
    const res = await fetch(
      `/api/saves/${encodeURIComponent(gameKey)}/slots/${encodeURIComponent(slot.slotId)}`,
      {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          label: slot.label,
          updatedAt: slot.updatedAt,
          stateBase64: bytesToBase64(slot.data),
          screenshotDataUrl: slot.screenshotDataUrl,
        }),
      },
    );
    return res.ok;
  } catch {
    return false;
  }
}

export async function deleteSlotFromDisk(
  gameKey: string,
  slotId: SlotId,
): Promise<boolean> {
  try {
    const res = await fetch(
      `/api/saves/${encodeURIComponent(gameKey)}/slots/${encodeURIComponent(slotId)}`,
      { method: 'DELETE' },
    );
    return res.ok;
  } catch {
    return false;
  }
}

export async function syncOnGameLoad(
  gameKey: string,
  localDiskAvailable: boolean,
): Promise<{ sram: SramRecord | null; slots: SaveSlotRecord[] }> {
  let localSram = await loadSram(gameKey);
  let localSlots = await listSlots(gameKey);

  if (!localDiskAvailable) {
    return { sram: localSram, slots: localSlots };
  }

  try {
    const indexRes = await fetch(`/api/saves/${encodeURIComponent(gameKey)}`, {
      cache: 'no-store',
    });
    if (!indexRes.ok) {
      return { sram: localSram, slots: localSlots };
    }
    const diskIndex = (await indexRes.json()) as DiskGameIndex;

    // 1. Reconcile SRAM
    const diskSramMeta = diskIndex.sramMeta;
    if (diskSramMeta && (!localSram || diskSramMeta.updatedAt > localSram.updatedAt)) {
      const sramRes = await fetch(
        `/api/saves/${encodeURIComponent(gameKey)}/sram`,
        { cache: 'no-store' },
      );
      if (sramRes.ok) {
        const buf = new Uint8Array(await sramRes.arrayBuffer());
        const record: SramRecord = {
          gameKey,
          data: buf,
          updatedAt: diskSramMeta.updatedAt,
          byteLength: buf.byteLength,
        };
        await saveSram(record);
        localSram = record;
      }
    } else if (
      localSram &&
      (!diskSramMeta || localSram.updatedAt > diskSramMeta.updatedAt)
    ) {
      await pushSramToDisk(gameKey, localSram.data, localSram.updatedAt);
    }

    // 2. Reconcile Save Slots
    const localSlotMap = new Map<string, SaveSlotRecord>();
    for (const s of localSlots) {
      localSlotMap.set(s.slotId, s);
    }

    const diskSlotMap = new Map<string, SaveSlotMeta>();
    for (const ds of diskIndex.slots ?? []) {
      diskSlotMap.set(ds.slotId, ds);
    }

    for (const [slotId, diskMeta] of diskSlotMap.entries()) {
      const localMatch = localSlotMap.get(slotId);
      if (!localMatch || diskMeta.updatedAt > localMatch.updatedAt) {
        const stateRes = await fetch(
          `/api/saves/${encodeURIComponent(gameKey)}/slots/${encodeURIComponent(slotId)}`,
          { cache: 'no-store' },
        );
        if (stateRes.ok) {
          const stateBytes = new Uint8Array(await stateRes.arrayBuffer());
          const saved = await saveSlot(
            gameKey,
            slotId as SlotId,
            diskMeta.label,
            stateBytes,
            diskMeta.updatedAt,
            diskMeta.screenshotDataUrl,
          );
          localSlotMap.set(slotId, saved);
        }
      }
    }

    for (const [slotId, localSlot] of localSlotMap.entries()) {
      const diskMatch = diskSlotMap.get(slotId);
      if (!diskMatch || localSlot.updatedAt > diskMatch.updatedAt) {
        const fullLocal = await loadSlot(gameKey, slotId as SlotId);
        if (fullLocal) {
          await pushSlotToDisk(gameKey, fullLocal);
        }
      }
    }

    localSlots = Array.from(localSlotMap.values()).sort((a, b) =>
      a.slotId.localeCompare(b.slotId),
    );
  } catch {
    // Non-fatal: IndexedDB remains authoritative if disk sync fails
  }

  return { sram: localSram, slots: localSlots };
}
