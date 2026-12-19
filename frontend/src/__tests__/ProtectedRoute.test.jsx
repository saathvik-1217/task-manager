import { screen } from '@testing-library/react'
import { vi } from 'vitest'
import { api } from '../api'
import { renderApp, sampleStats } from './testUtils'

vi.mock('../api', () => ({
  api: { getTasks: vi.fn(), getStats: vi.fn() },
}))

describe('ProtectedRoute', () => {
  it('redirects to login when not logged in', () => {
    renderApp('/')
    expect(screen.getByRole('heading', { name: /welcome back/i })).toBeInTheDocument()
    expect(api.getTasks).not.toHaveBeenCalled()
  })

  it('shows the dashboard when logged in', async () => {
    api.getTasks.mockResolvedValue([])
    api.getStats.mockResolvedValue(sampleStats)
    renderApp('/', { loggedIn: true })
    expect(await screen.findByRole('heading', { name: /my tasks/i })).toBeInTheDocument()
  })

  it('logs out when the server rejects the token', async () => {
    api.getTasks.mockImplementation(async () => {
      await new Promise((r) => setTimeout(r, 0)) // like a real network round trip
      window.dispatchEvent(new Event('auth:logout'))
      throw new Error('Invalid or expired token')
    })
    api.getStats.mockResolvedValue(sampleStats)
    renderApp('/', { loggedIn: true })
    expect(await screen.findByRole('heading', { name: /welcome back/i })).toBeInTheDocument()
  })
})
