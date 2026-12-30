import type {
  AnalysisPoint,
  AnalysisResponse,
} from '../types/analysis'
import type {
  DecisionEvidenceReference,
  DecisionId,
  DecisionResolutionStatus,
  ProjectDecision,
} from '../types/decisionChecklist'

type DecisionDefinition = Pick<ProjectDecision, 'id' | 'category' | 'title' | 'description'>

const decisionDefinitions: DecisionDefinition[] = [
  {
    id: 'pages-and-screens',
    category: 'Pages and screens',
    title: 'Pages and screens',
    description: 'Confirm the complete list of pages and screens in scope.',
  },
  {
    id: 'feature-scope',
    category: 'Features',
    title: 'Feature scope',
    description: 'Confirm which features are required for the initial release.',
  },
  {
    id: 'content-requirements',
    category: 'Content',
    title: 'Content and assets',
    description: 'Confirm the required content and assets and who will provide them.',
  },
  {
    id: 'delivery-deadline',
    category: 'Deadline',
    title: 'Delivery deadline',
    description: 'Confirm the agreed delivery deadline.',
  },
  {
    id: 'approved-budget',
    category: 'Budget',
    title: 'Approved budget',
    description: 'Confirm the approved budget for the project.',
  },
  {
    id: 'definition-of-done',
    category: 'Definition of done',
    title: 'Definition of done',
    description: 'Agree the acceptance criteria for considering the project complete.',
  },
]

const pageScopePattern =
  /\b(?:(?:the\s+)?(?:complete|full|final|all)(?:\s+required)?\s+pages?\s*(?:(?:list|scope)\s*)?(?:is|are|include|includes|:)|(?:the\s+)?(?:required|in-scope|in scope)\s+pages?\s*(?:for\s+(?:the\s+)?project\s*)?(?:are|include|:)|(?:the\s+)?pages?\s+(?:list|scope)\s*(?:is|are|:)|pages?\s*:\s*\S|(?:complete|full|final)\s+list\s+of\s+pages?\s*(?:is|are|:))/i

const featureScopePattern =
  /\b(?:(?:the\s+)?(?:complete|full|final|all)(?:\s+required)?\s+features?\s*(?:(?:list|scope)\s*)?(?:is|are|include|includes|:)|(?:the\s+)?(?:required|in-scope|in scope)\s+features?\s*(?:for\s+(?:the\s+)?(?:initial\s+)?release\s*)?(?:are|include|:)|(?:the\s+)?feature\s+scope\s*(?:is|:)|features?\s*:\s*\S|(?:complete|full|final)\s+list\s+of\s+features?\s*(?:is|are|:))/i

const contentScopePattern =
  /\b(?:(?:all|complete|final)\s+(?:required\s+)?(?:content|copy|text|assets?|images?)\b|(?:content|asset)\s+(?:requirements?|inventory|list)\s*(?:is|are|:))/i

const contentOwnerPattern =
  /\b(?:client|customer|we|team|development team|developer|third[- ]party(?: provider)?)\b.{0,100}\b(?:will\s+(?:provide|supply|create|write|deliver|manage|own)|(?:is|are)\s+responsible\s+for|provides?|supplies?|creates?|writes?|delivers?|manages?|owns?)\b/i

const budgetAmountPattern =
  /(?:(?:[$€£₹]|\bRs\.?|\bINR)\s?\d(?:[\d,.]*\d)?(?:\s?(?:k|m|lakhs?|crores?)\b)?|\b\d[\d,.]*\s?(?:USD|EUR|GBP|INR|dollars?|euros?|pounds?|rupees?|lakhs?|crores?)\b)/i

const approvedBudgetPattern =
  /\b(?:approved|agreed|confirmed|final|fixed)\s+(?:project\s+)?budget\b|\bbudget\s+(?:has\s+been\s+)?(?:approved|agreed|confirmed|set|fixed)\b/i

const deliveryCommitmentPattern =
  /\b(?:deliver(?:y|ed)?|deadline|due\s+date|launch(?:\s+date)?|go[- ]live(?:\s+date)?|ship(?:ped|ment)?|release(?:\s+date)?|project\s+completion)\b|\b(?:project|application|app|website|work)\s+(?:will|should|must|has\s+to)\s+be\s+completed?\b/i

const milestonePattern =
  /\b(?:milestones?|phase\s+\d+|sprint\s+\d+|design review|prototype review|user testing|UAT|testing phase)\b/i

const completeCalendarDatePattern =
  /\b(?:\d{4}-\d{1,2}-\d{1,2}|\d{1,2}[/-]\d{1,2}[/-]\d{4}|\d{1,2}(?:st|nd|rd|th)?\s+(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{4}|(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{1,2}(?:st|nd|rd|th)?,?\s+\d{4})\b/i

const completeCalendarDateGlobalPattern = new RegExp(
  completeCalendarDatePattern.source,
  'gi',
)

const ambiguousLanguagePattern =
  /(?<!\d(?:st|nd|rd|th)?\s)\bmay\b(?!\s+\d)|\b(?:maybe|might|could|possibly|perhaps|consider|optional|if possible|not sure|unsure|tbd|to be determined|to be confirmed|yet to be decided|not yet decided|(?:still\s+)?need(?:s)?\s+(?:to\s+be\s+)?(?:confirmed|decided|determined|defined|agreed|approved|confirmation)|not\s+yet\s+(?:confirmed|decided|determined|defined|agreed|approved)|tentative|subject to approval)\b|\?/i

const definitionOfDonePattern =
  /\b(?:acceptance criteria|success criteria|definition of done)\s*(?:(?:are|is|include|includes)\s*)?(?::\s*)?\S.{3,}|\b(?:considered complete|done)\s+(?:when|once|if)\s+\S.{3,}/i

export function containsAmbiguousLanguage(text: string): boolean {
  return ambiguousLanguagePattern.test(text)
}

export function generateDecisionChecklist(response: AnalysisResponse): ProjectDecision[] {
  const sentences = splitSentences(response.originalRequest)
  const clearPageScope = getClearEvidence(sentences, pageScopePattern)
  const clearFeatureScope = getClearEvidence(sentences, featureScopePattern)
  const clearContentScope = sentences.filter((sentence) =>
    contentScopePattern.test(sentence)
    && contentOwnerPattern.test(sentence)
    && !ambiguousLanguagePattern.test(sentence),
  )
  const delivery = getDeliveryEvidence(sentences, response.analysisPoints)
  const approvedBudgetSentences = uniqueSentences(sentences.filter((sentence) =>
    approvedBudgetPattern.test(sentence)
    && budgetAmountPattern.test(sentence)
    && !ambiguousLanguagePattern.test(sentence),
  ))
  const definitionEvidence = getClearEvidence(sentences, definitionOfDonePattern)
  const unresolvedMilestoneSentences = sentences.filter((sentence) =>
    milestonePattern.test(sentence)
    && (!completeCalendarDatePattern.test(sentence) || ambiguousLanguagePattern.test(sentence)),
  )

  const statusById: Record<DecisionId, DecisionResolutionStatus> = {
    'pages-and-screens': getResolutionStatus(clearPageScope.length === 1),
    'feature-scope': getResolutionStatus(clearFeatureScope.length === 1),
    'content-requirements': getResolutionStatus(clearContentScope.length === 1),
    'delivery-deadline': getResolutionStatus(delivery.isResolved),
    'deadline-milestones': 'unresolved',
    // A second, different amount anywhere in a budget sentence means it is not settled.
    'approved-budget': getResolutionStatus(
      approvedBudgetSentences.length === 1
      && new Set(sentences
        .filter((sentence) => /\bbudget\b/i.test(sentence))
        .flatMap(extractBudgetAmountMentions)
        .map((amount) => amount.toLowerCase().replace(/\s+/g, ''))).size === 1,
    ),
    'definition-of-done': getResolutionStatus(definitionEvidence.length === 1),
  }

  const milestoneDefinition: DecisionDefinition = {
    id: 'deadline-milestones',
    category: 'Deadline',
    title: 'Additional milestone dates',
    description: 'Confirm dates for the separately mentioned project milestones.',
  }

  const definitions = unresolvedMilestoneSentences.length > 0
    ? [...decisionDefinitions.slice(0, 4), milestoneDefinition, ...decisionDefinitions.slice(4)]
    : decisionDefinitions

  return definitions.map((definition) => {
    const initialResolutionStatus = statusById[definition.id]

    return {
      ...definition,
      initialResolutionStatus,
      resolutionStatus: initialResolutionStatus,
      supportingEvidence: getSupportingEvidence(
        definition.id,
        response.analysisPoints,
        {
          clearPageScope,
          clearFeatureScope,
          clearContentScope,
          deliverySentences: delivery.sentences,
          budgetSentences: approvedBudgetSentences,
          definitionEvidence,
          unresolvedMilestoneSentences,
        },
      ),
    }
  })
}

function getResolutionStatus(isResolved: boolean): DecisionResolutionStatus {
  return isResolved ? 'resolved' : 'unresolved'
}

function splitSentences(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+|[\r\n]+/)
    .map((sentence) => sentence.trim())
    .filter(Boolean)
}

function getClearEvidence(sentences: string[], pattern: RegExp): string[] {
  return uniqueSentences(sentences.filter((sentence) =>
    pattern.test(sentence) && !ambiguousLanguagePattern.test(sentence),
  ))
}

function getDeliveryEvidence(
  sentences: string[],
  analysisPoints: AnalysisPoint[],
): { sentences: string[]; isResolved: boolean } {
  const commitmentSentences = sentences.filter((sentence) =>
    deliveryCommitmentPattern.test(sentence),
  )
  const datesBySentence = commitmentSentences.map((sentence) => ({
    sentence,
    dates: extractDeliveryDateMentions(sentence),
  }))
  const datedCommitments = datesBySentence.filter((item) => item.dates.length > 0)
  const normalizedDates = new Set(
    datedCommitments.flatMap((item) =>
      item.dates.map(normalizeCalendarDate),
    ),
  )
  const hasUnconfirmedDate = datedCommitments.some(({ sentence, dates }) =>
    ambiguousLanguagePattern.test(sentence)
    || dates.some((date) =>
      !analysisPoints.some((point) =>
        point.category === 'Dates'
        && point.status === 'Confirmed'
        && point.evidenceQuote !== null
        && point.evidenceQuote.includes(date),
      ),
    ),
  )
  const hasUndatedCommitment = datesBySentence.some(({ sentence, dates }) =>
    dates.length === 0 && !milestonePattern.test(sentence),
  )

  return {
    sentences: commitmentSentences,
    isResolved: datedCommitments.length > 0
      && normalizedDates.size === 1
      && !hasUnconfirmedDate
      && !hasUndatedCommitment,
  }
}

export function extractCompleteDateMentions(text: string): string[] {
  return [...text.matchAll(completeCalendarDateGlobalPattern)]
    .map((match) => match[0])
}

export function extractDeliveryDateMentions(text: string): string[] {
  const dateSource = completeCalendarDatePattern.source
  const deliveryDatePatterns = [
    new RegExp(
      `\\b(?:delivery(?:\\s+(?:deadline|date))?|deadline|due\\s+date|launch(?:\\s+date)?|go[- ]live(?:\\s+date)?|release(?:\\s+date)?)\\b[^.!?\\r\\n]{0,50}?(${dateSource})`,
      'gi',
    ),
    new RegExp(
      `\\b(?:deliver(?:y|ed)?|ship(?:ped)?|go[- ]live)\\b[^.!?\\r\\n]{0,50}?(?:by|on|for|:)\\s*(${dateSource})`,
      'gi',
    ),
    new RegExp(
      `\\b(?:project|application|app|website|work)\\s+(?:will|should|must|has\\s+to)\\s+be\\s+completed?\\s+(?:by|on)\\s*(${dateSource})`,
      'gi',
    ),
    new RegExp(
      `(${dateSource})[^.!?\\r\\n]{0,30}\\b(?:delivery\\s+(?:deadline|date)|deadline|launch\\s+date|release\\s+date)\\b`,
      'gi',
    ),
  ]
  const mentions = new Map<string, string>()

  for (const pattern of deliveryDatePatterns) {
    for (const match of text.matchAll(pattern)) {
      const date = match[1]
      mentions.set(normalizeCalendarDate(date), date)
    }
  }

  return [...mentions.values()]
}

export function extractBudgetAmountMentions(text: string): string[] {
  const pattern = new RegExp(budgetAmountPattern.source, 'gi')
  return [...text.matchAll(pattern)].map((match) => match[0])
}

export function normalizeCalendarDate(dateText: string): string {
  const text = dateText.trim().toLowerCase()
  const isoDate = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/)
  if (isoDate) {
    return formatValidatedDate(Number(isoDate[1]), Number(isoDate[2]), Number(isoDate[3]))
      ?? text
  }

  const numericDate = text.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/)
  if (numericDate) {
    return `numeric:${numericDate[1]}/${numericDate[2]}/${numericDate[3]}`
  }

  const dayFirst = text.match(
    /^(\d{1,2})(?:st|nd|rd|th)?\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\w*\s+(\d{4})$/,
  )
  const monthFirst = text.match(
    /^(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\w*\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})$/,
  )
  const monthNames: Record<string, number> = {
    jan: 1,
    feb: 2,
    mar: 3,
    apr: 4,
    may: 5,
    jun: 6,
    jul: 7,
    aug: 8,
    sep: 9,
    oct: 10,
    nov: 11,
    dec: 12,
  }

  if (dayFirst) {
    return formatValidatedDate(
      Number(dayFirst[3]),
      monthNames[dayFirst[2]],
      Number(dayFirst[1]),
    ) ?? text
  }
  if (monthFirst) {
    return formatValidatedDate(
      Number(monthFirst[3]),
      monthNames[monthFirst[1]],
      Number(monthFirst[2]),
    ) ?? text
  }

  return text.replace(/[,\s]+/g, ' ').trim()
}

function formatValidatedDate(year: number, month: number, day: number): string | null {
  const date = new Date(Date.UTC(year, month - 1, day))
  if (
    date.getUTCFullYear() !== year
    || date.getUTCMonth() !== month - 1
    || date.getUTCDate() !== day
  ) {
    return null
  }

  return `${year.toString().padStart(4, '0')}-${month.toString().padStart(2, '0')}-${day.toString().padStart(2, '0')}`
}

function uniqueSentences(sentences: string[]): string[] {
  const seen = new Set<string>()
  return sentences.filter((sentence) => {
    const key = sentence.toLowerCase().replace(/\s+/g, ' ').trim()
    if (seen.has(key)) {
      return false
    }

    seen.add(key)
    return true
  })
}

interface SupportingEvidenceSets {
  clearPageScope: string[]
  clearFeatureScope: string[]
  clearContentScope: string[]
  deliverySentences: string[]
  budgetSentences: string[]
  definitionEvidence: string[]
  unresolvedMilestoneSentences: string[]
}

function getSupportingEvidence(
  decisionId: DecisionId,
  analysisPoints: AnalysisPoint[],
  evidenceSets: SupportingEvidenceSets,
): DecisionEvidenceReference[] {
  const relatedPoints = analysisPoints.filter((point) => {
    switch (decisionId) {
      case 'pages-and-screens':
        return point.category === 'Deliverables' && point.status !== 'Missing'
      case 'feature-scope':
        return point.category === 'Features'
          && !(point.status === 'Confirmed'
            && point.evidenceQuote !== null
            && containsAmbiguousLanguage(point.evidenceQuote))
      case 'content-requirements':
        return point.category === 'Responsibilities'
          || /\b(?:content|copy|text|assets?|images?)\b/i.test(point.description)
      case 'delivery-deadline':
        return point.category === 'Dates'
          && (point.status === 'Missing'
            || point.evidenceQuote === null
            || deliveryCommitmentPattern.test(point.evidenceQuote))
      case 'deadline-milestones':
        return point.category === 'Dates'
          && point.evidenceQuote !== null
          && milestonePattern.test(point.evidenceQuote)
      case 'approved-budget':
        return point.category === 'Constraints'
          && /\bbudget\b/i.test(`${point.description} ${point.evidenceQuote ?? ''}`)
      case 'definition-of-done':
        return /\b(?:acceptance|success criteria|definition of done)\b/i.test(
          `${point.description} ${point.evidenceQuote ?? ''}`,
        )
      default:
        return false
    }
  })

  const evidence: DecisionEvidenceReference[] = relatedPoints.map((point) => ({
    source: 'analysis-finding',
    findingId: point.id,
    findingDescription: point.description,
    analysisStatus: point.status,
    quote: point.evidenceQuote,
  }))
  const explicitSentences = getExplicitSentencesForDecision(decisionId, evidenceSets)

  for (const quote of explicitSentences) {
    const matchingFinding = relatedPoints.find((point) => point.evidenceQuote === quote)
    evidence.push({
      source: 'original-request',
      findingId: matchingFinding?.id ?? null,
      findingDescription: matchingFinding?.description ?? 'Original request',
      analysisStatus: matchingFinding?.status ?? null,
      quote,
    })
  }

  return evidence
}

function getExplicitSentencesForDecision(
  decisionId: DecisionId,
  evidenceSets: SupportingEvidenceSets,
): string[] {
  switch (decisionId) {
    case 'pages-and-screens':
      return evidenceSets.clearPageScope
    case 'feature-scope':
      return evidenceSets.clearFeatureScope
    case 'content-requirements':
      return evidenceSets.clearContentScope
    case 'delivery-deadline':
      return evidenceSets.deliverySentences
    case 'deadline-milestones':
      return evidenceSets.unresolvedMilestoneSentences
    case 'approved-budget':
      return evidenceSets.budgetSentences
    case 'definition-of-done':
      return evidenceSets.definitionEvidence
  }
}
