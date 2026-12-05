import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeftRight, Mic } from 'lucide-react';
import type { ControlsScale, TouchPadStyle } from '../types';

/** Índices RetroPad que usa EmulatorJS / libretro */
export const PAD = {
  B: 0,
  Y: 1,
  SELECT: 2,
  START: 3,
  UP: 4,
  DOWN: 5,
  LEFT: 6,
  RIGHT: 7,
  A: 8,
  X: 9,
  L: 10,
  R: 11,
  MIC: 14, // L3 = micrófono en el núcleo DeSmuME
} as const;

type PadMode = 'docked' | 'floating';

interface TouchControlsProps {
  mode: PadMode;
  padStyle: TouchPadStyle;
  scale: ControlsScale;
  opacity: number;
  haptics: boolean;
  swapLabel?: string;
  onSwapScreen?: () => void;
  onInput: (index: number, pressed: boolean) => void;
}

const SCALE_PX: Record<ControlsScale, number> = { s: 114, m: 136, l: 158 };

interface Direction {
  index: number;
  angle: number; // grados, 0 = derecha, 90 = abajo
}

const DPAD_DIRS: Direction[] = [
  { index: PAD.RIGHT, angle: 0 },
  { index: PAD.DOWN, angle: 90 },
  { index: PAD.LEFT, angle: 180 },
  { index: PAD.UP, angle: 270 },
];

// Disposición de botones de la Nintendo DS: X arriba, A derecha, B abajo, Y izquierda
const FACE_DIRS: Direction[] = [
  { index: PAD.A, angle: 0 },
  { index: PAD.B, angle: 90 },
  { index: PAD.Y, angle: 180 },
  { index: PAD.X, angle: 270 },
];

function angularDistance(a: number, b: number): number {
  const d = Math.abs(a - b) % 360;
  return d > 180 ? 360 - d : d;
}

function vibrate(enabled: boolean) {
  if (enabled && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(8);
    } catch {
      /* ignorar */
    }
  }
}

function useReleaseOnHide(releaseAll: () => void) {
  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === 'hidden') releaseAll();
    };
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('blur', releaseAll);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('blur', releaseAll);
      releaseAll();
    };
  }, [releaseAll]);
}

function usePadZone(
  resolve: (el: HTMLElement, x: number, y: number) => number[],
  onInput: (index: number, pressed: boolean) => void,
  haptics: boolean,
) {
  const pointers = useRef(new Map<number, number[]>());
  const pressed = useRef(new Set<number>());
  const [active, setActive] = useState<Set<number>>(new Set());

  const commit = useCallback(() => {
    const next = new Set<number>();
    for (const list of pointers.current.values()) list.forEach((i) => next.add(i));
    let newPress = false;
    for (const i of next) {
      if (!pressed.current.has(i)) {
        onInput(i, true);
        newPress = true;
      }
    }
    for (const i of pressed.current) {
      if (!next.has(i)) onInput(i, false);
    }
    if (newPress) vibrate(haptics);
    pressed.current = next;
    setActive(new Set(next));
  }, [onInput, haptics]);

  const handlers = {
    onPointerDown: (e: React.PointerEvent<HTMLElement>) => {
      e.preventDefault();
      e.stopPropagation();
      e.currentTarget.setPointerCapture?.(e.pointerId);
      pointers.current.set(e.pointerId, resolve(e.currentTarget, e.clientX, e.clientY));
      commit();
    },
    onPointerMove: (e: React.PointerEvent<HTMLElement>) => {
      if (!pointers.current.has(e.pointerId)) return;
      e.preventDefault();
      e.stopPropagation();
      pointers.current.set(e.pointerId, resolve(e.currentTarget, e.clientX, e.clientY));
      commit();
    },
    onPointerUp: (e: React.PointerEvent<HTMLElement>) => {
      pointers.current.delete(e.pointerId);
      commit();
    },
    onPointerCancel: (e: React.PointerEvent<HTMLElement>) => {
      pointers.current.delete(e.pointerId);
      commit();
    },
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  };

  const releaseAll = useCallback(() => {
    pointers.current.clear();
    commit();
  }, [commit]);

  return { handlers, active, releaseAll };
}

function radialResolver(dirs: Direction[], maxAngle: number, deadZone: number) {
  return (el: HTMLElement, x: number, y: number): number[] => {
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = x - cx;
    const dy = y - cy;
    const dist = Math.hypot(dx, dy);
    if (dist < (rect.width / 2) * deadZone) return [];
    const angle = ((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360;
    return dirs.filter((d) => angularDistance(angle, d.angle) < maxAngle).map((d) => d.index);
  };
}

const resolveDpad = radialResolver(DPAD_DIRS, 67.5, 0.16);
const resolveFace = radialResolver(FACE_DIRS, 56, 0.12);

/** Joystick virtual estilo juego móvil nativo (8 direcciones suaves + indicadores luminosos) */
function VirtualJoystick(props: {
  onInput: TouchControlsProps['onInput'];
  haptics: boolean;
}) {
  const activePointer = useRef<number | null>(null);
  const pressed = useRef(new Set<number>());
  const [knob, setKnob] = useState({ x: 0, y: 0, engaged: false });
  const [activeDirs, setActiveDirs] = useState<Set<number>>(new Set());

  const applyDirs = useCallback(
    (dirs: number[]) => {
      const next = new Set(dirs);
      let newlyPressed = false;
      for (const i of next) {
        if (!pressed.current.has(i)) {
          props.onInput(i, true);
          newlyPressed = true;
        }
      }
      for (const i of pressed.current) {
        if (!next.has(i)) props.onInput(i, false);
      }
      if (newlyPressed) vibrate(props.haptics);
      pressed.current = next;
      setActiveDirs(new Set(next));
    },
    [props.onInput, props.haptics],
  );

  const releaseAll = useCallback(() => {
    activePointer.current = null;
    applyDirs([]);
    setKnob({ x: 0, y: 0, engaged: false });
  }, [applyDirs]);

  useReleaseOnHide(releaseAll);

  const updateFromPointer = (el: HTMLElement, clientX: number, clientY: number) => {
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const maxRadius = rect.width * 0.34;
    const dist = Math.hypot(dx, dy);
    const clampedDist = Math.min(dist, maxRadius);
    const rad = Math.atan2(dy, dx);
    setKnob({
      x: dist > 0 ? Math.cos(rad) * clampedDist : 0,
      y: dist > 0 ? Math.sin(rad) * clampedDist : 0,
      engaged: true,
    });
    if (dist < rect.width * 0.11) {
      applyDirs([]);
      return;
    }
    const deg = ((rad * 180) / Math.PI + 360) % 360;
    const dirs = DPAD_DIRS.filter((d) => angularDistance(deg, d.angle) < 67.5).map((d) => d.index);
    applyDirs(dirs);
  };

  return (
    <div
      className={`tc-joystick ${knob.engaged ? 'engaged' : ''}`}
      aria-label="Joystick táctil"
      onPointerDown={(e) => {
        e.preventDefault();
        e.stopPropagation();
        activePointer.current = e.pointerId;
        e.currentTarget.setPointerCapture?.(e.pointerId);
        updateFromPointer(e.currentTarget, e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (activePointer.current !== e.pointerId) return;
        e.preventDefault();
        e.stopPropagation();
        updateFromPointer(e.currentTarget, e.clientX, e.clientY);
      }}
      onPointerUp={(e) => {
        if (activePointer.current === e.pointerId) releaseAll();
      }}
      onPointerCancel={(e) => {
        if (activePointer.current === e.pointerId) releaseAll();
      }}
      onContextMenu={(e) => e.preventDefault()}
    >
      <div className="tc-joy-ring">
        <span className={`tc-joy-arrow up ${activeDirs.has(PAD.UP) ? 'on' : ''}`}>▲</span>
        <span className={`tc-joy-arrow down ${activeDirs.has(PAD.DOWN) ? 'on' : ''}`}>▼</span>
        <span className={`tc-joy-arrow left ${activeDirs.has(PAD.LEFT) ? 'on' : ''}`}>◀</span>
        <span className={`tc-joy-arrow right ${activeDirs.has(PAD.RIGHT) ? 'on' : ''}`}>▶</span>
      </div>
      <div
        className="tc-joy-knob"
        style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
      />
    </div>
  );
}

function DPad(props: { onInput: TouchControlsProps['onInput']; haptics: boolean }) {
  const { handlers, active, releaseAll } = usePadZone(resolveDpad, props.onInput, props.haptics);
  useReleaseOnHide(releaseAll);
  const on = (i: number) => (active.has(i) ? 'on' : '');
  return (
    <div className="tc-dpad" {...handlers} aria-label="Cruceta">
      <div className={`tc-dpad-arm up ${on(PAD.UP)}`} />
      <div className={`tc-dpad-arm down ${on(PAD.DOWN)}`} />
      <div className={`tc-dpad-arm left ${on(PAD.LEFT)}`} />
      <div className={`tc-dpad-arm right ${on(PAD.RIGHT)}`} />
      <div className="tc-dpad-center" />
    </div>
  );
}

function FaceButtons(props: { onInput: TouchControlsProps['onInput']; haptics: boolean }) {
  const { handlers, active, releaseAll } = usePadZone(resolveFace, props.onInput, props.haptics);
  useReleaseOnHide(releaseAll);
  const on = (i: number) => (active.has(i) ? 'on' : '');
  return (
    <div className="tc-face" {...handlers} aria-label="Botones A B X Y">
      <div className={`tc-face-btn x ${on(PAD.X)}`}>X</div>
      <div className={`tc-face-btn a ${on(PAD.A)}`}>A</div>
      <div className={`tc-face-btn b ${on(PAD.B)}`}>B</div>
      <div className={`tc-face-btn y ${on(PAD.Y)}`}>Y</div>
    </div>
  );
}

function HoldButton(props: {
  index: number;
  className: string;
  label: React.ReactNode;
  ariaLabel: string;
  onInput: TouchControlsProps['onInput'];
  haptics: boolean;
}) {
  const resolver = useCallback(() => [props.index], [props.index]);
  const { handlers, active, releaseAll } = usePadZone(resolver, props.onInput, props.haptics);
  useReleaseOnHide(releaseAll);
  return (
    <div
      className={`${props.className} ${active.size > 0 ? 'on' : ''}`}
      {...handlers}
      role="button"
      aria-label={props.ariaLabel}
    >
      {props.label}
    </div>
  );
}

export function TouchControls({
  mode,
  padStyle,
  scale,
  opacity,
  haptics,
  swapLabel,
  onSwapScreen,
  onInput,
}: TouchControlsProps) {
  const style = {
    '--tc-size': `${SCALE_PX[scale]}px`,
    '--tc-opacity': String(opacity),
  } as React.CSSProperties;

  const shared = { onInput, haptics };

  const leftSide = (
    <div className="tc-cluster left">
      <div className="tc-row">
        <HoldButton index={PAD.L} className="tc-shoulder l" label="L" ariaLabel="Botón L" {...shared} />
        <HoldButton index={PAD.SELECT} className="tc-pill" label="SEL" ariaLabel="Select" {...shared} />
      </div>
      {padStyle === 'joystick' ? <VirtualJoystick {...shared} /> : <DPad {...shared} />}
    </div>
  );

  const rightSide = (
    <div className="tc-cluster right">
      <div className="tc-row">
        <HoldButton
          index={PAD.MIC}
          className="tc-pill mic"
          label={<Mic size={14} />}
          ariaLabel="Soplar al micrófono"
          {...shared}
        />
        <HoldButton index={PAD.START} className="tc-pill" label="START" ariaLabel="Start" {...shared} />
        <HoldButton index={PAD.R} className="tc-shoulder r" label="R" ariaLabel="Botón R" {...shared} />
      </div>
      <FaceButtons {...shared} />
      {onSwapScreen && (
        <button
          type="button"
          className="tc-swap-btn"
          onClick={(e) => {
            e.stopPropagation();
            vibrate(haptics);
            onSwapScreen();
          }}
          aria-label="Cambiar pantalla"
        >
          <ArrowLeftRight size={13} />
          <span>{swapLabel || 'Pantalla'}</span>
        </button>
      )}
    </div>
  );

  if (mode === 'floating') {
    return (
      <div className="tc-floating-overlay" style={style}>
        {leftSide}
        {rightSide}
      </div>
    );
  }

  // En vertical (docked): barra superior compacta con L / SEL / ⇄ / Mic / START / R
  // y abajo solo Joystick + ABXY para regalar +60px de altura extra a las pantallas DS
  return (
    <div className="tc-panel docked-compact" style={style}>
      <div className="tc-top-strip">
        <HoldButton index={PAD.L} className="tc-shoulder l" label="L" ariaLabel="Botón L" {...shared} />
        <HoldButton index={PAD.SELECT} className="tc-pill" label="SEL" ariaLabel="Select" {...shared} />
        {onSwapScreen && (
          <button
            type="button"
            className="tc-swap-btn"
            onClick={(e) => {
              e.stopPropagation();
              vibrate(haptics);
              onSwapScreen();
            }}
            aria-label="Cambiar pantalla"
          >
            <ArrowLeftRight size={12} />
            <span>{swapLabel || 'Vista'}</span>
          </button>
        )}
        <HoldButton
          index={PAD.MIC}
          className="tc-pill mic"
          label={<Mic size={13} />}
          ariaLabel="Soplar al micrófono"
          {...shared}
        />
        <HoldButton index={PAD.START} className="tc-pill" label="START" ariaLabel="Start" {...shared} />
        <HoldButton index={PAD.R} className="tc-shoulder r" label="R" ariaLabel="Botón R" {...shared} />
      </div>
      <div className="tc-main-row">
        {padStyle === 'joystick' ? <VirtualJoystick {...shared} /> : <DPad {...shared} />}
        <FaceButtons {...shared} />
      </div>
    </div>
  );
}
