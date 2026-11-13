import type { CelebrationLevel } from '../../shared/types/celebration'
import {
  validateTest,
  type SectionTest,
  type TestAnswers,
} from './assessment.ts'

export type ProgressStatus = 'not_started' | 'in_progress' | 'completed'
export interface OfficialSource {
  title: string
  url: string
  verifiedAt?: string
  owner?: string
}
export type ContentCard =
  | { type: 'text'; title: string; text: string }
  | { type: 'steps'; title: string; steps: string[] }
export interface OnboardingPoint {
  id: string
  blockId: string
  title: string
  description: string
  order: number
  cards: ContentCard[]
  sources: OfficialSource[]
}
export interface OnboardingBlock {
  id: string
  title: string
  description: string
  order: number
  icon: string
  theme: string
  points: OnboardingPoint[]
  test: SectionTest
}
export interface PointProgress {
  status: ProgressStatus
  cardIndex: number
  completedAt?: string
}
export interface ProgressSnapshot {
  version: 2
  passedTests: Record<string, string>
  points: Record<string, PointProgress>
  blocks: Record<string, ProgressStatus>
  currentPointId: string | null
  currentCardIndex: number
  updatedAt: string
}

/** Создаёт пустой снимок без привязки к содержимому. */
export function emptyProgress(): ProgressSnapshot {
  return {
    version: 2,
    passedTests: {},
    points: {},
    blocks: {},
    currentPointId: null,
    currentCardIndex: 0,
    updatedAt: new Date().toISOString(),
  }
}
/** Возвращает точки в порядке прохождения. */
export function orderedPoints(blocks: OnboardingBlock[]): OnboardingPoint[] {
  return [...blocks]
    .sort((a, b) => a.order - b.order)
    .flatMap((b) => [...b.points].sort((a, c) => a.order - c.order))
}
/** Приводит сохранённые данные к актуальному содержимому и пересчитывает блоки. */
export function normalizeProgress(
  input: unknown,
  blocks: OnboardingBlock[],
): ProgressSnapshot {
  const raw =
    input && typeof input === 'object'
      ? (input as Partial<Omit<ProgressSnapshot, 'version'>> & {
          version?: number
        })
      : {}
  if (raw.version !== 1 && raw.version !== 2 && raw.version !== undefined)
    return normalizeProgress({}, blocks)
  const points: Record<string, PointProgress> = {}
  for (const point of orderedPoints(blocks)) {
    const saved = raw.points?.[point.id]
    const status =
      saved &&
      ['not_started', 'in_progress', 'completed'].includes(saved.status)
        ? saved.status
        : 'not_started'
    points[point.id] = {
      status,
      cardIndex: Number.isInteger(saved?.cardIndex)
        ? Math.max(0, Math.min(point.cards.length - 1, saved!.cardIndex))
        : 0,
      ...(status === 'completed' && typeof saved?.completedAt === 'string'
        ? { completedAt: saved.completedAt }
        : {}),
    }
  }
  const statuses: Record<string, ProgressStatus> = {}
  const passedTests: Record<string, string> = {}
  for (const block of blocks) {
    const values = block.points.map((p) => points[p.id].status)
    const read = values.length > 0 && values.every((s) => s === 'completed')
    const savedPass = raw.passedTests?.[block.id]
    if (read && raw.version === 1) {
      passedTests[block.id] =
        block.points
          .map((point) => points[point.id].completedAt)
          .filter(
            (date): date is string =>
              Boolean(date) && Number.isFinite(Date.parse(date!)),
          )
          .sort()
          .at(-1) ?? new Date().toISOString()
    } else if (
      read &&
      typeof savedPass === 'string' &&
      Number.isFinite(Date.parse(savedPass))
    )
      passedTests[block.id] = savedPass
    statuses[block.id] =
      read && Boolean(passedTests[block.id])
        ? 'completed'
        : values.some((s) => s !== 'not_started')
          ? 'in_progress'
          : 'not_started'
  }
  const currentPointId =
    typeof raw.currentPointId === 'string' && points[raw.currentPointId]
      ? raw.currentPointId
      : null
  return {
    version: 2,
    passedTests,
    points,
    blocks: statuses,
    currentPointId,
    currentCardIndex: currentPointId ? points[currentPointId].cardIndex : 0,
    updatedAt:
      typeof raw.updatedAt === 'string'
        ? raw.updatedAt
        : new Date().toISOString(),
  }
}
/** Проверяет последовательную доступность точки, включая повторное чтение. */
export function isAvailable(
  id: string,
  progress: ProgressSnapshot,
  blocks: OnboardingBlock[],
): boolean {
  const all = orderedPoints(blocks)
  const index = all.findIndex((p) => p.id === id)
  const blockIndex = blocks.findIndex(
    (block) => block.id === all[index]?.blockId,
  )
  return (
    index >= 0 &&
    (progress.points[id]?.status === 'completed' ||
      (blocks
        .slice(0, blockIndex)
        .every((block) => progress.blocks[block.id] === 'completed') &&
        all
          .slice(0, index)
          .every((p) => progress.points[p.id]?.status === 'completed')))
  )
}
/** Обновляет точку и синхронизирует производные показатели. */
export function updatePoint(
  progress: ProgressSnapshot,
  blocks: OnboardingBlock[],
  id: string,
  update: Partial<PointProgress>,
): ProgressSnapshot {
  if (!progress.points[id] || !isAvailable(id, progress, blocks))
    return progress
  const change =
    progress.points[id].status === 'completed'
      ? {
          ...update,
          status: 'completed' as const,
          completedAt: progress.points[id].completedAt,
        }
      : update
  return normalizeProgress(
    {
      ...progress,
      points: {
        ...progress.points,
        [id]: { ...progress.points[id], ...change },
      },
      currentPointId: id,
      updatedAt: new Date().toISOString(),
    },
    blocks,
  )
}
/** Награждает первое чтение темы; награды раздела и программы выдаются после теста. */
export function getCelebrationLevel(
  progress: ProgressSnapshot,
  blocks: OnboardingBlock[],
  id: string,
): CelebrationLevel | null {
  if (
    progress.points[id]?.status !== 'in_progress' ||
    !isAvailable(id, progress, blocks)
  )
    return null
  return 'topic'
}

/** Открывает тест после всех материалов блока и успешного завершения предыдущих блоков. */
export function isBlockTestAvailable(
  id: string,
  progress: ProgressSnapshot,
  blocks: OnboardingBlock[],
): boolean {
  const index = blocks.findIndex((block) => block.id === id)
  return (
    index >= 0 &&
    (progress.blocks[id] === 'completed' ||
      (blocks
        .slice(0, index)
        .every((block) => progress.blocks[block.id] === 'completed') &&
        blocks[index].points.every(
          (point) => progress.points[point.id]?.status === 'completed',
        )))
  )
}

/** Выбирает доступную тему или непройденный итоговый тест, не отправляя пользователя в закрытый блок. */
export function getNextStep(
  progress: ProgressSnapshot,
  blocks: OnboardingBlock[],
): { type: 'topic'; id: string } | { type: 'test'; id: string } | null {
  for (const block of blocks) {
    if (progress.blocks[block.id] === 'completed') continue
    const point = block.points.find(
      (item) => progress.points[item.id]?.status !== 'completed',
    )
    return point
      ? { type: 'topic', id: point.id }
      : { type: 'test', id: block.id }
  }
  return null
}

/** Проверяет целую попытку в домене; только полный успех сохраняет прохождение теста. */
export function submitBlockTest(
  progress: ProgressSnapshot,
  blocks: OnboardingBlock[],
  blockId: string,
  answers: TestAnswers,
) {
  const block = blocks.find((item) => item.id === blockId)
  if (!block || !isBlockTestAvailable(blockId, progress, blocks))
    return {
      status: 'locked' as const,
      progress,
      results: [],
      celebration: null,
    }
  const validation = validateTest(block.test, answers)
  if (!validation.passed)
    return {
      status: 'failed' as const,
      progress,
      results: validation.results,
      celebration: null,
    }
  if (progress.blocks[blockId] === 'completed')
    return {
      status: 'passed' as const,
      progress,
      results: validation.results,
      celebration: null,
    }
  const next = normalizeProgress(
    {
      ...progress,
      passedTests: {
        ...progress.passedTests,
        [blockId]: new Date().toISOString(),
      },
      updatedAt: new Date().toISOString(),
    },
    blocks,
  )
  const celebration: CelebrationLevel = blocks.every(
    (item) => next.blocks[item.id] === 'completed',
  )
    ? 'onboarding'
    : 'block'
  return {
    status: 'passed' as const,
    progress: next,
    results: validation.results,
    celebration,
  }
}
