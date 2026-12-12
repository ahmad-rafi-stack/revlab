import { describe, expect, it } from 'vitest';
import {
  createMemoryLayout,
  formatAddress,
  generateNoiseUpdates,
  isGameOver,
  parseScanInput,
} from './memoryUtils';
import { createInitialState, memoryLabReducer } from './reducer';
import {
  BASE_ADDRESS,
  INITIAL_COINS,
  INITIAL_GEMS,
  INITIAL_HP,
  MAX_INT32,
  MAX_LOGS,
  MEMORY_SIZE,
} from './types';

function createDeterministicRng(seed = 42): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

describe('memoryUtils & RAM layout', () => {
  it('initializes 80 addresses from 0x004A1F00 to 0x004A203C with expected counts', () => {
    expect(formatAddress(0)).toBe('0x004A1F00');
    expect(formatAddress(MEMORY_SIZE - 1)).toBe('0x004A203C');
    expect(BASE_ADDRESS + (MEMORY_SIZE - 1) * 4).toBe(0x004a203c);

    const rng = createDeterministicRng(1);
    const { memory, layout } = createMemoryLayout(rng);

    expect(memory).toHaveLength(80);
    expect(memory[layout.coinsIndex]).toBe(INITIAL_COINS);
    expect(memory[layout.hpIndex]).toBe(INITIAL_HP);
    expect(memory[layout.gemsIndex]).toBe(INITIAL_GEMS);

    const allIndices = new Set([
      layout.coinsIndex,
      layout.hpIndex,
      layout.gemsIndex,
      ...layout.staticDecoyIndices,
      ...layout.dynamicDecoyIndices,
      ...layout.noiseIndices,
    ]);
    expect(allIndices.size).toBe(80);
    expect(layout.noiseIndices).toHaveLength(62);
    expect(layout.staticDecoyIndices.length).toBeGreaterThanOrEqual(5);
  });

  it('validates scan input as integer 0..2147483647 and rejects empty/decimal/negative', () => {
    expect(parseScanInput('')).toMatchObject({ valid: false });
    expect(parseScanInput('   ')).toMatchObject({ valid: false });
    expect(parseScanInput('-1')).toMatchObject({ valid: false });
    expect(parseScanInput('12.5')).toMatchObject({ valid: false });
    expect(parseScanInput('abc')).toMatchObject({ valid: false });
    expect(parseScanInput('2147483648')).toMatchObject({ valid: false });

    expect(parseScanInput('0')).toEqual({ valid: true, value: 0 });
    expect(parseScanInput('100')).toEqual({ valid: true, value: 100 });
    expect(parseScanInput(String(MAX_INT32))).toEqual({
      valid: true,
      value: MAX_INT32,
    });
  });
});

describe('memoryLabReducer — scan, game, freeze, restart, missions, logs', () => {
  it('First Scan "100" returns at least 7 addresses even after noise ticks', () => {
    const rng = createDeterministicRng(7);
    let state = createInitialState(createMemoryLayout(rng));

    for (let i = 0; i < 5; i++) {
      state = memoryLabReducer(state, {
        type: 'APPLY_NOISE',
        updates: generateNoiseUpdates(state, rng),
      });
    }

    state = memoryLabReducer(state, { type: 'FIRST_SCAN', targetValue: 100 });
    expect(state.scanResults).not.toBeNull();
    expect(state.scanResults!.length).toBeGreaterThanOrEqual(7);
  });

  it('Next Scan only filters previous results and Reset Scan keeps savedAddresses', () => {
    const rng = createDeterministicRng(12);
    let state = createInitialState(createMemoryLayout(rng));

    // Before First Scan, Next Scan is a no-op
    const beforeFirst = memoryLabReducer(state, {
      type: 'NEXT_SCAN',
      targetValue: 100,
    });
    expect(beforeFirst.scanResults).toBeNull();

    state = memoryLabReducer(state, { type: 'FIRST_SCAN', targetValue: 100 });
    const firstIndices = new Set(state.scanResults!.map((r) => r.index));
    expect(firstIndices.has(state.layout.coinsIndex)).toBe(true);
    expect(firstIndices.has(state.layout.hpIndex)).toBe(true);

    // Earn coins so Coins becomes 110 while HP stays 100
    state = memoryLabReducer(state, { type: 'COLLECT_COINS' });
    expect(state.memory[state.layout.coinsIndex]).toBe(110);

    // Next Scan for 110 must only filter from firstIndices
    state = memoryLabReducer(state, { type: 'NEXT_SCAN', targetValue: 110 });
    expect(state.scanResults!.every((r) => firstIndices.has(r.index))).toBe(true);
    expect(
      state.scanResults!.some((r) => r.index === state.layout.coinsIndex),
    ).toBe(true);

    // Even if another address is later edited to 110, Next Scan 110 does not re-include excluded indices
    const excludedIndex = state.layout.gemsIndex;
    state = memoryLabReducer(state, {
      type: 'ADD_SAVED_ADDRESS',
      index: excludedIndex,
    });
    state = memoryLabReducer(state, {
      type: 'EDIT_SAVED_VALUE',
      index: excludedIndex,
      value: 110,
    });
    state = memoryLabReducer(state, { type: 'NEXT_SCAN', targetValue: 110 });
    expect(state.scanResults!.some((r) => r.index === excludedIndex)).toBe(
      false,
    );

    // Reset Scan clears scanResults but keeps savedAddresses
    state = memoryLabReducer(state, { type: 'RESET_SCAN' });
    expect(state.scanResults).toBeNull();
    expect(state.savedAddresses).toHaveLength(1);
  });

  it('HP above 100 does not drop when Pulihkan HP is triggered', () => {
    const rng = createDeterministicRng(3);
    let state = createInitialState(createMemoryLayout(rng));
    const hpIdx = state.layout.hpIndex;

    state = memoryLabReducer(state, { type: 'ADD_SAVED_ADDRESS', index: hpIdx });
    state = memoryLabReducer(state, {
      type: 'EDIT_SAVED_VALUE',
      index: hpIdx,
      value: 250,
    });
    expect(state.memory[hpIdx]).toBe(250);

    state = memoryLabReducer(state, { type: 'HEAL_HP' });
    expect(state.memory[hpIdx]).toBe(250);

    // When below 100, heals +20 capped at 100
    state = memoryLabReducer(state, {
      type: 'EDIT_SAVED_VALUE',
      index: hpIdx,
      value: 90,
    });
    state = memoryLabReducer(state, { type: 'HEAL_HP' });
    expect(state.memory[hpIdx]).toBe(100);
  });

  it('Freeze persists across game actions and noise, and Edit Value updates freeze value', () => {
    const rng = createDeterministicRng(9);
    let state = createInitialState(createMemoryLayout(rng));
    const hpIdx = state.layout.hpIndex;
    const noiseIdx = state.layout.noiseIndices[0];

    state = memoryLabReducer(state, { type: 'ADD_SAVED_ADDRESS', index: hpIdx });
    state = memoryLabReducer(state, { type: 'TOGGLE_FREEZE', index: hpIdx });
    state = memoryLabReducer(state, {
      type: 'ADD_SAVED_ADDRESS',
      index: noiseIdx,
    });
    state = memoryLabReducer(state, { type: 'TOGGLE_FREEZE', index: noiseIdx });
    const frozenNoiseVal = state.memory[noiseIdx];

    // Game action attempts to lower HP to 85
    state = memoryLabReducer(state, { type: 'TAKE_DAMAGE' });
    expect(state.memory[hpIdx]).toBe(100);
    expect(
      state.logs.some(
        (l) =>
          l.index === hpIdx &&
          l.source === 'Game' &&
          l.writtenValue === 85 &&
          l.restoredValue === 100,
      ),
    ).toBe(true);

    // Noise attempts to overwrite frozen noise slot
    const diffNoise = (frozenNoiseVal + 123) % 1000;
    state = memoryLabReducer(state, {
      type: 'APPLY_NOISE',
      updates: [{ index: noiseIdx, value: diffNoise }],
    });
    expect(state.memory[noiseIdx]).toBe(frozenNoiseVal);
    expect(
      state.logs.some(
        (l) =>
          l.index === noiseIdx &&
          l.source === 'Noise' &&
          l.writtenValue === diffNoise &&
          l.restoredValue === frozenNoiseVal,
      ),
    ).toBe(true);

    // Editing a frozen address updates its freeze value too
    state = memoryLabReducer(state, {
      type: 'EDIT_SAVED_VALUE',
      index: hpIdx,
      value: 150,
    });
    expect(state.memory[hpIdx]).toBe(150);
    state = memoryLabReducer(state, { type: 'TAKE_DAMAGE' });
    expect(state.memory[hpIdx]).toBe(150);
  });

  it('handles Game Over normally and when HP is frozen at 0 vs > 0', () => {
    const rng = createDeterministicRng(5);
    let state = createInitialState(createMemoryLayout(rng));
    const hpIdx = state.layout.hpIndex;

    // 1. Frozen > 0 survives lethal hit and is NOT Game Over
    state = memoryLabReducer(state, { type: 'ADD_SAVED_ADDRESS', index: hpIdx });
    state = memoryLabReducer(state, {
      type: 'EDIT_SAVED_VALUE',
      index: hpIdx,
      value: 10,
    });
    state = memoryLabReducer(state, { type: 'TOGGLE_FREEZE', index: hpIdx });
    state = memoryLabReducer(state, { type: 'TAKE_DAMAGE' });
    expect(state.memory[hpIdx]).toBe(10);
    expect(isGameOver(state)).toBe(false);

    // 2. Unfreeze and take lethal hit -> Game Over
    state = memoryLabReducer(state, { type: 'TOGGLE_FREEZE', index: hpIdx });
    state = memoryLabReducer(state, { type: 'TAKE_DAMAGE' });
    expect(state.memory[hpIdx]).toBe(0);
    expect(isGameOver(state)).toBe(true);

    // Actions are blocked during Game Over
    const coinsBefore = state.memory[state.layout.coinsIndex];
    state = memoryLabReducer(state, { type: 'COLLECT_COINS' });
    expect(state.memory[state.layout.coinsIndex]).toBe(coinsBefore);

    // 3. Freeze at 0 keeps Game Over active
    state = memoryLabReducer(state, { type: 'TOGGLE_FREEZE', index: hpIdx });
    expect(isGameOver(state)).toBe(true);

    // 4. Editing HP > 0 resumes the game even if frozen (updates freeze value to 50)
    state = memoryLabReducer(state, {
      type: 'EDIT_SAVED_VALUE',
      index: hpIdx,
      value: 50,
    });
    expect(isGameOver(state)).toBe(false);
    state = memoryLabReducer(state, { type: 'COLLECT_COINS' });
    expect(state.memory[state.layout.coinsIndex]).toBe(coinsBefore + 10);
  });

  it('caps freeze logs at 50 newest entries', () => {
    const rng = createDeterministicRng(21);
    let state = createInitialState(createMemoryLayout(rng));
    const noiseIdx = state.layout.noiseIndices[0];

    state = memoryLabReducer(state, {
      type: 'ADD_SAVED_ADDRESS',
      index: noiseIdx,
    });
    state = memoryLabReducer(state, { type: 'TOGGLE_FREEZE', index: noiseIdx });
    const frozenVal = state.memory[noiseIdx];

    for (let i = 1; i <= 65; i++) {
      const attempt = (frozenVal + i) % 1000 || 999;
      state = memoryLabReducer(state, {
        type: 'APPLY_NOISE',
        updates: [{ index: noiseIdx, value: attempt }],
      });
    }

    expect(state.logs).toHaveLength(MAX_LOGS);
    expect(state.logs[0].id).toBe(16);
    expect(state.logs[MAX_LOGS - 1].id).toBe(65);
  });

  it('enforces Mission 1 and Mission 2 rules and preserves missions across Restart', () => {
    const rng = createDeterministicRng(15);
    let state = createInitialState(createMemoryLayout(rng));
    const decoyIdx = state.layout.staticDecoyIndices[0];
    const coinsIdx = state.layout.coinsIndex;
    const hpIdx = state.layout.hpIndex;

    // Editing a decoy to 9999 must NOT complete Mission 1
    state = memoryLabReducer(state, {
      type: 'ADD_SAVED_ADDRESS',
      index: decoyIdx,
    });
    state = memoryLabReducer(state, {
      type: 'EDIT_SAVED_VALUE',
      index: decoyIdx,
      value: 9999,
    });
    expect(state.missions.mission1Completed).toBe(false);

    // Editing real Coins to 9999 completes Mission 1
    state = memoryLabReducer(state, {
      type: 'ADD_SAVED_ADDRESS',
      index: coinsIdx,
    });
    state = memoryLabReducer(state, {
      type: 'EDIT_SAVED_VALUE',
      index: coinsIdx,
      value: 9999,
    });
    expect(state.missions.mission1Completed).toBe(true);

    // Freezing HP alone must NOT complete Mission 2 until Kena Serangan is pressed
    state = memoryLabReducer(state, { type: 'ADD_SAVED_ADDRESS', index: hpIdx });
    state = memoryLabReducer(state, { type: 'TOGGLE_FREEZE', index: hpIdx });
    expect(state.missions.mission2Completed).toBe(false);

    state = memoryLabReducer(state, { type: 'TAKE_DAMAGE' });
    expect(state.missions.mission2Completed).toBe(true);

    // Restart clears scan, savedAddresses, freeze, resets values, shows message, keeps missions
    state = memoryLabReducer(state, {
      type: 'FIRST_SCAN',
      targetValue: 9999,
    });
    const nextLayout = createMemoryLayout(createDeterministicRng(99));
    state = memoryLabReducer(state, {
      type: 'RESTART_GAME',
      payload: nextLayout,
    });

    expect(state.memory[state.layout.coinsIndex]).toBe(INITIAL_COINS);
    expect(state.memory[state.layout.hpIndex]).toBe(INITIAL_HP);
    expect(state.memory[state.layout.gemsIndex]).toBe(INITIAL_GEMS);
    expect(state.scanResults).toBeNull();
    expect(state.savedAddresses).toHaveLength(0);
    expect(state.logs).toHaveLength(0);
    expect(state.feedback?.text).toBe(
      'Alamat memori berubah. Cari lagi dari awal.',
    );
    expect(state.missions.mission1Completed).toBe(true);
    expect(state.missions.mission2Completed).toBe(true);
  });

  it('handles Beli Upgrade success/failure and Buka Peti', () => {
    const rng = createDeterministicRng(33);
    let state = createInitialState(createMemoryLayout(rng));
    const coinsIdx = state.layout.coinsIndex;
    const gemsIdx = state.layout.gemsIndex;

    state = memoryLabReducer(state, { type: 'OPEN_CHEST' });
    expect(state.memory[gemsIdx]).toBe(6);

    // 100 -> 75 -> 50 -> 25 -> 0
    for (let i = 0; i < 4; i++) {
      state = memoryLabReducer(state, { type: 'BUY_UPGRADE' });
    }
    expect(state.memory[coinsIdx]).toBe(0);

    // Fails when Coins < 25
    state = memoryLabReducer(state, { type: 'BUY_UPGRADE' });
    expect(state.memory[coinsIdx]).toBe(0);
    expect(state.feedback?.kind).toBe('warning');
  });
});
