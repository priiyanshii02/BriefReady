import { useState } from 'react'
import { generateClientQuestions } from '../services/clientQuestions'
import type { DecisionId, ProjectDecision } from '../types/decisionChecklist'
import type { AnalysisResponse } from '../types/analysis'
import type { ProjectBrief, ProjectBriefSection } from '../types/projectBrief'
import { AnalysisSummary } from './AnalysisSummary'
import { AnalysisResults } from './AnalysisResults'
import { ClientQuestions } from './ClientQuestions'
import { DecisionChecklist } from './DecisionChecklist'
import { EditableBrief } from './EditableBrief'

const tabs = ['Findings', 'Brief', 'Checklist', 'Questions'] as const

type ReviewWorkspaceProps = {
  response: AnalysisResponse
  brief: ProjectBrief
  decisions: ProjectDecision[]
  onBriefChange: (section: ProjectBriefSection, value: string) => void
  onResolutionChange: (decisionId: DecisionId, isResolved: boolean) => void
}

export function ReviewWorkspace({
  response,
  brief,
  decisions,
  onBriefChange,
  onResolutionChange,
}: ReviewWorkspaceProps) {
  const questions = generateClientQuestions(decisions, response)
  const [activeTab, setActiveTab] = useState<(typeof tabs)[number]>('Findings')

  return (
    <section aria-label="Review workspace" className="mt-8 space-y-6">
      <AnalysisSummary analysisPoints={response.analysisPoints} />

      <nav
        aria-label="Review sections"
        className="sticky top-0 z-10 flex gap-1 overflow-x-auto rounded-xl border border-slate-200 bg-white p-1 shadow-sm"
      >
        {tabs.map((tab) => (
          <button
            aria-pressed={activeTab === tab}
            className={`min-h-10 flex-1 rounded-lg px-3 text-sm font-semibold ${
              activeTab === tab ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
            key={tab}
            onClick={() => setActiveTab(tab)}
            type="button"
          >
            {tab}
          </button>
        ))}
      </nav>

      <div className="grid items-start gap-6 lg:grid-cols-2" hidden={activeTab !== 'Findings'}>
        <article
          aria-labelledby="original-request-title"
          className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm shadow-slate-200/60 sm:p-6"
        >
          <header className="border-b border-slate-100 pb-4">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-indigo-600">
              Source material
            </p>
            <h2
              className="mt-2 text-xl font-semibold tracking-tight text-slate-950"
              id="original-request-title"
            >
              Original client request
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Read-only source used for this analysis.
            </p>
          </header>

          <div
            aria-label="Original client request text"
            className="mt-4 max-h-[70vh] min-h-56 overflow-auto rounded-xl bg-slate-50 px-4 py-3.5 text-sm leading-6 text-slate-700 whitespace-pre-wrap break-words [overflow-wrap:anywhere]"
            role="region"
            tabIndex={0}
          >
            {response.originalRequest}
          </div>
        </article>

        <AnalysisResults response={response} />
      </div>

      <div hidden={activeTab !== 'Brief'}>
        <EditableBrief brief={brief} onChange={onBriefChange} />
      </div>

      <div hidden={activeTab !== 'Checklist'}>
        <DecisionChecklist
          decisions={decisions}
          onResolutionChange={onResolutionChange}
        />
      </div>

      <div hidden={activeTab !== 'Questions'}>
        <ClientQuestions questions={questions} />
      </div>
    </section>
  )
}
