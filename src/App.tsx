import { useEffect, useState } from 'react'
import {
  ActionIcon,
  Alert,
  Button,
  Progress,
  useComputedColorScheme,
  useMantineColorScheme,
} from '@mantine/core'
import { Link, Outlet, useNavigate, useParams } from '@tanstack/react-router'
import {
  IconArrowLeft,
  IconArrowRight,
  IconArrowUpRight,
  IconBook,
  IconBuilding,
  IconBulb,
  IconCheck,
  IconFileText,
  IconHeart,
  IconLock,
  IconMoon,
  IconRocket,
  IconSchool,
  IconSparkles,
  IconSun,
  IconTrophy,
  IconUsers,
} from '@tabler/icons-react'
import { blocks } from './entities/onboarding/content'
import {
  getCelebrationLevel,
  isAvailable,
  orderedPoints,
  isBlockTestAvailable,
} from './entities/onboarding/model'
import { ContinueButton } from './widgets/progress-navigation/ContinueButton'
import { CelebrationArt } from './shared/ui/celebration/CelebrationArt'
import { useProgress } from './app/progress'
import { useAuth } from './app/auth'
import { LessonContent } from './widgets/lesson-content/LessonContent'
import styles from './App.module.css'
const points = orderedPoints(blocks)
const blockIcons: Record<string, typeof IconSchool> = {
  start: IconRocket,
  study: IconBook,
  documents: IconFileText,
  campus: IconBuilding,
  life: IconUsers,
}
const labels = {
  not_started: 'Не начато',
  in_progress: 'В процессе',
  completed: 'Пройдено',
}
function countDone(progress: ReturnType<typeof useProgress>['progress']) {
  return points.filter((p) => progress.points[p.id]?.status === 'completed')
    .length
}
function Bar({ value, label }: { value: number; label: string }) {
  return <Progress value={value} size="sm" radius="xl" aria-label={label} />
}
function ThemeToggle() {
  const { setColorScheme } = useMantineColorScheme()
  const scheme = useComputedColorScheme('light')
  const dark = scheme === 'dark'
  return (
    <ActionIcon
      className={styles.themeToggle}
      variant="default"
      size="lg"
      radius="xl"
      onClick={() => setColorScheme(dark ? 'light' : 'dark')}
      aria-label={dark ? 'Включить светлую тему' : 'Включить тёмную тему'}
      title={dark ? 'Включить светлую тему' : 'Включить тёмную тему'}
    >
      {dark ? (
        <IconSun size={20} aria-hidden="true" />
      ) : (
        <IconMoon size={20} aria-hidden="true" />
      )}
    </ActionIcon>
  )
}
/** Общая оболочка и навигация. */
export function Layout() {
  const { progress, loading, ready, saving, error, retry } = useProgress()
  const { session, logout } = useAuth()
  const [loggingOut, setLoggingOut] = useState(false)
  const [logoutError, setLogoutError] = useState<string | null>(null)
  const done = countDone(progress)
  return (
    <>
      <header className={styles.header}>
        <div className={styles.headerInner}>
          <Link to="/" className={styles.brand}>
            <span className={styles.brandMark}>
              <IconSchool size={26} aria-hidden="true" />
            </span>
            <span>
              старт <span className={styles.brandAccent}>в вузе</span>
              <small>твой гид по университету</small>
            </span>
          </Link>
          <nav className={styles.nav} aria-label="Основная навигация">
            <Link to="/roadmap">Маршрут</Link>
            <Link to="/reference">Справочник</Link>
            <Link to="/achievements">Достижения</Link>
          </nav>
          <ThemeToggle />
          <Button
            variant="subtle"
            size="xs"
            title={`Выполнен вход: ${session.user.email}`}
            loading={loggingOut}
            disabled={saving || (ready && Boolean(error))}
            onClick={async () => {
              setLoggingOut(true)
              setLogoutError(null)
              try {
                await logout()
              } catch (error) {
                setLogoutError(
                  error instanceof Error
                    ? error.message
                    : 'Не удалось выйти. Попробуй снова.',
                )
              } finally {
                setLoggingOut(false)
              }
            }}
          >
            Выйти
          </Button>
          <div className={styles.headerProgress}>
            <div>
              <span>ТВОЙ ПРОГРЕСС</span>
              <strong>
                {done} <em>/ {points.length}</em>
              </strong>
            </div>
            <Bar
              value={(done / points.length) * 100}
              label={`Пройдено ${done} из ${points.length} тем`}
            />
          </div>
        </div>
      </header>
      {error && (
        <Alert
          color="red"
          title={
            ready
              ? 'Не удалось сохранить прогресс'
              : 'Не удалось загрузить прогресс'
          }
        >
          {error}{' '}
          {ready &&
            'Изменения пока остаются только на этой странице. Не закрывай её до сохранения.'}
          <Button
            variant="light"
            size="xs"
            ml="sm"
            onClick={retry}
            loading={loading || saving}
          >
            Повторить
          </Button>
        </Alert>
      )}
      {logoutError && (
        <Alert color="red" title="Не удалось выйти">
          {logoutError}
        </Alert>
      )}
      {ready && (
        <div role="status" className={styles.syncStatus}>
          {saving
            ? 'Сохраняем прогресс…'
            : error
              ? 'Есть несохранённые изменения'
              : 'Прогресс синхронизирован'}
        </div>
      )}
      {loading ? (
        <main className={styles.loading}>Загружаем твой маршрут…</main>
      ) : !ready ? (
        <main className={styles.empty}>
          <h1>Маршрут пока недоступен</h1>
          <p>Повтори загрузку, чтобы продолжить с сохранённого места.</p>
        </main>
      ) : (
        <div className={styles.routeContent}>
          <Outlet />
        </div>
      )}
      <footer className={styles.footer}>
        Учебный прототип · Не является официальным сервисом НИТУ МИСИС
      </footer>
    </>
  )
}
/** Экран знакомства с приложением. */
export function Welcome() {
  const { progress } = useProgress()
  const started = points.some(
    (p) => progress.points[p.id]?.status !== 'not_started',
  )
  const done = countDone(progress)
  return (
    <main className={styles.welcome}>
      <div className={styles.welcomeCopy}>
        <span className={styles.eyebrow}>
          <IconSparkles
            className={styles.inlineIcon}
            size={16}
            aria-hidden="true"
          />{' '}
          ТВОЙ ПЕРВЫЙ ШАГ В МИСИС
        </span>
        <h1>
          В университете
          <br />
          <span>всё получится.</span>
        </h1>
        <p>
          Новый этап начинается здесь. Разберёмся вместе, как устроен
          университет и где найти всё важное.
        </p>
        <div className={styles.welcomeActions}>
          <Button component={Link} to="/roadmap" size="lg" radius="xl">
            {started ? 'Продолжить маршрут' : 'Начать знакомство'}{' '}
            <IconArrowRight
              className={styles.inlineIcon}
              size={18}
              aria-hidden="true"
            />
          </Button>
          <span>15 тем · в своём темпе</span>
        </div>
        <div className={styles.welcomeNote}>
          <span>
            <IconBulb size={27} aria-hidden="true" />
          </span>
          <p>
            <strong>Не нужно запоминать всё сразу.</strong>
            <br />
            Пройденные темы всегда будут под рукой.
          </p>
        </div>
      </div>
      <div className={styles.heroArt} aria-hidden="true">
        <div className={styles.orbitOne} />
        <div className={styles.orbitTwo} />
        <div className={styles.heroCard}>
          <div className={styles.heroCardTop}>
            ТВОЙ МАРШРУТ{' '}
            <span>
              <IconSparkles size={22} aria-hidden="true" />
            </span>
          </div>
          <div className={styles.heroDots}>
            <i>
              <IconCheck size={26} aria-hidden="true" />
            </i>
            <i>
              <IconSparkles size={26} aria-hidden="true" />
            </i>
            <i>
              <IconHeart size={26} aria-hidden="true" />
            </i>
          </div>
          <strong>
            Всё начинается
            <br />с первого шага
          </strong>
          <small>{done} из 15 тем пройдено</small>
          <Bar value={(done / 15) * 100} label="Прогресс" />
        </div>
        <div className={styles.floatStar}>
          <IconSparkles size={42} aria-hidden="true" />
        </div>
        <div className={styles.floatBadge}>
          <IconSparkles size={26} aria-hidden="true" />
          <small>
            новый
            <br />
            этап
          </small>
        </div>
      </div>
    </main>
  )
}
/** Последовательный маршрут по темам. */
export function Roadmap() {
  const { progress, reset } = useProgress()
  const done = countDone(progress)
  const completedBlocks = blocks.filter(
    (block) => progress.blocks[block.id] === 'completed',
  ).length
  const overall =
    ((done + completedBlocks) / (points.length + blocks.length)) * 100
  return (
    <main className={styles.page}>
      <div className={styles.intro}>
        <div>
          <span className={styles.eyebrow}>ТВОЙ ПУТЕВОДИТЕЛЬ</span>
          <h1>
            Шаг за шагом <span>знакомься с МИСИС</span>
          </h1>
          <p>
            Узнай, где смотреть расписание, как получить справку и куда
            обращаться за помощью. Проходи темы в удобном темпе.
          </p>
        </div>
        <div className={styles.summary}>
          <span>ОБЩИЙ ПРОГРЕСС</span>
          <strong>
            {Math.round(overall)}
            <small>%</small>
          </strong>
          <Bar value={overall} label="Общий прогресс: темы и итоговые тесты" />
          <p>
            {done} из {points.length} тем пройдено
            <br />
            Тесты: {completedBlocks} из {blocks.length}
          </p>
        </div>
      </div>
      {blocks.every((block) => progress.blocks[block.id] === 'completed') ? (
        <div className={styles.roadmapComplete}>
          <Button component={Link} to="/completion" radius="xl">
            Посмотреть итоги маршрута{' '}
            <IconArrowRight
              className={styles.inlineIcon}
              size={18}
              aria-hidden="true"
            />
          </Button>
        </div>
      ) : (
        <div className={styles.roadmapComplete}>
          <ContinueButton progress={progress} />
        </div>
      )}
      <div className={styles.roadmapLayout}>
        <div className={styles.path}>
          {blocks.map((block, bi) => {
            const BlockIcon = blockIcons[block.icon] ?? IconSchool
            const completed = block.points.filter(
              (p) => progress.points[p.id].status === 'completed',
            ).length
            return (
              <section
                key={block.id}
                id={`block-${block.id}`}
                className={styles.block}
              >
                <div className={`${styles.blockHeader} ${styles[block.theme]}`}>
                  <div className={styles.blockProgress} aria-hidden="true">
                    <span
                      style={{
                        width: `${((completed + (progress.blocks[block.id] === 'completed' ? 1 : 0)) / (block.points.length + 1)) * 100}%`,
                      }}
                    />
                  </div>
                  <div className={styles.blockIcon}>
                    <BlockIcon size={28} aria-hidden="true" />
                  </div>
                  <div>
                    <span>
                      РАЗДЕЛ 0{bi + 1} · {completed} / {block.points.length}
                    </span>
                    <h2>{block.title}</h2>
                    <p>{block.description}</p>
                  </div>
                  <div
                    className={styles.blockCount}
                    aria-label={`Пройдено ${completed} из ${block.points.length} тем`}
                  >
                    {progress.blocks[block.id] === 'completed' ? (
                      <IconCheck size={22} aria-hidden="true" />
                    ) : (
                      `${completed}/3`
                    )}
                  </div>
                </div>
                <div className={styles.nodes}>
                  {block.points.map((point, i) => {
                    const status = progress.points[point.id].status
                    const available = isAvailable(point.id, progress, blocks)
                    return (
                      <div
                        className={`${styles.nodeRow} ${i === 1 ? styles.offset : ''}`}
                        key={point.id}
                      >
                        <div className={styles.nodeConnector} />
                        {available ? (
                          <Link
                            to="/lesson/$pointId"
                            params={{ pointId: point.id }}
                            className={`${styles.node} ${status === 'completed' ? styles.nodeDone : status === 'in_progress' ? styles.nodeInProgress : styles.nodeActive}`}
                            aria-label={`${point.title}: ${labels[status]}`}
                          >
                            {status === 'completed' ? (
                              <IconCheck size={24} aria-hidden="true" />
                            ) : (
                              i + 1
                            )}
                          </Link>
                        ) : (
                          <span
                            className={`${styles.node} ${styles.nodeLocked}`}
                            aria-label={`${point.title}: недоступно`}
                          >
                            <IconLock size={22} aria-hidden="true" />
                          </span>
                        )}
                        <div className={styles.nodeText}>
                          <span>
                            {!available
                              ? 'ЗАКРЫТО'
                              : status === 'in_progress'
                                ? 'ПРОДОЛЖИТЬ'
                                : status === 'completed'
                                  ? 'ПРОЙДЕНО'
                                  : 'СЛЕДУЮЩИЙ ШАГ'}
                          </span>
                          <h3>{point.title}</h3>
                          <p>{point.description}</p>
                        </div>
                      </div>
                    )
                  })}
                  <div className={styles.testNode}>
                    {isBlockTestAvailable(block.id, progress, blocks) ? (
                      <Button
                        radius="xl"
                        variant={
                          progress.blocks[block.id] === 'completed'
                            ? 'light'
                            : 'filled'
                        }
                        renderRoot={(props) => (
                          <Link
                            {...props}
                            to="/test/$blockId"
                            params={{ blockId: block.id }}
                          />
                        )}
                      >
                        {progress.blocks[block.id] === 'completed'
                          ? 'Повторить итоговый тест'
                          : 'Пройти итоговый тест'}
                      </Button>
                    ) : (
                      <span>
                        <IconLock size={16} aria-hidden="true" /> Итоговый тест
                        — после всех тем раздела
                      </span>
                    )}
                    <p>
                      {progress.blocks[block.id] === 'completed'
                        ? 'Раздел завершён'
                        : 'Для открытия следующего раздела ответь на все вопросы теста без ошибок.'}
                    </p>
                  </div>
                </div>
              </section>
            )
          })}
        </div>
        <aside className={styles.sidebar}>
          <div className={styles.sideCard}>
            <div className={styles.sideIcon}>
              <IconSparkles size={25} aria-hidden="true" />
            </div>
            <h3>Всё получится!</h3>
            <p>
              Двигайся постепенно — каждая открытая тема останется в
              справочнике.
            </p>
            <ContinueButton progress={progress} fullWidth />
          </div>
          <div className={styles.sideHint}>
            <strong>
              <IconBulb
                className={styles.inlineIcon}
                size={17}
                aria-hidden="true"
              />{' '}
              Полезно знать
            </strong>
            <p>
              Ссылки ведут на официальный сайт университета. Проверяй там
              актуальные условия.
            </p>
          </div>
          <button
            className={styles.reset}
            onClick={() => {
              if (
                window.confirm(
                  'Начать маршрут заново? Сохранённый прогресс будет удалён.',
                )
              )
                reset()
            }}
          >
            Сбросить прогресс
          </button>
        </aside>
      </div>
    </main>
  )
}
/** Пошаговый просмотр темы и сохранение позиции. */
export function Lesson() {
  const { pointId } = useParams({ strict: false })
  return <LessonScreen key={pointId} pointId={pointId} />
}

function LessonScreen({ pointId }: { pointId?: string }) {
  const { progress, update } = useProgress()
  const navigate = useNavigate()
  const point = points.find((p) => p.id === pointId)
  const available = point ? isAvailable(point.id, progress, blocks) : false
  const saved = point ? progress.points[point.id] : undefined
  const [finished, setFinished] = useState(false)
  const [topicCelebration, setTopicCelebration] = useState(false)
  useEffect(() => {
    if (point && available && saved?.status === 'not_started')
      update(point.id, { status: 'in_progress' })
  }, [point, available, saved?.status, update])
  if (!point || !saved || !available)
    return (
      <main className={styles.empty}>
        <h1>{point ? 'Эта тема пока закрыта' : 'Тема не найдена'}</h1>
        <p>
          {point
            ? 'Сначала пройди предыдущие шаги маршрута.'
            : 'Проверь адрес или вернись к маршруту.'}
        </p>
        <Button component={Link} to="/roadmap" radius="xl">
          К маршруту
        </Button>
      </main>
    )
  const block = blocks.find((b) => b.id === point.blockId)!
  const BlockIcon = blockIcons[block.icon] ?? IconSchool
  const index = saved.cardIndex
  const card = point.cards[index]
  const cardKey = `${point.id}:${index}`
  const pointIndex = points.indexOf(point)
  const next = points[pointIndex + 1]
  const lastInBlock = !next || next.blockId !== point.blockId
  const move = (cardIndex: number) => {
    update(point.id, { cardIndex })
  }
  if (finished)
    return (
      <>
        <main className={styles.empty}>
          {topicCelebration && <CelebrationArt level="topic" />}
          <span className={styles.eyebrow}>ЕЩЁ ОДИН ШАГ</span>
          <h1>Тема пройдена!</h1>
          <p>Ты всегда можешь вернуться к ней в справочнике.</p>
          <div className={styles.actions}>
            <Button component={Link} to="/roadmap" variant="light" radius="xl">
              К маршруту
            </Button>
            {lastInBlock ? (
              <Button
                radius="xl"
                renderRoot={(props) => (
                  <Link
                    {...props}
                    to="/test/$blockId"
                    params={{ blockId: block.id }}
                  />
                )}
              >
                К итоговому тесту раздела
              </Button>
            ) : next ? (
              <Button
                onClick={() => {
                  setFinished(false)
                  setTopicCelebration(false)
                  void navigate({
                    to: '/lesson/' + next.id,
                    viewTransition: false,
                  })
                }}
                radius="xl"
              >
                Следующая тема{' '}
                <IconArrowRight
                  className={styles.inlineIcon}
                  size={18}
                  aria-hidden="true"
                />
              </Button>
            ) : (
              <Button component={Link} to="/completion" radius="xl">
                Завершить маршрут{' '}
                <IconArrowRight
                  className={styles.inlineIcon}
                  size={18}
                  aria-hidden="true"
                />
              </Button>
            )}
          </div>
        </main>
      </>
    )
  return (
    <main className={styles.lesson}>
      <Link to="/roadmap" className={styles.back}>
        <IconArrowLeft
          className={styles.inlineIcon}
          size={17}
          aria-hidden="true"
        />{' '}
        К маршруту
      </Link>
      <div className={styles.lessonTop}>
        <span>
          {block.title} · ТЕМА {pointIndex + 1} ИЗ {points.length}
        </span>
        <span>
          {index + 1} / {point.cards.length}
        </span>
      </div>
      <Bar
        value={((index + 1) / point.cards.length) * 100}
        label={`Карточка ${index + 1} из ${point.cards.length}`}
      />
      <div className={styles.lessonTitle}>
        <span className={styles.lessonIcon}>
          <BlockIcon size={30} aria-hidden="true" />
        </span>
        <div>
          <span className={styles.eyebrow}>
            {saved.status === 'completed' ? 'ПОВТОРЕНИЕ ТЕМЫ' : 'ЗНАКОМИМСЯ'}
          </span>
          <h1>{point.title}</h1>
        </div>
      </div>
      <article className={styles.lessonCard}>
        <span className={styles.cardNumber}>
          0{index + 1} / 0{point.cards.length}
        </span>
        <h2>{card.title}</h2>
        <LessonContent key={cardKey} point={point} card={card} />
      </article>
      <div className={styles.lessonActions}>
        <Button
          variant="subtle"
          radius="xl"
          disabled={index === 0}
          onClick={() => move(index - 1)}
        >
          <IconArrowLeft
            className={styles.inlineIcon}
            size={18}
            aria-hidden="true"
          />{' '}
          Назад
        </Button>
        {index < point.cards.length - 1 ? (
          <Button radius="xl" size="md" onClick={() => move(index + 1)}>
            Продолжить{' '}
            <IconArrowRight
              className={styles.inlineIcon}
              size={18}
              aria-hidden="true"
            />
          </Button>
        ) : (
          <Button
            radius="xl"
            size="md"
            onClick={() => {
              const level = getCelebrationLevel(progress, blocks, point.id)
              update(point.id, {
                status: 'completed',
                completedAt: saved.completedAt ?? new Date().toISOString(),
              })
              setTopicCelebration(level === 'topic')
              setFinished(true)
            }}
          >
            Завершить тему{' '}
            <IconCheck
              className={styles.inlineIcon}
              size={18}
              aria-hidden="true"
            />
          </Button>
        )}
      </div>
    </main>
  )
}
/** Итоговый экран завершённого маршрута. */
export function Completion() {
  const { progress } = useProgress()
  const done = countDone(progress)
  if (!blocks.every((block) => progress.blocks[block.id] === 'completed'))
    return (
      <main className={styles.empty}>
        <h1>Всё ещё впереди!</h1>
        <p>
          Изучи все темы и пройди итоговый тест каждого раздела, чтобы закончить
          маршрут.
        </p>
        <Button component={Link} to="/roadmap">
          К маршруту
        </Button>
      </main>
    )
  return (
    <main className={styles.empty}>
      <div className={styles.celebrate}>
        <IconTrophy size={60} aria-hidden="true" />
      </div>
      <span className={styles.eyebrow}>МАРШРУТ ЗАВЕРШЁН · 100%</span>
      <h1>Поздравляем!</h1>
      <p>
        Ты познакомился с основной экосистемой университета. Возвращайся в любой
        момент, если понадобится вспомнить, где найти информацию или куда
        обратиться.
      </p>
      <strong>
        {done} из {points.length} тем пройдено
      </strong>
      <div className={styles.actions}>
        <Button component={Link} to="/roadmap" variant="light" radius="xl">
          Посмотреть маршрут
        </Button>
        <Button component={Link} to="/reference" radius="xl">
          Открыть справочник{' '}
          <IconArrowRight
            className={styles.inlineIcon}
            size={18}
            aria-hidden="true"
          />
        </Button>
      </div>
    </main>
  )
}
/** Справочник ранее открытых тем. */
export function Reference() {
  const { progress } = useProgress()
  const opened = points.filter(
    (p) => progress.points[p.id].status !== 'not_started',
  )
  return (
    <main className={styles.reference}>
      <span className={styles.eyebrow}>ВСЁ В ОДНОМ МЕСТЕ</span>
      <h1>Твой справочник</h1>
      <p>Возвращайся к открытым темам и нужным ссылкам в любой момент.</p>
      {opened.length === 0 ? (
        <div className={styles.refEmpty}>
          <h2>Здесь пока пусто</h2>
          <p>Открой первую тему, и она появится в справочнике.</p>
          <Button component={Link} to="/roadmap" radius="xl">
            К маршруту
          </Button>
        </div>
      ) : (
        blocks.map((block) => {
          const BlockIcon = blockIcons[block.icon] ?? IconSchool
          const items = block.points.filter(
            (p) => progress.points[p.id].status !== 'not_started',
          )
          return items.length ? (
            <section key={block.id} className={styles.refSection}>
              <h2>
                <span>
                  <BlockIcon
                    className={styles.inlineIcon}
                    size={22}
                    aria-hidden="true"
                  />
                </span>{' '}
                {block.title}
              </h2>
              {items.map((point) => (
                <div className={styles.refItem} key={point.id}>
                  <div>
                    <Link to="/lesson/$pointId" params={{ pointId: point.id }}>
                      {point.title}{' '}
                      <IconArrowRight
                        className={styles.inlineIcon}
                        size={16}
                        aria-hidden="true"
                      />
                    </Link>
                    <p>
                      {point.description} ·{' '}
                      {labels[progress.points[point.id].status]}
                    </p>
                  </div>
                  <a
                    href={point.sources[0].url}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={`Официальный источник: ${point.title}`}
                  >
                    Источник{' '}
                    <IconArrowUpRight
                      className={styles.inlineIcon}
                      size={16}
                      aria-hidden="true"
                    />
                  </a>
                </div>
              ))}
            </section>
          ) : null
        })
      )}
    </main>
  )
}
/** Страница неизвестного маршрута. */
export function NotFound() {
  return (
    <main className={styles.empty}>
      <h1>Страница не найдена</h1>
      <p>Кажется, такой страницы нет. Вернёмся к маршруту?</p>
      <Button component={Link} to="/roadmap">
        К маршруту
      </Button>
    </main>
  )
}
