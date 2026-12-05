import type { GameIdentity, NdsHeaderInfo } from '../types';

function readAscii(bytes: Uint8Array, start: number, length: number): string {
  let out = '';
  const end = Math.min(bytes.length, start + length);
  for (let i = start; i < end; i++) {
    const code = bytes[i];
    if (code === 0) break;
    if (code >= 32 && code <= 126) {
      out += String.fromCharCode(code);
    }
  }
  return out.trim();
}

function describeRegion(regionCode: string): {
  regionLabel: string;
  supportsSpanish: boolean;
} {
  switch (regionCode) {
    case 'P':
    case 'X':
    case 'Y':
      return {
        regionLabel: 'Europa (Multi-idioma · Español incluido)',
        supportsSpanish: true,
      };
    case 'S':
      return {
        regionLabel: 'España (Español)',
        supportsSpanish: true,
      };
    case 'E':
      return {
        regionLabel: 'EE. UU. (Solo Inglés)',
        supportsSpanish: false,
      };
    case 'J':
      return {
        regionLabel: 'Japón (Japonés)',
        supportsSpanish: false,
      };
    default:
      return {
        regionLabel: regionCode ? `Región ${regionCode}` : 'Región desconocida',
        supportsSpanish: false,
      };
  }
}

/** Two independent 32-bit mixing hashes (FNV-1a + murmur-style) → 16 hex chars. */
export function hashBytes64(bytes: Uint8Array): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x9747b28c;
  for (let i = 0; i < bytes.length; i++) {
    const b = bytes[i];
    h1 = Math.imul(h1 ^ b, 0x01000193);
    h2 = Math.imul(h2 ^ b, 0x5bd1e995);
    h2 ^= h2 >>> 15;
  }
  h1 ^= h1 >>> 16;
  h1 = Math.imul(h1, 0x85ebca6b);
  h1 ^= h1 >>> 13;
  h2 = Math.imul(h2, 0xc2b2ae35);
  h2 ^= h2 >>> 16;
  return (
    (h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0')
  );
}

export function parseNdsHeader(buffer: ArrayBuffer): NdsHeaderInfo {
  const bytes = new Uint8Array(buffer, 0, Math.min(buffer.byteLength, 0x200));
  const title = readAscii(bytes, 0x00, 12) || 'NDS ROM';
  const gameCode = readAscii(bytes, 0x0c, 4).toUpperCase() || 'UNKN';
  const makerCode = readAscii(bytes, 0x10, 2).toUpperCase() || '00';
  const romVersion = bytes.length > 0x1e ? bytes[0x1e] : 0;
  const regionCode = gameCode.length >= 4 ? gameCode[3] : '';
  const { regionLabel, supportsSpanish } = describeRegion(regionCode);

  const isSims2 =
    /SIMS\s*2/i.test(title) ||
    gameCode.startsWith('AS2') ||
    gameCode.startsWith('A2S');

  return {
    title,
    gameCode,
    makerCode,
    romVersion,
    regionCode,
    regionLabel,
    supportsSpanish,
    isSims2,
  };
}

export async function computeGameKey(
  buffer: ArrayBuffer,
  header: NdsHeaderInfo,
): Promise<GameIdentity> {
  // Hash first 2 MB + file byteLength for fast yet collision-resistant key
  const sampleLength = Math.min(buffer.byteLength, 2 * 1024 * 1024);
  const sample = new Uint8Array(buffer, 0, sampleLength);
  const lengthBytes = new Uint8Array(8);
  new DataView(lengthBytes.buffer).setFloat64(0, buffer.byteLength, false);

  const combined = new Uint8Array(sample.byteLength + lengthBytes.byteLength);
  combined.set(sample, 0);
  combined.set(lengthBytes, sample.byteLength);

  // Hash puro en JS (sin crypto.subtle) para que el PC (localhost) y el móvil
  // (http://IP-local, contexto no seguro) generen SIEMPRE la misma clave de partida.
  const hex = hashBytes64(combined);

  const sanitizedCode = header.gameCode.replace(/[^A-Z0-9]/g, '') || 'NDS';
  const gameKey = `${sanitizedCode}_${hex}`;
  const gameId = Math.max(1, parseInt(hex.slice(0, 7), 16) & 0x7fffffff);

  return {
    gameKey,
    gameId,
    hashPrefix: hex,
    header,
  };
}
