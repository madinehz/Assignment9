import { useState } from 'react';

export default function BookItem({ book, onPatch, onDelete, onEdit }) {
  const [busy, setBusy] = useState(false);

  async function run(action) {
    setBusy(true);
    try {
      await action();
    } finally {
      setBusy(false);
    }
  }

  function handleToggleRead() {
    const changes = book.read ? { read: false, rating: null } : { read: true };
    run(() => onPatch(book.id, changes));
  }

  function handleRatingChange(event) {
    const value = event.target.value;
    run(() => onPatch(book.id, { rating: value === '' ? null : Number(value) }));
  }

  function handleDelete() {
    run(() => onDelete(book.id));
  }

  return (
    <li className={`book ${book.read ? 'is-read' : ''}`}>
      <div className="book-info">
        <strong>{book.title}</strong> by {book.author?.name ?? 'Unknown author'} ({book.year})
        <span className="genre">{book.genre}</span>
        {book.tags.length > 0 && (
          <div className="tags">
            {book.tags.map((tag) => (
              <span key={tag} className="tag">
                #{tag}
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="book-actions">
        <label className="inline">
          <input type="checkbox" checked={book.read} onChange={handleToggleRead} disabled={busy} />
          Read
        </label>

        <select
          value={book.rating ?? ''}
          onChange={handleRatingChange}
          disabled={busy || !book.read}
          aria-label="Rating"
        >
          <option value="">No rating</option>
          {[1, 2, 3, 4, 5].map((n) => (
            <option key={n} value={n}>
              {'★'.repeat(n)}
            </option>
          ))}
        </select>

        <button type="button" onClick={() => onEdit(book)} disabled={busy}>
          Edit
        </button>
        <button type="button" onClick={handleDelete} disabled={busy} className="danger">
          Delete
        </button>
      </div>
    </li>
  );
}