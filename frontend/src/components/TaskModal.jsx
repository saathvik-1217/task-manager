import { useState } from 'react'
import { PRIORITIES, STATUSES } from '../constants'

const EMPTY = { title: '', description: '', priority: 'Medium', status: 'To Do', due_date: '' }

export default function TaskModal({ task, onSave, onClose }) {
  const [form, setForm] = useState(task ? { ...EMPTY, ...task, due_date: task.due_date || '' } : EMPTY)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const update = (field) => (e) => setForm({ ...form, [field]: e.target.value })

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!form.title.trim()) {
      setError('Title is required')
      return
    }
    setSaving(true)
    setError('')
    try {
      await onSave({
        title: form.title.trim(),
        description: form.description,
        priority: form.priority,
        status: form.status,
        due_date: form.due_date || null,
      })
    } catch (err) {
      setError(err.message)
      setSaving(false)
    }
  }

  return (
    <div className="overlay" onClick={onClose}>
      <form className="card modal" role="dialog" aria-label={task ? 'Edit task' : 'New task'}
        onClick={(e) => e.stopPropagation()} onSubmit={handleSubmit} noValidate>
        <h2>{task ? 'Edit task' : 'New task'}</h2>
        {error && <div className="alert" role="alert">{error}</div>}
        <label>Title *<input value={form.title} onChange={update('title')} autoFocus /></label>
        <label>Description<textarea rows="3" value={form.description} onChange={update('description')} /></label>
        <div className="row">
          <label>Priority
            <select value={form.priority} onChange={update('priority')}>
              {PRIORITIES.map((p) => <option key={p}>{p}</option>)}
            </select>
          </label>
          <label>Status
            <select value={form.status} onChange={update('status')}>
              {STATUSES.map((s) => <option key={s}>{s}</option>)}
            </select>
          </label>
        </div>
        <label>Due date<input type="date" value={form.due_date} onChange={update('due_date')} /></label>
        <div className="modal-actions">
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn primary" disabled={saving}>{saving ? 'Saving…' : 'Save'}</button>
        </div>
      </form>
    </div>
  )
}
