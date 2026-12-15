const BASE_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';

let authToken = null;
let unauthorizedHandler = null;

export function setAuthToken(token) {
  authToken = token;
}

export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = handler;
}

export class ApiError extends Error {
  constructor(message, status, details) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

export async function request(path, { method = 'GET', body, signal } = {}) {
  const options = { method, signal, headers: {} };
  const sentToken = authToken;

  if (sentToken) {
    options.headers.Authorization = `Bearer ${sentToken}`;
  }

  if (body !== undefined) {
    options.headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(body);
  }

  const response = await fetch(`${BASE_URL}${path}`, options);

  if (response.status === 204) {
    return { data: null, headers: response.headers };
  }

  const text = await response.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }

  if (!response.ok) {
    if (response.status === 401 && sentToken && unauthorizedHandler) {
      unauthorizedHandler();
    }
    const message = data?.error ?? `Request failed with status ${response.status}`;
    throw new ApiError(message, response.status, data?.details ?? []);
  }

  return { data, headers: response.headers };
}