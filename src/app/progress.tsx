/* eslint-disable react-refresh/only-export-components */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { blocks } from '../entities/onboarding/content'
import { notifications } from '@mantine/notifications'
import { getNewAchievements } from '../entities/onboarding/achievements'
import {
  emptyProgress,
  normalizeProgress,
  updatePoint,
  submitBlockTest,
  type PointProgress,
  type ProgressSnapshot,
} from '../entities/onboarding/model'
import type { TestAnswers } from '../entities/onboarding/assessment'
import { createProgressRepository } from '../shared/api/progressRepository'
import { useAuth } from './auth'

type Operation =
  { type: 'save'; snapshot: ProgressSnapshot } | { type: 'reset' }
type ContextValue = {
  progress: ProgressSnapshot
  loading: boolean
  ready: boolean
  saving: boolean
  error: string | null
  retry: () => void
  update: (id: string, change: Partial<PointProgress>) => void
  reset: () => void
  submitTest: (
    blockId: string,
    answers: TestAnswers,
  ) => ReturnType<typeof submitBlockTest>
}
const Context = createContext<ContextValue | null>(null)
/** Загружает и последовательно сохраняет прогресс через адаптер. */
export function ProgressProvider({ children }: { children: ReactNode }) {
  const { client } = useAuth()
  const repository = useMemo(() => createProgressRepository(client), [client])
  const [progress, setProgress] = useState(() =>
    normalizeProgress(emptyProgress(), blocks),
  )
  const [loading, setLoading] = useState(true)
  const [ready, setReady] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)
  const current = useRef(progress)
  const queue = useRef<Promise<void>>(Promise.resolve())
  const pending = useRef<Operation | null>(null)
  const revision = useRef(0)
  const lifecycle = useRef<{
    active: boolean
    controller: AbortController
  } | null>(null)
  useEffect(() => {
    const life = { active: true, controller: new AbortController() }
    lifecycle.current = life
    repository
      .getProgress(life.controller.signal)
      .then((data) => {
        if (life.active) {
          const restored = normalizeProgress(data, blocks)
          current.current = restored
          setProgress(restored)
          setReady(true)
          setError(null)
        }
      })
      .catch((error: unknown) => {
        if (life.active)
          setError(
            error instanceof Error
              ? error.message
              : 'Не удалось загрузить прогресс.',
          )
      })
      .finally(() => {
        if (life.active) setLoading(false)
      })
    return () => {
      life.active = false
      life.controller.abort()
    }
  }, [repository, attempt])

  // Каждый PUT заменяет весь снимок. Очередь сохраняет порядок PUT и DELETE.
  const persist = useCallback(
    (operation: Operation) => {
      const life = lifecycle.current
      if (!life?.active) return
      pending.current = operation
      const requestRevision = ++revision.current
      setSaving(true)
      queue.current = queue.current.then(async () => {
        if (!life.active) return
        try {
          if (operation.type === 'reset')
            await repository.resetProgress(life.controller.signal)
          else
            await repository.saveProgress(
              operation.snapshot,
              life.controller.signal,
            )
          if (life.active && revision.current === requestRevision) {
            pending.current = null
            setError(null)
          }
        } catch (error) {
          if (life.active && revision.current === requestRevision)
            setError(
              error instanceof Error
                ? error.message
                : 'Не удалось сохранить прогресс.',
            )
        } finally {
          if (life.active && revision.current === requestRevision)
            setSaving(false)
        }
      })
    },
    [repository],
  )

  useEffect(() => {
    if (!saving && !(ready && error)) return
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [saving, ready, error])

  const retry = useCallback(() => {
    if (pending.current) persist(pending.current)
    else {
      setLoading(true)
      setError(null)
      setAttempt((value) => value + 1)
    }
  }, [persist])

  const commit = useCallback(
    (next: ProgressSnapshot) => {
      const unlocked = getNewAchievements(current.current, next, blocks)
      current.current = next
      setProgress(next)
      if (unlocked.length)
        notifications.show({
          id: `achievement-${unlocked.map((item) => item.id).join('-')}`,
          title:
            unlocked.length === 1 ? 'Новое достижение!' : 'Новые достижения!',
          message: `${unlocked.map((item) => `«${item.title}»`).join(' и ')} — ${unlocked.length === 1 ? 'значок добавлен' : 'значки добавлены'} на доску достижений.`,
          autoClose: 8000,
          closeButtonProps: {
            'aria-label': 'Закрыть уведомление о достижении',
          },
        })
      persist({ type: 'save', snapshot: next })
    },
    [persist],
  )
  const update = useCallback(
    (id: string, change: Partial<PointProgress>) => {
      if (!ready) return
      commit(updatePoint(current.current, blocks, id, change))
    },
    [commit, ready],
  )
  const submitTest = useCallback(
    (blockId: string, answers: TestAnswers) => {
      const result = submitBlockTest(current.current, blocks, blockId, answers)
      if (result.progress !== current.current) commit(result.progress)
      return result
    },
    [commit],
  )
  const reset = useCallback(() => {
    if (!ready) return
    notifications.clean()
    const next = normalizeProgress(emptyProgress(), blocks)
    current.current = next
    setProgress(next)
    persist({ type: 'reset' })
  }, [persist, ready])
  return (
    <Context.Provider
      value={{
        progress,
        loading,
        ready,
        saving,
        error,
        retry,
        update,
        reset,
        submitTest,
      }}
    >
      {children}
    </Context.Provider>
  )
}
/** Возвращает состояние прогресса внутри приложения. */
export function useProgress() {
  const value = useContext(Context)
  if (!value) throw new Error('ProgressProvider отсутствует')
  return value
}
