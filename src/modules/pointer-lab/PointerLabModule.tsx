import { useEffect, useReducer, useRef, useState } from 'react';
import { GamePanel } from '../memory-scanner/GamePanel';
import type { MemoryLabAction, MemoryLabState } from '../memory-scanner/types';
import { PointerMissionBox } from './PointerMissionBox';
import { PointerScannerPanel } from './PointerScannerPanel';
import { PointerVisualizer } from './PointerVisualizer';
import {
  createRestartPointerLayout,
  generatePointerNoiseUpdates,
  getPlayerIndices,
} from './pointerUtils';
import { createInitialPointerState, pointerLabReducer } from './reducer';

export function PointerLabModule() {
  const [state, dispatch] = useReducer(pointerLabReducer, undefined, () =>
    createInitialPointerState(),
  );
  const [mobileTab, setMobileTab] = useState<'game' | 'scanner'>('game');

  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => {
    const timerId = window.setInterval(() => {
      const updates = generatePointerNoiseUpdates(stateRef.current);
      if (updates.length > 0) {
        dispatch({ type: 'APPLY_NOISE', updates });
      }
    }, 2000);

    return () => {
      window.clearInterval(timerId);
    };
  }, []);

  const handleRestart = () => {
    dispatch({
      type: 'RESTART_GAME',
      payload: createRestartPointerLayout(stateRef.current),
    });
  };

  // Thin adapter to reuse Phase 1's GamePanel without modifying Phase 1
  const { coinsIndex, hpIndex, gemsIndex } = getPlayerIndices(state.layout);
  const gamePanelState: MemoryLabState = {
    memory: state.memory,
    layout: {
      coinsIndex,
      hpIndex,
      gemsIndex,
      staticDecoyIndices: state.layout.staticDecoyIndices,
      dynamicDecoyIndices: state.layout.dynamicDecoyIndices,
      noiseIndices: state.layout.noiseIndices,
    },
    scanResults: state.scanResults,
    lastScanTarget: null,
    savedAddresses: state.savedAddresses,
    logs: state.logs,
    nextLogId: state.nextLogId,
    missions: { mission1Completed: false, mission2Completed: false },
    feedback: state.feedback,
    lastHpDelta: state.lastHpDelta,
    lastChangedIndices: state.lastChangedIndices,
    lastFreezeRewrittenIndices: state.lastFreezeRewrittenIndices,
    actionSeq: state.actionSeq,
  };

  const handleGameAction = (action: MemoryLabAction) => {
    if (
      action.type === 'COLLECT_COINS' ||
      action.type === 'BUY_UPGRADE' ||
      action.type === 'TAKE_DAMAGE' ||
      action.type === 'HEAL_HP' ||
      action.type === 'OPEN_CHEST'
    ) {
      dispatch(action);
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-4 px-3 py-4 sm:px-6">
      <PointerMissionBox missions={state.missions} />

      {/* Mobile Tab Switcher */}
      <div
        role="tablist"
        aria-label="Pilih Panel Pointer Lab"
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
          Game &amp; Peta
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
          Pointer Scanner
        </button>
      </div>

      {/* Desktop 2-Column Workspace */}
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(340px,430px)_1fr]">
        <div
          className={`min-w-0 flex-col gap-4 ${
            mobileTab === 'game' ? 'flex' : 'hidden lg:flex'
          }`}
        >
          <GamePanel
            state={gamePanelState}
            dispatch={handleGameAction}
            onRestart={handleRestart}
          />
          <PointerVisualizer state={state} />
        </div>

        <div
          className={`min-w-0 ${
            mobileTab === 'scanner' ? 'block' : 'hidden lg:block'
          }`}
        >
          <PointerScannerPanel state={state} dispatch={dispatch} />
        </div>
      </div>
    </div>
  );
}
