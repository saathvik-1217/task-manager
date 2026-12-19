const CARDS = [
  { key: 'total', label: 'Total' },
  { key: 'pending', label: 'To Do' },
  { key: 'in_progress', label: 'In Progress' },
  { key: 'completed', label: 'Completed' },
]

export default function StatsCards({ stats }) {
  return (
    <div className="stats">
      {CARDS.map((card) => (
        <div key={card.key} className={`card stat stat-${card.key}`} data-testid={`stat-${card.key}`}>
          <span className="stat-value">{stats?.[card.key] ?? 0}</span>
          <span className="stat-label">{card.label}</span>
        </div>
      ))}
    </div>
  )
}
