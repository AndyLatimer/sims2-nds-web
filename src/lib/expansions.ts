import { applyBpsPatch, crc32 } from './bps';

export interface ExpansionPackSummary {
  id: string;
  name: string;
  category: string;
  description: string;
  version: string;
  highlights: string[];
}

export interface ExpandedLocationEntry {
  id: number;
  sym: string;
  name: string;
  price: number;
  score: number;
}

export interface ExpandedArcadeEntry {
  prop: number;
  name: string;
  code_bytes: number;
  sprites: number;
}

export interface ExpansionManifest {
  edition: string;
  version: string;
  patchFile: string;
  patchBytes: number;
  patchSha1: string;
  baseRom: {
    gameCode: string;
    region: string;
    sha1: string;
    crc32: string;
  };
  stats: {
    packs: number;
    newLocations: number;
    modifiedLocations: number;
    newConversations: number;
    newMessages: number;
    newStrings: number;
    arcadeGames: number;
    furnitureEdits: number;
  };
  packs: ExpansionPackSummary[];
  locations: ExpandedLocationEntry[];
  arcadeGames: ExpandedArcadeEntry[];
  symbols?: {
    locations?: Record<string, number>;
    flags?: Record<string, number>;
  };
}

export const ORIGINAL_LOCATIONS_ES: Array<{ id: number; name: string }> = [
  { id: 0, name: 'Laboratorio (Gov Lab)' },
  { id: 1, name: 'Galería de arte' },
  { id: 2, name: 'Atrio del hotel' },
  { id: 3, name: 'Sótano' },
  { id: 4, name: 'Casino Los Doses' },
  { id: 5, name: 'Las Rarezas (Plaza del pueblo)' },
  { id: 6, name: 'Ayuntamiento' },
  { id: 7, name: 'Altar bovino' },
  { id: 8, name: 'Habitación de lujo' },
  { id: 9, name: 'El Desierto' },
  { id: 10, name: 'Congelador' },
  { id: 11, name: 'Sala del Reactor' },
  { id: 12, name: 'Balneario y gimnasio' },
  { id: 13, name: 'Vestíbulo del hotel' },
  { id: 14, name: 'Cárcel' },
  { id: 15, name: 'Sala selvática' },
  { id: 16, name: 'Salón león' },
  { id: 17, name: 'Suite del gerente' },
  { id: 18, name: 'Habitación moderna' },
  { id: 19, name: 'Azotea / Observatorio' },
  { id: 20, name: 'Ático' },
  { id: 21, name: 'Ratcueva' },
  { id: 24, name: 'Bar de Mamá (Saloon)' },
  { id: 25, name: 'Habitaciones del bar' },
  { id: 26, name: 'Saxo sala' },
  { id: 27, name: 'Vestíbulo 2ª planta' },
  { id: 28, name: 'Almacén secreto' },
  { id: 29, name: 'Habitación pequeña' },
  { id: 30, name: 'Tienda' },
  { id: 31, name: 'Imperio asiático' },
  { id: 32, name: 'Cámara acorazada' },
];

let cachedManifest: ExpansionManifest | null = null;
let cachedPatchBytes: Uint8Array | null = null;

export async function fetchExpansionManifest(): Promise<ExpansionManifest | null> {
  if (cachedManifest) return cachedManifest;
  try {
    const res = await fetch(`./patches/manifest.json?v=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) return null;
    const data = (await res.json()) as ExpansionManifest;
    cachedManifest = data;
    return data;
  } catch {
    return null;
  }
}

export async function fetchExpansionPatch(manifest: ExpansionManifest): Promise<Uint8Array> {
  if (cachedPatchBytes) return cachedPatchBytes;
  const res = await fetch(`${manifest.patchFile}?v=${manifest.patchSha1.slice(0, 8)}`, {
    cache: 'no-store',
  });
  if (!res.ok) {
    throw new Error('No se pudo descargar el parche de Expanded Edition.');
  }
  const bytes = new Uint8Array(await res.arrayBuffer());
  cachedPatchBytes = bytes;
  return bytes;
}

export function isCompatibleBaseRom(buffer: ArrayBuffer, manifest: ExpansionManifest): boolean {
  const expected = manifest.baseRom.crc32.toLowerCase();
  const actual = crc32(new Uint8Array(buffer)).toString(16).padStart(8, '0').toLowerCase();
  return actual === expected;
}

export async function buildExpandedRomBuffer(
  baseBuffer: ArrayBuffer,
  manifest: ExpansionManifest,
): Promise<ArrayBuffer> {
  const patch = await fetchExpansionPatch(manifest);
  const patched = applyBpsPatch(new Uint8Array(baseBuffer), patch);
  return patched.buffer.slice(
    patched.byteOffset,
    patched.byteOffset + patched.byteLength,
  ) as ArrayBuffer;
}
