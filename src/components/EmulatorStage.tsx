import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import type {
  ActiveRomRecord,
  BiosKind,
  BootPayload,
  GamepadFamily,
  LiveDevTelemetry,
  SlotId,
  UserSettings,
} from '../types';

export interface CapturedStateResult {
  data: Uint8Array;
  screenshotDataUrl?: string;
}

export interface EmulatorStageHandle {
  flushSram: () => Promise<Uint8Array | null>;
  captureState: (slotId: SlotId) => Promise<CapturedStateResult | null>;
  loadState: (slotId: SlotId, data: Uint8Array) => Promise<boolean>;
  injectSram: (data: Uint8Array) => Promise<boolean>;
  setFastForward: (enabled: boolean) => void;
  setLiveOption: (key: string, value: string) => void;
  pressButton: (index: number, pressed: boolean) => void;
  simulateStylus: (
    nx: number,
    ny: number,
    phase: 'down' | 'move' | 'up',
    pressed: boolean,
  ) => void;
  updateVirtualCursor: (visible: boolean, nx: number, ny: number, pressed: boolean) => void;
  setVolume: (volume: number, muted: boolean) => void;
  togglePause: () => void;
  restart: () => void;
  focusFrame: () => void;
  captureScreenshot: () => Promise<string | null>;
  devReadState: () => Promise<LiveDevTelemetry | null>;
  devWarp: (locationId: number, entryId?: number, mode?: number) => Promise<LiveDevTelemetry | null>;
  devSetMoney: (amount: number) => Promise<LiveDevTelemetry | null>;
  devSetFlag: (flag: number, value: boolean) => Promise<LiveDevTelemetry | null>;
  devSetAppearance: (opts: {
    simModel?: number;
    headTex?: number;
    torsoTex?: number;
    legsTex?: number;
    hairNode?: number;
    torsoNode?: number;
    legsNode?: number;
    hairColor?: number;
    skinTone?: number;
    topColor?: number;
    topColor2?: number;
    bottomColor?: number;
    bottomColor2?: number;
    reloadRoom?: boolean;
  }) => Promise<LiveDevTelemetry | null>;
}

interface EmulatorStageProps {
  rom: ActiveRomRecord;
  settings: UserSettings;
  initialSram: Uint8Array | null;
  biosFiles: Partial<Record<BiosKind, Uint8Array>>;
  bootGeneration: number;
  hotSwapStateRef: React.MutableRefObject<Uint8Array | null>;
  touchDevice: boolean;
  compact: boolean;
  gamepadFamily: GamepadFamily | null;
  stylusModeActive: boolean;
  onReadyChange: (ready: boolean) => void;
  onSramUpdate: (bytes: Uint8Array) => void;
  onError: (message: string) => void;
}

interface PendingRequest {
  resolve: (value: unknown) => void;
  timer: number;
}

export const EmulatorStage = forwardRef<EmulatorStageHandle, EmulatorStageProps>(
  function EmulatorStage(
    {
      rom,
      settings,
      initialSram,
      biosFiles,
      bootGeneration,
      hotSwapStateRef,
      touchDevice,
      compact,
      gamepadFamily,
      stylusModeActive,
      onReadyChange,
      onSramUpdate,
      onError,
    },
    ref,
  ) {
    const iframeRef = useRef<HTMLIFrameElement | null>(null);
    const cursorRef = useRef<HTMLDivElement | null>(null);
    const pendingRef = useRef<Map<string, PendingRequest>>(new Map());
    const [booting, setBooting] = useState(true);
    const [bootStatus, setBootStatus] = useState<string | null>(null);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);
    const startedRef = useRef(false);

    const latestPropsRef = useRef({
      rom,
      settings,
      initialSram,
      biosFiles,
      touchDevice,
    });
    latestPropsRef.current = { rom, settings, initialSram, biosFiles, touchDevice };

    const sendCommand = <T,>(
      msg: Record<string, unknown>,
      transferables: Transferable[] = [],
      timeoutMs = 10000,
    ): Promise<T | null> => {
      const win = iframeRef.current?.contentWindow;
      if (!win) return Promise.resolve(null);
      const requestId = `${Date.now()}_${Math.random().toString(16).slice(2)}`;
      return new Promise((resolve) => {
        const timer = window.setTimeout(() => {
          pendingRef.current.delete(requestId);
          resolve(null);
        }, timeoutMs);
        pendingRef.current.set(requestId, {
          resolve: (val) => resolve(val as T),
          timer,
        });
        win.postMessage(
          { ...msg, requestId },
          window.location.origin,
          transferables,
        );
      });
    };

    useImperativeHandle(ref, () => ({
      flushSram: () => sendCommand<Uint8Array | null>({ type: 'FLUSH_SRAM' }),
      captureState: (slotId: SlotId) =>
        sendCommand<CapturedStateResult | null>({
          type: 'CAPTURE_STATE',
          slotId,
        }),
      loadState: async (slotId: SlotId, data: Uint8Array) => {
        const copy = new Uint8Array(data.byteLength);
        copy.set(data);
        const ok = await sendCommand<boolean>(
          { type: 'LOAD_STATE', slotId, data: copy.buffer },
          [copy.buffer],
        );
        return Boolean(ok);
      },
      injectSram: async (data: Uint8Array) => {
        const copy = new Uint8Array(data.byteLength);
        copy.set(data);
        const ok = await sendCommand<boolean>(
          { type: 'INJECT_SRAM', data: copy.buffer },
          [copy.buffer],
        );
        return Boolean(ok);
      },
      setFastForward: (enabled: boolean) => {
        iframeRef.current?.contentWindow?.postMessage(
          { type: 'SET_FAST_FORWARD', enabled },
          window.location.origin,
        );
      },
      setLiveOption: (key: string, value: string) => {
        iframeRef.current?.contentWindow?.postMessage(
          { type: 'SET_LIVE_OPTION', key, value },
          window.location.origin,
        );
      },
      pressButton: (index: number, pressed: boolean) => {
        iframeRef.current?.contentWindow?.postMessage(
          { type: 'SIMULATE_INPUT', index, pressed },
          window.location.origin,
        );
      },
      simulateStylus: (
        nx: number,
        ny: number,
        phase: 'down' | 'move' | 'up',
        pressed: boolean,
      ) => {
        iframeRef.current?.contentWindow?.postMessage(
          { type: 'SIMULATE_STYLUS', nx, ny, phase, pressed },
          window.location.origin,
        );
      },
      updateVirtualCursor: (visible: boolean, nx: number, ny: number, pressed: boolean) => {
        const el = cursorRef.current;
        if (!el) return;
        if (!visible) {
          el.style.opacity = '0';
          return;
        }
        el.style.opacity = '1';
        el.style.left = `${(nx * 100).toFixed(2)}%`;
        el.style.top = `${(ny * 100).toFixed(2)}%`;
        el.classList.toggle('pressed', pressed);
      },
      setVolume: (volume: number, muted: boolean) => {
        iframeRef.current?.contentWindow?.postMessage(
          { type: 'SET_VOLUME', volume, muted },
          window.location.origin,
        );
      },
      togglePause: () => {
        iframeRef.current?.contentWindow?.postMessage(
          { type: 'TOGGLE_PAUSE' },
          window.location.origin,
        );
      },
      restart: () => {
        iframeRef.current?.contentWindow?.postMessage(
          { type: 'RESTART' },
          window.location.origin,
        );
      },
      focusFrame: () => {
        iframeRef.current?.focus();
      },
      captureScreenshot: () => sendCommand<string | null>({ type: 'CAPTURE_SCREENSHOT' }),
      devReadState: () => sendCommand<LiveDevTelemetry | null>({ type: 'DEV_READ_STATE' }),
      devWarp: (locationId: number, entryId = 0, mode = 5) =>
        sendCommand<LiveDevTelemetry | null>({ type: 'DEV_WARP', locationId, entryId, mode }),
      devSetMoney: (amount: number) =>
        sendCommand<LiveDevTelemetry | null>({ type: 'DEV_SET_MONEY', amount }),
      devSetFlag: (flag: number, value: boolean) =>
        sendCommand<LiveDevTelemetry | null>({ type: 'DEV_SET_FLAG', flag, value }),
      devSetAppearance: (opts) =>
        sendCommand<LiveDevTelemetry | null>({ type: 'DEV_SET_APPEARANCE', ...opts }),
    }));

    useEffect(() => {
      startedRef.current = false;
      setBooting(true);
      setBootStatus(null);
      setErrorMsg(null);
      onReadyChange(false);
      let bootSent = false;

      const handleMessage = (event: MessageEvent) => {
        if (event.origin !== window.location.origin) return;
        const iframeWin = iframeRef.current?.contentWindow;
        if (!iframeWin || event.source !== iframeWin) return;
        const msg = event.data as Record<string, unknown> | null;
        if (!msg || typeof msg.type !== 'string') return;

        const resolvePending = (requestId: unknown, value: unknown) => {
          if (typeof requestId !== 'string') return;
          const entry = pendingRef.current.get(requestId);
          if (entry) {
            window.clearTimeout(entry.timer);
            pendingRef.current.delete(requestId);
            entry.resolve(value);
          }
        };

        switch (msg.type) {
          case 'FRAME_READY': {
            if (bootSent) break;
            bootSent = true;
            const cur = latestPropsRef.current;
            const romCopy = cur.rom.buffer.slice(0);
            const transferables: Transferable[] = [romCopy];

            let sramCopy: Uint8Array | undefined;
            if (cur.initialSram && cur.initialSram.byteLength > 0) {
              sramCopy = new Uint8Array(cur.initialSram.byteLength);
              sramCopy.set(cur.initialSram);
              transferables.push(sramCopy.buffer);
            }

            let hotSwapCopy: Uint8Array | undefined;
            if (hotSwapStateRef.current && hotSwapStateRef.current.byteLength > 0) {
              hotSwapCopy = new Uint8Array(hotSwapStateRef.current.byteLength);
              hotSwapCopy.set(hotSwapStateRef.current);
              transferables.push(hotSwapCopy.buffer);
              hotSwapStateRef.current = null;
            }

            const biosPayload: Partial<Record<BiosKind, Uint8Array>> = {};
            for (const key of ['bios7', 'bios9', 'firmware'] as BiosKind[]) {
              const b = cur.biosFiles[key];
              if (b && b.byteLength > 0) {
                const clone = new Uint8Array(b.byteLength);
                clone.set(b);
                biosPayload[key] = clone;
                transferables.push(clone.buffer);
              }
            }

            const payload: BootPayload = {
              romBuffer: romCopy,
              fileName: cur.rom.fileName,
              gameName: cur.rom.header.isSims2
                ? 'Los Sims 2 (NDS)'
                : cur.rom.header.title,
              gameId: cur.rom.gameId,
              core: cur.settings.core,
              layout: cur.settings.layout,
              pointerType: cur.settings.pointerType,
              micMode: cur.settings.micMode,
              internalResolution: cur.settings.internalResolution,
              shader: cur.settings.shader,
              volume: cur.settings.volume,
              muted: cur.settings.muted,
              autoSaveIntervalSec: cur.settings.autoSaveIntervalSec,
              frameskip: cur.settings.frameskip,
              vsync: cur.settings.vsync,
              showFps: cur.settings.showFps,
              useThreads: cur.settings.useThreads,
              touchDevice: cur.touchDevice,
              initialSram: sramCopy,
              hotSwapState: hotSwapCopy,
              biosFiles:
                Object.keys(biosPayload).length > 0 ? biosPayload : undefined,
            };

            iframeWin.postMessage(
              { type: 'BOOT', payload },
              window.location.origin,
              transferables,
            );
            break;
          }
          case 'BOOT_STATUS': {
            if (typeof msg.text === 'string' && msg.text.trim()) {
              setBootStatus(msg.text.trim());
            }
            break;
          }
          case 'GAME_STARTED': {
            startedRef.current = true;
            setBooting(false);
            setBootStatus(null);
            setErrorMsg(null);
            onReadyChange(true);
            iframeRef.current?.focus();
            break;
          }
          case 'SRAM_UPDATED': {
            if (msg.data instanceof ArrayBuffer) {
              onSramUpdate(new Uint8Array(msg.data));
            }
            break;
          }
          case 'SRAM_SAVED': {
            const bytes =
              msg.data instanceof ArrayBuffer ? new Uint8Array(msg.data) : null;
            if (bytes) onSramUpdate(bytes);
            resolvePending(msg.requestId, bytes);
            break;
          }
          case 'STATE_CAPTURED': {
            const bytes =
              msg.data instanceof ArrayBuffer ? new Uint8Array(msg.data) : null;
            const screenshotDataUrl =
              typeof msg.screenshotDataUrl === 'string'
                ? msg.screenshotDataUrl
                : undefined;
            resolvePending(
              msg.requestId,
              bytes ? { data: bytes, screenshotDataUrl } : null,
            );
            break;
          }
          case 'STATE_LOADED': {
            resolvePending(msg.requestId, true);
            break;
          }
          case 'SRAM_INJECTED': {
            resolvePending(msg.requestId, Boolean(msg.ok));
            break;
          }
          case 'SCREENSHOT_CAPTURED': {
            resolvePending(
              msg.requestId,
              typeof msg.dataUrl === 'string' ? msg.dataUrl : null,
            );
            break;
          }
          case 'DEV_RESPONSE': {
            resolvePending(msg.requestId, (msg.payload as LiveDevTelemetry) ?? null);
            break;
          }
          case 'ERROR': {
            const text =
              typeof msg.message === 'string'
                ? msg.message
                : 'Error en el emulador Nintendo DS';
            resolvePending(msg.requestId, null);
            if (!startedRef.current) {
              setErrorMsg(text);
              setBooting(false);
            }
            onError(text);
            break;
          }
          default:
            break;
        }
      };

      window.addEventListener('message', handleMessage);
      return () => {
        window.removeEventListener('message', handleMessage);
        for (const pending of pendingRef.current.values()) {
          window.clearTimeout(pending.timer);
        }
        pendingRef.current.clear();
      };
    }, [bootGeneration]);

    return (
      <div className="stage-wrapper">
        <div className="emulator-frame-shell">
          <iframe
            key={bootGeneration}
            ref={iframeRef}
            src={`${import.meta.env.BASE_URL}emulator-frame.html?v=${typeof __APP_BUILD_ID__ !== 'undefined' ? __APP_BUILD_ID__ : 'dev'}`}
            title="Los Sims 2 Nintendo DS"
            className="emulator-iframe"
            allow="autoplay; fullscreen; gamepad"
            onLoad={() => {
              iframeRef.current?.contentWindow?.postMessage(
                { type: 'PING' },
                window.location.origin,
              );
            }}
          />

          <div
            ref={cursorRef}
            className="virtual-stylus-cursor"
            style={{ opacity: 0 }}
            aria-hidden="true"
          />

          {booting && !errorMsg && (
            <div className="stage-overlay">
              <div className="spinner" />
              <div style={{ fontFamily: 'var(--font-display)', fontSize: '1.1rem', fontWeight: 700 }}>
                Preparando Las Rarezas en Español...
              </div>
              <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', maxWidth: 420 }}>
                {bootStatus
                  ? bootStatus
                  : (
                    <>
                      Cargando núcleo{' '}
                      <strong>
                        {settings.core === 'desmume2015'
                          ? 'DeSmuME 2015 Turbo'
                          : settings.core === 'desmume'
                            ? 'DeSmuME moderno'
                            : 'melonDS'}
                      </strong>{' '}
                      y restaurando tu partida persistente.
                    </>
                  )}
              </div>
            </div>
          )}

          {errorMsg && (
            <div className="stage-overlay">
              <AlertTriangle size={34} color="#fca5a5" />
              <div style={{ fontWeight: 700, fontSize: '1.05rem', color: '#fecaca' }}>
                No se pudo iniciar el emulador
              </div>
              <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', maxWidth: 440 }}>
                {errorMsg}
              </div>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => window.location.reload()}
              >
                <RotateCcw size={15} /> Reintentar
              </button>
            </div>
          )}

          {!booting && !errorMsg && settings.showHudHints && !compact && (
            <div className="hud-hints-bar">
              {stylusModeActive ? (
                <>
                  <span style={{ color: '#86efac', fontWeight: 700 }}>Modo Lápiz Táctil</span>
                  <span>
                    <kbd>Stick Der</kbd> Mover puntero
                  </span>
                  <span>
                    <kbd>{gamepadFamily === 'playstation' ? 'R2 / ✕' : 'RT / A'}</kbd> Tocar y arrastrar
                  </span>
                  <span>
                    <kbd>{gamepadFamily === 'playstation' ? 'Soltar L2 / R3' : 'Soltar LT / R3'}</kbd> Volver a cámara
                  </span>
                </>
              ) : gamepadFamily === 'playstation' ? (
                <>
                  <span>
                    <kbd>Stick Izq</kbd> Mover
                  </span>
                  <span>
                    <kbd>Stick Der</kbd> Cámara
                  </span>
                  <span>
                    <kbd>✕</kbd> Aceptar
                  </span>
                  <span>
                    <kbd>○</kbd> Correr
                  </span>
                  <span>
                    <kbd>L2 / R3</kbd> Lápiz táctil
                  </span>
                  <span>
                    <kbd>R2</kbd> 2×
                  </span>
                  <span>
                    <kbd>Touchpad</kbd> Vista
                  </span>
                </>
              ) : gamepadFamily ? (
                <>
                  <span>
                    <kbd>Stick Izq</kbd> Mover
                  </span>
                  <span>
                    <kbd>Stick Der</kbd> Cámara
                  </span>
                  <span>
                    <kbd>A</kbd> Aceptar
                  </span>
                  <span>
                    <kbd>B</kbd> Correr
                  </span>
                  <span>
                    <kbd>LT / R3</kbd> Lápiz táctil
                  </span>
                  <span>
                    <kbd>RT</kbd> 2×
                  </span>
                </>
              ) : (
                <>
                  <span>
                    <kbd>Flechas</kbd> Mover
                  </span>
                  <span>
                    <kbd>X</kbd> Aceptar
                  </span>
                  <span>
                    <kbd>Z</kbd> Cancelar
                  </span>
                  <span>
                    <kbd>M</kbd> Soplar mic
                  </span>
                  <span>
                    <kbd>F5</kbd> / <kbd>F8</kbd> Rápido
                  </span>
                  <span>
                    <kbd>F9</kbd> Cambiar vista
                  </span>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    );
  },
);
