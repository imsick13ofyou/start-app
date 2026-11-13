import { test } from 'node:test'
import assert from 'node:assert/strict'
import { blocks } from '../src/entities/onboarding/content.ts'
import {
  emptyProgress,
  normalizeProgress,
  orderedPoints,
  updatePoint,
  submitBlockTest,
} from '../src/entities/onboarding/model.ts'
import {
  getAchievements,
  getNewAchievements,
} from '../src/entities/onboarding/achievements.ts'
import { correctAnswers, readBlock, finishBlock } from './helpers.mjs'

const initial = () => normalizeProgress(emptyProgress(), blocks)
const points = orderedPoints(blocks)
const complete = (progress, point) =>
  updatePoint(progress, blocks, point.id, {
    status: 'completed',
    completedAt: '2026-11-11T10:00:00.000Z',
  })

test('новая коллекция закрыта, а начало чтения не выдаёт награду', () => {
  const before = initial()
  assert.equal(getAchievements(before, blocks).length, 7)
  assert.ok(getAchievements(before, blocks).every((item) => !item.unlocked))
  const after = updatePoint(before, blocks, points[0].id, {
    status: 'in_progress',
  })
  assert.deepEqual(getNewAchievements(before, after, blocks), [])
  assert.equal(getAchievements(after, blocks)[0].nextPointId, points[0].id)
})

test('первая тема открывает значок один раз, повторное чтение не награждается', () => {
  const before = initial()
  const after = complete(before, points[0])
  assert.deepEqual(
    getNewAchievements(before, after, blocks).map((item) => item.id),
    ['first-step'],
  )
  assert.equal(
    getAchievements(after, blocks)[0].unlockedAt,
    '2026-11-11T10:00:00.000Z',
  )
  const reread = updatePoint(after, blocks, points[0].id, { cardIndex: 0 })
  assert.deepEqual(getNewAchievements(after, reread, blocks), [])
})

test('награда раздела требует все его темы и сохраняется после восстановления', () => {
  let progress = initial()
  for (const point of points.slice(0, 2)) progress = complete(progress, point)
  const locked = getAchievements(progress, blocks).find(
    (item) => item.id === 'block-first',
  )
  assert.equal(locked.completed, 2)
  assert.equal(locked.unlocked, false)
  const read = complete(progress, points[2])
  assert.deepEqual(getNewAchievements(progress, read, blocks), [])
  const completed = submitBlockTest(
    read,
    blocks,
    'first',
    correctAnswers(blocks[0].test),
  ).progress
  assert.deepEqual(
    getNewAchievements(progress, completed, blocks).map((item) => item.id),
    ['block-first'],
  )
  const restored = normalizeProgress(
    JSON.parse(JSON.stringify(completed)),
    blocks,
  )
  assert.deepEqual(
    getAchievements(restored, blocks),
    getAchievements(completed, blocks),
  )
  assert.deepEqual(getNewAchievements(restored, restored, blocks), [])
})

test('последний тест открывает раздел и весь маршрут одновременно; сброс очищает коллекцию', () => {
  let progress = initial()
  for (const block of blocks.slice(0, -1))
    progress = finishBlock(progress, block)
  progress = readBlock(progress, blocks.at(-1))
  const final = submitBlockTest(
    progress,
    blocks,
    'life',
    correctAnswers(blocks.at(-1).test),
  ).progress
  assert.deepEqual(
    getNewAchievements(progress, final, blocks).map((item) => item.id),
    ['block-life', 'university-explorer'],
  )
  assert.ok(
    getAchievements(final, blocks).every(
      (item) => item.unlocked && item.nextPointId === undefined,
    ),
  )
  assert.ok(
    getAchievements(initial(), blocks).every(
      (item) => !item.unlocked && item.completed === 0,
    ),
  )
})

test('повреждённая дата не попадает в отображение, пустая программа не выдаёт награду', () => {
  const progress = complete(initial(), points[0])
  progress.points[points[0].id].completedAt = 'invalid'
  assert.equal(getAchievements(progress, blocks)[0].unlockedAt, undefined)
  assert.ok(
    getAchievements(emptyProgress(), []).every((item) => !item.unlocked),
  )
})
