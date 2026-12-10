/**
 * Native standard BPS (Beat / byuu) binary patch decoder with full IEEE CRC32 validation.
 * Allows legally distributing Expanded Edition modifications without redistributing any
 * copyrighted Nintendo DS ROM data — the user's own legitimate ASJP ROM is patched locally.
 */

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

export function crc32(bytes: Uint8Array, start = 0, end = bytes.length): number {
  let c = 0xffffffff;
  for (let i = start; i < end; i++) {
    c = CRC32_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function readU32LE(bytes: Uint8Array, offset: number): number {
  return (
    (bytes[offset] |
      (bytes[offset + 1] << 8) |
      (bytes[offset + 2] << 16) |
      (bytes[offset + 3] << 24)) >>>
    0
  );
}

export interface BpsHeaderInfo {
  sourceSize: number;
  targetSize: number;
  metadataSize: number;
  sourceCrc: number;
  targetCrc: number;
  patchCrc: number;
}

export function inspectBpsHeader(patch: Uint8Array): BpsHeaderInfo {
  if (
    patch.length < 16 ||
    patch[0] !== 0x42 ||
    patch[1] !== 0x50 ||
    patch[2] !== 0x53 ||
    patch[3] !== 0x31
  ) {
    throw new Error('Archivo BPS inválido: falta la cabecera BPS1.');
  }
  let pos = 4;
  const readNum = (): number => {
    let data = 0;
    let shift = 1;
    while (pos < patch.length - 12) {
      const x = patch[pos++];
      data += (x & 0x7f) * shift;
      if ((x & 0x80) !== 0) return data;
      shift *= 128;
      data += shift;
    }
    throw new Error('Archivo BPS truncado al leer cabecera.');
  };
  const sourceSize = readNum();
  const targetSize = readNum();
  const metadataSize = readNum();
  return {
    sourceSize,
    targetSize,
    metadataSize,
    sourceCrc: readU32LE(patch, patch.length - 12),
    targetCrc: readU32LE(patch, patch.length - 8),
    patchCrc: readU32LE(patch, patch.length - 4),
  };
}

export function applyBpsPatch(source: Uint8Array, patch: Uint8Array): Uint8Array {
  if (
    patch.length < 16 ||
    patch[0] !== 0x42 ||
    patch[1] !== 0x50 ||
    patch[2] !== 0x53 ||
    patch[3] !== 0x31
  ) {
    throw new Error('Parche BPS inválido: cabecera BPS1 no encontrada.');
  }

  const end = patch.length - 12;
  const expectedSourceCrc = readU32LE(patch, end);
  const expectedTargetCrc = readU32LE(patch, end + 4);
  const expectedPatchCrc = readU32LE(patch, end + 8);

  const actualPatchCrc = crc32(patch, 0, patch.length - 4);
  if (actualPatchCrc !== expectedPatchCrc) {
    throw new Error('El parche BPS está dañado (CRC32 de parche no coincide).');
  }

  const actualSourceCrc = crc32(source);
  if (actualSourceCrc !== expectedSourceCrc) {
    throw new Error(
      `La ROM base no coincide con Los Sims 2 Europa (ASJP v0.0). CRC esperado ${expectedSourceCrc.toString(16).padStart(8, '0')}, detectado ${actualSourceCrc.toString(16).padStart(8, '0')}.`,
    );
  }

  let pos = 4;
  const readNum = (): number => {
    let data = 0;
    let shift = 1;
    while (true) {
      if (pos >= end) throw new Error('Parche BPS truncado.');
      const x = patch[pos++];
      data += (x & 0x7f) * shift;
      if ((x & 0x80) !== 0) return data;
      shift *= 128;
      data += shift;
    }
  };

  const sourceSize = readNum();
  const targetSize = readNum();
  const metaSize = readNum();
  pos += metaSize;

  if (source.length !== sourceSize) {
    throw new Error(`Tamaño de ROM base inesperado (${source.length} != ${sourceSize}).`);
  }

  const target = new Uint8Array(targetSize);
  let outOffset = 0;
  let sourceRelOffset = 0;
  let targetRelOffset = 0;

  while (pos < end) {
    const cmd = readNum();
    const action = cmd & 3;
    const length = Math.floor(cmd / 4) + 1;

    if (action === 0) {
      // SourceRead
      target.set(source.subarray(outOffset, outOffset + length), outOffset);
      outOffset += length;
    } else if (action === 1) {
      // TargetRead
      target.set(patch.subarray(pos, pos + length), outOffset);
      pos += length;
      outOffset += length;
    } else if (action === 2) {
      // SourceCopy
      const d = readNum();
      const delta = (d & 1) !== 0 ? -Math.floor(d / 2) : Math.floor(d / 2);
      sourceRelOffset += delta;
      target.set(source.subarray(sourceRelOffset, sourceRelOffset + length), outOffset);
      sourceRelOffset += length;
      outOffset += length;
    } else {
      // TargetCopy (byte-by-byte to support overlapping RLE runs!)
      const d = readNum();
      const delta = (d & 1) !== 0 ? -Math.floor(d / 2) : Math.floor(d / 2);
      targetRelOffset += delta;
      for (let i = 0; i < length; i++) {
        target[outOffset++] = target[targetRelOffset++];
      }
    }
  }

  if (outOffset !== targetSize) {
    throw new Error(`Salida BPS incompleta (${outOffset} != ${targetSize}).`);
  }

  const actualTargetCrc = crc32(target);
  if (actualTargetCrc !== expectedTargetCrc) {
    throw new Error('Error de integridad al reconstruir la ROM expandida (CRC32 destino).');
  }

  return target;
}
