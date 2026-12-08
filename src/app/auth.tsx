/* eslint-disable react-refresh/only-export-components */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import {
  Alert,
  Anchor,
  Button,
  Container,
  Paper,
  PasswordInput,
  Stack,
  Text,
  TextInput,
  Title,
} from '@mantine/core'
import { notifications } from '@mantine/notifications'
import {
  ApiClient,
  ApiError,
  isSession,
  type Credentials,
  type Session,
} from '../shared/api/client'

const SESSION_KEY = 'progress-app:session:v1'
const baseUrl = import.meta.env.VITE_API_URL ?? ''

function readSession(): Session | null {
  try {
    const raw: unknown = JSON.parse(
      sessionStorage.getItem(SESSION_KEY) ?? 'null',
    )
    if (isSession(raw) && Date.parse(raw.expiresAt) > Date.now()) return raw
    sessionStorage.removeItem(SESSION_KEY)
  } catch {
    /* При недоступном хранилище вход работает в памяти текущей страницы. */
  }
  return null
}

function saveSession(session: Session | null) {
  try {
    if (session) sessionStorage.setItem(SESSION_KEY, JSON.stringify(session))
    else sessionStorage.removeItem(SESSION_KEY)
  } catch {
    notifications.show({
      color: 'orange',
      title: 'Хранилище браузера недоступно',
      message: session
        ? 'Сессия входа действует только на этой странице. После обновления может понадобиться повторный вход.'
        : 'Не удалось удалить сессию из браузера. При следующем открытии приложение проверит её на сервере.',
      closeButtonProps: { 'aria-label': 'Закрыть уведомление' },
    })
  }
}

type AuthContextValue = {
  session: Session
  client: ApiClient
  logout: () => Promise<void>
}
const AuthContext = createContext<AuthContextValue | null>(null)

/** Восстанавливает и проверяет сессию до доступа к прогрессу пользователя. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState(readSession)
  const [verifiedToken, setVerifiedToken] = useState<string | null>(null)
  const [restoreError, setRestoreError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)
  const tokenRef = useRef(session?.token)
  const clearSession = useCallback((message: string | null = null) => {
    tokenRef.current = undefined
    notifications.clean()
    saveSession(null)
    setSession(null)
    setVerifiedToken(null)
    setRestoreError(null)
    setNotice(message)
  }, [])
  const token = session?.token
  const onUnauthorized = useCallback(() => {
    if (token && tokenRef.current === token)
      clearSession(
        'Сессия истекла. Войди снова, чтобы загрузить сохранённый маршрут.',
      )
  }, [token, clearSession])
  const client = useMemo(
    // Конструктор только сохраняет обработчик; ref читается позже, при ответе 401.
    // eslint-disable-next-line react-hooks/refs
    () => new ApiClient(baseUrl, token, onUnauthorized),
    [token, onUnauthorized],
  )

  useEffect(() => {
    if (!session || verifiedToken === session.token) return
    const controller = new AbortController()
    let active = true
    client
      .getUser(controller.signal)
      .then((user) => {
        if (!active) return
        if (user.id !== session.user.id) {
          clearSession('Не удалось подтвердить владельца сессии. Войди снова.')
          return
        }
        setVerifiedToken(session.token)
      })
      .catch((error: unknown) => {
        if (active && !(error instanceof ApiError && error.status === 401))
          setRestoreError(
            error instanceof Error
              ? error.message
              : 'Не удалось проверить сессию.',
          )
      })
    return () => {
      active = false
      controller.abort()
    }
  }, [session, client, attempt, clearSession, verifiedToken])

  useEffect(() => {
    if (!session) return
    let timer: number
    const checkExpiry = () => {
      const remaining = Date.parse(session.expiresAt) - Date.now()
      if (remaining <= 0) clearSession('Сессия истекла. Войди снова.')
      else
        timer = window.setTimeout(checkExpiry, Math.min(remaining, 2147483647))
    }
    checkExpiry()
    return () => window.clearTimeout(timer)
  }, [session, clearSession])

  const authenticate = async (
    mode: 'login' | 'register',
    credentials: Credentials,
  ) => {
    const next = await new ApiClient(baseUrl).authenticate(mode, credentials)
    tokenRef.current = next.token
    saveSession(next)
    setRestoreError(null)
    setNotice(null)
    setSession(next)
    setVerifiedToken(next.token)
  }
  const logout = async () => {
    try {
      await client.logout()
    } catch (error) {
      if (!(error instanceof ApiError && error.status === 401)) throw error
    }
    if (tokenRef.current === token) clearSession()
  }

  if (!session) return <AuthForm authenticate={authenticate} notice={notice} />
  if (verifiedToken !== session.token)
    return (
      <Container component="main" size="xs" py="xl">
        <Stack>
          <Title order={1} size="h2">
            Старт в вузе
          </Title>
          {restoreError ? (
            <>
              <Alert color="red" title="Не удалось проверить сессию">
                {restoreError}
              </Alert>
              <Button
                onClick={() => {
                  setRestoreError(null)
                  setAttempt((value) => value + 1)
                }}
              >
                Повторить
              </Button>
              <Button variant="subtle" onClick={() => clearSession()}>
                Забыть сессию на этом устройстве
              </Button>
            </>
          ) : (
            <Text role="status">Проверяем вход…</Text>
          )}
        </Stack>
      </Container>
    )
  return (
    <AuthContext.Provider value={{ session, client, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

function AuthForm({
  authenticate,
  notice,
}: {
  authenticate: (
    mode: 'login' | 'register',
    credentials: Credentials,
  ) => Promise<void>
  notice: string | null
}) {
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  return (
    <Container component="main" size="xs" py="xl">
      <Paper withBorder radius="lg" p="xl">
        <Stack>
          <Title order={1} size="h2">
            Старт в вузе
          </Title>
          <Text c="dimmed">
            Войди или зарегистрируйся, чтобы сохранять маршрут и достижения на
            сервере.
          </Text>
          {notice && <Alert title="Вход в аккаунт">{notice}</Alert>}
          <form
            onSubmit={async (event) => {
              event.preventDefault()
              if (busy) return
              setBusy(true)
              setError(null)
              try {
                await authenticate(mode, {
                  email: email.trim().toLowerCase(),
                  password,
                })
              } catch (error) {
                setError(
                  error instanceof Error
                    ? error.message
                    : 'Не удалось войти. Попробуй снова.',
                )
              } finally {
                setBusy(false)
              }
            }}
          >
            <Stack>
              <Title order={2} size="h3">
                {mode === 'login' ? 'Вход' : 'Регистрация'}
              </Title>
              <TextInput
                label="Электронная почта"
                type="email"
                autoComplete="username"
                maxLength={254}
                required
                value={email}
                onChange={(event) => setEmail(event.currentTarget.value)}
                disabled={busy}
              />
              <PasswordInput
                label="Пароль"
                description="От 8 до 128 символов"
                autoComplete={
                  mode === 'login' ? 'current-password' : 'new-password'
                }
                minLength={8}
                maxLength={128}
                required
                value={password}
                onChange={(event) => setPassword(event.currentTarget.value)}
                disabled={busy}
                visibilityToggleButtonProps={{
                  'aria-label': 'Показать или скрыть пароль',
                }}
              />
              {error && (
                <Alert color="red" title="Не удалось войти">
                  {error}
                </Alert>
              )}
              <Button type="submit" loading={busy}>
                {mode === 'login' ? 'Войти' : 'Зарегистрироваться'}
              </Button>
              <Anchor
                component="button"
                type="button"
                disabled={busy}
                onClick={() => {
                  setMode(mode === 'login' ? 'register' : 'login')
                  setError(null)
                }}
              >
                {mode === 'login'
                  ? 'Нет аккаунта? Зарегистрироваться'
                  : 'Уже есть аккаунт? Войти'}
              </Anchor>
            </Stack>
          </form>
        </Stack>
      </Paper>
    </Container>
  )
}

/** Возвращает API-клиент, привязанный к подтверждённой сессии. */
export function useAuth() {
  const value = useContext(AuthContext)
  if (!value) throw new Error('AuthProvider отсутствует')
  return value
}
