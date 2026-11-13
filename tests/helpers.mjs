import { blocks } from '../src/entities/onboarding/content.ts'
import {
  emptyProgress,
  normalizeProgress,
  updatePoint,
  submitBlockTest,
} from '../src/entities/onboarding/model.ts'

/** Собирает эталонную попытку независимо от порядка вариантов. */
export function correctAnswers(test) {
  return Object.fromEntries(
    test.questions.map((question) => [
      question.id,
      question.type === 'single_choice'
        ? { type: question.type, optionId: question.correctOptionId }
        : question.type === 'multiple_choice'
          ? { type: question.type, optionIds: [...question.correctOptionIds] }
          : {
              type: question.type,
              pairs: Object.fromEntries(
                question.targets.map((target) => [
                  target.id,
                  target.correctOptionId,
                ]),
              ),
            },
    ]),
  )
}
/** Возвращает новый нормализованный прогресс. */
export function initial() {
  return normalizeProgress(emptyProgress(), blocks)
}
/** Читает доступные темы блока, не сдавая тест. */
export function readBlock(progress, block) {
  return block.points.reduce(
    (state, point) =>
      updatePoint(state, blocks, point.id, {
        status: 'completed',
        cardIndex: 1,
        completedAt: '2026-11-11T10:00:00.000Z',
      }),
    progress,
  )
}
/** Завершает блок через публичные доменные операции. */
export function finishBlock(progress, block) {
  return submitBlockTest(
    readBlock(progress, block),
    blocks,
    block.id,
    correctAnswers(block.test),
  ).progress
}
