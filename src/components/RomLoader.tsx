import { useRef, useState } from 'react';
import {
  FileUp,
  FolderOpen,
  HardDrive,
  Languages,
  Save,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import type { LocalRomSummary } from '../types';
import { PlumbobLogo } from './PlumbobLogo';

interface RomLoaderProps {
  localDiskAvailable: boolean;
  localRoms: LocalRomSummary[];
  busy: boolean;
  touch: boolean;
  showPhoneButton: boolean;
  onOpenPhone: () => void;
  onSelectFile: (file: File) => void;
  onSelectLocalRom: (name: string) => void;
}

function formatMb(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function RomLoader({
  localDiskAvailable,
  localRoms,
  busy,
  touch,
  showPhoneButton,
  onOpenPhone,
  onSelectFile,
  onSelectLocalRom,
}: RomLoaderProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    if (busy) return;
    const file = e.dataTransfer.files?.[0];
    if (file) onSelectFile(file);
  };

  return (
    <div className="loader-page">
      <div className="loader-card">
        <div className="loader-hero">
          <PlumbobLogo size={42} />
          <div>
            <h1>Los Sims 2 DS · Expanded Edition</h1>
            <p>
              Edición ampliada y modernizada en <strong>Español</strong> con <strong>+30 nuevas
              localizaciones 3D</strong> (63 en total), sistema de <strong>vivienda propia</strong>,
              nuevas alas del hotel, simulación día/noche, peluquería CAS y los{' '}
              <strong>3 juegos recreativos restaurados</strong>. El parche BPS se aplica
              localmente sobre tu copia legal europea (ASJP).
            </p>
          </div>
        </div>

        <div
          className={`dropzone ${dragging ? 'dragging' : ''}`}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          onClick={() => !busy && inputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if ((e.key === 'Enter' || e.key === ' ') && !busy) {
              inputRef.current?.click();
            }
          }}
        >
          <input
            ref={inputRef}
            type="file"
            // En Android/iOS el filtro ".nds" suele dejar el archivo en gris: se valida al cargarlo
            accept={touch ? undefined : '.nds'}
            style={{ display: 'none' }}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onSelectFile(file);
              e.target.value = '';
            }}
          />
          <FileUp size={36} color="#4ade80" />
          <div style={{ fontWeight: 700, fontSize: '1.02rem' }}>
            {busy
              ? 'Analizando cartucho y preparando partidas...'
              : touch
                ? 'Toca aquí para elegir tu archivo .nds de Los Sims 2'
                : 'Arrastra aquí tu archivo .nds de Los Sims 2 o haz clic para seleccionarlo'}
          </div>
          <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', maxWidth: 540 }}>
            Recomendamos tu copia legal <strong>Europa (EUR / Multi-idioma)</strong>. Solo
            tienes que cargarla una vez: queda guardada en la caché local del navegador.
          </div>
        </div>

        {localDiskAvailable && (
          <div className="local-roms-box">
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
              }}
            >
              <strong style={{ fontSize: '0.88rem', display: 'flex', alignItems: 'center', gap: 7 }}>
                <FolderOpen size={16} color="#fcd34d" />
                Carpeta local <code>roms/</code> detectada
              </strong>
              <span className="badge badge-sync">
                <HardDrive size={12} /> Sincronización en disco activa
              </span>
            </div>

            {localRoms.length > 0 ? (
              localRoms.map((rom) => (
                <div key={rom.name} className="local-rom-item">
                  <div>
                    <div style={{ fontWeight: 600, fontSize: '0.86rem' }}>{rom.name}</div>
                    <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>
                      {formatMb(rom.size)}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={busy}
                    onClick={() => onSelectLocalRom(rom.name)}
                  >
                    Cargar y jugar
                  </button>
                </div>
              ))
            ) : (
              <div style={{ fontSize: '0.79rem', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                También puedes copiar tu archivo <code>.nds</code> dentro de{' '}
                <code>x:\projects\sims2-nds-web\roms\</code> y recargar la página para abrirlo
                con un clic.
              </div>
            )}
          </div>
        )}

        {showPhoneButton && (
          <button type="button" className="btn btn-amber" onClick={onOpenPhone}>
            <Smartphone size={15} /> Jugar en el móvil (escanear QR)
          </button>
        )}

        <div className="feature-grid">
          <div className="feature-pill">
            <strong>
              <Languages size={15} color="#4ade80" /> Español automático
            </strong>
            <span>
              Preconfigurado con firmware DS en Español para que las ROMs europeas arranquen en
              castellano sin menús técnicos.
            </span>
          </div>
          <div className="feature-pill">
            <strong>
              <Save size={15} color="#38bdf8" /> Doble persistencia real
            </strong>
            <span>
              Autoguardado de batería (SRAM) + 6 ranuras rápidas con captura + sincronización en
              carpeta local <code>saves/</code>.
            </span>
          </div>
          <div className="feature-pill">
            <strong>
              <Sparkles size={15} color="#fcd34d" /> Adaptado a Los Sims 2
            </strong>
            <span>
              Vistas intercambiables al instante (Híbrida, Táctil Grande para cuadros/aspirar),
              micrófono simulado y reloj RTC.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
