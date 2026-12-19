// Frontend + backend together: real browser, real API, temporary database.
import { expect, test } from '@playwright/test'
import { addTask, createAccount, logIn, newUser } from '../../support/helpers.js'

async function register(page, user) {
  await page.goto('/register')
  await page.getByLabel('Email').fill(user.email)
  await page.getByLabel('Username').fill(user.username)
  await page.getByLabel('Password', { exact: true }).fill(user.password)
  await page.getByLabel('Confirm password').fill(user.password)
  await page.getByRole('button', { name: 'Register' }).click()
}

const heading = (page, name) => page.getByRole('heading', { name, exact: true })

test('register, log out and log back in', async ({ page }) => {
  const user = newUser()
  await register(page, user)
  await expect(page.getByText(`Hi, ${user.username}`)).toBeVisible()
  await page.getByRole('button', { name: 'Log out' }).click()
  await expect(page).toHaveURL(/\/login$/)
  await logIn(page, user)
  await expect(heading(page, 'My Tasks')).toBeVisible()
})

test('duplicate email shows the backend error', async ({ page, request }) => {
  const { user } = await createAccount(request)
  await register(page, { ...user, username: newUser().username })
  await expect(page.getByRole('alert')).toHaveText('Email is already registered')
})

test('task changes are saved in the database', async ({ page, request }) => {
  const { user } = await createAccount(request)
  await logIn(page, user)

  await addTask(page, 'Integration task', { priority: 'High' })
  await expect(page.getByTestId('stat-pending')).toContainText('1')
  await page.reload()
  await expect(heading(page, 'Integration task')).toBeVisible()

  await page.getByRole('button', { name: 'Edit Integration task' }).click()
  await page.getByRole('dialog').getByLabel('Title').fill('Edited task')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(heading(page, 'Edited task')).toBeVisible()

  await page.getByRole('button', { name: 'Mark Edited task complete' }).click()
  await expect(page.getByTestId('stat-completed')).toContainText('1')

  await page.getByRole('button', { name: 'Delete Edited task' }).click()
  await page.getByRole('button', { name: 'Yes, delete' }).click()
  await expect(page.getByText('No tasks found.')).toBeVisible()
  await page.reload()
  await expect(page.getByTestId('stat-total')).toContainText('0')
})

test('search and filters return real results', async ({ page, request }) => {
  const { user } = await createAccount(request)
  await logIn(page, user)
  await addTask(page, 'Alpha report', { priority: 'High' })
  await addTask(page, 'Beta report', { priority: 'Low' })
  await addTask(page, 'Gamma notes', { priority: 'High', status: 'Completed' })

  await page.getByLabel('Search tasks').fill('REPORT')
  await expect(heading(page, 'Gamma notes')).toBeHidden()
  await page.getByLabel('Filter by priority').selectOption('High')
  await expect(heading(page, 'Beta report')).toBeHidden()
  await expect(heading(page, 'Alpha report')).toBeVisible()
  await page.getByLabel('Filter by status').selectOption('Completed')
  await expect(page.getByText('No tasks found.')).toBeVisible()
})

test('one user never sees another user\'s tasks', async ({ page, request }) => {
  const alice = await createAccount(request)
  await request.post('http://localhost:8100/tasks', { headers: alice.headers, data: { title: 'Alice private' } })
  const bob = await createAccount(request)
  await logIn(page, bob.user)
  await expect(page.getByText('No tasks found.')).toBeVisible()
  await expect(heading(page, 'Alice private')).toBeHidden()
})

test('an invalid token sends the user back to login', async ({ page, request }) => {
  const { user } = await createAccount(request)
  await logIn(page, user)
  await expect(heading(page, 'My Tasks')).toBeVisible()
  await page.evaluate(() => localStorage.setItem('token', 'tampered'))
  await page.reload()
  await expect(page).toHaveURL(/\/login$/)
})
