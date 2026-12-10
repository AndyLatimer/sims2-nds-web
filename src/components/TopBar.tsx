import {
  ArrowLeftRight,
  BookOpen,
  Camera,
  Columns2,
  FastForward,
  Gamepad2,
  HardDrive,
  LayoutPanelTop,
  Maximize2,
  Menu,
  Minimize2,
  Monitor,
  Rows2,
  Save,
  Settings,
  Shirt,
  Smartphone,
  Sparkles,
  Touchpad,
  Upload,
  Wrench,
  Zap,
} from 'lucide-react';
import type { NdsHeaderInfo, ScreenLayout, StorageStatus } from '../types';
import { PlumbobLogo } from './PlumbobLogo';

interface TopBarProps {
  header: NdsHeaderInfo;
  layout: ScreenLayout;
  fastForward: boolean;
  isFullscreen: boolean;
  emulatorReady: boolean;
  hasQuickSlot: boolean;
  storageStatus: StorageStatus;
  compact: boolean;
  canFullscreen: boolean;
  showPhoneButton: boolean;
  touchControlsVisible: boolean;
  gamepadName: string | null;
  expandedActive: boolean;
  devMode: boolean;
  onToggleTouchControls: () => void;
  onSwapScreen: () => void;
  onOpenMenu: () => void;
  onOpenPhone: () => void;
  onChangeLayout: (layout: ScreenLayout) => void;
  onQuickSave: () => void;
  onQuickLoad: () => void;
  onFlushSram: () => void;
  onCaptureScreenshot: () => void;
  onToggleFastForward: () => void;
  onOpenExpansion: () => void;
  onOpenWardrobe: () => void;
  onOpenDevToolkit: () => void;
  onOpenSaves: () => void;
  onOpenGuide: () => void;
  onOpenSettings: () => void;
  onToggleFullscreen: () => void;
}

const LAYOUT_OPTIONS_INTERNAL: Array<{
  id: ScreenLayout;
  label: string;
  title: string;
  icon: typeof LayoutPanelTop;
}> = [
  {
    id: 'left/right',
    label: 'Dual',
    title: 'Dos pantallas limpias lado a lado (sin duplicar)',
    icon: Columns2,
  },
  {
    id: 'top/bottom',
    label: 'Vertical',
    title: 'Nintendo DS clásica arriba y abajo (ideal móvil vertical)',
    icon: Rows2,
  },
  {
    id: 'top only',
    label: 'Solo 3D',
    title: 'Pantalla principal a pantalla completa (estilo juego móvil)',
    icon: Monitor,
  },
  {
    id: 'bottom only',
    label: 'Solo Táctil',
    title: 'Pantalla táctil gigante para pintar, aspirar y menús',
    icon: Touchpad,
  },
  {
    id: 'hybrid/top',
    label: 'Grande + Táctil',
    title: '3D grande a la izquierda y solo la táctil a la derecha',
    icon: LayoutPanelTop,
  },
];

export const LAYOUT_OPTIONS = LAYOUT_OPTIONS_INTERNAL;

export function formatRelativeTime(ts: number | null): string {
  if (!ts) return 'Pendiente de guardar';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 10) return 'Guardado ahora mismo';
  if (diffSec < 60) return `Guardado hace ${diffSec}s`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `Guardado hace ${diffMin} min`;
  return `Guardado a las ${new Date(ts).toLocaleTimeString('es-ES', {
    hour: '2-digit',
    minute: '2-digit',
  })}`;
}

export function TopBar({
  header,
  layout,
  fastForward,
  isFullscreen,
  emulatorReady,
  hasQuickSlot,
  storageStatus,
  compact,
  canFullscreen,
  showPhoneButton,
  touchControlsVisible,
  gamepadName,
  expandedActive,
  devMode,
  onToggleTouchControls,
  onSwapScreen,
  onOpenMenu,
  onOpenPhone,
  onChangeLayout,
  onQuickSave,
  onQuickLoad,
  onFlushSram,
  onCaptureScreenshot,
  onToggleFastForward,
  onOpenExpansion,
  onOpenWardrobe,
  onOpenDevToolkit,
  onOpenSaves,
  onOpenGuide,
  onOpenSettings,
  onToggleFullscreen,
}: TopBarProps) {
  if (compact) {
    return (
      <header className="topbar compact">
        <div className="topbar-left">
          <PlumbobLogo size={18} />
          <div className="brand-title">
            <div className="brand-name">
              <span>{expandedActive ? 'Los Sims 2 Expanded' : 'Los Sims 2'}</span>
              {header.supportsSpanish ? (
                <span className="badge badge-es">ES</span>
              ) : (
                <span className="badge badge-warn">Sin ES</span>
              )}
              {gamepadName && (
                <span className="badge badge-sync" title={gamepadName}>
                  <Gamepad2 size={10} /> Mando
                </span>
              )}
            </div>
            <div className="brand-sub">
              {storageStatus.savingNow
                ? 'Guardando...'
                : formatRelativeTime(storageStatus.lastSavedAt)}
            </div>
          </div>
        </div>
        <div className="topbar-right">
          <button
            type="button"
            className="btn btn-touch"
            onClick={onSwapScreen}
            aria-label="Cambiar vista de pantalla"
            title="Alternar pantalla"
          >
            <ArrowLeftRight size={16} />
          </button>
          <button
            type="button"
            className="btn btn-primary btn-touch"
            disabled={!emulatorReady}
            onClick={onQuickSave}
            aria-label="Guardado rápido"
          >
            <Zap size={16} />
          </button>
          <button
            type="button"
            className="btn btn-touch"
            disabled={!emulatorReady || !hasQuickSlot}
            onClick={onQuickLoad}
            aria-label="Cargar guardado rápido"
          >
            <Upload size={16} />
          </button>
          <button
            type="button"
            className="btn btn-amber btn-touch"
            onClick={onOpenMenu}
            aria-label="Menú"
          >
            <Menu size={18} />
          </button>
        </div>
      </header>
    );
  }

  return (
    <header className="topbar">
      <div className="topbar-left">
        <PlumbobLogo size={22} />
        <div className="brand-title">
          <div className="brand-name">
            <span>
              {header.isSims2
                ? expandedActive
                  ? 'Los Sims 2 · Expanded Edition'
                  : 'Los Sims 2 · NDS'
                : header.title}
            </span>
            {expandedActive && (
              <span className="badge badge-es" title="Parche Expanded Edition activo (+22 zonas 3D, 3 recreativas, vivienda propia)">
                <Sparkles size={10} /> EXPANDED
              </span>
            )}
            {header.supportsSpanish ? (
              <span className="badge badge-es" title={header.regionLabel}>
                ES · {header.gameCode}
              </span>
            ) : (
              <span
                className="badge badge-warn"
                title={`${header.regionLabel}. Esta ROM podría no incluir textos en español.`}
              >
                {header.gameCode} · Sin ES
              </span>
            )}
          </div>
          <div className="brand-sub">
            <span>
              {storageStatus.savingNow
                ? 'Guardando partida...'
                : formatRelativeTime(storageStatus.lastSavedAt)}
            </span>
            {storageStatus.localDiskAvailable && (
              <span className="badge badge-sync" title="Guardado espejo en carpeta local saves/">
                <HardDrive size={10} /> Disco + Navegador
              </span>
            )}
            {gamepadName && (
              <span className="badge badge-es" title={`Mando conectado: ${gamepadName}`}>
                <Gamepad2 size={11} /> {gamepadName}
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="topbar-center" role="group" aria-label="Diseño de pantallas">
        {LAYOUT_OPTIONS_INTERNAL.map((opt) => {
          const Icon = opt.icon;
          const active = layout === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              className={`layout-btn ${active ? 'active' : ''}`}
              title={opt.title}
              onClick={() => onChangeLayout(opt.id)}
            >
              <Icon size={15} />
              <span>{opt.label}</span>
            </button>
          );
        })}
      </div>

      <div className="topbar-right">
        <button
          type="button"
          className="btn btn-primary"
          disabled={!emulatorReady}
          onClick={onQuickSave}
          title="Guardado rápido instantáneo (F5)"
        >
          <Zap size={14} />
          <span>Rápido</span>
        </button>

        <button
          type="button"
          className="btn"
          disabled={!emulatorReady || !hasQuickSlot}
          onClick={onQuickLoad}
          title="Cargar último guardado rápido (F8)"
        >
          <span>Cargar F8</span>
        </button>

        <button
          type="button"
          className="btn btn-icon"
          disabled={!emulatorReady}
          onClick={onFlushSram}
          title="Forzar guardado de batería SRAM (F2)"
        >
          <Save size={15} />
        </button>

        <button
          type="button"
          className={`btn btn-icon ${fastForward ? 'btn-active-pill' : ''}`}
          disabled={!emulatorReady}
          onClick={onToggleFastForward}
          title="Acelerar emulación (2x)"
        >
          <FastForward size={15} />
        </button>

        <button
          type="button"
          className="btn btn-icon"
          disabled={!emulatorReady}
          onClick={onCaptureScreenshot}
          title="Capturar pantalla PNG"
        >
          <Camera size={15} />
        </button>

        <button
          type="button"
          className={`btn ${expandedActive ? 'btn-primary' : ''}`}
          onClick={onOpenExpansion}
          title="Panel de Expanded Edition, Atlas y Recreativas"
        >
          <Sparkles size={14} />
          <span>Expansión</span>
        </button>

        <button
          type="button"
          className="btn btn-icon"
          disabled={!emulatorReady}
          onClick={onOpenWardrobe}
          title="Peluquería y Vestuario CAS en vivo (peinados, prendas, conjuntos y desbloqueables)"
        >
          <Shirt size={15} />
        </button>

        {devMode && (
          <button
            type="button"
            className="btn btn-amber"
            onClick={onOpenDevToolkit}
            title="Sims DS Expansion Toolkit (Modo Desarrollador)"
          >
            <Wrench size={14} />
            <span>Dev</span>
          </button>
        )}

        <button type="button" className="btn btn-amber" onClick={onOpenSaves}>
          <Save size={14} />
          <span>Partidas</span>
        </button>

        <button
          type="button"
          className="btn btn-icon"
          onClick={onOpenGuide}
          title="Guía de Las Rarezas y Controles"
        >
          <BookOpen size={15} />
        </button>

        <button
          type="button"
          className="btn btn-icon"
          onClick={onOpenSettings}
          title="Ajustes del emulador y ROM"
        >
          <Settings size={15} />
        </button>

        <button
          type="button"
          className={`btn btn-icon ${touchControlsVisible ? 'btn-primary' : ''}`}
          onClick={onToggleTouchControls}
          title={
            touchControlsVisible
              ? 'Ocultar mando táctil en pantalla'
              : 'Mostrar mando táctil en pantalla (estilo móvil)'
          }
        >
          <Gamepad2 size={15} />
        </button>

        {showPhoneButton && (
          <button
            type="button"
            className="btn btn-icon"
            onClick={onOpenPhone}
            title="Jugar en el móvil (código QR)"
          >
            <Smartphone size={15} />
          </button>
        )}

        {canFullscreen && (
          <button
            type="button"
            className="btn btn-icon"
            onClick={onToggleFullscreen}
            title={isFullscreen ? 'Salir de pantalla completa' : 'Pantalla completa'}
          >
            {isFullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
          </button>
        )}
      </div>
    </header>
  );
}
