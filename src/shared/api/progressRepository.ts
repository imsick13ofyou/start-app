import {
  emptyProgress,
  type ProgressSnapshot,
} from '../../entities/onboarding/model.ts'
import { ApiClient, ApiError } from './client.ts'

export interface ProgressRepository {
  getProgress(signal?: AbortSignal): Promise<unknown>
  saveProgress(progress: ProgressSnapshot, signal?: AbortSignal): Promise<void>
  resetProgress(signal?: AbortSignal): Promise<void>
}
/** Хранит единый снимок пользователя через API без локального дубля. */
export class HttpProgressRepository implements ProgressRepository {
  private readonly client: ApiClient

  constructor(client: ApiClient) {
    this.client = client
  }

  /** Загружает JSON без обёртки; только 404 означает новый маршрут. */
  async getProgress(signal?: AbortSignal): Promise<unknown> {
    try {
      return await this.client.request<unknown>('/api/progress', { signal })
    } catch (error) {
      if (error instanceof ApiError && error.status === 404)
        return emptyProgress()
      throw error
    }
  }

  /** Полностью заменяет серверный снимок; частичного обновления API не имеет. */
  async saveProgress(
    progress: ProgressSnapshot,
    signal?: AbortSignal,
  ): Promise<void> {
    await this.client.request<{ message: string }>('/api/progress', {
      method: 'PUT',
      body: progress,
      signal,
    })
  }

  /** Удаляет снимок; пустой ответ 204 обрабатывает клиент. */
  async resetProgress(signal?: AbortSignal): Promise<void> {
    await this.client.request<void>('/api/progress', {
      method: 'DELETE',
      signal,
    })
  }
}
/** Выбирает адаптер хранения в одном месте. */
export function createProgressRepository(
  client: ApiClient,
): ProgressRepository {
  return new HttpProgressRepository(client)
}
