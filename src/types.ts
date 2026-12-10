export type EmulatorCore = 'desmume2015' | 'desmume' | 'melonds';

export type ScreenLayout =
  | 'top only'
  | 'bottom only'
  | 'top/bottom'
  | 'left/right'
  | 'hybrid/top';

export type PointerType = 'touch' | 'mouse';

export type MicMode = 'internal' | 'silent';

export type InternalResolution =
  | '256x192'
  | '512x384'
  | '768x576'
  | '1024x768';

export type VideoShader =
  | '2xScaleHQ.glslp'
  | '4xScaleHQ.glslp'
  | 'sabr'
  | 'bicubic'
  | 'disabled';

export type TouchPadStyle = 'joystick' | 'dpad';

export type GamepadButtonLayout = 'modern' | 'xbox' | 'nintendo';

export type GamepadFamily = 'playstation' | 'xbox' | 'nintendo' | 'generic';

export type TouchControlsMode = 'auto' | 'on' | 'off';

export type ControlsScale = 's' | 'm' | 'l';

export type Frameskip = '0' | '1' | '2' | '3';

export type SlotId = 'quick' | '1' | '2' | '3' | '4' | '5' | '6';

export type BiosKind = 'bios7' | 'bios9' | 'firmware';

export interface NdsHeaderInfo {
  title: string;
  gameCode: string;
  makerCode: string;
  romVersion: number;
  regionCode: string;
  regionLabel: string;
  supportsSpanish: boolean;
  isSims2: boolean;
}

export interface GameIdentity {
  gameKey: string;
  gameId: number;
  hashPrefix: string;
  header: NdsHeaderInfo;
}

export interface ActiveRomRecord {
  id: 'active-rom';
  fileName: string;
  byteLength: number;
  updatedAt: number;
  gameKey: string;
  gameId: number;
  header: NdsHeaderInfo;
  buffer: ArrayBuffer;
}

export interface BiosFileRecord {
  id: BiosKind;
  fileName: string;
  byteLength: number;
  updatedAt: number;
  data: Uint8Array;
}

export interface SramRecord {
  gameKey: string;
  data: Uint8Array;
  updatedAt: number;
  byteLength: number;
}

export interface SaveSlotMeta {
  slotId: SlotId;
  label: string;
  updatedAt: number;
  byteLength: number;
  screenshotDataUrl?: string;
}

export interface SaveSlotRecord extends SaveSlotMeta {
  id: string; // `${gameKey}:${slotId}`
  gameKey: string;
  data: Uint8Array;
}

export interface UserSettings {
  settingsVersion: number;
  core: EmulatorCore;
  layout: ScreenLayout;
  pointerType: PointerType;
  micMode: MicMode;
  internalResolution: InternalResolution;
  shader: VideoShader;
  volume: number;
  muted: boolean;
  autoSaveIntervalSec: number;
  showHudHints: boolean;
  touchControls: TouchControlsMode;
  padStyle: TouchPadStyle;
  controlsScale: ControlsScale;
  controlsOpacity: number;
  haptics: boolean;
  frameskip: Frameskip;
  vsync: boolean;
  showFps: boolean;
  useThreads: boolean;
  gamepadLayout: GamepadButtonLayout;
  gamepadStylus: boolean;
  gamepadRumble: boolean;
  expandedEdition: boolean;
  devMode: boolean;
  uiScale: 'normal' | 'large';
}

export interface LiveDevTelemetry {
  found: boolean;
  reason?: string;
  locationId: number;
  money: number;
  simModel: number;
  hairNode: number;
  hairColor: number;
  skinTone: number;
  topColor: number;
  bottomColor: number;
  flagsHex: [string, string, string];
  flagsSet: number[];
}

export interface LocalRomSummary {
  name: string;
  size: number;
  mtimeMs: number;
}

export interface StorageStatus {
  localDiskAvailable: boolean;
  lastSavedAt: number | null;
  savingNow: boolean;
  saveSource: 'browser' | 'browser+disk';
  persistentStorage: boolean | null;
}

export interface NetworkInfo {
  port: number;
  urls: string[];
}

export interface ToastMessage {
  id: number;
  tone: 'success' | 'info' | 'warning' | 'error';
  text: string;
}

export interface BootPayload {
  romBuffer: ArrayBuffer;
  fileName: string;
  gameName: string;
  gameId: number;
  core: EmulatorCore;
  layout: ScreenLayout;
  pointerType: PointerType;
  micMode: MicMode;
  internalResolution: InternalResolution;
  shader: VideoShader;
  volume: number;
  muted: boolean;
  autoSaveIntervalSec: number;
  frameskip: Frameskip;
  vsync: boolean;
  showFps: boolean;
  useThreads: boolean;
  touchDevice: boolean;
  initialSram?: Uint8Array;
  hotSwapState?: Uint8Array;
  biosFiles?: Partial<Record<BiosKind, Uint8Array>>;
}
