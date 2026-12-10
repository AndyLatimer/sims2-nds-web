import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { crc32, inspectBpsHeader } from '../bps';
import { isCompatibleBaseRom, ORIGINAL_LOCATIONS_ES, type ExpansionManifest } from '../expansions';

const PATCHES_DIR = resolve(process.cwd(), 'public/patches');

describe('Expanded Edition v2.0 published patch & manifest integrity', () => {
  const manifest = JSON.parse(
    readFileSync(resolve(PATCHES_DIR, 'manifest.json'), 'utf-8'),
  ) as ExpansionManifest;
  const bpsBytes = new Uint8Array(readFileSync(resolve(PATCHES_DIR, 'expanded-edition.bps')));

  it('publishes complete v2.0 manifest with 5 packs, 30 new locations (34..63), and 3 arcades', () => {
    expect(manifest.version).toBe('2.0.0');
    expect(manifest.baseRom.gameCode).toBe('ASJP');
    expect(manifest.stats.packs).toBe(5);
    expect(manifest.stats.newLocations).toBe(30);
    expect(manifest.stats.arcadeGames).toBe(3);
    expect(manifest.packs).toHaveLength(5);
    expect(manifest.locations).toHaveLength(30);
    expect(manifest.arcadeGames).toHaveLength(3);

    const ids = manifest.locations.map((l) => l.id);
    expect(new Set(ids).size).toBe(30);
    expect(Math.min(...ids)).toBe(34);
    expect(Math.max(...ids)).toBe(63);

    const vanillaIds = new Set(ORIGINAL_LOCATIONS_ES.map((l) => l.id));
    for (const id of ids) {
      expect(vanillaIds.has(id)).toBe(false);
    }
  });

  it('ships a valid BPS1 patch matching manifest byte size and EU ASJP base ROM size', () => {
    expect(bpsBytes.byteLength).toBe(manifest.patchBytes);
    const header = inspectBpsHeader(bpsBytes);
    expect(header.sourceSize).toBe(67_108_864);
    expect(header.targetSize).toBeGreaterThan(header.sourceSize);
  });

  it('verifies base ROM compatibility by CRC32', () => {
    const sample = new TextEncoder().encode('ASJP-test').buffer;
    const expectedCrc = crc32(new Uint8Array(sample)).toString(16).padStart(8, '0');
    const mockManifest: ExpansionManifest = {
      ...manifest,
      baseRom: { ...manifest.baseRom, crc32: expectedCrc },
    };
    expect(isCompatibleBaseRom(sample, mockManifest)).toBe(true);
    expect(isCompatibleBaseRom(new Uint8Array([1, 2, 3]).buffer, mockManifest)).toBe(false);
  });
});
