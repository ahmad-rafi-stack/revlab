import { useState } from 'react';

const HINTS = [
  {
    question: 'Kenapa hasil First Scan banyak?',
    answer: 'Banyak alamat kebetulan bernilai sama.',
  },
  {
    question: 'Kenapa perlu Next Scan?',
    answer:
      'Ubah nilai di game, lalu saring. Hanya alamat yang ikut berubah sesuai yang bertahan.',
  },
  {
    question: 'Apa itu Freeze?',
    answer:
      'Scanner tidak mengunci memori, hanya menulis ulang nilainya. Di alat asli penulisan ulang terjadi berkala, sehingga game masih sempat mengubah nilai sesaat.',
  },
];

export function HintSection() {
  const [open, setOpen] = useState(false);

  return (
    <div className="border-t border-[#28374f] bg-[#121b2a] px-3 py-2.5">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className="flex min-h-11 sm:min-h-9 w-full items-center justify-between gap-2 text-left text-xs font-medium text-[#b5c7df] hover:text-[var(--text-main)]"
      >
        <span className="flex items-center gap-2">
          <svg
            className="h-3.5 w-3.5 text-[var(--color-changed)]"
            viewBox="0 0 16 16"
            fill="none"
            aria-hidden="true"
          >
            <circle cx="8" cy="8" r="6" stroke="currentColor" strokeWidth="1.4" />
            <path
              d="M6.8 6.3a1.3 1.3 0 0 1 2.4.7c0 .9-1.2 1.1-1.2 2M8 11.5v.3"
              stroke="currentColor"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
          </svg>
          <span>Petunjuk Konsep (Hint)</span>
        </span>
        <span className="text-[11px] text-[#8499b8]">
          {open ? 'Tutup' : 'Buka 3 hint'}
        </span>
      </button>

      {open && (
        <dl className="mt-2.5 space-y-2 border-t border-[#223046] pt-2.5 text-xs">
          {HINTS.map((hint) => (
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
  );
}
