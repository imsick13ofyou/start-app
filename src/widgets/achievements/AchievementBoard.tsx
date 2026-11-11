import { useState } from 'react'
import {
  Badge,
  Button,
  Card,
  Group,
  Modal,
  Progress,
  SegmentedControl,
  SimpleGrid,
  Stack,
  Text,
  Title,
} from '@mantine/core'
import { Link } from '@tanstack/react-router'
import {
  IconAward,
  IconBook,
  IconBuilding,
  IconCheck,
  IconFileText,
  IconLock,
  IconRocket,
  IconTrophy,
  IconUsers,
} from '@tabler/icons-react'
import { blocks } from '../../entities/onboarding/content'
import {
  getAchievements,
  type Achievement,
} from '../../entities/onboarding/achievements'
import { useProgress } from '../../app/progress'
import styles from './AchievementBoard.module.css'

const icons = {
  first: IconRocket,
  study: IconBook,
  documents: IconFileText,
  campus: IconBuilding,
  life: IconUsers,
}

function Emblem({ achievement }: { achievement: Achievement }) {
  const Icon =
    achievement.kind === 'program'
      ? IconTrophy
      : achievement.kind === 'first'
        ? IconRocket
        : (icons[achievement.blockId as keyof typeof icons] ?? IconAward)
  return (
    <span
      className={`${styles.emblem} ${achievement.unlocked ? styles.earned : styles.locked}`}
      aria-hidden="true"
    >
      <Icon size={38} stroke={1.6} />
      <span className={styles.status}>
        {achievement.unlocked ? (
          <IconCheck size={14} />
        ) : (
          <IconLock size={14} />
        )}
      </span>
    </span>
  )
}

/** Показывает коллекцию наград, условия получения и путь к следующему достижению. */
export function AchievementBoard() {
  const { progress } = useProgress()
  const [filter, setFilter] = useState('all')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const achievements = getAchievements(progress, blocks)
  const earned = achievements.filter((item) => item.unlocked).length
  const selected = achievements.find((item) => item.id === selectedId)
  const visible = achievements.filter(
    (item) =>
      filter === 'all' ||
      (filter === 'earned' ? item.unlocked : !item.unlocked),
  )
  const next = achievements.find((item) => !item.unlocked)

  return (
    <main className={styles.page}>
      <span className={styles.eyebrow}>ТВОЯ КОЛЛЕКЦИЯ</span>
      <Title order={1} className={styles.title}>
        Маленькие шаги.
        <br />
        Большое знакомство.
      </Title>
      <Text className={styles.lead}>
        Каждая награда — часть твоего пути по университету. Проходи темы в своём
        темпе и собирай значки за завершённые разделы.
      </Text>
      <Card className={styles.summary} radius="xl" padding="xl" withBorder>
        <Group justify="space-between" align="flex-start" gap="lg">
          <Stack gap={8} style={{ flex: 1, minWidth: 160 }}>
            <Text fw={700}>
              Получено {earned} из {achievements.length} наград
            </Text>
            <Progress
              value={
                achievements.length ? (earned / achievements.length) * 100 : 0
              }
              aria-label={`Получено ${earned} из ${achievements.length} наград`}
              radius="xl"
            />
            <Text size="sm" c="dimmed">
              {next
                ? `Ближайшая награда: «${next.title}»`
                : 'Вся коллекция собрана. Нужные сведения всегда есть в справочнике.'}
            </Text>
          </Stack>
          {next?.nextPointId ? (
            <Button
              renderRoot={(props) => (
                <Link
                  {...props}
                  to="/lesson/$pointId"
                  params={{ pointId: next.nextPointId! }}
                />
              )}
              radius="xl"
            >
              Продолжить маршрут
            </Button>
          ) : (
            <Button component={Link} to="/reference" radius="xl">
              Открыть справочник
            </Button>
          )}
        </Group>
      </Card>
      <Group justify="space-between" gap="md" mb="xl">
        <Title order={2} size="h3">
          Доска достижений
        </Title>
        <SegmentedControl
          aria-label="Показать достижения"
          value={filter}
          onChange={setFilter}
          data={[
            { label: 'Все', value: 'all' },
            { label: 'Получены', value: 'earned' },
            { label: 'Впереди', value: 'future' },
          ]}
        />
      </Group>
      {visible.length ? (
        <SimpleGrid cols={{ base: 1, xs: 2, md: 3 }} spacing="lg">
          {visible.map((item) => (
            <Card
              key={item.id}
              className={`${styles.card} ${item.unlocked ? styles.earnedCard : ''}`}
              radius="xl"
              padding="xl"
              withBorder
            >
              <Group justify="space-between" mb="lg">
                <Emblem achievement={item} />
                <Badge variant="light" color={item.unlocked ? 'green' : 'gray'}>
                  {item.unlocked ? 'Получено' : 'Впереди'}
                </Badge>
              </Group>
              <Title order={3} size="h4" mb="xs">
                {item.title}
              </Title>
              <Text size="sm" c="dimmed" className={styles.description}>
                {item.unlocked ? item.description : item.requirement}
              </Text>
              <div className={styles.cardBottom}>
                <Group justify="space-between" mb={6}>
                  <Text size="xs" c="dimmed">
                    {item.kind === 'first' ? 'Первая тема' : 'Темы пройдены'}
                  </Text>
                  <Text size="xs" fw={700}>
                    {item.completed} / {item.total}
                  </Text>
                </Group>
                <Progress
                  value={item.total ? (item.completed / item.total) * 100 : 0}
                  aria-label={`${item.title}: пройдено ${item.completed} из ${item.total}`}
                  radius="xl"
                />
                <Button
                  mt="lg"
                  variant="light"
                  radius="xl"
                  fullWidth
                  onClick={() => setSelectedId(item.id)}
                  aria-label={`Подробнее о награде «${item.title}»`}
                >
                  {item.unlocked ? 'Посмотреть награду' : 'Как получить'}
                </Button>
              </div>
            </Card>
          ))}
        </SimpleGrid>
      ) : (
        <Card padding="xl" radius="xl" withBorder>
          <Text>
            {filter === 'earned'
              ? 'Пока нет полученных наград. Заверши первую тему — и здесь появится твой первый значок.'
              : 'Все награды уже получены. Можно вернуться к любой теме в справочнике.'}
          </Text>
        </Card>
      )}
      <Text size="sm" c="dimmed" mt="xl">
        Награды отмечают прохождение тем, а не оценку знаний. Они сохраняются
        вместе с прогрессом на этом устройстве. Сброс маршрута обнулит
        коллекцию.
      </Text>
      <Modal
        opened={Boolean(selected)}
        onClose={() => setSelectedId(null)}
        title="Достижение"
        centered
        radius="xl"
        closeButtonProps={{ 'aria-label': 'Закрыть достижение' }}
      >
        {selected && (
          <Stack align="center" ta="center" gap="md">
            <Emblem achievement={selected} />
            <Badge variant="light" color={selected.unlocked ? 'green' : 'gray'}>
              {selected.unlocked ? 'Награда получена' : 'Ещё впереди'}
            </Badge>
            <Title order={2} size="h3">
              {selected.title}
            </Title>
            <Text>
              {selected.unlocked ? selected.description : selected.requirement}
            </Text>
            {selected.unlockedAt && (
              <Text size="sm" c="dimmed">
                Получено{' '}
                {new Intl.DateTimeFormat('ru-RU', {
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                }).format(new Date(selected.unlockedAt))}
              </Text>
            )}
            <Text size="sm" c="dimmed">
              Пройдено тем: {selected.completed} из {selected.total}
            </Text>
            {selected.unlocked ? (
              <Button
                component={Link}
                to="/reference"
                radius="xl"
                onClick={() => setSelectedId(null)}
              >
                Вернуться к полезным сведениям
              </Button>
            ) : (
              selected.nextPointId && (
                <Button
                  renderRoot={(props) => (
                    <Link
                      {...props}
                      to="/lesson/$pointId"
                      params={{ pointId: selected.nextPointId! }}
                    />
                  )}
                  radius="xl"
                  onClick={() => setSelectedId(null)}
                >
                  Продолжить маршрут
                </Button>
              )
            )}
          </Stack>
        )}
      </Modal>
    </main>
  )
}
