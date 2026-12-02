// Progress state and the pure rules on it. Storage sits behind StorageAdapter so a database can replace it later.

export interface QuizAttempt { date: string; score: number; total: number }
export type Rating = 'weak' | 'ok' | 'strong'

export interface RevisionEntry { since: string; done: number; reason: string }

export interface TopicProgress {
  explained?: boolean
  exercisePassed?: boolean
  /** "I attempted the exercise and the debug task" — unlocks the solution. */
  attempted?: boolean
  skipped?: boolean
  completedAt?: string
  visited?: Record<string, boolean>
  rubric?: Record<string, boolean>
  quiz?: QuizAttempt[]
  cards?: Record<string, { rating: Rating; date: string }>
  notes?: string
  notesUpdated?: string
  bookmarked?: boolean
  revision?: RevisionEntry | null
}

export interface ProgressState {
  version: 1
  topics: Record<string, TopicProgress>
  last?: { id: string; file: string; at: string }
}

export const EMPTY_STATE: ProgressState = { version: 1, topics: {} }
export const REVISION_INTERVAL_DAYS = [1, 3, 7, 21]
export const QUIZ_PASS_RATIO = 0.7

export interface StorageAdapter {
  load(): string | null
  save(value: string): void
  clear(): void
}

export function localStorageAdapter(key = 'course-app:progress:v1'): StorageAdapter {
  return {
    load() { try { return window.localStorage.getItem(key) } catch { return null } },
    save(v) { try { window.localStorage.setItem(key, v) } catch { /* private mode: progress will not persist */ } },
    clear() { try { window.localStorage.removeItem(key) } catch { /* ignore */ } },
  }
}

export function parseState(raw: string | null): ProgressState {
  if (!raw) return structuredClone(EMPTY_STATE)
  try {
    const data = JSON.parse(raw)
    if (data && data.version === 1 && typeof data.topics === 'object' && data.topics) return data as ProgressState
  } catch { /* fall through */ }
  return structuredClone(EMPTY_STATE)
}

/** Import check used by the settings page. Returns an error message or null. */
export function validateImport(raw: string): string | null {
  try {
    const data = JSON.parse(raw)
    if (!data || data.version !== 1 || typeof data.topics !== 'object' || !data.topics) return 'This file is not a progress export from this app.'
  } catch { return 'This file is not valid JSON.' }
  return null
}

export function isComplete(t?: TopicProgress): boolean {
  return !!t && !!t.explained && !!t.exercisePassed
}

/** Labs and projects have no "explain it back" step; passing is one flag. */
export function isPassed(t?: TopicProgress): boolean {
  return !!t && !!t.exercisePassed
}

export function status(t?: TopicProgress): 'not started' | 'in progress' | 'complete' | 'skipped' {
  if (!t) return 'not started'
  if (t.skipped) return 'skipped'
  if (t.explained && t.exercisePassed) return 'complete'
  const touched = t.explained || t.exercisePassed || t.attempted || (t.visited && Object.keys(t.visited).length > 0) || (t.quiz && t.quiz.length > 0)
  return touched ? 'in progress' : 'not started'
}

export function quizPercent(a: QuizAttempt): number {
  return a.total ? a.score / a.total : 0
}

function daysBetween(a: Date, b: Date): number {
  return (b.getTime() - a.getTime()) / 86_400_000
}

/** Starts a revision cycle unless one is already running. */
export function startRevision(t: TopicProgress, reason: string, now: Date): TopicProgress {
  if (t.revision && t.revision.done < REVISION_INTERVAL_DAYS.length) return t
  return { ...t, revision: { since: now.toISOString(), done: 0, reason } }
}

export function recordQuiz(t: TopicProgress, score: number, total: number, now: Date): TopicProgress {
  const attempt: QuizAttempt = { date: now.toISOString(), score, total }
  let next: TopicProgress = { ...t, quiz: [...(t.quiz ?? []), attempt] }
  if (quizPercent(attempt) < QUIZ_PASS_RATIO) next = startRevision(next, `Quiz ${score}/${total}`, now)
  return next
}

export function recordCard(t: TopicProgress, key: string, rating: Rating, now: Date): TopicProgress {
  let next: TopicProgress = { ...t, cards: { ...(t.cards ?? {}), [key]: { rating, date: now.toISOString() } } }
  if (rating === 'weak') next = startRevision(next, `Interview question ${key} rated Weak`, now)
  return next
}

/** One revision review done: moves to the next interval, or ends the cycle after the last. */
export function markReviewed(t: TopicProgress): TopicProgress {
  if (!t.revision) return t
  const done = t.revision.done + 1
  if (done >= REVISION_INTERVAL_DAYS.length) return { ...t, revision: null }
  return { ...t, revision: { ...t.revision, done } }
}

export interface DueItem { id: string; reason: string; due: Date; overdueDays: number; stage: number }

export function dueRevisions(state: ProgressState, now: Date): DueItem[] {
  const out: DueItem[] = []
  for (const [id, t] of Object.entries(state.topics)) {
    const r = t.revision
    if (!r) continue
    const due = new Date(new Date(r.since).getTime() + REVISION_INTERVAL_DAYS[r.done] * 86_400_000)
    if (due <= now) out.push({ id, reason: r.reason, due, overdueDays: Math.floor(daysBetween(due, now)), stage: r.done + 1 })
  }
  return out.sort((a, b) => a.due.getTime() - b.due.getTime())
}

export function patchTopic(state: ProgressState, id: string, fn: (t: TopicProgress) => TopicProgress): ProgressState {
  return { ...state, topics: { ...state.topics, [id]: fn(state.topics[id] ?? {}) } }
}

export function stampCompletion(t: TopicProgress, now: Date): TopicProgress {
  if (isComplete(t) && !t.completedAt) return { ...t, completedAt: now.toISOString() }
  if (!isComplete(t) && t.completedAt) { const { completedAt: _drop, ...rest } = t; return rest }
  return t
}
