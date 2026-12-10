import { describe, expect, it } from 'vitest';
import { inspectSramBytes } from '../sramInspector';

describe('sramInspector', () => {
  it('detects an empty 256 KB SRAM file', () => {
    const empty = new Uint8Array(262144);
    empty.fill(0xff);
    const rep = inspectSramBytes(empty);
    expect(rep.hasSaveData).toBe(false);
    expect(rep.nonEmptyBytes).toBe(0);
    expect(rep.format).toBe('raw-sav');
  });

  it('detects active save data, profile strings, and DeSmuME .dsv footer', () => {
    const buf = new Uint8Array(4096);
    for (let i = 0; i < 200; i++) buf[i] = 0x42;
    const name = new TextEncoder().encode('\0CarlosSim\0');
    buf.set(name, 300);
    const footer = new TextEncoder().encode('|-DESMUME SAVE-|');
    buf.set(footer, buf.length - footer.length);

    const rep = inspectSramBytes(buf);
    expect(rep.hasSaveData).toBe(true);
    expect(rep.format).toBe('desmume-dsv');
    expect(rep.detectedProfiles).toContain('CarlosSim');
  });
});
