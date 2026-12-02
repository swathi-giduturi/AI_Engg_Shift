'use client'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  EMPTY_STATE, localStorageAdapter, parseState, patchTopic, stampCompletion,
  type ProgressState, type StorageAdapter, type TopicProgress,
} from '@/lib/progress'

interface Ctx {
  state: ProgressState
  ready: boolean
  /** Change one topic's progress. Completion time is stamped automatically. */
  patch: (id: string, fn: (t: TopicProgress) => TopicProgress) => void
  replace: (next: ProgressState) => void
  reset: () => void
  setLast: (id: string, file: string) => void
}

const ProgressCtx = createContext<Ctx | null>(null)

export function ProgressProvider({ children, adapter }: { children: ReactNode; adapter?: StorageAdapter }) {
  const store = useMemo(() => adapter ?? localStorageAdapter(), [adapter])
  const [state, setState] = useState<ProgressState>(EMPTY_STATE)
  const [ready, setReady] = useState(false)
  const stateRef = useRef(state)
  stateRef.current = state

  useEffect(() => {
    setState(parseState(store.load()))
    setReady(true)
    // Keep several open tabs in step.
    const onStorage = (e: StorageEvent) => { if (e.key === 'course-app:progress:v1') setState(parseState(e.newValue)) }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [store])

  const commit = useCallback((next: ProgressState) => {
    stateRef.current = next
    setState(next)
    store.save(JSON.stringify(next))
  }, [store])

  const patch = useCallback((id: string, fn: (t: TopicProgress) => TopicProgress) => {
    commit(patchTopic(stateRef.current, id, t => stampCompletion(fn(t), new Date())))
  }, [commit])

  const setLast = useCallback((id: string, file: string) => {
    const cur = stateRef.current.last
    if (cur && cur.id === id && cur.file === file) return
    commit({ ...stateRef.current, last: { id, file, at: new Date().toISOString() } })
  }, [commit])

  const value = useMemo<Ctx>(() => ({
    state, ready, patch, setLast,
    replace: next => commit(next),
    reset: () => { store.clear(); stateRef.current = { ...EMPTY_STATE, topics: {} }; setState(stateRef.current) },
  }), [state, ready, patch, setLast, commit, store])

  return <ProgressCtx.Provider value={value}>{children}</ProgressCtx.Provider>
}

export function useProgress(): Ctx {
  const c = useContext(ProgressCtx)
  if (!c) throw new Error('useProgress must be used inside ProgressProvider')
  return c
}

export function useTopicProgress(id: string): [TopicProgress, (fn: (t: TopicProgress) => TopicProgress) => void, boolean] {
  const { state, patch, ready } = useProgress()
  return [state.topics[id] ?? {}, fn => patch(id, fn), ready]
}
