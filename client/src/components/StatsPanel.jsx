import ErrorMessage from './ErrorMessage.jsx';

export default function StatsPanel({ stats, error }) {
  if (error) {
    return (
      <section className="stats">
        <ErrorMessage error={error} />
      </section>
    );
  }
  if (!stats) {
    return <section className="stats">Loading statistics...</section>;
  }

  return (
    <section className="stats">
      <h2>Statistics</h2>
      <p>
        Total: <strong>{stats.total}</strong> | Read: <strong>{stats.read}</strong> | Unread:{' '}
        <strong>{stats.unread}</strong> | Average rating:{' '}
        <strong>{stats.averageRating ?? '-'}</strong>
      </p>
      <ul className="genre-counts">
        {Object.entries(stats.byGenre).map(([genre, count]) => (
          <li key={genre}>
            {genre}: {count}
          </li>
        ))}
      </ul>
    </section>
  );
}