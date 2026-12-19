import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'
import { api } from '../api'
import { renderApp, sampleStats, sampleTasks } from './testUtils'

vi.mock('../api', () => ({
  api: { getTasks: vi.fn(), getStats: vi.fn(), createTask: vi.fn(), updateTask: vi.fn() },
}))

beforeEach(() => {
  vi.clearAllMocks()
  api.getTasks.mockResolvedValue(sampleTasks)
  api.getStats.mockResolvedValue(sampleStats)
})

async function openDashboard() {
  renderApp('/', { loggedIn: true })
  await screen.findByText('Buy milk')
}

describe('Task create/edit modal', () => {
  it('requires a title', async () => {
    await openDashboard()
    await userEvent.click(screen.getByRole('button', { name: /new task/i }))
    const dialog = screen.getByRole('dialog', { name: 'New task' })
    await userEvent.type(within(dialog).getByLabelText(/title/i), '   ')
    await userEvent.click(within(dialog).getByRole('button', { name: /save/i }))
    expect(within(dialog).getByRole('alert')).toHaveTextContent('Title is required')
    expect(api.createTask).not.toHaveBeenCalled()
  })

  it('creates a task with the form values', async () => {
    api.createTask.mockResolvedValue({ id: 9 })
    await openDashboard()
    await userEvent.click(screen.getByRole('button', { name: /new task/i }))
    const dialog = screen.getByRole('dialog', { name: 'New task' })
    await userEvent.type(within(dialog).getByLabelText(/title/i), 'New thing')
    await userEvent.selectOptions(within(dialog).getByLabelText(/priority/i), 'High')
    await userEvent.click(within(dialog).getByRole('button', { name: /save/i }))
    expect(api.createTask).toHaveBeenCalledWith({
      title: 'New thing', description: '', priority: 'High', status: 'To Do', due_date: null,
    })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('edits an existing task with pre-filled values', async () => {
    api.updateTask.mockResolvedValue({})
    await openDashboard()
    await userEvent.click(screen.getByLabelText('Edit Buy milk'))
    const dialog = screen.getByRole('dialog', { name: 'Edit task' })
    const title = within(dialog).getByLabelText(/title/i)
    expect(title).toHaveValue('Buy milk')
    await userEvent.clear(title)
    await userEvent.type(title, 'Buy oat milk')
    await userEvent.click(within(dialog).getByRole('button', { name: /save/i }))
    expect(api.updateTask).toHaveBeenCalledWith(1, expect.objectContaining({ title: 'Buy oat milk' }))
  })

  it('shows API errors inside the modal', async () => {
    api.createTask.mockRejectedValue(new Error('due_date: Input should be a valid date'))
    await openDashboard()
    await userEvent.click(screen.getByRole('button', { name: /new task/i }))
    const dialog = screen.getByRole('dialog', { name: 'New task' })
    await userEvent.type(within(dialog).getByLabelText(/title/i), 'X')
    await userEvent.click(within(dialog).getByRole('button', { name: /save/i }))
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('valid date')
  })
})
