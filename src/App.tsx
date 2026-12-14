import { useState } from 'react';
import { MemoryScannerModule } from './modules/memory-scanner/MemoryScannerModule';
import { PointerLabModule } from './modules/pointer-lab/PointerLabModule';

type ActiveModule = 'memory-scanner' | 'pointer-lab';

const MODULES: Array<
  | { id: ActiveModule; label: string; enabled: true }
  | { id: string; label: string; enabled: false }
> = [
  { id: 'memory-scanner', label: '1. Memory Scanner', enabled: true },
  { id: 'pointer-lab', label: '2. Pointer', enabled: true },
  { id: 'client-server', label: '3. Client vs Server', enabled: false },
  { id: 'binary-patching', label: '4. Binary Patching', enabled: false },
];

export function App() {
  const [activeModule, setActiveModule] = useState<ActiveModule>('memory-scanner');

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-main)] flex flex-col">
      <header className="border-b border-[#253349] bg-[#121c2b]">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-3 py-3 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-baseline gap-2.5">
            <span className="text-lg font-bold tracking-tight text-[var(--text-main)]">
              revlab
            </span>
            <span className="text-xs text-[#8ea2bf]">
              Reverse Engineering Visual Lab
            </span>
          </div>

          <nav
            aria-label="Navigasi Modul"
            className="flex flex-wrap items-center gap-1.5"
          >
            {MODULES.map((mod) =>
              mod.enabled ? (
                <button
                  key={mod.id}
                  type="button"
                  aria-current={activeModule === mod.id ? 'page' : undefined}
                  onClick={() => setActiveModule(mod.id)}
                  className={`min-h-10 sm:min-h-9 rounded-sm border px-2.5 py-1 text-xs font-medium transition-colors ${
                    activeModule === mod.id
                      ? 'border-[#3a547a] bg-[#1f314a] text-[var(--text-main)]'
                      : 'border-[#25344c] bg-[#141f2f] text-[#9eb2ce] hover:border-[#354c6e] hover:text-[var(--text-main)]'
                  }`}
                >
                  {mod.label}
                </button>
              ) : (
                <span
                  key={mod.id}
                  className="flex min-h-9 items-center gap-1.5 rounded-sm border border-[#223047] bg-[#141f2f] px-2.5 py-1 text-xs text-[#7085a3]"
                >
                  <span>{mod.label}</span>
                  <span className="rounded-sm bg-[#1c293d] px-1 py-0.5 text-[10px] text-[#8ea2bf]">
                    Coming Soon
                  </span>
                </span>
              ),
            )}
          </nav>
        </div>
      </header>

      <main className="flex-1">
        {activeModule === 'memory-scanner' ? (
          <MemoryScannerModule />
        ) : (
          <PointerLabModule />
        )}
      </main>
    </div>
  );
}

export default App;
