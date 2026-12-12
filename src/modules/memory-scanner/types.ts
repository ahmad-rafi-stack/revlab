export const MEMORY_SIZE = 80;
export const BASE_ADDRESS = 0x004a1f00;
export const WORD_SIZE = 4;
export const MAX_INT32 = 2_147_483_647;
export const MAX_LOGS = 50;

export const INITIAL_COINS = 100;
export const INITIAL_HP = 100;
export const INITIAL_GEMS = 5;

export interface MemoryLayout {
  coinsIndex: number;
  hpIndex: number;
  gemsIndex: number;
  staticDecoyIndices: number[];
  dynamicDecoyIndices: number[];
  noiseIndices: number[];
}

export interface ScanResultItem {
  index: number;
  previousValue: number;
}

export interface SavedAddressEntry {
  index: number;
  frozen: boolean;
  frozenValue: number | null;
}

export interface FreezeLogEntry {
  id: number;
  index: number;
  address: string;
  source: 'Game' | 'Noise';
  writtenValue: number;
  restoredValue: number;
}

export interface MissionState {
  mission1Completed: boolean;
  mission2Completed: boolean;
}

export interface GameFeedback {
  text: string;
  kind: 'info' | 'warning' | 'danger' | 'success';
}

export interface NoiseUpdate {
  index: number;
  value: number;
}

export interface MemoryLabState {
  memory: number[];
  layout: MemoryLayout;
  scanResults: ScanResultItem[] | null;
  lastScanTarget: number | null;
  savedAddresses: SavedAddressEntry[];
  logs: FreezeLogEntry[];
  nextLogId: number;
  missions: MissionState;
  feedback: GameFeedback | null;
  lastHpDelta: number;
  lastChangedIndices: number[];
  lastFreezeRewrittenIndices: number[];
  actionSeq: number;
}

export type MemoryLabAction =
  | { type: 'COLLECT_COINS' }
  | { type: 'BUY_UPGRADE' }
  | { type: 'TAKE_DAMAGE' }
  | { type: 'HEAL_HP' }
  | { type: 'OPEN_CHEST' }
  | { type: 'RESTART_GAME'; payload: { memory: number[]; layout: MemoryLayout } }
  | { type: 'FIRST_SCAN'; targetValue: number }
  | { type: 'NEXT_SCAN'; targetValue: number }
  | { type: 'RESET_SCAN' }
  | { type: 'ADD_SAVED_ADDRESS'; index: number }
  | { type: 'REMOVE_SAVED_ADDRESS'; index: number }
  | { type: 'EDIT_SAVED_VALUE'; index: number; value: number }
  | { type: 'TOGGLE_FREEZE'; index: number }
  | { type: 'APPLY_NOISE'; updates: NoiseUpdate[] };
