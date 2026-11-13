import { Checkbox, Paper, Radio, Stack } from '@mantine/core'
import type {
  SingleChoiceQuestion as SingleQuestion,
  MultipleChoiceQuestion as MultipleQuestion,
} from '../../entities/onboarding/assessment'
import styles from './Questions.module.css'

/** Выбирает ровно один вариант; правильность раскрывает только итоговая проверка теста. */
export function SingleChoiceQuestion({
  question,
  value,
  onChange,
  disabled,
}: {
  question: SingleQuestion
  value: string
  onChange: (value: string) => void
  disabled?: boolean
}) {
  return (
    <Radio.Group
      label="Выбери один ответ"
      value={value}
      onChange={onChange}
      disabled={disabled}
    >
      <Stack gap="sm" mt="md">
        {question.options.map((option) => (
          <Paper
            key={option.id}
            withBorder
            p="md"
            radius="lg"
            className={`${styles.option} ${value === option.id ? styles.selected : ''}`}
          >
            <Radio
              value={option.id}
              label={option.text}
              classNames={{
                body: styles.controlBody,
                labelWrapper: styles.labelWrapper,
                label: styles.controlLabel,
              }}
            />
          </Paper>
        ))}
      </Stack>
    </Radio.Group>
  )
}

/** Собирает множество выбранных вариантов без проверки по их визуальному порядку. */
export function MultipleChoiceQuestion({
  question,
  value,
  onChange,
  disabled,
}: {
  question: MultipleQuestion
  value: string[]
  onChange: (value: string[]) => void
  disabled?: boolean
}) {
  return (
    <Checkbox.Group
      label="Выбери все подходящие ответы"
      description="Нужно отметить все верные варианты и не выбирать лишние."
      value={value}
      onChange={onChange}
    >
      <Stack gap="sm" mt="md">
        {question.options.map((option) => (
          <Paper
            key={option.id}
            withBorder
            p="md"
            radius="lg"
            className={`${styles.option} ${value.includes(option.id) ? styles.selected : ''}`}
          >
            <Checkbox
              disabled={disabled}
              value={option.id}
              label={option.text}
              classNames={{
                body: styles.controlBody,
                labelWrapper: styles.labelWrapper,
                label: styles.controlLabel,
              }}
            />
          </Paper>
        ))}
      </Stack>
    </Checkbox.Group>
  )
}
