import { request } from './request.js';

export async function getBooks(params = {}, signal) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== '' && value !== undefined && value !== null) {
      search.set(key, String(value));
    }
  }
  const query = search.toString();
  const { data, headers } = await request(`/api/books${query ? `?${query}` : ''}`, { signal });
  return { books: data, total: Number(headers.get('X-Total-Count') ?? 0) };
}

export async function getBook(id, signal) {
  const { data } = await request(`/api/books/${encodeURIComponent(id)}`, { signal });
  return data;
}

export async function createBook(book) {
  const { data } = await request('/api/books', { method: 'POST', body: book });
  return data;
}

export async function replaceBook(id, book) {
  const { data } = await request(`/api/books/${encodeURIComponent(id)}`, { method: 'PUT', body: book });
  return data;
}

export async function patchBook(id, changes) {
  const { data } = await request(`/api/books/${encodeURIComponent(id)}`, { method: 'PATCH', body: changes });
  return data;
}

export async function deleteBook(id) {
  await request(`/api/books/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export async function getStats(signal) {
  const { data } = await request('/api/stats', { signal });
  return data;
}