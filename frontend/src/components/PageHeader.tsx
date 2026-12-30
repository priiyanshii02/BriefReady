export function PageHeader() {
  return (
    <header className="border-b border-slate-200/80 bg-white">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <a
          aria-label="BriefReady home"
          className="inline-flex items-center gap-3 rounded-md text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-indigo-600"
          href="/"
        >
          <span className="flex size-9 items-center justify-center rounded-xl bg-indigo-600 text-lg font-semibold text-white shadow-sm shadow-indigo-200">
            B
          </span>
          <span className="text-base font-semibold tracking-tight">BriefReady</span>
        </a>

        <span className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-600">
          <span className="size-1.5 rounded-full bg-amber-400" aria-hidden="true" />
          MVP preview
        </span>
      </div>
    </header>
  )
}
