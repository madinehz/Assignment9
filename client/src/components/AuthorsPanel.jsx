import { useState } from 'react';
import ErrorMessage from './ErrorMessage.jsx';

const EMPTY_AUTHOR = { name: '', born: '' };

export default function AuthorsPanel({ authors, onCreate, onDelete }) {
  const [form, setForm] = useState(EMPTY_AUTHOR);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  function handleChange(event) {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await onCreate({
        name: form.name,
        ...(form.born === '' ? {} : { born: Number(form.born) }),
      });
      setForm(EMPTY_AUTHOR);
    } catch (err) {
      setError(err);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id) {
    setError(null);
    try {
      await onDelete(id);
    } catch (err) {
      setError(err);
    }
  }

  return (
    <section className="authors">
      <h2>Authors</h2>

      <form className="author-form" onSubmit={handleSubmit}>
        <input name="name" placeholder="Name" value={form.name} onChange={handleChange} required maxLength={100} />
        <input name="born" type="number" placeholder="Born (optional)" value={form.born} onChange={handleChange} />
        <button type="submit" disabled={saving}>
          {saving ? 'Saving...' : 'Add author'}
        </button>
      </form>

      <ErrorMessage error={error} onClose={() => setError(null)} />

      <ul className="author-list">
        {authors.map((author) => (
          <li key={author.id}>
            {author.name}
            {author.born ? ` (${author.born})` : ''}{' '}
            <button type="button" className="danger" onClick={() => handleDelete(author.id)}>
              Delete
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}