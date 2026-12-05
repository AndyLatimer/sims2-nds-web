import { useEffect, useRef, useState } from 'react';
import { PAD } from '../components/TouchControls';
import type { GamepadButtonLayout, GamepadFamily, ScreenLayout } from '../types';

export interface GamepadStatus {
  connected: boolean;
  name: string | null;
  family: GamepadFamily | null;
  count: number;
  stylusMode: boolean;
}

export interface StylusPosition {
  visible: boolean;
  nx: number;
  ny: number;
  pressed: boolean;
}

interface UseGamepadOptions {
  enabled: boolean;
  layout: GamepadButtonLayout;
  screenLayout: ScreenLayout;
  stylusEnabled: boolean;
  rumbleEnabled: boolean;
  onButtonInput: (index: number, pressed: boolean) => void;
  onStylusMove: (pos: StylusPosition) => void;
  onStylusEvent: (nx: number, ny: number, phase: 'down' | 'move' | 'up', pressed: boolean) => void;
  onSwapScreen: () => void;
  onFastForwardHold: (active: boolean) => void;
  onQuickSave: () => void;
  onQuickLoad: () => void;
  onToggleMenu?: () => void;
  onStylusModeChange?: (active: boolean, locked: boolean) => void;
  onConnectChange?: (
    connected: boolean,
    name: string | null,
    family: GamepadFamily | null,
  ) => void;
}

const STICK_DEADZONE = 0.26;
const CAMERA_DEADZONE = 0.34;
const RIGHT_STICK_DEADZONE = 0.16;
const STYLUS_MIN_SPEED = 0.2;
const STYLUS_MAX_SPEED = 0.92;

interface Bounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

function getTouchScreenBounds(screenLayout: ScreenLayout): Bounds {
  switch (screenLayout) {
    case 'left/right':
      return { minX: 0.505, maxX: 0.992, minY: 0.01, maxY: 0.99 };
    case 'top/bottom':
      return { minX: 0.01, maxX: 0.99, minY: 0.505, maxY: 0.992 };
    case 'hybrid/top':
      return { minX: 0.755, maxX: 0.992, minY: 0.01, maxY: 0.99 };
    case 'bottom only':
    case 'top only':
    default:
      return { minX: 0.01, maxX: 0.99, minY: 0.01, maxY: 0.99 };
  }
}

function clampToBounds(x: number, y: number, b: Bounds): { x: number; y: number } {
  return {
    x: Math.max(b.minX, Math.min(b.maxX, x)),
    y: Math.max(b.minY, Math.min(b.maxY, y)),
  };
}

function centerOfBounds(b: Bounds): { x: number; y: number } {
  return {
    x: (b.minX + b.maxX) / 2,
    y: (b.minY + b.maxY) / 2,
  };
}

export function detectGamepadFamily(id: string): GamepadFamily {
  const s = id.toLowerCase();
  if (
    s.includes('dualsense') ||
    s.includes('dualshock') ||
    s.includes('wireless controller') ||
    s.includes('playstation') ||
    s.includes('ps5') ||
    s.includes('ps4') ||
    s.includes('054c')
  ) {
    return 'playstation';
  }
  if (s.includes('xbox') || s.includes('xinput') || s.includes('045e')) {
    return 'xbox';
  }
  if (
    s.includes('nintendo') ||
    s.includes('joy-con') ||
    s.includes('pro controller') ||
    s.includes('057e')
  ) {
    return 'nintendo';
  }
  return 'generic';
}

function cleanGamepadName(raw: string, family: GamepadFamily): string {
  const lower = raw.toLowerCase();
  if (lower.includes('dualsense edge')) return 'DualSense Edge (PS5)';
  if (lower.includes('dualsense') || lower.includes('0ce6')) return 'DualSense (PS5)';
  if (lower.includes('dualshock 4') || lower.includes('09cc') || lower.includes('05c4')) {
    return 'DualShock 4 (PS4)';
  }
  const trimmed = raw
    .replace(/\s*\((?:STANDARD GAMEPAD|Vendor:[^)]+)\)\s*/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (family === 'playstation' && /^wireless controller$/i.test(trimmed)) {
    return 'DualSense / PlayStation';
  }
  return trimmed.slice(0, 42) || 'Mando estándar';
}

function isBtnPressed(gp: Gamepad, idx: number, threshold = 0.45): boolean {
  const b = gp.buttons[idx];
  if (!b) return false;
  return Boolean(b.pressed || b.value >= threshold);
}

type HapticKind = 'tap' | 'swap' | 'save' | 'load' | 'mic';

interface RumbleActuator {
  playEffect?: (
    type: string,
    params: {
      startDelay?: number;
      duration: number;
      weakMagnitude: number;
      strongMagnitude: number;
    },
  ) => Promise<unknown>;
}

function playHaptic(gp: Gamepad, enabled: boolean, kind: HapticKind): void {
  if (!enabled) return;
  const actuator = (gp as Gamepad & { vibrationActuator?: RumbleActuator }).vibrationActuator;
  if (!actuator || typeof actuator.playEffect !== 'function') return;
  try {
    switch (kind) {
      case 'tap':
        actuator
          .playEffect('dual-rumble', { duration: 20, weakMagnitude: 0.25, strongMagnitude: 0.05 })
          .catch(() => {});
        break;
      case 'swap':
        actuator
          .playEffect('dual-rumble', { duration: 35, weakMagnitude: 0.34, strongMagnitude: 0.12 })
          .catch(() => {});
        break;
      case 'save':
        actuator
          .playEffect('dual-rumble', { duration: 55, weakMagnitude: 0.55, strongMagnitude: 0.25 })
          .catch(() => {});
        window.setTimeout(() => {
          actuator
            .playEffect?.('dual-rumble', {
              duration: 70,
              weakMagnitude: 0.62,
              strongMagnitude: 0.32,
            })
            .catch(() => {});
        }, 95);
        break;
      case 'load':
        actuator
          .playEffect('dual-rumble', { duration: 60, weakMagnitude: 0.42, strongMagnitude: 0.2 })
          .catch(() => {});
        break;
      case 'mic':
        actuator
          .playEffect('dual-rumble', { duration: 85, weakMagnitude: 0.16, strongMagnitude: 0.04 })
          .catch(() => {});
        break;
    }
  } catch {
    /* ignorar */
  }
}

/**
 * Controles DualSense / Twin-Stick modernos para Los Sims 2 NDS:
 *
 * Modo normal (exploración):
 *  - Stick Izq / Cruceta -> Mover al Sim (8 direcciones)
 *  - Stick Derecho (← / →) -> Girar la cámara (DS L / R)
 *  - ✕ (A) -> Aceptar/Interactuar | ○ (B) -> Correr/Cancelar | □ -> Acción | △ -> Inventario
 *  - L1 / R1 -> DS L / R | Options -> Pausa | Create -> Mapa
 *  - R2 (mantener) -> Velocidad 2x
 *  - Touchpad DualSense -> Cambiar vista de pantalla (Solo 3D / Solo Táctil / Dual)
 *  - L3 -> Soplar micrófono | Create + R1 / L1 -> Guardado / Carga rápida
 *
 * Modo Lápiz Táctil (mantener L2, pulsar R3 para fijar/soltar, o automático en vista "Solo Táctil"):
 *  - El puntero queda acotado exactamente dentro de la pantalla táctil de la DS
 *  - Stick Derecho -> Mueve el lápiz táctil con curva de precisión suave
 *  - R2 o ✕ -> Toca / arrastra en la pantalla táctil
 */
export function useGamepad(options: UseGamepadOptions): GamepadStatus {
  const [status, setStatus] = useState<GamepadStatus>({
    connected: false,
    name: null,
    family: null,
    count: 0,
    stylusMode: false,
  });

  const optsRef = useRef(options);
  optsRef.current = options;

  const prevConnectedRef = useRef(false);
  const prevNameRef = useRef<string | null>(null);
  const prevStylusModeRef = useRef(false);

  useEffect(() => {
    const readActiveGamepads = (): Gamepad[] => {
      if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') {
        return [];
      }
      const raw = navigator.getGamepads();
      const active: Gamepad[] = [];
      for (let i = 0; i < raw.length; i++) {
        const gp = raw[i];
        if (gp && gp.connected) active.push(gp);
      }
      return active;
    };

    const syncConnectionStatus = () => {
      const pads = readActiveGamepads();
      const connected = pads.length > 0;
      const family = connected ? detectGamepadFamily(pads[0].id) : null;
      const name = connected && family ? cleanGamepadName(pads[0].id, family) : null;
      if (connected !== prevConnectedRef.current || name !== prevNameRef.current) {
        prevConnectedRef.current = connected;
        prevNameRef.current = name;
        setStatus((prev) => ({ ...prev, connected, name, family, count: pads.length }));
        optsRef.current.onConnectChange?.(connected, name, family);
      }
    };

    window.addEventListener('gamepadconnected', syncConnectionStatus);
    window.addEventListener('gamepaddisconnected', syncConnectionStatus);
    syncConnectionStatus();

    const dsState = new Map<number, boolean>();
    let prevR2Ff = false;
    let prevR3 = false;
    let prevTouchpad = false;
    let prevPsBtn = false;
    let prevStylusTap = false;
    let prevQuickSaveCombo = false;
    let prevQuickLoadCombo = false;
    let lastMicRumble = 0;

    let stylusLocked = false;
    let lastScreenLayout = optsRef.current.screenLayout;
    const initCenter = centerOfBounds(getTouchScreenBounds(lastScreenLayout));
    let stylusX = initCenter.x;
    let stylusY = initCenter.y;
    let stylusVisible = false;
    let stylusPressed = false;
    let lastFrameTime = performance.now();

    const setDsButton = (index: number, next: boolean) => {
      const prev = dsState.get(index) ?? false;
      if (prev !== next) {
        dsState.set(index, next);
        optsRef.current.onButtonInput(index, next);
      }
    };

    const releaseAll = () => {
      for (const [idx, pressed] of dsState.entries()) {
        if (pressed) {
          dsState.set(idx, false);
          optsRef.current.onButtonInput(idx, false);
        }
      }
      if (prevR2Ff) {
        prevR2Ff = false;
        optsRef.current.onFastForwardHold(false);
      }
      if (stylusPressed) {
        stylusPressed = false;
        optsRef.current.onStylusEvent(stylusX, stylusY, 'up', false);
      }
      if (stylusVisible) {
        stylusVisible = false;
        optsRef.current.onStylusMove({ visible: false, nx: stylusX, ny: stylusY, pressed: false });
      }
      if (prevStylusModeRef.current) {
        prevStylusModeRef.current = false;
        setStatus((prev) => ({ ...prev, stylusMode: false }));
      }
      stylusLocked = false;
      prevR3 = false;
      prevTouchpad = false;
      prevPsBtn = false;
      prevStylusTap = false;
      prevQuickSaveCombo = false;
      prevQuickLoadCombo = false;
    };

    const onVisibility = () => {
      if (document.visibilityState === 'hidden') releaseAll();
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('blur', releaseAll);

    let rafId = 0;
    let lastPollCheck = 0;

    const tick = (now: number) => {
      rafId = window.requestAnimationFrame(tick);
      const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameTime) / 1000));
      lastFrameTime = now;

      if (now - lastPollCheck > 600) {
        lastPollCheck = now;
        syncConnectionStatus();
      }

      if (!optsRef.current.enabled) {
        if (dsState.size > 0 || prevR2Ff || stylusVisible) releaseAll();
        return;
      }

      const pads = readActiveGamepads();
      if (pads.length === 0) {
        if (dsState.size > 0 || prevR2Ff || stylusVisible) releaseAll();
        return;
      }

      const gp = pads[0];
      const rumble = optsRef.current.rumbleEnabled;
      const mode = optsRef.current.layout;
      const screenLayout = optsRef.current.screenLayout;

      // Si cambió la disposición de pantallas, recentra el lápiz dentro de la nueva pantalla táctil
      if (screenLayout !== lastScreenLayout) {
        lastScreenLayout = screenLayout;
        const c = centerOfBounds(getTouchScreenBounds(screenLayout));
        stylusX = c.x;
        stylusY = c.y;
        // Al salir de Solo Táctil, suelta el bloqueo para volver a cámara directamente
        if (screenLayout !== 'bottom only') {
          stylusLocked = false;
        }
      }

      const lx = gp.axes[0] ?? 0;
      const ly = gp.axes[1] ?? 0;
      const rx = gp.axes[2] ?? 0;
      const ry = gp.axes[3] ?? 0;

      // 1. D-Pad + Stick izquierdo -> Cruceta DS (8 direcciones)
      setDsButton(PAD.UP, isBtnPressed(gp, 12) || ly < -STICK_DEADZONE);
      setDsButton(PAD.DOWN, isBtnPressed(gp, 13) || ly > STICK_DEADZONE);
      setDsButton(PAD.LEFT, isBtnPressed(gp, 14) || lx < -STICK_DEADZONE);
      setDsButton(PAD.RIGHT, isBtnPressed(gp, 15) || lx > STICK_DEADZONE);

      // 2. Comprobar activación del Modo Lápiz Táctil:
      //    - Mantener L2 (rápido y temporal)
      //    - Pulsar R3 (fijar / soltar)
      //    - Automático cuando estás en vista "Solo Táctil"
      const l2 = isBtnPressed(gp, 6, 0.35);
      const r2 = isBtnPressed(gp, 7, 0.35);
      const r3 = isBtnPressed(gp, 11);

      if (optsRef.current.stylusEnabled && r3 && !prevR3) {
        stylusLocked = !stylusLocked;
        playHaptic(gp, rumble, 'swap');
        optsRef.current.onStylusModeChange?.(stylusLocked, stylusLocked);
      }
      prevR3 = r3;

      const autoBottomStylus = screenLayout === 'bottom only';
      const stylusModeActive =
        optsRef.current.stylusEnabled &&
        screenLayout !== 'top only' &&
        (l2 || stylusLocked || autoBottomStylus);

      if (stylusModeActive !== prevStylusModeRef.current) {
        prevStylusModeRef.current = stylusModeActive;
        setStatus((prev) => ({ ...prev, stylusMode: stylusModeActive }));
        if (stylusModeActive) {
          // Centra si acaba de aparecer y suelta fast-forward si estaba pulsado
          const bounds = getTouchScreenBounds(screenLayout);
          const clamped = clampToBounds(stylusX, stylusY, bounds);
          stylusX = clamped.x;
          stylusY = clamped.y;
          stylusVisible = true;
          optsRef.current.onStylusMove({
            visible: true,
            nx: stylusX,
            ny: stylusY,
            pressed: false,
          });
          if (prevR2Ff) {
            prevR2Ff = false;
            optsRef.current.onFastForwardHold(false);
          }
        } else {
          if (stylusPressed) {
            stylusPressed = false;
            prevStylusTap = false;
            optsRef.current.onStylusEvent(stylusX, stylusY, 'up', false);
          }
          if (stylusVisible) {
            stylusVisible = false;
            optsRef.current.onStylusMove({
              visible: false,
              nx: stylusX,
              ny: stylusY,
              pressed: false,
            });
          }
        }
      }

      // 3. Botones frontales (en Modo Lápiz, ✕ toca la pantalla en vez de pulsar A del juego)
      const south = isBtnPressed(gp, 0);
      const east = isBtnPressed(gp, 1);
      const west = isBtnPressed(gp, 2);
      const north = isBtnPressed(gp, 3);

      if (stylusModeActive) {
        setDsButton(PAD.A, false);
        setDsButton(PAD.B, east);
        setDsButton(PAD.X, mode === 'modern' ? west : north);
        setDsButton(PAD.Y, mode === 'modern' ? north : west);
      } else if (mode === 'nintendo') {
        setDsButton(PAD.A, east);
        setDsButton(PAD.B, south);
        setDsButton(PAD.X, north);
        setDsButton(PAD.Y, west);
      } else if (mode === 'modern') {
        setDsButton(PAD.A, south);
        setDsButton(PAD.B, east);
        setDsButton(PAD.X, west);
        setDsButton(PAD.Y, north);
      } else {
        setDsButton(PAD.A, south);
        setDsButton(PAD.B, east);
        setDsButton(PAD.X, north);
        setDsButton(PAD.Y, west);
      }

      // 4. L1 / R1 + Stick Derecho (Cámara en modo normal!) + Create / Options + combos rápidos
      const selectHeld = isBtnPressed(gp, 8);
      const startHeld = isBtnPressed(gp, 9);
      const l1Held = isBtnPressed(gp, 4);
      const r1Held = isBtnPressed(gp, 5);

      const quickSaveCombo = selectHeld && r1Held;
      const quickLoadCombo = selectHeld && l1Held;

      if (quickSaveCombo && !prevQuickSaveCombo) {
        playHaptic(gp, rumble, 'save');
        optsRef.current.onQuickSave();
      }
      if (quickLoadCombo && !prevQuickLoadCombo) {
        playHaptic(gp, rumble, 'load');
        optsRef.current.onQuickLoad();
      }
      prevQuickSaveCombo = quickSaveCombo;
      prevQuickLoadCombo = quickLoadCombo;

      const inCombo = quickSaveCombo || quickLoadCombo;
      // En modo normal, el Stick Derecho (izquierda / derecha) gira la cámara igual que L / R
      const camLeft = !stylusModeActive && rx < -CAMERA_DEADZONE;
      const camRight = !stylusModeActive && rx > CAMERA_DEADZONE;

      setDsButton(PAD.L, (!inCombo && l1Held) || camLeft);
      setDsButton(PAD.R, (!inCombo && r1Held) || camRight);
      setDsButton(PAD.SELECT, !inCombo && selectHeld);
      setDsButton(PAD.START, startHeld);

      // 5. L3 = Micrófono (soplar) con vibración suave
      const micHeld = isBtnPressed(gp, 10);
      setDsButton(PAD.MIC, micHeld);
      if (micHeld && now - lastMicRumble > 160) {
        lastMicRumble = now;
        playHaptic(gp, rumble, 'mic');
      }

      // 6. Botón PS / Home (btn 16) -> Menú de la app
      const psBtn = isBtnPressed(gp, 16);
      if (psBtn && !prevPsBtn) {
        optsRef.current.onToggleMenu?.();
      }
      prevPsBtn = psBtn;

      // 7. DualSense Touchpad click (btn 17) -> Cambiar vista de pantalla al instante
      const touchpadClick = isBtnPressed(gp, 17);
      if (touchpadClick && !prevTouchpad) {
        playHaptic(gp, rumble, 'swap');
        optsRef.current.onSwapScreen();
      }
      prevTouchpad = touchpadClick;

      // 8. En modo normal: R2 = Velocidad 2x | En Modo Lápiz: Stick Der mueve y R2/✕ toca
      if (!stylusModeActive) {
        if (r2 !== prevR2Ff) {
          prevR2Ff = r2;
          optsRef.current.onFastForwardHold(r2);
        }
      } else {
        const bounds = getTouchScreenBounds(screenLayout);
        const rMag = Math.hypot(rx, ry);
        let moved = false;

        if (rMag > RIGHT_STICK_DEADZONE) {
          const norm = Math.min(1, (rMag - RIGHT_STICK_DEADZONE) / (1 - RIGHT_STICK_DEADZONE));
          const speed =
            STYLUS_MIN_SPEED + (STYLUS_MAX_SPEED - STYLUS_MIN_SPEED) * Math.pow(norm, 1.65);
          // Escala velocidad horizontal/vertical al tamaño de la zona táctil para que se sienta uniforme
          const spanX = bounds.maxX - bounds.minX;
          const spanY = bounds.maxY - bounds.minY;
          const ux = rx / rMag;
          const uy = ry / rMag;
          const next = clampToBounds(
            stylusX + ux * speed * spanX * dt * 1.4,
            stylusY + uy * speed * spanY * dt * 1.4,
            bounds,
          );
          stylusX = next.x;
          stylusY = next.y;
          moved = true;
        }

        const tapNow = r2 || south;
        if (tapNow !== prevStylusTap) {
          prevStylusTap = tapNow;
          stylusPressed = tapNow;
          if (tapNow) playHaptic(gp, rumble, 'tap');
          optsRef.current.onStylusEvent(stylusX, stylusY, tapNow ? 'down' : 'up', tapNow);
          optsRef.current.onStylusMove({
            visible: true,
            nx: stylusX,
            ny: stylusY,
            pressed: stylusPressed,
          });
        } else if (moved) {
          if (stylusPressed) {
            optsRef.current.onStylusEvent(stylusX, stylusY, 'move', true);
          }
          optsRef.current.onStylusMove({
            visible: true,
            nx: stylusX,
            ny: stylusY,
            pressed: stylusPressed,
          });
        }
      }
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('gamepadconnected', syncConnectionStatus);
      window.removeEventListener('gamepaddisconnected', syncConnectionStatus);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('blur', releaseAll);
      releaseAll();
    };
  }, []);

  return status;
}
