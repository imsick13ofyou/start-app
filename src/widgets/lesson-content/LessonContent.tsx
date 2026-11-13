import { IconArrowUpRight } from '@tabler/icons-react'
import type {
  ContentCard,
  OnboardingPoint,
} from '../../entities/onboarding/model'
import styles from './LessonContent.module.css'

/** Отображает содержимое карточки и связанные источники, не изменяя учебный прогресс. */
export function LessonContent({
  point,
  card,
}: {
  point: OnboardingPoint
  card: ContentCard
}) {
  const sources = point.sources
  const uniqueSources = [
    ...new Map(sources.map((source) => [source.url, source])).values(),
  ]
  return (
    <>
      {card.type === 'text' && <p>{card.text}</p>}
      {card.type === 'steps' && (
        <ol>
          {card.steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      )}
      <div className={styles.source}>
        <span>
          <IconArrowUpRight size={22} aria-hidden="true" />
        </span>
        <div>
          <strong>Проверь на официальном сайте</strong>
          <p>
            Актуальные подробности и условия — у университета. Ссылки откроются
            в новой вкладке.
          </p>
          {uniqueSources.map((source) => (
            <a
              key={source.url}
              href={source.url}
              target="_blank"
              rel="noreferrer"
            >
              {source.title} <IconArrowUpRight size={16} aria-hidden="true" />
            </a>
          ))}
        </div>
      </div>
    </>
  )
}
