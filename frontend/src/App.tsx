import { PageHeader } from './components/PageHeader'
import { ClientRequestForm } from './components/ClientRequestForm'

function App() {
  return (
    <div className="min-h-screen bg-slate-50">
      <PageHeader />

      <main className="mx-auto max-w-7xl px-4 pb-16 pt-12 sm:px-6 sm:pt-16 lg:px-8">
        <section className="mx-auto max-w-7xl">
          <div className="mb-8 text-center sm:mb-10">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-indigo-100 bg-white px-3 py-1.5 text-xs font-medium text-indigo-700 shadow-sm">
              <span className="size-1.5 rounded-full bg-indigo-500" aria-hidden="true" />
              Client project intake
            </div>
            <h1 className="text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl">
              BriefReady – Client Request Analyser
            </h1>
            <p className="mx-auto mt-4 max-w-2xl text-base leading-7 text-slate-600 sm:text-lg">
              Turn unclear client requests into structured, actionable project briefs.
            </p>
          </div>

          <ol className="mx-auto mb-8 grid max-w-3xl gap-3 sm:grid-cols-3">
            {[
              ['1. Paste', 'Drop in the client’s message as it is.'],
              ['2. Review', 'See what is confirmed, unclear or missing.'],
              ['3. Ask', 'Copy the questions and send them.'],
            ].map(([title, text]) => (
              <li className="rounded-xl border border-slate-200 bg-white p-4" key={title}>
                <p className="text-sm font-semibold text-slate-900">{title}</p>
                <p className="mt-1 text-sm text-slate-600">{text}</p>
              </li>
            ))}
          </ol>

          <ClientRequestForm />

          <p className="mt-6 text-center text-xs leading-5 text-slate-500">
            Analysis requests are sent to the configured BriefReady API. Your request,
            analysis, brief and checklist are saved only in this browser when storage is
            available, are not synced across devices, and can be removed with Clear saved workspace.
          </p>
        </section>
      </main>
    </div>
  )
}

export default App
