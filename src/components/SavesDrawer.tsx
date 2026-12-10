import { useRef } from 'react';
import {
  Download,
  HardDrive,
  Play,
  Save,
  Trash2,
  Upload,
  X,
  Zap,
} from 'lucide-react';
import { inspectSramBytes } from '../lib/sramInspector';
import type { SaveSlotRecord, SlotId, SramRecord, StorageStatus } from '../types';

interface SavesDrawerProps {
  open: boolean;
  gameKey: string;
  emulatorReady: boolean;
  sram: SramRecord | null;
  slots: SaveSlotRecord[];
  storageStatus: StorageStatus;
  onClose: () => void;
  onFlushSram: () => void;
  onExportSram: () => void;
  onImportSramFile: (file: File) => void;
  onSaveSlot: (slotId: SlotId, customLabel?: string) => void;
  onLoadSlot: (slotId: SlotId) => void;
  onRenameSlot: (slotId: SlotId, newLabel: string) => void;
  onExportSlot: (slotId: SlotId) => void;
  onDeleteSlot: (slotId: SlotId) => void;
  onExportFullBackup: () => void;
  onImportFullBackupFile: (file: File) => void;
}

const NUMBERED_SLOTS: SlotId[] = ['1', '2', '3', '4', '5', '6'];

function formatDate(ts: number): string {
  return new Date(ts).toLocaleString('es-ES', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatKb(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export function SavesDrawer({
  open,
  gameKey,
  emulatorReady,
  sram,
  slots,
  storageStatus,
  onClose,
  onFlushSram,
  onExportSram,
  onImportSramFile,
  onSaveSlot,
  onLoadSlot,
  onRenameSlot,
  onExportSlot,
  onDeleteSlot,
  onExportFullBackup,
  onImportFullBackupFile,
}: SavesDrawerProps) {
  const sramInputRef = useRef<HTMLInputElement | null>(null);
  const backupInputRef = useRef<HTMLInputElement | null>(null);

  if (!open) return null;

  const slotMap = new Map<SlotId, SaveSlotRecord>();
  for (const s of slots) slotMap.set(s.slotId, s);
  const quickSlot = slotMap.get('quick');
  const sramInfo = sram ? inspectSramBytes(sram.data) : null;

  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <aside className="drawer-panel" onClick={(e) => e.stopPropagation()}>
        <div className="drawer-header">
          <h2>
            <Save size={18} color="#4ade80" /> Partidas Persistentes
          </h2>
          <button type="button" className="btn btn-icon" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div className="drawer-body">
          {/* SRAM / Battery Save */}
          <section className="section-card">
            <h3 className="section-title">
              <span>Guardado del Cartucho (SRAM)</span>
              {storageStatus.localDiskAvailable ? (
                <span className="badge badge-sync">
                  <HardDrive size={11} /> Navegador + Disco
                </span>
              ) : (
                <span className="badge badge-es">Navegador IndexedDB</span>
              )}
            </h3>

            <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
              {sram ? (
                <>
                  Último guardado: <strong>{formatDate(sram.updatedAt)}</strong> (
                  {formatKb(sram.byteLength)}). Se sincroniza automáticamente al guardar dentro
                  del juego y cada pocos segundos.
                  {sramInfo && (
                    <div style={{ marginTop: 6, fontSize: '0.74rem', color: '#86efac' }}>
                      Inspector SRAM: formato <code>{sramInfo.format}</code> · ocupación{' '}
                      <strong>{sramInfo.occupancyPercent}%</strong> (
                      {sramInfo.hasSaveData ? 'con datos activos' : 'vacía'})
                      {sramInfo.detectedProfiles.length > 0 && (
                        <> · perfiles: {sramInfo.detectedProfiles.slice(0, 3).join(', ')}</>
                      )}
                    </div>
                  )}
                </>
              ) : (
                <>
                  Aún no hay batería SRAM guardada. Cuando guardes en el mostrador/menú de Los
                  Sims 2 o pulses <strong>Guardar ahora</strong>, quedará aquí de forma
                  permanente.
                </>
              )}
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <button
                type="button"
                className="btn btn-primary btn-xs"
                disabled={!emulatorReady}
                onClick={onFlushSram}
              >
                <Save size={13} /> Guardar ahora
              </button>

              <button
                type="button"
                className="btn btn-xs"
                disabled={!sram}
                onClick={onExportSram}
              >
                <Download size={13} /> Exportar .sav
              </button>

              <button
                type="button"
                className="btn btn-xs"
                onClick={() => sramInputRef.current?.click()}
              >
                <Upload size={13} /> Importar .sav / .dsv
              </button>
              <input
                ref={sramInputRef}
                type="file"
                style={{ display: 'none' }}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) onImportSramFile(f);
                  e.target.value = '';
                }}
              />
            </div>

            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
              ¿Traes una partida de DeSmuME de PC? Puedes importar archivos <code>.dsv</code>{' '}
              directamente; la cabecera se adapta de forma automática.
            </div>
            {storageStatus.persistentStorage === false && !storageStatus.localDiskAvailable && (
              <div className="sheet-tip">
                El navegador no ha concedido almacenamiento persistente. Exporta una copia de vez en
                cuando o añade la web a la pantalla de inicio para proteger tus partidas.
              </div>
            )}
          </section>

          {/* Quick Save Slot */}
          <section className="section-card">
            <h3 className="section-title">
              <span>
                <Zap size={14} color="#fcd34d" style={{ verticalAlign: 'middle' }} /> Guardado
                Rápido (F5 / F8)
              </span>
            </h3>
            <div className="slot-card">
              {quickSlot?.screenshotDataUrl ? (
                <img
                  src={quickSlot.screenshotDataUrl}
                  alt="Captura guardado rápido"
                  className="slot-thumb"
                />
              ) : (
                <div className="slot-thumb">Vacío</div>
              )}
              <div className="slot-info">
                <div style={{ fontWeight: 700, fontSize: '0.86rem' }}>
                  {quickSlot ? quickSlot.label : 'Ranura rápida disponible'}
                </div>
                <div className="slot-meta">
                  {quickSlot
                    ? `${formatDate(quickSlot.updatedAt)} · ${formatKb(quickSlot.byteLength)}`
                    : 'Pulsa F5 en cualquier momento mientras juegas'}
                </div>
                <div className="slot-actions">
                  <button
                    type="button"
                    className="btn btn-primary btn-xs"
                    disabled={!emulatorReady}
                    onClick={() => onSaveSlot('quick', 'Guardado rápido')}
                  >
                    Guardar (F5)
                  </button>
                  <button
                    type="button"
                    className="btn btn-xs"
                    disabled={!emulatorReady || !quickSlot}
                    onClick={() => onLoadSlot('quick')}
                  >
                    <Play size={11} /> Cargar (F8)
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* 6 Named Visual Slots */}
          <section className="section-card">
            <h3 className="section-title">
              <span>6 Ranuras de Estado Instantáneo</span>
            </h3>
            <div className="slot-grid">
              {NUMBERED_SLOTS.map((slotId) => {
                const slot = slotMap.get(slotId);
                return (
                  <div key={slotId} className="slot-card">
                    {slot?.screenshotDataUrl ? (
                      <img
                        src={slot.screenshotDataUrl}
                        alt={`Ranura ${slotId}`}
                        className="slot-thumb"
                      />
                    ) : (
                      <div className="slot-thumb">Ranura {slotId}</div>
                    )}
                    <div className="slot-info">
                      {slot ? (
                        <input
                          type="text"
                          className="slot-label-input"
                          defaultValue={slot.label}
                          maxLength={48}
                          onBlur={(e) => {
                            const val = e.target.value.trim();
                            if (val && val !== slot.label) {
                              onRenameSlot(slotId, val);
                            }
                          }}
                        />
                      ) : (
                        <div style={{ fontWeight: 600, fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                          Ranura {slotId} · Vacía
                        </div>
                      )}
                      <div className="slot-meta">
                        {slot
                          ? `${formatDate(slot.updatedAt)} · ${formatKb(slot.byteLength)}`
                          : 'Ideal para guardar antes de reformas o minijuegos'}
                      </div>
                      <div className="slot-actions">
                        <button
                          type="button"
                          className="btn btn-primary btn-xs"
                          disabled={!emulatorReady}
                          onClick={() =>
                            onSaveSlot(slotId, slot?.label ?? `Ranura ${slotId}`)
                          }
                        >
                          Guardar
                        </button>
                        {slot && (
                          <>
                            <button
                              type="button"
                              className="btn btn-xs"
                              disabled={!emulatorReady}
                              onClick={() => onLoadSlot(slotId)}
                            >
                              <Play size={11} /> Cargar
                            </button>
                            <button
                              type="button"
                              className="btn btn-xs"
                              onClick={() => onExportSlot(slotId)}
                              title="Exportar archivo .state"
                            >
                              <Download size={11} />
                            </button>
                            <button
                              type="button"
                              className="btn btn-danger btn-xs"
                              onClick={() => onDeleteSlot(slotId)}
                              title="Eliminar ranura"
                            >
                              <Trash2 size={11} />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Full Portable Backup */}
          <section className="section-card">
            <h3 className="section-title">
              <span>Copia de Seguridad Completa</span>
            </h3>
            <div style={{ fontSize: '0.79rem', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
              Empaqueta tu partida SRAM, las 6 ranuras de estado y tus ajustes en un único archivo{' '}
              <code>.json</code> para llevarte tu hotel a otro ordenador o navegador.
              <div style={{ marginTop: 4, fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                ID de cartucho: <code>{gameKey}</code>
              </div>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <button type="button" className="btn btn-amber btn-xs" onClick={onExportFullBackup}>
                <Download size={13} /> Exportar copia (.json)
              </button>
              <button
                type="button"
                className="btn btn-xs"
                onClick={() => backupInputRef.current?.click()}
              >
                <Upload size={13} /> Restaurar copia (.json)
              </button>
              <input
                ref={backupInputRef}
                type="file"
                accept=".json"
                style={{ display: 'none' }}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) onImportFullBackupFile(f);
                  e.target.value = '';
                }}
              />
            </div>
          </section>
        </div>
      </aside>
    </div>
  );
}
