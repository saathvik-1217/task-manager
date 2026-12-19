import { randomUUID } from 'node:crypto'
import { API_URL } from './env.js'

export function newUser() {
  const id = randomUUID().slice(0, 8)
  return { email: `e2e_${id}@example.com`, username: `e2e_${id}`, password: 'Secret123' }
}

// Register + login straight through the API; returns headers for further calls.
export async function createAccount(request) {
  const user = newUser()
  await request.post(`${API_URL}/auth/register`, { data: user })
  const res = await request.post(`${API_URL}/auth/login`, { data: { email: user.email, password: user.password } })
  const { access_token } = await res.json()
  return { user, headers: { Authorization: `Bearer ${access_token}` } }
}

export async function logIn(page, user) {
  await page.goto('/login')
  await page.getByLabel('Email').fill(user.email)
  await page.getByLabel('Password').fill(user.password)
  await page.getByRole('button', { name: 'Log in' }).click()
}

export async function addTask(page, title, { priority, status } = {}) {
  await page.getByRole('button', { name: '+ New task' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Title').fill(title)
  if (priority) await dialog.getByLabel('Priority').selectOption(priority)
  if (status) await dialog.getByLabel('Status').selectOption(status)
  await dialog.getByRole('button', { name: 'Save' }).click()
  await dialog.waitFor({ state: 'hidden' })
}
