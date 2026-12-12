import { MemoryScannerModule } from './modules/memory-scanner/MemoryScannerModule';

const MODULES = [
  { id: 'memory-scanner', label: '1. Memory Scanner', active: true },
  { id: 'pointer', label: '2. Pointer', comingSoon: true },
  { id: 'client-server', label: '3. Client vs Server', comingSoon: true },
  { id: 'binary-patching', label: '4. Binary Patching', comingSoon: true },
];

export function App() {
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
              mod.active ? (
                <span
                  key={mod.id}
                  aria-current="page"
                  className="rounded-sm border border-[#3a547a] bg-[#1f314a] px-2.5 py-1 text-xs font-medium text-[var(--text-main)]"
                >
                  {mod.label}
                </span>
              ) : (
                <span
                  key={mod.id}
                  className="flex items-center gap-1.5 rounded-sm border border-[#223047] bg-[#141f2f] px-2.5 py-1 text-xs text-[#7085a3]"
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
        <MemoryScannerModule />
      </main>
    </div>
  );
}

export default App;
