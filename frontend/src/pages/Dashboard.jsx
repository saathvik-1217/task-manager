import { useCallback, useEffect, useRef, useState } from 'react'
import { api } from '../api'
import { useAuth } from '../AuthContext'
import ConfirmDialog from '../components/ConfirmDialog'
import StatsCards from '../components/StatsCards'
import TaskFilters from '../components/TaskFilters'
import TaskList from '../components/TaskList'
import TaskModal from '../components/TaskModal'

export default function Dashboard() {
  const { user, logout } = useAuth()
  const [tasks, setTasks] = useState([])
  const [stats, setStats] = useState(null)
  const [filters, setFilters] = useState({ search: '', status: '', priority: '' })
  const [search, setSearch] = useState('') // debounced copy of filters.search
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [editing, setEditing] = useState(null) // null = closed, {} = new, task = edit
  const [deleting, setDeleting] = useState(null)

  // Wait until the user stops typing before searching.
  useEffect(() => {
    const timer = setTimeout(() => setSearch(filters.search), 300)
    return () => clearTimeout(timer)
  }, [filters.search])

  // Only the newest request may update the page; slower, older responses are ignored.
  const lastRequest = useRef(0)
  const load = useCallback(async () => {
    const request = ++lastRequest.current
    const isLatest = () => request === lastRequest.current
    setError('')
    try {
      const [taskData, statsData] = await Promise.all([
        api.getTasks({ search, status: filters.status, priority: filters.priority }),
        api.getStats(),
      ])
      if (!isLatest()) return
      setTasks(taskData)
      setStats(statsData)
    } catch (err) {
      if (isLatest()) setError(err.message)
    } finally {
      if (isLatest()) setLoading(false)
    }
  }, [search, filters.status, filters.priority])

  // Lets actions reload with the current filters, even if they changed while the action ran.
  const latestLoad = useRef(load)
  useEffect(() => {
    latestLoad.current = load
    load()
  }, [load])

  // Runs an action, then reloads; shows any error in the banner.
  const run = async (action) => {
    try {
      await action()
      await latestLoad.current()
    } catch (err) {
      setError(err.message)
    }
  }

  const handleSave = async (data) => {
    if (editing.id) await api.updateTask(editing.id, data)
    else await api.createTask(data)
    setEditing(null)
    await latestLoad.current()
  }

  const handleDelete = () => {
    const task = deleting
    setDeleting(null)
    run(() => api.deleteTask(task.id))
  }

  return (
    <div className="container">
      <header className="topbar">
        <h1>My Tasks</h1>
        <div className="topbar-right">
          <span className="muted">Hi, {user?.username}</span>
          <button className="btn" onClick={logout}>Log out</button>
        </div>
      </header>

      <StatsCards stats={stats} />

      <div className="toolbar">
        <TaskFilters filters={filters} onChange={setFilters} />
        <button className="btn primary" onClick={() => setEditing({})}>+ New task</button>
      </div>

      {error && <div className="alert" role="alert">{error}</div>}
      {loading ? (
        <p className="empty">Loading tasks…</p>
      ) : (
        <TaskList
          tasks={tasks}
          onEdit={setEditing}
          onDelete={setDeleting}
          onComplete={(task) => run(() => api.completeTask(task.id))}
        />
      )}

      {editing && (
        <TaskModal task={editing.id ? editing : null} onSave={handleSave} onClose={() => setEditing(null)} />
      )}
      {deleting && (
        <ConfirmDialog
          message={`Delete "${deleting.title}"? This cannot be undone.`}
          onConfirm={handleDelete}
          onCancel={() => setDeleting(null)}
        />
      )}
    </div>
  )
}
