import { useState } from 'react';
import { useAuth } from '../AuthContext.jsx';
import ErrorMessage from './ErrorMessage.jsx';

const EMPTY_AUTHOR = { name: '', born: '' };

function toPayload(form) {
  return {
    name: form.name,
    ...(form.born === '' ? {} : { born: Number(form.born) }),
  };
}

export default function AuthorsPanel({ authors, onCreate, onUpdate, onDelete }) {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';

  const [form, setForm] = useState(EMPTY_AUTHOR);
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState(EMPTY_AUTHOR);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  function handleChange(event) {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  }

  function handleEditChange(event) {
    const { name, value } = event.target;
    setEditForm((prev) => ({ ...prev, [name]: value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await onCreate(toPayload(form));
      setForm(EMPTY_AUTHOR);
    } catch (err) {
      setError(err);
    } finally {
      setSaving(false);
    }
  }

  function startEdit(author) {
    setEditingId(author.id);
    setEditForm({ name: author.name, born: author.born ? String(author.born) : '' });
    setError(null);
  }

  async function handleEditSubmit(event) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await onUpdate(editingId, toPayload(editForm));
      setEditingId(null);
    } catch (err) {
      setError(err);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id) {
    setSaving(true);
    setError(null);
    try {
      await onDelete(id);
    } catch (err) {
      setError(err);
    } finally {
      setSaving(false);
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
            {editingId === author.id ? (
              <form className="author-edit" onSubmit={handleEditSubmit}>
                <input name="name" value={editForm.name} onChange={handleEditChange} required maxLength={100} />
                <input name="born" type="number" value={editForm.born} onChange={handleEditChange} />
                <button type="submit" disabled={saving}>
                  Save
                </button>
                <button type="button" onClick={() => setEditingId(null)} disabled={saving}>
                  Cancel
                </button>
              </form>
            ) : (
              <>
                <span>
                  {author.name}
                  {author.born ? ` (${author.born})` : ''}
                </span>
                {isAdmin && (
                  <span className="author-actions">
                    <button type="button" onClick={() => startEdit(author)} disabled={saving}>
                      Edit
                    </button>
                    <button type="button" className="danger" onClick={() => handleDelete(author.id)} disabled={saving}>
                      Delete
                    </button>
                  </span>
                )}
              </>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}