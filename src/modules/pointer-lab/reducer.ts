import {
  createPointerMemoryLayout,
  formatAddress,
  getPlayerIndices,
  isPointerGameOver,
  resolvePointerIndex,
} from './pointerUtils';
import {
  BASE_POINTER_INDEX,
  HP_OFFSET,
  MAX_INT32,
  MAX_LOGS,
  type FreezeLogEntry,
  type PointerEntry,
  type PointerLabAction,
  type PointerLabState,
  type PointerMemoryLayout,
  type SavedAddressEntry,
} from './types';

interface WriteIntent {
  index: number;
  value: number;
}

export function createInitialPointerState(initialData?: {
  memory: number[];
  layout: PointerMemoryLayout;
}): PointerLabState {
  const { memory, layout } = initialData ?? createPointerMemoryLayout();
  return {
    memory: [...memory],
    layout,
    previousBlockStartIndex: null,
    restartCount: 0,
    scanResults: null,
    pointerScanResults: null,
    lastPointerTarget: null,
    savedAddresses: [],
    pointerEntries: [],
    nextPointerId: 1,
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
  state: PointerLabState,
  writes: WriteIntent[],
  source: 'Game' | 'Noise',
  savedOverride?: SavedAddressEntry[],
  pointersOverride?: PointerEntry[],
): {
  memory: number[];
  logs: FreezeLogEntry[];
  nextLogId: number;
  changedIndices: number[];
  freezeRewrittenIndices: number[];
  hpRewrittenByRealPointerAfterRestart: boolean;
} {
  const nextMemory = [...state.memory];
  const saved = savedOverride ?? state.savedAddresses;
  const pointers = pointersOverride ?? state.pointerEntries;
  const changedSet = new Set<number>();
  const rewrittenSet = new Set<number>();
  const newLogs: FreezeLogEntry[] = [];
  let nextLogId = state.nextLogId;
  let hpRewrittenByRealPointerAfterRestart = false;

  for (const { index, value } of writes) {
    if (index <= BASE_POINTER_INDEX || index >= nextMemory.length) continue;
    const clamped = Math.max(0, Math.min(MAX_INT32, Math.trunc(value)));
    if (nextMemory[index] !== clamped) {
      changedSet.add(index);
    }
    nextMemory[index] = clamped;
  }

  // Apply freeze from regular saved addresses (never base pointer)
  for (const entry of saved) {
    if (!entry.frozen || entry.frozenValue === null) continue;
    if (entry.index === BASE_POINTER_INDEX) continue;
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

  // Apply freeze from pointer entries (dynamically resolved)
  const { hpIndex } = getPlayerIndices(state.layout);
  for (const ptr of pointers) {
    if (!ptr.frozen || ptr.frozenValue === null) continue;
    const resolvedIdx = resolvePointerIndex(nextMemory, ptr.baseIndex, ptr.offset);
    if (resolvedIdx === null || resolvedIdx === BASE_POINTER_INDEX) continue;
    const current = nextMemory[resolvedIdx];
    if (current !== ptr.frozenValue) {
      newLogs.push({
        id: nextLogId++,
        index: resolvedIdx,
        address: formatAddress(resolvedIdx),
        source,
        writtenValue: current,
        restoredValue: ptr.frozenValue,
      });
      nextMemory[resolvedIdx] = ptr.frozenValue;
      changedSet.add(resolvedIdx);
      rewrittenSet.add(resolvedIdx);

      if (
        ptr.baseIndex === BASE_POINTER_INDEX &&
        ptr.offset === HP_OFFSET &&
        ptr.survivedRestart &&
        resolvedIdx === hpIndex
      ) {
        hpRewrittenByRealPointerAfterRestart = true;
      }
    }
  }

  const combinedLogs =
    newLogs.length > 0 ? [...state.logs, ...newLogs].slice(-MAX_LOGS) : state.logs;

  return {
    memory: nextMemory,
    logs: combinedLogs,
    nextLogId,
    changedIndices: Array.from(changedSet),
    freezeRewrittenIndices: Array.from(rewrittenSet),
    hpRewrittenByRealPointerAfterRestart,
  };
}

export function pointerLabReducer(
  state: PointerLabState,
  action: PointerLabAction,
): PointerLabState {
  const { coinsIndex, hpIndex, gemsIndex } = getPlayerIndices(state.layout);

  switch (action.type) {
    case 'COLLECT_COINS': {
      if (isPointerGameOver(state)) return state;
      const nextCoins = Math.min(MAX_INT32, state.memory[coinsIndex] + 10);
      const applied = applyWritesAndFreeze(
        state,
        [{ index: coinsIndex, value: nextCoins }],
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
      if (isPointerGameOver(state)) return state;
      const currentCoins = state.memory[coinsIndex];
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
        [{ index: coinsIndex, value: currentCoins - 25 }],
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
      if (isPointerGameOver(state)) return state;
      const prevHp = state.memory[hpIndex];
      const targetHp = Math.max(0, prevHp - 15);
      const applied = applyWritesAndFreeze(
        state,
        [{ index: hpIndex, value: targetHp }],
        'Game',
      );
      const finalHp = applied.memory[hpIndex];

      const mission2Completed =
        state.missions.mission2Completed ||
        (applied.hpRewrittenByRealPointerAfterRestart &&
          finalHp >= prevHp &&
          finalHp > 0);

      const feedback =
        finalHp <= 0
          ? { text: 'HP habis! Game Over.', kind: 'danger' as const }
          : applied.freezeRewrittenIndices.includes(hpIndex)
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
      if (isPointerGameOver(state)) return state;
      const prevHp = state.memory[hpIndex];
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
        [{ index: hpIndex, value: nextHp }],
        'Game',
      );
      const finalHp = applied.memory[hpIndex];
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
      if (isPointerGameOver(state)) return state;
      const nextGems = Math.min(MAX_INT32, state.memory[gemsIndex] + 1);
      const applied = applyWritesAndFreeze(
        state,
        [{ index: gemsIndex, value: nextGems }],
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
      // Mark all existing pointer entries as having survived a restart
      const persistedPointers = state.pointerEntries.map((ptr) => ({
        ...ptr,
        survivedRestart: true,
      }));
      return {
        ...state,
        memory: [...action.payload.memory],
        layout: action.payload.layout,
        previousBlockStartIndex: state.layout.blockStartIndex,
        restartCount: state.restartCount + 1,
        scanResults: null,
        pointerScanResults: null,
        lastPointerTarget: null,
        // Keep savedAddresses AND pointerEntries so stale addresses vs live pointer are visible!
        pointerEntries: persistedPointers,
        lastHpDelta: 0,
        lastChangedIndices: [
          BASE_POINTER_INDEX,
          action.payload.layout.blockStartIndex,
          action.payload.layout.blockStartIndex + 1,
          action.payload.layout.blockStartIndex + 2,
        ],
        lastFreezeRewrittenIndices: [],
        feedback: {
          text: `Blok data pindah ke ${formatAddress(action.payload.layout.blockStartIndex)}. Base pointer diperbarui; alamat biasa & pointer basi tidak ikut pindah.`,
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
      };
    }

    case 'RESET_SCAN': {
      return {
        ...state,
        scanResults: null,
      };
    }

    case 'POINTER_SCAN': {
      const results = [];
      for (let i = 0; i < state.memory.length; i++) {
        if (state.memory[i] === action.targetAddress) {
          results.push({ index: i, pointsToAddress: state.memory[i] });
        }
      }
      return {
        ...state,
        pointerScanResults: results,
        lastPointerTarget: action.targetAddress,
      };
    }

    case 'RESET_POINTER_SCAN': {
      return {
        ...state,
        pointerScanResults: null,
        lastPointerTarget: null,
      };
    }

    case 'ADD_SAVED_ADDRESS': {
      if (action.index <= BASE_POINTER_INDEX || action.index >= state.memory.length) {
        return state;
      }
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
      if (action.index <= BASE_POINTER_INDEX || action.index >= state.memory.length) {
        return state;
      }
      const clampedValue = Math.max(0, Math.min(MAX_INT32, Math.trunc(action.value)));
      const updatedSaved = state.savedAddresses.map((entry) =>
        entry.index === action.index && entry.frozen
          ? { ...entry, frozenValue: clampedValue }
          : entry,
      );
      const updatedPointers = state.pointerEntries.map((ptr) => {
        const resolved = resolvePointerIndex(state.memory, ptr.baseIndex, ptr.offset);
        return resolved === action.index && ptr.frozen
          ? { ...ptr, frozenValue: clampedValue }
          : ptr;
      });
      const applied = applyWritesAndFreeze(
        state,
        [{ index: action.index, value: clampedValue }],
        'Game',
        updatedSaved,
        updatedPointers,
      );
      return {
        ...state,
        memory: applied.memory,
        savedAddresses: updatedSaved,
        pointerEntries: updatedPointers,
        logs: applied.logs,
        nextLogId: applied.nextLogId,
        lastChangedIndices: applied.changedIndices,
        lastFreezeRewrittenIndices: applied.freezeRewrittenIndices,
        lastHpDelta: 0,
        actionSeq: state.actionSeq + 1,
      };
    }

    case 'TOGGLE_FREEZE': {
      if (action.index === BASE_POINTER_INDEX) return state;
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

    case 'ADD_POINTER_ENTRY': {
      if (action.baseIndex < 0 || action.baseIndex >= state.memory.length) {
        return state;
      }
      if (
        state.pointerEntries.some(
          (p) => p.baseIndex === action.baseIndex && p.offset === action.offset,
        )
      ) {
        return state;
      }
      return {
        ...state,
        pointerEntries: [
          ...state.pointerEntries,
          {
            id: state.nextPointerId,
            baseIndex: action.baseIndex,
            offset: action.offset,
            frozen: false,
            frozenValue: null,
            survivedRestart: false,
          },
        ],
        nextPointerId: state.nextPointerId + 1,
      };
    }

    case 'REMOVE_POINTER_ENTRY': {
      return {
        ...state,
        pointerEntries: state.pointerEntries.filter((p) => p.id !== action.id),
      };
    }

    case 'EDIT_POINTER_VALUE': {
      const target = state.pointerEntries.find((p) => p.id === action.id);
      if (!target) return state;
      const resolvedIdx = resolvePointerIndex(
        state.memory,
        target.baseIndex,
        target.offset,
      );
      if (resolvedIdx === null || resolvedIdx === BASE_POINTER_INDEX) return state;

      const clampedValue = Math.max(0, Math.min(MAX_INT32, Math.trunc(action.value)));
      const updatedPointers = state.pointerEntries.map((ptr) =>
        ptr.id === action.id && ptr.frozen
          ? { ...ptr, frozenValue: clampedValue }
          : ptr,
      );
      const updatedSaved = state.savedAddresses.map((entry) =>
        entry.index === resolvedIdx && entry.frozen
          ? { ...entry, frozenValue: clampedValue }
          : entry,
      );
      const applied = applyWritesAndFreeze(
        state,
        [{ index: resolvedIdx, value: clampedValue }],
        'Game',
        updatedSaved,
        updatedPointers,
      );
      return {
        ...state,
        memory: applied.memory,
        savedAddresses: updatedSaved,
        pointerEntries: updatedPointers,
        logs: applied.logs,
        nextLogId: applied.nextLogId,
        lastChangedIndices: applied.changedIndices,
        lastFreezeRewrittenIndices: applied.freezeRewrittenIndices,
        lastHpDelta: 0,
        actionSeq: state.actionSeq + 1,
      };
    }

    case 'TOGGLE_POINTER_FREEZE': {
      let mission1Completed = state.missions.mission1Completed;
      const updatedPointers = state.pointerEntries.map((ptr) => {
        if (ptr.id !== action.id) return ptr;
        const resolvedIdx = resolvePointerIndex(state.memory, ptr.baseIndex, ptr.offset);
        if (resolvedIdx === null || resolvedIdx === BASE_POINTER_INDEX) return ptr;

        if (ptr.frozen) {
          return { ...ptr, frozen: false, frozenValue: null };
        }
        if (ptr.baseIndex === BASE_POINTER_INDEX && ptr.offset === HP_OFFSET) {
          mission1Completed = true;
        }
        return {
          ...ptr,
          frozen: true,
          frozenValue: state.memory[resolvedIdx],
        };
      });
      return {
        ...state,
        pointerEntries: updatedPointers,
        missions: {
          ...state.missions,
          mission1Completed,
        },
      };
    }

    case 'APPLY_NOISE': {
      if (action.updates.length === 0) return state;
      const protectedSet = new Set<number>([
        BASE_POINTER_INDEX,
        coinsIndex,
        hpIndex,
        gemsIndex,
        ...state.layout.stalePointerIndices,
        ...state.layout.staticDecoyIndices,
      ]);
      const validWrites = action.updates.filter((u) => !protectedSet.has(u.index));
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
