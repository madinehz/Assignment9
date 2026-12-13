import BookItem from './BookItem.jsx';
import ErrorMessage from './ErrorMessage.jsx';

export default function BookList({ books, loading, error, onPatch, onDelete, onEdit }) {
  if (loading) {
    return <p className="status">Loading books...</p>;
  }
  if (error) {
    return <ErrorMessage error={error} />;
  }
  if (books.length === 0) {
    return <p className="status">No books found.</p>;
  }

  return (
    <ul className="book-list">
      {books.map((book) => (
        <BookItem key={book.id} book={book} onPatch={onPatch} onDelete={onDelete} onEdit={onEdit} />
      ))}
    </ul>
  );
}