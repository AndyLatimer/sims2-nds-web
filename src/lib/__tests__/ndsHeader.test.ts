import { describe, expect, it } from 'vitest';
import { computeGameKey, parseNdsHeader } from '../ndsHeader';

function buildSyntheticNdsHeader(
  title: string,
  gameCode: string,
  makerCode = 'EA',
  romVersion = 1,
): ArrayBuffer {
  const buf = new ArrayBuffer(0x200);
  const bytes = new Uint8Array(buf);
  const enc = new TextEncoder();
  bytes.set(enc.encode(title).slice(0, 12), 0x00);
  bytes.set(enc.encode(gameCode).slice(0, 4), 0x0c);
  bytes.set(enc.encode(makerCode).slice(0, 2), 0x10);
  bytes[0x1e] = romVersion;
  return buf;
}

describe('parseNdsHeader', () => {
  it('detects European multi-language Sims 2 ROM with Spanish support', () => {
    const buf = buildSyntheticNdsHeader('THE SIMS 2', 'AS2P');
    const info = parseNdsHeader(buf);
    expect(info.title).toBe('THE SIMS 2');
    expect(info.gameCode).toBe('AS2P');
    expect(info.regionCode).toBe('P');
    expect(info.supportsSpanish).toBe(true);
    expect(info.isSims2).toBe(true);
  });

  it('detects Spain-specific code S with Spanish support', () => {
    const buf = buildSyntheticNdsHeader('SIMS 2', 'AS2S');
    const info = parseNdsHeader(buf);
    expect(info.regionCode).toBe('S');
    expect(info.supportsSpanish).toBe(true);
    expect(info.isSims2).toBe(true);
  });

  it('flags USA (E) and Japan (J) ROMs as not supporting Spanish', () => {
    const usa = parseNdsHeader(buildSyntheticNdsHeader('THE SIMS 2', 'AS2E'));
    const jpn = parseNdsHeader(buildSyntheticNdsHeader('THE SIMS 2', 'AS2J'));
    expect(usa.supportsSpanish).toBe(false);
    expect(usa.regionCode).toBe('E');
    expect(jpn.supportsSpanish).toBe(false);
    expect(jpn.regionCode).toBe('J');
  });

  it('computes deterministic gameKey and positive 31-bit gameId', async () => {
    const buf = buildSyntheticNdsHeader('THE SIMS 2', 'AS2P');
    const header = parseNdsHeader(buf);
    const id1 = await computeGameKey(buf, header);
    const id2 = await computeGameKey(buf, header);
    expect(id1.gameKey).toBe(id2.gameKey);
    expect(id1.gameKey.startsWith('AS2P_')).toBe(true);
    expect(id1.gameId).toBeGreaterThan(0);
    expect(id1.gameId).toBeLessThanOrEqual(0x7fffffff);
  });
});
