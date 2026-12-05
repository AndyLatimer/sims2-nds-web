import {
  BookOpen,
  Clock,
  Gamepad2,
  Mic,
  MousePointerClick,
  Smartphone,
  Sparkles,
  X,
} from 'lucide-react';

interface GuideDrawerProps {
  open: boolean;
  onClose: () => void;
}

export function GuideDrawer({ open, onClose }: GuideDrawerProps) {
  if (!open) return null;

  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <aside className="drawer-panel" onClick={(e) => e.stopPropagation()}>
        <div className="drawer-header">
          <h2>
            <BookOpen size={18} color="#fcd34d" /> Guía · Los Sims 2 (NDS)
          </h2>
          <button type="button" className="btn btn-icon" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div className="drawer-body">
          <section className="section-card">
            <h3 className="section-title">
              <span style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                <Smartphone size={16} color="#38bdf8" /> Jugar en móvil y tablet
              </span>
            </h3>
            <ul style={{ margin: 0, paddingLeft: 18, fontSize: '0.81rem', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
              <li>
                <strong>Vertical u horizontal sin reiniciar:</strong> gira el teléfono cuando
                quieras; el mando táctil se coloca abajo en vertical y a los lados en horizontal
                sin tapar nunca la pantalla táctil de la DS.
              </li>
              <li>
                <strong>Desliza el dedo en la cruceta:</strong> soporta las 8 direcciones
                deslizando el pulgar y permite pulsar varios botones a la vez.
              </li>
              <li>
                <strong>Botón de micrófono integrado:</strong> mantén pulsado el icono del micrófono
                junto a START cuando necesites soplar.
              </li>
              <li>
                <strong>Mando Bluetooth / USB:</strong> si conectas un mando físico, el mando en
                pantalla se oculta automáticamente (puedes ajustarlo en <em>Ajustes</em>).
              </li>
            </ul>
          </section>

          <section className="section-card">
            <h3 className="section-title">
              <span style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                <Gamepad2 size={16} color="#4ade80" /> DualSense (PS5) / Mando Moderno
              </span>
            </h3>
            <div className="control-table">
              <span>Mover al Sim (8 direcciones)</span>
              <kbd>Stick Izq / Cruceta</kbd>
              <span>Girar la cámara</span>
              <kbd>Stick Der (← / →)</kbd>
              <span>Aceptar / Interactuar</span>
              <kbd>✕ (A)</kbd>
              <span>Cancelar / Correr</span>
              <kbd>○ (B)</kbd>
              <span>Acción / Herramienta equipada</span>
              <kbd>□ (X)</kbd>
              <span>Inventario / Menú Sim</span>
              <kbd>△ (Y)</kbd>
              <span>L / R · Pausa / Mapa</span>
              <kbd>L1 / R1 · Options / Create</kbd>
              <span>Modo Lápiz Táctil (acotado a pantalla táctil)</span>
              <kbd>Mantener L2 o pulsar R3</kbd>
              <span>En Modo Lápiz: mover y tocar / arrastrar</span>
              <kbd>Stick Der + R2 / ✕</kbd>
              <span>Cambiar vista de pantalla (Solo Táctil activa lápiz)</span>
              <kbd>Touchpad</kbd>
              <span>Acelerar 2× (mantener en modo cámara)</span>
              <kbd>R2 (RT)</kbd>
              <span>Soplar al micrófono</span>
              <kbd>L3</kbd>
              <span>Guardado / Carga rápida</span>
              <kbd>Create + R1 / L1</kbd>
            </div>
          </section>

          <section className="section-card">
            <h3 className="section-title">
              <span style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                <Gamepad2 size={16} color="#4ade80" /> Controles en PC y Táctil
              </span>
            </h3>
            <div className="control-table">
              <span>Mover al Sim / Navegar menús</span>
              <kbd>Flechas</kbd>
              <span>Botón A · Aceptar / Interactuar</span>
              <kbd>X</kbd>
              <span>Botón B · Cancelar / Correr</span>
              <kbd>Z</kbd>
              <span>Botón X · Inventario / Acciones</span>
              <kbd>S</kbd>
              <span>Botón Y · Teléfono / Herramienta</span>
              <kbd>A</kbd>
              <span>Botones L / R · Girar cámara o páginas</span>
              <kbd>Q / E</kbd>
              <span>START · Menú de pausa y opciones</span>
              <kbd>Enter</kbd>
              <span>SELECT · Vista / Mapa rápido</span>
              <kbd>Shift</kbd>
              <span>Soplar al micrófono de la DS</span>
              <kbd>M</kbd>
              <span>Pantalla táctil (Lápiz DS)</span>
              <kbd>Ratón / Dedo</kbd>
              <span>Guardado / Carga rápida instantánea</span>
              <kbd>F5 / F8</kbd>
              <span>Alternar diseño de pantallas</span>
              <kbd>F9</kbd>
            </div>
          </section>

          <section className="section-card">
            <h3 className="section-title">
              <span style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                <Sparkles size={16} color="#4ade80" /> Adaptaciones para Las Rarezas
              </span>
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 11, fontSize: '0.82rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
              <div style={{ display: 'flex', gap: 9 }}>
                <MousePointerClick size={18} color="#38bdf8" style={{ flexShrink: 0, marginTop: 2 }} />
                <div>
                  <strong style={{ color: 'var(--text-primary)' }}>Vista «Táctil Grande» para minijuegos:</strong>{' '}
                  Cuando vayas a <strong>pintar cuadros en la Galería de Arte</strong>, usar el{' '}
                  <strong>aspirador de polvo/ectoplasma</strong> o tocar en la caja registradora,
                  pulsa <strong>Táctil Grande</strong> arriba (o <kbd>F9</kbd>) para ampliar la
                  pantalla inferior sin perder tu progreso.
                </div>
              </div>

              <div style={{ display: 'flex', gap: 9 }}>
                <Mic size={18} color="#fcd34d" style={{ flexShrink: 0, marginTop: 2 }} />
                <div>
                  <strong style={{ color: 'var(--text-primary)' }}>Micrófono simulado integrado:</strong>{' '}
                  Si algún evento o interacción pide soplar o hacer ruido, mantén pulsada la tecla{' '}
                  <kbd>M</kbd> para enviar ruido de soplido sin necesidad de micrófono físico.
                </div>
              </div>

              <div style={{ display: 'flex', gap: 9 }}>
                <Clock size={18} color="#4ade80" style={{ flexShrink: 0, marginTop: 2 }} />
                <div>
                  <strong style={{ color: 'var(--text-primary)' }}>Reloj en tiempo real (RTC):</strong>{' '}
                  El hotel de Las Rarezas avanza según la hora real de tu ordenador (día/noche,
                  huéspedes especiales, apertura de la tienda y eventos). Guarda en la recepción o
                  con <kbd>F5</kbd> antes de cerrar la pestaña.
                </div>
              </div>
            </div>
          </section>

          <section className="section-card">
            <h3 className="section-title">
              <span>Consejos rápidos del Hotel</span>
            </h3>
            <ul style={{ margin: 0, paddingLeft: 18, fontSize: '0.81rem', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
              <li>
                <strong>Recoge latas y barras de metal</strong> en el desierto y vendelas en la
                tienda para financiar rápido la Suite del Ático y el Casino.
              </li>
              <li>
                <strong>Mantén la cordura alta:</strong> si baja demasiado, aparecerán invasores o
                tu Sim se desmayará; habla o relájate en tu habitación.
              </li>
              <li>
                <strong>Doble seguridad:</strong> usa el guardado normal del juego cuando avances
                días importantes y usa las 6 ranuras rápidas antes de negociar con huéspedes
                difíciles.
              </li>
            </ul>
          </section>
        </div>
      </aside>
    </div>
  );
}
