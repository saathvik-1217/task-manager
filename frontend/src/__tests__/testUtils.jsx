import { render } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import App from '../App'
import { AuthProvider } from '../AuthContext'

// Render the whole app at a given URL, optionally logged in.
export function renderApp(path = '/', { loggedIn = false } = {}) {
  if (loggedIn) {
    localStorage.setItem('token', 'test-token')
    localStorage.setItem('user', JSON.stringify({ id: 1, username: 'alice', email: 'a@example.com' }))
  }
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </MemoryRouter>,
  )
}

export const sampleTasks = [
  { id: 1, title: 'Buy milk', description: 'Two litres', priority: 'Low', status: 'To Do', due_date: '2030-01-01' },
  { id: 2, title: 'Write report', description: '', priority: 'High', status: 'In Progress', due_date: null },
  { id: 3, title: 'Read book', description: '', priority: 'Medium', status: 'Completed', due_date: null },
]

export const sampleStats = { total: 3, pending: 1, in_progress: 1, completed: 1 }
