import { useEffect, useReducer, useRef, useState } from 'react';
import { GamePanel } from './GamePanel';
import { MissionBox } from './MissionBox';
import { ScannerPanel } from './ScannerPanel';
import { createMemoryLayout, generateNoiseUpdates } from './memoryUtils';
import { createInitialState, memoryLabReducer } from './reducer';

export function MemoryScannerModule() {
  const [state, dispatch] = useReducer(memoryLabReducer, undefined, () =>
    createInitialState(),
  );
  const [mobileTab, setMobileTab] = useState<'game' | 'scanner'>('game');

  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => {
    const timerId = window.setInterval(() => {
      const updates = generateNoiseUpdates(stateRef.current);
      if (updates.length > 0) {
        dispatch({ type: 'APPLY_NOISE', updates });
      }
    }, 2000);

    return () => {
      window.clearInterval(timerId);
    };
  }, []);

  const handleRestart = () => {
    dispatch({ type: 'RESTART_GAME', payload: createMemoryLayout() });
  };

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-4 px-3 py-4 sm:px-6">
      {/* Top Mission Box */}
      <MissionBox missions={state.missions} />

      {/* Mobile Tab Switcher — preserves state because both panels stay mounted */}
      <div
        role="tablist"
        aria-label="Pilih Panel"
        className="grid grid-cols-2 gap-1.5 rounded border border-[#2a3a54] bg-[#121c2b] p-1 lg:hidden"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mobileTab === 'game'}
          onClick={() => setMobileTab('game')}
          className={`min-h-11 rounded-sm text-sm font-medium transition-colors ${
            mobileTab === 'game'
              ? 'bg-[#243652] text-[var(--text-main)]'
              : 'text-[#8ea2bf] hover:text-[var(--text-main)]'
          }`}
        >
          Game
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mobileTab === 'scanner'}
          onClick={() => setMobileTab('scanner')}
          className={`min-h-11 rounded-sm text-sm font-medium transition-colors ${
            mobileTab === 'scanner'
              ? 'bg-[#243652] text-[var(--text-main)]'
              : 'text-[#8ea2bf] hover:text-[var(--text-main)]'
          }`}
        >
          Scanner
        </button>
      </div>

      {/* Desktop 2-Column Workspace */}
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(340px,430px)_1fr]">
        <div className={`min-w-0 ${mobileTab === 'game' ? 'block' : 'hidden lg:block'}`}>
          <GamePanel state={state} dispatch={dispatch} onRestart={handleRestart} />
        </div>

        <div className={`min-w-0 ${mobileTab === 'scanner' ? 'block' : 'hidden lg:block'}`}>
          <ScannerPanel state={state} dispatch={dispatch} />
        </div>
      </div>
    </div>
  );
}
