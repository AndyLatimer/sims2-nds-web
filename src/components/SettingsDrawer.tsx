import { useRef } from 'react';
import { Cpu, FolderSync, Gamepad2, Settings, Sparkles, Trash2, Upload, Volume2, X } from 'lucide-react';
import type {
  ActiveRomRecord,
  BiosFileRecord,
  BiosKind,
  ControlsScale,
  EmulatorCore,
  Frameskip,
  GamepadButtonLayout,
  InternalResolution,
  MicMode,
  PointerType,
  TouchControlsMode,
  TouchPadStyle,
  UserSettings,
  VideoShader,
} from '../types';

interface SettingsDrawerProps {
  open: boolean;
  rom: ActiveRomRecord;
  settings: UserSettings;
  biosFiles: Partial<Record<BiosKind, BiosFileRecord>>;
  gamepadName: string | null;
  onClose: () => void;
  onUpdateSettings: (patch: Partial<UserSettings>, requiresReboot?: boolean) => void;
  onUploadBios: (kind: BiosKind, file: File) => void;
  onClearBios: (kind: BiosKind) => void;
  onReplaceRom: () => void;
}

export function SettingsDrawer({
  open,
  rom,
  settings,
  biosFiles,
  gamepadName,
  onClose,
  onUpdateSettings,
  onUploadBios,
  onClearBios,
  onReplaceRom,
}: SettingsDrawerProps) {
  const bios7Ref = useRef<HTMLInputElement | null>(null);
  const bios9Ref = useRef<HTMLInputElement | null>(null);
  const fwRef = useRef<HTMLInputElement | null>(null);

  if (!open) return null;

  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <aside className="drawer-panel" onClick={(e) => e.stopPropagation()}>
        <div className="drawer-header">
          <h2>
            <Settings size={18} color="#4ade80" /> Ajustes del Emulador
          </h2>
          <button type="button" className="btn btn-icon" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div className="drawer-body">
          <section className="section-card">
            <h3 className="section-title">
              <span style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                <Sparkles size={15} color="#4ade80" /> Rendimiento y Calidad
              </span>
              {settings.useThreads &&
              typeof window !== 'undefined' &&
              typeof window.SharedArrayBuffer === 'function' ? (
                <span className="badge badge-es">Multi-hilo activo</span>
              ) : (
                <span className="badge badge-sync">1 hilo · Frameskip {settings.frameskip}</span>
              )}
            </h3>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
              <button
                type="button"
                className={`btn btn-xs ${
                  settings.frameskip === '2' && settings.internalResolution === '256x192'
                    ? 'btn-primary'
                    : ''
                }`}
                onClick={() =>
                  onUpdateSettings(
                    {
                      core: 'desmume2015',
                      internalResolution: '256x192',
                      shader: 'disabled',
                      frameskip: '2',
                      vsync: false,
                    },
                    settings.core !== 'desmume2015' || settings.internalResolution !== '256x192',
                  )
                }
              >
                Ultra Rápido
              </button>
              <button
                type="button"
                className={`btn btn-xs ${
                  settings.frameskip === '1' && settings.internalResolution === '256x192'
                    ? 'btn-primary'
                    : ''
                }`}
                onClick={() =>
                  onUpdateSettings(
                    {
                      core: 'desmume2015',
                      internalResolution: '256x192',
                      shader: 'bicubic',
                      frameskip: '1',
                      vsync: false,
                    },
                    settings.core !== 'desmume2015' || settings.internalResolution !== '256x192',
                  )
                }
              >
                Fluido 100%
              </button>
              <button
                type="button"
                className={`btn btn-xs ${
                  settings.internalResolution === '512x384' ? 'btn-primary' : ''
                }`}
                onClick={() =>
                  onUpdateSettings(
                    {
                      core: 'desmume2015',
                      internalResolution: '512x384',
                      shader: '2xScaleHQ.glslp',
                      frameskip: '1',
                      vsync: false,
                    },
                    true,
                  )
                }
              >
                HD 2x
              </button>
            </div>

            {settings.core !== 'melonds' && (
              <div className="field-group">
                <label htmlFor="frameskip-top">
                  Salto de fotogramas (al instante · arregla música lenta)
                </label>
                <select
                  id="frameskip-top"
                  className="select-input"
                  value={settings.frameskip}
                  onChange={(e) =>
                    onUpdateSettings({ frameskip: e.target.value as Frameskip }, false)
                  }
                >
                  <option value="0">0 · Sin salto (solo PC muy rápido)</option>
                  <option value="1">1 · Recomendado (música al 100% y fluido)</option>
                  <option value="2">2 · Máxima velocidad (móvil / navegador lento)</option>
                  <option value="3">3 · Extremo (si sigue yendo lento)</option>
                </select>
              </div>
            )}

            <div className="field-group">
              <label htmlFor="shader-select">Filtro GPU (al instante)</label>
              <select
                id="shader-select"
                className="select-input"
                value={settings.shader}
                onChange={(e) =>
                  onUpdateSettings({ shader: e.target.value as VideoShader }, false)
                }
              >
                <option value="bicubic">Bicúbico suave (Recomendado · Ultra ligero)</option>
                <option value="disabled">Sin filtro (0% GPU · Máxima velocidad)</option>
                <option value="2xScaleHQ.glslp">Suavizado HD 2x (Más pesado en GPU)</option>
                <option value="4xScaleHQ.glslp">Ultra Suavizado 4x</option>
                <option value="sabr">SABR (Bordes limpios)</option>
              </select>
            </div>

            {settings.core !== 'melonds' && (
              <div className="field-group">
                <label htmlFor="res-select">Resolución interna 3D (CPU)</label>
                <select
                  id="res-select"
                  className="select-input"
                  value={settings.internalResolution}
                  onChange={(e) =>
                    onUpdateSettings(
                      { internalResolution: e.target.value as InternalResolution },
                      true,
                    )
                  }
                >
                  <option value="256x192">1x Nativa (Recomendado · 4× más rápido)</option>
                  <option value="512x384">2x HD (512×384 · Más nítido, exige mucha CPU)</option>
                  <option value="768x576">3x Full HD (768×576 · Solo PC muy potente)</option>
                  <option value="1024x768">4x Ultra (1024×768)</option>
                </select>
              </div>
            )}

            <label className="check-row">
              <input
                type="checkbox"
                checked={!settings.vsync}
                onChange={(e) => onUpdateSettings({ vsync: !e.target.checked }, false)}
              />
              Desactivar VSync (evita bloqueo a 30 FPS en pantallas 120/144 Hz)
            </label>

            <label className="check-row">
              <input
                type="checkbox"
                checked={settings.showFps}
                onChange={(e) => onUpdateSettings({ showFps: e.target.checked }, false)}
              />
              Mostrar contador de FPS en pantalla
            </label>

            <label className="check-row">
              <input
                type="checkbox"
                checked={settings.useThreads}
                onChange={(e) => onUpdateSettings({ useThreads: e.target.checked }, true)}
              />
              Probar modo multihilo WASM (experimental)
            </label>
          </section>

          <section className="section-card">
            <h3 className="section-title">
              <span style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                <Cpu size={15} color="#4ade80" /> Núcleo y Controles DS
              </span>
            </h3>

            <div className="field-group">
              <label htmlFor="core-select">Núcleo Nintendo DS</label>
              <select
                id="core-select"
                className="select-input"
                value={settings.core}
                onChange={(e) =>
                  onUpdateSettings({ core: e.target.value as EmulatorCore }, true)
                }
              >
                <option value="desmume2015">
                  DeSmuME 2015 Turbo (Recomendado · Más rápido + Español)
                </option>
                <option value="desmume">
                  DeSmuME Moderno (Mayor precisión · Más pesado)
                </option>
                <option value="melonds">
                  melonDS (Opcional · Requiere firmware.bin para Español)
                </option>
              </select>
            </div>

            <div className="field-group">
              <label htmlFor="pointer-select">Modo del lápiz táctil</label>
              <select
                id="pointer-select"
                className="select-input"
                value={settings.pointerType}
                onChange={(e) =>
                  onUpdateSettings({ pointerType: e.target.value as PointerType }, true)
                }
              >
                <option value="touch">Táctil directo (Recomendado para ratón y dedo)</option>
                <option value="mouse">Ratón clásico (Cursor relativo)</option>
              </select>
            </div>

            <div className="field-group">
              <label htmlFor="mic-select">Micrófono (tecla M)</label>
              <select
                id="mic-select"
                className="select-input"
                value={settings.micMode}
                onChange={(e) =>
                  onUpdateSettings({ micMode: e.target.value as MicMode }, true)
                }
              >
                <option value="internal">Ruido de soplido simulado</option>
                <option value="silent">Desactivado (Silencio)</option>
              </select>
            </div>
          </section>

          <section className="section-card">
            <h3 className="section-title">
              <span style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                <Volume2 size={15} color="#38bdf8" /> Audio y Autoguardado
              </span>
            </h3>

            <div className="field-group">
              <label htmlFor="volume-range">
                Volumen ({settings.muted ? 'Silenciado' : `${Math.round(settings.volume * 100)}%`})
              </label>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <input
                  id="volume-range"
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={settings.volume}
                  style={{ flex: 1 }}
                  onChange={(e) =>
                    onUpdateSettings({ volume: Number(e.target.value), muted: false }, false)
                  }
                />
                <button
                  type="button"
                  className={`btn btn-xs ${settings.muted ? 'btn-amber' : ''}`}
                  onClick={() => onUpdateSettings({ muted: !settings.muted }, false)}
                >
                  {settings.muted ? 'Activar' : 'Silenciar'}
                </button>
              </div>
            </div>

            <div className="field-group">
              <label htmlFor="autosave-select">Intervalo de autoguardado SRAM</label>
              <select
                id="autosave-select"
                className="select-input"
                value={settings.autoSaveIntervalSec}
                onChange={(e) =>
                  onUpdateSettings({ autoSaveIntervalSec: Number(e.target.value) }, true)
                }
              >
                <option value={10}>Cada 10 segundos</option>
                <option value={15}>Cada 15 segundos (Recomendado)</option>
                <option value={30}>Cada 30 segundos</option>
                <option value={60}>Cada 60 segundos</option>
              </select>
            </div>

            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                fontSize: '0.82rem',
                cursor: 'pointer',
              }}
            >
              <input
                type="checkbox"
                checked={settings.showHudHints}
                onChange={(e) => onUpdateSettings({ showHudHints: e.target.checked }, false)}
              />
              Mostrar barra inferior de atajos rápidos
            </label>
          </section>

          <section className="section-card">
            <h3 className="section-title">
              <span style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                <Gamepad2 size={15} color="#4ade80" /> Mando físico (PC / Bluetooth / USB‑C)
              </span>
              {gamepadName ? (
                <span className="badge badge-es">Conectado</span>
              ) : (
                <span className="badge badge-sync">En espera</span>
              )}
            </h3>

            <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
              {gamepadName ? (
                <>
                  Detectado: <strong>{gamepadName}</strong>. Compatible con Xbox, PlayStation,
                  Switch, 8BitDo y mandos móviles (GameSir, Backbone, etc.).
                </>
              ) : (
                <>
                  Conecta cualquier mando por USB o Bluetooth y pulsa cualquier botón para
                  activarlo automáticamente. En móvil ocultará el mando en pantalla.
                </>
              )}
            </div>

            <div className="field-group">
              <label htmlFor="gp-layout">Perfil de controles del mando</label>
              <select
                id="gp-layout"
                className="select-input"
                value={settings.gamepadLayout ?? 'modern'}
                onChange={(e) =>
                  onUpdateSettings(
                    { gamepadLayout: e.target.value as GamepadButtonLayout },
                    false,
                  )
                }
              >
                <option value="modern">
                  DualSense / PS5 Moderno (Stick Der = Cámara · L2/R3 = Lápiz táctil)
                </option>
                <option value="xbox">
                  Xbox Clásico (A/B modernos · Stick Der = Cámara)
                </option>
                <option value="nintendo">
                  Nintendo DS Clásico (Posición física DS original)
                </option>
              </select>
            </div>

            <label className="check-row">
              <input
                type="checkbox"
                checked={settings.gamepadStylus !== false}
                onChange={(e) => onUpdateSettings({ gamepadStylus: e.target.checked }, false)}
              />
              Activar Modo Lápiz Táctil con L2 (mantener), R3 (fijar) o vista Solo Táctil
            </label>

            <label className="check-row">
              <input
                type="checkbox"
                checked={settings.gamepadRumble !== false}
                onChange={(e) => onUpdateSettings({ gamepadRumble: e.target.checked }, false)}
              />
              Vibración háptica DualSense / mando al tocar, cambiar vista o guardar
            </label>

            <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', lineHeight: 1.5 }}>
              <strong>Exploración:</strong> <strong>Stick Izq</strong> mover ·{' '}
              <strong>Stick Der</strong> girar cámara · <strong>✕/○/□/△</strong> acciones ·{' '}
              <strong>R2</strong> velocidad 2× · <strong>Touchpad</strong> cambiar vista.{' '}
              <strong>Táctil:</strong> mantén <strong>L2</strong> (o pulsa <strong>R3</strong>) y
              mueve el <strong>Stick Der</strong> dentro de la pantalla táctil; pulsa{' '}
              <strong>R2</strong> o <strong>✕</strong> para tocar.
            </div>
          </section>

          <section className="section-card">
            <h3 className="section-title">
              <span style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                <Gamepad2 size={15} color="#fcd34d" /> Mando táctil (móvil)
              </span>
            </h3>

            <div className="field-group">
              <label htmlFor="tc-mode">Mostrar mando en pantalla</label>
              <select
                id="tc-mode"
                className="select-input"
                value={settings.touchControls}
                onChange={(e) =>
                  onUpdateSettings({ touchControls: e.target.value as TouchControlsMode }, false)
                }
              >
                <option value="auto">Automático (en móvil; se oculta si conectas un mando)</option>
                <option value="on">Siempre visible</option>
                <option value="off">Oculto</option>
              </select>
            </div>

            <div className="field-group">
              <label htmlFor="pad-style">Control de movimiento</label>
              <select
                id="pad-style"
                className="select-input"
                value={settings.padStyle}
                onChange={(e) =>
                  onUpdateSettings({ padStyle: e.target.value as TouchPadStyle }, false)
                }
              >
                <option value="joystick">Joystick táctil (Estilo juego móvil)</option>
                <option value="dpad">Cruceta clásica Nintendo DS</option>
              </select>
            </div>

            <div className="field-group">
              <label htmlFor="tc-scale">Tamaño de los botones</label>
              <select
                id="tc-scale"
                className="select-input"
                value={settings.controlsScale}
                onChange={(e) =>
                  onUpdateSettings({ controlsScale: e.target.value as ControlsScale }, false)
                }
              >
                <option value="s">Pequeño</option>
                <option value="m">Mediano</option>
                <option value="l">Grande</option>
              </select>
            </div>

            <div className="field-group">
              <label htmlFor="tc-opacity">
                Opacidad ({Math.round(settings.controlsOpacity * 100)}%)
              </label>
              <input
                id="tc-opacity"
                type="range"
                min={0.3}
                max={1}
                step={0.05}
                value={settings.controlsOpacity}
                onChange={(e) =>
                  onUpdateSettings({ controlsOpacity: Number(e.target.value) }, false)
                }
              />
            </div>

            <label className="check-row">
              <input
                type="checkbox"
                checked={settings.haptics}
                onChange={(e) => onUpdateSettings({ haptics: e.target.checked }, false)}
              />
              Vibración al pulsar (Android)
            </label>
          </section>

          <section className="section-card">
            <h3 className="section-title">
              <span>Expanded Edition, Accesibilidad y Modo Dev</span>
            </h3>
            <div className="field-group">
              <label htmlFor="ui-scale-select">Tamaño de interfaz web (accesibilidad)</label>
              <select
                id="ui-scale-select"
                className="select-input"
                value={settings.uiScale ?? 'normal'}
                onChange={(e) =>
                  onUpdateSettings(
                    { uiScale: e.target.value as 'normal' | 'large' },
                    false,
                  )
                }
              >
                <option value="normal">Normal (100%)</option>
                <option value="large">Grande / Accesible (112%)</option>
              </select>
            </div>
            <label className="check-row">
              <input
                type="checkbox"
                checked={Boolean(settings.devMode)}
                onChange={(e) => onUpdateSettings({ devMode: e.target.checked }, false)}
              />
              Activar Sims DS Expansion Toolkit (Modo Desarrollador)
            </label>
            <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
              Protegido y separado del juego normal. Permite teletransportarse a cualquiera de las
              55 localizaciones, cambiar el aspecto del Sim en vivo e inspeccionar variables RAM.
            </div>
          </section>

          {settings.core === 'melonds' && (
            <section className="section-card">
              <h3 className="section-title">
                <span>BIOS y Firmware propios (melonDS)</span>
              </h3>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                Opcional. Si usas melonDS y quieres forzar menús en Español mediante tu propio
                volcado de consola DS, carga aquí <code>bios7.bin</code>, <code>bios9.bin</code> y{' '}
                <code>firmware.bin</code>.
              </div>
              {(
                [
                  { kind: 'bios7' as BiosKind, label: 'bios7.bin', ref: bios7Ref },
                  { kind: 'bios9' as BiosKind, label: 'bios9.bin', ref: bios9Ref },
                  { kind: 'firmware' as BiosKind, label: 'firmware.bin', ref: fwRef },
                ] as const
              ).map((item) => {
                const loaded = biosFiles[item.kind];
                return (
                  <div key={item.kind} className="local-rom-item">
                    <div>
                      <div style={{ fontWeight: 600, fontSize: '0.82rem' }}>{item.label}</div>
                      <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
                        {loaded ? `${loaded.fileName} (${Math.round(loaded.byteLength / 1024)} KB)` : 'No cargado'}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button
                        type="button"
                        className="btn btn-xs"
                        onClick={() => item.ref.current?.click()}
                      >
                        <Upload size={12} /> Cargar
                      </button>
                      {loaded && (
                        <button
                          type="button"
                          className="btn btn-danger btn-xs"
                          onClick={() => onClearBios(item.kind)}
                        >
                          <Trash2 size={12} />
                        </button>
                      )}
                      <input
                        ref={item.ref}
                        type="file"
                        accept=".bin"
                        style={{ display: 'none' }}
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) onUploadBios(item.kind, f);
                          e.target.value = '';
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </section>
          )}

          <section className="section-card">
            <h3 className="section-title">
              <span style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                <FolderSync size={15} color="#fcd34d" /> Cartucho Activo
              </span>
            </h3>
            <div style={{ fontSize: '0.79rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
              <div>
                <strong>Archivo:</strong> {rom.fileName}
              </div>
              <div>
                <strong>Título cabecera:</strong> {rom.header.title} ({rom.header.gameCode})
              </div>
              <div>
                <strong>Región:</strong> {rom.header.regionLabel}
              </div>
              <div>
                <strong>Clave de guardado:</strong> <code>{rom.gameKey}</code>
              </div>
            </div>
            <button type="button" className="btn btn-danger" onClick={onReplaceRom}>
              <Trash2 size={14} /> Cambiar o quitar ROM guardada
            </button>
          </section>
        </div>
      </aside>
    </div>
  );
}
