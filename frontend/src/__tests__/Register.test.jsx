import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'
import { api } from '../api'
import { validateRegister } from '../validation'
import { renderApp } from './testUtils'

vi.mock('../api', () => ({
  api: { register: vi.fn(), login: vi.fn(), getTasks: vi.fn(), getStats: vi.fn() },
}))

const good = { email: 'a@example.com', username: 'alice', password: 'Secret123', confirm: 'Secret123' }

describe('validateRegister', () => {
  it('accepts valid input', () => expect(validateRegister(good)).toBe(''))
  it('requires all fields', () => expect(validateRegister({ ...good, username: '' })).toMatch(/required/))
  it('checks email format', () => expect(validateRegister({ ...good, email: 'bad' })).toMatch(/valid email/))
  it('checks username', () => expect(validateRegister({ ...good, username: 'a b' })).toMatch(/Username/))
  it('checks password length', () =>
    expect(validateRegister({ ...good, password: 'a1', confirm: 'a1' })).toMatch(/8 characters/))
  it('checks password strength', () =>
    expect(validateRegister({ ...good, password: 'abcdefgh', confirm: 'abcdefgh' })).toMatch(/letter and a number/))
  it('checks passwords match', () => expect(validateRegister({ ...good, confirm: 'Other123' })).toMatch(/match/))
})

async function fillForm(values) {
  await userEvent.type(screen.getByLabelText(/^email/i), values.email)
  await userEvent.type(screen.getByLabelText(/username/i), values.username)
  await userEvent.type(screen.getByLabelText(/^password/i), values.password)
  await userEvent.type(screen.getByLabelText(/confirm password/i), values.confirm)
  await userEvent.click(screen.getByRole('button', { name: /register/i }))
}

describe('Register page', () => {
  it('shows a validation error and does not call the API', async () => {
    renderApp('/register')
    await fillForm({ ...good, confirm: 'Different1' })
    expect(screen.getByRole('alert')).toHaveTextContent('Passwords do not match')
    expect(api.register).not.toHaveBeenCalled()
  })

  it('shows API errors such as a duplicate email', async () => {
    api.register.mockRejectedValueOnce(new Error('Email is already registered'))
    renderApp('/register')
    await fillForm(good)
    expect(await screen.findByRole('alert')).toHaveTextContent('Email is already registered')
  })
})
