import {
  BASE_ADDRESS,
  INITIAL_COINS,
  INITIAL_GEMS,
  INITIAL_HP,
  MAX_INT32,
  MEMORY_SIZE,
  WORD_SIZE,
  type MemoryLabState,
  type MemoryLayout,
  type NoiseUpdate,
} from './types';

export function formatAddress(index: number): string {
  const addr = BASE_ADDRESS + index * WORD_SIZE;
  return `0x${addr.toString(16).toUpperCase().padStart(8, '0')}`;
}

export function shuffleIndices(count: number, rng: () => number = Math.random): number[] {
  const arr = Array.from({ length: count }, (_, i) => i);
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function createMemoryLayout(
  rng: () => number = Math.random,
): { memory: number[]; layout: MemoryLayout } {
  const shuffled = shuffleIndices(MEMORY_SIZE, rng);
  const memory = new Array<number>(MEMORY_SIZE).fill(0);

  const coinsIndex = shuffled[0];
  const hpIndex = shuffled[1];
  const gemsIndex = shuffled[2];

  memory[coinsIndex] = INITIAL_COINS;
  memory[hpIndex] = INITIAL_HP;
  memory[gemsIndex] = INITIAL_GEMS;

  // 10 decoy slots initialized to 100: 5 static + 5 dynamic
  const decoy100Static = shuffled.slice(3, 8);
  const decoy100Dynamic = shuffled.slice(8, 13);
  for (const idx of decoy100Static) memory[idx] = 100;
  for (const idx of decoy100Dynamic) memory[idx] = 100;

  // 5 decoy slots initialized to 5: 2 static + 3 dynamic
  const decoy5Static = shuffled.slice(13, 15);
  const decoy5Dynamic = shuffled.slice(15, 18);
  for (const idx of decoy5Static) memory[idx] = 5;
  for (const idx of decoy5Dynamic) memory[idx] = 5;

  // 62 noise slots with random values 0..999
  const noiseIndices = shuffled.slice(18, MEMORY_SIZE);
  for (const idx of noiseIndices) {
    memory[idx] = Math.floor(rng() * 1000);
  }

  return {
    memory,
    layout: {
      coinsIndex,
      hpIndex,
      gemsIndex,
      staticDecoyIndices: [...decoy100Static, ...decoy5Static],
      dynamicDecoyIndices: [...decoy100Dynamic, ...decoy5Dynamic],
      noiseIndices,
    },
  };
}

export function generateNoiseUpdates(
  state: MemoryLabState,
  rng: () => number = Math.random,
): NoiseUpdate[] {
  const candidates = [...state.layout.dynamicDecoyIndices, ...state.layout.noiseIndices];
  const updates: NoiseUpdate[] = [];

  for (const index of candidates) {
    // Update roughly 40% of dynamic decoy and noise slots per tick
    if (rng() < 0.4) {
      let nextVal = Math.floor(rng() * 1000);
      if (nextVal === state.memory[index]) {
        nextVal = (nextVal + 1) % 1000;
      }
      updates.push({ index, value: nextVal });
    }
  }

  return updates;
}

export type ParseScanResult =
  | { valid: true; value: number }
  | { valid: false; error: string };

export function parseScanInput(raw: string): ParseScanResult {
  const trimmed = raw.trim();
  if (trimmed === '') {
    return { valid: false, error: 'Masukkan angka target terlebih dahulu.' };
  }
  if (!/^\d+$/.test(trimmed)) {
    return {
      valid: false,
      error: 'Input harus berupa bilangan bulat non-negatif (tanpa desimal atau tanda).',
    };
  }
  const value = Number(trimmed);
  if (!Number.isSafeInteger(value) || value < 0 || value > MAX_INT32) {
    return {
      valid: false,
      error: `Nilai harus antara 0 dan ${MAX_INT32.toLocaleString('id-ID')}.`,
    };
  }
  return { valid: true, value };
}

export function isGameOver(state: MemoryLabState): boolean {
  return state.memory[state.layout.hpIndex] <= 0;
}
