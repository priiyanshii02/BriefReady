// Core flow against a running API: analyse -> labels/evidence -> brief, checklist,
// questions -> edit -> save -> reload -> copy text.
// Run: npm run test:e2e   (API_URL defaults to http://localhost:5000)
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { generateClientQuestions } from '../src/services/clientQuestions.ts'
import { formatClientQuestionsForCopy, formatProjectBriefForCopy } from '../src/services/copyFormatting.ts'
import { generateDecisionChecklist } from '../src/services/decisionChecklist.ts'
import { generateInitialProjectBrief } from '../src/services/projectBrief.ts'
import { readSavedWorkspace, saveWorkspace } from '../src/services/workspaceStorage.ts'

const apiUrl = process.env.API_URL ?? 'http://localhost:5000'
const samples = JSON.parse(readFileSync(new URL('../../samples/requests.json', import.meta.url)))

const analyse = (originalRequest) => fetch(`${apiUrl}/api/analysis/analyse`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ originalRequest }),
})

for (const sample of samples) {
  test(sample.name, async () => {
    const response = await (await analyse(sample.request)).json()
    const found = response.analysisPoints.filter((point) => point.status !== 'Missing')
    const statusOf = (description) => found.find((point) => point.description === description)?.status

    for (const item of sample.confirmed) assert.equal(statusOf(item), 'Confirmed', item)
    for (const item of sample.unclear) assert.equal(statusOf(item), 'Unclear', item)
    for (const item of sample.absent) assert.equal(statusOf(item), undefined, item)
    for (const point of found) assert.ok(sample.request.includes(point.evidenceQuote), point.description)

    const decisions = generateDecisionChecklist(response)
    const questions = generateClientQuestions(decisions, response)
    assert.ok(questions.length <= 5)

    const brief = { ...generateInitialProjectBrief(response), Goal: 'Edited goal' }
    const values = new Map()
    const storage = {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, value),
      removeItem: (key) => values.delete(key),
    }
    saveWorkspace({ requestInput: sample.request, analysis: response, brief, decisions }, storage)
    const restored = readSavedWorkspace(storage)
    assert.equal(restored.status, 'restored')
    assert.equal(restored.workspace.brief.Goal, 'Edited goal')
    assert.ok(formatProjectBriefForCopy(restored.workspace.brief).includes('Edited goal'))
    assert.ok(formatClientQuestionsForCopy(questions).startsWith('CLIENT CLARIFICATION QUESTIONS'))
  })
}

test('empty and too-short input are rejected', async () => {
  for (const input of ['', '   ', 'too short']) {
    assert.equal((await analyse(input)).status, 400)
  }
})
