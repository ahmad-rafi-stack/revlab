export function App() {
  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 flex flex-col">
      <header className="border-b border-zinc-800 bg-zinc-900/70 px-4 py-3">
        <div className="mx-auto flex max-w-6xl items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="font-mono text-lg font-bold text-emerald-400">revlab</span>
            <span className="text-xs text-zinc-400">Reverse Engineering Visual Lab</span>
          </div>
          <span className="rounded border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-xs text-emerald-300">
            Tahap 1: Setup OK
          </span>
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-6xl flex-1 items-center justify-center p-6">
        <div className="rounded-lg border border-zinc-800 bg-zinc-900/50 p-6 text-center">
          <p className="font-mono text-sm text-emerald-400">&gt; environment initialized</p>
          <p className="mt-2 text-sm text-zinc-400">
            Vite + React + TypeScript + Tailwind CSS v4 + Vitest siap digunakan.
          </p>
        </div>
      </main>
    </div>
  );
}

export default App;
