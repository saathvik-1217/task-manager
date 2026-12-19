import { vi } from 'vitest'
import { api, formatError } from '../api'

describe('formatError', () => {
  it('handles a plain string', () => expect(formatError('Task not found')).toBe('Task not found'))
  it('handles validation lists', () => {
    const detail = [{ loc: ['body', 'title'], msg: 'Value error, Title cannot be empty' }]
    expect(formatError(detail)).toBe('title: Title cannot be empty')
  })
  it('has a fallback', () => expect(formatError(undefined)).toBe('Something went wrong'))
})

describe('api request', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('sends the token and only non-empty query params', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 200, json: async () => [] })
    vi.stubGlobal('fetch', fetchMock)
    localStorage.setItem('token', 'abc')
    await api.getTasks({ search: 'milk', status: '', priority: 'High' })
    const [url, options] = fetchMock.mock.calls[0]
    expect(url.toString()).toBe('http://localhost:8000/tasks?search=milk&priority=High')
    expect(options.headers.Authorization).toBe('Bearer abc')
  })

  it('throws a readable error message', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: false, status: 409, json: async () => ({ detail: 'Email is already registered' }),
    }))
    await expect(api.register({})).rejects.toThrow('Email is already registered')
  })

  it('fires a logout event on 401 when logged in', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: false, status: 401, json: async () => ({ detail: 'Invalid or expired token' }),
    }))
    localStorage.setItem('token', 'old')
    const listener = vi.fn()
    window.addEventListener('auth:logout', listener)
    await expect(api.getStats()).rejects.toThrow('Invalid or expired token')
    expect(listener).toHaveBeenCalled()
    window.removeEventListener('auth:logout', listener)
  })

  it('explains when the server is unreachable', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
    await expect(api.getStats()).rejects.toThrow(/Cannot reach the server/)
  })
})
