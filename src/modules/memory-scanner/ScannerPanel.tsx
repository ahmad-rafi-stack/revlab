import { useState, type Dispatch, type FormEvent } from 'react';
import { FreezeLogList } from './FreezeLogList';
import { HintSection } from './HintSection';
import { SavedAddressesList } from './SavedAddressesList';
import { formatAddress, parseScanInput } from './memoryUtils';
import type { MemoryLabAction, MemoryLabState } from './types';

interface ScannerPanelProps {
  state: MemoryLabState;
  dispatch: Dispatch<MemoryLabAction>;
}

export function ScannerPanel({ state, dispatch }: ScannerPanelProps) {
  const [scanInput, setScanInput] = useState('');
  const [inputError, setInputError] = useState<string | null>(null);

  const hasScanned = state.scanResults !== null;
  const savedSet = new Set(state.savedAddresses.map((s) => s.index));
  const changedSet = new Set(state.lastChangedIndices);
  const freezeRewrittenSet = new Set(state.lastFreezeRewrittenIndices);

  const handleScan = (mode: 'FIRST' | 'NEXT') => {
    const parsed = parseScanInput(scanInput);
    if (!parsed.valid) {
      setInputError(parsed.error);
      return;
    }
    setInputError(null);
    if (mode === 'FIRST') {
      dispatch({ type: 'FIRST_SCAN', targetValue: parsed.value });
    } else {
      dispatch({ type: 'NEXT_SCAN', targetValue: parsed.value });
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    handleScan(hasScanned ? 'NEXT' : 'FIRST');
  };

  const handleReset = () => {
    setInputError(null);
    dispatch({ type: 'RESET_SCAN' });
  };

  return (
    <section
      aria-label="Memory Scanner"
      className="flex min-w-0 flex-col rounded-sm border border-[#2a3a54] bg-[var(--bg-surface)]"
    >
      {/* Debugger Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#2a3a54] bg-[#121c2b] px-4 py-2.5">
        <div className="flex items-center gap-2">
          <svg
            className="h-4 w-4 text-[var(--color-freeze)]"
            viewBox="0 0 16 16"
            fill="none"
            aria-hidden="true"
          >
            <rect x="2" y="2" width="12" height="12" rx="1" stroke="currentColor" strokeWidth="1.4" />
            <path d="M5 6H11M5 9H9" stroke="currentColor" strokeWidth="1.4" strokeLinecap="square" />
          </svg>
          <h2 className="text-base font-semibold text-[var(--text-main)]">
            Memory Scanner
          </h2>
        </div>
        <span className="font-mono text-xs text-[#92a7c4]">
          0x004A1F00..0x004A203C (80 × 4-byte)
        </span>
      </div>

      {/* Scan Controls */}
      <form
        onSubmit={handleSubmit}
        className="border-b border-[#2a3a54] bg-[#131e2e] p-3"
      >
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <label htmlFor="scan-value-input" className="sr-only">
            Nilai target scan (bilangan bulat 0 sampai 2147483647)
          </label>
          <input
            id="scan-value-input"
            type="text"
            inputMode="numeric"
            value={scanInput}
            onChange={(e) => {
              setScanInput(e.target.value);
              if (inputError) setInputError(null);
            }}
            placeholder="Nilai target (0 - 2147483647)"
            className="min-h-11 w-full rounded-sm border border-[#314563] bg-[#0c1420] px-3 py-2 font-mono text-sm text-[var(--text-main)] placeholder:font-sans placeholder:text-[#6e829f] focus:border-[var(--color-freeze)] focus:outline-none sm:flex-1"
          />
          <div className="grid grid-cols-3 gap-2 sm:flex sm:shrink-0">
            <button
              type="submit"
              disabled={hasScanned}
              onClick={(e) => {
                e.preventDefault();
                handleScan('FIRST');
              }}
              className="min-h-11 rounded-sm border border-[#345075] bg-[#1d324d] px-3 py-2 text-xs font-semibold text-[var(--text-main)] transition-colors hover:bg-[#264164] disabled:cursor-not-allowed disabled:opacity-40"
            >
              First Scan
            </button>
            <button
              type="button"
              disabled={!hasScanned}
              onClick={() => handleScan('NEXT')}
              className="min-h-11 rounded-sm border border-[#345075] bg-[#1d324d] px-3 py-2 text-xs font-semibold text-[var(--text-main)] transition-colors hover:bg-[#264164] disabled:cursor-not-allowed disabled:opacity-40"
            >
              Next Scan
            </button>
            <button
              type="button"
              disabled={!hasScanned}
              onClick={handleReset}
              className="min-h-11 rounded-sm border border-[#35445c] bg-[#182334] px-3 py-2 text-xs font-medium text-[#b9c8dc] transition-colors hover:bg-[#223147] disabled:cursor-not-allowed disabled:opacity-40"
            >
              Reset Scan
            </button>
          </div>
        </div>

        {inputError && (
          <p role="alert" className="mt-2 text-xs text-[var(--color-danger)]">
            {inputError}
          </p>
        )}

        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#95a8c4]">
          <span>
            {hasScanned ? (
              <>
                Hasil scan:{' '}
                <strong className="font-mono text-[var(--text-main)]">
                  {state.scanResults!.length}
                </strong>{' '}
                alamat
              </>
            ) : (
              'Masukkan nilai dari game lalu klik First Scan.'
            )}
          </span>
          {hasScanned && state.scanResults!.length === 0 && (
            <span className="text-[var(--color-changed)]">
              Hasil 0. Klik Reset Scan untuk mengulang pencarian.
            </span>
          )}
        </div>
      </form>

      {/* Scan Results Table */}
      <div className="p-3">
        <div className="mb-1.5 flex items-center justify-between text-xs text-[#8ea2bf]">
          <span>Tabel Hasil Scan (klik baris untuk menambah ke Daftar Tersimpan)</span>
        </div>

        <div className="max-h-72 overflow-y-auto rounded-sm border border-[#28374f] bg-[#0e1624]">
          <table className="w-full table-fixed border-collapse text-left text-[11px] sm:text-xs">
            <thead className="sticky top-0 z-10 border-b border-[#28374f] bg-[#131e2f] text-[#9ab0cc]">
              <tr>
                <th className="w-[34%] px-2 py-2 font-medium sm:px-2.5">Alamat</th>
                <th className="w-[24%] px-1.5 py-2 font-medium sm:px-2.5">Sekarang</th>
                <th className="w-[24%] px-1.5 py-2 font-medium sm:px-2.5">Sebelumnya</th>
                <th className="w-[18%] px-2 py-2 text-right font-medium">Simpan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1e2c42]">
              {!hasScanned ? (
                <tr>
                  <td colSpan={4} className="px-3 py-8 text-center text-xs text-[#6f84a3]">
                    Belum ada hasil scan.
                  </td>
                </tr>
              ) : state.scanResults!.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-3 py-8 text-center text-xs text-[#9cb0cc]">
                    Tidak ada alamat yang cocok. Gunakan{' '}
                    <span className="font-semibold text-[var(--text-main)]">Reset Scan</span>{' '}
                    lalu coba lagi.
                  </td>
                </tr>
              ) : (
                state.scanResults!.map((item) => {
                  const currentValue = state.memory[item.index];
                  const isSaved = savedSet.has(item.index);
                  const isRewritten = freezeRewrittenSet.has(item.index);
                  const isChanged = changedSet.has(item.index);

                  return (
                    <tr
                      key={item.index}
                      onClick={() =>
                        dispatch({ type: 'ADD_SAVED_ADDRESS', index: item.index })
                      }
                      className={`cursor-pointer transition-colors hover:bg-[#18253a] ${
                        isSaved ? 'bg-[#152236]' : ''
                      }`}
                    >
                      <td className="truncate px-2.5 py-2 font-mono text-[var(--text-main)]">
                        {formatAddress(item.index)}
                      </td>
                      <td className="px-2.5 py-2 font-mono tabular-nums">
                        <span
                          key={`scan-${item.index}-${state.actionSeq}`}
                          className={`inline-block rounded-sm px-1 ${
                            isRewritten
                              ? 'anim-freeze-rewrite'
                              : isChanged
                                ? 'anim-value-changed'
                                : ''
                          }`}
                        >
                          {currentValue}
                        </span>
                      </td>
                      <td className="px-2.5 py-2 font-mono tabular-nums text-[#8ea2bf]">
                        {item.previousValue}
                      </td>
                      <td className="px-2 py-2 text-right">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            dispatch({
                              type: 'ADD_SAVED_ADDRESS',
                              index: item.index,
                            });
                          }}
                          disabled={isSaved}
                          aria-label={`Simpan alamat ${formatAddress(item.index)}`}
                          className={`min-h-9 min-w-9 sm:min-h-7 sm:min-w-7 rounded-sm px-2 py-1 sm:px-1.5 sm:py-0.5 text-[11px] font-medium ${
                            isSaved
                              ? 'text-[#6c82a0]'
                              : 'border border-[#334b6d] bg-[#1b2c44] text-[var(--text-main)] hover:bg-[#243957]'
                          }`}
                        >
                          {isSaved ? 'Ada' : '+'}
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <SavedAddressesList state={state} dispatch={dispatch} />
      <FreezeLogList logs={state.logs} />
      <HintSection />
    </section>
  );
}
