import { useEffect, useState } from 'react';

export interface DeviceProfile {
  /** Pantalla táctil como puntero principal (móvil / tablet) */
  touch: boolean;
  /** Pantalla estrecha (< 900px) o táctil: se usa la interfaz compacta */
  compact: boolean;
  portrait: boolean;
  isIOS: boolean;
  /** Abierta desde la pantalla de inicio (PWA) */
  standalone: boolean;
  /** El navegador permite pantalla completa en elementos (iPhone NO) */
  canFullscreen: boolean;
  /** Hay un mando físico conectado (Bluetooth / USB) */
  gamepadConnected: boolean;
}

function readProfile(gamepadConnected: boolean): DeviceProfile {
  const mq = (q: string) =>
    typeof window.matchMedia === 'function' && window.matchMedia(q).matches;
  const ua = navigator.userAgent;
  const isMobileUa = /Android|iPhone|iPad|iPod|Mobile|Nubia|RedMagic|NX\d+/i.test(ua);
  const touch =
    mq('(pointer: coarse)') ||
    navigator.maxTouchPoints > 0 ||
    'ontouchstart' in window ||
    isMobileUa;
  const isIOS =
    /iPad|iPhone|iPod/.test(ua) || (ua.includes('Macintosh') && navigator.maxTouchPoints > 1);
  const standalone =
    mq('(display-mode: standalone)') ||
    mq('(display-mode: fullscreen)') ||
    Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
  const portrait = window.innerHeight >= window.innerWidth;
  const compact = isMobileUa || touch || window.innerWidth < 900;
  const canFullscreen =
    typeof document.documentElement.requestFullscreen === 'function' && !standalone;
  return { touch, compact, portrait, isIOS, standalone, canFullscreen, gamepadConnected };
}

export function useDeviceProfile(): DeviceProfile {
  const [gamepadConnected, setGamepadConnected] = useState(false);
  const [profile, setProfile] = useState<DeviceProfile>(() => readProfile(false));

  useEffect(() => {
    const update = () => setProfile(readProfile(gamepadConnected));
    update();
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    const mql =
      typeof window.matchMedia === 'function' ? window.matchMedia('(pointer: coarse)') : null;
    mql?.addEventListener?.('change', update);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
      mql?.removeEventListener?.('change', update);
    };
  }, [gamepadConnected]);

  useEffect(() => {
    const refresh = () => {
      const pads = typeof navigator.getGamepads === 'function' ? navigator.getGamepads() : [];
      setGamepadConnected(Array.from(pads ?? []).some(Boolean));
    };
    window.addEventListener('gamepadconnected', refresh);
    window.addEventListener('gamepaddisconnected', refresh);
    return () => {
      window.removeEventListener('gamepadconnected', refresh);
      window.removeEventListener('gamepaddisconnected', refresh);
    };
  }, []);

  return profile;
}
