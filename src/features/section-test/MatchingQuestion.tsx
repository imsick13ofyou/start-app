import { useState } from 'react'
import {
  ActionIcon,
  Badge,
  Group,
  Paper,
  Select,
  Stack,
  Text,
} from '@mantine/core'
import { IconGripVertical } from '@tabler/icons-react'
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  closestCenter,
  pointerWithin,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type KeyboardCoordinateGetter,
} from '@dnd-kit/core'
import {
  assignMatching,
  shuffleOptions,
  type AnswerOption,
  type MatchingQuestion as MatchQuestion,
} from '../../entities/onboarding/assessment'
import styles from './Questions.module.css'

function DraggableAnswer({
  option,
  disabled,
  assigned,
}: {
  option: AnswerOption
  disabled?: boolean
  assigned?: string
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, isDragging } =
    useDraggable({
      id: option.id,
      disabled,
      attributes: { roleDescription: 'перетаскиваемый ответ' },
    })
  return (
    <Paper
      ref={setNodeRef}
      withBorder
      radius="lg"
      p="sm"
      className={`${styles.answer} ${isDragging ? styles.dragging : ''}`}
    >
      <Group wrap="nowrap" gap="sm">
        <ActionIcon
          ref={setActivatorNodeRef}
          {...attributes}
          {...listeners}
          disabled={disabled}
          variant="subtle"
          size="lg"
          className={styles.handle}
          aria-label={`Перетащить ответ «${option.text}»`}
        >
          <IconGripVertical size={22} aria-hidden="true" />
        </ActionIcon>
        <div>
          <Text size="sm" fw={600}>
            {option.text}
          </Text>
          {assigned && (
            <Text size="xs" c="dimmed">
              Размещён: {assigned}
            </Text>
          )}
        </div>
      </Group>
    </Paper>
  )
}

function Target({
  target,
  options,
  value,
  onChange,
  active,
  disabled,
}: {
  target: MatchQuestion['targets'][number]
  options: AnswerOption[]
  value: string | null
  onChange: (value: string | null) => void
  active: boolean
  disabled?: boolean
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: `drop:${target.id}`,
    disabled,
    data: { targetId: target.id },
  })
  return (
    <Paper
      ref={setNodeRef}
      withBorder
      p="md"
      radius="lg"
      className={`${styles.target} ${active ? styles.validTarget : ''} ${isOver ? styles.over : ''}`}
    >
      <Text fw={600} size="sm" mb="sm">
        {target.text}
      </Text>
      <Select
        label={`Ответ для запроса «${target.text}»`}
        placeholder="Перетащи карточку или выбери ответ"
        data={options.map((option) => ({
          value: option.id,
          label: option.text,
        }))}
        value={value}
        onChange={onChange}
        disabled={disabled}
        clearable
        clearButtonProps={{ 'aria-label': `Убрать ответ: ${target.text}` }}
        comboboxProps={{ withinPortal: false }}
      />
    </Paper>
  )
}

/** Сопоставляет ответы через dnd-kit мышью, касанием или клавиатурой; Select даёт равнозначную альтернативу. */
export function MatchingQuestion({
  question,
  value,
  onChange,
  disabled,
}: {
  question: MatchQuestion
  value: Record<string, string>
  onChange: (value: Record<string, string>) => void
  disabled?: boolean
}) {
  const [options] = useState(() => shuffleOptions(question.options))
  const [activeId, setActiveId] = useState<string | null>(null)
  const [announcement, setAnnouncement] = useState('')
  const keyboardCoordinates: KeyboardCoordinateGetter = (
    event,
    { currentCoordinates, context },
  ) => {
    if (
      !['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight'].includes(event.code)
    )
      return
    event.preventDefault()
    const ids = question.targets.map((target) => `drop:${target.id}`)
    const current = ids.indexOf(String(context.over?.id))
    const forward = event.code === 'ArrowDown' || event.code === 'ArrowRight'
    const index =
      current < 0
        ? forward
          ? 0
          : ids.length - 1
        : (current + (forward ? 1 : -1) + ids.length) % ids.length
    const rect = context.droppableRects.get(ids[index])
    const collision = context.collisionRect
    if (rect && collision)
      return {
        x:
          currentCoordinates.x +
          rect.left +
          rect.width / 2 -
          collision.left -
          collision.width / 2,
        y:
          currentCoordinates.y +
          rect.top +
          rect.height / 2 -
          collision.top -
          collision.height / 2,
      }
  }
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 180, tolerance: 8 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: keyboardCoordinates,
      scrollBehavior: 'auto',
    }),
  )
  const optionName = (id: string | number) =>
    options.find((option) => option.id === String(id))?.text ?? 'Ответ'
  const targetName = (id: string | number) =>
    question.targets.find((target) => `drop:${target.id}` === String(id))
      ?.text ?? 'область ответа'
  const assign = (targetId: string, optionId: string | null) => {
    onChange(assignMatching(value, targetId, optionId))
    setAnnouncement(
      optionId
        ? `Ответ «${optionName(optionId)}» размещён: ${question.targets.find((target) => target.id === targetId)?.text}. Предыдущее размещение этого ответа отменено.`
        : 'Ответ убран. Можно выбрать другой.',
    )
  }
  return (
    <Stack gap="md">
      <Text size="sm" c="dimmed">
        Перетащи ответы за ручку в подходящие области. На телефоне удерживай
        ручку перед переносом. Можно также выбрать ответ из списка под каждым
        запросом. Повторное размещение переносит ответ, не создавая копию.
      </Text>
      <Text size="sm" c="dimmed">
        С клавиатуры: фокус на ручке, пробел или Enter — взять ответ, стрелки —
        выбрать область, пробел или Enter — разместить, Escape — отменить.
      </Text>
      <Badge variant="light">Все пары проверяются вместе</Badge>
      <DndContext
        sensors={sensors}
        collisionDetection={(args) =>
          args.pointerCoordinates ? pointerWithin(args) : closestCenter(args)
        }
        accessibility={{
          screenReaderInstructions: {
            draggable:
              'Нажми пробел или Enter, чтобы взять ответ. Стрелками выбери область, пробелом или Enter размести. Escape отменяет перенос. Также доступны списки выбора.',
          },
          announcements: {
            onDragStart: ({ active }) =>
              `Взят ответ «${optionName(active.id)}».`,
            onDragOver: ({ over }) =>
              over
                ? `Область: ${targetName(over.id)}.`
                : 'Ответ вне области размещения.',
            onDragEnd: ({ active, over }) =>
              over
                ? `Ответ «${optionName(active.id)}» размещён: ${targetName(over.id)}.`
                : 'Перенос отменён: область не выбрана.',
            onDragCancel: () => 'Перенос отменён. Ответы не изменены.',
          },
        }}
        onDragStart={({ active }) => setActiveId(String(active.id))}
        onDragCancel={() => setActiveId(null)}
        onDragEnd={({ active, over }) => {
          setActiveId(null)
          const targetId = over?.data.current?.targetId
          if (
            !disabled &&
            typeof targetId === 'string' &&
            question.targets.some((target) => target.id === targetId) &&
            options.some((option) => option.id === active.id)
          )
            assign(targetId, String(active.id))
        }}
      >
        <Stack gap="sm" aria-label="Карточки ответов">
          {options.map((option) => (
            <DraggableAnswer
              key={option.id}
              option={option}
              disabled={disabled}
              assigned={
                question.targets.find(
                  (target) => value[target.id] === option.id,
                )?.text
              }
            />
          ))}
        </Stack>
        <Stack gap="md">
          {question.targets.map((target) => (
            <Target
              key={target.id}
              target={target}
              options={options}
              value={value[target.id] ?? null}
              onChange={(id) => assign(target.id, id)}
              active={Boolean(activeId)}
              disabled={disabled}
            />
          ))}
        </Stack>
        <DragOverlay dropAnimation={null}>
          {activeId ? (
            <Paper
              shadow="lg"
              withBorder
              radius="lg"
              p="md"
              className={styles.overlay}
            >
              <Text fw={600}>{optionName(activeId)}</Text>
            </Paper>
          ) : null}
        </DragOverlay>
      </DndContext>
      <Text role="status" aria-live="polite" size="sm" c="dimmed">
        {announcement}
      </Text>
    </Stack>
  )
}
