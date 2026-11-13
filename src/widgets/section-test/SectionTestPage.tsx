import { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import {
  Alert,
  Badge,
  Button,
  Card,
  Group,
  Progress,
  Stack,
  Text,
  Title,
} from '@mantine/core'
import { Link, useNavigate, useParams } from '@tanstack/react-router'
import { IconCheck, IconRefresh, IconBulb } from '@tabler/icons-react'
import { blocks } from '../../entities/onboarding/content'
import {
  isBlockTestAvailable,
  type submitBlockTest,
} from '../../entities/onboarding/model'
import {
  isQuestionAnswered,
  type TestAnswers,
} from '../../entities/onboarding/assessment'
import { useProgress } from '../../app/progress'
import {
  SingleChoiceQuestion,
  MultipleChoiceQuestion,
} from '../../features/section-test/ChoiceQuestions'
import { MatchingQuestion } from '../../features/section-test/MatchingQuestion'
import { ModuleCompletionCelebration } from '../module-completion/ModuleCompletionCelebration'
import { ProgramCompletionModal } from '../program-completion/ProgramCompletionModal'
import { ContinueButton } from '../progress-navigation/ContinueButton'
import styles from './SectionTestPage.module.css'

/** Показывает итоговый тест блока; смена блока создаёт новую независимую попытку. */
export function SectionTestPage() {
  const { blockId } = useParams({ strict: false })
  return <TestAttempt key={blockId} blockId={blockId} />
}

function TestAttempt({ blockId }: { blockId?: string }) {
  const { progress, submitTest } = useProgress()
  const navigate = useNavigate()
  const [answers, setAnswers] = useState<TestAnswers>({})
  const [index, setIndex] = useState(0)
  const [attempt, setAttempt] = useState(0)
  const [outcome, setOutcome] = useState<ReturnType<
    typeof submitBlockTest
  > | null>(null)
  const [programOpened, setProgramOpened] = useState(false)
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    heading.current?.focus()
  }, [index, outcome, attempt])
  const block = blocks.find((item) => item.id === blockId)
  if (!block || !isBlockTestAvailable(block.id, progress, blocks))
    return (
      <main className={styles.page}>
        <Title order={1}>
          {block ? 'Тест пока закрыт' : 'Раздел не найден'}
        </Title>
        <Text mt="md">
          Сначала изучи все темы раздела и заверши предыдущие разделы.
        </Text>
        <Button mt="xl" component={Link} to="/roadmap" radius="xl">
          К маршруту
        </Button>
      </main>
    )
  const questions = block.test.questions
  const question = questions[index]
  const answer = answers[question.id]
  const answered = questions.filter((item) =>
    isQuestionAnswered(item, answers[item.id]),
  ).length
  const retry = () => {
    setAnswers({})
    setIndex(0)
    setOutcome(null)
    setAttempt(attempt + 1)
  }
  if (outcome?.status === 'passed' && outcome.celebration === 'block')
    return (
      <ModuleCompletionCelebration
        title={block.title}
        message="Все ответы верны! Итоговый тест пройден, следующий раздел открыт."
        onContinue={() => {
          void navigate({ to: '/roadmap', hash: `block-${block.id}` })
        }}
      />
    )
  if (outcome && outcome.status !== 'locked')
    return (
      <main className={styles.page}>
        <Badge variant="light">{block.title}</Badge>
        <Title mt="lg" order={1} tabIndex={-1} ref={heading}>
          {outcome.status === 'passed'
            ? 'Всё правильно! Тест пройден.'
            : 'Пока не всё правильно!'}
        </Title>
        <Alert
          mt="xl"
          role="status"
          icon={
            outcome.status === 'passed' ? (
              <IconCheck aria-hidden="true" />
            ) : (
              <IconBulb aria-hidden="true" />
            )
          }
        >
          {outcome.status === 'passed'
            ? 'Все ответы верны. Раздел завершён, прогресс сохранён в текущей сессии и передан в хранилище.'
            : 'В некоторых ответах есть ошибки. Повтори материал и попробуй пройти тест ещё раз.'}
        </Alert>
        {outcome.status === 'failed' && (
          <>
            <Stack mt="xl">
              {questions.map((item) => (
                <Card key={item.id} withBorder radius="lg" padding="lg">
                  <Text fw={600}>{item.text}</Text>
                  <Badge mt="sm" variant="light">
                    {outcome.results.find(
                      (result) => result.questionId === item.id,
                    )?.correct
                      ? 'Ответ верный'
                      : 'Нужно повторить'}
                  </Badge>
                  {item.explanation && (
                    <Text mt="sm" size="sm">
                      {item.explanation}
                    </Text>
                  )}
                </Card>
              ))}
            </Stack>
            <Button
              mt="xl"
              radius="xl"
              leftSection={<IconRefresh size={18} aria-hidden="true" />}
              onClick={retry}
            >
              Пройти тест снова
            </Button>
          </>
        )}
        <Group mt="xl">
          {outcome.status === 'passed' && (
            <ContinueButton progress={progress} />
          )}
          <Button component={Link} to="/roadmap" variant="light" radius="xl">
            Повторить материалы раздела
          </Button>
        </Group>
        <Stack mt="lg" gap="xs">
          {block.points.map((point) => (
            <Link
              key={point.id}
              to="/lesson/$pointId"
              params={{ pointId: point.id }}
            >
              {point.title}
            </Link>
          ))}
        </Stack>
        <ProgramCompletionModal
          opened={programOpened}
          onClose={() => setProgramOpened(false)}
          onReference={() => {
            void navigate({ to: '/reference' })
          }}
          onRoadmap={() => {
            void navigate({ to: '/roadmap' })
          }}
        />
      </main>
    )
  return (
    <main className={styles.page}>
      <Link to="/roadmap" className={styles.back}>
        ← К маршруту
      </Link>
      <Badge mt="lg" variant="light">
        Итоговый тест · {block.title}
      </Badge>
      <Title order={1} mt="md" size="h2">
        Проверь, как действовать
      </Title>
      <Text mt="sm" c="dimmed">
        Для завершения раздела нужно ответить на все вопросы без ошибок в одной
        попытке. Попытки не ограничены, штрафов нет. Проверка появится после
        отправки всего теста.
      </Text>
      {progress.blocks[block.id] === 'completed' && (
        <Alert mt="md">
          Этот раздел уже завершён. Повторение не изменит сохранённый результат
          и не выдаст награду заново.
        </Alert>
      )}
      <Group mt="xl" justify="space-between">
        <Text size="sm">
          Вопрос {index + 1} из {questions.length}
        </Text>
        <Text size="sm">
          Заполнено: {answered} из {questions.length}
        </Text>
      </Group>
      <Progress
        mt="sm"
        value={(answered / questions.length) * 100}
        radius="xl"
        aria-label={`Заполнено ${answered} из ${questions.length} вопросов`}
      />
      <form
        onSubmit={(event) => {
          event.preventDefault()
          if (answered !== questions.length) return
          const result = submitTest(block.id, answers)
          const show = () => {
            setOutcome(result)
            setProgramOpened(result.celebration === 'onboarding')
          }
          if (
            result.celebration === 'block' &&
            document.startViewTransition &&
            !window.matchMedia('(prefers-reduced-motion: reduce)').matches
          )
            document.startViewTransition(() => flushSync(show))
          else show()
        }}
      >
        <Card
          mt="xl"
          withBorder
          radius="xl"
          padding="xl"
          className={styles.card}
        >
          <Title order={2} size="h3" tabIndex={-1} ref={heading} mb="lg">
            {question.text}
          </Title>
          {question.type === 'single_choice' && (
            <SingleChoiceQuestion
              question={question}
              value={answer?.type === 'single_choice' ? answer.optionId : ''}
              onChange={(optionId) =>
                setAnswers({
                  ...answers,
                  [question.id]: { type: 'single_choice', optionId },
                })
              }
            />
          )}
          {question.type === 'multiple_choice' && (
            <MultipleChoiceQuestion
              question={question}
              value={answer?.type === 'multiple_choice' ? answer.optionIds : []}
              onChange={(optionIds) =>
                setAnswers({
                  ...answers,
                  [question.id]: { type: 'multiple_choice', optionIds },
                })
              }
            />
          )}
          {question.type === 'matching' && (
            <MatchingQuestion
              key={`${attempt}:${question.id}`}
              question={question}
              value={answer?.type === 'matching' ? answer.pairs : {}}
              onChange={(pairs) =>
                setAnswers({
                  ...answers,
                  [question.id]: { type: 'matching', pairs },
                })
              }
            />
          )}
        </Card>
        <Group mt="xl" justify="space-between">
          <Button
            variant="subtle"
            radius="xl"
            disabled={index === 0}
            onClick={() => setIndex(index - 1)}
          >
            Назад
          </Button>
          {index < questions.length - 1 ? (
            <Button
              radius="xl"
              disabled={!isQuestionAnswered(question, answer)}
              onClick={() => setIndex(index + 1)}
            >
              Следующий вопрос
            </Button>
          ) : (
            <Button
              type="submit"
              radius="xl"
              disabled={answered !== questions.length}
            >
              Проверить весь тест
            </Button>
          )}
        </Group>
      </form>
      <Text size="sm" c="dimmed" mt="lg">
        Ответы текущей попытки не сохраняются. После обновления страницы тест
        начнётся заново; уже завершённые разделы сохранятся.
      </Text>
    </main>
  )
}
