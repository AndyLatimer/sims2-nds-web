import { useEffect, useState } from 'react';
import { RefreshCw, Save, Shirt, Sparkles, User, X } from 'lucide-react';
import type { LiveDevTelemetry } from '../types';

/**
 * Full Create-a-Sim / Live Barbershop & Wardrobe Studio for The Sims 2 DS: Expanded Edition.
 * Uses the exact verified Overlay 3 rom.bin texture tables (docs/formats/sim.md §3-4) to let players
 * customize gender/model (including unlockable RatSim!), hair style & color, face, torso mesh &
 * all 19-21 tops, legs mesh & all 23-25 bottoms, 12 skin tones, clothing palettes, and saved outfits
 * at any moment during gameplay!
 */

const CAS_TEXTURES = {
  female: {
    heads: [3085, 3086, 3087, 3088, 3089, 3090, 3091, 3092, 3093],
    torsos: [
      3322, 3323, 3324, 3325, 3326, 3327, 3328, 3329, 3334, 3335, 3336, 3337,
      3314, 3318, 3316, 3320, 3315, 3319, 3317, 3321, 3330,
    ],
    legs: [
      3101, 3102, 3104, 3105, 3106, 3107, 3115, 3116, 3117, 3118, 3120, 3121,
      3122, 3123, 3119, 3103, 3113, 3097, 3110, 3096, 3114, 3098, 3108,
    ],
  },
  male: {
    heads: [4757, 4758, 4759, 4760, 4761, 4762, 4763, 4764, 4765],
    torsos: [
      4988, 4989, 4990, 4991, 4992, 4993, 4994, 4995, 4998, 4999, 5000, 5001,
      4996, 4983, 4981, 4985, 4997, 4984, 4982,
    ],
    legs: [
      4770, 4771, 4778, 4779, 4780, 4781, 4783, 4784, 4785, 4786, 4789, 4790,
      4791, 4792, 4772, 4775, 4774, 4767, 4773, 4766, 4782,
    ],
  },
};

const HAIR_COLORS = ['Pelirrojo', 'Rubio', 'Castaño', 'Negro', 'Gris', 'Azul', 'Rosa', 'Verde'];

export interface WardrobeAppearancePayload {
  simModel?: number;
  headTex?: number;
  torsoTex?: number;
  legsTex?: number;
  hairNode?: number;
  torsoNode?: number;
  legsNode?: number;
  hairColor?: number;
  skinTone?: number;
  topColor?: number;
  topColor2?: number;
  bottomColor?: number;
  bottomColor2?: number;
  reloadRoom?: boolean;
}

interface SavedOutfit {
  name: string;
  data: WardrobeAppearancePayload;
}

const BUILTIN_OUTFITS: SavedOutfit[] = [
  {
    name: 'Gerente de Las Rarezas',
    data: {
      simModel: 57, headTex: 3085, torsoTex: 3326, legsTex: 3104,
      hairNode: 2, hairColor: 2, torsoNode: 15, legsNode: 11, skinTone: 1, topColor: 3, bottomColor: 10,
    },
  },
  {
    name: 'Estrella Club Plumbob',
    data: {
      simModel: 57, headTex: 3088, torsoTex: 3334, legsTex: 3115,
      hairNode: 6, hairColor: 6, torsoNode: 16, legsNode: 12, skinTone: 2, topColor: 14, bottomColor: 7,
    },
  },
  {
    name: 'Agente Sector 51',
    data: {
      simModel: 58, headTex: 4757, torsoTex: 4990, legsTex: 4778,
      hairNode: 4, hairColor: 3, torsoNode: 15, legsNode: 10, skinTone: 0, topColor: 0, bottomColor: 0,
    },
  },
  {
    name: 'RatSim Secreto (Desbloqueable)',
    data: {
      simModel: 59, headTex: 3085, torsoTex: 3322, legsTex: 3101,
      hairNode: 1, hairColor: 3, torsoNode: 14, legsNode: 10, skinTone: 1, topColor: 12, bottomColor: 12,
    },
  },
];

const OUTFITS_STORAGE_KEY = 'sims2_expanded_saved_outfits_v1';

interface WardrobeDrawerProps {
  open: boolean;
  emulatorReady: boolean;
  onClose: () => void;
  onReadState: () => Promise<LiveDevTelemetry | null>;
  onApplyAppearance: (opts: WardrobeAppearancePayload) => Promise<LiveDevTelemetry | null>;
}

export function WardrobeDrawer({
  open,
  emulatorReady,
  onClose,
  onReadState,
  onApplyAppearance,
}: WardrobeDrawerProps) {
  const [simModel, setSimModel] = useState(57);
  const [hairNode, setHairNode] = useState(1);
  const [hairColor, setHairColor] = useState(0);
  const [torsoNode, setTorsoNode] = useState(14);
  const [legsNode, setLegsNode] = useState(11);
  const [headIdx, setHeadIdx] = useState(0);
  const [torsoIdx, setTorsoIdx] = useState(0);
  const [legsIdx, setLegsIdx] = useState(0);
  const [skinTone, setSkinTone] = useState(0);
  const [topColor, setTopColor] = useState(8);
  const [topColor2, setTopColor2] = useState(2);
  const [bottomColor, setBottomColor] = useState(10);
  const [bottomColor2, setBottomColor2] = useState(25);
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [savedOutfits, setSavedOutfits] = useState<SavedOutfit[]>(() => {
    try {
      const raw = localStorage.getItem(OUTFITS_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as SavedOutfit[]) : [];
    } catch {
      return [];
    }
  });
  const [newOutfitName, setNewOutfitName] = useState('');

  const isMale = simModel === 58 || simModel === 60;
  const pool = isMale ? CAS_TEXTURES.male : CAS_TEXTURES.female;

  useEffect(() => {
    if (!open || !emulatorReady) return;
    setStatusMsg(null);
    void (async () => {
      const st = await onReadState();
      if (st?.found) {
        setSimModel(st.simModel || 57);
        setHairNode(st.hairNode || 1);
        setHairColor(st.hairColor || 0);
        setSkinTone(st.skinTone || 0);
        setTopColor(st.topColor || 0);
        setBottomColor(st.bottomColor || 0);
      }
    })();
  }, [open, emulatorReady, onReadState]);

  if (!open) return null;

  const buildPayload = (): WardrobeAppearancePayload => ({
    simModel,
    headTex: pool.heads[headIdx % pool.heads.length],
    torsoTex: pool.torsos[torsoIdx % pool.torsos.length],
    legsTex: pool.legs[legsIdx % pool.legs.length],
    hairNode,
    torsoNode,
    legsNode,
    hairColor,
    skinTone,
    topColor,
    topColor2,
    bottomColor,
    bottomColor2,
    reloadRoom: true,
  });

  const apply = async (payload: WardrobeAppearancePayload) => {
    setBusy(true);
    setStatusMsg(null);
    try {
      const res = await onApplyAppearance({ ...payload, reloadRoom: true });
      if (res?.found) {
        setStatusMsg('¡Nuevo look aplicado en partida! Si estás en un menú, entra al mapa para verlo.');
      } else {
        setStatusMsg(res?.reason ?? 'Entra primero en el mapa con tu Sim para cambiar su vestuario en vivo.');
      }
    } finally {
      setBusy(false);
    }
  };

  const saveCurrentOutfit = () => {
    const label = newOutfitName.trim() || `Conjunto ${savedOutfits.length + 1}`;
    const next = [...savedOutfits.slice(-7), { name: label, data: buildPayload() }];
    setSavedOutfits(next);
    setNewOutfitName('');
    try {
      localStorage.setItem(OUTFITS_STORAGE_KEY, JSON.stringify(next));
    } catch {}
  };

  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <aside className="drawer-panel" onClick={(e) => e.stopPropagation()}>
        <div className="drawer-header">
          <h2 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Shirt size={19} color="#f472b6" />
            Peluquería y Vestuario CAS
          </h2>
          <button type="button" className="btn btn-icon" onClick={onClose} aria-label="Cerrar vestuario">
            <X size={18} />
          </button>
        </div>

        <div className="drawer-body">
          <div className="section-card">
            <h3>
              <User size={15} color="#4ade80" /> Modelo, Rasgos y Peinado
            </h3>
            <p className="field-hint">
              Cambia de ropa, peinado, rostro, tono de piel o ponte el traje de RatSim en cualquier
              momento sin salir de la partida.
            </p>
            <div className="field-row">
              <label htmlFor="w-model">Cuerpo / Traje</label>
              <select
                id="w-model"
                className="select-input"
                value={simModel}
                onChange={(e) => {
                  setSimModel(Number(e.target.value));
                  setHeadIdx(0);
                  setTorsoIdx(0);
                  setLegsIdx(0);
                }}
              >
                <option value={57}>Sim Femenino (Normal)</option>
                <option value={58}>Sim Masculino (Normal)</option>
                <option value={59}>RatSim Femenino (Especial)</option>
                <option value={60}>RatSim Masculino (Especial)</option>
              </select>
            </div>

            <div className="field-row">
              <label htmlFor="w-hair-node">Peinado 3D ({hairNode}/8)</label>
              <input id="w-hair-node" type="range" min={1} max={8} value={hairNode} onChange={(e) => setHairNode(Number(e.target.value))} />
            </div>

            <div className="field-row">
              <label htmlFor="w-hair-col">Color de pelo</label>
              <select id="w-hair-col" className="select-input" value={hairColor} onChange={(e) => setHairColor(Number(e.target.value))}>
                {HAIR_COLORS.map((c, idx) => (
                  <option key={c} value={idx}>{idx + 1}. {c}</option>
                ))}
              </select>
            </div>

            <div className="field-row">
              <label htmlFor="w-head">Rostro ({headIdx + 1}/{pool.heads.length})</label>
              <input id="w-head" type="range" min={0} max={pool.heads.length - 1} value={headIdx} onChange={(e) => setHeadIdx(Number(e.target.value))} />
            </div>

            <div className="field-row">
              <label htmlFor="w-skin">Tono de piel ({skinTone + 1}/12)</label>
              <input id="w-skin" type="range" min={0} max={11} value={skinTone} onChange={(e) => setSkinTone(Number(e.target.value))} />
            </div>
          </div>

          <div className="section-card">
            <h3>
              <Shirt size={15} color="#38bdf8" /> Prendas y Paleta de Colores (Overlay 3)
            </h3>
            <div className="field-row">
              <label htmlFor="w-torso-m">Corte superior ({torsoNode - 13}/3)</label>
              <input id="w-torso-m" type="range" min={14} max={16} value={torsoNode} onChange={(e) => setTorsoNode(Number(e.target.value))} />
            </div>
            <div className="field-row">
              <label htmlFor="w-torso-t">Prenda superior ({torsoIdx + 1}/{pool.torsos.length})</label>
              <input id="w-torso-t" type="range" min={0} max={pool.torsos.length - 1} value={torsoIdx} onChange={(e) => setTorsoIdx(Number(e.target.value))} />
            </div>
            <div className="field-row">
              <label htmlFor="w-top-c">Color superior 1 ({topColor + 1}/20)</label>
              <input id="w-top-c" type="range" min={0} max={19} value={topColor} onChange={(e) => setTopColor(Number(e.target.value))} />
            </div>
            <div className="field-row">
              <label htmlFor="w-top-c2">Color superior 2 ({topColor2 + 1}/20)</label>
              <input id="w-top-c2" type="range" min={0} max={19} value={topColor2} onChange={(e) => setTopColor2(Number(e.target.value))} />
            </div>

            <div className="field-row">
              <label htmlFor="w-legs-m">Corte inferior ({legsNode - 9}/4)</label>
              <input id="w-legs-m" type="range" min={10} max={13} value={legsNode} onChange={(e) => setLegsNode(Number(e.target.value))} />
            </div>
            <div className="field-row">
              <label htmlFor="w-legs-t">Prenda inferior ({legsIdx + 1}/{pool.legs.length})</label>
              <input id="w-legs-t" type="range" min={0} max={pool.legs.length - 1} value={legsIdx} onChange={(e) => setLegsIdx(Number(e.target.value))} />
            </div>
            <div className="field-row">
              <label htmlFor="w-bot-c">Color inferior ({bottomColor + 1}/20)</label>
              <input id="w-bot-c" type="range" min={0} max={19} value={bottomColor} onChange={(e) => setBottomColor(Number(e.target.value))} />
            </div>
            <div className="field-row">
              <label htmlFor="w-bot-c2">Detalle inferior ({bottomColor2 + 1}/32)</label>
              <input id="w-bot-c2" type="range" min={0} max={31} value={bottomColor2} onChange={(e) => setBottomColor2(Number(e.target.value))} />
            </div>

            <button
              type="button"
              className="btn btn-primary"
              disabled={!emulatorReady || busy}
              onClick={() => void apply(buildPayload())}
            >
              <RefreshCw size={14} /> Aplicar vestuario en la partida
            </button>
            {statusMsg && (
              <p className="field-hint" style={{ color: '#86efac' }}>
                {statusMsg}
              </p>
            )}
          </div>

          <div className="section-card">
            <h3>
              <Sparkles size={15} color="#fcd34d" /> Conjuntos Guardados y Especiales
            </h3>
            <div style={{ display: 'flex', gap: 6 }}>
              <input
                type="text"
                value={newOutfitName}
                onChange={(e) => setNewOutfitName(e.target.value)}
                placeholder="Nombre del conjunto..."
                style={{
                  flex: 1,
                  padding: '7px 10px',
                  borderRadius: 9,
                  border: '1px solid rgba(148,163,184,0.28)',
                  background: 'rgba(15,23,42,0.75)',
                  color: '#f8fafc',
                  fontSize: '0.8rem',
                }}
              />
              <button type="button" className="btn btn-amber" onClick={saveCurrentOutfit}>
                <Save size={13} /> Guardar
              </button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
              {[...BUILTIN_OUTFITS, ...savedOutfits].map((o, idx) => (
                <button
                  key={`${o.name}-${idx}`}
                  type="button"
                  className="btn"
                  style={{ justifyContent: 'space-between' }}
                  disabled={!emulatorReady || busy}
                  onClick={() => void apply(o.data)}
                >
                  <span style={{ fontSize: '0.8rem' }}>{o.name}</span>
                  <span style={{ fontSize: '0.72rem', color: '#86efac' }}>Vestir</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
}
