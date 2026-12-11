import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeftRight, FastForward, Menu, RotateCcw, Zap } from 'lucide-react';
import { DevToolkitDrawer } from './components/DevToolkitDrawer';
import {
  EmulatorStage,
  type EmulatorStageHandle,
} from './components/EmulatorStage';
import { ExpansionDrawer } from './components/ExpansionDrawer';
import { GuideDrawer } from './components/GuideDrawer';
import { WardrobeDrawer } from './components/WardrobeDrawer';
import { MobileMenuSheet } from './components/MobileMenuSheet';
import { PhoneAccessModal } from './components/PhoneAccessModal';
import { RomLoader } from './components/RomLoader';
import { SavesDrawer } from './components/SavesDrawer';
import { SettingsDrawer } from './components/SettingsDrawer';
import { TopBar } from './components/TopBar';
import { TouchControls } from './components/TouchControls';
import { useDeviceProfile } from './hooks/useDeviceProfile';
import { useGamepad } from './hooks/useGamepad';
import {
  exportFullBackup,
  exportSramFile,
  exportStateFile,
  normalizeImportedSram,
  parseFullBackup,
} from './lib/backup';
import {
  checkLocalDiskAvailable,
  deleteSlotFromDisk,
  fetchLocalRom,
  listLocalRoms,
  pushSlotToDisk,
  pushSramToDisk,
  syncOnGameLoad,
} from './lib/localSync';
import {
  buildExpandedRomBuffer,
  fetchExpansionManifest,
  isCompatibleBaseRom,
  type ExpansionManifest,
} from './lib/expansions';
import { computeGameKey, parseNdsHeader } from './lib/ndsHeader';
import {
  clearActiveRom,
  clearBiosFile,
  deleteSlot,
  getDefaultSettings,
  loadActiveRom,
  loadAllBios,
  loadSettings,
  loadSram,
  saveActiveRom,
  saveBiosFile,
  saveSettings,
  saveSlot,
  saveSram,
} from './lib/storage';
import type {
  ActiveRomRecord,
  BiosFileRecord,
  BiosKind,
  LocalRomSummary,
  SaveSlotRecord,
  ScreenLayout,
  SlotId,
  SramRecord,
  StorageStatus,
  ToastMessage,
  UserSettings,
} from './types';

const LAYOUT_CYCLE: ScreenLayout[] = [
  'left/right',
  'top/bottom',
  'top only',
  'bottom only',
  'hybrid/top',
];

export function App() {
  const shellRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<EmulatorStageHandle | null>(null);
  const hotSwapStateRef = useRef<Uint8Array | null>(null);
  const baseRomRef = useRef<ActiveRomRecord | null>(null);
  const device = useDeviceProfile();
  const [menuOpen, setMenuOpen] = useState(false);
  const [phoneOpen, setPhoneOpen] = useState(false);

  const [initializing, setInitializing] = useState(true);
  const [loadingRom, setLoadingRom] = useState(false);
  const [localDiskAvailable, setLocalDiskAvailable] = useState(false);
  const [localRoms, setLocalRoms] = useState<LocalRomSummary[]>([]);

  const [expansionManifest, setExpansionManifest] = useState<ExpansionManifest | null>(null);
  const [expandedActive, setExpandedActive] = useState(false);
  const [canToggleExpanded, setCanToggleExpanded] = useState(false);
  const [hasVanillaSaveToMigrate, setHasVanillaSaveToMigrate] = useState(false);
  const [busySwitchingEdition, setBusySwitchingEdition] = useState(false);

  const [rom, setRom] = useState<ActiveRomRecord | null>(null);
  const [sram, setSram] = useState<SramRecord | null>(null);
  const [initialSramBytes, setInitialSramBytes] = useState<Uint8Array | null>(null);
  const [slots, setSlots] = useState<SaveSlotRecord[]>([]);
  const [settings, setSettings] = useState<UserSettings>(() => getDefaultSettings());
  const [biosRecords, setBiosRecords] = useState<Partial<Record<BiosKind, BiosFileRecord>>>({});

  const [bootGeneration, setBootGeneration] = useState(1);
  const [emulatorReady, setEmulatorReady] = useState(false);
  const [fastForward, setFastForward] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const [activeDrawer, setActiveDrawer] = useState<
    'saves' | 'guide' | 'settings' | 'expansion' | 'wardrobe' | 'dev' | null
  >(null);
  const [storageStatus, setStorageStatus] = useState<StorageStatus>({
    localDiskAvailable: false,
    lastSavedAt: null,
    savingNow: false,
    saveSource: 'browser',
    persistentStorage: null,
  });
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const pushToast = useCallback(
    (tone: ToastMessage['tone'], text: string) => {
      const id = Date.now() + Math.floor(Math.random() * 1000);
      setToasts((prev) => [...prev.slice(-3), { id, tone, text }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4200);
    },
    [],
  );

  const mountBaseRecord = useCallback(
    async (
      baseRecord: ActiveRomRecord,
      diskAvailable: boolean,
      manifest: ExpansionManifest | null,
      wantExpanded: boolean,
      announce: boolean,
    ) => {
      baseRomRef.current = baseRecord;
      const compatible = Boolean(manifest && isCompatibleBaseRom(baseRecord.buffer, manifest));
      setCanToggleExpanded(compatible);

      let activeRecord: ActiveRomRecord = baseRecord;
      let isExpanded = false;

      if (compatible && wantExpanded && manifest) {
        try {
          const patchedBuffer = await buildExpandedRomBuffer(baseRecord.buffer, manifest);
          activeRecord = {
            ...baseRecord,
            buffer: patchedBuffer,
            byteLength: patchedBuffer.byteLength,
            gameKey: `${baseRecord.gameKey}_expanded`,
          };
          isExpanded = true;
        } catch (err) {
          pushToast(
            'warning',
            err instanceof Error
              ? `No se pudo aplicar el parche Expanded Edition: ${err.message}`
              : 'No se pudo aplicar el parche Expanded Edition; arrancando original.',
          );
        }
      }

      const [synced, vanillaSram] = await Promise.all([
        syncOnGameLoad(activeRecord.gameKey, diskAvailable),
        isExpanded ? loadSram(baseRecord.gameKey).catch(() => null) : Promise.resolve(null),
      ]);

      setExpandedActive(isExpanded);
      setHasVanillaSaveToMigrate(Boolean(isExpanded && vanillaSram && !synced.sram));
      setRom(activeRecord);
      setSram(synced.sram);
      setInitialSramBytes(synced.sram ? synced.sram.data : null);
      setSlots(synced.slots);
      setBootGeneration((g) => g + 1);
      setStorageStatus((prev) => ({
        ...prev,
        lastSavedAt: synced.sram?.updatedAt ?? null,
      }));

      if (announce) {
        if (!baseRecord.header.supportsSpanish) {
          pushToast(
            'warning',
            `ROM detectada como ${baseRecord.header.regionLabel}. Para jugar en Español y Expanded Edition usa la versión Europa (ASJP).`,
          );
        } else if (isExpanded && manifest) {
          pushToast(
            'success',
            `Los Sims 2 DS: Expanded Edition v${manifest.version} listo (+${manifest.stats.newLocations} zonas 3D, ${manifest.stats.arcadeGames} recreativas).`,
          );
        } else {
          pushToast(
            'success',
            `${baseRecord.header.isSims2 ? 'Los Sims 2' : baseRecord.header.title} listo en Español.`,
          );
        }
      }
    },
    [pushToast],
  );

  const activateRomBuffer = useCallback(
    async (
      buffer: ArrayBuffer,
      fileName: string,
      diskAvailable: boolean,
      persistRom = true,
    ) => {
      const header = parseNdsHeader(buffer);
      const identity = await computeGameKey(buffer, header);
      const baseRecord: ActiveRomRecord = {
        id: 'active-rom',
        fileName,
        byteLength: buffer.byteLength,
        updatedAt: Date.now(),
        gameKey: identity.gameKey,
        gameId: identity.gameId,
        header,
        buffer,
      };

      if (persistRom) {
        await saveActiveRom(baseRecord);
      }

      const manifest = expansionManifest ?? (await fetchExpansionManifest());
      if (manifest && !expansionManifest) setExpansionManifest(manifest);
      await mountBaseRecord(baseRecord, diskAvailable, manifest, settings.expandedEdition, true);
    },
    [expansionManifest, mountBaseRecord, settings.expandedEdition],
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [diskOk, loadedSettings, loadedBios, cachedRom, manifest] = await Promise.all([
          checkLocalDiskAvailable(),
          loadSettings(),
          loadAllBios(),
          loadActiveRom(),
          fetchExpansionManifest(),
        ]);
        if (cancelled) return;

        setLocalDiskAvailable(diskOk);
        setSettings(loadedSettings);
        setBiosRecords(loadedBios);
        setExpansionManifest(manifest);
        setStorageStatus({
          localDiskAvailable: diskOk,
          lastSavedAt: null,
          savingNow: false,
          saveSource: diskOk ? 'browser+disk' : 'browser',
          persistentStorage: null,
        });

        // Pide al navegador almacenamiento persistente: evita que el móvil borre
        // las partidas de IndexedDB cuando le falte espacio.
        if (navigator.storage && typeof navigator.storage.persist === 'function') {
          navigator.storage
            .persist()
            .then((granted) =>
              setStorageStatus((prev) => ({ ...prev, persistentStorage: granted })),
            )
            .catch(() => {});
        }

        if (diskOk) {
          const romList = await listLocalRoms();
          if (!cancelled) setLocalRoms(romList);
        }

        if (cachedRom) {
          await mountBaseRecord(
            cachedRom,
            diskOk,
            manifest,
            loadedSettings.expandedEdition,
            false,
          );
        }
      } finally {
        if (!cancelled) setInitializing(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [mountBaseRecord]);

  useEffect(() => {
    document.documentElement.style.fontSize = settings.uiScale === 'large' ? '112%' : '';
  }, [settings.uiScale]);

  const handleToggleExpanded = useCallback(
    async (enabled: boolean) => {
      const base = baseRomRef.current;
      if (!base || busySwitchingEdition) return;
      setBusySwitchingEdition(true);
      try {
        if (emulatorReady && stageRef.current) {
          const flushed = await stageRef.current.flushSram();
          if (flushed) await handleSramUpdate(flushed);
        }
        const nextSettings: UserSettings = { ...settings, expandedEdition: enabled };
        setSettings(nextSettings);
        await saveSettings(nextSettings);
        await mountBaseRecord(base, localDiskAvailable, expansionManifest, enabled, true);
      } finally {
        setBusySwitchingEdition(false);
      }
    },
    [
      busySwitchingEdition,
      emulatorReady,
      expansionManifest,
      localDiskAvailable,
      mountBaseRecord,
      settings,
    ],
  );

  const handleMigrateVanillaSave = useCallback(async () => {
    const base = baseRomRef.current;
    if (!base || !rom || !expandedActive) return;
    const vanilla = await loadSram(base.gameKey);
    if (!vanilla) {
      pushToast('info', 'No se encontró ninguna partida SRAM de la versión original.');
      return;
    }
    const copy = new Uint8Array(vanilla.data.byteLength);
    copy.set(vanilla.data);
    await saveSram({
      gameKey: rom.gameKey,
      data: copy,
      updatedAt: Date.now(),
      byteLength: copy.byteLength,
    });
    if (localDiskAvailable) {
      await pushSramToDisk(rom.gameKey, copy, Date.now());
    }
    setHasVanillaSaveToMigrate(false);
    setInitialSramBytes(copy);
    if (emulatorReady && stageRef.current) {
      await stageRef.current.injectSram(copy);
    } else {
      setBootGeneration((g) => g + 1);
    }
    pushToast('success', 'Partida SRAM original migrada a Expanded Edition.');
  }, [emulatorReady, expandedActive, localDiskAvailable, pushToast, rom]);

  const handleCaptureScreenshot = useCallback(async () => {
    if (!emulatorReady || !stageRef.current) return;
    const dataUrl = await stageRef.current.captureScreenshot();
    if (!dataUrl) {
      pushToast('error', 'No se pudo capturar la pantalla en este momento.');
      return;
    }
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `sims2-expanded-${new Date().toISOString().replace(/[:.]/g, '-')}.png`;
    link.click();
    pushToast('success', 'Captura PNG guardada.');
  }, [emulatorReady, pushToast]);

  const handleSramUpdate = useCallback(
    async (bytes: Uint8Array) => {
      if (!rom) return;
      const now = Date.now();
      const record: SramRecord = {
        gameKey: rom.gameKey,
        data: bytes,
        updatedAt: now,
        byteLength: bytes.byteLength,
      };
      setStorageStatus((prev) => ({ ...prev, savingNow: true }));
      try {
        await saveSram(record);
        if (localDiskAvailable) {
          await pushSramToDisk(rom.gameKey, bytes, now);
        }
        setSram(record);
        setInitialSramBytes(bytes);
        setStorageStatus((prev) => ({
          ...prev,
          savingNow: false,
          lastSavedAt: now,
        }));
      } catch {
        setStorageStatus((prev) => ({ ...prev, savingNow: false }));
      }
    },
    [rom, localDiskAvailable],
  );

  const handleFlushSram = useCallback(async () => {
    if (!emulatorReady || !stageRef.current) return;
    setStorageStatus((prev) => ({ ...prev, savingNow: true }));
    const bytes = await stageRef.current.flushSram();
    if (bytes) {
      await handleSramUpdate(bytes);
      pushToast('success', 'Partida SRAM guardada correctamente.');
    } else {
      setStorageStatus((prev) => ({ ...prev, savingNow: false }));
      pushToast('info', 'No hay cambios nuevos de SRAM todavía.');
    }
  }, [emulatorReady, handleSramUpdate, pushToast]);

  const handleSaveSlot = useCallback(
    async (slotId: SlotId, customLabel?: string) => {
      if (!rom || !emulatorReady || !stageRef.current) return;
      const captured = await stageRef.current.captureState(slotId);
      if (!captured) {
        pushToast('error', 'No se pudo capturar el estado del emulador.');
        return;
      }
      const existing = slots.find((s) => s.slotId === slotId);
      const label =
        customLabel ||
        existing?.label ||
        (slotId === 'quick' ? 'Guardado rápido' : `Ranura ${slotId}`);
      const now = Date.now();
      const saved = await saveSlot(
        rom.gameKey,
        slotId,
        label,
        captured.data,
        now,
        captured.screenshotDataUrl,
      );
      if (localDiskAvailable) {
        await pushSlotToDisk(rom.gameKey, saved);
      }
      setSlots((prev) => {
        const filtered = prev.filter((item) => item.slotId !== slotId);
        return [...filtered, saved].sort((a, b) => a.slotId.localeCompare(b.slotId));
      });
      setStorageStatus((prev) => ({ ...prev, lastSavedAt: now }));
      pushToast(
        'success',
        slotId === 'quick'
          ? 'Guardado rápido completado (F8 para cargar).'
          : `${label} guardada.`,
      );
      stageRef.current.focusFrame();
    },
    [rom, emulatorReady, slots, localDiskAvailable, pushToast],
  );

  const handleLoadSlot = useCallback(
    async (slotId: SlotId) => {
      if (!emulatorReady || !stageRef.current) return;
      const target = slots.find((s) => s.slotId === slotId);
      if (!target) {
        pushToast('warning', 'Esa ranura está vacía.');
        return;
      }
      const ok = await stageRef.current.loadState(slotId, target.data);
      if (ok) {
        pushToast('success', `Cargado: ${target.label}.`);
        stageRef.current.focusFrame();
      } else {
        pushToast('error', 'No se pudo cargar la ranura.');
      }
    },
    [emulatorReady, slots, pushToast],
  );

  const handleRenameSlot = useCallback(
    async (slotId: SlotId, newLabel: string) => {
      if (!rom) return;
      const target = slots.find((s) => s.slotId === slotId);
      if (!target) return;
      const updated = await saveSlot(
        rom.gameKey,
        slotId,
        newLabel,
        target.data,
        Date.now(),
        target.screenshotDataUrl,
      );
      if (localDiskAvailable) {
        await pushSlotToDisk(rom.gameKey, updated);
      }
      setSlots((prev) =>
        prev.map((s) => (s.slotId === slotId ? updated : s)),
      );
    },
    [rom, slots, localDiskAvailable],
  );

  const handleDeleteSlot = useCallback(
    async (slotId: SlotId) => {
      if (!rom) return;
      await deleteSlot(rom.gameKey, slotId);
      if (localDiskAvailable) {
        await deleteSlotFromDisk(rom.gameKey, slotId);
      }
      setSlots((prev) => prev.filter((s) => s.slotId !== slotId));
      pushToast('info', `Ranura ${slotId} eliminada.`);
    },
    [rom, localDiskAvailable, pushToast],
  );

  const rebootWithHotSwap = useCallback(
    async (nextSettings: UserSettings, preserveState: boolean) => {
      if (preserveState && emulatorReady && stageRef.current) {
        const [flushedSram, captured] = await Promise.all([
          stageRef.current.flushSram(),
          stageRef.current.captureState('quick'),
        ]);
        if (flushedSram && rom) {
          await handleSramUpdate(flushedSram);
        }
        if (captured?.data) {
          hotSwapStateRef.current = captured.data;
        }
      }
      setSettings(nextSettings);
      await saveSettings(nextSettings);
      setBootGeneration((g) => g + 1);
    },
    [emulatorReady, rom, handleSramUpdate],
  );

  const handleChangeLayout = useCallback(
    async (layout: ScreenLayout) => {
      if (layout === settings.layout) return;
      const next = { ...settings, layout };
      setSettings(next);
      await saveSettings(next);
      if (emulatorReady && stageRef.current) {
        stageRef.current.setLiveOption('layout', layout);
        stageRef.current.focusFrame();
      }
    },
    [settings, emulatorReady],
  );

  const handleSwapScreen = useCallback(() => {
    const order: ScreenLayout[] = device.portrait
      ? ['top/bottom', 'bottom only', 'top only']
      : ['top only', 'bottom only', 'left/right'];
    const idx = order.indexOf(settings.layout);
    const nextLayout = order[(idx + 1) % order.length];
    handleChangeLayout(nextLayout);
    const names: Record<ScreenLayout, string> = {
      'top only': 'Solo 3D (Pantalla completa)',
      'bottom only': 'Solo Táctil (Lápiz gigante)',
      'left/right': 'Dual horizontal',
      'top/bottom': 'Vertical DS',
      'hybrid/top': 'Grande + Táctil',
    };
    pushToast('info', `Vista: ${names[nextLayout]}`);
  }, [device.portrait, settings.layout, handleChangeLayout, pushToast]);

  const swapNextLabel = useMemo(() => {
    if (settings.layout === 'top only') return 'Táctil';
    if (settings.layout === 'bottom only') return device.portrait ? 'Dual' : 'Dual';
    return 'Solo 3D';
  }, [settings.layout, device.portrait]);

  // Al girar el móvil entre vertical y horizontal, adapta top/bottom <-> left/right al instante sin reiniciar
  const prevPortraitRef = useRef(device.portrait);
  useEffect(() => {
    if (prevPortraitRef.current === device.portrait) return;
    prevPortraitRef.current = device.portrait;
    if (!device.touch || !rom) return;
    if (device.portrait && settings.layout === 'left/right') {
      handleChangeLayout('top/bottom');
    } else if (!device.portrait && settings.layout === 'top/bottom') {
      handleChangeLayout('left/right');
    }
  }, [device.portrait, device.touch, rom, settings.layout, handleChangeLayout]);

  const handleUpdateSettings = useCallback(
    async (patch: Partial<UserSettings>, requiresReboot = false) => {
      const next = { ...settings, ...patch };
      if (requiresReboot) {
        const canHotSwap = patch.core === undefined;
        await rebootWithHotSwap(next, canHotSwap);
      } else {
        setSettings(next);
        await saveSettings(next);
        if (patch.volume !== undefined || patch.muted !== undefined) {
          stageRef.current?.setVolume(next.volume, next.muted);
        }
        if (patch.shader !== undefined) {
          stageRef.current?.setLiveOption('shader', next.shader);
        }
        if (patch.frameskip !== undefined && next.core !== 'melonds') {
          stageRef.current?.setLiveOption('desmume_frameskip', next.frameskip);
        }
        if (patch.vsync !== undefined) {
          stageRef.current?.setLiveOption('vsync', next.vsync ? 'enabled' : 'disabled');
        }
        if (patch.showFps !== undefined) {
          stageRef.current?.setLiveOption('fps', next.showFps ? 'show' : 'hide');
        }
      }
    },
    [settings, rebootWithHotSwap],
  );

  const handleSelectRomFile = useCallback(
    async (file: File) => {
      if (!file.name.toLowerCase().endsWith('.nds')) {
        pushToast('error', 'Selecciona un archivo de Nintendo DS (.nds).');
        return;
      }
      setLoadingRom(true);
      try {
        const buffer = await file.arrayBuffer();
        await activateRomBuffer(buffer, file.name, localDiskAvailable, true);
      } catch (err) {
        pushToast(
          'error',
          err instanceof Error ? err.message : 'No se pudo leer el archivo .nds',
        );
      } finally {
        setLoadingRom(false);
      }
    },
    [activateRomBuffer, localDiskAvailable, pushToast],
  );

  const handleSelectLocalRom = useCallback(
    async (name: string) => {
      setLoadingRom(true);
      try {
        const buffer = await fetchLocalRom(name);
        await activateRomBuffer(buffer, name, localDiskAvailable, true);
      } catch (err) {
        pushToast(
          'error',
          err instanceof Error ? err.message : 'No se pudo cargar la ROM local',
        );
      } finally {
        setLoadingRom(false);
      }
    },
    [activateRomBuffer, localDiskAvailable, pushToast],
  );

  const handleImportSramFile = useCallback(
    async (file: File) => {
      if (!rom) return;
      const rawBytes = new Uint8Array(await file.arrayBuffer());
      const normalized = normalizeImportedSram(rawBytes, file.name);
      await handleSramUpdate(normalized);
      if (emulatorReady && stageRef.current) {
        await stageRef.current.injectSram(normalized);
      }
      pushToast('success', 'Partida SRAM importada y aplicada.');
    },
    [rom, emulatorReady, handleSramUpdate, pushToast],
  );

  const handleImportFullBackup = useCallback(
    async (file: File) => {
      if (!rom) return;
      try {
        const text = await file.text();
        const backup = parseFullBackup(text);
        if (backup.gameKey !== rom.gameKey) {
          pushToast(
            'warning',
            'La copia corresponde a otra variante de ROM, restaurando de todas formas en este cartucho.',
          );
        }
        if (backup.sram) {
          await handleSramUpdate(backup.sram.data);
          if (emulatorReady && stageRef.current) {
            await stageRef.current.injectSram(backup.sram.data);
          }
        }
        const restoredSlots: SaveSlotRecord[] = [];
        for (const s of backup.slots) {
          const saved = await saveSlot(
            rom.gameKey,
            s.slotId,
            s.label,
            s.data,
            s.updatedAt,
            s.screenshotDataUrl,
          );
          if (localDiskAvailable) {
            await pushSlotToDisk(rom.gameKey, saved);
          }
          restoredSlots.push(saved);
        }
        setSlots(restoredSlots.sort((a, b) => a.slotId.localeCompare(b.slotId)));
        pushToast('success', 'Copia de seguridad completa restaurada.');
      } catch (err) {
        pushToast(
          'error',
          err instanceof Error ? err.message : 'No se pudo importar la copia JSON.',
        );
      }
    },
    [rom, emulatorReady, localDiskAvailable, handleSramUpdate, pushToast],
  );

  const handleToggleFullscreen = useCallback(() => {
    const el = shellRef.current;
    if (!el) return;
    if (!document.fullscreenElement) {
      el.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }, []);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Auto-flush SRAM when user switches tab / hides browser (pagehide = iOS al cerrar la app)
  useEffect(() => {
    const flush = () => {
      if (emulatorReady && stageRef.current) {
        stageRef.current.flushSram().then((bytes) => {
          if (bytes) handleSramUpdate(bytes);
        });
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', flush);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', flush);
    };
  }, [emulatorReady, handleSramUpdate]);

  // Mantener la pantalla del móvil encendida mientras se juega
  useEffect(() => {
    if (!emulatorReady) return;
    type WakeLockSentinelLike = { release: () => Promise<void> };
    const nav = navigator as Navigator & {
      wakeLock?: { request: (type: 'screen') => Promise<WakeLockSentinelLike> };
    };
    if (!nav.wakeLock) return;
    let sentinel: WakeLockSentinelLike | null = null;
    const acquire = () => {
      if (document.visibilityState !== 'visible') return;
      nav.wakeLock
        ?.request('screen')
        .then((s) => {
          sentinel = s;
        })
        .catch(() => {});
    };
    acquire();
    document.addEventListener('visibilitychange', acquire);
    return () => {
      document.removeEventListener('visibilitychange', acquire);
      sentinel?.release().catch(() => {});
    };
  }, [emulatorReady]);

  // Global keyboard shortcuts (F2, F5, F8, F9)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!rom) return;
      if (e.key === 'F5') {
        e.preventDefault();
        handleSaveSlot('quick', 'Guardado rápido');
      } else if (e.key === 'F8') {
        e.preventDefault();
        handleLoadSlot('quick');
      } else if (e.key === 'F2') {
        e.preventDefault();
        handleFlushSram();
      } else if (e.key === 'F9') {
        e.preventDefault();
        const idx = LAYOUT_CYCLE.indexOf(settings.layout);
        const nextLayout = LAYOUT_CYCLE[(idx + 1) % LAYOUT_CYCLE.length];
        handleChangeLayout(nextLayout);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [rom, settings.layout, handleSaveSlot, handleLoadSlot, handleFlushSram, handleChangeLayout]);

  const biosDataMap = useMemo(() => {
    const out: Partial<Record<BiosKind, Uint8Array>> = {};
    for (const key of ['bios7', 'bios9', 'firmware'] as BiosKind[]) {
      const rec = biosRecords[key];
      if (rec) out[key] = rec.data;
    }
    return out;
  }, [biosRecords]);

  const hasQuickSlot = slots.some((s) => s.slotId === 'quick');

  const handlePadInput = useCallback((index: number, pressed: boolean) => {
    stageRef.current?.pressButton(index, pressed);
  }, []);

  const gamepad = useGamepad({
    enabled: Boolean(rom && emulatorReady && !activeDrawer && !menuOpen && !phoneOpen),
    layout: settings.gamepadLayout ?? 'modern',
    screenLayout: settings.layout,
    stylusEnabled: settings.gamepadStylus !== false,
    rumbleEnabled: settings.gamepadRumble !== false,
    onButtonInput: handlePadInput,
    onStylusMove: (pos) => {
      stageRef.current?.updateVirtualCursor(pos.visible, pos.nx, pos.ny, pos.pressed);
    },
    onStylusEvent: (nx, ny, phase, pressed) => {
      stageRef.current?.simulateStylus(nx, ny, phase, pressed);
    },
    onSwapScreen: handleSwapScreen,
    onFastForwardHold: (active) => {
      setFastForward(active);
      stageRef.current?.setFastForward(active);
    },
    onQuickSave: () => handleSaveSlot('quick', 'Guardado rápido'),
    onQuickLoad: () => handleLoadSlot('quick'),
    onToggleMenu: () => setMenuOpen((prev) => !prev),
    onStylusModeChange: (active) => {
      pushToast(
        'info',
        active
          ? 'Modo Lápiz Táctil fijado (Stick Der mover · R2/✕ tocar · R3 salir)'
          : 'Stick Derecho vuelto a Cámara',
      );
    },
    onConnectChange: (connected, name, family) => {
      if (connected) {
        if (family === 'playstation') {
          pushToast('success', `${name ?? 'DualSense'} conectado · Perfil PS5 Moderno + háptica`);
        } else {
          pushToast('success', `Mando conectado: ${name ?? 'Gamepad'}`);
        }
      } else {
        pushToast('info', 'Mando desconectado');
      }
    },
  });

  const touchControlsVisible =
    settings.touchControls === 'on' ||
    (settings.touchControls === 'auto' &&
      device.touch &&
      !device.gamepadConnected &&
      !gamepad.connected);
  const landscapeControls = touchControlsVisible && !device.portrait;
  // En móvil en horizontal, ocultamos la barra superior y ponemos accesos en los laterales para aprovechar el 100% de alto
  const hideTopBar = landscapeControls && device.compact;

  const toggleTouchControls = useCallback(() => {
    handleUpdateSettings({ touchControls: touchControlsVisible ? 'off' : 'on' }, false);
  }, [handleUpdateSettings, touchControlsVisible]);

  if (initializing) {
    return (
      <div className="app-shell">
        <div className="stage-overlay">
          <div className="spinner" />
          <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700 }}>
            Cargando Los Sims 2 · NDS Web...
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={shellRef}
      className={`app-shell ${device.compact ? 'is-compact' : ''} ${device.touch ? 'is-touch' : ''}`}
    >
      {!rom ? (
        <RomLoader
          localDiskAvailable={localDiskAvailable}
          localRoms={localRoms}
          busy={loadingRom}
          touch={device.touch}
          showPhoneButton={!device.touch}
          onOpenPhone={() => setPhoneOpen(true)}
          onSelectFile={handleSelectRomFile}
          onSelectLocalRom={handleSelectLocalRom}
        />
      ) : (
        <>
          {!hideTopBar && (
            <TopBar
              header={rom.header}
              layout={settings.layout}
              fastForward={fastForward}
              isFullscreen={isFullscreen}
              emulatorReady={emulatorReady}
              hasQuickSlot={hasQuickSlot}
              storageStatus={storageStatus}
              compact={device.compact}
              canFullscreen={device.canFullscreen}
              showPhoneButton={!device.touch}
              touchControlsVisible={touchControlsVisible}
              gamepadName={gamepad.connected ? gamepad.name : null}
              expandedActive={expandedActive}
              devMode={Boolean(settings.devMode)}
              onToggleTouchControls={toggleTouchControls}
              onSwapScreen={handleSwapScreen}
              onOpenMenu={() => setMenuOpen(true)}
              onOpenPhone={() => setPhoneOpen(true)}
              onChangeLayout={handleChangeLayout}
              onQuickSave={() => handleSaveSlot('quick', 'Guardado rápido')}
              onQuickLoad={() => handleLoadSlot('quick')}
              onFlushSram={handleFlushSram}
              onCaptureScreenshot={handleCaptureScreenshot}
              onToggleFastForward={() => {
                const next = !fastForward;
                setFastForward(next);
                stageRef.current?.setFastForward(next);
              }}
              onOpenExpansion={() => setActiveDrawer('expansion')}
              onOpenWardrobe={() => setActiveDrawer('wardrobe')}
              onOpenDevToolkit={() => setActiveDrawer('dev')}
              onOpenSaves={() => setActiveDrawer('saves')}
              onOpenGuide={() => setActiveDrawer('guide')}
              onOpenSettings={() => setActiveDrawer('settings')}
              onToggleFullscreen={handleToggleFullscreen}
            />
          )}

          {/*
            Estructura estable: el EmulatorStage permanece siempre en el mismo árbol
            para que girar el móvil entre vertical y horizontal nunca reinicie el juego.
          */}
          <div
            className={`play-area ${
              touchControlsVisible
                ? landscapeControls
                  ? 'pad-floating'
                  : 'pad-portrait'
                : ''
            }`}
          >
            <EmulatorStage
              ref={stageRef}
              rom={rom}
              settings={settings}
              initialSram={initialSramBytes}
              biosFiles={biosDataMap}
              bootGeneration={bootGeneration}
              hotSwapStateRef={hotSwapStateRef}
              touchDevice={device.touch}
              compact={device.compact}
              gamepadFamily={gamepad.connected ? gamepad.family : null}
              stylusModeActive={gamepad.stylusMode}
              onReadyChange={setEmulatorReady}
              onSramUpdate={handleSramUpdate}
              onError={(msg) => pushToast('error', msg)}
            />

            {hideTopBar && (
              <div className="floating-hud-pill">
                <button
                  type="button"
                  className="floating-hud-btn accent"
                  disabled={!emulatorReady}
                  onClick={() => handleSaveSlot('quick', 'Guardado rápido')}
                  aria-label="Guardado rápido"
                >
                  <Zap size={14} />
                </button>
                <button
                  type="button"
                  className="floating-hud-btn"
                  disabled={!emulatorReady || !hasQuickSlot}
                  onClick={() => handleLoadSlot('quick')}
                  aria-label="Cargar guardado rápido"
                >
                  <RotateCcw size={13} />
                </button>
                <button
                  type="button"
                  className="floating-hud-btn"
                  onClick={handleSwapScreen}
                  aria-label="Cambiar pantalla"
                >
                  <ArrowLeftRight size={14} />
                  <span>{swapNextLabel}</span>
                </button>
                <button
                  type="button"
                  className={`floating-hud-btn ${fastForward ? 'active' : ''}`}
                  disabled={!emulatorReady}
                  onClick={() => {
                    const next = !fastForward;
                    setFastForward(next);
                    stageRef.current?.setFastForward(next);
                  }}
                  aria-label="Velocidad 2x"
                >
                  <FastForward size={14} />
                </button>
                <button
                  type="button"
                  className="floating-hud-btn menu"
                  onClick={() => setMenuOpen(true)}
                  aria-label="Menú"
                >
                  <Menu size={15} />
                </button>
              </div>
            )}

            {touchControlsVisible ? (
              <TouchControls
                mode={landscapeControls ? 'floating' : 'docked'}
                padStyle={settings.padStyle}
                scale={settings.controlsScale}
                opacity={settings.controlsOpacity}
                haptics={settings.haptics}
                swapLabel={swapNextLabel}
                onSwapScreen={handleSwapScreen}
                onInput={handlePadInput}
              />
            ) : null}
          </div>

          <MobileMenuSheet
            open={menuOpen}
            layout={settings.layout}
            internalResolution={settings.internalResolution}
            shader={settings.shader}
            frameskip={settings.frameskip}
            padStyle={settings.padStyle}
            emulatorReady={emulatorReady}
            touchControlsVisible={touchControlsVisible}
            canFullscreen={device.canFullscreen}
            isFullscreen={isFullscreen}
            isIOS={device.isIOS}
            standalone={device.standalone}
            expandedActive={expandedActive}
            devMode={Boolean(settings.devMode)}
            onClose={() => setMenuOpen(false)}
            onChangeLayout={handleChangeLayout}
            onApplySpeedMode={(mode) => {
              if (mode === 'ultra') {
                handleUpdateSettings(
                  {
                    core: 'desmume2015',
                    internalResolution: '256x192',
                    shader: 'disabled',
                    frameskip: '2',
                    vsync: false,
                  },
                  settings.core !== 'desmume2015' || settings.internalResolution !== '256x192',
                );
              } else if (mode === 'balanced') {
                handleUpdateSettings(
                  {
                    core: 'desmume2015',
                    internalResolution: '256x192',
                    shader: 'bicubic',
                    frameskip: '1',
                    vsync: false,
                  },
                  settings.core !== 'desmume2015' || settings.internalResolution !== '256x192',
                );
              } else {
                handleUpdateSettings(
                  {
                    core: 'desmume2015',
                    internalResolution: '512x384',
                    shader: '2xScaleHQ.glslp',
                    frameskip: '1',
                    vsync: false,
                  },
                  true,
                );
              }
            }}
            onTogglePadStyle={() =>
              handleUpdateSettings(
                { padStyle: settings.padStyle === 'joystick' ? 'dpad' : 'joystick' },
                false,
              )
            }
            onFlushSram={handleFlushSram}
            onOpenExpansion={() => setActiveDrawer('expansion')}
            onOpenWardrobe={() => setActiveDrawer('wardrobe')}
            onOpenDevToolkit={() => setActiveDrawer('dev')}
            onOpenSaves={() => setActiveDrawer('saves')}
            onOpenGuide={() => setActiveDrawer('guide')}
            onOpenSettings={() => setActiveDrawer('settings')}
            onToggleTouchControls={toggleTouchControls}
            onToggleFullscreen={handleToggleFullscreen}
            onRestart={() => stageRef.current?.restart()}
          />

          <SavesDrawer
            open={activeDrawer === 'saves'}
            gameKey={rom.gameKey}
            emulatorReady={emulatorReady}
            sram={sram}
            slots={slots}
            storageStatus={storageStatus}
            onClose={() => setActiveDrawer(null)}
            onFlushSram={handleFlushSram}
            onExportSram={() => {
              if (sram) exportSramFile(sram.data, `sims2-nds-${rom.header.gameCode}`);
            }}
            onImportSramFile={handleImportSramFile}
            onSaveSlot={handleSaveSlot}
            onLoadSlot={handleLoadSlot}
            onRenameSlot={handleRenameSlot}
            onExportSlot={(slotId) => {
              const slot = slots.find((s) => s.slotId === slotId);
              if (slot) exportStateFile(slot.data, `sims2-nds-${slot.label}`);
            }}
            onDeleteSlot={handleDeleteSlot}
            onExportFullBackup={() =>
              exportFullBackup(rom.gameKey, sram, slots, settings)
            }
            onImportFullBackupFile={handleImportFullBackup}
          />

          <GuideDrawer
            open={activeDrawer === 'guide'}
            onClose={() => setActiveDrawer(null)}
          />

          <ExpansionDrawer
            open={activeDrawer === 'expansion'}
            manifest={expansionManifest}
            expandedActive={expandedActive}
            canToggleExpanded={canToggleExpanded}
            busySwitching={busySwitchingEdition}
            hasVanillaSaveToMigrate={hasVanillaSaveToMigrate}
            devMode={Boolean(settings.devMode)}
            onClose={() => setActiveDrawer(null)}
            onToggleExpanded={handleToggleExpanded}
            onMigrateVanillaSave={handleMigrateVanillaSave}
            onOpenWardrobe={() => setActiveDrawer('wardrobe')}
            onOpenDevToolkit={() => setActiveDrawer('dev')}
          />

          <WardrobeDrawer
            open={activeDrawer === 'wardrobe'}
            emulatorReady={emulatorReady}
            onClose={() => setActiveDrawer(null)}
            onReadState={() => stageRef.current?.devReadState() ?? Promise.resolve(null)}
            onApplyAppearance={(opts) =>
              stageRef.current?.devSetAppearance(opts) ?? Promise.resolve(null)
            }
          />

          <DevToolkitDrawer
            open={activeDrawer === 'dev' && Boolean(settings.devMode)}
            emulatorReady={emulatorReady}
            manifest={expansionManifest}
            onClose={() => setActiveDrawer(null)}
            onReadState={() => stageRef.current?.devReadState() ?? Promise.resolve(null)}
            onWarp={(locId, entryId) =>
              stageRef.current?.devWarp(locId, entryId) ?? Promise.resolve(null)
            }
            onSetMoney={(amt) =>
              stageRef.current?.devSetMoney(amt) ?? Promise.resolve(null)
            }
            onSetFlag={(flag, value) =>
              stageRef.current?.devSetFlag(flag, value) ?? Promise.resolve(null)
            }
            onSetAppearance={(opts) =>
              stageRef.current?.devSetAppearance(opts) ?? Promise.resolve(null)
            }
          />

          <SettingsDrawer
            open={activeDrawer === 'settings'}
            rom={rom}
            settings={settings}
            biosFiles={biosRecords}
            gamepadName={gamepad.connected ? gamepad.name : null}
            onClose={() => setActiveDrawer(null)}
            onUpdateSettings={handleUpdateSettings}
            onUploadBios={async (kind, file) => {
              const bytes = new Uint8Array(await file.arrayBuffer());
              const rec: BiosFileRecord = {
                id: kind,
                fileName: file.name,
                byteLength: bytes.byteLength,
                updatedAt: Date.now(),
                data: bytes,
              };
              await saveBiosFile(rec);
              setBiosRecords((prev) => ({ ...prev, [kind]: rec }));
              pushToast('success', `${kind}.bin guardado en el navegador.`);
              if (settings.core === 'melonds') {
                setBootGeneration((g) => g + 1);
              }
            }}
            onClearBios={async (kind) => {
              await clearBiosFile(kind);
              setBiosRecords((prev) => {
                const copy = { ...prev };
                delete copy[kind];
                return copy;
              });
              pushToast('info', `${kind}.bin eliminado.`);
            }}
            onReplaceRom={async () => {
              if (emulatorReady && stageRef.current) {
                const flushed = await stageRef.current.flushSram();
                if (flushed) await handleSramUpdate(flushed);
              }
              await clearActiveRom();
              setRom(null);
              setEmulatorReady(false);
              setActiveDrawer(null);
              pushToast('info', 'ROM desvinculada. Tus partidas siguen guardadas.');
            }}
          />
        </>
      )}

      <PhoneAccessModal open={phoneOpen} onClose={() => setPhoneOpen(false)} />

      {toasts.length > 0 && (
        <div className="toast-stack" aria-live="polite">
          {toasts.map((t) => (
            <div key={t.id} className={`toast toast-${t.tone}`}>
              {t.text}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
export default App;
