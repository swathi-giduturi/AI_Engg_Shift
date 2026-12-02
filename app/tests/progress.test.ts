import { describe, expect, it } from 'vitest'
import {
  dueRevisions, isComplete, markReviewed, parseState, patchTopic, recordCard, recordQuiz, stampCompletion,
  startRevision, status, validateImport, type ProgressState,
} from '@/lib/progress'

const day = (n: number) => new Date(Date.UTC(2026, 11, 1) + n * 86_400_000)

describe('completion rule', () => {
  it('needs both explained and exercise passed', () => {
    expect(isComplete({ explained: true })).toBe(false)
    expect(isComplete({ exercisePassed: true })).toBe(false)
    expect(isComplete({ explained: true, exercisePassed: true })).toBe(true)
  })
  it('reports status', () => {
    expect(status(undefined)).toBe('not started')
    expect(status({ visited: { lesson: true } })).toBe('in progress')
    expect(status({ explained: true, exercisePassed: true })).toBe('complete')
    expect(status({ skipped: true })).toBe('skipped')
  })
  it('stamps and clears the completion date', () => {
    const done = stampCompletion({ explained: true, exercisePassed: true }, day(0))
    expect(done.completedAt).toBe(day(0).toISOString())
    expect(stampCompletion({ ...done, explained: false }, day(1)).completedAt).toBeUndefined()
  })
})

describe('quiz and revision queue', () => {
  it('starts a revision when a quiz is below 70%, not at 70%', () => {
    expect(recordQuiz({}, 6, 10, day(0)).revision).toMatchObject({ done: 0 })
    expect(recordQuiz({}, 7, 10, day(0)).revision).toBeUndefined()
  })
  it('starts a revision for a Weak card only', () => {
    expect(recordCard({}, 'q1', 'weak', day(0)).revision).toBeTruthy()
    expect(recordCard({}, 'q1', 'strong', day(0)).revision).toBeUndefined()
  })
  it('does not restart a running cycle', () => {
    const first = startRevision({}, 'a', day(0))
    expect(startRevision(first, 'b', day(5)).revision!.since).toBe(day(0).toISOString())
  })
  it('is due after 1, 3, 7 and 21 days, then ends', () => {
    let state: ProgressState = patchTopic({ version: 1, topics: {} }, '2.2', t => startRevision(t, 'weak', day(0)))
    expect(dueRevisions(state, day(0.5))).toHaveLength(0)
    expect(dueRevisions(state, day(1))).toHaveLength(1)
    for (const [review, nextDue] of [[1, 3], [2, 7], [3, 21]] as const) {
      state = patchTopic(state, '2.2', markReviewed)
      expect(dueRevisions(state, day(nextDue - 0.1))).toHaveLength(0)
      expect(dueRevisions(state, day(nextDue))).toHaveLength(1)
      expect(review).toBeGreaterThan(0)
    }
    state = patchTopic(state, '2.2', markReviewed)
    expect(state.topics['2.2'].revision).toBeNull()
    expect(dueRevisions(state, day(100))).toHaveLength(0)
  })
})

describe('storage', () => {
  it('returns empty state for missing or broken data', () => {
    expect(parseState(null).topics).toEqual({})
    expect(parseState('{nope').topics).toEqual({})
    expect(parseState('{"version":2,"topics":{}}').topics).toEqual({})
  })
  it('round-trips a valid state', () => {
    const s: ProgressState = { version: 1, topics: { '1.1': { explained: true } } }
    expect(parseState(JSON.stringify(s))).toEqual(s)
  })
  it('validates imports', () => {
    expect(validateImport('{"version":1,"topics":{}}')).toBeNull()
    expect(validateImport('[]')).toMatch(/not a progress export/)
    expect(validateImport('oops')).toMatch(/not valid JSON/)
  })
})
