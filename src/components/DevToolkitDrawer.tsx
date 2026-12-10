import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Coins,
  Flag,
  MapPin,
  RefreshCw,
  Shirt,
  Sparkles,
  Wrench,
  X,
} from 'lucide-react';
import {
  ORIGINAL_LOCATIONS_ES,
  type ExpansionManifest,
} from '../lib/expansions';
import type { LiveDevTelemetry } from '../types';

interface DevToolkitDrawerProps {
  open: boolean;
  emulatorReady: boolean;
  manifest: ExpansionManifest | null;
  onClose: () => void;
  onReadState: () => Promise<LiveDevTelemetry | null>;
  onWarp: (locationId: number, entryId?: number) => Promise<LiveDevTelemetry | null>;
  onSetMoney: (amount: number) => Promise<LiveDevTelemetry | null>;
  onSetFlag: (flag: number, value: boolean) => Promise<LiveDevTelemetry | null>;
  onSetAppearance: (opts: {
    hairNode?: number;
    hairColor?: number;
    skinTone?: number;
    topColor?: number;
    bottomColor?: number;
    reloadRoom?: boolean;
  }) => Promise<LiveDevTelemetry | null>;
}

const HAIR_COLOR_LABELS = ['Pelirrojo', 'Rubio', 'Castaño', 'Negro', 'Gris', 'Azul', 'Rosa', 'Verde'];

export function DevToolkitDrawer({
  open,
  emulatorReady,
  manifest,
  onClose,
  onReadState,
  onWarp,
  onSetMoney,
  onSetFlag,
  onSetAppearance,
}: DevToolkitDrawerProps) {
  const [telemetry, setTelemetry] = useState<LiveDevTelemetry | null>(null);
  const [search, setSearch] = useState('');
  const [moneyInput, setMoneyInput] = useState('5000');
  const [hairNode, setHairNode] = useState(1);
  const [hairColor, setHairColor] = useState(0);
  const [skinTone, setSkinTone] = useState(0);
  const [topColor, setTopColor] = useState(3);
  const [bottomColor, setBottomColor] = useState(4);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    if (!emulatorReady) return;
    setBusy(true);
    try {
      const res = await onReadState();
      setTelemetry(res);
      if (res && res.found) {
        setHairNode(res.hairNode);
        setHairColor(res.hairColor);
        setSkinTone(res.skinTone);
        setTopColor(res.topColor);
        setBottomColor(res.bottomColor);
      }
    } finally {
      setBusy(false);
    }
  }, [emulatorReady, onReadState]);

  useEffect(() => {
    if (open && emulatorReady) {
      void refresh();
    }
  }, [open, emulatorReady, refresh]);

  const allLocations = useMemo(() => {
    const exp = (manifest?.locations ?? []).map((L) => ({
      id: L.id,
      name: L.name,
      expanded: true,
      price: L.price,
    }));
    const orig = ORIGINAL_LOCATIONS_ES.map((L) => ({
      id: L.id,
      name: L.name,
      expanded: false,
      price: 0,
    }));
    return [...exp, ...orig];
  }, [manifest]);

  const filteredLocations = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return allLocations;
    return allLocations.filter(
      (L) => L.name.toLowerCase().includes(q) || String(L.id).includes(q),
    );
  }, [allLocations, search]);

  const currentLocName = useMemo(() => {
    if (!telemetry?.found) return '—';
    const match = allLocations.find((L) => L.id === telemetry.locationId);
    return match ? `${match.name} (#${match.id})` : `ID #${telemetry.locationId}`;
  }, [telemetry, allLocations]);

  const expansionFlags = useMemo(() => {
    const map = manifest?.symbols?.flags ?? {};
    return Object.entries(map).sort((a, b) => a[1] - b[1]);
  }, [manifest]);

  if (!open) return null;

  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <aside className="drawer-panel" onClick={(e) => e.stopPropagation()}>
        <div className="drawer-header">
          <h2 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Wrench size={18} color="#fcd34d" />
            Expansion Toolkit (Dev)
          </h2>
          <button
            type="button"
            className="btn btn-icon"
            onClick={onClose}
            aria-label="Cerrar modo desarrollador"
          >
            <X size={18} />
          </button>
        </div>

        <div className="drawer-body">
          <div className="section-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3>
                <Sparkles size={15} color="#4ade80" /> Telemetría RAM ARM9 en vivo
              </h3>
              <button type="button" className="btn" disabled={busy || !emulatorReady} onClick={() => void refresh()}>
                <RefreshCw size={13} /> Actualizar
              </button>
            </div>
            {telemetry?.found ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <div className="guide-row">
                  <span>Localización actual</span>
                  <strong>{currentLocName}</strong>
                </div>
                <div className="guide-row">
                  <span>Simoleones</span>
                  <strong>{telemetry.money.toLocaleString('es-ES')} $</strong>
                </div>
                <div className="guide-row">
                  <span>Flags activos (3×32 bits)</span>
                  <strong>{telemetry.flagsSet.length} bits</strong>
                </div>
              </div>
            ) : (
              <p className="field-hint">
                {telemetry?.reason ??
                  'Entra en una partida (o carga una ranura) y pulsa Actualizar para inspeccionar la RAM ARM9.'}
              </p>
            )}
          </div>

          <div className="section-card">
            <h3>
              <MapPin size={15} color="#38bdf8" /> Teletransportador (55 localizaciones)
            </h3>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar zona o ID (ej. Neón, Oasis, Sector 51, 39)..."
              style={{
                width: '100%',
                padding: '8px 10px',
                borderRadius: 9,
                border: '1px solid rgba(148,163,184,0.28)',
                background: 'rgba(15,23,42,0.75)',
                color: '#f8fafc',
                fontSize: '0.82rem',
              }}
            />
            <div
              style={{
                maxHeight: 220,
                overflowY: 'auto',
                display: 'flex',
                flexDirection: 'column',
                gap: 5,
              }}
            >
              {filteredLocations.map((L) => (
                <button
                  key={L.id}
                  type="button"
                  className="btn"
                  style={{
                    justifyContent: 'space-between',
                    textAlign: 'left',
                    padding: '7px 10px',
                    borderColor: L.expanded ? 'rgba(74, 222, 128, 0.35)' : undefined,
                  }}
                  disabled={!emulatorReady || busy}
                  onClick={async () => {
                    setBusy(true);
                    const r = await onWarp(L.id, 0);
                    setTelemetry(r);
                    setBusy(false);
                  }}
                >
                  <span style={{ fontSize: '0.8rem' }}>
                    {L.expanded ? '★ ' : ''}
                    {L.name}
                  </span>
                  <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
                    #{L.id}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="section-card">
            <h3>
              <Shirt size={15} color="#f472b6" /> Peluquería y Vestuario en vivo (CAS)
            </h3>
            <p className="field-hint">
              Modifica el registro de apariencia <code>G+0x47AC</code> del Sim directamente en RAM
              y recarga la estancia actual conservando tu posición.
            </p>
            <div className="field-row">
              <label htmlFor="dev-hair-node">Peinado (1–8)</label>
              <input
                id="dev-hair-node"
                type="range"
                min={1}
                max={8}
                value={hairNode}
                onChange={(e) => setHairNode(Number(e.target.value))}
              />
              <strong>{hairNode}</strong>
            </div>
            <div className="field-row">
              <label htmlFor="dev-hair-col">Color pelo</label>
              <select
                id="dev-hair-col"
                value={hairColor}
                onChange={(e) => setHairColor(Number(e.target.value))}
              >
                {HAIR_COLOR_LABELS.map((lbl, idx) => (
                  <option key={lbl} value={idx}>
                    {idx}: {lbl}
                  </option>
                ))}
              </select>
            </div>
            <div className="field-row">
              <label htmlFor="dev-skin">Tono piel (0–11)</label>
              <input
                id="dev-skin"
                type="range"
                min={0}
                max={11}
                value={skinTone}
                onChange={(e) => setSkinTone(Number(e.target.value))}
              />
              <strong>{skinTone}</strong>
            </div>
            <div className="field-row">
              <label htmlFor="dev-top">Color camiseta (0–19)</label>
              <input
                id="dev-top"
                type="range"
                min={0}
                max={19}
                value={topColor}
                onChange={(e) => setTopColor(Number(e.target.value))}
              />
              <strong>{topColor}</strong>
            </div>
            <div className="field-row">
              <label htmlFor="dev-bot">Color pantalón (0–19)</label>
              <input
                id="dev-bot"
                type="range"
                min={0}
                max={19}
                value={bottomColor}
                onChange={(e) => setBottomColor(Number(e.target.value))}
              />
              <strong>{bottomColor}</strong>
            </div>
            <button
              type="button"
              className="btn btn-primary"
              disabled={!emulatorReady || busy}
              onClick={async () => {
                setBusy(true);
                const r = await onSetAppearance({
                  hairNode,
                  hairColor,
                  skinTone,
                  topColor,
                  bottomColor,
                  reloadRoom: true,
                });
                setTelemetry(r);
                setBusy(false);
              }}
            >
              Aplicar nuevo look en partida
            </button>
          </div>

          <div className="section-card">
            <h3>
              <Coins size={15} color="#fcd34d" /> Economía y pruebas de compra
            </h3>
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                type="number"
                min={0}
                max={999999}
                value={moneyInput}
                onChange={(e) => setMoneyInput(e.target.value)}
                style={{
                  flex: 1,
                  padding: '8px 10px',
                  borderRadius: 9,
                  border: '1px solid rgba(148,163,184,0.28)',
                  background: 'rgba(15,23,42,0.75)',
                  color: '#f8fafc',
                }}
              />
              <button
                type="button"
                className="btn btn-amber"
                disabled={!emulatorReady || busy}
                onClick={async () => {
                  setBusy(true);
                  const r = await onSetMoney(Number(moneyInput) || 0);
                  setTelemetry(r);
                  setBusy(false);
                }}
              >
                Fijar $
              </button>
            </div>
          </div>

          {expansionFlags.length > 0 && (
            <div className="section-card">
              <h3>
                <Flag size={15} color="#38bdf8" /> Variables persistentes de expansión
              </h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 5, maxHeight: 200, overflowY: 'auto' }}>
                {expansionFlags.map(([name, fid]) => {
                  const isOn = telemetry?.flagsSet?.includes(fid) ?? false;
                  return (
                    <button
                      key={name}
                      type="button"
                      className="btn"
                      style={{
                        justifyContent: 'space-between',
                        padding: '6px 9px',
                        borderColor: isOn ? 'rgba(74, 222, 128, 0.5)' : undefined,
                      }}
                      disabled={!emulatorReady || busy}
                      onClick={async () => {
                        setBusy(true);
                        const r = await onSetFlag(fid, !isOn);
                        setTelemetry(r);
                        setBusy(false);
                      }}
                    >
                      <span style={{ fontSize: '0.76rem' }}>
                        {name} (#{fid})
                      </span>
                      <strong style={{ fontSize: '0.74rem', color: isOn ? '#4ade80' : '#94a3b8' }}>
                        {isOn ? 'ON' : 'OFF'}
                      </strong>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
