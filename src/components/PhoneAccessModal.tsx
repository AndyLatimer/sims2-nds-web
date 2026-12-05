import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Smartphone, Wifi, X } from 'lucide-react';
import type { NetworkInfo } from '../types';

interface PhoneAccessModalProps {
  open: boolean;
  onClose: () => void;
}

export function PhoneAccessModal({ open, onClose }: PhoneAccessModalProps) {
  const [info, setInfo] = useState<NetworkInfo | null>(null);
  const [isPublicWeb, setIsPublicWeb] = useState(false);
  const [selected, setSelected] = useState(0);
  const [qr, setQr] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setIsPublicWeb(false);
    const host = window.location.hostname;
    const isStaticHost =
      host.endsWith('.github.io') ||
      host.endsWith('.pages.dev') ||
      host.endsWith('.netlify.app') ||
      host.endsWith('.vercel.app');

    const fallbackPublic = () => {
      setIsPublicWeb(true);
      setInfo({ port: 443, urls: [window.location.href] });
      setSelected(0);
    };

    if (isStaticHost) {
      fallbackPublic();
      return;
    }

    fetch('/api/network', { cache: 'no-store' })
      .then((r) => (r.ok ? (r.json() as Promise<NetworkInfo>) : Promise.reject()))
      .then((data) => {
        setInfo(data);
        setSelected(0);
      })
      .catch(fallbackPublic);
  }, [open]);

  const url = info?.urls[selected];

  useEffect(() => {
    if (!url) {
      setQr(null);
      return;
    }
    QRCode.toDataURL(url, { width: 260, margin: 1, color: { dark: '#04130a', light: '#ffffff' } })
      .then(setQr)
      .catch(() => setQr(null));
  }, [url]);

  if (!open) return null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="drawer-header" style={{ padding: 0, border: 'none' }}>
          <h2>
            <Smartphone size={18} color="#4ade80" /> Jugar en el móvil
          </h2>
          <button type="button" className="btn btn-icon" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        {info && info.urls.length === 0 && (
          <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
            No se ha detectado ninguna red local. Conecta el PC al Wi‑Fi o por cable al router.
          </div>
        )}

        {info && info.urls.length > 0 && (
          <>
            <div className="qr-box">
              {qr ? <img src={qr} alt={`Código QR para ${url}`} /> : <div className="spinner" />}
            </div>
            <div className="qr-url">{url}</div>
            {info.urls.length > 1 && (
              <select
                className="select-input"
                value={selected}
                onChange={(e) => setSelected(Number(e.target.value))}
              >
                {info.urls.map((u, i) => (
                  <option key={u} value={i}>
                    {u}
                  </option>
                ))}
              </select>
            )}
            <ol className="phone-steps">
              {isPublicWeb ? (
                <>
                  <li>Escanea el código con la cámara de tu móvil y abre el enlace.</li>
                  <li>
                    Añádelo a tu <strong>pantalla de inicio</strong> para jugar a pantalla completa
                    como una app.
                  </li>
                  <li>
                    Carga tu archivo <code>.nds</code> una vez: queda guardado en el navegador del
                    móvil junto con tus partidas persistentes.
                  </li>
                </>
              ) : (
                <>
                  <li>
                    <Wifi size={13} /> Conecta el móvil a la <strong>misma red Wi‑Fi</strong> que
                    este PC.
                  </li>
                  <li>Escanea el código con la cámara y abre el enlace.</li>
                  <li>
                    La ROM de la carpeta <code>roms/</code> aparece lista para jugar y las partidas
                    se comparten con el PC (carpeta <code>saves/</code>).
                  </li>
                  <li>
                    Si no carga, permite <strong>Node.js</strong> en el Firewall de Windows (redes
                    privadas).
                  </li>
                </>
              )}
            </ol>
          </>
        )}
      </div>
    </div>
  );
}
