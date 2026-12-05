import { useCallback, useEffect, useRef, useState } from 'react';
import { Mic } from 'lucide-react';
import type { ControlsScale } from '../types';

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

type PadPart = 'full' | 'left' | 'right';

interface TouchControlsProps {
  part: PadPart;
  scale: ControlsScale;
  opacity: number;
  haptics: boolean;
  onInput: (index: number, pressed: boolean) => void;
  /** Botones extra (menú, guardado rápido) en la parte superior de cada lado en horizontal */
  topSlot?: React.ReactNode;
}

const SCALE_PX: Record<ControlsScale, number> = { s: 118, m: 142, l: 166 };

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

/**
 * Hook genérico multitáctil: cada dedo (pointerId) aporta un conjunto de botones;
 * la unión de todos se compara con el estado anterior para emitir press/release.
 * Permite deslizar el dedo entre direcciones o botones sin levantarlo.
 */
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
      e.currentTarget.setPointerCapture?.(e.pointerId);
      pointers.current.set(e.pointerId, resolve(e.currentTarget, e.clientX, e.clientY));
      commit();
    },
    onPointerMove: (e: React.PointerEvent<HTMLElement>) => {
      if (!pointers.current.has(e.pointerId)) return;
      e.preventDefault();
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

// Cruceta: 8 direcciones (diagonales = 45° cada una)
const resolveDpad = radialResolver(DPAD_DIRS, 67.5, 0.18);
// Botones: diagonales estrechas para pulsar A+B, etc. solo a propósito
const resolveFace = radialResolver(FACE_DIRS, 56, 0.12);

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

/** Suelta todos los botones si la app pasa a segundo plano (evita teclas “pegadas”). */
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

export function TouchControls({
  part,
  scale,
  opacity,
  haptics,
  onInput,
  topSlot,
}: TouchControlsProps) {
  const style = {
    '--tc-size': `${SCALE_PX[scale]}px`,
    '--tc-opacity': String(opacity),
  } as React.CSSProperties;

  const shared = { onInput, haptics };

  const leftCluster = (
    <>
      <HoldButton index={PAD.L} className="tc-shoulder l" label="L" ariaLabel="Botón L" {...shared} />
      <DPad {...shared} />
      <HoldButton
        index={PAD.SELECT}
        className="tc-pill"
        label="SELECT"
        ariaLabel="Select"
        {...shared}
      />
    </>
  );

  const rightCluster = (
    <>
      <HoldButton index={PAD.R} className="tc-shoulder r" label="R" ariaLabel="Botón R" {...shared} />
      <FaceButtons {...shared} />
      <div className="tc-row">
        <HoldButton
          index={PAD.MIC}
          className="tc-pill mic"
          label={<Mic size={14} />}
          ariaLabel="Soplar al micrófono"
          {...shared}
        />
        <HoldButton index={PAD.START} className="tc-pill" label="START" ariaLabel="Start" {...shared} />
      </div>
    </>
  );

  if (part === 'left') {
    return (
      <div className="tc-side left" style={style}>
        {topSlot ? <div className="tc-top-slot">{topSlot}</div> : null}
        {leftCluster}
      </div>
    );
  }
  if (part === 'right') {
    return (
      <div className="tc-side right" style={style}>
        {topSlot ? <div className="tc-top-slot">{topSlot}</div> : null}
        {rightCluster}
      </div>
    );
  }
  return (
    <div className="tc-panel" style={style}>
      <div className="tc-side left">{leftCluster}</div>
      <div className="tc-side right">{rightCluster}</div>
    </div>
  );
}
