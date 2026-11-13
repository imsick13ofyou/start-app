import { test } from 'node:test'
import assert from 'node:assert/strict'
import { blocks } from '../src/entities/onboarding/content.ts'
import {
  validateQuestion,
  isQuestionAnswered,
  validateTest,
  assignMatching,
  shuffleOptions,
} from '../src/entities/onboarding/assessment.ts'
import { correctAnswers } from './helpers.mjs'

test('Radio принимает только один известный правильный ответ', () => {
  const question = blocks[0].test.questions[0]
  assert.equal(
    validateQuestion(question, { type: 'single_choice', optionId: 'portal' }),
    true,
  )
  assert.equal(
    validateQuestion(question, { type: 'single_choice', optionId: 'old' }),
    false,
  )
  assert.equal(
    isQuestionAnswered(question, { type: 'single_choice', optionId: '' }),
    false,
  )
  assert.equal(
    validateQuestion(question, { type: 'single_choice', optionId: 'unknown' }),
    false,
  )
  assert.equal(
    validateQuestion(question, {
      type: 'multiple_choice',
      optionIds: ['portal'],
    }),
    false,
  )
})
test('Checkbox требует точное множество без пропусков, лишних и дублей, независимо от порядка', () => {
  const question = blocks[0].test.questions[1]
  for (const ids of [
    ['contacts', 'portal'],
    ['portal', 'contacts'],
  ])
    assert.equal(
      validateQuestion(question, { type: 'multiple_choice', optionIds: ids }),
      true,
    )
  for (const ids of [
    [],
    ['portal'],
    ['portal', 'contacts', 'old'],
    ['portal', 'portal'],
    ['unknown'],
  ])
    assert.equal(
      validateQuestion(question, { type: 'multiple_choice', optionIds: ids }),
      false,
    )
  assert.equal(
    isQuestionAnswered(question, { type: 'multiple_choice', optionIds: [] }),
    false,
  )
  assert.equal(
    isQuestionAnswered(question, {
      type: 'multiple_choice',
      optionIds: ['portal'],
    }),
    true,
  )
  for (const ids of [['contacts'], ['contacts', 'portal', 'old']])
    assert.equal(
      validateQuestion(
        { ...question, correctOptionIds: ids },
        { type: 'multiple_choice', optionIds: [...ids].reverse() },
      ),
      true,
    )
})
test('сопоставление проверяет все пары вместе, независимо от порядка вариантов', () => {
  const question = blocks[1].test.questions[1]
  const answer = correctAnswers(blocks[1].test)[question.id]
  assert.equal(validateQuestion(question, answer), true)
  assert.equal(
    validateQuestion(
      { ...question, options: [...question.options].reverse() },
      answer,
    ),
    true,
  )
  assert.equal(
    validateQuestion(question, {
      type: 'matching',
      pairs: {
        ...answer.pairs,
        results: 'curator',
        orientation: 'performance',
      },
    }),
    false,
  )
  assert.equal(
    isQuestionAnswered(question, {
      type: 'matching',
      pairs: { materials: 'moodle' },
    }),
    false,
  )
  assert.equal(
    validateQuestion(question, {
      type: 'matching',
      pairs: { ...answer.pairs, results: 'moodle' },
    }),
    false,
  )
  assert.equal(
    validateQuestion(question, {
      type: 'matching',
      pairs: { ...answer.pairs, unknown: 'other' },
    }),
    false,
  )
})
test('перенос и выбор из списка перемещают ответ, освобождают заменённый и не создают дубли', () => {
  const initial = { materials: 'moodle', results: 'performance' }
  const moved = assignMatching(initial, 'results', 'moodle')
  assert.deepEqual(moved, { results: 'moodle' })
  assert.deepEqual(initial, { materials: 'moodle', results: 'performance' })
  assert.deepEqual(assignMatching(moved, 'materials', 'performance'), {
    results: 'moodle',
    materials: 'performance',
  })
  assert.deepEqual(assignMatching(moved, 'results', null), {})
  assert.deepEqual(assignMatching(moved, 'results', 'moodle'), moved)
})
test('перемешивание сохраняет все варианты и исходные связи', () => {
  const question = blocks[1].test.questions[1]
  const original = JSON.stringify(question)
  const shuffled = shuffleOptions(question.options, () => 0)
  assert.notDeepEqual(shuffled, question.options)
  assert.deepEqual(
    shuffled.map((option) => option.id).sort(),
    question.options.map((option) => option.id).sort(),
  )
  assert.equal(JSON.stringify(question), original)
})
test('все блоки имеют несколько вопросов; полный успех проходит, одна ошибка проваливает всю попытку', () => {
  const ids = []
  const types = new Set()
  for (const block of blocks) {
    assert.equal(block.test.blockId, block.id)
    assert.ok(block.test.questions.length > 1)
    assert.ok(
      block.points.every((point) =>
        point.cards.every(
          (card) => card.type === 'text' || card.type === 'steps',
        ),
      ),
    )
    const answers = correctAnswers(block.test)
    assert.equal(validateTest(block.test, answers).passed, true)
    assert.equal(validateTest(block.test, {}).passed, false)
    assert.equal(
      validateTest(block.test, {
        ...answers,
        [block.test.questions[0].id]: undefined,
      }).passed,
      false,
    )
    for (const question of block.test.questions) {
      ids.push(question.id)
      types.add(question.type)
    }
  }
  assert.equal(new Set(ids).size, ids.length)
  assert.deepEqual([...types].sort(), [
    'matching',
    'multiple_choice',
    'single_choice',
  ])
  assert.equal(
    validateTest({ id: 'empty', blockId: 'first', questions: [] }, {}).passed,
    false,
  )
})
