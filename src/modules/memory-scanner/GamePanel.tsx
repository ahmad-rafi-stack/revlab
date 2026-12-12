import type { Dispatch } from 'react';
import { isGameOver } from './memoryUtils';
import type { MemoryLabAction, MemoryLabState } from './types';

interface GamePanelProps {
  state: MemoryLabState;
  dispatch: Dispatch<MemoryLabAction>;
  onRestart: () => void;
}

export function GamePanel({ state, dispatch, onRestart }: GamePanelProps) {
  const { memory, layout, feedback, lastHpDelta, lastChangedIndices, actionSeq } = state;

  const coins = memory[layout.coinsIndex];
  const hp = memory[layout.hpIndex];
  const gems = memory[layout.gemsIndex];
  const gameOver = isGameOver(state);

  const coinsChanged = lastChangedIndices.includes(layout.coinsIndex);
  const hpChanged = lastChangedIndices.includes(layout.hpIndex);
  const gemsChanged = lastChangedIndices.includes(layout.gemsIndex);

  const hpBarPercent = Math.min(100, Math.max(0, hp));
  const hpIsLow = hp <= 30;
  const hpOvercap = hp > 100;

  const heroAnimClass =
    lastHpDelta < 0
      ? 'anim-hero-hit'
      : lastHpDelta > 0
        ? 'anim-hero-heal'
        : '';

  return (
    <section
      aria-label="Mini-Game Simulasi"
      className="flex flex-col rounded-md border border-[#2a3a54] bg-[var(--bg-surface)]"
    >
      <div className="flex items-center justify-between border-b border-[#2a3a54] px-4 py-3">
        <div>
          <h2 className="text-base font-semibold text-[var(--text-main)]">
            Mini-Game: Survival Camp
          </h2>
          <p className="text-xs text-[#9cb0cc]">
            Target proses yang sedang dibedah memorinya
          </p>
        </div>
        <span
          className={`shrink-0 whitespace-nowrap rounded px-2 py-0.5 text-xs font-medium ${
            gameOver
              ? 'bg-[color-mix(in_srgb,var(--color-danger)_22%,transparent)] text-[var(--color-danger)]'
              : 'bg-[#213148] text-[#b8cae0]'
          }`}
        >
          {gameOver ? 'Status: Game Over' : 'Status: Aktif'}
        </span>
      </div>

      {/* Arena Viewport */}
      <div className="relative mx-4 mt-4 overflow-hidden rounded-md border border-[#2a3a54] bg-[#101a2a] p-4">
        <div className="flex items-center justify-between gap-4">
          {/* Simple Survivor SVG Character */}
          <div
            key={`hero-${actionSeq}-${lastHpDelta}`}
            className={`relative flex h-24 w-28 shrink-0 items-center justify-center rounded border border-[#25354e] bg-[#152236] ${heroAnimClass}`}
          >
            <svg
              viewBox="0 0 96 84"
              className="h-20 w-24"
              role="img"
              aria-label={gameOver ? 'Karakter tumbang' : 'Karakter bertahan hidup'}
            >
              {/* Ground line */}
              <line
                x1="8"
                y1="72"
                x2="88"
                y2="72"
                stroke="#334866"
                strokeWidth="2"
              />
              {/* Camp crate */}
              <rect
                x="62"
                y="54"
                width="16"
                height="16"
                rx="1.5"
                fill="#293b56"
                stroke="#435c82"
                strokeWidth="1.5"
              />
              {gameOver ? (
                /* Knocked down posture */
                <g opacity="0.65">
                  <rect
                    x="18"
                    y="58"
                    width="28"
                    height="12"
                    rx="3"
                    fill="#647896"
                  />
                  <circle cx="51" cy="63" r="8" fill="#9fb2cc" />
                  <path
                    d="M48 61 L51 64 M51 61 L48 64 M53 61 L56 64 M56 61 L53 64"
                    stroke="var(--color-danger)"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                  />
                </g>
              ) : (
                /* Standing survivor */
                <g>
                  {/* Legs */}
                  <rect x="30" y="54" width="6" height="17" rx="2" fill="#465e82" />
                  <rect x="40" y="54" width="6" height="17" rx="2" fill="#465e82" />
                  {/* Torso */}
                  <rect
                    x="27"
                    y="34"
                    width="22"
                    height="22"
                    rx="4"
                    fill={lastHpDelta < 0 ? 'var(--color-danger)' : '#3d638c'}
                    stroke="#759bc2"
                    strokeWidth="1.5"
                  />
                  {/* Shield emblem */}
                  <path
                    d="M34 40 H42 V46 C42 49 38 51 38 51 C38 51 34 49 34 46 Z"
                    fill={lastHpDelta > 0 ? '#5bb584' : '#cbd7e6'}
                  />
                  {/* Head */}
                  <circle
                    cx="38"
                    cy="22"
                    r="10"
                    fill="#d7e1ee"
                    stroke="#6c87ab"
                    strokeWidth="1.5"
                  />
                  {/* Visor / Eyes */}
                  <rect x="33" y="20" width="11" height="4" rx="1.5" fill="#172233" />
                  <circle cx="36" cy="22" r="1" fill="#e4ebf5" />
                  <circle cx="41" cy="22" r="1" fill="#e4ebf5" />
                </g>
              )}
            </svg>
          </div>

          {/* Live Game Stats read directly from memory[] */}
          <div className="flex flex-1 flex-col gap-3">
            {/* HP Bar */}
            <div>
              <div className="mb-1 flex items-baseline justify-between text-xs">
                <span className="font-medium text-[#c8d5e6]">HP</span>
                <span
                  key={`hp-${actionSeq}`}
                  className={`font-mono text-sm font-semibold tabular-nums px-1 rounded ${
                    hpChanged ? 'anim-value-changed' : ''
                  } ${hpIsLow ? 'text-[var(--color-danger)]' : 'text-[var(--text-main)]'}`}
                >
                  {hp} / 100{hpOvercap ? ' (Overcap)' : ''}
                </span>
              </div>
              <div
                className="h-3.5 w-full overflow-hidden rounded-sm border border-[#2c3e59] bg-[#172233]"
                role="progressbar"
                aria-valuenow={hp}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <div
                  className="h-full transition-[width,background-color] duration-200"
                  style={{
                    width: `${hpBarPercent}%`,
                    backgroundColor: hpIsLow
                      ? 'var(--color-danger)'
                      : hpOvercap
                        ? 'var(--color-freeze)'
                        : '#4ca978',
                  }}
                />
              </div>
            </div>

            {/* Coins & Gems */}
            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded border border-[#273852] bg-[#162234] px-3 py-2">
                <div className="flex items-center gap-1.5 text-xs text-[#9cb0cc]">
                  <svg
                    className="h-3.5 w-3.5 text-[var(--color-changed)]"
                    viewBox="0 0 16 16"
                    fill="none"
                    aria-hidden="true"
                  >
                    <circle cx="8" cy="8" r="6" stroke="currentColor" strokeWidth="1.6" />
                    <circle cx="8" cy="8" r="2.2" fill="currentColor" />
                  </svg>
                  <span>Coins</span>
                </div>
                <div
                  key={`coins-${actionSeq}`}
                  className={`mt-0.5 inline-block rounded px-1 font-mono text-base font-semibold tabular-nums ${
                    coinsChanged ? 'anim-value-changed' : ''
                  }`}
                >
                  {coins}
                </div>
              </div>

              <div className="rounded border border-[#273852] bg-[#162234] px-3 py-2">
                <div className="flex items-center gap-1.5 text-xs text-[#9cb0cc]">
                  <svg
                    className="h-3.5 w-3.5 text-[var(--color-freeze)]"
                    viewBox="0 0 16 16"
                    fill="none"
                    aria-hidden="true"
                  >
                    <polygon
                      points="8,2 14,6 8,14 2,6"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinejoin="round"
                    />
                  </svg>
                  <span>Gems</span>
                </div>
                <div
                  key={`gems-${actionSeq}`}
                  className={`mt-0.5 inline-block rounded px-1 font-mono text-base font-semibold tabular-nums ${
                    gemsChanged ? 'anim-value-changed' : ''
                  }`}
                >
                  {gems}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Game Over Banner */}
        {gameOver && (
          <div
            role="alert"
            className="mt-3 rounded border border-[var(--color-danger)] bg-[color-mix(in_srgb,var(--color-danger)_14%,#101a2a)] px-3 py-2 text-xs text-[#f6c5c3]"
          >
            <strong className="font-semibold">Game Over:</strong> HP bernilai 0.
            Ubah nilai HP menjadi &gt; 0 lewat Memory Scanner atau tekan{' '}
            <span className="font-semibold">Restart Game</span>.
          </div>
        )}
      </div>

      {/* Feedback Banner */}
      <div className="mx-4 mt-3 min-h-[38px]">
        {feedback ? (
          <div
            role="status"
            className={`rounded border px-3 py-2 text-xs ${
              feedback.kind === 'danger'
                ? 'border-[color-mix(in_srgb,var(--color-danger)_55%,transparent)] bg-[color-mix(in_srgb,var(--color-danger)_12%,transparent)] text-[#f4b7b5]'
                : feedback.kind === 'warning'
                  ? 'border-[color-mix(in_srgb,var(--color-changed)_55%,transparent)] bg-[color-mix(in_srgb,var(--color-changed)_12%,transparent)] text-[#f2cf91]'
                  : feedback.kind === 'success'
                    ? 'border-[#3a6e58] bg-[#173026] text-[#a7dfc0]'
                    : 'border-[#2b3c57] bg-[#141f30] text-[#b9c9df]'
            }`}
          >
            {feedback.text}
          </div>
        ) : (
          <div className="rounded border border-dashed border-[#24334a] px-3 py-2 text-xs text-[#7c91ae]">
            Tekan aksi di bawah untuk mengubah nilai game dan amati perubahannya di scanner.
          </div>
        )}
      </div>

      {/* Action Buttons */}
      <div className="grid grid-cols-2 gap-2.5 p-4">
        <button
          type="button"
          disabled={gameOver}
          onClick={() => dispatch({ type: 'COLLECT_COINS' })}
          className="min-h-11 rounded border border-[#344969] bg-[#1f2e45] px-3 py-2 text-left text-sm font-medium text-[var(--text-main)] transition-colors hover:bg-[#273a57] disabled:cursor-not-allowed disabled:opacity-45"
        >
          <span className="block">Cari Koin</span>
          <span className="block text-xs text-[var(--color-changed)]">
            Coins +10
          </span>
        </button>

        <button
          type="button"
          disabled={gameOver}
          onClick={() => dispatch({ type: 'BUY_UPGRADE' })}
          className="min-h-11 rounded border border-[#344969] bg-[#1f2e45] px-3 py-2 text-left text-sm font-medium text-[var(--text-main)] transition-colors hover:bg-[#273a57] disabled:cursor-not-allowed disabled:opacity-45"
        >
          <span className="block">Beli Upgrade</span>
          <span className="block text-xs text-[#9cb0cc]">Coins -25</span>
        </button>

        <button
          type="button"
          disabled={gameOver}
          onClick={() => dispatch({ type: 'TAKE_DAMAGE' })}
          className="min-h-11 rounded border border-[color-mix(in_srgb,var(--color-danger)_45%,#344969)] bg-[color-mix(in_srgb,var(--color-danger)_14%,#1f2e45)] px-3 py-2 text-left text-sm font-medium text-[var(--text-main)] transition-colors hover:bg-[color-mix(in_srgb,var(--color-danger)_22%,#1f2e45)] disabled:cursor-not-allowed disabled:opacity-45"
        >
          <span className="block">Kena Serangan</span>
          <span className="block text-xs text-[var(--color-danger)]">
            HP -15
          </span>
        </button>

        <button
          type="button"
          disabled={gameOver}
          onClick={() => dispatch({ type: 'HEAL_HP' })}
          className="min-h-11 rounded border border-[#345c4c] bg-[#1a332a] px-3 py-2 text-left text-sm font-medium text-[var(--text-main)] transition-colors hover:bg-[#214236] disabled:cursor-not-allowed disabled:opacity-45"
        >
          <span className="block">Pulihkan HP</span>
          <span className="block text-xs text-[#79cca0]">
            HP +20 (maks 100)
          </span>
        </button>

        <button
          type="button"
          disabled={gameOver}
          onClick={() => dispatch({ type: 'OPEN_CHEST' })}
          className="min-h-11 rounded border border-[#344969] bg-[#1f2e45] px-3 py-2 text-left text-sm font-medium text-[var(--text-main)] transition-colors hover:bg-[#273a57] disabled:cursor-not-allowed disabled:opacity-45"
        >
          <span className="block">Buka Peti</span>
          <span className="block text-xs text-[var(--color-freeze)]">
            Gems +1
          </span>
        </button>

        <button
          type="button"
          onClick={onRestart}
          className="min-h-11 rounded border border-[#3c4d69] bg-[#162234] px-3 py-2 text-left text-sm font-medium text-[#d0dced] transition-colors hover:border-[#536c91] hover:bg-[#1e2e46] hover:text-[var(--text-main)]"
        >
          <span className="block">Restart Game</span>
          <span className="block text-xs text-[#8ea2bf]">Acak ulang RAM</span>
        </button>
      </div>
    </section>
  );
}
