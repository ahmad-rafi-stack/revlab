import { createMemoryLayout, formatAddress, isGameOver } from './memoryUtils';
import {
  MAX_INT32,
  MAX_LOGS,
  type FreezeLogEntry,
  type MemoryLabAction,
  type MemoryLabState,
  type MemoryLayout,
  type SavedAddressEntry,
} from './types';

interface WriteIntent {
  index: number;
  value: number;
}

export function createInitialState(initialData?: {
  memory: number[];
  layout: MemoryLayout;
}): MemoryLabState {
  const { memory, layout } = initialData ?? createMemoryLayout();
  return {
    memory: [...memory],
    layout,
    scanResults: null,
    lastScanTarget: null,
    savedAddresses: [],
    logs: [],
    nextLogId: 1,
    missions: {
      mission1Completed: false,
      mission2Completed: false,
    },
    feedback: null,
    lastHpDelta: 0,
    lastChangedIndices: [],
    lastFreezeRewrittenIndices: [],
    actionSeq: 0,
  };
}

function applyWritesAndFreeze(
  state: MemoryLabState,
  writes: WriteIntent[],
  source: 'Game' | 'Noise',
  savedAddressesOverride?: SavedAddressEntry[],
): {
  memory: number[];
  logs: FreezeLogEntry[];
  nextLogId: number;
  changedIndices: number[];
  freezeRewrittenIndices: number[];
} {
  const nextMemory = [...state.memory];
  const saved = savedAddressesOverride ?? state.savedAddresses;
  const changedSet = new Set<number>();
  const rewrittenSet = new Set<number>();
  const newLogs: FreezeLogEntry[] = [];
  let nextLogId = state.nextLogId;

  for (const { index, value } of writes) {
    if (index < 0 || index >= nextMemory.length) continue;
    const clamped = Math.max(0, Math.min(MAX_INT32, Math.trunc(value)));
    if (nextMemory[index] !== clamped) {
      changedSet.add(index);
    }
    nextMemory[index] = clamped;
  }

  for (const entry of saved) {
    if (!entry.frozen || entry.frozenValue === null) continue;
    const current = nextMemory[entry.index];
    if (current !== entry.frozenValue) {
      newLogs.push({
        id: nextLogId++,
        index: entry.index,
        address: formatAddress(entry.index),
        source,
        writtenValue: current,
        restoredValue: entry.frozenValue,
      });
      nextMemory[entry.index] = entry.frozenValue;
      changedSet.add(entry.index);
      rewrittenSet.add(entry.index);
    }
  }

  // Keep newest MAX_LOGS entries (oldest first in array or newest first? Keep chronological order, slice tail)
  const combinedLogs =
    newLogs.length > 0 ? [...state.logs, ...newLogs].slice(-MAX_LOGS) : state.logs;

  return {
    memory: nextMemory,
    logs: combinedLogs,
    nextLogId,
    changedIndices: Array.from(changedSet),
    freezeRewrittenIndices: Array.from(rewrittenSet),
  };
}

export function memoryLabReducer(
  state: MemoryLabState,
  action: MemoryLabAction,
): MemoryLabState {
  const { layout } = state;

  switch (action.type) {
    case 'COLLECT_COINS': {
      if (isGameOver(state)) return state;
      const nextCoins = Math.min(MAX_INT32, state.memory[layout.coinsIndex] + 10);
      const applied = applyWritesAndFreeze(
        state,
        [{ index: layout.coinsIndex, value: nextCoins }],
        'Game',
      );
      return {
        ...state,
        memory: applied.memory,
        logs: applied.logs,
        nextLogId: applied.nextLogId,
        lastChangedIndices: applied.changedIndices,
        lastFreezeRewrittenIndices: applied.freezeRewrittenIndices,
        lastHpDelta: 0,
        feedback: { text: 'Menemukan +10 Coins.', kind: 'info' },
        actionSeq: state.actionSeq + 1,
      };
    }

    case 'BUY_UPGRADE': {
      if (isGameOver(state)) return state;
      const currentCoins = state.memory[layout.coinsIndex];
      if (currentCoins < 25) {
        return {
          ...state,
          lastHpDelta: 0,
          lastChangedIndices: [],
          lastFreezeRewrittenIndices: [],
          feedback: {
            text: 'Coins tidak cukup (butuh 25 Coins untuk Beli Upgrade).',
            kind: 'warning',
          },
          actionSeq: state.actionSeq + 1,
        };
      }
      const applied = applyWritesAndFreeze(
        state,
        [{ index: layout.coinsIndex, value: currentCoins - 25 }],
        'Game',
      );
      return {
        ...state,
        memory: applied.memory,
        logs: applied.logs,
        nextLogId: applied.nextLogId,
        lastChangedIndices: applied.changedIndices,
        lastFreezeRewrittenIndices: applied.freezeRewrittenIndices,
        lastHpDelta: 0,
        feedback: { text: 'Upgrade dibeli (-25 Coins).', kind: 'success' },
        actionSeq: state.actionSeq + 1,
      };
    }

    case 'TAKE_DAMAGE': {
      if (isGameOver(state)) return state;
      const prevHp = state.memory[layout.hpIndex];
      const targetHp = Math.max(0, prevHp - 15);
      const applied = applyWritesAndFreeze(
        state,
        [{ index: layout.hpIndex, value: targetHp }],
        'Game',
      );
      const finalHp = applied.memory[layout.hpIndex];
      const hpEntry = state.savedAddresses.find((s) => s.index === layout.hpIndex);
      const mission2Completed =
        state.missions.mission2Completed ||
        (Boolean(hpEntry?.frozen) && finalHp > 0);

      const feedback =
        finalHp <= 0
          ? { text: 'HP habis! Game Over.', kind: 'danger' as const }
          : applied.freezeRewrittenIndices.includes(layout.hpIndex)
            ? {
                text: `Serangan -15 ditahan Freeze (HP tetap ${finalHp}).`,
                kind: 'info' as const,
              }
            : { text: 'Kena serangan (-15 HP).', kind: 'danger' as const };

      return {
        ...state,
        memory: applied.memory,
        logs: applied.logs,
        nextLogId: applied.nextLogId,
        missions: {
          ...state.missions,
          mission2Completed,
        },
        lastChangedIndices: applied.changedIndices,
        lastFreezeRewrittenIndices: applied.freezeRewrittenIndices,
        lastHpDelta: finalHp - prevHp,
        feedback,
        actionSeq: state.actionSeq + 1,
      };
    }

    case 'HEAL_HP': {
      if (isGameOver(state)) return state;
      const prevHp = state.memory[layout.hpIndex];
      if (prevHp >= 100) {
        return {
          ...state,
          lastHpDelta: 0,
          lastChangedIndices: [],
          lastFreezeRewrittenIndices: [],
          feedback: {
            text: `HP sudah ${prevHp} (batas pemulihan 100), tidak berubah.`,
            kind: 'info',
          },
          actionSeq: state.actionSeq + 1,
        };
      }
      const nextHp = Math.min(100, prevHp + 20);
      const applied = applyWritesAndFreeze(
        state,
        [{ index: layout.hpIndex, value: nextHp }],
        'Game',
      );
      const finalHp = applied.memory[layout.hpIndex];
      return {
        ...state,
        memory: applied.memory,
        logs: applied.logs,
        nextLogId: applied.nextLogId,
        lastChangedIndices: applied.changedIndices,
        lastFreezeRewrittenIndices: applied.freezeRewrittenIndices,
        lastHpDelta: finalHp - prevHp,
        feedback: { text: `HP dipulihkan menjadi ${finalHp}.`, kind: 'success' },
        actionSeq: state.actionSeq + 1,
      };
    }

    case 'OPEN_CHEST': {
      if (isGameOver(state)) return state;
      const nextGems = Math.min(MAX_INT32, state.memory[layout.gemsIndex] + 1);
      const applied = applyWritesAndFreeze(
        state,
        [{ index: layout.gemsIndex, value: nextGems }],
        'Game',
      );
      return {
        ...state,
        memory: applied.memory,
        logs: applied.logs,
        nextLogId: applied.nextLogId,
        lastChangedIndices: applied.changedIndices,
        lastFreezeRewrittenIndices: applied.freezeRewrittenIndices,
        lastHpDelta: 0,
        feedback: { text: 'Peti dibuka (+1 Gem).', kind: 'success' },
        actionSeq: state.actionSeq + 1,
      };
    }

    case 'RESTART_GAME': {
      return {
        ...state,
        memory: [...action.payload.memory],
        layout: action.payload.layout,
        scanResults: null,
        lastScanTarget: null,
        savedAddresses: [],
        logs: [],
        lastHpDelta: 0,
        lastChangedIndices: [],
        lastFreezeRewrittenIndices: [],
        feedback: {
          text: 'Alamat memori berubah. Cari lagi dari awal.',
          kind: 'warning',
        },
        actionSeq: state.actionSeq + 1,
      };
    }

    case 'FIRST_SCAN': {
      if (state.scanResults !== null) return state;
      const results = [];
      for (let i = 0; i < state.memory.length; i++) {
        if (state.memory[i] === action.targetValue) {
          results.push({ index: i, previousValue: state.memory[i] });
        }
      }
      return {
        ...state,
        scanResults: results,
        lastScanTarget: action.targetValue,
      };
    }

    case 'NEXT_SCAN': {
      if (state.scanResults === null) return state;
      const filtered = [];
      for (const item of state.scanResults) {
        if (state.memory[item.index] === action.targetValue) {
          filtered.push({
            index: item.index,
            previousValue: state.memory[item.index],
          });
        }
      }
      return {
        ...state,
        scanResults: filtered,
        lastScanTarget: action.targetValue,
      };
    }

    case 'RESET_SCAN': {
      return {
        ...state,
        scanResults: null,
        lastScanTarget: null,
      };
    }

    case 'ADD_SAVED_ADDRESS': {
      if (action.index < 0 || action.index >= state.memory.length) return state;
      if (state.savedAddresses.some((item) => item.index === action.index)) {
        return state;
      }
      return {
        ...state,
        savedAddresses: [
          ...state.savedAddresses,
          { index: action.index, frozen: false, frozenValue: null },
        ],
      };
    }

    case 'REMOVE_SAVED_ADDRESS': {
      return {
        ...state,
        savedAddresses: state.savedAddresses.filter(
          (item) => item.index !== action.index,
        ),
      };
    }

    case 'EDIT_SAVED_VALUE': {
      if (action.index < 0 || action.index >= state.memory.length) return state;
      const clampedValue = Math.max(
        0,
        Math.min(MAX_INT32, Math.trunc(action.value)),
      );
      const updatedSaved = state.savedAddresses.map((entry) =>
        entry.index === action.index && entry.frozen
          ? { ...entry, frozenValue: clampedValue }
          : entry,
      );
      const applied = applyWritesAndFreeze(
        state,
        [{ index: action.index, value: clampedValue }],
        'Game',
        updatedSaved,
      );

      const mission1Completed =
        state.missions.mission1Completed ||
        (action.index === layout.coinsIndex &&
          applied.memory[layout.coinsIndex] >= 9999);

      return {
        ...state,
        memory: applied.memory,
        savedAddresses: updatedSaved,
        logs: applied.logs,
        nextLogId: applied.nextLogId,
        missions: {
          ...state.missions,
          mission1Completed,
        },
        lastChangedIndices: applied.changedIndices,
        lastFreezeRewrittenIndices: applied.freezeRewrittenIndices,
        lastHpDelta: 0,
        actionSeq: state.actionSeq + 1,
      };
    }

    case 'TOGGLE_FREEZE': {
      const updatedSaved = state.savedAddresses.map((entry) => {
        if (entry.index !== action.index) return entry;
        if (entry.frozen) {
          return { ...entry, frozen: false, frozenValue: null };
        }
        return {
          ...entry,
          frozen: true,
          frozenValue: state.memory[entry.index],
        };
      });
      return {
        ...state,
        savedAddresses: updatedSaved,
      };
    }

    case 'APPLY_NOISE': {
      if (action.updates.length === 0) return state;
      const protectedSet = new Set<number>([
        layout.coinsIndex,
        layout.hpIndex,
        layout.gemsIndex,
        ...layout.staticDecoyIndices,
      ]);
      const validWrites = action.updates.filter(
        (u) => !protectedSet.has(u.index),
      );
      if (validWrites.length === 0) return state;

      const applied = applyWritesAndFreeze(state, validWrites, 'Noise');
      return {
        ...state,
        memory: applied.memory,
        logs: applied.logs,
        nextLogId: applied.nextLogId,
        lastChangedIndices: applied.changedIndices,
        lastFreezeRewrittenIndices: applied.freezeRewrittenIndices,
        actionSeq: state.actionSeq + 1,
      };
    }

    default:
      return state;
  }
}
