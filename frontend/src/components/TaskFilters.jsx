import { PRIORITIES, STATUSES } from '../constants'

export default function TaskFilters({ filters, onChange }) {
  const set = (field) => (e) => onChange({ ...filters, [field]: e.target.value })

  return (
    <div className="filters">
      <input type="search" placeholder="Search by title…" aria-label="Search tasks"
        value={filters.search} onChange={set('search')} />
      <select aria-label="Filter by status" value={filters.status} onChange={set('status')}>
        <option value="">All statuses</option>
        {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
      </select>
      <select aria-label="Filter by priority" value={filters.priority} onChange={set('priority')}>
        <option value="">All priorities</option>
        {PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}
      </select>
    </div>
  )
}
