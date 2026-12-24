import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'
import { api } from '../api'
import { renderApp, sampleStats, sampleTasks } from './testUtils'

vi.mock('../api', () => ({
  api: {
    getTasks: vi.fn(),
    getStats: vi.fn(),
    createTask: vi.fn(),
    updateTask: vi.fn(),
    completeTask: vi.fn(),
    deleteTask: vi.fn(),
  },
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

describe('Dashboard', () => {
  it('renders tasks from the API', async () => {
    await openDashboard()
    expect(screen.getByText('Write report')).toBeInTheDocument()
    expect(screen.getByText('Read book')).toBeInTheDocument()
    expect(screen.getByText('Due 2030-01-01')).toBeInTheDocument()
    // Completed tasks have no "Complete" button
    expect(screen.queryByLabelText('Mark Read book complete')).not.toBeInTheDocument()
  })

  it('shows correct counts on the stat cards', async () => {
    api.getStats.mockResolvedValue({ total: 7, pending: 3, in_progress: 2, completed: 2 })
    await openDashboard()
    await waitFor(() => expect(screen.getByTestId('stat-total')).toHaveTextContent('7'))
    expect(screen.getByTestId('stat-pending')).toHaveTextContent('3')
    expect(screen.getByTestId('stat-in_progress')).toHaveTextContent('2')
    expect(screen.getByTestId('stat-completed')).toHaveTextContent('2')
  })

  it('shows an empty message when there are no tasks', async () => {
    api.getTasks.mockResolvedValue([])
    renderApp('/', { loggedIn: true })
    expect(await screen.findByText('No tasks found.')).toBeInTheDocument()
  })

  it('shows an error banner when loading fails', async () => {
    api.getTasks.mockRejectedValue(new Error('Cannot reach the server'))
    renderApp('/', { loggedIn: true })
    expect(await screen.findByRole('alert')).toHaveTextContent('Cannot reach the server')
  })

  it('sends search, status and priority to the API', async () => {
    await openDashboard()
    await userEvent.selectOptions(screen.getByLabelText('Filter by status'), 'To Do')
    await waitFor(() =>
      expect(api.getTasks).toHaveBeenLastCalledWith({ search: '', status: 'To Do', priority: '' }))

    await userEvent.selectOptions(screen.getByLabelText('Filter by priority'), 'High')
    await waitFor(() =>
      expect(api.getTasks).toHaveBeenLastCalledWith({ search: '', status: 'To Do', priority: 'High' }))

    await userEvent.type(screen.getByLabelText('Search tasks'), 'milk')
    await waitFor(() =>
      expect(api.getTasks).toHaveBeenLastCalledWith({ search: 'milk', status: 'To Do', priority: 'High' }))
  })

  it('marks a task complete', async () => {
    api.completeTask.mockResolvedValue({})
    await openDashboard()
    await userEvent.click(screen.getByLabelText('Mark Buy milk complete'))
    expect(api.completeTask).toHaveBeenCalledWith(1)
  })

  it('asks for confirmation before deleting', async () => {
    api.deleteTask.mockResolvedValue(null)
    await openDashboard()
    await userEvent.click(screen.getByLabelText('Delete Buy milk'))

    const dialog = screen.getByRole('alertdialog')
    expect(dialog).toHaveTextContent('Delete "Buy milk"?')
    expect(api.deleteTask).not.toHaveBeenCalled()

    await userEvent.click(within(dialog).getByRole('button', { name: /cancel/i }))
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(api.deleteTask).not.toHaveBeenCalled()

    await userEvent.click(screen.getByLabelText('Delete Buy milk'))
    await userEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: /yes, delete/i }))
    expect(api.deleteTask).toHaveBeenCalledWith(1)
  })

  it('ignores a slow response for old filters', async () => {
    await openDashboard()
    let finishSlow
    api.getTasks.mockImplementation(({ status }) =>
      status === 'To Do'
        ? new Promise((resolve) => { finishSlow = () => resolve([sampleTasks[0]]) })
        : Promise.resolve([sampleTasks[2]]))

    await userEvent.selectOptions(screen.getByLabelText('Filter by status'), 'To Do')
    await userEvent.selectOptions(screen.getByLabelText('Filter by status'), 'Completed')
    await waitFor(() => expect(screen.queryByText('Buy milk')).not.toBeInTheDocument())

    await act(async () => finishSlow())
    expect(screen.getByText('Read book')).toBeInTheDocument()
    expect(screen.queryByText('Buy milk')).not.toBeInTheDocument()
  })

  it('reloads with the current filters after an action', async () => {
    let finishAction
    api.completeTask.mockReturnValue(new Promise((resolve) => { finishAction = resolve }))
    await openDashboard()
    await userEvent.click(screen.getByLabelText('Mark Buy milk complete'))
    await userEvent.selectOptions(screen.getByLabelText('Filter by status'), 'Completed')
    const callsBefore = api.getTasks.mock.calls.length

    await act(async () => finishAction({}))
    expect(api.getTasks).toHaveBeenCalledTimes(callsBefore + 1)
    expect(api.getTasks).toHaveBeenLastCalledWith({ search: '', status: 'Completed', priority: '' })
  })
})
