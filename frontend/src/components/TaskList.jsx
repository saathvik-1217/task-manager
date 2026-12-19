function TaskItem({ task, onEdit, onDelete, onComplete }) {
  const done = task.status === 'Completed'
  return (
    <li className={`card task ${done ? 'done' : ''}`}>
      <div className="task-main">
        <h3>{task.title}</h3>
        {task.description && <p className="muted">{task.description}</p>}
        <div className="badges">
          <span className={`badge priority-${task.priority.toLowerCase()}`}>{task.priority}</span>
          <span className="badge status">{task.status}</span>
          {task.due_date && <span className="badge due">Due {task.due_date}</span>}
        </div>
      </div>
      <div className="task-actions">
        {!done && (
          <button className="btn success" onClick={() => onComplete(task)} aria-label={`Mark ${task.title} complete`}>
            ✓ Complete
          </button>
        )}
        <button className="btn" onClick={() => onEdit(task)} aria-label={`Edit ${task.title}`}>Edit</button>
        <button className="btn danger" onClick={() => onDelete(task)} aria-label={`Delete ${task.title}`}>Delete</button>
      </div>
    </li>
  )
}

export default function TaskList({ tasks, ...handlers }) {
  if (tasks.length === 0) {
    return <p className="empty">No tasks found.</p>
  }
  return (
    <ul className="task-list">
      {tasks.map((task) => <TaskItem key={task.id} task={task} {...handlers} />)}
    </ul>
  )
}
