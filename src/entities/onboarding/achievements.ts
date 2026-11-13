import {
  orderedPoints,
  getNextStep,
  type OnboardingBlock,
  type ProgressSnapshot,
} from './model.ts'

export interface Achievement {
  id: string
  title: string
  description: string
  requirement: string
  kind: 'first' | 'block' | 'program'
  blockId?: string
  completed: number
  total: number
  unlocked: boolean
  unlockedAt?: string
  nextPointId?: string
}

/** Вычисляет награды из завершённых тем, включая ранее сохранённый прогресс. */
export function getAchievements(
  progress: ProgressSnapshot,
  blocks: OnboardingBlock[],
): Achievement[] {
  const points = orderedPoints(blocks)
  const create = (
    id: string,
    title: string,
    description: string,
    requirement: string,
    kind: Achievement['kind'],
    ids: string[],
    target: number,
    blockId?: string,
  ): Achievement => {
    const completed = ids.filter(
      (pointId) => progress.points[pointId]?.status === 'completed',
    )
    const dates = completed
      .map((pointId) => progress.points[pointId]?.completedAt)
      .filter(
        (date): date is string =>
          Boolean(date) && Number.isFinite(Date.parse(date!)),
      )
      .sort()
    const unlocked =
      target > 0 &&
      completed.length >= target &&
      (kind === 'first' ||
        (kind === 'block'
          ? progress.blocks[blockId!] === 'completed'
          : blocks.every((block) => progress.blocks[block.id] === 'completed')))
    const next = getNextStep(progress, blocks)
    return {
      id,
      title,
      description,
      requirement,
      kind,
      blockId,
      completed: Math.min(completed.length, target),
      total: target,
      unlocked,
      unlockedAt: unlocked
        ? kind === 'block'
          ? progress.passedTests[blockId!]
          : kind === 'program'
            ? Object.values(progress.passedTests).sort().at(-1)
            : dates[target - 1]
        : undefined,
      nextPointId: next?.type === 'topic' ? next.id : undefined,
    }
  }
  const ids = points.map((point) => point.id)
  return [
    create(
      'first-step',
      'Начало положено',
      'Первая тема позади. Знакомство с университетом началось!',
      'Заверши любую первую тему маршрута.',
      'first',
      ids,
      1,
    ),
    ...blocks.map((block) =>
      create(
        `block-${block.id}`,
        block.title,
        `Ты познакомился с темами раздела «${block.title}». Нужные сведения можно найти в справочнике.`,
        `Изучи все темы раздела «${block.title}» и пройди итоговый тест без ошибок.`,
        'block',
        block.points.map((point) => point.id),
        block.points.length,
        block.id,
      ),
    ),
    create(
      'university-explorer',
      'Университет стал ближе',
      'Ты познакомился со всеми темами маршрута. Справочник останется под рукой.',
      'Изучи все темы и пройди итоговые тесты всех разделов.',
      'program',
      ids,
      ids.length,
    ),
  ]
}

/** Возвращает только награды, впервые открытые текущим изменением прогресса. */
export function getNewAchievements(
  before: ProgressSnapshot,
  after: ProgressSnapshot,
  blocks: OnboardingBlock[],
): Achievement[] {
  const earned = new Set(
    getAchievements(before, blocks)
      .filter((item) => item.unlocked)
      .map((item) => item.id),
  )
  return getAchievements(after, blocks).filter(
    (item) => item.unlocked && !earned.has(item.id),
  )
}
