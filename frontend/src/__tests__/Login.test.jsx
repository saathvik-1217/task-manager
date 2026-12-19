import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'
import { api } from '../api'
import { renderApp, sampleStats } from './testUtils'

vi.mock('../api', () => ({
  api: { login: vi.fn(), getTasks: vi.fn(), getStats: vi.fn() },
}))

describe('Login page', () => {
  it('renders the form', () => {
    renderApp('/login')
    expect(screen.getByRole('heading', { name: /welcome back/i })).toBeInTheDocument()
    expect(screen.getByLabelText(/email/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/password/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /log in/i })).toBeInTheDocument()
  })

  it('shows a validation error when fields are empty', async () => {
    renderApp('/login')
    await userEvent.click(screen.getByRole('button', { name: /log in/i }))
    expect(screen.getByRole('alert')).toHaveTextContent('Email and password are required')
    expect(api.login).not.toHaveBeenCalled()
  })

  it('shows the API error message on wrong credentials', async () => {
    api.login.mockRejectedValueOnce(new Error('Incorrect email or password'))
    renderApp('/login')
    await userEvent.type(screen.getByLabelText(/email/i), 'a@example.com')
    await userEvent.type(screen.getByLabelText(/password/i), 'wrongpass1')
    await userEvent.click(screen.getByRole('button', { name: /log in/i }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Incorrect email or password')
  })

  it('logs in and shows the dashboard', async () => {
    api.login.mockResolvedValueOnce({ access_token: 'tok', user: { id: 1, username: 'alice' } })
    api.getTasks.mockResolvedValue([])
    api.getStats.mockResolvedValue(sampleStats)
    renderApp('/login')
    await userEvent.type(screen.getByLabelText(/email/i), 'a@example.com')
    await userEvent.type(screen.getByLabelText(/password/i), 'Secret123')
    await userEvent.click(screen.getByRole('button', { name: /log in/i }))
    expect(await screen.findByRole('heading', { name: /my tasks/i })).toBeInTheDocument()
    expect(api.login).toHaveBeenCalledWith('a@example.com', 'Secret123')
    await waitFor(() => expect(localStorage.getItem('token')).toBe('tok'))
  })
})
