import { useState, type Dispatch, type FormEvent } from 'react';
import { FreezeLogList } from '../memory-scanner/FreezeLogList';
import { parseScanInput } from '../memory-scanner/memoryUtils';
import {
  addressToIndex,
  formatAddress,
  formatHexValue,
  formatOffset,
  parseHexAddress,
  parseHexOffset,
  resolvePointerIndex,
} from './pointerUtils';
import {
  BASE_POINTER_INDEX,
  type PointerEntry,
  type PointerLabAction,
  type PointerLabState,
  type SavedAddressEntry,
} from './types';

interface PointerScannerPanelProps {
  state: PointerLabState;
  dispatch: Dispatch<PointerLabAction>;
}

const POINTER_HINTS = [
  {
    question: 'Apa itu Pointer?',
    answer:
      'Alamat memori yang nilainya menyimpan alamat memori lain. Saat Restart, game memindahkan blok data pemain dan memperbarui base pointer agar tetap menunjuk ke lokasi baru.',
  },
  {
    question: 'Apa itu Offset (+0x0, +0x4, +0x8)?',
    answer:
      'Jarak dalam byte dari alamat awal blok ke tiap variabel. Karena tiap nilai 4 byte berurutan: Coins di +0x0, HP di +0x4, dan Gems di +0x8.',
  },
  {
    question: 'Kenapa Pointer Basi gagal setelah Restart?',
    answer:
      'Pointer basi hanya kebetulan menyimpan salinan alamat blok lama dan tidak diperbarui saat Restart. Hanya base pointer asli (0x004A1F00) yang selalu diperbarui.',
  },
];

export function PointerScannerPanel({ state, dispatch }: PointerScannerPanelProps) {
  const [scanInput, setScanInput] = useState('');
  const [scanError, setScanError] = useState<string | null>(null);

  const [ptrInput, setPtrInput] = useState('');
  const [ptrError, setPtrError] = useState<string | null>(null);

  const [newPtrBase, setNewPtrBase] = useState('');
  const [newPtrOffset, setNewPtrOffset] = useState('0x4');
  const [newPtrError, setNewPtrError] = useState<string | null>(null);

  const [hintsOpen, setHintsOpen] = useState(false);

  const hasScanned = state.scanResults !== null;
  const savedSet = new Set(state.savedAddresses.map((s) => s.index));
  const changedSet = new Set(state.lastChangedIndices);
  const freezeRewrittenSet = new Set(state.lastFreezeRewrittenIndices);

  const handleValueScan = (mode: 'FIRST' | 'NEXT') => {
    const parsed = parseScanInput(scanInput);
    if (!parsed.valid) {
      setScanError(parsed.error);
      return;
    }
    setScanError(null);
    if (mode === 'FIRST') {
      dispatch({ type: 'FIRST_SCAN', targetValue: parsed.value });
    } else {
      dispatch({ type: 'NEXT_SCAN', targetValue: parsed.value });
    }
  };

  const handlePointerScan = (e: FormEvent) => {
    e.preventDefault();
    const parsed = parseHexAddress(ptrInput);
    if (!parsed.valid) {
      setPtrError(parsed.error);
      return;
    }
    setPtrError(null);
    dispatch({ type: 'POINTER_SCAN', targetAddress: parsed.value });
  };

  const handleAddPointerEntry = (e: FormEvent) => {
    e.preventDefault();
    const parsedBase = parseHexAddress(newPtrBase);
    if (!parsedBase.valid) {
      setNewPtrError(parsedBase.error);
      return;
    }
    const baseIdx = addressToIndex(parsedBase.value);
    if (baseIdx === null) {
      setNewPtrError('Alamat base berada di luar rentang RAM (0x004A1F00..0x004A203C).');
      return;
    }
    const parsedOffset = parseHexOffset(newPtrOffset);
    if (!parsedOffset.valid) {
      setNewPtrError(parsedOffset.error);
      return;
    }
    setNewPtrError(null);
    dispatch({
      type: 'ADD_POINTER_ENTRY',
      baseIndex: baseIdx,
      offset: parsedOffset.value,
    });
  };

  return (
    <section
      aria-label="Pointer & Memory Scanner"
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
            <path
              d="M3 8h10M9 4l4 4-4 4"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <h2 className="text-base font-semibold text-[var(--text-main)]">
            Pointer &amp; Memory Scanner
          </h2>
        </div>
        <span className="font-mono text-xs text-[#92a7c4]">
          Base: 0x004A1F00 (read-only)
        </span>
      </div>

      {/* 1. Value Scanner */}
      <div className="border-b border-[#2a3a54] bg-[#131e2e] p-3">
        <div className="mb-2 flex items-center justify-between gap-2">
          <h3 className="text-xs font-semibold text-[var(--text-main)]">
            1. Scan Nilai (Cari Alamat Coins / HP)
          </h3>
          <span className="text-[11px] text-[#8ea2bf]">
            {hasScanned ? `${state.scanResults!.length} hasil` : 'Belum scan'}
          </span>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleValueScan(hasScanned ? 'NEXT' : 'FIRST');
          }}
          className="flex flex-col gap-2 sm:flex-row sm:items-center"
        >
          <label htmlFor="ptr-value-scan-input" className="sr-only">
            Nilai target scan
          </label>
          <input
            id="ptr-value-scan-input"
            type="text"
            inputMode="numeric"
            value={scanInput}
            onChange={(e) => {
              setScanInput(e.target.value);
              if (scanError) setScanError(null);
            }}
            placeholder="Nilai target (contoh: 100)"
            className="min-h-11 w-full rounded-sm border border-[#314563] bg-[#0c1420] px-3 py-2 font-mono text-sm text-[var(--text-main)] placeholder:font-sans placeholder:text-[#6e829f] focus:border-[var(--color-freeze)] focus:outline-none sm:flex-1"
          />
          <div className="grid grid-cols-3 gap-1.5 sm:flex sm:shrink-0">
            <button
              type="button"
              disabled={hasScanned}
              onClick={() => handleValueScan('FIRST')}
              className="min-h-11 rounded-sm border border-[#345075] bg-[#1d324d] px-2.5 py-2 text-xs font-semibold text-[var(--text-main)] hover:bg-[#264164] disabled:cursor-not-allowed disabled:opacity-40"
            >
              First Scan
            </button>
            <button
              type="button"
              disabled={!hasScanned}
              onClick={() => handleValueScan('NEXT')}
              className="min-h-11 rounded-sm border border-[#345075] bg-[#1d324d] px-2.5 py-2 text-xs font-semibold text-[var(--text-main)] hover:bg-[#264164] disabled:cursor-not-allowed disabled:opacity-40"
            >
              Next Scan
            </button>
            <button
              type="button"
              disabled={!hasScanned}
              onClick={() => {
                setScanError(null);
                dispatch({ type: 'RESET_SCAN' });
              }}
              className="min-h-11 rounded-sm border border-[#35445c] bg-[#182334] px-2.5 py-2 text-xs font-medium text-[#b9c8dc] hover:bg-[#223147] disabled:cursor-not-allowed disabled:opacity-40"
            >
              Reset
            </button>
          </div>
        </form>

        {scanError && (
          <p role="alert" className="mt-1.5 text-xs text-[var(--color-danger)]">
            {scanError}
          </p>
        )}

        {hasScanned && (
          <div className="mt-2.5 max-h-44 overflow-y-auto rounded-sm border border-[#28374f] bg-[#0e1624]">
            <table className="w-full table-fixed border-collapse text-left text-[11px] sm:text-xs">
              <thead className="sticky top-0 z-10 border-b border-[#28374f] bg-[#131e2f] text-[#9ab0cc]">
                <tr>
                  <th className="w-[32%] px-2 py-1.5 font-medium">Alamat</th>
                  <th className="w-[20%] px-1.5 py-1.5 font-medium">Sekarang</th>
                  <th className="w-[20%] px-1.5 py-1.5 font-medium">Sblm</th>
                  <th className="w-[28%] px-2 py-1.5 text-right font-medium">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1e2c42]">
                {state.scanResults!.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-3 py-4 text-center text-xs text-[#9cb0cc]">
                      Hasil 0. Klik Reset untuk mengulang scan.
                    </td>
                  </tr>
                ) : (
                  state.scanResults!.map((item) => {
                    const addr = formatAddress(item.index);
                    const val = state.memory[item.index];
                    const isBase = item.index === BASE_POINTER_INDEX;
                    const isSaved = savedSet.has(item.index);
                    const isRewritten = freezeRewrittenSet.has(item.index);
                    const isChanged = changedSet.has(item.index);

                    return (
                      <tr key={item.index} className="hover:bg-[#18253a]">
                        <td className="truncate px-2 py-1.5 font-mono text-[var(--text-main)]">
                          {addr}
                        </td>
                        <td className="px-1.5 py-1.5 font-mono tabular-nums">
                          <span
                            key={`pscan-${item.index}-${state.actionSeq}`}
                            className={`inline-block rounded-sm px-1 ${
                              isRewritten
                                ? 'anim-freeze-rewrite'
                                : isChanged
                                  ? 'anim-value-changed'
                                  : ''
                            }`}
                          >
                            {val}
                          </span>
                        </td>
                        <td className="px-1.5 py-1.5 font-mono tabular-nums text-[#8ea2bf]">
                          {item.previousValue}
                        </td>
                        <td className="px-2 py-1.5 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setPtrInput(addr);
                                setPtrError(null);
                              }}
                              title="Isi alamat ini ke Cari Pointer"
                              className="min-h-9 sm:min-h-8 rounded-sm border border-[#2f496b] bg-[#16273d] px-2 py-1 sm:px-1.5 sm:py-0.5 text-[11px] text-[var(--color-freeze)] hover:bg-[#1f3654]"
                            >
                              Ptr
                            </button>
                            <button
                              type="button"
                              disabled={isBase || isSaved}
                              onClick={() =>
                                dispatch({ type: 'ADD_SAVED_ADDRESS', index: item.index })
                              }
                              className="min-h-9 sm:min-h-8 rounded-sm border border-[#334b6d] bg-[#1b2c44] px-2 py-1 sm:px-1.5 sm:py-0.5 text-[11px] text-[var(--text-main)] hover:bg-[#243957] disabled:opacity-40"
                            >
                              {isSaved ? 'Ada' : '+'}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* 2. Pointer Scan (Hexadecimal Input) */}
      <div className="border-b border-[#2a3a54] bg-[#121c2c] p-3">
        <div className="mb-2 flex items-center justify-between gap-2">
          <h3 className="text-xs font-semibold text-[var(--text-main)]">
            2. Cari Pointer (Alamat Heksadesimal)
          </h3>
          {state.pointerScanResults !== null && (
            <span className="text-[11px] text-[#8ea2bf]">
              {state.pointerScanResults.length} pointer cocok
            </span>
          )}
        </div>

        <form
          onSubmit={handlePointerScan}
          className="flex flex-col gap-2 sm:flex-row sm:items-center"
        >
          <label htmlFor="ptr-hex-input" className="sr-only">
            Alamat target heksadesimal
          </label>
          <input
            id="ptr-hex-input"
            type="text"
            value={ptrInput}
            onChange={(e) => {
              setPtrInput(e.target.value);
              if (ptrError) setPtrError(null);
            }}
            placeholder="Alamat Coins/Blok (contoh: 0x004A1F30)"
            className="min-h-11 w-full rounded-sm border border-[#314563] bg-[#0c1420] px-3 py-2 font-mono text-sm text-[var(--text-main)] placeholder:font-sans placeholder:text-[#6e829f] focus:border-[var(--color-freeze)] focus:outline-none sm:flex-1"
          />
          <div className="grid grid-cols-2 gap-1.5 sm:flex sm:shrink-0">
            <button
              type="submit"
              className="min-h-11 rounded-sm border border-[color-mix(in_srgb,var(--color-freeze)_55%,#345075)] bg-[color-mix(in_srgb,var(--color-freeze)_16%,#1d324d)] px-3 py-2 text-xs font-semibold text-[var(--color-freeze)] hover:bg-[color-mix(in_srgb,var(--color-freeze)_24%,#1d324d)]"
            >
              Cari Pointer
            </button>
            <button
              type="button"
              disabled={state.pointerScanResults === null}
              onClick={() => {
                setPtrError(null);
                dispatch({ type: 'RESET_POINTER_SCAN' });
              }}
              className="min-h-11 rounded-sm border border-[#35445c] bg-[#182334] px-3 py-2 text-xs font-medium text-[#b9c8dc] hover:bg-[#223147] disabled:cursor-not-allowed disabled:opacity-40"
            >
              Reset
            </button>
          </div>
        </form>

        {ptrError && (
          <p role="alert" className="mt-1.5 text-xs text-[var(--color-danger)]">
            {ptrError}
          </p>
        )}

        {state.pointerScanResults !== null && (
          <div className="mt-2.5 max-h-40 overflow-y-auto rounded-sm border border-[#28374f] bg-[#0e1624]">
            <table className="w-full table-fixed border-collapse text-left text-[11px] sm:text-xs">
              <thead className="sticky top-0 z-10 border-b border-[#28374f] bg-[#131e2f] text-[#9ab0cc]">
                <tr>
                  <th className="w-[34%] px-2 py-1.5 font-medium">Alamat Pointer</th>
                  <th className="w-[34%] px-2 py-1.5 font-medium">Isi (Target)</th>
                  <th className="w-[32%] px-2 py-1.5 text-right font-medium">Gunakan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1e2c42]">
                {state.pointerScanResults.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="px-3 py-4 text-center text-xs text-[#9cb0cc]">
                      Tidak ada alamat yang menunjuk ke{' '}
                      <span className="font-mono">
                        {state.lastPointerTarget !== null
                          ? formatHexValue(state.lastPointerTarget)
                          : '-'}
                      </span>
                      . Pastikan memasukkan alamat awal blok (Coins).
                    </td>
                  </tr>
                ) : (
                  state.pointerScanResults.map((res) => {
                    const ptrAddr = formatAddress(res.index);
                    const livePointsTo = state.memory[res.index];
                    return (
                      <tr key={res.index} className="hover:bg-[#18253a]">
                        <td className="truncate px-2 py-1.5 font-mono text-[var(--text-main)]">
                          {ptrAddr}
                        </td>
                        <td className="truncate px-2 py-1.5 font-mono text-[var(--color-freeze)]">
                          {formatHexValue(livePointsTo)}
                        </td>
                        <td className="px-2 py-1.5 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              setNewPtrBase(ptrAddr);
                              setNewPtrError(null);
                            }}
                            className="min-h-9 sm:min-h-8 rounded-sm border border-[#334b6d] bg-[#1b2c44] px-2.5 py-1 sm:px-2 sm:py-0.5 text-[11px] font-medium text-[var(--text-main)] hover:bg-[#243957]"
                          >
                            Pilih Base
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* 3. Pointer Entries (Base + Offset) */}
      <div className="border-b border-[#2a3a54] p-3">
        <div className="mb-2 flex items-center justify-between gap-2">
          <h3 className="text-xs font-semibold text-[var(--text-main)]">
            3. Entri Pointer ({state.pointerEntries.length})
          </h3>
          <span className="text-[11px] text-[#869bb8]">
            Tetap tersimpan saat Restart
          </span>
        </div>

        {/* Add Pointer Entry Form */}
        <form
          onSubmit={handleAddPointerEntry}
          className="mb-2.5 rounded-sm border border-[#26364f] bg-[#101927] p-2.5"
        >
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <input
              type="text"
              aria-label="Base address pointer"
              value={newPtrBase}
              onChange={(e) => {
                setNewPtrBase(e.target.value);
                if (newPtrError) setNewPtrError(null);
              }}
              placeholder="Base (0x004A1F00)"
              className="min-h-11 sm:min-h-9 w-full rounded-sm border border-[#314563] bg-[#0a111c] px-2.5 py-1.5 font-mono text-xs text-[var(--text-main)] placeholder:font-sans placeholder:text-[#6e829f] focus:border-[var(--color-freeze)] focus:outline-none sm:flex-1"
            />
            <div className="flex items-center gap-1.5">
              <span className="font-mono text-xs text-[#8ea2bf]">+</span>
              <input
                type="text"
                aria-label="Offset heksadesimal"
                value={newPtrOffset}
                onChange={(e) => {
                  setNewPtrOffset(e.target.value);
                  if (newPtrError) setNewPtrError(null);
                }}
                placeholder="0x4"
                className="min-h-11 sm:min-h-9 w-20 rounded-sm border border-[#314563] bg-[#0a111c] px-2 py-1.5 font-mono text-xs text-[var(--text-main)] focus:border-[var(--color-freeze)] focus:outline-none"
              />
              <button
                type="submit"
                className="min-h-11 sm:min-h-9 flex-1 rounded-sm border border-[#345075] bg-[#1d324d] px-3 py-1.5 text-xs font-semibold text-[var(--text-main)] hover:bg-[#264164] sm:flex-none"
              >
                Tambah Pointer
              </button>
            </div>
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] text-[#8ea2bf]">
            <span>Offset cepat:</span>
            {[
              { label: 'Coins (+0x0)', val: '0x0' },
              { label: 'HP (+0x4)', val: '0x4' },
              { label: 'Gems (+0x8)', val: '0x8' },
            ].map((preset) => (
              <button
                key={preset.val}
                type="button"
                onClick={() => {
                  setNewPtrOffset(preset.val);
                  setNewPtrError(null);
                }}
                className={`min-h-8 rounded-sm border px-2 py-0.5 text-[11px] ${
                  newPtrOffset.toLowerCase() === preset.val
                    ? 'border-[var(--color-freeze)] bg-[#172c44] text-[var(--color-freeze)]'
                    : 'border-[#2a3b55] bg-[#131e2f] text-[#a9bdd8] hover:bg-[#1a2940]'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>

          {newPtrError && (
            <p role="alert" className="mt-1.5 text-[11px] text-[var(--color-danger)]">
              {newPtrError}
            </p>
          )}
        </form>

        {state.pointerEntries.length === 0 ? (
          <div className="rounded-sm border border-dashed border-[#26354d] bg-[#0e1624] px-3 py-4 text-center text-xs text-[#7c91ae]">
            Belum ada entri pointer. Pilih Base dari hasil Cari Pointer lalu klik Tambah Pointer.
          </div>
        ) : (
          <div className="space-y-1.5">
            {state.pointerEntries.map((entry) => (
              <PointerEntryRow
                key={entry.id}
                entry={entry}
                state={state}
                dispatch={dispatch}
              />
            ))}
          </div>
        )}
      </div>

      {/* 4. Regular Saved Addresses (to demonstrate going stale on Restart) */}
      <div className="border-b border-[#2a3a54] p-3">
        <div className="mb-2 flex items-center justify-between gap-2">
          <h3 className="text-xs font-semibold text-[var(--text-main)]">
            4. Alamat Biasa Tersimpan ({state.savedAddresses.length})
          </h3>
          <span className="text-[11px] text-[#869bb8]">
            Bandingkan setelah Restart (menjadi basi)
          </span>
        </div>

        {state.savedAddresses.length === 0 ? (
          <div className="rounded-sm border border-dashed border-[#26354d] bg-[#0e1624] px-3 py-3 text-center text-xs text-[#7c91ae]">
            Klik <span className="font-mono">+</span> pada hasil scan nilai jika ingin membandingkan alamat biasa dengan entri pointer.
          </div>
        ) : (
          <div className="space-y-1.5">
            {state.savedAddresses.map((entry) => (
              <StaticSavedRow
                key={entry.index}
                entry={entry}
                state={state}
                dispatch={dispatch}
              />
            ))}
          </div>
        )}
      </div>

      {/* 5. Freeze Log (Reused from Phase 1) */}
      <FreezeLogList logs={state.logs} />

      {/* 6. Phase 2 Hints */}
      <div className="border-t border-[#28374f] bg-[#121b2a] px-3 py-2.5">
        <button
          type="button"
          aria-expanded={hintsOpen}
          onClick={() => setHintsOpen((prev) => !prev)}
          className="flex min-h-11 sm:min-h-9 w-full items-center justify-between gap-2 text-left text-xs font-medium text-[#b5c7df] hover:text-[var(--text-main)]"
        >
          <span>Petunjuk Konsep Pointer (Hint)</span>
          <span className="text-[11px] text-[#8499b8]">
            {hintsOpen ? 'Tutup' : 'Buka 3 hint'}
          </span>
        </button>

        {hintsOpen && (
          <dl className="mt-2.5 space-y-2 border-t border-[#223046] pt-2.5 text-xs">
            {POINTER_HINTS.map((hint) => (
              <div key={hint.question} className="rounded-sm bg-[#0e1624] p-2.5">
                <dt className="font-semibold text-[var(--text-main)]">
                  {hint.question}
                </dt>
                <dd className="mt-1 leading-relaxed text-[#9cb0cc]">{hint.answer}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>
    </section>
  );
}

function PointerEntryRow({
  entry,
  state,
  dispatch,
}: {
  entry: PointerEntry;
  state: PointerLabState;
  dispatch: Dispatch<PointerLabAction>;
}) {
  const resolvedIdx = resolvePointerIndex(state.memory, entry.baseIndex, entry.offset);
  const isValidTarget = resolvedIdx !== null && resolvedIdx !== BASE_POINTER_INDEX;
  const currentValue = isValidTarget ? state.memory[resolvedIdx] : null;
  const isChanged =
    isValidTarget && state.lastChangedIndices.includes(resolvedIdx);
  const isRewritten =
    isValidTarget && state.lastFreezeRewrittenIndices.includes(resolvedIdx);

  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState(currentValue !== null ? String(currentValue) : '');
  const [error, setError] = useState<string | null>(null);

  const baseAddr = formatAddress(entry.baseIndex);
  const resolvedAddr = resolvedIdx !== null ? formatAddress(resolvedIdx) : 'Invalid';

  const applyEdit = () => {
    const parsed = parseScanInput(draft);
    if (!parsed.valid) {
      setError(parsed.error);
      return;
    }
    setError(null);
    setIsEditing(false);
    dispatch({ type: 'EDIT_POINTER_VALUE', id: entry.id, value: parsed.value });
  };

  return (
    <div
      className={`rounded-sm border px-2.5 py-2 text-xs ${
        entry.frozen
          ? 'border-[color-mix(in_srgb,var(--color-freeze)_55%,#28374f)] bg-[#101e2f]'
          : 'border-[#28374f] bg-[#0e1624]'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <span className="font-mono font-medium text-[var(--text-main)]">
            [{baseAddr}] {formatOffset(entry.offset)}
          </span>
          <span className="font-mono text-[11px] text-[#8ea2bf]">
            → {resolvedAddr}
          </span>
          <span
            key={`ptrentry-${entry.id}-${state.actionSeq}`}
            className={`rounded-sm px-1.5 py-0.5 font-mono text-sm font-semibold tabular-nums ${
              isRewritten
                ? 'anim-freeze-rewrite'
                : isChanged
                  ? 'anim-value-changed'
                  : 'text-[var(--text-main)]'
            }`}
          >
            {currentValue !== null ? currentValue : '—'}
          </span>
          {entry.frozen && entry.frozenValue !== null && (
            <span className="rounded-sm border border-[color-mix(in_srgb,var(--color-freeze)_45%,transparent)] bg-[color-mix(in_srgb,var(--color-freeze)_15%,transparent)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--color-freeze)]">
              Freeze={entry.frozenValue}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {!isEditing && (
            <button
              type="button"
              disabled={!isValidTarget}
              onClick={() => {
                setDraft(currentValue !== null ? String(currentValue) : '');
                setError(null);
                setIsEditing(true);
              }}
              className="min-h-11 sm:min-h-9 rounded-sm border border-[#334968] bg-[#18263b] px-2.5 py-1 text-xs font-medium text-[var(--text-main)] hover:bg-[#213450] disabled:opacity-40"
            >
              Edit Value
            </button>
          )}
          <button
            type="button"
            disabled={!isValidTarget}
            aria-pressed={entry.frozen}
            onClick={() => dispatch({ type: 'TOGGLE_POINTER_FREEZE', id: entry.id })}
            className={`min-h-11 sm:min-h-9 rounded-sm border px-2.5 py-1 text-xs font-medium transition-colors disabled:opacity-40 ${
              entry.frozen
                ? 'border-[var(--color-freeze)] bg-[color-mix(in_srgb,var(--color-freeze)_20%,#111e30)] text-[var(--color-freeze)]'
                : 'border-[#334968] bg-[#162234] text-[#b9c8dc] hover:bg-[#1e2f47]'
            }`}
          >
            {entry.frozen ? 'Freeze ON' : 'Freeze'}
          </button>
          <button
            type="button"
            onClick={() => dispatch({ type: 'REMOVE_POINTER_ENTRY', id: entry.id })}
            className="min-h-11 sm:min-h-9 rounded-sm border border-[#2c3b52] bg-[#131d2c] px-2 py-1 text-xs text-[#8ea2bf] hover:border-[var(--color-danger)] hover:text-[var(--color-danger)]"
          >
            Hapus
          </button>
        </div>
      </div>

      {isEditing && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            applyEdit();
          }}
          className="mt-2 border-t border-[#213046] pt-2"
        >
          <div className="flex flex-wrap items-center gap-1.5">
            <input
              type="text"
              inputMode="numeric"
              autoFocus
              value={draft}
              onChange={(e) => {
                setDraft(e.target.value);
                if (error) setError(null);
              }}
              className="min-h-11 sm:min-h-9 w-32 flex-1 rounded-sm border border-[#3a5275] bg-[#0a111c] px-2.5 py-1 font-mono text-xs text-[var(--text-main)] focus:border-[var(--color-changed)] focus:outline-none sm:flex-none"
            />
            <button
              type="submit"
              className="min-h-11 sm:min-h-9 rounded-sm border border-[color-mix(in_srgb,var(--color-changed)_60%,transparent)] bg-[color-mix(in_srgb,var(--color-changed)_18%,#162234)] px-3 py-1 text-xs font-semibold text-[var(--color-changed)]"
            >
              Simpan
            </button>
            <button
              type="button"
              onClick={() => {
                setIsEditing(false);
                setError(null);
              }}
              className="min-h-11 sm:min-h-9 rounded-sm border border-[#2c3b52] bg-[#152031] px-2.5 py-1 text-xs text-[#9eb2ce]"
            >
              Batal
            </button>
          </div>
          {error && (
            <p role="alert" className="mt-1 text-[11px] text-[var(--color-danger)]">
              {error}
            </p>
          )}
        </form>
      )}
    </div>
  );
}

function StaticSavedRow({
  entry,
  state,
  dispatch,
}: {
  entry: SavedAddressEntry;
  state: PointerLabState;
  dispatch: Dispatch<PointerLabAction>;
}) {
  const currentValue = state.memory[entry.index];
  const isChanged = state.lastChangedIndices.includes(entry.index);
  const isRewritten = state.lastFreezeRewrittenIndices.includes(entry.index);
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState(String(currentValue));
  const [error, setError] = useState<string | null>(null);

  const addr = formatAddress(entry.index);

  const applyEdit = () => {
    const parsed = parseScanInput(draft);
    if (!parsed.valid) {
      setError(parsed.error);
      return;
    }
    setError(null);
    setIsEditing(false);
    dispatch({ type: 'EDIT_SAVED_VALUE', index: entry.index, value: parsed.value });
  };

  return (
    <div className="rounded-sm border border-[#28374f] bg-[#0e1624] px-2.5 py-2 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="font-mono text-[var(--text-main)]">{addr}</span>
          <span
            key={`static-${entry.index}-${state.actionSeq}`}
            className={`rounded-sm px-1.5 py-0.5 font-mono text-sm font-semibold tabular-nums ${
              isRewritten
                ? 'anim-freeze-rewrite'
                : isChanged
                  ? 'anim-value-changed'
                  : 'text-[var(--text-main)]'
            }`}
          >
            {currentValue}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {!isEditing && (
            <button
              type="button"
              onClick={() => {
                setDraft(String(currentValue));
                setError(null);
                setIsEditing(true);
              }}
              className="min-h-11 sm:min-h-9 rounded-sm border border-[#334968] bg-[#18263b] px-2.5 py-1 text-xs text-[var(--text-main)] hover:bg-[#213450]"
            >
              Edit
            </button>
          )}
          <button
            type="button"
            aria-pressed={entry.frozen}
            onClick={() => dispatch({ type: 'TOGGLE_FREEZE', index: entry.index })}
            className={`min-h-11 sm:min-h-9 rounded-sm border px-2.5 py-1 text-xs ${
              entry.frozen
                ? 'border-[var(--color-freeze)] bg-[color-mix(in_srgb,var(--color-freeze)_20%,#111e30)] text-[var(--color-freeze)]'
                : 'border-[#334968] bg-[#162234] text-[#b9c8dc]'
            }`}
          >
            {entry.frozen ? 'Freeze ON' : 'Freeze'}
          </button>
          <button
            type="button"
            onClick={() =>
              dispatch({ type: 'REMOVE_SAVED_ADDRESS', index: entry.index })
            }
            className="min-h-11 sm:min-h-9 rounded-sm border border-[#2c3b52] bg-[#131d2c] px-2 py-1 text-xs text-[#8ea2bf] hover:text-[var(--color-danger)]"
          >
            Hapus
          </button>
        </div>
      </div>

      {isEditing && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            applyEdit();
          }}
          className="mt-2 flex flex-wrap items-center gap-1.5 border-t border-[#213046] pt-2"
        >
          <input
            type="text"
            inputMode="numeric"
            autoFocus
            value={draft}
            onChange={(e) => {
              setDraft(e.target.value);
              if (error) setError(null);
            }}
            className="min-h-11 sm:min-h-9 w-28 flex-1 rounded-sm border border-[#3a5275] bg-[#0a111c] px-2 py-1 font-mono text-xs text-[var(--text-main)] sm:flex-none"
          />
          <button
            type="submit"
            className="min-h-11 sm:min-h-9 rounded-sm border border-[color-mix(in_srgb,var(--color-changed)_60%,transparent)] bg-[color-mix(in_srgb,var(--color-changed)_18%,#162234)] px-2.5 py-1 text-xs font-semibold text-[var(--color-changed)]"
          >
            Simpan
          </button>
          <button
            type="button"
            onClick={() => setIsEditing(false)}
            className="min-h-11 sm:min-h-9 rounded-sm border border-[#2c3b52] bg-[#152031] px-2.5 py-1 text-xs text-[#9eb2ce]"
          >
            Batal
          </button>
          {error && (
            <p className="w-full text-[11px] text-[var(--color-danger)]">{error}</p>
          )}
        </form>
      )}
    </div>
  );
}
