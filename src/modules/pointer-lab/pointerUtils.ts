import { formatAddress, shuffleIndices } from '../memory-scanner/memoryUtils';
import {
  BASE_ADDRESS,
  BASE_POINTER_INDEX,
  COINS_OFFSET,
  GEMS_OFFSET,
  HP_OFFSET,
  INITIAL_COINS,
  INITIAL_GEMS,
  INITIAL_HP,
  MEMORY_SIZE,
  WORD_SIZE,
  type NoiseUpdate,
  type PointerLabState,
  type PointerMemoryLayout,
} from './types';

export { formatAddress };

export function indexToAddress(index: number): number {
  return BASE_ADDRESS + index * WORD_SIZE;
}

export function formatHexValue(value: number): string {
  return `0x${(value >>> 0).toString(16).toUpperCase().padStart(8, '0')}`;
}

export function formatOffset(offset: number): string {
  return `+0x${offset.toString(16).toUpperCase()}`;
}

export function addressToIndex(address: number): number | null {
  const diff = address - BASE_ADDRESS;
  if (diff < 0 || diff % WORD_SIZE !== 0) return null;
  const idx = diff / WORD_SIZE;
  if (idx < 0 || idx >= MEMORY_SIZE) return null;
  return idx;
}

export function resolvePointerIndex(
  memory: number[],
  baseIndex: number,
  offset: number,
): number | null {
  if (baseIndex < 0 || baseIndex >= memory.length) return null;
  const baseAddress = memory[baseIndex];
  return addressToIndex(baseAddress + offset);
}

export function getPlayerIndices(layout: PointerMemoryLayout): {
  coinsIndex: number;
  hpIndex: number;
  gemsIndex: number;
} {
  return {
    coinsIndex: layout.blockStartIndex + COINS_OFFSET / WORD_SIZE,
    hpIndex: layout.blockStartIndex + HP_OFFSET / WORD_SIZE,
    gemsIndex: layout.blockStartIndex + GEMS_OFFSET / WORD_SIZE,
  };
}

export function isPointerGameOver(state: PointerLabState): boolean {
  const { hpIndex } = getPlayerIndices(state.layout);
  return state.memory[hpIndex] <= 0;
}

function pickRandomInt(min: number, maxInclusive: number, rng: () => number): number {
  return min + Math.floor(rng() * (maxInclusive - min + 1));
}

function fillNonProtectedSlots(
  memory: number[],
  protectedIndices: Set<number>,
  rng: () => number,
): {
  staticDecoyIndices: number[];
  dynamicDecoyIndices: number[];
  noiseIndices: number[];
} {
  const available: number[] = [];
  for (let i = 0; i < MEMORY_SIZE; i++) {
    if (!protectedIndices.has(i)) {
      available.push(i);
    }
  }

  const perm = shuffleIndices(available.length, rng).map((pos) => available[pos]);

  // 10 decoy slots with 100 (5 static + 5 dynamic)
  const decoy100Static = perm.slice(0, 5);
  const decoy100Dynamic = perm.slice(5, 10);
  for (const idx of decoy100Static) memory[idx] = 100;
  for (const idx of decoy100Dynamic) memory[idx] = 100;

  // 5 decoy slots with 5 (2 static + 3 dynamic)
  const decoy5Static = perm.slice(10, 12);
  const decoy5Dynamic = perm.slice(12, 15);
  for (const idx of decoy5Static) memory[idx] = 5;
  for (const idx of decoy5Dynamic) memory[idx] = 5;

  // Remaining slots: noise 0..999 (avoid 100 so decoy counts stay predictable)
  const noiseIndices = perm.slice(15);
  for (const idx of noiseIndices) {
    let val = Math.floor(rng() * 1000);
    if (val === 100 || val === 5) {
      val = (val + 37) % 1000;
    }
    memory[idx] = val;
  }

  return {
    staticDecoyIndices: [...decoy100Static, ...decoy5Static],
    dynamicDecoyIndices: [...decoy100Dynamic, ...decoy5Dynamic],
    noiseIndices,
  };
}

export function createPointerMemoryLayout(
  rng: () => number = Math.random,
): { memory: number[]; layout: PointerMemoryLayout } {
  const memory = new Array<number>(MEMORY_SIZE).fill(0);

  // Pick contiguous 3-slot block in [1..77]
  const blockStartIndex = pickRandomInt(1, MEMORY_SIZE - 3, rng);
  const blockAddr = indexToAddress(blockStartIndex);

  // Base pointer at 0x004A1F00 (index 0)
  memory[BASE_POINTER_INDEX] = blockAddr;
  memory[blockStartIndex] = INITIAL_COINS;
  memory[blockStartIndex + 1] = INITIAL_HP;
  memory[blockStartIndex + 2] = INITIAL_GEMS;

  // Pick 2 stale pointer indices outside index 0 and player block
  const blockSet = new Set([
    BASE_POINTER_INDEX,
    blockStartIndex,
    blockStartIndex + 1,
    blockStartIndex + 2,
  ]);
  const staleCandidates: number[] = [];
  for (let i = 1; i < MEMORY_SIZE; i++) {
    if (!blockSet.has(i)) staleCandidates.push(i);
  }
  const stalePerm = shuffleIndices(staleCandidates.length, rng);
  const stalePointerIndices = [
    staleCandidates[stalePerm[0]],
    staleCandidates[stalePerm[1]],
  ];
  for (const idx of stalePointerIndices) {
    memory[idx] = blockAddr;
  }

  const protectedSet = new Set([...blockSet, ...stalePointerIndices]);
  const { staticDecoyIndices, dynamicDecoyIndices, noiseIndices } =
    fillNonProtectedSlots(memory, protectedSet, rng);

  return {
    memory,
    layout: {
      basePointerIndex: BASE_POINTER_INDEX,
      blockStartIndex,
      stalePointerIndices,
      staticDecoyIndices,
      dynamicDecoyIndices,
      noiseIndices,
    },
  };
}

export function createRestartPointerLayout(
  prevState: PointerLabState,
  rng: () => number = Math.random,
): { memory: number[]; layout: PointerMemoryLayout } {
  const memory = new Array<number>(MEMORY_SIZE).fill(0);
  const prevStart = prevState.layout.blockStartIndex;
  const stalePointerIndices = [...prevState.layout.stalePointerIndices];
  const staleSet = new Set(stalePointerIndices);

  // Collect all valid new blockStartIndex in [1..77] that:
  // 1) differs from prevStart (MANDATORY move)
  // 2) does not overlap stalePointerIndices
  const validStarts: number[] = [];
  for (let start = 1; start <= MEMORY_SIZE - 3; start++) {
    if (start === prevStart) continue;
    if (staleSet.has(start) || staleSet.has(start + 1) || staleSet.has(start + 2)) {
      continue;
    }
    validStarts.push(start);
  }

  const chosenStart = validStarts[Math.floor(rng() * validStarts.length)];
  const newBlockAddr = indexToAddress(chosenStart);

  // Update base pointer to new block address
  memory[BASE_POINTER_INDEX] = newBlockAddr;
  memory[chosenStart] = INITIAL_COINS;
  memory[chosenStart + 1] = INITIAL_HP;
  memory[chosenStart + 2] = INITIAL_GEMS;

  // Preserve stale pointers with their previous (stale) values!
  for (const idx of stalePointerIndices) {
    memory[idx] = prevState.memory[idx];
  }

  const protectedSet = new Set([
    BASE_POINTER_INDEX,
    chosenStart,
    chosenStart + 1,
    chosenStart + 2,
    ...stalePointerIndices,
  ]);
  const { staticDecoyIndices, dynamicDecoyIndices, noiseIndices } =
    fillNonProtectedSlots(memory, protectedSet, rng);

  return {
    memory,
    layout: {
      basePointerIndex: BASE_POINTER_INDEX,
      blockStartIndex: chosenStart,
      stalePointerIndices,
      staticDecoyIndices,
      dynamicDecoyIndices,
      noiseIndices,
    },
  };
}

export function generatePointerNoiseUpdates(
  state: PointerLabState,
  rng: () => number = Math.random,
): NoiseUpdate[] {
  const candidates = [
    ...state.layout.dynamicDecoyIndices,
    ...state.layout.noiseIndices,
  ];
  const updates: NoiseUpdate[] = [];

  for (const index of candidates) {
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

export type ParseHexResult =
  | { valid: true; value: number }
  | { valid: false; error: string };

export function parseHexAddress(raw: string): ParseHexResult {
  const trimmed = raw.trim();
  if (trimmed === '') {
    return { valid: false, error: 'Masukkan alamat heksadesimal (contoh: 0x004A1F30).' };
  }
  const match = /^(?:0x|0X)?([0-9a-fA-F]{1,8})$/.exec(trimmed);
  if (!match) {
    return {
      valid: false,
      error: 'Format harus heksadesimal valid (contoh: 0x004A1F30).',
    };
  }
  const value = Number.parseInt(match[1], 16);
  return { valid: true, value };
}

export function parseHexOffset(raw: string): ParseHexResult {
  const trimmed = raw.trim().replace(/^\+/, '');
  if (trimmed === '') {
    return { valid: false, error: 'Masukkan offset (contoh: 0x0, 0x4, 0x8).' };
  }
  const match = /^(?:0x|0X)?([0-9a-fA-F]{1,4})$/.exec(trimmed);
  if (!match) {
    return { valid: false, error: 'Offset harus heksadesimal (contoh: 0x4).' };
  }
  const value = Number.parseInt(match[1], 16);
  if (value % WORD_SIZE !== 0 || value > (MEMORY_SIZE - 1) * WORD_SIZE) {
    return {
      valid: false,
      error: 'Offset harus kelipatan 4 byte (0x0, 0x4, 0x8, ...).',
    };
  }
  return { valid: true, value };
}
