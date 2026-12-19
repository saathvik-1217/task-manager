// Small wrapper around fetch that talks to the FastAPI backend.
const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000'

export const getToken = () => localStorage.getItem('token')

// FastAPI errors come as {detail: "text"} or {detail: [{loc, msg}, ...]} for validation errors.
export function formatError(detail) {
  if (!detail) return 'Something went wrong'
  if (typeof detail === 'string') return detail
  if (Array.isArray(detail)) {
    return detail
      .map((d) => {
        const field = d.loc ? d.loc[d.loc.length - 1] : ''
        const msg = (d.msg || '').replace(/^Value error, /, '')
        return field && field !== 'body' ? `${field}: ${msg}` : msg
      })
      .join('; ')
  }
  return 'Something went wrong'
}

async function request(path, { method = 'GET', body, params } = {}) {
  const url = new URL(API_URL + path)
  Object.entries(params || {}).forEach(([key, value]) => {
    if (value) url.searchParams.set(key, value)
  })

  const headers = { 'Content-Type': 'application/json' }
  const token = getToken()
  if (token) headers.Authorization = `Bearer ${token}`

  let res
  try {
    res = await fetch(url, { method, headers, body: body ? JSON.stringify(body) : undefined })
  } catch {
    throw new Error('Cannot reach the server. Is the backend running on ' + API_URL + '?')
  }

  if (res.status === 401 && token) {
    // Token expired or invalid: tell the app to log out.
    window.dispatchEvent(new Event('auth:logout'))
  }
  if (res.status === 204) return null

  const data = await res.json().catch(() => null)
  if (!res.ok) throw new Error(formatError(data?.detail))
  return data
}

export const api = {
  register: (data) => request('/auth/register', { method: 'POST', body: data }),
  login: (email, password) => request('/auth/login', { method: 'POST', body: { email, password } }),
  getTasks: (params) => request('/tasks', { params }),
  getStats: () => request('/tasks/stats'),
  createTask: (data) => request('/tasks', { method: 'POST', body: data }),
  updateTask: (id, data) => request(`/tasks/${id}`, { method: 'PUT', body: data }),
  completeTask: (id) => request(`/tasks/${id}/complete`, { method: 'PATCH' }),
  deleteTask: (id) => request(`/tasks/${id}`, { method: 'DELETE' }),
}
