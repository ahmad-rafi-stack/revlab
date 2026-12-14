import { formatAddress, formatHexValue } from './pointerUtils';
import { BASE_POINTER_INDEX, MEMORY_SIZE, type PointerLabState } from './types';

interface PointerVisualizerProps {
  state: PointerLabState;
}

export function PointerVisualizer({ state }: PointerVisualizerProps) {
  const { layout, previousBlockStartIndex, restartCount, memory } = state;
  const blockStart = layout.blockStartIndex;
  const basePtrVal = memory[BASE_POINTER_INDEX];

  // SVG coordinate space: width 360, height 108
  const trackLeft = 14;
  const trackWidth = 332;
  const slotWidth = trackWidth / MEMORY_SIZE;

  const baseCenterX = trackLeft + slotWidth * 0.5;
  const blockX = trackLeft + blockStart * slotWidth;
  const blockW = slotWidth * 3;
  const blockCenterX = blockX + blockW / 2;

  const prevBlockX =
    previousBlockStartIndex !== null
      ? trackLeft + previousBlockStartIndex * slotWidth
      : null;

  const trackY = 66;
  const trackH = 18;
  const midX = (baseCenterX + blockCenterX) / 2;
  const arcY = 18;

  return (
    <section
      aria-label="Visualisasi Base Pointer ke Blok Data"
      className="rounded-sm border border-[#2a3a54] bg-[var(--bg-surface)] p-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xs font-semibold text-[var(--text-main)]">
          Peta Pointer RAM (80 slot)
        </h2>
        <span className="font-mono text-[11px] text-[var(--color-freeze)]">
          [{formatAddress(BASE_POINTER_INDEX)}] → {formatHexValue(basePtrVal)}
        </span>
      </div>

      <div className="mt-2 rounded-sm border border-[#24344c] bg-[#0e1624] p-2">
        <svg
          viewBox="0 0 360 108"
          className="h-auto w-full"
          role="img"
          aria-label={`Panah dari base pointer ${formatAddress(BASE_POINTER_INDEX)} menuju blok data di ${formatAddress(blockStart)}`}
        >
          <defs>
            <marker
              id="ptr-arrowhead"
              markerWidth="7"
              markerHeight="7"
              refX="5.5"
              refY="3.5"
              orient="auto"
            >
              <polygon points="0 0, 7 3.5, 0 7" fill="var(--color-freeze)" />
            </marker>
          </defs>

          {/* Curved arrow from base pointer to current player block */}
          <path
            d={`M ${baseCenterX} ${trackY - 2} Q ${midX} ${arcY} ${blockCenterX} ${trackY - 4}`}
            fill="none"
            stroke="var(--color-freeze)"
            strokeWidth="2"
            markerEnd="url(#ptr-arrowhead)"
            className="transition-all duration-300"
          />

          {/* Label on arc */}
          <text
            x={Math.max(46, Math.min(314, midX))}
            y={arcY + 12}
            textAnchor="middle"
            fill="#9cb5d4"
            fontSize="9.5"
            fontFamily="IBM Plex Mono, monospace"
          >
            {restartCount > 0 ? `Restart #${restartCount}` : 'Base Pointer'}
          </text>

          {/* Full RAM bar background */}
          <rect
            x={trackLeft}
            y={trackY}
            width={trackWidth}
            height={trackH}
            rx="2"
            fill="#152236"
            stroke="#2b3d59"
            strokeWidth="1"
          />

          {/* Previous block ghost marker after Restart */}
          {prevBlockX !== null && (
            <g>
              <rect
                x={prevBlockX}
                y={trackY + 1}
                width={blockW}
                height={trackH - 2}
                fill="none"
                stroke="var(--color-danger)"
                strokeWidth="1.2"
                strokeDasharray="2 2"
              />
              <text
                x={Math.min(330, Math.max(30, prevBlockX + blockW / 2))}
                y={trackY + trackH + 14}
                textAnchor="middle"
                fill="var(--color-danger)"
                fontSize="8.5"
                fontFamily="IBM Plex Sans, sans-serif"
              >
                Blok lama
              </text>
            </g>
          )}

          {/* Base pointer slot (index 0) */}
          <rect
            x={trackLeft + 0.5}
            y={trackY + 1}
            width={Math.max(4, slotWidth)}
            height={trackH - 2}
            fill="var(--color-freeze)"
          />

          {/* Active player data block (3 contiguous slots) */}
          <rect
            x={blockX}
            y={trackY + 1}
            width={blockW}
            height={trackH - 2}
            fill="var(--color-changed)"
            className="transition-all duration-300"
          />

          {/* Start / End RAM labels */}
          <text
            x={trackLeft}
            y={trackY + trackH + 14}
            fill="#7b91b0"
            fontSize="8.5"
            fontFamily="IBM Plex Mono, monospace"
          >
            0x004A1F00
          </text>
          <text
            x={trackLeft + trackWidth}
            y={trackY + trackH + 14}
            textAnchor="end"
            fill="#7b91b0"
            fontSize="8.5"
            fontFamily="IBM Plex Mono, monospace"
          >
            0x004A203C
          </text>
        </svg>

        <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 border-t border-[#1e2c42] pt-2 text-[11px] text-[#9cb0cc]">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-2.5 w-2.5 rounded-xs bg-[var(--color-freeze)]" />
              Base Pointer (read-only)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-2.5 w-2.5 rounded-xs bg-[var(--color-changed)]" />
              Blok Pemain (+0x0, +0x4, +0x8)
            </span>
          </div>
          <span className="font-mono text-[#c8d5e6]">
            Blok: {formatAddress(blockStart)}
          </span>
        </div>
      </div>
    </section>
  );
}
