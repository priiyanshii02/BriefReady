import type { DecisionCategory, DecisionId, ProjectDecision } from '../types/decisionChecklist'

type DecisionChecklistProps = {
  decisions: ProjectDecision[]
  onResolutionChange: (decisionId: DecisionId, isResolved: boolean) => void
}

const decisionCategories: DecisionCategory[] = [
  'Pages and screens',
  'Features',
  'Content',
  'Deadline',
  'Budget',
  'Definition of done',
]

export function DecisionChecklist({
  decisions,
  onResolutionChange,
}: DecisionChecklistProps) {
  const resolvedCount = decisions.filter(
    (decision) => decision.resolutionStatus === 'resolved',
  ).length
  const outstandingCount = decisions.length - resolvedCount
  const allResolved = decisions.length > 0 && outstandingCount === 0

  return (
    <section
      aria-labelledby="decision-checklist-title"
      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm shadow-slate-200/60 sm:p-8"
    >
      <header className="mb-6 border-b border-slate-100 pb-5">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-indigo-600">
          Project planning
        </p>
        <h2
          className="mt-2 text-2xl font-semibold tracking-tight text-slate-950"
          id="decision-checklist-title"
        >
          Project decision checklist
        </h2>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">
          Track the key project decisions that need agreement before work begins.
          Mark an item resolved only when the decision has been confirmed.
        </p>
      </header>

      <div
        aria-label="Checklist progress"
        className="mb-6 grid gap-3 sm:grid-cols-2"
      >
        <p className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-sm font-medium text-emerald-800">
          Resolved: <span className="font-semibold">{resolvedCount}</span>
        </p>
        <p className="rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-sm font-medium text-amber-800">
          Outstanding: <span className="font-semibold">{outstandingCount}</span>
        </p>
      </div>

      <div className="grid min-w-0 gap-4 lg:grid-cols-2">
        {decisionCategories.map((category) => {
          const categoryDecisions = decisions.filter(
            (decision) => decision.category === category,
          )

          return (
            <section
              aria-labelledby={`decision-category-${category.toLowerCase().replaceAll(' ', '-')}`}
              className="min-w-0 rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5"
              key={category}
            >
              <h3
                className="text-base font-semibold tracking-tight text-slate-900"
                id={`decision-category-${category.toLowerCase().replaceAll(' ', '-')}`}
              >
                {category}
              </h3>

              <div className="mt-4 space-y-4">
                {categoryDecisions.map((decision) => {
                  const checkboxId = `decision-${decision.id}`
                  const descriptionId = `${checkboxId}-description`
                  const statusId = `${checkboxId}-status`

                  return (
                    <article
                      className="min-w-0 rounded-lg border border-slate-200 bg-white p-4"
                      key={decision.id}
                    >
                      <div className="flex items-start gap-3">
                        <input
                          aria-describedby={`${descriptionId} ${statusId}`}
                          checked={decision.resolutionStatus === 'resolved'}
                          className="mt-1 size-4 shrink-0 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                          id={checkboxId}
                          onChange={(event) =>
                            onResolutionChange(decision.id, event.currentTarget.checked)
                          }
                          type="checkbox"
                        />
                        <div className="min-w-0 flex-1">
                          <label
                            className="cursor-pointer text-sm font-semibold text-slate-900"
                            htmlFor={checkboxId}
                          >
                            {decision.title}
                          </label>
                          <p
                            className="mt-1 text-sm leading-6 text-slate-600"
                            id={descriptionId}
                          >
                            {decision.description}
                          </p>
                          <p
                            className={`mt-2 inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
                              decision.resolutionStatus === 'resolved'
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-amber-50 text-amber-800'
                            }`}
                            id={statusId}
                          >
                            {decision.resolutionStatus === 'resolved'
                              ? 'Resolved'
                              : 'To be confirmed'}
                          </p>
                        </div>
                      </div>

                      {decision.supportingEvidence.length > 0 && (
                        <details className="mt-4 space-y-3 border-t border-slate-100 pt-3">
                          <summary className="cursor-pointer text-xs font-semibold uppercase tracking-wide text-slate-500">
                            Show evidence
                          </summary>
                          {decision.supportingEvidence.map((evidence, index) => {
                            const showQuote = evidence.quote !== null
                              && decision.supportingEvidence.findIndex(
                                (candidate) => candidate.quote === evidence.quote,
                              ) === index
                            const evidenceKey = evidence.findingId
                              ?? `source-${evidence.quote ?? evidence.findingDescription}`

                            return (
                              <div className="min-w-0" key={`${evidence.source}-${evidenceKey}`}>
                                {evidence.source === 'analysis-finding' && (
                                  <p className="text-xs leading-5 text-slate-500">
                                    {evidence.findingDescription}
                                    {evidence.analysisStatus
                                      ? ` — ${evidence.analysisStatus} finding`
                                      : ''}
                                  </p>
                                )}
                                {showQuote && evidence.quote !== null && (
                                  <blockquote className="mt-1 whitespace-pre-wrap break-words rounded-r-md border-l-2 border-indigo-300 bg-slate-50 px-3 py-2 text-xs leading-5 text-slate-600 [overflow-wrap:anywhere]">
                                    {evidence.quote}
                                  </blockquote>
                                )}
                              </div>
                            )
                          })}
                        </details>
                      )}
                    </article>
                  )
                })}
              </div>
            </section>
          )
        })}
      </div>

      {allResolved && (
        <p
          aria-live="polite"
          className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800"
          role="status"
        >
          All project decisions on this checklist are marked resolved.
        </p>
      )}
    </section>
  )
}
