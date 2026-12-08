import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { parseArgs } from 'node:util'
import { ApiClient, ApiError } from '../src/shared/api/client.ts'
import { createProgressRepository } from '../src/shared/api/progressRepository.ts'
import { normalizeProgress } from '../src/entities/onboarding/model.ts'
import { blocks } from '../src/entities/onboarding/content.ts'
import { initial, finishBlock } from './helpers.mjs'

// Запускается отдельно от npm test. --write явно разрешает создание тестового аккаунта.
const { values } = parseArgs({
  options: {
    origin: { type: 'string' },
    write: { type: 'boolean', default: false },
  },
})
const baseUrl = process.env.VITE_API_URL
assert.ok(
  baseUrl,
  'Задай VITE_API_URL или используй --env-file=.env.production',
)
let corsBlocked = false
if (values.origin) {
  for (const [path, method] of [
    ['/api/auth/login', 'POST'],
    ['/api/progress', 'GET'],
    ['/api/progress', 'PUT'],
    ['/api/progress', 'DELETE'],
  ]) {
    const response = await fetch(`${baseUrl}${path}`, {
      method: 'OPTIONS',
      headers: {
        Origin: values.origin,
        'Access-Control-Request-Method': method,
        'Access-Control-Request-Headers': 'authorization,content-type',
      },
      signal: AbortSignal.timeout(60000),
    })
    const allowed = response.headers.get('access-control-allow-origin')
    const methods = response.headers.get('access-control-allow-methods') ?? ''
    const headers =
      response.headers.get('access-control-allow-headers')?.toLowerCase() ?? ''
    const passed =
      response.ok &&
      allowed === values.origin &&
      methods
        .split(',')
        .map((item) => item.trim())
        .includes(method) &&
      headers.includes('authorization') &&
      headers.includes('content-type')
    corsBlocked ||= !passed
    console.log(
      JSON.stringify({
        проверка: 'CORS',
        путь: path,
        метод: method,
        статус: response.status,
        origin: values.origin,
        разрешённыйOrigin: allowed,
        результат: passed ? 'успех' : 'блокер',
      }),
    )
  }
}
await assert.rejects(
  new ApiClient(baseUrl).getUser(),
  (error) => error instanceof ApiError && error.status === 401,
)
console.log('Проверено: защищённый API отклоняет запрос без токена (401).')

if (values.write) {
  const credentials = {
    email: `progress-integration-${randomUUID()}@example.com`,
    password: randomUUID(),
  }
  const anonymous = new ApiClient(baseUrl)
  const active = new Set()
  let repository
  try {
    const registered = await anonymous.authenticate('register', credentials)
    const first = new ApiClient(baseUrl, registered.token)
    active.add(first)
    repository = createProgressRepository(first)
    assert.deepEqual(await first.getUser(), registered.user)
    await assert.rejects(
      first.request('/api/progress'),
      (error) => error.status === 404,
    )
    const snapshot = finishBlock(initial(), blocks[0])
    await repository.saveProgress(snapshot)
    assert.deepEqual(await repository.getProgress(), snapshot)
    await first.logout()
    active.delete(first)
    await assert.rejects(first.getUser(), (error) => error.status === 401)
    const loggedIn = await anonymous.authenticate('login', credentials)
    assert.deepEqual(loggedIn.user, registered.user)
    const second = new ApiClient(baseUrl, loggedIn.token)
    active.add(second)
    repository = createProgressRepository(second)
    assert.deepEqual(await repository.getProgress(), snapshot)
    assert.equal(
      normalizeProgress(await repository.getProgress(), blocks).blocks.first,
      'completed',
    )
    await repository.resetProgress()
    await repository.resetProgress()
    await assert.rejects(
      second.request('/api/progress'),
      (error) => error.status === 404,
    )
    console.log(
      'Проверено: регистрация → /me → PUT/GET снимка → выход → вход → сохранённый результат теста → DELETE → 404. Тестовый аккаунт остаётся: API удаления аккаунта отсутствует.',
    )
  } finally {
    // Удаляем только прогресс созданного здесь аккаунта, затем отзываем все его сессии.
    if (repository && active.size)
      await repository.resetProgress().catch(() => {
        console.error('Не удалось очистить тестовый прогресс.')
        process.exitCode = 1
      })
    for (const client of active)
      await client.logout().catch(() => {
        console.error('Не удалось отозвать тестовую сессию.')
        process.exitCode = 1
      })
  }
}
if (corsBlocked) process.exitCode = 1
