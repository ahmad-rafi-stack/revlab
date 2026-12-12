import type { FreezeLogEntry } from './types';

interface FreezeLogListProps {
  logs: FreezeLogEntry[];
}

export function FreezeLogList({ logs }: FreezeLogListProps) {
  // Show newest first for immediate visibility in the debugger log pane
  const newestFirst = [...logs].reverse();

  return (
    <div className="border-t border-[#28374f] p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h3 className="text-xs font-semibold text-[var(--text-main)]">
          Log Penulisan Memori ({logs.length}/50)
        </h3>
        <span className="text-[11px] text-[#869bb8]">
          Maksimal 50 entri terbaru
        </span>
      </div>

      <div className="max-h-40 overflow-y-auto rounded-sm border border-[#28374f] bg-[#0b121e] p-2 font-mono text-[11px] leading-relaxed">
        {newestFirst.length === 0 ? (
          <p className="font-sans text-xs text-[#6f84a3]">
            Belum ada aktivitas Freeze. Aktifkan Freeze pada alamat tersimpan lalu ubah nilainya.
          </p>
        ) : (
          <ul className="space-y-1">
            {newestFirst.map((log, idx) => (
              <li
                key={log.id}
                className={`flex flex-wrap items-baseline gap-x-1.5 rounded-sm border-l-2 px-2 py-0.5 ${
                  idx === 0
                    ? 'border-[var(--color-freeze)] bg-[color-mix(in_srgb,var(--color-freeze)_10%,transparent)] text-[var(--text-main)]'
                    : 'border-[#2c405c] text-[#9fb3ce]'
                }`}
              >
                <span className="text-[#7c94b6]">[{log.address}]</span>
                <span>
                  {log.source} menulis{' '}
                  <span className="text-[var(--color-changed)]">
                    {log.writtenValue}
                  </span>{' '}
                  → Freeze menulis ulang{' '}
                  <span className="font-semibold text-[var(--color-freeze)]">
                    {log.restoredValue}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
