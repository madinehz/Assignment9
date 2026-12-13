import { useState } from 'react';
import { GENRES } from './genres.js';
import ErrorMessage from './ErrorMessage.jsx';

const EMPTY_FORM = {
  title: '',
  author: '',
  year: '',
  genre: 'fiction',
  read: false,
  rating: '',
  tags: '',
};

function toFormState(book) {
  if (!book) return EMPTY_FORM;
  return {
    title: book.title,
    author: book.author?.id ?? '',
    year: String(book.year),
    genre: book.genre,
    read: book.read,
    rating: book.rating === null ? '' : String(book.rating),
    tags: book.tags.join(', '),
  };
}

function parseTags(text) {
  return text
    .split(',')
    .map((tag) => tag.trim())
    .filter((tag) => tag !== '');
}

export default function BookForm({ book, authors, onSubmit, onCancel }) {
  const [form, setForm] = useState(() => toFormState(book));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const isEdit = book !== null;

  function handleChange(event) {
    const { name, value, type, checked } = event.target;
    if (name === 'read' && !checked) {
      setForm((prev) => ({ ...prev, read: false, rating: '' }));
      return;
    }
    setForm((prev) => ({ ...prev, [name]: type === 'checkbox' ? checked : value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await onSubmit({
        title: form.title,
        author: form.author,
        year: Number(form.year),
        genre: form.genre,
        read: form.read,
        rating: form.rating === '' ? null : Number(form.rating),
        tags: parseTags(form.tags),
      });
      if (!isEdit) {
        setForm(EMPTY_FORM);
      }
    } catch (err) {
      setError(err);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="book-form" onSubmit={handleSubmit}>
      <h2>{isEdit ? `Edit "${book.title}"` : 'Add a book'}</h2>

      <label>
        Title
        <input name="title" value={form.title} onChange={handleChange} required maxLength={100} />
      </label>

      <label>
        Author
        <select name="author" value={form.author} onChange={handleChange} required>
          <option value="">Choose an author</option>
          {authors.map((author) => (
            <option key={author.id} value={author.id}>
              {author.name}
            </option>
          ))}
        </select>
      </label>

      <label>
        Year
        <input name="year" type="number" value={form.year} onChange={handleChange} required />
      </label>

      <label>
        Genre
        <select name="genre" value={form.genre} onChange={handleChange}>
          {GENRES.map((genre) => (
            <option key={genre} value={genre}>
              {genre}
            </option>
          ))}
        </select>
      </label>

      <label className="inline">
        <input name="read" type="checkbox" checked={form.read} onChange={handleChange} />
        Read
      </label>

      <label>
        Rating
        <select name="rating" value={form.rating} onChange={handleChange} disabled={!form.read}>
          <option value="">No rating</option>
          {[1, 2, 3, 4, 5].map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
      </label>

      <label className="wide">
        Tags (comma-separated)
        <input name="tags" value={form.tags} onChange={handleChange} placeholder="classic, space" />
      </label>

      <ErrorMessage error={error} />

      <div className="form-buttons">
        <button type="submit" disabled={saving}>
          {saving ? 'Saving...' : isEdit ? 'Save changes' : 'Add book'}
        </button>
        {isEdit && (
          <button type="button" onClick={onCancel} disabled={saving}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}