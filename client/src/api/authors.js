import { request } from './request.js';

export async function getAuthors(signal) {
  const { data } = await request('/api/authors', { signal });
  return data;
}

export async function createAuthor(author) {
  const { data } = await request('/api/authors', { method: 'POST', body: author });
  return data;
}

export async function updateAuthor(id, changes) {
  const { data } = await request(`/api/authors/${encodeURIComponent(id)}`, { method: 'PATCH', body: changes });
  return data;
}

export async function deleteAuthor(id) {
  await request(`/api/authors/${encodeURIComponent(id)}`, { method: 'DELETE' });
}