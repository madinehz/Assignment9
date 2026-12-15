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
├── docs/                     screenshots, curl script and its output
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
| `genre` | String | one of `fiction`, `non-fiction`, `science`, `history`, `fantasy`, `other`; default `other` |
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

All commands were run in Git Bash against a freshly seeded database (`npm run seed`). They are recorded with the script [`docs/curl-evidence.sh`](docs/curl-evidence.sh); the raw output is in [`docs/curl-evidence.txt`](docs/curl-evidence.txt). Headers that do not matter here (`Date`, `ETag`, `Connection`, CORS headers and so on) are left out.

#### 1. Statistics before changes

```bash
curl -i http://localhost:3000/api/stats
```

```http
HTTP/1.1 200 OK
Content-Type: application/json; charset=utf-8

{"total":9,"read":5,"unread":4,"averageRating":4.5,"byGenre":{"fiction":3,"fantasy":2,"history":2,"science":2}}
```

#### 2. List books: sorted by title, page 1, limit 3 (X-Total-Count header)

```bash
curl -i 'http://localhost:3000/api/books?sort=title&order=asc&limit=3&page=1'
```

```http
HTTP/1.1 200 OK
X-Total-Count: 9
Content-Type: application/json; charset=utf-8

[{"title":"1984","author":{"name":"George Orwell","id":"6b1fd95510b736ce53bda3f7"},"year":1949,"genre":"fiction","read":true,"rating":4,"tags":["dystopia","classic"],"createdAt":"2026-12-14T11:56:05.230Z","updatedAt":"2026-12-14T11:56:05.230Z","id":"6b1fd95510b736ce53bda3fd"},{"title":"Animal Farm","author":{"name":"George Orwell","id":"6b1fd95510b736ce53bda3f7"},"year":1945,"genre":"fiction","read":true,"rating":null,"tags":[],"createdAt":"2026-12-14T11:56:05.231Z","updatedAt":"2026-12-14T11:56:05.231Z","id":"6b1fd95510b736ce53bda3fe"},{"title":"Cosmos","author":{"name":"Carl Sagan","id":"6b1fd95510b736ce53bda3f9"},"year":1980,"genre":"science","read":true,"rating":4,"tags":["space","astronomy"],"createdAt":"2026-12-14T11:56:05.231Z","updatedAt":"2026-12-14T11:56:05.231Z","id":"6b1fd95510b736ce53bda401"}]
```

#### 3. Filter by tag

```bash
curl -i 'http://localhost:3000/api/books?tag=classic&limit=5'
```

```http
HTTP/1.1 200 OK
X-Total-Count: 3
Content-Type: application/json; charset=utf-8

[{"title":"The Hobbit","author":{"name":"J.R.R. Tolkien","id":"6b1fd95510b736ce53bda3f6"},"year":1937,"genre":"fantasy","read":true,"rating":5,"tags":["classic","adventure"],"createdAt":"2026-12-14T11:56:05.229Z","updatedAt":"2026-12-14T11:56:05.229Z","id":"6b1fd95510b736ce53bda3fb"},{"title":"1984","author":{"name":"George Orwell","id":"6b1fd95510b736ce53bda3f7"},"year":1949,"genre":"fiction","read":true,"rating":4,"tags":["dystopia","classic"],"createdAt":"2026-12-14T11:56:05.230Z","updatedAt":"2026-12-14T11:56:05.230Z","id":"6b1fd95510b736ce53bda3fd"},{"title":"Dune","author":{"name":"Frank Herbert","id":"6b1fd95510b736ce53bda3fa"},"year":1965,"genre":"fiction","read":true,"rating":5,"tags":["space","classic"],"createdAt":"2026-12-14T11:56:05.231Z","updatedAt":"2026-12-14T11:56:05.231Z","id":"6b1fd95510b736ce53bda403"}]
```

#### 4. One book with the author populated

```bash
curl -i http://localhost:3000/api/books/6b1fd95510b736ce53bda3fb
```

```http
HTTP/1.1 200 OK
Content-Type: application/json; charset=utf-8

{"title":"The Hobbit","author":{"name":"J.R.R. Tolkien","id":"6b1fd95510b736ce53bda3f6"},"year":1937,"genre":"fantasy","read":true,"rating":5,"tags":["classic","adventure"],"createdAt":"2026-12-14T11:56:05.229Z","updatedAt":"2026-12-14T11:56:05.229Z","id":"6b1fd95510b736ce53bda3fb"}
```

#### 5. Create an author (201 + Location)

```bash
curl -i -X POST http://localhost:3000/api/authors -H 'Content-Type: application/json' -d '{"name":"Isaac Asimov","born":1920}'
```

```http
HTTP/1.1 201 Created
Location: /api/authors/6b1fd9b26236c8d0877b10e3
Content-Type: application/json; charset=utf-8

{"name":"Isaac Asimov","born":1920,"createdAt":"2026-12-14T11:57:38.471Z","updatedAt":"2026-12-14T11:57:38.471Z","id":"6b1fd9b26236c8d0877b10e3"}
```

#### 6. Create a book (201 + Location, author populated, tags trimmed and lowercased)

```bash
curl -i -X POST http://localhost:3000/api/books -H 'Content-Type: application/json' -d '{"title":"Foundation","author":"6b1fd9b26236c8d0877b10e3","year":1951,"genre":"fiction","tags":["Sci-Fi"," Classic "]}'
```

```http
HTTP/1.1 201 Created
Location: /api/books/6b1fd9b3ccbd291013b9c335
Content-Type: application/json; charset=utf-8

{"title":"Foundation","author":{"name":"Isaac Asimov","id":"6b1fd9b26236c8d0877b10e3"},"year":1951,"genre":"fiction","read":false,"rating":null,"tags":["sci-fi","classic"],"createdAt":"2026-12-14T11:57:39.969Z","updatedAt":"2026-12-14T11:57:39.969Z","id":"6b1fd9b3ccbd291013b9c335"}
```

#### 7. Duplicate title by the same author, different capitals (409)

```bash
curl -i -X POST http://localhost:3000/api/books -H 'Content-Type: application/json' -d '{"title":"FOUNDATION","author":"6b1fd9b26236c8d0877b10e3","year":1951}'
```

```http
HTTP/1.1 409 Conflict
Content-Type: application/json; charset=utf-8

{"error":"A book with this title by this author already exists"}
```

#### 8. Validation errors with details (400)

```bash
curl -i -X POST http://localhost:3000/api/books -H 'Content-Type: application/json' -d '{"title":"","author":"6b1fd9b26236c8d0877b10e3","year":3000,"genre":"poetry","tags":["a","b","c","d","e","f"]}'
```

```http
HTTP/1.1 400 Bad Request
Content-Type: application/json; charset=utf-8

{"error":"Validation failed","details":["title is required","year must be between 1000 and 2026","genre must be one of: fiction, non-fiction, science, history, fantasy, other","a book can have at most 5 tags"]}
```

#### 9. Rating on an unread book (400)

```bash
curl -i -X POST http://localhost:3000/api/books -H 'Content-Type: application/json' -d '{"title":"I, Robot","author":"6b1fd9b26236c8d0877b10e3","year":1950,"read":false,"rating":5}'
```

```http
HTTP/1.1 400 Bad Request
Content-Type: application/json; charset=utf-8

{"error":"Validation failed","details":["rating is only allowed when read is true"]}
```

#### 10. Author that does not exist (400)

```bash
curl -i -X POST http://localhost:3000/api/books -H 'Content-Type: application/json' -d '{"title":"Ghost Book","author":"000000000000000000000000","year":2000}'
```

```http
HTTP/1.1 400 Bad Request
Content-Type: application/json; charset=utf-8

{"error":"author with id 000000000000000000000000 does not exist"}
```

#### 11a. Malformed id (400)

```bash
curl -i http://localhost:3000/api/books/abc
```

```http
HTTP/1.1 400 Bad Request
Content-Type: application/json; charset=utf-8

{"error":"Invalid id \"abc\": it must be a 24-character hex ObjectId"}
```

#### 11b. Well-formed id that does not exist (404)

```bash
curl -i http://localhost:3000/api/books/000000000000000000000000
```

```http
HTTP/1.1 404 Not Found
Content-Type: application/json; charset=utf-8

{"error":"Book with id 000000000000000000000000 not found"}
```

#### 12. PATCH: mark the new book as read with rating 5 (200)

```bash
curl -i -X PATCH http://localhost:3000/api/books/6b1fd9b3ccbd291013b9c335 -H 'Content-Type: application/json' -d '{"read":true,"rating":5}'
```

```http
HTTP/1.1 200 OK
Content-Type: application/json; charset=utf-8

{"title":"Foundation","author":{"name":"Isaac Asimov","id":"6b1fd9b26236c8d0877b10e3"},"year":1951,"genre":"fiction","read":true,"rating":5,"tags":["sci-fi","classic"],"createdAt":"2026-12-14T11:57:39.969Z","updatedAt":"2026-12-14T11:57:41.559Z","id":"6b1fd9b3ccbd291013b9c335"}
```

#### 13. Duplicate author name (409)

```bash
curl -i -X POST http://localhost:3000/api/authors -H 'Content-Type: application/json' -d '{"name":"Isaac Asimov"}'
```

```http
HTTP/1.1 409 Conflict
Content-Type: application/json; charset=utf-8

{"error":"An author with this name already exists"}
```

#### 14. Delete an author who still has books (409)

```bash
curl -i -X DELETE http://localhost:3000/api/authors/6b1fd95510b736ce53bda3f6
```

```http
HTTP/1.1 409 Conflict
Content-Type: application/json; charset=utf-8

{"error":"Cannot delete author \"J.R.R. Tolkien\": they still have 2 book(s)"}
```

#### 15a. Delete the new book (204)

```bash
curl -i -X DELETE http://localhost:3000/api/books/6b1fd9b3ccbd291013b9c335
```

```http
HTTP/1.1 204 No Content
```

#### 15b. Delete it again (404)

```bash
curl -i -X DELETE http://localhost:3000/api/books/6b1fd9b3ccbd291013b9c335
```

```http
HTTP/1.1 404 Not Found
Content-Type: application/json; charset=utf-8

{"error":"Book with id 6b1fd9b3ccbd291013b9c335 not found"}
```

#### 16. Delete the author now that he has no books (204)

```bash
curl -i -X DELETE http://localhost:3000/api/authors/6b1fd9b26236c8d0877b10e3
```

```http
HTTP/1.1 204 No Content
```

#### 17a. Invalid sort field (400)

```bash
curl -i 'http://localhost:3000/api/books?sort=price'
```

```http
HTTP/1.1 400 Bad Request
Content-Type: application/json; charset=utf-8

{"error":"sort must be one of: title, year, rating, createdAt"}
```

#### 17b. Repeated query parameter (400)

```bash
curl -i 'http://localhost:3000/api/books?genre=fiction&genre=science'
```

```http
HTTP/1.1 400 Bad Request
Content-Type: application/json; charset=utf-8

{"error":"Query parameter \"genre\" must not be repeated"}
```

#### 18a. Sort by rating ascending (where do unrated books go?)

```bash
curl -i 'http://localhost:3000/api/books?sort=rating&order=asc&limit=4'
```

```http
HTTP/1.1 200 OK
X-Total-Count: 9
Content-Type: application/json; charset=utf-8

[{"title":"The Lord of the Rings","author":{"name":"J.R.R. Tolkien","id":"6b1fd95510b736ce53bda3f6"},"year":1954,"genre":"fantasy","read":false,"rating":null,"tags":[],"createdAt":"2026-12-14T11:56:05.230Z","updatedAt":"2026-12-14T11:56:05.230Z","id":"6b1fd95510b736ce53bda3fc"},{"title":"Animal Farm","author":{"name":"George Orwell","id":"6b1fd95510b736ce53bda3f7"},"year":1945,"genre":"fiction","read":true,"rating":null,"tags":[],"createdAt":"2026-12-14T11:56:05.231Z","updatedAt":"2026-12-14T11:56:05.231Z","id":"6b1fd95510b736ce53bda3fe"},{"title":"Sapiens","author":{"name":"Yuval Noah Harari","id":"6b1fd95510b736ce53bda3f8"},"year":2011,"genre":"history","read":false,"rating":null,"tags":["humanity"],"createdAt":"2026-12-14T11:56:05.231Z","updatedAt":"2026-12-14T11:56:05.231Z","id":"6b1fd95510b736ce53bda3ff"},{"title":"Homo Deus","author":{"name":"Yuval Noah Harari","id":"6b1fd95510b736ce53bda3f8"},"year":2015,"genre":"history","read":false,"rating":null,"tags":[],"createdAt":"2026-12-14T11:56:05.231Z","updatedAt":"2026-12-14T11:56:05.231Z","id":"6b1fd95510b736ce53bda400"}]
```

#### 18b. Sort by rating descending

```bash
curl -i 'http://localhost:3000/api/books?sort=rating&order=desc&limit=4'
```

```http
HTTP/1.1 200 OK
X-Total-Count: 9
Content-Type: application/json; charset=utf-8

[{"title":"Dune","author":{"name":"Frank Herbert","id":"6b1fd95510b736ce53bda3fa"},"year":1965,"genre":"fiction","read":true,"rating":5,"tags":["space","classic"],"createdAt":"2026-12-14T11:56:05.231Z","updatedAt":"2026-12-14T11:56:05.231Z","id":"6b1fd95510b736ce53bda403"},{"title":"The Hobbit","author":{"name":"J.R.R. Tolkien","id":"6b1fd95510b736ce53bda3f6"},"year":1937,"genre":"fantasy","read":true,"rating":5,"tags":["classic","adventure"],"createdAt":"2026-12-14T11:56:05.229Z","updatedAt":"2026-12-14T11:56:05.229Z","id":"6b1fd95510b736ce53bda3fb"},{"title":"Cosmos","author":{"name":"Carl Sagan","id":"6b1fd95510b736ce53bda3f9"},"year":1980,"genre":"science","read":true,"rating":4,"tags":["space","astronomy"],"createdAt":"2026-12-14T11:56:05.231Z","updatedAt":"2026-12-14T11:56:05.231Z","id":"6b1fd95510b736ce53bda401"},{"title":"1984","author":{"name":"George Orwell","id":"6b1fd95510b736ce53bda3f7"},"year":1949,"genre":"fiction","read":true,"rating":4,"tags":["dystopia","classic"],"createdAt":"2026-12-14T11:56:05.230Z","updatedAt":"2026-12-14T11:56:05.230Z","id":"6b1fd95510b736ce53bda3fd"}]
```

#### 19. Malformed JSON body (400)

```bash
curl -i -X POST http://localhost:3000/api/books -H 'Content-Type: application/json' -d '{"title": "oops"'
```

```http
HTTP/1.1 400 Bad Request
Content-Type: application/json; charset=utf-8

{"error":"Malformed JSON in request body"}
```

#### 20. Statistics after changes

```bash
curl -i http://localhost:3000/api/stats
```

```http
HTTP/1.1 200 OK
Content-Type: application/json; charset=utf-8

{"total":9,"read":5,"unread":4,"averageRating":4.5,"byGenre":{"science":2,"history":2,"fantasy":2,"fiction":3}}
```

#### 21. Statistics change after a delete (separate earlier run)

The script above deletes everything it creates, so statistics 20 are the same as statistics 1. This earlier run shows that the statistics are computed from the database each time: after The Hobbit (rating 5) was deleted, `total`, `read` and `averageRating` all changed.

```bash
curl -i -X DELETE http://localhost:3000/api/books/6b1e993986c386523f5f67cc
curl -i -X DELETE http://localhost:3000/api/books/6b1e993986c386523f5f67cc
curl -i http://localhost:3000/api/stats
```

```http
HTTP/1.1 204 No Content

HTTP/1.1 404 Not Found
Content-Type: application/json; charset=utf-8

{"error":"Book with id 6b1e993986c386523f5f67cc not found"}

HTTP/1.1 200 OK
Content-Type: application/json; charset=utf-8

{"total":8,"read":4,"unread":4,"averageRating":4.3,"byGenre":{"fiction":3,"fantasy":1,"history":2,"science":2}}
```

### Where unrated books appear when sorting by rating

Unrated books have `rating: null`. MongoDB orders `null` **before** every number, so:

- with `sort=rating&order=asc` the unrated books come **first** (output 18a: The Lord of the Rings, Animal Farm, Sapiens and Homo Deus, all `null`);
- with `sort=rating&order=desc` they come **last**: output 18b starts with the 5-star books Dune and The Hobbit, and the unrated books are at the end of the list.

Books with the same rating are ordered by `_id` as a tie-breaker, so paging is stable.

## Evidence: mongosh

These commands read the database directly, without the API. They show how the data is really stored.

### A book document

```bash
docker compose exec mongo mongosh readinglist --quiet --eval "db.books.findOne()"
```

```js
{
  _id: ObjectId('6b1fd95510b736ce53bda3fb'),
  title: 'The Hobbit',
  author: ObjectId('6b1fd95510b736ce53bda3f6'),
  year: 1937,
  genre: 'fantasy',
  read: true,
  rating: 5,
  tags: [ 'classic', 'adventure' ],
  __v: 0,
  createdAt: ISODate('2026-12-14T11:56:05.229Z'),
  updatedAt: ISODate('2026-12-14T11:56:05.229Z')
}
```

- `author` is stored only as an **ObjectId** (a reference). The name is not copied into the book. The API adds the name with `populate('author', 'name')` (compare with curl output 4).
- `tags` is an **embedded** array inside the book document.
- `_id` and `__v` exist in the database, but the API returns `id` and hides `__v` because of the shared `toJSON` transform.
- `createdAt` and `updatedAt` are added by `timestamps: true`.

### An author document

```bash
docker compose exec mongo mongosh readinglist --quiet --eval "db.authors.findOne()"
```

```js
{
  _id: ObjectId('6b1fd95510b736ce53bda3f6'),
  name: 'J.R.R. Tolkien',
  born: 1892,
  __v: 0,
  createdAt: ISODate('2026-12-14T11:56:05.205Z'),
  updatedAt: ISODate('2026-12-14T11:56:05.205Z')
}
```

The `_id` of this author is the same value as `author` in the book above. That is the reference between the two collections.

### Indexes of the books collection

```bash
docker compose exec mongo mongosh readinglist --quiet --eval "db.books.getIndexes()"
```

```js
[
  { v: 2, key: { _id: 1 }, name: '_id_' },
  {
    v: 2,
    key: { title: 1, author: 1 },
    name: 'title_1_author_1',
    unique: true,
    collation: {
      locale: 'en',
      caseLevel: false,
      caseFirst: 'off',
      strength: 2,
      numericOrdering: false,
      alternate: 'non-ignorable',
      maxVariable: 'punct',
      normalization: false,
      backwards: false,
      version: '57.1'
    }
  }
]
```

- `title_1_author_1` is the compound index from `Book.js`. It was created by `Book.init()` when the server started.
- `unique: true` means the same title by the same author is rejected (curl output 7 gives 409).
- `strength: 2` means the comparison ignores capital letters, so `Foundation` and `FOUNDATION` count as the same title.

## Reasoning questions

### 1. Persistence

After restarting the server, all 9 books were still there, because the data is stored in MongoDB and not in the server's memory like in Assignment 9. After `docker compose down` and `docker compose up -d`, the container was removed and created again, but the 9 books were still there, because the data is kept in the named volume `mongo-data` (`volumes: - mongo-data:/data/db` in `compose.yaml`) and `down` does not delete volumes. After `docker compose down -v` and `docker compose up -d`, all books were gone and `/api/stats` showed `total: 0`, because `-v` also deletes the volume `assignment9_mongo-data`, so `up` created a new empty volume and the database started from zero.

### 2. `unique`

When I created the same book twice, Mongoose gave a `MongoServerError` with code `11000`. `unique: true` is not a validator: it only makes MongoDB create a unique index. Mongoose does not check for duplicates before saving; the database itself rejects the duplicate when it writes, so the error is not a `ValidationError`. In `server.js`, `translateDbError` checks `err.code === 11000` and turns it into HTTP `409` with the message "A book with this title by this author already exists".

### 3. Update validators

With `findByIdAndUpdate` and no options, the validator did not run and the year `3000` was saved in the database. With `runValidators: true`, I got a `ValidationError` with the message "year must be between 1000 and 2026" and nothing was saved. The assignment asks for find → change → `save()` in `PATCH` and `PUT` because `save()` always runs all validators, so we do not need to remember an extra option. Also, the rating validator uses `this.read`, and in `save()` `this` is the book document itself, so this rule is checked correctly.

### 4. Not found vs invalid

If the id has a wrong format, like `abc`, Mongoose cannot turn it into an ObjectId and gives a `CastError`, but my API checks it with `mongoose.isObjectIdOrHexString` before it reaches Mongoose and returns `400`. If the id has the right format but no book has it, `findById` does not throw an error and returns `null`, so the API returns `404`. So `400` means the client's request itself is wrong, and `404` means the request is correct but nothing was found with that id.

### 5. Embedding vs referencing

Tags are embedded because there are only a few of them, they belong only to that book, and they are usually shown together with the book. The author is referenced because one author can have several books, and a change to the author's data must apply to all of their books. If tags became important on their own, for example if every tag had a colour and a description and we wanted to manage them from one place, it would be better to store tags as a reference too.

### 6. Integrity and `populate`

After I removed the check and deleted J.R.R. Tolkien, The Hobbit came back with `"author": null`, because the book still stores Tolkien's ObjectId but it no longer points to an existing document. My code prevents this in the route `DELETE /api/authors/:id`: it counts the author's books with `Book.countDocuments({ author: id })` and, if the count is more than zero, returns `409` and does not delete the author. With Mongoose debug on, a list of 10 books sent 3 queries in total: `books.find` for the books, `books.countDocuments` for `X-Total-Count`, and `authors.find` with `$in`, which is the `populate` query. So `populate` added only one query, got all the authors at once, and put them in place of the ids in Node.

### 7. Secrets and configuration

`MONGODB_URI` is in `server/.env`, `server/.env.example` and `server/server.js` (only as a local default). `server/.env` is not committed because `.gitignore` ignores `.env` (`git check-ignore -v server/.env` shows `.gitignore:5:.env`); `.env.example` and `server.js` are committed, but they only contain the local address without any password, so a real secret only goes in `.env`. A classmate, or the owner of a hosted database, only needs to change `MONGODB_URI` in their own `.env` or as an environment variable, and the code reads it from `process.env.MONGODB_URI` without any change.

## Self-study

### 1. Case-insensitive unique title (collation)

I learned that with a normal unique index, `Foundation` and `FOUNDATION` count as two different titles, but with the collation `{ locale: 'en', strength: 2 }` the difference between capital and small letters is ignored. I used this collation on the `{ title, author }` index in `Book.js`, and I also added `.collation({ locale: 'en' })` to the sort in `GET /api/books`. To test it, curl output 7 tried to add `FOUNDATION` and got `409`, and `getIndexes()` in the mongosh section shows `strength: 2`.

### 2. Statistics with the aggregation pipeline

Instead of loading all books into JavaScript and counting them, `Book.aggregate()` with a `$group` stage computes the statistics inside MongoDB and returns only the final result. One aggregation computes the totals (number of books, read books and average rating) and a second one counts the books in each genre. `$avg` ignores `null` values, so unrated books do not change the average; to test it, after deleting The Hobbit the average changed from 4.5 to 4.3 (curl output 21).

### 3. `isValidObjectId` vs `isObjectIdOrHexString`

I tested both functions with different values: an ObjectId, a 12-byte `Uint8Array`, a 24-character hex string, a 12-character string and a number. `isValidObjectId` accepted even the 12-byte `Uint8Array`, but `isObjectIdOrHexString` rejected it; in Mongoose 9 both functions rejected the 12-character string and the number. Because an id in the URL or body must be exactly an ObjectId or a 24-character hex string, I used `isObjectIdOrHexString` to have a stricter and clearer check.

### 4. Mongoose debug mode

With `mongoose.set('debug', true)` the queries that Mongoose sends to MongoDB are printed in the terminal. When the server started, I saw that `Model.init()` sent `authors.createIndex` and `books.createIndex` to build the indexes, and that `populate` ran only one `authors.find` with `$in` for a list of 10 books. I turned this option on only temporarily for debugging and did not keep it in the final code, so the logs do not get crowded.

### 5. `lean()` and the `toJSON` transform

Without `lean()`, Mongoose returns a full document and our `toJSON` transform runs, so `_id` becomes `id` and `__v` is removed. With `.lean()`, a plain JavaScript object is returned, so the transform does not run and `_id` and `__v` stay in the result (I checked it by printing the same book both ways). That is why the API does not use `lean()`: the responses stay consistent, and methods like `save()` are available for `PUT` and `PATCH`.

### 6. MongoDB logs with `docker compose logs`

With `docker compose logs --tail 15 mongo` I read the logs of the MongoDB container and saw that my script connected with Mongoose 9.13.4 and Node.js 26, opened several connections, and closed them with `disconnect()`. I also saw that the connection was made without authentication and that WiredTiger saved a checkpoint. These logs are useful for debugging, for example when the server cannot connect, to see whether the connection reached MongoDB at all.

## Challenges

1. **`EADDRINUSE: port 3000`.** An old server was still running in another terminal, so port 3000 was already in use. I closed the extra terminal and started the server again.
2. **`author` in React.** `author` changed from a simple string to an object like `{ id, name }`, so the old code that rendered `book.author` gave an error. I changed it to `book.author?.name`.
3. **My guess about `isValidObjectId` was wrong.** I thought it accepts a 12-character string and a number too, but in Mongoose 9 the result was different. I ran a few experiments to see the real behaviour of the two functions, and then I used `isObjectIdOrHexString`.