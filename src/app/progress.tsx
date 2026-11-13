/* eslint-disable react-refresh/only-export-components */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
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
const repository = createProgressRepository()
type ContextValue = {
  progress: ProgressSnapshot
  loading: boolean
  error: boolean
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
  const [progress, setProgress] = useState(() =>
    normalizeProgress(emptyProgress(), blocks),
  )
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const current = useRef(progress)
  const queue = useRef<Promise<void>>(Promise.resolve())
  useEffect(() => {
    let active = true
    repository
      .getProgress()
      .then((data) => {
        if (active) {
          const restored = normalizeProgress(data, blocks)
          current.current = restored
          setProgress(restored)
        }
      })
      .catch(() => {
        if (active) setError(true)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])
  const commit = useCallback((next: ProgressSnapshot) => {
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
        closeButtonProps: { 'aria-label': 'Закрыть уведомление о достижении' },
      })
    queue.current = queue.current
      .catch(() => {})
      .then(() => repository.saveProgress(next))
      .then(() => setError(false))
      .catch(() => setError(true))
  }, [])
  const update = useCallback(
    (id: string, change: Partial<PointProgress>) => {
      commit(updatePoint(current.current, blocks, id, change))
    },
    [commit],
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
    notifications.clean()
    const next = normalizeProgress(emptyProgress(), blocks)
    current.current = next
    setProgress(next)
    queue.current = queue.current
      .catch(() => {})
      .then(() => repository.resetProgress())
      .then(() => setError(false))
      .catch(() => setError(true))
  }, [])
  return (
    <Context.Provider
      value={{ progress, loading, error, update, reset, submitTest }}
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
