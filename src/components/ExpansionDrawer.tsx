import {
  Building2,
  Compass,
  Gamepad2,
  Home,
  Layers,
  RefreshCw,
  Shirt,
  Sparkles,
  Wrench,
  X,
} from 'lucide-react';
import type { ExpansionManifest } from '../lib/expansions';

interface ExpansionDrawerProps {
  open: boolean;
  manifest: ExpansionManifest | null;
  expandedActive: boolean;
  canToggleExpanded: boolean;
  busySwitching: boolean;
  hasVanillaSaveToMigrate: boolean;
  devMode: boolean;
  onClose: () => void;
  onToggleExpanded: (enabled: boolean) => void;
  onMigrateVanillaSave: () => void;
  onOpenWardrobe: () => void;
  onOpenDevToolkit: () => void;
}

const ROUTES_GUIDE = [
  {
    district: 'Salón Recreativo Neón 88',
    from: 'Bar de Mamá (puerta oeste)',
    highlight: '3 recreativas restauradas jugables (Aterrizaje Lunar, Pistolero Espacial, Salto de Tronco) + Torneo de Jonny Melavo (350 $).',
  },
  {
    district: 'Avenida de las Rarezas',
    from: 'Plaza del Pueblo (al oeste del hotel)',
    highlight: 'Restaurante El Cactus Dorado (trabajo 400 $), Boutique Estilo Rareza (mejoras de vivienda), Biblioteca y Clínica, Comisaría (caso Sector 51: 800 $) y Barrio Residencial.',
  },
  {
    district: 'Barrio Residencial e Inmobiliaria',
    from: 'Avenida de las Rarezas (puerta este)',
    highlight: 'Compra tus propias viviendas permanentes con Lútor Millonetis, Manu el Honesto y Bob: Villa Oasis (600 $), Apartamento Mirador (950 $) y Búnker 42 (1.200 $).',
  },
  {
    district: 'Taller y Gasolinera de Jebediah',
    from: 'Plaza del Pueblo (carretera junto a la Cárcel)',
    highlight: 'Trabajo mecánico con Pepe Pimienta (450 $) y atajo directo a la Avenida.',
  },
  {
    district: 'Parque El Cactus Feliz y Estación de Autobuses',
    from: 'Plaza del Pueblo (zona norte tras el hotel)',
    highlight: 'Red de autobuses exprés a la Avenida, al Oasis del Desierto y al Cementerio (misión Cazafantasmas: 600 $).',
  },
  {
    district: 'Ala VIP del Hotel y Spa del Atrio',
    from: 'Vestíbulo 2ª planta (esquina SO) y Atrio (esquina NE)',
    highlight: '5 nuevas salas comprables en el menú oficial de construcción del Ayuntamiento: Suite Oasis Real, Suite Ciber-Futurista, Cafetería del Hotel, Discoteca Club Plumbob y Spa Bienestar.',
  },
  {
    district: 'Oasis de las Palmeras, Mina Abandonada y Sector 51',
    from: 'Desierto (sur → Oasis / oeste → Mina Abandonada)',
    highlight: 'Tu Villa Oasis en el oasis, la Mina con rocas restauradas, el laboratorio alienígena Sector 51 y la escotilla del Búnker 42.',
  },
  {
    district: 'Hospital General, Supermercado y Mercado Nocturno',
    from: 'Avenida de las Rarezas (laterales oeste y este)',
    highlight: 'Guardia médica con Nieves Pesas (500 $). En el Supermercado: trabajo diurno (07:00–19:00, 350 $) vs Mercado Nocturno clandestino (19:00–07:00) con Giuseppi Ruedi y Tommy el Dedos.',
  },
  {
    district: 'Radio Rareza FM y Gimnasio Músculo Solar',
    from: 'Parque El Cactus Feliz (puertas oeste y sureste)',
    highlight: 'Reportaje musical y fotográfico con Marvin Serenata (450 $) y competición atlética con Tanque Reclutas (500 $).',
  },
  {
    district: 'Urbanización Abandonada y Ruinas del Desierto',
    from: 'Barrio Residencial (oeste) y Oasis (este)',
    highlight: 'Banda de Vista Cactus (pistas de corrupción municipal) y expedición faraónica con Lord Topo y Horus (650 $).',
  },
  {
    district: 'Azotea Panorámica y Complejo Omega (Gran Final Ratman)',
    from: 'Ala VIP del Hotel (este → Azotea) y Sector 51 / Búnker 42 → Complejo Omega',
    highlight: 'Helipuerto del hotel con Alfred Óptimo y cameo nocturno del Emperador Xizzle; desenlace secreto en el Complejo Omega (1.500 $).',
  },
];

export function ExpansionDrawer({
  open,
  manifest,
  expandedActive,
  canToggleExpanded,
  busySwitching,
  hasVanillaSaveToMigrate,
  devMode,
  onClose,
  onToggleExpanded,
  onMigrateVanillaSave,
  onOpenWardrobe,
  onOpenDevToolkit,
}: ExpansionDrawerProps) {
  if (!open) return null;

  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <aside className="drawer-panel" onClick={(e) => e.stopPropagation()}>
        <div className="drawer-header">
          <h2 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Sparkles size={19} color="#4ade80" />
            Expanded Edition
          </h2>
          <button
            type="button"
            className="btn btn-icon"
            onClick={onClose}
            aria-label="Cerrar panel de expansión"
          >
            <X size={18} />
          </button>
        </div>

        <div className="drawer-body">
          <div className="section-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <h3>
                <Layers size={15} color="#4ade80" /> Estado de la edición
              </h3>
              <span className={`badge ${expandedActive ? 'badge-sync' : ''}`}>
                {expandedActive ? 'Expanded Edition activa' : 'Juego original (Vanilla)'}
              </span>
            </div>
            <p className="field-hint">
              El parche binario <code>BPS</code> se aplica localmente en tu navegador sobre tu copia
              legítima <strong>ASJP (Europa)</strong> sin redistribuir datos protegidos.
            </p>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button
                type="button"
                className={`btn ${expandedActive ? 'btn-primary' : ''}`}
                disabled={!canToggleExpanded || busySwitching || expandedActive}
                onClick={() => onToggleExpanded(true)}
              >
                <Sparkles size={14} /> Activar Expanded Edition
              </button>
              <button
                type="button"
                className={`btn ${!expandedActive ? 'btn-amber' : ''}`}
                disabled={!canToggleExpanded || busySwitching || !expandedActive}
                onClick={() => onToggleExpanded(false)}
              >
                <RefreshCw size={14} /> Jugar versión Original
              </button>
            </div>
            {!canToggleExpanded && (
              <p className="field-hint" style={{ color: '#fcd34d' }}>
                Carga una ROM europea <strong>Los Sims 2 (ASJP)</strong> para activar el parche de
                Expanded Edition.
              </p>
            )}
            {expandedActive && hasVanillaSaveToMigrate && (
              <button
                type="button"
                className="btn btn-amber"
                onClick={onMigrateVanillaSave}
              >
                Importar mi partida SRAM de la versión Original
              </button>
            )}
          </div>

          {manifest && (
            <div className="section-card">
              <h3>
                <Building2 size={15} color="#38bdf8" /> Contenido compilado (v{manifest.version})
              </h3>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                  gap: 8,
                }}
              >
                <div className="guide-row">
                  <span>Nuevas zonas 3D</span>
                  <strong>+{manifest.stats.newLocations}</strong>
                </div>
                <div className="guide-row">
                  <span>Recreativas nuevas</span>
                  <strong>{manifest.stats.arcadeGames}</strong>
                </div>
                <div className="guide-row">
                  <span>Diálogos nuevos</span>
                  <strong>+{manifest.stats.newConversations}</strong>
                </div>
                <div className="guide-row">
                  <span>Zonas clásicas mejoradas</span>
                  <strong>{manifest.stats.modifiedLocations}</strong>
                </div>
              </div>
              {manifest.packs.map((pk) => (
                <div
                  key={pk.id}
                  style={{
                    padding: '10px 11px',
                    borderRadius: 10,
                    background: 'rgba(15, 23, 42, 0.55)',
                    border: '1px solid rgba(148, 163, 184, 0.16)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 4,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                    <strong style={{ fontSize: '0.84rem', color: '#e2e8f0' }}>{pk.name}</strong>
                    <span className="badge" style={{ fontSize: '0.68rem' }}>{pk.category}</span>
                  </div>
                  <p style={{ margin: 0, fontSize: '0.76rem', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                    {pk.description}
                  </p>
                </div>
              ))}
            </div>
          )}

          <div className="section-card">
            <h3>
              <Compass size={15} color="#fcd34d" /> Atlas de Las Rarezas Expandidas
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {ROUTES_GUIDE.map((r) => (
                <div
                  key={r.district}
                  style={{
                    padding: '8px 10px',
                    borderRadius: 10,
                    background: 'rgba(15, 23, 42, 0.45)',
                    border: '1px solid rgba(148, 163, 184, 0.12)',
                  }}
                >
                  <div style={{ fontWeight: 700, fontSize: '0.82rem', color: '#86efac' }}>
                    {r.district}
                  </div>
                  <div style={{ fontSize: '0.73rem', color: '#fcd34d', marginTop: 2 }}>
                    Acceso: {r.from}
                  </div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: 3, lineHeight: 1.38 }}>
                    {r.highlight}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="section-card">
            <h3>
              <Gamepad2 size={15} color="#c084fc" /> Controles de las 3 Recreativas Restauradas
            </h3>
            <p className="field-hint">
              En las máquinas restauradas (<strong>Aterrizaje Lunar</strong>,{' '}
              <strong>Pistolero Espacial</strong> y <strong>Salto de Tronco</strong>) usa{' '}
              <strong>Cruceta / Stick</strong> para moverte y <strong>Botón B</strong> para
              propulsar, disparar o reiniciar. El <strong>Botón A</strong> sale de la máquina.
            </p>
          </div>

          <div className="section-card">
            <h3>
              <Home size={15} color="#4ade80" /> Sistema de Vivienda Propia
            </h3>
            <p className="field-hint">
              Habla con Lútor Millonetis, Manu el Honesto y Bob el Crímenes en el{' '}
              <strong>Barrio Residencial</strong> para comprar <em>Villa Oasis</em>,{' '}
              <em>Apartamento Mirador</em> o <em>Búnker 42</em>. Visita la{' '}
              <strong>Boutique Estilo Rareza</strong> para instalar el Pack de Muebles de Lujo en
              tus casas.
            </p>
          </div>

          <button type="button" className="btn btn-primary" onClick={onOpenWardrobe}>
            <Shirt size={15} /> Peluquería y Vestuario CAS en vivo (todas las prendas y RatSim)
          </button>

          {devMode && (
            <button type="button" className="btn btn-amber" onClick={onOpenDevToolkit}>
              <Wrench size={15} /> Abrir Sims DS Expansion Toolkit (Modo Dev)
            </button>
          )}
        </div>
      </aside>
    </div>
  );
}
