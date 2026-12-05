import type {
  ActiveRomRecord,
  BiosFileRecord,
  BiosKind,
  SaveSlotRecord,
  SlotId,
  SramRecord,
  UserSettings,
} from '../types';

const DB_NAME = 'sims2-nds-web-db';
const DB_VERSION = 1;

const STORE_ROMS = 'roms';
const STORE_BIOS = 'bios';
const STORE_SRAM = 'sram';
const STORE_SLOTS = 'slots';
const STORE_SETTINGS = 'settings';

export function getDefaultSettings(): UserSettings {
  const hasWindow = typeof window !== 'undefined';
  const coarse =
    hasWindow && typeof window.matchMedia === 'function'
      ? window.matchMedia('(pointer: coarse)').matches
      : false;
  const wideScreen = hasWindow ? window.innerWidth >= 900 : true;
  const mobile = coarse || !wideScreen;
  return {
    core: 'desmume',
    // En móvil, pantallas apiladas (como una DS real) dejan sitio al mando táctil
    layout: mobile ? 'top/bottom' : 'hybrid/top',
    pointerType: 'touch',
    micMode: 'internal',
    internalResolution: '256x192',
    volume: 0.85,
    muted: false,
    autoSaveIntervalSec: 15,
    showHudHints: !mobile,
    touchControls: 'auto',
    controlsScale: 'm',
    controlsOpacity: 0.9,
    haptics: true,
    // Saltar 1 fotograma en móvil mejora mucho la fluidez del 3D en WebAssembly
    frameskip: coarse ? '1' : '0',
  };
}

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_ROMS)) {
        db.createObjectStore(STORE_ROMS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_BIOS)) {
        db.createObjectStore(STORE_BIOS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_SRAM)) {
        db.createObjectStore(STORE_SRAM, { keyPath: 'gameKey' });
      }
      if (!db.objectStoreNames.contains(STORE_SLOTS)) {
        const slots = db.createObjectStore(STORE_SLOTS, { keyPath: 'id' });
        slots.createIndex('byGameKey', 'gameKey', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_SETTINGS)) {
        db.createObjectStore(STORE_SETTINGS, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('No se pudo abrir IndexedDB'));
  });
  return dbPromise;
}

function runTx<T>(
  storeName: string,
  mode: IDBTransactionMode,
  fn: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  return openDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction(storeName, mode);
        const store = tx.objectStore(storeName);
        const req = fn(store);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error ?? new Error('Error en IndexedDB'));
      }),
  );
}

export async function saveActiveRom(record: ActiveRomRecord): Promise<void> {
  await runTx(STORE_ROMS, 'readwrite', (store) => store.put(record));
}

export async function loadActiveRom(): Promise<ActiveRomRecord | null> {
  const result = await runTx<ActiveRomRecord | undefined>(
    STORE_ROMS,
    'readonly',
    (store) => store.get('active-rom'),
  );
  return result ?? null;
}

export async function clearActiveRom(): Promise<void> {
  await runTx(STORE_ROMS, 'readwrite', (store) => store.delete('active-rom'));
}

export async function saveBiosFile(record: BiosFileRecord): Promise<void> {
  await runTx(STORE_BIOS, 'readwrite', (store) => store.put(record));
}

export async function clearBiosFile(id: BiosKind): Promise<void> {
  await runTx(STORE_BIOS, 'readwrite', (store) => store.delete(id));
}

export async function loadAllBios(): Promise<Partial<Record<BiosKind, BiosFileRecord>>> {
  const list = await runTx<BiosFileRecord[]>(STORE_BIOS, 'readonly', (store) =>
    store.getAll(),
  );
  const map: Partial<Record<BiosKind, BiosFileRecord>> = {};
  for (const item of list) {
    map[item.id] = item;
  }
  return map;
}

export async function saveSram(record: SramRecord): Promise<void> {
  await runTx(STORE_SRAM, 'readwrite', (store) => store.put(record));
}

export async function loadSram(gameKey: string): Promise<SramRecord | null> {
  const result = await runTx<SramRecord | undefined>(STORE_SRAM, 'readonly', (store) =>
    store.get(gameKey),
  );
  return result ?? null;
}

export function makeSlotPrimaryKey(gameKey: string, slotId: SlotId): string {
  return `${gameKey}:${slotId}`;
}

export async function saveSlot(
  gameKey: string,
  slotId: SlotId,
  label: string,
  data: Uint8Array,
  updatedAt: number,
  screenshotDataUrl?: string,
): Promise<SaveSlotRecord> {
  const record: SaveSlotRecord = {
    id: makeSlotPrimaryKey(gameKey, slotId),
    gameKey,
    slotId,
    label,
    updatedAt,
    byteLength: data.byteLength,
    screenshotDataUrl,
    data,
  };
  await runTx(STORE_SLOTS, 'readwrite', (store) => store.put(record));
  return record;
}

export async function loadSlot(
  gameKey: string,
  slotId: SlotId,
): Promise<SaveSlotRecord | null> {
  const result = await runTx<SaveSlotRecord | undefined>(
    STORE_SLOTS,
    'readonly',
    (store) => store.get(makeSlotPrimaryKey(gameKey, slotId)),
  );
  return result ?? null;
}

export async function listSlots(gameKey: string): Promise<SaveSlotRecord[]> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_SLOTS, 'readonly');
    const store = tx.objectStore(STORE_SLOTS);
    const index = store.index('byGameKey');
    const req = index.getAll(IDBKeyRange.only(gameKey));
    req.onsuccess = () => {
      const items = (req.result as SaveSlotRecord[]) ?? [];
      items.sort((a, b) => a.slotId.localeCompare(b.slotId));
      resolve(items);
    };
    req.onerror = () => reject(req.error ?? new Error('No se pudieron listar las ranuras'));
  });
}

export async function deleteSlot(gameKey: string, slotId: SlotId): Promise<void> {
  await runTx(STORE_SLOTS, 'readwrite', (store) =>
    store.delete(makeSlotPrimaryKey(gameKey, slotId)),
  );
}

interface StoredSettingsRecord extends UserSettings {
  id: 'prefs';
}

export async function saveSettings(settings: UserSettings): Promise<void> {
  const payload: StoredSettingsRecord = { id: 'prefs', ...settings };
  await runTx(STORE_SETTINGS, 'readwrite', (store) => store.put(payload));
}

export async function loadSettings(): Promise<UserSettings> {
  const defaults = getDefaultSettings();
  try {
    const stored = await runTx<StoredSettingsRecord | undefined>(
      STORE_SETTINGS,
      'readonly',
      (store) => store.get('prefs'),
    );
    if (!stored) return defaults;
    return {
      ...defaults,
      ...stored,
    };
  } catch {
    return defaults;
  }
}
