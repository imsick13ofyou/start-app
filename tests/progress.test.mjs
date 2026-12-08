import { test } from 'node:test'
import assert from 'node:assert/strict'
import { blocks } from '../src/entities/onboarding/content.ts'
import {
  emptyProgress,
  normalizeProgress,
  orderedPoints,
  isAvailable,
  updatePoint,
  getCelebrationLevel,
  isBlockTestAvailable,
  submitBlockTest,
  getNextStep,
} from '../src/entities/onboarding/model.ts'
import { HttpProgressRepository } from '../src/shared/api/progressRepository.ts'
import { ApiClient } from '../src/shared/api/client.ts'
import { celebrationConfig } from '../src/shared/ui/celebration/config.ts'
import { initial, readBlock, finishBlock, correctAnswers } from './helpers.mjs'
const points = orderedPoints(blocks)

test('начальное состояние открывает только первую тему; прямой переход к тесту закрыт', () => {
  const progress = initial()
  assert.equal(points.length, 15)
  assert.equal(isAvailable(points[0].id, progress, blocks), true)
  assert.equal(isAvailable(points[1].id, progress, blocks), false)
  assert.equal(isBlockTestAvailable('first', progress, blocks), false)
  assert.equal(
    submitBlockTest(progress, blocks, 'first', correctAnswers(blocks[0].test))
      .status,
    'locked',
  )
  assert.deepEqual(getNextStep(progress, blocks), {
    type: 'topic',
    id: 'office',
  })
})
test('позиция карточки сохраняется; закрытую тему нельзя изменить', () => {
  const progress = updatePoint(initial(), blocks, 'office', {
    status: 'in_progress',
    cardIndex: 1,
  })
  const restored = normalizeProgress(
    JSON.parse(JSON.stringify(progress)),
    blocks,
  )
  assert.equal(restored.points.office.cardIndex, 1)
  assert.equal(restored.currentCardIndex, 1)
  assert.equal(restored.blocks.first, 'in_progress')
  assert.equal(
    updatePoint(restored, blocks, 'moodle', { status: 'completed' }),
    restored,
  )
})
test('чтение блока и обновление страницы не завершают раздел и не обходят тест', () => {
  const progress = readBlock(initial(), blocks[0])
  for (const state of [
    progress,
    normalizeProgress(JSON.parse(JSON.stringify(progress)), blocks),
  ]) {
    assert.equal(state.blocks.first, 'in_progress')
    assert.equal(isAvailable('moodle', state, blocks), false)
    assert.equal(isBlockTestAvailable('first', state, blocks), true)
    assert.equal(isBlockTestAvailable('study', state, blocks), false)
    assert.deepEqual(getNextStep(state, blocks), { type: 'test', id: 'first' })
  }
})
test('одна ошибка отклоняет всю попытку; повторы не ограничены и полный успех открывает следующий блок', () => {
  const progress = readBlock(initial(), blocks[0])
  const answers = correctAnswers(blocks[0].test)
  answers['first-schedule'] = { type: 'single_choice', optionId: 'old' }
  const failed = submitBlockTest(progress, blocks, 'first', answers)
  assert.equal(failed.status, 'failed')
  assert.equal(failed.progress, progress)
  assert.equal(failed.celebration, null)
  assert.equal(failed.progress.blocks.first, 'in_progress')
  assert.equal(isAvailable('moodle', failed.progress, blocks), false)
  for (let index = 0; index < 30; index++)
    assert.equal(
      submitBlockTest(progress, blocks, 'first', answers).status,
      'failed',
    )
  assert.equal(submitBlockTest(progress, blocks, 'first', {}).status, 'failed')
  const passed = submitBlockTest(
    progress,
    blocks,
    'first',
    correctAnswers(blocks[0].test),
  )
  assert.equal(passed.status, 'passed')
  assert.equal(passed.progress.blocks.first, 'completed')
  assert.equal(isAvailable('moodle', passed.progress, blocks), true)
  assert.equal(passed.celebration, 'block')
})
test('повторное чтение и пересдача не сбрасывают результат и не повторяют поздравление', () => {
  const progress = finishBlock(initial(), blocks[0])
  const reread = updatePoint(progress, blocks, 'office', {
    status: 'in_progress',
    cardIndex: 0,
  })
  assert.equal(reread.points.office.status, 'completed')
  assert.equal(reread.blocks.first, 'completed')
  assert.equal(isAvailable('office', reread, blocks), true)
  assert.equal(getCelebrationLevel(reread, blocks, 'office'), null)
  assert.equal(
    submitBlockTest(reread, blocks, 'first', {}).progress.blocks.first,
    'completed',
  )
  assert.equal(
    submitBlockTest(reread, blocks, 'first', correctAnswers(blocks[0].test))
      .celebration,
    null,
  )
})
test('темы, блоки и программа поздравляют при соответствующем первом завершении', () => {
  let progress = initial()
  for (const [index, block] of blocks.entries()) {
    for (const point of block.points) {
      progress = updatePoint(progress, blocks, point.id, {
        status: 'in_progress',
      })
      assert.equal(getCelebrationLevel(progress, blocks, point.id), 'topic')
      progress = updatePoint(progress, blocks, point.id, {
        status: 'completed',
      })
      assert.equal(getCelebrationLevel(progress, blocks, point.id), null)
    }
    const result = submitBlockTest(
      progress,
      blocks,
      block.id,
      correctAnswers(block.test),
    )
    assert.equal(
      result.celebration,
      index === blocks.length - 1 ? 'onboarding' : 'block',
    )
    progress = result.progress
  }
  assert.ok(
    Object.values(progress.blocks).every((status) => status === 'completed'),
  )
  assert.equal(getNextStep(progress, blocks), null)
  const restored = normalizeProgress(
    JSON.parse(JSON.stringify(progress)),
    blocks,
  )
  assert.equal(
    submitBlockTest(
      restored,
      blocks,
      'life',
      correctAnswers(blocks.at(-1).test),
    ).celebration,
    null,
  )
})
test('миграция версии 1 сохраняет завершённые разделы, частичный раздел требует теста', () => {
  const legacy = {
    version: 1,
    points: Object.fromEntries(
      points
        .slice(0, 4)
        .map((point) => [
          point.id,
          { status: 'completed', cardIndex: 1, completedAt: '2026-11-11' },
        ]),
    ),
  }
  const restored = normalizeProgress(legacy, blocks)
  assert.equal(restored.version, 2)
  assert.equal(restored.blocks.first, 'completed')
  assert.equal(restored.blocks.study, 'in_progress')
  assert.equal(isAvailable('performance', restored, blocks), true)
  assert.ok(restored.passedTests.first)
  assert.equal(restored.passedTests.study, undefined)
  assert.equal(restored.points.schedule.cardIndex, 1)
})
test('версия 2 игнорирует подставленный статус блока и повреждённое свидетельство', () => {
  const progress = readBlock(initial(), blocks[0])
  assert.equal(
    normalizeProgress({ ...progress, blocks: { first: 'completed' } }, blocks)
      .blocks.first,
    'in_progress',
  )
  assert.equal(
    normalizeProgress(
      { ...progress, passedTests: { first: 'invalid' } },
      blocks,
    ).blocks.first,
    'in_progress',
  )
  assert.equal(
    normalizeProgress(
      { ...initial(), passedTests: { first: '2026-11-11' } },
      blocks,
    ).blocks.first,
    'not_started',
  )
  assert.equal(
    normalizeProgress({ version: 99 }, blocks).blocks.first,
    'not_started',
  )
  assert.equal(
    normalizeProgress(null, blocks).points.office.status,
    'not_started',
  )
})
test('неизвестные темы удаляются, индексы карточек ограничиваются текущим содержимым', () => {
  const progress = initial()
  progress.points.removed = { status: 'completed', cardIndex: 0 }
  progress.points.office.cardIndex = 999
  const restored = normalizeProgress(progress, blocks)
  assert.equal(restored.points.removed, undefined)
  assert.equal(restored.points.office.cardIndex, points[0].cards.length - 1)
})
test('HTTP-репозиторий сохраняет успешный тест и блокировку после незавершённой попытки', async (t) => {
  let snapshot = null
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, 'https://api.example.test/api/progress')
    assert.equal(options.headers.Authorization, 'Bearer session-token')
    if (options.method === 'PUT') {
      assert.equal(options.headers['Content-Type'], 'application/json')
      snapshot = JSON.parse(options.body)
      return Response.json({ message: 'Progress saved' })
    }
    if (options.method === 'DELETE') {
      snapshot = null
      return new Response(null, { status: 204 })
    }
    return snapshot
      ? Response.json(snapshot)
      : Response.json({ message: 'Progress not found' }, { status: 404 })
  })
  const repository = new HttpProgressRepository(
    new ApiClient('https://api.example.test/', 'session-token'),
  )
  await repository.saveProgress(readBlock(initial(), blocks[0]))
  assert.equal(
    isAvailable(
      'moodle',
      normalizeProgress(await repository.getProgress(), blocks),
      blocks,
    ),
    false,
  )
  await repository.saveProgress(finishBlock(initial(), blocks[0]))
  const restored = normalizeProgress(await repository.getProgress(), blocks)
  assert.equal(restored.blocks.first, 'completed')
  assert.equal(isAvailable('moodle', restored, blocks), true)
  await repository.resetProgress()
  assert.equal(
    normalizeProgress(await repository.getProgress(), blocks).blocks.first,
    'not_started',
  )
  assert.equal(snapshot, null)
  assert.deepEqual(emptyProgress().passedTests, {})
})
test('три уровня наград сохраняют растущую интенсивность', () => {
  assert.deepEqual(
    Object.values(celebrationConfig).map((item) => item.trophies),
    [1, 3, 5],
  )
  assert.ok(celebrationConfig.topic.stars < celebrationConfig.block.stars)
  assert.ok(celebrationConfig.block.stars < celebrationConfig.onboarding.stars)
})
