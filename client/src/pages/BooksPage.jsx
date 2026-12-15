import { useEffect, useState } from 'react';
import { getBooks, getStats, createBook, replaceBook, patchBook, deleteBook } from '../api/books.js';
import { getAuthors, createAuthor, updateAuthor, deleteAuthor } from '../api/authors.js';
import BookFilters from '../components/BookFilters.jsx';
import BookList from '../components/BookList.jsx';
import BookForm from '../components/BookForm.jsx';
import StatsPanel from '../components/StatsPanel.jsx';
import AuthorsPanel from '../components/AuthorsPanel.jsx';
import ErrorMessage from '../components/ErrorMessage.jsx';
import UserBar from '../components/UserBar.jsx';

const PAGE_SIZE = 10;
const INITIAL_FILTERS = { q: '', author: '', genre: '', read: '', sort: '', order: 'asc' };

export default function BooksPage() {
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [books, setBooks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [stats, setStats] = useState(null);
  const [statsError, setStatsError] = useState(null);
  const [statsKey, setStatsKey] = useState(0);

  const [authors, setAuthors] = useState([]);
  const [authorsKey, setAuthorsKey] = useState(0);

  const [editingBook, setEditingBook] = useState(null);
  const [actionError, setActionError] = useState(null);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  useEffect(() => {
    const controller = new AbortController();

    getBooks({ ...filters, page, limit: PAGE_SIZE }, controller.signal)
      .then((data) => {
        setBooks(data.books);
        setTotal(data.total);
        setError(null);
        setLoading(false);
      })
      .catch((err) => {
        if (err.name === 'AbortError') return;
        setError(err);
        setLoading(false);
      });

    return () => controller.abort();
  }, [filters, page, reloadKey]);

  useEffect(() => {
    const controller = new AbortController();

    getStats(controller.signal)
      .then((data) => {
        setStats(data);
        setStatsError(null);
      })
      .catch((err) => {
        if (err.name === 'AbortError') return;
        setStatsError(err);
      });

    return () => controller.abort();
  }, [statsKey]);

  useEffect(() => {
    const controller = new AbortController();

    getAuthors(controller.signal)
      .then((data) => setAuthors(data))
      .catch((err) => {
        if (err.name === 'AbortError') return;
        setActionError(err);
      });

    return () => controller.abort();
  }, [authorsKey]);

  function refreshStats() {
    setStatsKey((key) => key + 1);
  }

  function reloadBooks() {
    setReloadKey((key) => key + 1);
  }

  function handleFilterChange(name, value) {
    setFilters((prev) => ({ ...prev, [name]: value }));
    setPage(1);
    setLoading(true);
  }

  function goToPage(newPage) {
    setPage(newPage);
    setLoading(true);
  }

  async function handleCreate(data) {
    await createBook(data);
    reloadBooks();
    refreshStats();
  }

  async function handleReplace(data) {
    const updated = await replaceBook(editingBook.id, data);
    setBooks((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
    setEditingBook(null);
    refreshStats();
  }

  async function handlePatch(id, changes) {
    setActionError(null);
    try {
      const updated = await patchBook(id, changes);
      setBooks((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
      refreshStats();
    } catch (err) {
      setActionError(err);
    }
  }

  async function handleDelete(id) {
    setActionError(null);
    try {
      await deleteBook(id);
      if (editingBook?.id === id) setEditingBook(null);
      if (books.length === 1 && page > 1) {
        goToPage(page - 1);
      } else {
        reloadBooks();
      }
      refreshStats();
    } catch (err) {
      setActionError(err);
    }
  }

  async function handleCreateAuthor(data) {
    await createAuthor(data);
    setAuthorsKey((key) => key + 1);
  }

    async function handleUpdateAuthor(id, data) {
    await updateAuthor(id, data);
    setAuthorsKey((key) => key + 1);
    reloadBooks();
  }

  async function handleDeleteAuthor(id) {
    await deleteAuthor(id);
    setAuthorsKey((key) => key + 1);
    if (filters.author === id) {
      handleFilterChange('author', '');
    }
  }

  return (
    <main className="app">
      <h1>Reading List</h1>
      <UserBar />

      <StatsPanel stats={stats} error={statsError} />

      <BookForm
        key={editingBook ? `edit-${editingBook.id}` : 'new'}
        book={editingBook}
        authors={authors}
        onSubmit={editingBook ? handleReplace : handleCreate}
        onCancel={() => setEditingBook(null)}
      />

      <AuthorsPanel
        authors={authors}
        onCreate={handleCreateAuthor}
        onUpdate={handleUpdateAuthor}
        onDelete={handleDeleteAuthor}
      />
      <BookFilters filters={filters} authors={authors} onChange={handleFilterChange} />

      <ErrorMessage error={actionError} onClose={() => setActionError(null)} />

      <BookList
        books={books}
        loading={loading}
        error={error}
        onPatch={handlePatch}
        onDelete={handleDelete}
        onEdit={setEditingBook}
      />

      <nav className="pagination">
        <button type="button" onClick={() => goToPage(page - 1)} disabled={page <= 1 || loading}>
          Previous
        </button>
        <span>
          Page {page} of {totalPages} ({total} books)
        </span>
        <button
          type="button"
          onClick={() => goToPage(page + 1)}
          disabled={page >= totalPages || loading}
        >
          Next
        </button>
      </nav>
    </main>
  );
}