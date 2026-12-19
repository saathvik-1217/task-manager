// Frontend tests in a real browser. The backend is faked, so only the UI is under test.
import { expect, test } from '@playwright/test'
import { API_URL } from '../../support/env.js'
import { addTask, logIn } from '../../support/helpers.js'

const USER = { email: 'a@example.com', username: 'alice', password: 'Secret123' }

// A tiny in-memory fake of the API. Returns the list of requests it received.
async function mockApi(page, { tasks = [], failWith } = {}) {
  const calls = []
  let nextId = 100
  await page.route(`${API_URL}/**`, async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    const method = request.method()
    const body = request.postDataJSON()
    calls.push({ method, path: url.pathname, query: Object.fromEntries(url.searchParams), body })
    const reply = (status, json) =>
      route.fulfill({ status, json, headers: { 'access-control-allow-origin': '*' } })

    if (failWith) return reply(failWith.status, { detail: failWith.detail })
    if (url.pathname === '/auth/login') return reply(200, { access_token: 't', user: USER })
    if (url.pathname === '/tasks/stats') {
      const count = (s) => tasks.filter((t) => t.status === s).length
      return reply(200, {
        total: tasks.length, pending: count('To Do'),
        in_progress: count('In Progress'), completed: count('Completed'),
      })
    }
    const id = Number(url.pathname.split('/')[2])
    if (method === 'POST') tasks.push({ id: nextId++, ...body })
    if (method === 'PUT') Object.assign(tasks.find((t) => t.id === id), body)
    if (method === 'PATCH') tasks.find((t) => t.id === id).status = 'Completed'
    if (method === 'DELETE') {
      tasks.splice(tasks.findIndex((t) => t.id === id), 1)
      return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*' } })
    }
    return reply(200, method === 'GET' ? tasks : {})
  })
  return calls
}

const sample = () => [
  { id: 1, title: 'Buy milk', description: '', priority: 'Low', status: 'To Do', due_date: null },
  { id: 2, title: 'Write report', description: '', priority: 'High', status: 'In Progress', due_date: null },
]

test('protected page redirects to login', async ({ page }) => {
  await page.goto('/')
  await expect(page).toHaveURL(/\/login$/)
})

test('login form validates empty fields', async ({ page }) => {
  const calls = await mockApi(page)
  await page.goto('/login')
  await page.getByRole('button', { name: 'Log in' }).click()
  await expect(page.getByRole('alert')).toHaveText('Email and password are required')
  expect(calls).toHaveLength(0)
})

test('login shows the server error', async ({ page }) => {
  await mockApi(page, { failWith: { status: 401, detail: 'Incorrect email or password' } })
  await logIn(page, USER)
  await expect(page.getByRole('alert')).toHaveText('Incorrect email or password')
})

test('register form checks that passwords match', async ({ page }) => {
  await page.goto('/register')
  await page.getByLabel('Email').fill(USER.email)
  await page.getByLabel('Username').fill(USER.username)
  await page.getByLabel('Password', { exact: true }).fill('Secret123')
  await page.getByLabel('Confirm password').fill('Other123')
  await page.getByRole('button', { name: 'Register' }).click()
  await expect(page.getByRole('alert')).toHaveText('Passwords do not match')
})

test('dashboard shows tasks and counts', async ({ page }) => {
  await mockApi(page, { tasks: sample() })
  await logIn(page, USER)
  await expect(page.getByRole('heading', { name: 'Buy milk' })).toBeVisible()
  await expect(page.getByTestId('stat-total')).toContainText('2')
  await expect(page.getByTestId('stat-in_progress')).toContainText('1')
})

test('create, edit, complete and delete from the UI', async ({ page }) => {
  await mockApi(page, { tasks: sample() })
  await logIn(page, USER)

  await addTask(page, 'New item', { priority: 'High' })
  await expect(page.getByRole('heading', { name: 'New item' })).toBeVisible()

  await page.getByRole('button', { name: 'Edit New item' }).click()
  await page.getByRole('dialog').getByLabel('Title').fill('Renamed item')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByRole('heading', { name: 'Renamed item' })).toBeVisible()

  await page.getByRole('button', { name: 'Mark Renamed item complete' }).click()
  await expect(page.getByTestId('stat-completed')).toContainText('1')

  await page.getByRole('button', { name: 'Delete Renamed item' }).click()
  await page.getByRole('button', { name: 'Yes, delete' }).click()
  await expect(page.getByRole('heading', { name: 'Renamed item' })).toBeHidden()
})

test('cancelling a delete keeps the task', async ({ page }) => {
  const calls = await mockApi(page, { tasks: sample() })
  await logIn(page, USER)
  await page.getByRole('button', { name: 'Delete Buy milk' }).click()
  await page.getByRole('button', { name: 'Cancel' }).click()
  await expect(page.getByRole('heading', { name: 'Buy milk' })).toBeVisible()
  expect(calls.some((c) => c.method === 'DELETE')).toBe(false)
})

test('modal requires a title', async ({ page }) => {
  const calls = await mockApi(page)
  await logIn(page, USER)
  await page.getByRole('button', { name: '+ New task' }).click()
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByRole('dialog').getByRole('alert')).toHaveText('Title is required')
  expect(calls.some((c) => c.method === 'POST' && c.path === '/tasks')).toBe(false)
})

test('search and filters are sent to the API', async ({ page }) => {
  const calls = await mockApi(page, { tasks: sample() })
  await logIn(page, USER)
  await page.getByLabel('Search tasks').fill('milk')
  await page.getByLabel('Filter by status').selectOption('To Do')
  await page.getByLabel('Filter by priority').selectOption('Low')
  await expect
    .poll(() => calls.filter((c) => c.method === 'GET' && c.path === '/tasks').at(-1).query)
    .toEqual({ search: 'milk', status: 'To Do', priority: 'Low' })
})

test('layout fits a phone screen', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 700 })
  await mockApi(page, { tasks: sample() })
  await logIn(page, USER)
  await expect(page.getByRole('heading', { name: 'Buy milk' })).toBeVisible()
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  expect(overflow).toBeLessThanOrEqual(0)
})
