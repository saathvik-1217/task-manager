// Backend automation: every endpoint, called with Playwright's API client.
import { expect, test } from '@playwright/test'
import { createAccount, newUser } from '../../support/helpers.js'

let headers

test.beforeEach(async ({ request }) => {
  headers = (await createAccount(request)).headers
})

const create = async (request, data) => (await request.post('/tasks', { headers, data })).json()

test('health check and Swagger docs', async ({ request }) => {
  expect((await request.get('/')).status()).toBe(200)
  expect((await request.get('/docs')).status()).toBe(200)
})

test('register, login and current user', async ({ request }) => {
  const user = newUser()
  const registered = await request.post('/auth/register', { data: user })
  expect(registered.status()).toBe(201)
  expect(Object.keys(await registered.json()).sort()).toEqual(['email', 'id', 'username'])
  expect((await request.post('/auth/register', { data: user })).status()).toBe(409)

  const wrong = await request.post('/auth/login', { data: { email: user.email, password: 'Wrong1234' } })
  expect(wrong.status()).toBe(401)
  const login = await request.post('/auth/login', { data: { email: user.email, password: user.password } })
  const { access_token } = await login.json()
  const me = await request.get('/auth/me', { headers: { Authorization: `Bearer ${access_token}` } })
  expect((await me.json()).email).toBe(user.email)
})

test('task endpoints', async ({ request }) => {
  const created = await request.post('/tasks', { headers, data: { title: 'API task', priority: 'High' } })
  expect(created.status()).toBe(201)
  const { id } = await created.json()

  expect((await (await request.get(`/tasks/${id}`, { headers })).json()).title).toBe('API task')
  expect(await (await request.get('/tasks', { headers })).json()).toHaveLength(1)

  const updated = await request.put(`/tasks/${id}`, { headers, data: { status: 'In Progress' } })
  expect((await updated.json()).status).toBe('In Progress')
  const done = await request.patch(`/tasks/${id}/complete`, { headers })
  expect((await done.json()).status).toBe('Completed')
  expect(await (await request.get('/tasks/stats', { headers })).json())
    .toEqual({ total: 1, pending: 0, in_progress: 0, completed: 1 })

  expect((await request.delete(`/tasks/${id}`, { headers })).status()).toBe(204)
  expect((await request.get(`/tasks/${id}`, { headers })).status()).toBe(404)
})

test('requests without a valid token get 401', async ({ request }) => {
  expect((await request.get('/tasks')).status()).toBe(401)
  expect((await request.get('/tasks', { headers: { Authorization: 'Bearer nope' } })).status()).toBe(401)
})

test('invalid input gets 422', async ({ request }) => {
  for (const data of [{ title: ' ' }, { title: 'x', priority: 'Urgent' }, { title: 'x', due_date: 'soon' }]) {
    expect((await request.post('/tasks', { headers, data })).status()).toBe(422)
  }
})

test('another user gets 404', async ({ request }) => {
  const { id } = await create(request, { title: 'Private' })
  const other = (await createAccount(request)).headers
  expect((await request.get(`/tasks/${id}`, { headers: other })).status()).toBe(404)
  expect((await request.put(`/tasks/${id}`, { headers: other, data: { title: 'x' } })).status()).toBe(404)
  expect((await request.delete(`/tasks/${id}`, { headers: other })).status()).toBe(404)
})

test('setting priority or status to null is rejected, not a crash', async ({ request }) => {
  const { id } = await create(request, { title: 'Null check' })
  for (const data of [{ priority: null }, { status: null }]) {
    expect((await request.put(`/tasks/${id}`, { headers, data })).status()).toBe(400)
  }
})

test('search treats % and _ as normal characters', async ({ request }) => {
  await create(request, { title: '100% done' })
  await create(request, { title: 'plain task' })
  const find = async (search) =>
    (await (await request.get('/tasks', { headers, params: { search } })).json()).map((t) => t.title)
  expect(await find('%')).toEqual(['100% done'])
  expect(await find('_')).toEqual([])
})
