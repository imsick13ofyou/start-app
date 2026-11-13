export interface AnswerOption {
  id: string
  text: string
}
interface QuestionBase {
  id: string
  text: string
  explanation?: string
}
export interface SingleChoiceQuestion extends QuestionBase {
  type: 'single_choice'
  options: AnswerOption[]
  correctOptionId: string
}
export interface MultipleChoiceQuestion extends QuestionBase {
  type: 'multiple_choice'
  options: AnswerOption[]
  correctOptionIds: string[]
}
export interface MatchingQuestion extends QuestionBase {
  type: 'matching'
  targets: { id: string; text: string; correctOptionId: string }[]
  options: AnswerOption[]
}
export type TestQuestion =
  SingleChoiceQuestion | MultipleChoiceQuestion | MatchingQuestion
export interface SectionTest {
  id: string
  blockId: string
  questions: TestQuestion[]
}
export type QuestionAnswer =
  | { type: 'single_choice'; optionId: string }
  | { type: 'multiple_choice'; optionIds: string[] }
  | { type: 'matching'; pairs: Record<string, string> }
export type TestAnswers = Record<string, QuestionAnswer | undefined>

/** Проверяет полноту ответа без раскрытия его правильности. */
export function isQuestionAnswered(
  question: TestQuestion,
  answer: QuestionAnswer | undefined,
): boolean {
  if (!answer || question.type !== answer.type) return false
  const known = new Set(question.options.map((option) => option.id))
  if (question.type === 'single_choice' && answer.type === 'single_choice')
    return known.has(answer.optionId)
  if (question.type === 'multiple_choice' && answer.type === 'multiple_choice')
    return (
      answer.optionIds.length > 0 &&
      new Set(answer.optionIds).size === answer.optionIds.length &&
      answer.optionIds.every((id) => known.has(id))
    )
  if (question.type === 'matching' && answer.type === 'matching') {
    const values = Object.values(answer.pairs)
    return (
      Object.keys(answer.pairs).length === question.targets.length &&
      new Set(values).size === values.length &&
      question.targets.every((target) => known.has(answer.pairs[target.id]))
    )
  }
  return false
}

/** Сверяет идентификаторы; порядок вариантов и выбранных флажков не влияет на результат. */
export function validateQuestion(
  question: TestQuestion,
  answer: QuestionAnswer | undefined,
): boolean {
  if (!isQuestionAnswered(question, answer)) return false
  if (question.type === 'single_choice' && answer?.type === 'single_choice')
    return answer.optionId === question.correctOptionId
  if (question.type === 'multiple_choice' && answer?.type === 'multiple_choice')
    return (
      answer.optionIds.length === question.correctOptionIds.length &&
      question.correctOptionIds.every((id) => answer.optionIds.includes(id))
    )
  return (
    question.type === 'matching' &&
    answer?.type === 'matching' &&
    question.targets.every(
      (target) => answer.pairs[target.id] === target.correctOptionId,
    )
  )
}

/** Одна ошибка или незаполненный вопрос делает всю попытку неуспешной. */
export function validateTest(test: SectionTest, answers: TestAnswers) {
  const results = test.questions.map((question) => ({
    questionId: question.id,
    correct: validateQuestion(question, answers[question.id]),
  }))
  return {
    passed: results.length > 0 && results.every((result) => result.correct),
    results,
  }
}

/** Переносит вариант без дублей; вытесненный ответ возвращается в свободные. */
export function assignMatching(
  pairs: Record<string, string>,
  targetId: string,
  optionId: string | null,
): Record<string, string> {
  const next = Object.fromEntries(
    Object.entries(pairs).filter(
      ([target, option]) =>
        target !== targetId && (!optionId || option !== optionId),
    ),
  )
  if (optionId) next[targetId] = optionId
  return next
}

/** Перемешивает копию вариантов, сохраняя идентификаторы и исходные данные. */
export function shuffleOptions<T>(
  options: T[],
  random: () => number = Math.random,
): T[] {
  const result = [...options]
  for (let index = result.length - 1; index > 0; index--) {
    const swap = Math.floor(random() * (index + 1))
    ;[result[index], result[swap]] = [result[swap], result[index]]
  }
  return result
}
