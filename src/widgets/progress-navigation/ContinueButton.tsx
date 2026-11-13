import { Button } from '@mantine/core'
import { Link } from '@tanstack/react-router'
import {
  getNextStep,
  type ProgressSnapshot,
} from '../../entities/onboarding/model'
import { blocks } from '../../entities/onboarding/content'

/** Продолжает доступную тему или итоговый тест, учитывая блокировку следующего раздела. */
export function ContinueButton({
  progress,
  onNavigate,
  fullWidth,
}: {
  progress: ProgressSnapshot
  onNavigate?: () => void
  fullWidth?: boolean
}) {
  const next = getNextStep(progress, blocks)
  return (
    <Button
      radius="xl"
      fullWidth={fullWidth}
      onClick={onNavigate}
      renderRoot={(props) =>
        next?.type === 'topic' ? (
          <Link
            {...props}
            to="/lesson/$pointId"
            params={{ pointId: next.id }}
          />
        ) : next?.type === 'test' ? (
          <Link {...props} to="/test/$blockId" params={{ blockId: next.id }} />
        ) : (
          <Link {...props} to="/reference" />
        )
      }
    >
      {next?.type === 'test'
        ? 'К тесту раздела'
        : next
          ? 'Продолжить маршрут'
          : 'Открыть справочник'}
    </Button>
  )
}
