# Reading List — Assignment 10 (MongoDB + Mongoose)

**Student:** Madineh Zamani — **ID:** 230408909

This assignment moves the Reading List from Assignment 9 (Express 5 + React, data in memory) to **MongoDB** with **Mongoose**. MongoDB runs in Docker with Docker Compose. Books now reference an **Author** document, and **tags** are stored inside each book.

This project continues Assignment 9. The README of Assignment 9 is kept in [README-assignment9.md](README-assignment9.md), and the full Assignment 9 code is kept at the tag [`assignment9-final`](https://github.com/madinehz/Assignment9/tree/assignment9-final).

## What changed since Assignment 9

- Data is stored in MongoDB, so it survives a server restart.
- Validation is done by Mongoose schemas instead of a hand-written validator. `server/booksStore.js` and `server/validate.js` were removed.
- New resource: **authors** (`/api/authors`). A book stores the author's id, and the API returns it with `populate` as `{ id, name }`.
- Books have **tags** (an embedded array of strings, at most 5).
- `GET /api/books` returns a plain array. The total number of matching books is sent in the `X-Total-Count` header.
- Database errors are translated into clear HTTP responses: `400` for validation and cast errors, `409` for duplicates.
- The React client has an author select, a tags field, an authors panel, an author filter, and paging that uses `X-Total-Count`.

## Requirements

- Node.js 20.6 or newer (I used Node.js 26). The scripts use `node --env-file`.
- Docker Desktop (for MongoDB)
- Git Bash or another shell with `curl` for the examples below

## Setup and running

### 1. Start MongoDB

From the repository root:

```bash
docker compose up -d
docker compose ps
```

MongoDB 8 listens on `127.0.0.1:27017`. It only listens on localhost, so it is not reachable from other machines. The data is kept in the named volume `mongo-data`.

To check the database:

```bash
docker compose exec mongo mongosh --eval "db.runCommand({ ping: 1 })"
```

### 2. Start the server

```bash
cd server
npm install
cp .env.example .env
npm run seed
npm run dev
```

In PowerShell use `Copy-Item .env.example .env` instead of `cp`.

`npm run seed` deletes all authors and books and inserts 5 authors and 9 books. The server connects to MongoDB **before** it starts listening. If the database is not running, it prints an error and exits with a non-zero code:

```
Could not connect to MongoDB: connect ECONNREFUSED 127.0.0.1:27017
Is the database running? Try: docker compose up -d
```

### 3. Start the client

In a second terminal:

```bash
cd client
npm install
cp .env.example .env
npm run dev
```

Open http://localhost:5173.

### Stopping

```bash
docker compose down
```

This stops MongoDB but keeps the data in the volume. `docker compose down -v` also deletes the volume, which deletes all data.

## Environment variables

| File | Variable | Default | Meaning |
|---|---|---|---|
| `server/.env` | `PORT` | `3000` | Port of the API |
| `server/.env` | `CLIENT_ORIGIN` | `http://localhost:5173` | The only origin allowed by CORS |
| `server/.env` | `MONGODB_URI` | `mongodb://127.0.0.1:27017/readinglist` | MongoDB connection string |
| `client/.env` | `VITE_API_URL` | `http://localhost:3000` | Base URL of the API |

The `.env` files are not committed. Only the `.env.example` files are.

## Project structure

```
assignment9/
├── compose.yaml              MongoDB service and named volume
├── README.md                 this file (Assignment 10)
├── README-assignment9.md     README of Assignment 9
├── docs/                     screenshots
├── server/
│   ├── .env.example
│   ├── package.json          scripts: start, dev, seed
│   ├── server.js             Express app, routes, error translation, connect-then-listen
│   ├── seed.js               resets the database with sample authors and books
│   └── models/
│       ├── Author.js         Author schema and model
│       ├── Book.js           Book schema, model, GENRES, compound unique index
│       └── toJSON.js         shared transform: _id -> id, removes __v
└── client/
    ├── .env.example
    └── src/
        ├── App.jsx           state, data loading, handlers, paging
        ├── index.css
        ├── api/
        │   ├── request.js    fetch helper, ApiError with status and details
        │   ├── books.js      book requests, reads X-Total-Count
        │   └── authors.js    author requests
        └── components/
            ├── AuthorsPanel.jsx
            ├── BookFilters.jsx
            ├── BookForm.jsx
            ├── BookItem.jsx
            ├── BookList.jsx
            ├── ErrorMessage.jsx
            ├── StatsPanel.jsx
            └── genres.js
```

## Data model

### Author (`authors` collection)

| Field | Type | Rules |
|---|---|---|
| `name` | String | required, trimmed, 1–100 characters, **unique** |
| `born` | Number | optional, integer, from 1000 to the current year |
| `createdAt`, `updatedAt` | Date | added by `timestamps` |

### Book (`books` collection)

| Field | Type | Rules |
|---|---|---|
| `title` | String | required, trimmed, 1–100 characters |
| `author` | ObjectId, ref `Author` | required, must be an existing author |
| `year` | Number | required, integer, from 1000 to the current year |
| `genre` | String | one of the values in `GENRES` (see `server/models/Book.js`); default `other` |
| `read` | Boolean | default `false` |
| `rating` | Number or null | default `null`, integer 1–5, **only allowed when `read` is `true`** |
| `tags` | [String] | embedded array, at most 5, each trimmed, lowercase, 1–20 characters |
| `createdAt`, `updatedAt` | Date | added by `timestamps` |

**Indexes**
- `authors`: unique index on `name`
- `books`: unique compound index on `{ title: 1, author: 1 }` with collation `{ locale: 'en', strength: 2 }`. The same title by the same author cannot be added twice, even with different capital letters. The same title by a different author is allowed.

Both schemas use `strict` mode, so unknown fields are ignored. Both use the same `toJSON` transform, so the API returns `id` instead of `_id` and never returns `__v`.

## API endpoints

| Method | Path | Success | Errors |
|---|---|---|---|
| GET | `/api/authors` | 200, array sorted by name | |
| GET | `/api/authors/:id` | 200 | 400 invalid id, 404 |
| POST | `/api/authors` | 201 + `Location` | 400 validation, 409 duplicate name |
| PATCH | `/api/authors/:id` | 200 | 400, 404, 409 |
| DELETE | `/api/authors/:id` | 204 | 400, 404, 409 author still has books |
| GET | `/api/books` | 200, array + `X-Total-Count` | 400 bad query |
| GET | `/api/books/:id` | 200, author populated | 400 invalid id, 404 |
| POST | `/api/books` | 201 + `Location`, author populated | 400 validation or unknown author, 409 duplicate |
| PUT | `/api/books/:id` | 200 | 400, 404, 409 |
| PATCH | `/api/books/:id` | 200 | 400 (also for an empty body), 404, 409 |
| DELETE | `/api/books/:id` | 204 | 400 invalid id, 404 |
| GET | `/api/stats` | 200 | |

**Query parameters of `GET /api/books`:** `q` (title search, case-insensitive), `author` (author id), `genre`, `read` (`true`/`false`), `tag`, `sort` (`createdAt` default, `title`, `year`, `rating`), `order` (`asc`/`desc`), `limit` (1–50, default 10), `page` (default 1). A repeated parameter such as `?genre=a&genre=b` is rejected with 400.

Error responses always have the form `{ "error": "message" }`. Validation errors also have `"details": [ ... ]` with one message per invalid field.

## Evidence: curl

_Added in the next commit._

## Evidence: mongosh

_Added in a later commit._

## Reasoning questions

_Added in a later commit._

## Self-study

_Added in a later commit._

## Challenges

_Added in a later commit._