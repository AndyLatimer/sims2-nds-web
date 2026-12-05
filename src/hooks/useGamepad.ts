import { useEffect, useRef, useState } from 'react';
import { PAD } from '../components/TouchControls';
import type { GamepadButtonLayout } from '../types';

export interface GamepadStatus {
  connected: boolean;
  name: string | null;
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
  stylusEnabled: boolean;
  onButtonInput: (index: number, pressed: boolean) => void;
  onStylusMove: (pos: StylusPosition) => void;
  onStylusEvent: (nx: number, ny: number, phase: 'down' | 'move' | 'up', pressed: boolean) => void;
  onSwapScreen: () => void;
  onFastForwardHold: (active: boolean) => void;
  onQuickSave: () => void;
  onQuickLoad: () => void;
  onConnectChange?: (connected: boolean, name: string | null) => void;
}

const STICK_DEADZONE = 0.28;
const RIGHT_STICK_DEADZONE = 0.22;
const STYLUS_SPEED = 0.72; // pantallas por segundo
const STYLUS_IDLE_HIDE_MS = 2600;

function cleanGamepadName(raw: string): string {
  // Limpia códigos de vendor/product entre paréntesis para mostrar un nombre claro
  const trimmed = raw
    .replace(/\s*\((?:STANDARD GAMEPAD|Vendor:[^)]+)\)\s*/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return trimmed.slice(0, 42) || 'Mando estándar';
}

function isBtnPressed(gp: Gamepad, idx: number, threshold = 0.5): boolean {
  const b = gp.buttons[idx];
  if (!b) return false;
  return Boolean(b.pressed || b.value >= threshold);
}

/**
 * Hook plug-and-play para mandos Bluetooth / USB (Xbox, PlayStation, Switch, 8BitDo, GameSir, Backbone...)
 * tanto en PC como en móvil. Usa requestAnimationFrame sin provocar re-renders en React.
 */
export function useGamepad(options: UseGamepadOptions): GamepadStatus {
  const [status, setStatus] = useState<GamepadStatus>({
    connected: false,
    name: null,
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
      const name = connected ? cleanGamepadName(pads[0].id) : null;
      if (connected !== prevConnectedRef.current || name !== prevNameRef.current) {
        prevConnectedRef.current = connected;
        prevNameRef.current = name;
        setStatus({ connected, name, count: pads.length });
        optsRef.current.onConnectChange?.(connected, name);
      }
    };

    window.addEventListener('gamepadconnected', syncConnectionStatus);
    window.addEventListener('gamepaddisconnected', syncConnectionStatus);
    syncConnectionStatus();

    const dsState = new Map<number, boolean>();
    let prevL2 = false;
    let prevR2 = false;
    let prevR3 = false;
    let prevQuickSaveCombo = false;
    let prevQuickLoadCombo = false;

    // Estado del lápiz táctil con el stick derecho
    let stylusX = 0.72;
    let stylusY = 0.62;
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
      if (prevR2) {
        prevR2 = false;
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
      prevR3 = false;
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

      // Comprueba periódicamente conexión por si el navegador no disparó gamepadconnected
      if (now - lastPollCheck > 600) {
        lastPollCheck = now;
        syncConnectionStatus();
      }

      if (!optsRef.current.enabled) {
        if (dsState.size > 0 || prevR2 || stylusVisible) releaseAll();
        return;
      }

      const pads = readActiveGamepads();
      if (pads.length === 0) {
        if (dsState.size > 0 || prevR2 || stylusVisible) releaseAll();
        return;
      }

      const gp = pads[0];
      const lx = gp.axes[0] ?? 0;
      const ly = gp.axes[1] ?? 0;
      const rx = gp.axes[2] ?? 0;
      const ry = gp.axes[3] ?? 0;

      // 1. D-Pad + Stick izquierdo -> Cruceta DS (8 direcciones)
      setDsButton(PAD.UP, isBtnPressed(gp, 12) || ly < -STICK_DEADZONE);
      setDsButton(PAD.DOWN, isBtnPressed(gp, 13) || ly > STICK_DEADZONE);
      setDsButton(PAD.LEFT, isBtnPressed(gp, 14) || lx < -STICK_DEADZONE);
      setDsButton(PAD.RIGHT, isBtnPressed(gp, 15) || lx > STICK_DEADZONE);

      // 2. Botones frontales (A/B/X/Y o ✕/○/△/□)
      const south = isBtnPressed(gp, 0); // Xbox A / PS ✕ / Switch B
      const east = isBtnPressed(gp, 1); // Xbox B / PS ○ / Switch A
      const west = isBtnPressed(gp, 2); // Xbox X / PS □ / Switch Y
      const north = isBtnPressed(gp, 3); // Xbox Y / PS △ / Switch X

      if (optsRef.current.layout === 'nintendo') {
        // Posición física original de Nintendo DS
        setDsButton(PAD.A, east);
        setDsButton(PAD.B, south);
        setDsButton(PAD.X, north);
        setDsButton(PAD.Y, west);
      } else {
        // Estilo Xbox / PlayStation: confirmar con botón inferior (A / ✕), cancelar con derecho (B / ○)
        setDsButton(PAD.A, south);
        setDsButton(PAD.B, east);
        setDsButton(PAD.X, north);
        setDsButton(PAD.Y, west);
      }

      // 3. Gatillos superiores L1/R1 + Select/Start (con combos rápidos Select + L1/R1)
      const selectHeld = isBtnPressed(gp, 8);
      const startHeld = isBtnPressed(gp, 9);
      const l1Held = isBtnPressed(gp, 4);
      const r1Held = isBtnPressed(gp, 5);

      const quickSaveCombo = selectHeld && r1Held;
      const quickLoadCombo = selectHeld && l1Held;

      if (quickSaveCombo && !prevQuickSaveCombo) {
        optsRef.current.onQuickSave();
      }
      if (quickLoadCombo && !prevQuickLoadCombo) {
        optsRef.current.onQuickLoad();
      }
      prevQuickSaveCombo = quickSaveCombo;
      prevQuickLoadCombo = quickLoadCombo;

      // Si está ejecutando combo rápido, no envía L/R/Select al juego
      const inCombo = quickSaveCombo || quickLoadCombo;
      setDsButton(PAD.L, !inCombo && l1Held);
      setDsButton(PAD.R, !inCombo && r1Held);
      setDsButton(PAD.SELECT, !inCombo && selectHeld);
      setDsButton(PAD.START, startHeld);

      // 4. L3 = Micrófono (soplar)
      setDsButton(PAD.MIC, isBtnPressed(gp, 10));

      // 5. L2 (toque) = Cambiar vista de pantalla al instante (Solo 3D / Solo Táctil / Dual)
      const l2 = isBtnPressed(gp, 6, 0.45);
      if (l2 && !prevL2) {
        optsRef.current.onSwapScreen();
      }
      prevL2 = l2;

      // 6. R2 (mantener) = Velocidad 2x (Fast Forward)
      const r2 = isBtnPressed(gp, 7, 0.45);
      if (r2 !== prevR2) {
        prevR2 = r2;
        optsRef.current.onFastForwardHold(r2);
      }

      // 7. Stick derecho + R3 = Lápiz táctil DS virtual (para tocar menús sin soltar el mando)
      if (optsRef.current.stylusEnabled) {
        const rMag = Math.hypot(rx, ry);
        const r3 = isBtnPressed(gp, 11);
        let moved = false;

        if (rMag > RIGHT_STICK_DEADZONE) {
          const scale = (rMag - RIGHT_STICK_DEADZONE) / (1 - RIGHT_STICK_DEADZONE);
          const nx = (rx / rMag) * scale;
          const ny = (ry / rMag) * scale;
          stylusX = Math.max(0.01, Math.min(0.99, stylusX + nx * STYLUS_SPEED * dt));
          stylusY = Math.max(0.01, Math.min(0.99, stylusY + ny * STYLUS_SPEED * dt));
          moved = true;
          stylusVisible = true;
          lastStylusActivity = now;
        }

        if (r3 !== prevR3) {
          prevR3 = r3;
          stylusVisible = true;
          stylusPressed = r3;
          lastStylusActivity = now;
          optsRef.current.onStylusEvent(stylusX, stylusY, r3 ? 'down' : 'up', r3);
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
