import {
  BookOpen,
  Gamepad2,
  Maximize2,
  Minimize2,
  RotateCcw,
  Save,
  Settings,
  Shirt,
  Sparkles,
  Wrench,
  X,
} from 'lucide-react';
import type {
  Frameskip,
  InternalResolution,
  ScreenLayout,
  TouchPadStyle,
  VideoShader,
} from '../types';
import { LAYOUT_OPTIONS } from './TopBar';

interface MobileMenuSheetProps {
  open: boolean;
  layout: ScreenLayout;
  internalResolution: InternalResolution;
  shader: VideoShader;
  frameskip: Frameskip;
  padStyle: TouchPadStyle;
  emulatorReady: boolean;
  touchControlsVisible: boolean;
  canFullscreen: boolean;
  isFullscreen: boolean;
  isIOS: boolean;
  standalone: boolean;
  expandedActive: boolean;
  devMode: boolean;
  onClose: () => void;
  onChangeLayout: (layout: ScreenLayout) => void;
  onApplySpeedMode: (mode: 'ultra' | 'balanced' | 'hd') => void;
  onTogglePadStyle: () => void;
  onFlushSram: () => void;
  onOpenExpansion: () => void;
  onOpenWardrobe: () => void;
  onOpenDevToolkit: () => void;
  onOpenSaves: () => void;
  onOpenGuide: () => void;
  onOpenSettings: () => void;
  onToggleTouchControls: () => void;
  onToggleFullscreen: () => void;
  onRestart: () => void;
}

export function MobileMenuSheet({
  open,
  layout,
  internalResolution,
  shader,
  frameskip,
  padStyle,
  emulatorReady,
  touchControlsVisible,
  canFullscreen,
  isFullscreen,
  isIOS,
  standalone,
  expandedActive,
  devMode,
  onClose,
  onChangeLayout,
  onApplySpeedMode,
  onTogglePadStyle,
  onFlushSram,
  onOpenExpansion,
  onOpenWardrobe,
  onOpenDevToolkit,
  onOpenSaves,
  onOpenGuide,
  onOpenSettings,
  onToggleTouchControls,
  onToggleFullscreen,
  onRestart,
}: MobileMenuSheetProps) {
  if (!open) return null;

  const run = (fn: () => void) => () => {
    fn();
    onClose();
  };

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet-panel" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-handle" />
        <div className="sheet-header">
          <strong>Menú · Los Sims 2 NDS</strong>
          <button type="button" className="btn btn-icon btn-touch" onClick={onClose} aria-label="Cerrar">
            <X size={18} />
          </button>
        </div>

        <div className="sheet-section-label">Vista de pantallas (instantáneo)</div>
        <div className="sheet-layout-grid">
          {LAYOUT_OPTIONS.map((opt) => {
            const Icon = opt.icon;
            return (
              <button
                key={opt.id}
                type="button"
                className={`sheet-tile ${layout === opt.id ? 'active' : ''}`}
                onClick={run(() => onChangeLayout(opt.id))}
              >
                <Icon size={19} />
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>

        <div className="sheet-section-label">Velocidad y Gráficos (al instante)</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
          <button
            type="button"
            className={`sheet-tile compact-tile ${
              frameskip === '2' && internalResolution === '256x192' ? 'active' : ''
            }`}
            onClick={run(() => onApplySpeedMode('ultra'))}
          >
            <Sparkles size={16} />
            <span>Ultra Rápido</span>
          </button>
          <button
            type="button"
            className={`sheet-tile compact-tile ${
              frameskip === '1' && internalResolution === '256x192' && shader === 'bicubic'
                ? 'active'
                : ''
            }`}
            onClick={run(() => onApplySpeedMode('balanced'))}
          >
            <Sparkles size={16} />
            <span>Fluido 100%</span>
          </button>
          <button
            type="button"
            className={`sheet-tile compact-tile ${
              internalResolution === '512x384' ? 'active' : ''
            }`}
            onClick={run(() => onApplySpeedMode('hd'))}
          >
            <Sparkles size={16} />
            <span>HD 2x</span>
          </button>
        </div>

        <div className="sheet-section-label">Partida y Mando</div>
        <div className="sheet-action-grid">
          <button
            type="button"
            className={`sheet-tile ${expandedActive ? 'accent' : ''}`}
            onClick={run(onOpenExpansion)}
          >
            <Sparkles size={19} />
            <span>{expandedActive ? 'Expanded v2.0' : 'Expansiones'}</span>
          </button>
          <button
            type="button"
            className="sheet-tile"
            disabled={!emulatorReady}
            onClick={run(onOpenWardrobe)}
          >
            <Shirt size={19} />
            <span>Vestuario CAS</span>
          </button>
          <button type="button" className="sheet-tile accent" onClick={run(onOpenSaves)}>
            <Save size={19} />
            <span>Partidas (6 ranuras)</span>
          </button>
          <button type="button" className="sheet-tile" disabled={!emulatorReady} onClick={run(onFlushSram)}>
            <Save size={19} />
            <span>Guardar SRAM</span>
          </button>
          <button type="button" className="sheet-tile" onClick={run(onTogglePadStyle)}>
            <Gamepad2 size={19} />
            <span>{padStyle === 'joystick' ? 'Cambiar a Cruceta' : 'Cambiar a Joystick'}</span>
          </button>
          <button type="button" className="sheet-tile" onClick={run(onToggleTouchControls)}>
            <Gamepad2 size={19} />
            <span>{touchControlsVisible ? 'Ocultar mando' : 'Mostrar mando'}</span>
          </button>
          <button type="button" className="sheet-tile" onClick={run(onOpenSettings)}>
            <Settings size={19} />
            <span>Ajustes</span>
          </button>
          <button type="button" className="sheet-tile" onClick={run(onOpenGuide)}>
            <BookOpen size={19} />
            <span>Guía y controles</span>
          </button>
          {devMode && (
            <button type="button" className="sheet-tile" onClick={run(onOpenDevToolkit)}>
              <Wrench size={19} />
              <span>Dev Toolkit</span>
            </button>
          )}
          {canFullscreen ? (
            <button type="button" className="sheet-tile" onClick={run(onToggleFullscreen)}>
              {isFullscreen ? <Minimize2 size={19} /> : <Maximize2 size={19} />}
              <span>{isFullscreen ? 'Salir pantalla' : 'Pantalla completa'}</span>
            </button>
          ) : (
            <button type="button" className="sheet-tile" disabled={!emulatorReady} onClick={run(onRestart)}>
              <RotateCcw size={19} />
              <span>Reiniciar</span>
            </button>
          )}
        </div>

        {!standalone && (
          <div className="sheet-tip">
            {isIOS ? (
              <>
                Consejo: en Safari pulsa <strong>Compartir → Añadir a pantalla de inicio</strong>{' '}
                para jugar a pantalla completa y proteger tus partidas.
              </>
            ) : (
              <>
                Consejo para tu Nubia: en Chrome pulsa <strong>⋮ → Añadir a pantalla de inicio</strong>{' '}
                para abrirlo a pantalla completa como una app nativa.
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
