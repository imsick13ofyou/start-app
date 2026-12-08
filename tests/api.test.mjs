import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ApiClient, ApiError, isSession } from '../src/shared/api/client.ts'
import { createProgressRepository } from '../src/shared/api/progressRepository.ts'
import { blocks } from '../src/entities/onboarding/content.ts'
import { normalizeProgress } from '../src/entities/onboarding/model.ts'
import { initial, finishBlock } from './helpers.mjs'

const baseUrl = 'https://api.example.test'
const session = {
  user: {
    id: '550e8400-e29b-41d4-a716-446655440000',
    email: 'user@example.test',
  },
  token: 'opaque-session-token',
  expiresAt: '2099-01-01T00:00:00.000Z',
}

test('вход и регистрация передают почту и пароль без изменения пробелов пароля', async (t) => {
  const calls = []
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    calls.push({ url, options })
    return Response.json(session, {
      status: url.endsWith('register') ? 201 : 200,
    })
  })
  const client = new ApiClient(`${baseUrl}/`)
  for (const mode of ['login', 'register']) {
    assert.deepEqual(
      await client.authenticate(mode, {
        email: session.user.email,
        password: ' pass word ',
      }),
      session,
    )
    const call = calls.at(-1)
    assert.equal(call.url, `${baseUrl}/api/auth/${mode}`)
    assert.equal(call.options.method, 'POST')
    assert.equal(call.options.headers.Authorization, undefined)
    assert.equal(call.options.headers['Content-Type'], 'application/json')
    assert.deepEqual(JSON.parse(call.options.body), {
      email: session.user.email,
      password: ' pass word ',
    })
  }
})

test('проверка сессии и выход используют Bearer и не читают JSON из 204', async (t) => {
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(options.headers.Authorization, `Bearer ${session.token}`)
    if (url.endsWith('/me')) return Response.json({ user: session.user })
    assert.equal(url, `${baseUrl}/api/auth/logout`)
    assert.equal(options.method, 'POST')
    assert.equal(options.body, undefined)
    const response = new Response(null, { status: 204 })
    response.json = () => {
      throw new Error('Тело 204 читать нельзя')
    }
    return response
  })
  const client = new ApiClient(baseUrl, session.token)
  assert.deepEqual(await client.getUser(), session.user)
  assert.equal(await client.logout(), undefined)
})

test('401 защищённого запроса завершает сессию; ошибка входа не вызывает сброс', async (t) => {
  let unauthorized = 0
  t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ message: 'Invalid email or password' }, { status: 401 }),
  )
  const client = new ApiClient(baseUrl, session.token, () => unauthorized++)
  await assert.rejects(
    client.getUser(),
    (error) => error instanceof ApiError && error.status === 401,
  )
  assert.equal(unauthorized, 1)
  await assert.rejects(
    new ApiClient(baseUrl, undefined, () => unauthorized++).authenticate(
      'login',
      { email: session.user.email, password: 'wrong-password' },
    ),
    /Неверная почта или пароль/,
  )
  assert.equal(unauthorized, 1)
})

test('все поддержанные серверные ошибки имеют русские сообщения и сохраняют статус', async (t) => {
  for (const status of [400, 401, 403, 404, 409, 413, 415, 429, 500, 503]) {
    const mock = t.mock.method(
      globalThis,
      'fetch',
      async () => new Response('upstream failure', { status }),
    )
    await assert.rejects(
      new ApiClient(baseUrl).request('/api/progress'),
      (error) =>
        error instanceof ApiError &&
        error.status === status &&
        /[А-Яа-я]/u.test(error.message) &&
        !error.message.includes('upstream'),
    )
    mock.mock.restore()
  }
})

test('сетевая ошибка и некорректный JSON не превращаются в пустой прогресс', async (t) => {
  const repository = createProgressRepository(
    new ApiClient(baseUrl, session.token),
  )
  const mock = t.mock.method(globalThis, 'fetch', async () => {
    throw new TypeError('Failed to fetch')
  })
  await assert.rejects(repository.getProgress(), /Проверь подключение/)
  mock.mock.restore()
  t.mock.method(
    globalThis,
    'fetch',
    async () => new Response('<html>proxy error</html>'),
  )
  await assert.rejects(repository.getProgress(), /некорректный ответ/)
})

test('только 404 прогресса означает отсутствие сохранённого маршрута', async (t) => {
  for (const status of [401, 403, 429, 500, 503]) {
    const mock = t.mock.method(globalThis, 'fetch', async () =>
      Response.json({ message: 'failure' }, { status }),
    )
    await assert.rejects(
      createProgressRepository(
        new ApiClient(baseUrl, session.token),
      ).getProgress(),
      (error) => error.status === status,
    )
    mock.mock.restore()
  }
})

test('нет VITE_API_URL — запрос не отправляется; отмена передаётся вызывающему коду', async (t) => {
  const mock = t.mock.method(globalThis, 'fetch', async (_url, options) => {
    options.signal.throwIfAborted()
    return Response.json({})
  })
  await assert.rejects(
    new ApiClient('').request('/api/progress'),
    /Не настроено подключение/,
  )
  assert.equal(mock.mock.callCount(), 0)
  const controller = new AbortController()
  controller.abort()
  await assert.rejects(new ApiClient(baseUrl).getUser(controller.signal), {
    name: 'AbortError',
  })
})

test('повреждённые или истёкшие ответы авторизации отклоняются', async (t) => {
  assert.equal(isSession({ ...session, expiresAt: 'invalid' }), false)
  assert.equal(isSession({ ...session, user: null }), false)
  assert.equal(isSession({ ...session, token: '' }), false)
  for (const response of [null, {}, { ...session, expiresAt: '2020-01-01' }]) {
    const mock = t.mock.method(globalThis, 'fetch', async () =>
      Response.json(response),
    )
    await assert.rejects(
      new ApiClient(baseUrl).authenticate('login', {
        email: session.user.email,
        password: 'password123',
      }),
      /некорректную сессию/,
    )
    mock.mock.restore()
  }
})

test('весь маршрут, итоговые тесты, награды и сброс проходят через серверный снимок', async (t) => {
  let saved = null
  t.mock.method(globalThis, 'fetch', async (_url, options) => {
    if (options.method === 'DELETE') {
      saved = null
      return new Response(null, { status: 204 })
    }
    if (options.method === 'PUT') {
      saved = JSON.parse(options.body)
      return Response.json({ message: 'Progress saved' })
    }
    return saved
      ? Response.json(saved)
      : Response.json({ message: 'Progress not found' }, { status: 404 })
  })
  const repository = createProgressRepository(
    new ApiClient(baseUrl, session.token),
  )
  for (const block of blocks) {
    const previous = normalizeProgress(await repository.getProgress(), blocks)
    await repository.saveProgress(finishBlock(previous, block))
    const restored = normalizeProgress(await repository.getProgress(), blocks)
    assert.equal(restored.blocks[block.id], 'completed')
    assert.ok(restored.passedTests[block.id])
  }
  assert.ok(
    Object.values(saved.blocks).every((status) => status === 'completed'),
  )
  await repository.resetProgress()
  const restored = normalizeProgress(await repository.getProgress(), blocks)
  assert.deepEqual(restored.points, initial().points)
  assert.deepEqual(restored.passedTests, {})
})
