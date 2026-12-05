import {
  BookOpen,
  Gamepad2,
  Maximize2,
  Minimize2,
  RotateCcw,
  Save,
  Settings,
  X,
} from 'lucide-react';
import type { ScreenLayout } from '../types';
import { LAYOUT_OPTIONS } from './TopBar';

interface MobileMenuSheetProps {
  open: boolean;
  layout: ScreenLayout;
  emulatorReady: boolean;
  touchControlsVisible: boolean;
  canFullscreen: boolean;
  isFullscreen: boolean;
  isIOS: boolean;
  standalone: boolean;
  onClose: () => void;
  onChangeLayout: (layout: ScreenLayout) => void;
  onFlushSram: () => void;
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
  emulatorReady,
  touchControlsVisible,
  canFullscreen,
  isFullscreen,
  isIOS,
  standalone,
  onClose,
  onChangeLayout,
  onFlushSram,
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
          <strong>Menú de juego</strong>
          <button type="button" className="btn btn-icon btn-touch" onClick={onClose} aria-label="Cerrar">
            <X size={18} />
          </button>
        </div>

        <div className="sheet-section-label">Vista de pantallas</div>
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
                <Icon size={20} />
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>

        <div className="sheet-section-label">Partida</div>
        <div className="sheet-action-grid">
          <button type="button" className="sheet-tile" disabled={!emulatorReady} onClick={run(onFlushSram)}>
            <Save size={20} />
            <span>Guardar SRAM</span>
          </button>
          <button type="button" className="sheet-tile accent" onClick={run(onOpenSaves)}>
            <Save size={20} />
            <span>Partidas</span>
          </button>
          <button type="button" className="sheet-tile" onClick={run(onToggleTouchControls)}>
            <Gamepad2 size={20} />
            <span>{touchControlsVisible ? 'Ocultar mando' : 'Mostrar mando'}</span>
          </button>
          <button type="button" className="sheet-tile" onClick={run(onOpenGuide)}>
            <BookOpen size={20} />
            <span>Guía</span>
          </button>
          <button type="button" className="sheet-tile" onClick={run(onOpenSettings)}>
            <Settings size={20} />
            <span>Ajustes</span>
          </button>
          {canFullscreen ? (
            <button type="button" className="sheet-tile" onClick={run(onToggleFullscreen)}>
              {isFullscreen ? <Minimize2 size={20} /> : <Maximize2 size={20} />}
              <span>{isFullscreen ? 'Salir' : 'Pantalla completa'}</span>
            </button>
          ) : (
            <button type="button" className="sheet-tile" disabled={!emulatorReady} onClick={run(onRestart)}>
              <RotateCcw size={20} />
              <span>Reiniciar</span>
            </button>
          )}
        </div>

        {!standalone && (
          <div className="sheet-tip">
            {isIOS ? (
              <>
                Consejo: en Safari pulsa <strong>Compartir → Añadir a pantalla de inicio</strong>.
                Se abrirá a pantalla completa y Safari no borrará tus partidas por inactividad.
              </>
            ) : (
              <>
                Consejo: en el menú del navegador elige <strong>Añadir a pantalla de inicio</strong>{' '}
                para jugar a pantalla completa como si fuera una app.
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
