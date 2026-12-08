export type User = { id: string; email: string }
export type Session = { user: User; token: string; expiresAt: string }
export type Credentials = { email: string; password: string }

/** Ошибка запроса с русским сообщением и HTTP-статусом (0 для сетевых ошибок). */
export class ApiError extends Error {
  readonly status: number

  constructor(message: string, status = 0) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

function errorMessage(status: number, message?: string): string {
  if (message === 'Invalid email or password')
    return 'Неверная почта или пароль.'
  switch (status) {
    case 400:
      return 'Сервер отклонил данные. Проверь заполненные поля и попробуй снова.'
    case 401:
      return 'Сессия истекла. Войди снова.'
    case 403:
      return 'Нет доступа к этим данным.'
    case 404:
      return 'Данные не найдены.'
    case 409:
      return 'Эта почта уже зарегистрирована. Попробуй войти.'
    case 413:
      return 'Данные слишком большие для сохранения.'
    case 415:
      return 'Сервер не поддерживает формат запроса.'
    case 429:
      return 'Слишком много попыток входа. Попробуй через 15 минут.'
    case 503:
      return 'Сервер временно занят. Попробуй немного позже.'
    default:
      return 'Не удалось выполнить запрос. Попробуй ещё раз.'
  }
}

/** Проверяет сохранённую сессию без предположений о содержимом непрозрачного токена. */
export function isSession(value: unknown): value is Session {
  if (!value || typeof value !== 'object') return false
  const session = value as Partial<Session>
  return (
    typeof session.token === 'string' &&
    session.token.length > 0 &&
    typeof session.expiresAt === 'string' &&
    Number.isFinite(Date.parse(session.expiresAt)) &&
    isUser(session.user)
  )
}

function isUser(value: unknown): value is User {
  if (!value || typeof value !== 'object') return false
  const user = value as Partial<User>
  return (
    typeof user.id === 'string' &&
    user.id.length > 0 &&
    typeof user.email === 'string'
  )
}

/** Единый JSON-клиент; экземпляр привязан к одному токену и не меняет владельца запросов. */
export class ApiClient {
  private readonly baseUrl: string
  private readonly token?: string
  private readonly onUnauthorized?: () => void

  constructor(baseUrl: string, token?: string, onUnauthorized?: () => void) {
    this.baseUrl = baseUrl.trim().replace(/\/+$/, '')
    this.token = token
    this.onUnauthorized = onUnauthorized
  }

  /** Выполняет запрос с тайм-аутом, отменой, Bearer-токеном и обработкой пустого ответа. */
  async request<T>(
    path: string,
    options: { method?: string; body?: unknown; signal?: AbortSignal } = {},
  ): Promise<T> {
    if (!this.baseUrl)
      throw new ApiError(
        'Не настроено подключение к серверу. Обратись к администратору приложения.',
      )
    const headers: Record<string, string> = { Accept: 'application/json' }
    if (this.token) headers.Authorization = `Bearer ${this.token}`
    if (options.body !== undefined) headers['Content-Type'] = 'application/json'
    let response: Response
    try {
      response = await fetch(`${this.baseUrl}${path}`, {
        method: options.method ?? 'GET',
        headers,
        body:
          options.body === undefined ? undefined : JSON.stringify(options.body),
        signal: options.signal
          ? AbortSignal.any([options.signal, AbortSignal.timeout(30000)])
          : AbortSignal.timeout(30000),
      })
    } catch (error) {
      if (options.signal?.aborted) throw error
      throw new ApiError(
        'Нет ответа от сервера. Проверь подключение к интернету и попробуй снова.',
      )
    }
    if (!response.ok) {
      if (response.status === 401 && this.token) this.onUnauthorized?.()
      const body: unknown = await response.json().catch(() => null)
      const message =
        body &&
        typeof body === 'object' &&
        'message' in body &&
        typeof body.message === 'string'
          ? body.message
          : undefined
      throw new ApiError(
        errorMessage(response.status, message),
        response.status,
      )
    }
    if (response.status === 204) return undefined as T
    try {
      return (await response.json()) as T
    } catch {
      throw new ApiError(
        'Сервер вернул некорректный ответ. Попробуй ещё раз.',
        response.status,
      )
    }
  }

  /** Создаёт сессию при входе или регистрации; отдельного обновления токена API не имеет. */
  async authenticate(
    mode: 'login' | 'register',
    credentials: Credentials,
  ): Promise<Session> {
    const response = await this.request<unknown>(`/api/auth/${mode}`, {
      method: 'POST',
      body: credentials,
    })
    if (!isSession(response) || Date.parse(response.expiresAt) <= Date.now())
      throw new ApiError(
        'Сервер вернул некорректную сессию. Попробуй войти снова.',
      )
    return response
  }

  /** Проверяет текущую сессию на сервере. */
  async getUser(signal?: AbortSignal): Promise<User> {
    const response = await this.request<{ user?: unknown }>('/api/auth/me', {
      signal,
    })
    if (!response || !isUser(response.user))
      throw new ApiError('Сервер вернул некорректные данные пользователя.')
    return response.user
  }

  /** Отзывает текущую сессию на сервере. */
  async logout(): Promise<void> {
    await this.request<void>('/api/auth/logout', { method: 'POST' })
  }
}
