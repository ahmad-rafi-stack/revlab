import { useState, type Dispatch } from 'react';
import { formatAddress, parseScanInput } from './memoryUtils';
import type { MemoryLabAction, MemoryLabState, SavedAddressEntry } from './types';

interface SavedAddressesListProps {
  state: MemoryLabState;
  dispatch: Dispatch<MemoryLabAction>;
}

export function SavedAddressesList({ state, dispatch }: SavedAddressesListProps) {
  return (
    <div className="border-t border-[#28374f] p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h3 className="text-xs font-semibold text-[var(--text-main)]">
          Daftar Tersimpan ({state.savedAddresses.length})
        </h3>
        <span className="text-[11px] text-[#869bb8]">
          Reset Scan tidak menghapus daftar ini
        </span>
      </div>

      {state.savedAddresses.length === 0 ? (
        <div className="rounded-sm border border-dashed border-[#26354d] bg-[#0e1624] px-3 py-4 text-center text-xs text-[#7c91ae]">
          Klik alamat di hasil scan untuk mengedit nilai atau mengaktifkan Freeze.
        </div>
      ) : (
        <div className="space-y-1.5">
          {state.savedAddresses.map((entry) => (
            <SavedAddressRow
              key={entry.index}
              entry={entry}
              currentValue={state.memory[entry.index]}
              isChanged={state.lastChangedIndices.includes(entry.index)}
              isFreezeRewritten={state.lastFreezeRewrittenIndices.includes(entry.index)}
              actionSeq={state.actionSeq}
              dispatch={dispatch}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function SavedAddressRow({
  entry,
  currentValue,
  isChanged,
  isFreezeRewritten,
  actionSeq,
  dispatch,
}: {
  entry: SavedAddressEntry;
  currentValue: number;
  isChanged: boolean;
  isFreezeRewritten: boolean;
  actionSeq: number;
  dispatch: Dispatch<MemoryLabAction>;
}) {
  const [editDraft, setEditDraft] = useState(String(currentValue));
  const [isEditing, setIsEditing] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  const addr = formatAddress(entry.index);

  const openEditor = () => {
    setEditDraft(String(currentValue));
    setEditError(null);
    setIsEditing(true);
  };

  const applyEdit = () => {
    const parsed = parseScanInput(editDraft);
    if (!parsed.valid) {
      setEditError(parsed.error);
      return;
    }
    setEditError(null);
    setIsEditing(false);
    dispatch({ type: 'EDIT_SAVED_VALUE', index: entry.index, value: parsed.value });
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
        <div className="flex items-center gap-3">
          <span className="font-mono font-medium text-[var(--text-main)]">
            {addr}
          </span>
          <span
            key={`saved-${entry.index}-${actionSeq}`}
            className={`rounded-sm px-1.5 py-0.5 font-mono text-sm font-semibold tabular-nums ${
              isFreezeRewritten
                ? 'anim-freeze-rewrite'
                : isChanged
                  ? 'anim-value-changed'
                  : 'text-[var(--text-main)]'
            }`}
          >
            {currentValue}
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
              onClick={openEditor}
              className="min-h-11 sm:min-h-9 rounded-sm border border-[#334968] bg-[#18263b] px-3 py-1.5 sm:px-2.5 sm:py-1 text-xs font-medium text-[var(--text-main)] hover:bg-[#213450]"
            >
              Edit Value
            </button>
          )}

          <button
            type="button"
            aria-pressed={entry.frozen}
            onClick={() => dispatch({ type: 'TOGGLE_FREEZE', index: entry.index })}
            className={`inline-flex min-h-11 sm:min-h-9 items-center gap-1.5 rounded-sm border px-3 py-1.5 sm:px-2.5 sm:py-1 text-xs font-medium transition-colors ${
              entry.frozen
                ? 'border-[var(--color-freeze)] bg-[color-mix(in_srgb,var(--color-freeze)_20%,#111e30)] text-[var(--color-freeze)]'
                : 'border-[#334968] bg-[#162234] text-[#b9c8dc] hover:bg-[#1e2f47]'
            }`}
          >
            <LockIcon active={entry.frozen} />
            <span>{entry.frozen ? 'Freeze ON' : 'Freeze'}</span>
          </button>

          <button
            type="button"
            aria-label={`Hapus ${addr} dari daftar tersimpan`}
            onClick={() =>
              dispatch({ type: 'REMOVE_SAVED_ADDRESS', index: entry.index })
            }
            className="min-h-11 sm:min-h-9 rounded-sm border border-[#2c3b52] bg-[#131d2c] px-2.5 py-1.5 sm:px-2 sm:py-1 text-xs text-[#8ea2bf] hover:border-[var(--color-danger)] hover:text-[var(--color-danger)]"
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
            <label htmlFor={`edit-val-${entry.index}`} className="sr-only">
              Nilai baru untuk {addr}
            </label>
            <input
              id={`edit-val-${entry.index}`}
              type="text"
              inputMode="numeric"
              autoFocus
              value={editDraft}
              onChange={(e) => {
                setEditDraft(e.target.value);
                if (editError) setEditError(null);
              }}
              className="min-h-11 sm:min-h-9 w-36 flex-1 rounded-sm border border-[#3a5275] bg-[#0a111c] px-2.5 py-1 font-mono text-xs text-[var(--text-main)] focus:border-[var(--color-changed)] focus:outline-none sm:flex-none"
            />
            <button
              type="submit"
              className="min-h-11 sm:min-h-9 rounded-sm border border-[color-mix(in_srgb,var(--color-changed)_60%,transparent)] bg-[color-mix(in_srgb,var(--color-changed)_18%,#162234)] px-3 py-1 text-xs font-semibold text-[var(--color-changed)] hover:bg-[color-mix(in_srgb,var(--color-changed)_28%,#162234)]"
            >
              Simpan
            </button>
            <button
              type="button"
              onClick={() => {
                setIsEditing(false);
                setEditError(null);
              }}
              className="min-h-11 sm:min-h-9 rounded-sm border border-[#2c3b52] bg-[#152031] px-2.5 py-1 text-xs text-[#9eb2ce] hover:bg-[#1c2b42]"
            >
              Batal
            </button>
          </div>
          {editError && (
            <p role="alert" className="mt-1.5 text-[11px] text-[var(--color-danger)]">
              {editError}
            </p>
          )}
        </form>
      )}
    </div>
  );
}

function LockIcon({ active }: { active: boolean }) {
  return (
    <svg
      className="h-3.5 w-3.5"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
    >
      <rect
        x="3.5"
        y="7"
        width="9"
        height="6.5"
        rx="1"
        stroke="currentColor"
        strokeWidth="1.4"
        fill={active ? 'currentColor' : 'none'}
        fillOpacity={active ? 0.2 : 0}
      />
      <path
        d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  );
}
