import { describe, expect, it } from 'vitest';
import {
  createPointerMemoryLayout,
  createRestartPointerLayout,
  generatePointerNoiseUpdates,
  getPlayerIndices,
  indexToAddress,
  parseHexAddress,
  parseHexOffset,
  resolvePointerIndex,
} from './pointerUtils';
import { createInitialPointerState, pointerLabReducer } from './reducer';
import {
  BASE_POINTER_INDEX,
  COINS_OFFSET,
  GEMS_OFFSET,
  HP_OFFSET,
  INITIAL_COINS,
  INITIAL_GEMS,
  INITIAL_HP,
  MEMORY_SIZE,
} from './types';

function createDeterministicRng(seed = 101): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

describe('pointer-lab layout, utils, and protection', () => {
  it('places contiguous player block (+0x0 Coins, +0x4 HP, +0x8 Gems), base pointer at 0x004A1F00, and 2 stale pointers', () => {
    const rng = createDeterministicRng(1);
    const { memory, layout } = createPointerMemoryLayout(rng);

    expect(memory).toHaveLength(MEMORY_SIZE);
    expect(layout.basePointerIndex).toBe(BASE_POINTER_INDEX);
    expect(layout.stalePointerIndices).toHaveLength(2);

    const blockAddr = indexToAddress(layout.blockStartIndex);
    expect(memory[BASE_POINTER_INDEX]).toBe(blockAddr);

    const { coinsIndex, hpIndex, gemsIndex } = getPlayerIndices(layout);
    expect(hpIndex).toBe(coinsIndex + 1);
    expect(gemsIndex).toBe(coinsIndex + 2);
    expect(memory[coinsIndex]).toBe(INITIAL_COINS);
    expect(memory[hpIndex]).toBe(INITIAL_HP);
    expect(memory[gemsIndex]).toBe(INITIAL_GEMS);

    // Stale pointers initially hold the same block address
    for (const staleIdx of layout.stalePointerIndices) {
      expect(memory[staleIdx]).toBe(blockAddr);
    }

    // Resolve via base pointer + offsets
    expect(resolvePointerIndex(memory, BASE_POINTER_INDEX, COINS_OFFSET)).toBe(coinsIndex);
    expect(resolvePointerIndex(memory, BASE_POINTER_INDEX, HP_OFFSET)).toBe(hpIndex);
    expect(resolvePointerIndex(memory, BASE_POINTER_INDEX, GEMS_OFFSET)).toBe(gemsIndex);
  });

  it('prevents editing or freezing base pointer and prevents noise from changing block or pointers', () => {
    const rng = createDeterministicRng(11);
    let state = createInitialPointerState(createPointerMemoryLayout(rng));
    const originalBaseVal = state.memory[BASE_POINTER_INDEX];
    const { coinsIndex, hpIndex, gemsIndex } = getPlayerIndices(state.layout);
    const staleIdx0 = state.layout.stalePointerIndices[0];
    const staleIdx1 = state.layout.stalePointerIndices[1];

    // Cannot add/edit/freeze base pointer
    state = pointerLabReducer(state, {
      type: 'ADD_SAVED_ADDRESS',
      index: BASE_POINTER_INDEX,
    });
    expect(state.savedAddresses).toHaveLength(0);

    state = pointerLabReducer(state, {
      type: 'EDIT_SAVED_VALUE',
      index: BASE_POINTER_INDEX,
      value: 12345,
    });
    expect(state.memory[BASE_POINTER_INDEX]).toBe(originalBaseVal);

    // Direct noise attempts against base pointer, player block, and stale pointers must be ignored
    state = pointerLabReducer(state, {
      type: 'APPLY_NOISE',
      updates: [
        { index: BASE_POINTER_INDEX, value: 999 },
        { index: coinsIndex, value: 999 },
        { index: hpIndex, value: 999 },
        { index: gemsIndex, value: 999 },
        { index: staleIdx0, value: 999 },
        { index: staleIdx1, value: 999 },
        ...generatePointerNoiseUpdates(state, rng),
      ],
    });
    expect(state.memory[BASE_POINTER_INDEX]).toBe(originalBaseVal);
    expect(state.memory[coinsIndex]).toBe(INITIAL_COINS);
    expect(state.memory[hpIndex]).toBe(INITIAL_HP);
    expect(state.memory[gemsIndex]).toBe(INITIAL_GEMS);
    expect(state.memory[staleIdx0]).toBe(originalBaseVal);
    expect(state.memory[staleIdx1]).toBe(originalBaseVal);
  });

  it('parses hexadecimal addresses and offsets strictly', () => {
    expect(parseHexAddress('0x004A1F00')).toEqual({ valid: true, value: 0x004a1f00 });
    expect(parseHexAddress('004a1f30')).toEqual({ valid: true, value: 0x004a1f30 });
    expect(parseHexAddress('')).toMatchObject({ valid: false });
    expect(parseHexAddress('0xZZZ')).toMatchObject({ valid: false });

    expect(parseHexOffset('+0x4')).toEqual({ valid: true, value: 4 });
    expect(parseHexOffset('0x8')).toEqual({ valid: true, value: 8 });
    expect(parseHexOffset('0x3')).toMatchObject({ valid: false });
  });
});

describe('pointer-lab Restart, Pointer Scan, Freeze, and Missions', () => {
  it('moves player block on Restart, updates base pointer, keeps stale pointers unchanged, clears scans, keeps entries', () => {
    const rng = createDeterministicRng(7);
    let state = createInitialPointerState(createPointerMemoryLayout(rng));
    const oldStart = state.layout.blockStartIndex;
    const oldBlockAddr = indexToAddress(oldStart);
    const [stale0, stale1] = state.layout.stalePointerIndices;

    // Pointer scan finds base pointer + 2 stale pointers = 3 matches
    state = pointerLabReducer(state, {
      type: 'POINTER_SCAN',
      targetAddress: oldBlockAddr,
    });
    expect(state.pointerScanResults).toHaveLength(3);
    expect(state.pointerScanResults!.map((r) => r.index)).toContain(BASE_POINTER_INDEX);
    expect(state.pointerScanResults!.map((r) => r.index)).toContain(stale0);
    expect(state.pointerScanResults!.map((r) => r.index)).toContain(stale1);

    // Save regular address + pointer entry
    state = pointerLabReducer(state, { type: 'FIRST_SCAN', targetValue: 100 });
    state = pointerLabReducer(state, { type: 'ADD_SAVED_ADDRESS', index: oldStart });
    state = pointerLabReducer(state, {
      type: 'ADD_POINTER_ENTRY',
      baseIndex: BASE_POINTER_INDEX,
      offset: HP_OFFSET,
    });

    // Restart
    const nextLayout = createRestartPointerLayout(state, rng);
    state = pointerLabReducer(state, { type: 'RESTART_GAME', payload: nextLayout });

    // Block MUST move
    expect(state.layout.blockStartIndex).not.toBe(oldStart);
    const newBlockAddr = indexToAddress(state.layout.blockStartIndex);

    // Base pointer updated, stale pointers NOT updated
    expect(state.memory[BASE_POINTER_INDEX]).toBe(newBlockAddr);
    expect(state.memory[stale0]).toBe(oldBlockAddr);
    expect(state.memory[stale1]).toBe(oldBlockAddr);

    // Scans cleared, savedAddresses & pointerEntries preserved
    expect(state.scanResults).toBeNull();
    expect(state.pointerScanResults).toBeNull();
    expect(state.savedAddresses).toHaveLength(1);
    expect(state.pointerEntries).toHaveLength(1);
    expect(state.pointerEntries[0].survivedRestart).toBe(true);
  });

  it('keeps Freeze via pointer working after Restart and enforces Mission 1 & Mission 2 conditions', () => {
    const rng = createDeterministicRng(23);
    let state = createInitialPointerState(createPointerMemoryLayout(rng));
    const staleIdx = state.layout.stalePointerIndices[0];

    // Freezing a STALE pointer +0x4 must NOT complete Mission 1
    state = pointerLabReducer(state, {
      type: 'ADD_POINTER_ENTRY',
      baseIndex: staleIdx,
      offset: HP_OFFSET,
    });
    const staleEntryId = state.pointerEntries[0].id;
    state = pointerLabReducer(state, {
      type: 'TOGGLE_POINTER_FREEZE',
      id: staleEntryId,
    });
    expect(state.missions.mission1Completed).toBe(false);

    // Unfreeze stale pointer, add real base pointer +0x4 (HP) and Freeze -> Mission 1 complete!
    state = pointerLabReducer(state, {
      type: 'TOGGLE_POINTER_FREEZE',
      id: staleEntryId,
    });
    state = pointerLabReducer(state, {
      type: 'ADD_POINTER_ENTRY',
      baseIndex: BASE_POINTER_INDEX,
      offset: HP_OFFSET,
    });
    const realEntryId = state.pointerEntries[1].id;
    state = pointerLabReducer(state, {
      type: 'TOGGLE_POINTER_FREEZE',
      id: realEntryId,
    });
    expect(state.missions.mission1Completed).toBe(true);

    // Taking damage BEFORE Restart must NOT complete Mission 2
    state = pointerLabReducer(state, { type: 'TAKE_DAMAGE' });
    expect(state.memory[getPlayerIndices(state.layout).hpIndex]).toBe(100);
    expect(state.missions.mission2Completed).toBe(false);

    // Restart -> block moves to a new address
    const prevHpIdx = getPlayerIndices(state.layout).hpIndex;
    state = pointerLabReducer(state, {
      type: 'RESTART_GAME',
      payload: createRestartPointerLayout(state, rng),
    });
    const newHpIdx = getPlayerIndices(state.layout).hpIndex;
    expect(newHpIdx).not.toBe(prevHpIdx);

    // Take damage AFTER Restart -> freeze via real pointer rewrites new HP slot to 100 -> Mission 2 complete!
    state = pointerLabReducer(state, { type: 'TAKE_DAMAGE' });
    expect(state.memory[newHpIdx]).toBe(100);
    expect(state.missions.mission2Completed).toBe(true);
    expect(state.logs.length).toBeGreaterThanOrEqual(1);
    expect(state.logs[state.logs.length - 1].index).toBe(newHpIdx);
  });
});
