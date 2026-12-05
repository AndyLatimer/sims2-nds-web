import { useEffect, useRef, useState } from 'react';
import { PAD } from '../components/TouchControls';
import type { GamepadButtonLayout, GamepadFamily, ScreenLayout } from '../types';

export interface GamepadStatus {
  connected: boolean;
  name: string | null;
  family: GamepadFamily | null;
  count: number;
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
  onConnectChange?: (
    connected: boolean,
    name: string | null,
    family: GamepadFamily | null,
  ) => void;
}

const STICK_DEADZONE = 0.26;
const RIGHT_STICK_DEADZONE = 0.18;
const STYLUS_MIN_SPEED = 0.22; // precisión fina en movimientos suaves
const STYLUS_MAX_SPEED = 1.05; // desplazamiento rápido al empujar al tope
const STYLUS_IDLE_HIDE_MS = 2600;
const L2_HOLD_THRESHOLD_MS = 220;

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

function defaultStylusAnchor(screenLayout: ScreenLayout): { x: number; y: number } {
  switch (screenLayout) {
    case 'left/right':
      return { x: 0.75, y: 0.5 };
    case 'top/bottom':
      return { x: 0.5, y: 0.75 };
    case 'hybrid/top':
      return { x: 0.84, y: 0.5 };
    case 'bottom only':
    case 'top only':
    default:
      return { x: 0.5, y: 0.5 };
  }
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
          .playEffect('dual-rumble', { duration: 22, weakMagnitude: 0.28, strongMagnitude: 0.05 })
          .catch(() => {});
        break;
      case 'swap':
        actuator
          .playEffect('dual-rumble', { duration: 38, weakMagnitude: 0.35, strongMagnitude: 0.14 })
          .catch(() => {});
        break;
      case 'save':
        actuator
          .playEffect('dual-rumble', { duration: 55, weakMagnitude: 0.55, strongMagnitude: 0.25 })
          .catch(() => {});
        window.setTimeout(() => {
          actuator
            .playEffect?.('dual-rumble', {
              duration: 75,
              weakMagnitude: 0.65,
              strongMagnitude: 0.35,
            })
            .catch(() => {});
        }, 95);
        break;
      case 'load':
        actuator
          .playEffect('dual-rumble', { duration: 65, weakMagnitude: 0.45, strongMagnitude: 0.22 })
          .catch(() => {});
        break;
      case 'mic':
        actuator
          .playEffect('dual-rumble', { duration: 90, weakMagnitude: 0.18, strongMagnitude: 0.04 })
          .catch(() => {});
        break;
    }
  } catch {
    /* ignorar si el navegador no expone dual-rumble */
  }
}

/**
 * Hook plug-and-play modernizado para DualSense (PS5), DualShock 4, Xbox, Switch y mandos móviles.
 * Perfil "modern":
 *  - Stick Izq / Cruceta -> Movimiento 8 direcciones
 *  - ✕ (A) -> Aceptar / Interactuar | ○ (B) -> Cancelar / Correr
 *  - □ (X) -> Acción / Objeto (DS X) | △ (Y) -> Inventario / Menú (DS Y)
 *  - L1 / R1 -> DS L / R | Options -> Start | Create -> Select
 *  - Stick Derecho (curva exponencial de precisión) + R2 (o R3) -> Lápiz táctil DS con háptica
 *  - Touchpad DualSense (btn 17) o toque corto L2 -> Cambiar vista de pantalla al instante
 *  - Mantener L2 (>220ms) -> Velocidad 2x | L3 -> Micrófono
 *  - Create + R1 / L1 -> Guardado / Carga rápida con pulso háptico
 */
export function useGamepad(options: UseGamepadOptions): GamepadStatus {
  const [status, setStatus] = useState<GamepadStatus>({
    connected: false,
    name: null,
    family: null,
    count: 0,
  });

  const optsRef = useRef(options);
  optsRef.current = options;

  const prevConnectedRef = useRef(false);
  const prevNameRef = useRef<string | null>(null);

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
        setStatus({ connected, name, family, count: pads.length });
        optsRef.current.onConnectChange?.(connected, name, family);
      }
    };

    window.addEventListener('gamepadconnected', syncConnectionStatus);
    window.addEventListener('gamepaddisconnected', syncConnectionStatus);
    syncConnectionStatus();

    const dsState = new Map<number, boolean>();
    let l2DownAt = 0;
    let l2HeldFf = false;
    let prevL2 = false;
    let prevR2Classic = false;
    let prevTouchpad = false;
    let prevPsBtn = false;
    let prevStylusTrigger = false;
    let prevQuickSaveCombo = false;
    let prevQuickLoadCombo = false;
    let lastMicRumble = 0;

    const anchor = defaultStylusAnchor(optsRef.current.screenLayout);
    let stylusX = anchor.x;
    let stylusY = anchor.y;
    let stylusVisible = false;
    let stylusPressed = false;
    let lastStylusActivity = 0;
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
      if (l2HeldFf || prevR2Classic) {
        l2HeldFf = false;
        prevR2Classic = false;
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
      prevL2 = false;
      l2DownAt = 0;
      prevTouchpad = false;
      prevPsBtn = false;
      prevStylusTrigger = false;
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
        if (dsState.size > 0 || l2HeldFf || prevR2Classic || stylusVisible) releaseAll();
        return;
      }

      const pads = readActiveGamepads();
      if (pads.length === 0) {
        if (dsState.size > 0 || l2HeldFf || prevR2Classic || stylusVisible) releaseAll();
        return;
      }

      const gp = pads[0];
      const rumble = optsRef.current.rumbleEnabled;
      const mode = optsRef.current.layout;

      const lx = gp.axes[0] ?? 0;
      const ly = gp.axes[1] ?? 0;
      const rx = gp.axes[2] ?? 0;
      const ry = gp.axes[3] ?? 0;

      // 1. D-Pad + Stick izquierdo -> Cruceta DS (8 direcciones)
      setDsButton(PAD.UP, isBtnPressed(gp, 12) || ly < -STICK_DEADZONE);
      setDsButton(PAD.DOWN, isBtnPressed(gp, 13) || ly > STICK_DEADZONE);
      setDsButton(PAD.LEFT, isBtnPressed(gp, 14) || lx < -STICK_DEADZONE);
      setDsButton(PAD.RIGHT, isBtnPressed(gp, 15) || lx > STICK_DEADZONE);

      // 2. Botones frontales (DualSense: 0=✕, 1=○, 2=□, 3=△)
      const south = isBtnPressed(gp, 0);
      const east = isBtnPressed(gp, 1);
      const west = isBtnPressed(gp, 2);
      const north = isBtnPressed(gp, 3);

      if (mode === 'nintendo') {
        setDsButton(PAD.A, east);
        setDsButton(PAD.B, south);
        setDsButton(PAD.X, north);
        setDsButton(PAD.Y, west);
      } else if (mode === 'modern') {
        // Perfil DualSense Moderno:
        // ✕ = Aceptar/Interactuar (DS A), ○ = Cancelar/Correr (DS B)
        // □ = Acción/Herramienta (DS X), △ = Inventario/Menú Sim (DS Y)
        setDsButton(PAD.A, south);
        setDsButton(PAD.B, east);
        setDsButton(PAD.X, west);
        setDsButton(PAD.Y, north);
      } else {
        // Estilo Xbox clásico
        setDsButton(PAD.A, south);
        setDsButton(PAD.B, east);
        setDsButton(PAD.X, north);
        setDsButton(PAD.Y, west);
      }

      // 3. L1 / R1 + Create (Select) / Options (Start) + combos rápidos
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
      setDsButton(PAD.L, !inCombo && l1Held);
      setDsButton(PAD.R, !inCombo && r1Held);
      setDsButton(PAD.SELECT, !inCombo && selectHeld);
      setDsButton(PAD.START, startHeld);

      // 4. L3 = Micrófono (soplar) con vibración suave
      const micHeld = isBtnPressed(gp, 10);
      setDsButton(PAD.MIC, micHeld);
      if (micHeld && now - lastMicRumble > 160) {
        lastMicRumble = now;
        playHaptic(gp, rumble, 'mic');
      }

      // 5. Botón PS / Home (btn 16) -> Menú de la app
      const psBtn = isBtnPressed(gp, 16);
      if (psBtn && !prevPsBtn) {
        optsRef.current.onToggleMenu?.();
      }
      prevPsBtn = psBtn;

      // 6. DualSense Touchpad click (btn 17) -> Cambiar vista de pantalla al instante
      const touchpadClick = isBtnPressed(gp, 17);
      if (touchpadClick && !prevTouchpad) {
        playHaptic(gp, rumble, 'swap');
        optsRef.current.onSwapScreen();
      }
      prevTouchpad = touchpadClick;

      // 7. Gatillos L2 / R2 según perfil
      const l2 = isBtnPressed(gp, 6, 0.35);
      const r2 = isBtnPressed(gp, 7, 0.35);

      if (mode === 'modern') {
        // L2 toque corto (<220ms) = cambiar pantalla | L2 mantener = Velocidad 2x
        if (l2 && !prevL2) {
          l2DownAt = now;
          l2HeldFf = false;
        } else if (l2 && prevL2 && !l2HeldFf && now - l2DownAt >= L2_HOLD_THRESHOLD_MS) {
          l2HeldFf = true;
          optsRef.current.onFastForwardHold(true);
        } else if (!l2 && prevL2) {
          if (l2HeldFf) {
            l2HeldFf = false;
            optsRef.current.onFastForwardHold(false);
          } else {
            playHaptic(gp, rumble, 'swap');
            optsRef.current.onSwapScreen();
          }
        }
        prevL2 = l2;
      } else {
        if (l2 && !prevL2) {
          playHaptic(gp, rumble, 'swap');
          optsRef.current.onSwapScreen();
        }
        prevL2 = l2;

        if (r2 !== prevR2Classic) {
          prevR2Classic = r2;
          optsRef.current.onFastForwardHold(r2);
        }
      }

      // 8. Stick derecho + R2 (en modo moderno) o R3 = Lápiz táctil DS de precisión
      if (optsRef.current.stylusEnabled) {
        const rMag = Math.hypot(rx, ry);
        const r3 = isBtnPressed(gp, 11);
        const stylusTrigger = mode === 'modern' ? r2 || r3 : r3;
        let moved = false;

        if (rMag > RIGHT_STICK_DEADZONE) {
          // Si estaba oculto, lo posicionamos sobre la pantalla táctil activa
          if (!stylusVisible) {
            const nextAnchor = defaultStylusAnchor(optsRef.current.screenLayout);
            stylusX = nextAnchor.x;
            stylusY = nextAnchor.y;
          }
          const norm = Math.min(1, (rMag - RIGHT_STICK_DEADZONE) / (1 - RIGHT_STICK_DEADZONE));
          // Curva exponencial suave: micro-ajustes precisos en menús, barrido ágil al empujar al borde
          const speed = STYLUS_MIN_SPEED + (STYLUS_MAX_SPEED - STYLUS_MIN_SPEED) * Math.pow(norm, 1.7);
          const ux = rx / rMag;
          const uy = ry / rMag;
          stylusX = Math.max(0.01, Math.min(0.99, stylusX + ux * speed * dt));
          stylusY = Math.max(0.01, Math.min(0.99, stylusY + uy * speed * dt));
          moved = true;
          stylusVisible = true;
          lastStylusActivity = now;
        }

        if (stylusTrigger !== prevStylusTrigger) {
          prevStylusTrigger = stylusTrigger;
          if (!stylusVisible) {
            const nextAnchor = defaultStylusAnchor(optsRef.current.screenLayout);
            stylusX = nextAnchor.x;
            stylusY = nextAnchor.y;
          }
          stylusVisible = true;
          stylusPressed = stylusTrigger;
          lastStylusActivity = now;
          if (stylusTrigger) playHaptic(gp, rumble, 'tap');
          optsRef.current.onStylusEvent(
            stylusX,
            stylusY,
            stylusTrigger ? 'down' : 'up',
            stylusTrigger,
          );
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
        } else if (stylusVisible && !stylusPressed && now - lastStylusActivity > STYLUS_IDLE_HIDE_MS) {
          stylusVisible = false;
          optsRef.current.onStylusMove({
            visible: false,
            nx: stylusX,
            ny: stylusY,
            pressed: false,
          });
        }
      } else if (stylusVisible) {
        stylusVisible = false;
        stylusPressed = false;
        optsRef.current.onStylusMove({ visible: false, nx: stylusX, ny: stylusY, pressed: false });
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
