import type { MissionState } from './types';

interface MissionBoxProps {
  missions: MissionState;
}

export function MissionBox({ missions }: MissionBoxProps) {
  const allComplete = missions.mission1Completed && missions.mission2Completed;

  return (
    <section
      aria-label="Kotak Misi"
      className="rounded-sm border border-[#2a3a54] bg-[#131d2d] px-4 py-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-sm font-semibold text-[var(--text-main)]">
          Misi Lab: Dasar Scan &amp; Modifikasi Memori
        </h1>
        {allComplete && (
          <span className="inline-flex items-center gap-1.5 rounded-sm border border-[#4ca978]/60 bg-[#183428] px-2.5 py-0.5 text-xs font-semibold text-[#8be0b1]">
            <CheckIcon />
            Mission Complete
          </span>
        )}
      </div>

      <div className="mt-2.5 grid grid-cols-1 gap-2 md:grid-cols-2">
        <MissionItem
          number={1}
          title="Ubah Coins"
          description="Temukan alamat Coins, lalu ubah lewat Edit Value menjadi minimal 9999."
          completed={missions.mission1Completed}
        />
        <MissionItem
          number={2}
          title="Tahan Serangan"
          description="Temukan alamat HP, aktifkan Freeze, lalu tekan Kena Serangan (HP > 0)."
          completed={missions.mission2Completed}
        />
      </div>
    </section>
  );
}

function MissionItem({
  number,
  title,
  description,
  completed,
}: {
  number: number;
  title: string;
  description: string;
  completed: boolean;
}) {
  return (
    <div
      className={`flex items-start gap-2.5 rounded-sm border px-3 py-2 text-xs ${
        completed
          ? 'border-[#3d7c5c] bg-[#152a22]'
          : 'border-[#26354d] bg-[#101927]'
      }`}
    >
      <span
        className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-sm border text-[11px] font-semibold ${
          completed
            ? 'border-[#4ca978] bg-[#214536] text-[#8be0b1]'
            : 'border-[#344866] bg-[#172336] text-[#9eb2ce]'
        }`}
      >
        {completed ? <CheckIcon /> : number}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <span className="font-semibold text-[var(--text-main)]">{title}</span>
          {completed && (
            <span className="text-[11px] font-semibold text-[#8be0b1]">
              Mission Complete
            </span>
          )}
        </div>
        <p className="mt-0.5 leading-relaxed text-[#9bb0cc]">{description}</p>
      </div>
    </div>
  );
}

function CheckIcon() {
  return (
    <svg
      className="h-3.5 w-3.5"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M3.5 8.5L6.5 11.5L12.5 4.5"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
