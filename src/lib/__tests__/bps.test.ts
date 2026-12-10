import { describe, expect, it } from 'vitest';
import { applyBpsPatch, crc32, inspectBpsHeader } from '../bps';

function encodeVarInt(value: number, out: number[]): void {
  let n = value;
  while (true) {
    const x = n & 0x7f;
    n = Math.floor(n / 128);
    if (n === 0) {
      out.push(0x80 | x);
      break;
    }
    out.push(x);
    n -= 1;
  }
}

function encodeSigned(delta: number, out: number[]): void {
  encodeVarInt(delta < 0 ? (-delta) * 2 + 1 : delta * 2, out);
}

function writeU32(val: number, out: number[]): void {
  out.push(val & 0xff, (val >>> 8) & 0xff, (val >>> 16) & 0xff, (val >>> 24) & 0xff);
}

function makeBps(source: Uint8Array, target: Uint8Array, ops: (out: number[]) => void): Uint8Array {
  const bytes: number[] = [0x42, 0x50, 0x53, 0x31]; // BPS1
  encodeVarInt(source.length, bytes);
  encodeVarInt(target.length, bytes);
  encodeVarInt(0, bytes); // metadata
  ops(bytes);
  writeU32(crc32(source), bytes);
  writeU32(crc32(target), bytes);
  const patchSoFar = new Uint8Array(bytes);
  writeU32(crc32(patchSoFar), bytes);
  return new Uint8Array(bytes);
}

describe('bps patch decoder', () => {
  it('computes standard IEEE CRC32', () => {
    const input = new TextEncoder().encode('123456789');
    expect(crc32(input)).toBe(0xcbf43926);
  });

  it('applies SourceRead, TargetRead, SourceCopy, and TargetCopy (RLE) accurately', () => {
    const src = new TextEncoder().encode('Las Rarezas Original!');
    // Target: "Las Rarezas Expanded!!!!!"
    const dst = new TextEncoder().encode('Las Rarezas Expanded!!!!!');
    const patch = makeBps(src, dst, (out) => {
      // SourceRead 12 bytes ("Las Rarezas ")
      encodeVarInt(((12 - 1) << 2) | 0, out);
      // TargetRead 8 bytes ("Expanded")
      encodeVarInt(((8 - 1) << 2) | 1, out);
      for (const b of new TextEncoder().encode('Expanded')) out.push(b);
      // SourceCopy 1 byte ("!" at offset 20)
      encodeVarInt(((1 - 1) << 2) | 2, out);
      encodeSigned(20, out);
      // TargetCopy 4 bytes (overlapping RLE of "!" from offset 20)
      encodeVarInt(((4 - 1) << 2) | 3, out);
      encodeSigned(20, out);
    });

    const info = inspectBpsHeader(patch);
    expect(info.sourceSize).toBe(src.length);
    expect(info.targetSize).toBe(dst.length);

    const applied = applyBpsPatch(src, patch);
    expect(new TextDecoder().decode(applied)).toBe('Las Rarezas Expanded!!!!!');
  });

  it('rejects mismatched base ROM CRC32', () => {
    const src = new Uint8Array([1, 2, 3, 4]);
    const dst = new Uint8Array([1, 2, 3, 4]);
    const patch = makeBps(src, dst, (out) => {
      encodeVarInt(((4 - 1) << 2) | 0, out);
    });
    const wrongSrc = new Uint8Array([9, 2, 3, 4]);
    expect(() => applyBpsPatch(wrongSrc, patch)).toThrow(/ASJP|CRC/);
  });
});
