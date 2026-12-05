import fs from 'node:fs';
import fsp from 'node:fs/promises';
import type { IncomingMessage, ServerResponse } from 'node:http';
import os from 'node:os';
import path from 'node:path';
import type { Connect, Plugin } from 'vite';

interface SlotMetadataEntry {
  slotId: string;
  label: string;
  updatedAt: number;
  byteLength: number;
  screenshotDataUrl?: string;
}

interface SramMetaFile {
  updatedAt: number;
  byteLength: number;
}

const GAME_KEY_RE = /^[a-zA-Z0-9_-]{4,64}$/;
const VALID_SLOT_IDS = new Set(['quick', '1', '2', '3', '4', '5', '6']);
const MAX_BODY_BYTES = 32 * 1024 * 1024; // 32 MB limit for save states

function sendJson(res: ServerResponse, status: number, payload: unknown): void {
  const body = JSON.stringify(payload);
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(body);
}

function sendBinary(res: ServerResponse, status: number, buffer: Buffer): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/octet-stream');
  res.setHeader('Content-Length', String(buffer.byteLength));
  res.setHeader('Cache-Control', 'no-store');
  res.end(buffer);
}

async function readRequestBody(req: IncomingMessage): Promise<Buffer> {
  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buf.byteLength;
    if (total > MAX_BODY_BYTES) {
      throw new Error('Payload exceeds maximum allowed size');
    }
    chunks.push(buf);
  }
  return Buffer.concat(chunks);
}

async function atomicWriteFile(filePath: string, data: Buffer | string): Promise<void> {
  const dir = path.dirname(filePath);
  await fsp.mkdir(dir, { recursive: true });
  const tmpPath = `${filePath}.${Date.now()}.${Math.random().toString(16).slice(2)}.tmp`;
  await fsp.writeFile(tmpPath, data);
  await fsp.rename(tmpPath, filePath);
}

function validateRomName(rawName: string): string | null {
  const decoded = decodeURIComponent(rawName);
  if (!decoded || decoded.includes('/') || decoded.includes('\\') || decoded.includes('..')) {
    return null;
  }
  if (!decoded.toLowerCase().endsWith('.nds')) {
    return null;
  }
  return decoded;
}

async function readSlotsIndex(gameDir: string): Promise<Record<string, SlotMetadataEntry>> {
  const indexPath = path.join(gameDir, 'slots.json');
  try {
    const raw = await fsp.readFile(indexPath, 'utf-8');
    const parsed = JSON.parse(raw) as Record<string, SlotMetadataEntry>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

async function readSramMeta(gameDir: string): Promise<SramMetaFile | null> {
  const metaPath = path.join(gameDir, 'sram.meta.json');
  const sramPath = path.join(gameDir, 'sram.sav');
  try {
    const stat = await fsp.stat(sramPath);
    if (!stat.isFile()) return null;
    try {
      const raw = await fsp.readFile(metaPath, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<SramMetaFile>;
      return {
        updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : stat.mtimeMs,
        byteLength: stat.size,
      };
    } catch {
      return {
        updatedAt: stat.mtimeMs,
        byteLength: stat.size,
      };
    }
  } catch {
    return null;
  }
}

function createApiMiddleware(rootDir: string): Connect.NextHandleFunction {
  const romsDir = path.resolve(rootDir, 'roms');
  const savesDir = path.resolve(rootDir, 'saves');

  return async (req, res, next) => {
    const urlPath = (req.url ?? '').split('?')[0];
    if (!urlPath.startsWith('/api/')) {
      next();
      return;
    }

    const method = (req.method ?? 'GET').toUpperCase();

    try {
      if (method === 'GET' && urlPath === '/api/health') {
        sendJson(res, 200, { ok: true, mode: 'local-disk' });
        return;
      }

      if (method === 'GET' && urlPath === '/api/network') {
        const port = req.socket.localPort ?? 5173;
        const urls: string[] = [];
        const ifaces = os.networkInterfaces();
        for (const [name, list] of Object.entries(ifaces)) {
          if (/vEthernet|VirtualBox|VMware|WSL|Hyper-V|docker|Loopback/i.test(name)) continue;
          for (const addr of list ?? []) {
            if (addr.family === 'IPv4' && !addr.internal && !addr.address.startsWith('169.254.')) {
              urls.push(`http://${addr.address}:${port}`);
            }
          }
        }
        // Prioriza redes domésticas típicas (192.168.x.x)
        urls.sort((a, b) => Number(b.includes('//192.168.')) - Number(a.includes('//192.168.')));
        sendJson(res, 200, { port, urls });
        return;
      }

      if (method === 'GET' && urlPath === '/api/roms') {
        await fsp.mkdir(romsDir, { recursive: true });
        const entries = await fsp.readdir(romsDir, { withFileTypes: true });
        const roms: Array<{ name: string; size: number; mtimeMs: number }> = [];
        for (const entry of entries) {
          if (!entry.isFile() || !entry.name.toLowerCase().endsWith('.nds')) continue;
          const full = path.join(romsDir, entry.name);
          const stat = await fsp.stat(full);
          roms.push({
            name: entry.name,
            size: stat.size,
            mtimeMs: stat.mtimeMs,
          });
        }
        roms.sort((a, b) => a.name.localeCompare(b.name));
        sendJson(res, 200, roms);
        return;
      }

      if (method === 'GET' && urlPath.startsWith('/api/roms/')) {
        const rawName = urlPath.slice('/api/roms/'.length);
        const safeName = validateRomName(rawName);
        if (!safeName) {
          sendJson(res, 400, { error: 'Nombre de ROM inválido' });
          return;
        }
        const romPath = path.resolve(romsDir, safeName);
        if (!romPath.startsWith(romsDir + path.sep)) {
          sendJson(res, 403, { error: 'Acceso denegado' });
          return;
        }
        if (!fs.existsSync(romPath)) {
          sendJson(res, 404, { error: 'ROM no encontrada' });
          return;
        }
        const stat = await fsp.stat(romPath);
        res.statusCode = 200;
        res.setHeader('Content-Type', 'application/octet-stream');
        res.setHeader('Content-Length', String(stat.size));
        res.setHeader('Cache-Control', 'no-store');
        fs.createReadStream(romPath).pipe(res);
        return;
      }

      const savesMatch = urlPath.match(
        /^\/api\/saves\/([^/]+)(?:\/(sram|slots(?:\/([^/]+))?))?$/,
      );
      if (savesMatch) {
        const gameKey = decodeURIComponent(savesMatch[1]);
        if (!GAME_KEY_RE.test(gameKey)) {
          sendJson(res, 400, { error: 'gameKey inválido' });
          return;
        }
        const gameDir = path.resolve(savesDir, gameKey);
        if (!gameDir.startsWith(savesDir + path.sep)) {
          sendJson(res, 403, { error: 'Acceso denegado' });
          return;
        }

        const subResource = savesMatch[2];
        const slotId = savesMatch[3] ? decodeURIComponent(savesMatch[3]) : undefined;

        if (!subResource && method === 'GET') {
          const [sramMeta, slotsMap] = await Promise.all([
            readSramMeta(gameDir),
            readSlotsIndex(gameDir),
          ]);
          const slots = Object.values(slotsMap).sort((a, b) => a.slotId.localeCompare(b.slotId));
          sendJson(res, 200, { sramMeta, slots });
          return;
        }

        if (subResource === 'sram') {
          const sramPath = path.join(gameDir, 'sram.sav');
          const sramMetaPath = path.join(gameDir, 'sram.meta.json');
          if (method === 'GET') {
            try {
              const buf = await fsp.readFile(sramPath);
              sendBinary(res, 200, buf);
            } catch {
              sendJson(res, 404, { error: 'Sin partida SRAM en disco' });
            }
            return;
          }
          if (method === 'PUT') {
            const raw = await readRequestBody(req);
            const headerTs = Number(req.headers['x-updated-at']);
            const updatedAt = Number.isFinite(headerTs) && headerTs > 0 ? headerTs : Date.now();
            await atomicWriteFile(sramPath, raw);
            const meta: SramMetaFile = { updatedAt, byteLength: raw.byteLength };
            await atomicWriteFile(sramMetaPath, JSON.stringify(meta, null, 2));
            sendJson(res, 200, { ok: true, ...meta });
            return;
          }
        }

        if (subResource?.startsWith('slots/') && slotId) {
          if (!VALID_SLOT_IDS.has(slotId)) {
            sendJson(res, 400, { error: 'slotId inválido' });
            return;
          }
          const statePath = path.join(gameDir, `slot-${slotId}.state`);
          const indexPath = path.join(gameDir, 'slots.json');

          if (method === 'GET') {
            try {
              const buf = await fsp.readFile(statePath);
              sendBinary(res, 200, buf);
            } catch {
              sendJson(res, 404, { error: 'Ranura no encontrada' });
            }
            return;
          }

          if (method === 'PUT') {
            const rawBody = await readRequestBody(req);
            const body = JSON.parse(rawBody.toString('utf-8')) as {
              label?: string;
              updatedAt?: number;
              stateBase64?: string;
              screenshotDataUrl?: string;
            };
            if (!body.stateBase64 || typeof body.stateBase64 !== 'string') {
              sendJson(res, 400, { error: 'Falta stateBase64' });
              return;
            }
            const stateBuffer = Buffer.from(body.stateBase64, 'base64');
            const updatedAt =
              typeof body.updatedAt === 'number' && body.updatedAt > 0 ? body.updatedAt : Date.now();
            const label =
              typeof body.label === 'string' && body.label.trim().length > 0
                ? body.label.trim().slice(0, 64)
                : slotId === 'quick'
                  ? 'Guardado rápido'
                  : `Ranura ${slotId}`;

            await atomicWriteFile(statePath, stateBuffer);
            const slotsMap = await readSlotsIndex(gameDir);
            const entry: SlotMetadataEntry = {
              slotId,
              label,
              updatedAt,
              byteLength: stateBuffer.byteLength,
              screenshotDataUrl:
                typeof body.screenshotDataUrl === 'string' ? body.screenshotDataUrl : undefined,
            };
            slotsMap[slotId] = entry;
            await atomicWriteFile(indexPath, JSON.stringify(slotsMap, null, 2));
            sendJson(res, 200, { ok: true, slot: entry });
            return;
          }

          if (method === 'DELETE') {
            await fsp.rm(statePath, { force: true });
            const slotsMap = await readSlotsIndex(gameDir);
            delete slotsMap[slotId];
            await atomicWriteFile(indexPath, JSON.stringify(slotsMap, null, 2));
            sendJson(res, 200, { ok: true });
            return;
          }
        }
      }

      sendJson(res, 404, { error: 'Endpoint no encontrado' });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error interno del servidor';
      sendJson(res, 500, { error: message });
    }
  };
}

export function localStorageSyncPlugin(): Plugin {
  let rootDir = process.cwd();
  return {
    name: 'sims2-local-storage-sync',
    configResolved(config) {
      rootDir = config.root;
    },
    configureServer(server) {
      server.middlewares.use(createApiMiddleware(rootDir));
    },
    configurePreviewServer(server) {
      server.middlewares.use(createApiMiddleware(rootDir));
    },
  };
}
