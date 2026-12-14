import {
  BASE_ADDRESS,
  INITIAL_COINS,
  INITIAL_GEMS,
  INITIAL_HP,
  MAX_INT32,
  MAX_LOGS,
  MEMORY_SIZE,
  WORD_SIZE,
  type FreezeLogEntry,
  type GameFeedback,
  type NoiseUpdate,
  type SavedAddressEntry,
  type ScanResultItem,
} from '../memory-scanner/types';

export {
  BASE_ADDRESS,
  INITIAL_COINS,
  INITIAL_GEMS,
  INITIAL_HP,
  MAX_INT32,
  MAX_LOGS,
  MEMORY_SIZE,
  WORD_SIZE,
  type FreezeLogEntry,
  type GameFeedback,
  type NoiseUpdate,
  type SavedAddressEntry,
  type ScanResultItem,
};

export const BASE_POINTER_INDEX = 0;
export const COINS_OFFSET = 0;
export const HP_OFFSET = 4;
export const GEMS_OFFSET = 8;

export interface PointerMemoryLayout {
  basePointerIndex: number;
  blockStartIndex: number;
  stalePointerIndices: number[];
  staticDecoyIndices: number[];
  dynamicDecoyIndices: number[];
  noiseIndices: number[];
}

export interface PointerScanResult {
  index: number;
  pointsToAddress: number;
}

export interface PointerEntry {
  id: number;
  baseIndex: number;
  offset: number;
  frozen: boolean;
  frozenValue: number | null;
  survivedRestart: boolean;
}

export interface PointerMissionState {
  mission1Completed: boolean;
  mission2Completed: boolean;
}

export interface PointerLabState {
  memory: number[];
  layout: PointerMemoryLayout;
  previousBlockStartIndex: number | null;
  restartCount: number;
  scanResults: ScanResultItem[] | null;
  pointerScanResults: PointerScanResult[] | null;
  lastPointerTarget: number | null;
  savedAddresses: SavedAddressEntry[];
  pointerEntries: PointerEntry[];
  nextPointerId: number;
  logs: FreezeLogEntry[];
  nextLogId: number;
  missions: PointerMissionState;
  feedback: GameFeedback | null;
  lastHpDelta: number;
  lastChangedIndices: number[];
  lastFreezeRewrittenIndices: number[];
  actionSeq: number;
}

export type PointerLabAction =
  | { type: 'COLLECT_COINS' }
  | { type: 'BUY_UPGRADE' }
  | { type: 'TAKE_DAMAGE' }
  | { type: 'HEAL_HP' }
  | { type: 'OPEN_CHEST' }
  | {
      type: 'RESTART_GAME';
      payload: { memory: number[]; layout: PointerMemoryLayout };
    }
  | { type: 'FIRST_SCAN'; targetValue: number }
  | { type: 'NEXT_SCAN'; targetValue: number }
  | { type: 'RESET_SCAN' }
  | { type: 'POINTER_SCAN'; targetAddress: number }
  | { type: 'RESET_POINTER_SCAN' }
  | { type: 'ADD_SAVED_ADDRESS'; index: number }
  | { type: 'REMOVE_SAVED_ADDRESS'; index: number }
  | { type: 'EDIT_SAVED_VALUE'; index: number; value: number }
  | { type: 'TOGGLE_FREEZE'; index: number }
  | { type: 'ADD_POINTER_ENTRY'; baseIndex: number; offset: number }
  | { type: 'REMOVE_POINTER_ENTRY'; id: number }
  | { type: 'EDIT_POINTER_VALUE'; id: number; value: number }
  | { type: 'TOGGLE_POINTER_FREEZE'; id: number }
  | { type: 'APPLY_NOISE'; updates: NoiseUpdate[] };
