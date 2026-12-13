import { GENRES } from './genres.js';

export default function BookFilters({ filters, authors, onChange }) {
  function handleChange(event) {
    onChange(event.target.name, event.target.value);
  }

  return (
    <section className="filters">
      <input
        type="search"
        name="q"
        placeholder="Search title..."
        value={filters.q}
        onChange={handleChange}
      />

      <select name="author" value={filters.author} onChange={handleChange}>
        <option value="">All authors</option>
        {authors.map((author) => (
          <option key={author.id} value={author.id}>
            {author.name}
          </option>
        ))}
      </select>

      <select name="genre" value={filters.genre} onChange={handleChange}>
        <option value="">All genres</option>
        {GENRES.map((genre) => (
          <option key={genre} value={genre}>
            {genre}
          </option>
        ))}
      </select>

      <select name="read" value={filters.read} onChange={handleChange}>
        <option value="">Read and unread</option>
        <option value="true">Read</option>
        <option value="false">Unread</option>
      </select>

      <select name="sort" value={filters.sort} onChange={handleChange}>
        <option value="">Sort: date added</option>
        <option value="title">Sort: title</option>
        <option value="year">Sort: year</option>
        <option value="rating">Sort: rating</option>
      </select>

      <select name="order" value={filters.order} onChange={handleChange}>
        <option value="asc">Ascending</option>
        <option value="desc">Descending</option>
      </select>
    </section>
  );
}