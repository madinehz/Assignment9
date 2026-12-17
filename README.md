# Reading List — Assignment 11 (Users, JWT and Roles)

**Student:** Madineh Zamani — **ID:** 230408909

This assignment makes the Reading List **multi-user**. People register and log in, the API recognises them with a **JSON Web Token** sent in an `Authorization: Bearer` header, every user sees and changes **only their own books**, and changing or deleting authors is reserved for **administrators**.

This project continues the previous assignments in the same repository:

- Assignment 10 (MongoDB + Mongoose): [README-assignment10.md](README-assignment10.md), code at the tag [`assignment10-final`](https://github.com/madinehz/Assignment9/tree/assignment10-final)
- Assignment 9 (Express + React): [README-assignment9.md](README-assignment9.md), code at the tag [`assignment9-final`](https://github.com/madinehz/Assignment9/tree/assignment9-final)

## What changed since Assignment 10

- New **User** model (`email`, `passwordHash`, `role`). Passwords are hashed with **bcrypt** (cost 12) and the hash never leaves the server.
- New routes: `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/me`.
- Tokens are signed with **HS256**, contain only `sub` and `role`, and expire (default one hour).
- Every book has an **owner**. Every book query (list, one, create, update, delete, counts, statistics) is limited to the signed-in user. The unique rule is now **per owner**.
- Authors are shared. Any signed-in user may list and add authors; only an **admin** may change or delete them.
- Own middleware: `requestLogger`, `validateId`, `requireAuth`, `requireRole`.
- Two seed scripts: `npm run seed` (users, authors, books) and `npm run seed-admin` (one administrator).
- The React client has a login and registration page, an `AuthContext`, React Router with a `ProtectedRoute`, a log out button and role-aware author buttons.

## Requirements

- Node.js 20.6 or newer (I used Node.js 26). The scripts use `node --env-file`.
- Docker Desktop (for MongoDB)
- `bcrypt` installed without problems on Windows, so `bcryptjs` was not needed.
- Git Bash for the `curl` examples below

## Setup and running

### 1. Start MongoDB

From the repository root:

```bash
docker compose up -d
docker compose ps
```

MongoDB 8 listens on `127.0.0.1:27017`, and the data is kept in the named volume `mongo-data`.

### 2. Configure and start the server

```bash
cd server
npm install
cp .env.example .env
```

In PowerShell use `Copy-Item .env.example .env` instead of `cp`. Then edit `server/.env`:

- Put a long random value in `JWT_SECRET`. One way to make one:
  ```bash
  node --input-type=module -e "import { randomBytes } from 'node:crypto'; console.log(randomBytes(48).toString('hex'));"
  ```
- Choose `SEED_PASSWORD` (used for every seeded user) and `ADMIN_PASSWORD` (at least 8 characters each).

Then seed the database, create the administrator and start the API:

```bash
npm run seed
npm run seed-admin
npm run dev
```

- `npm run seed` empties the `books`, `authors` and `users` collections and creates **alice@example.com** and **bob@example.com** (role `user`), **admin@example.com** (role `admin`), 5 authors and 10 books split between alice and bob. All three users get `SEED_PASSWORD`. It is safe to run again.
- `npm run seed-admin` creates or replaces the administrator `ADMIN_EMAIL` with the password `ADMIN_PASSWORD`. If `ADMIN_EMAIL` is `admin@example.com`, it replaces the password set by the seed. Administrators can **only** be created this way, never through the API.

The server refuses to start without a good secret:

```
JWT_SECRET is missing or shorter than 32 characters. Set it in server/.env.
```

It also connects to MongoDB **before** it starts listening, and exits with a clear message if the database is not running.

### 3. Start the client

In a second terminal:

```bash
cd client
npm install
cp .env.example .env
npm run dev
```

Open http://localhost:5173. Log in as alice, bob or the administrator, or create a new account with **Create one**.

## Environment variables

| File | Variable | Example / default | Meaning |
|---|---|---|---|
| `server/.env` | `PORT` | `3000` | Port of the API |
| `server/.env` | `CLIENT_ORIGIN` | `http://localhost:5173` | The only origin allowed by CORS |
| `server/.env` | `MONGODB_URI` | `mongodb://127.0.0.1:27017/readinglist` | MongoDB connection string |
| `server/.env` | `JWT_SECRET` | *(at least 32 random characters)* | Secret for signing tokens; the server exits without it |
| `server/.env` | `JWT_EXPIRES_IN` | `1h` | Token lifetime (a value with a unit, like `15m` or `1h`) |
| `server/.env` | `SEED_PASSWORD` | *(your choice)* | Password of the users created by `npm run seed` |
| `server/.env` | `ADMIN_EMAIL` | `admin@example.com` | Administrator created by `npm run seed-admin` |
| `server/.env` | `ADMIN_PASSWORD` | *(your choice)* | Password of that administrator |
| `client/.env` | `VITE_API_URL` | `http://localhost:3000` | Base URL of the API |

The `.env` files are ignored by git. `server/.env.example` only contains placeholders.

## Project structure

```
assignment9/
├── compose.yaml                  MongoDB service and named volume
├── README.md                     this file (Assignment 11)
├── README-assignment10.md        README of Assignment 10
├── README-assignment9.md         README of Assignment 9
├── docs/                         screenshots, curl scripts and their output
├── server/
│   ├── .env.example
│   ├── package.json              scripts: start, dev, seed, seed-admin
│   ├── server.js                 app, middleware order, routes, error handler, connect-then-listen
│   ├── passwords.js              password rules (8 characters, 72 bytes), bcrypt hash and compare
│   ├── tokens.js                 signToken and verifyToken (HS256, expiry, pinned algorithm)
│   ├── seed.js                   users, authors and books for two users
│   ├── seed-admin.js             creates or replaces one administrator
│   ├── middleware/
│   │   ├── auth.js               requireAuth, requireRole
│   │   ├── validateId.js         400 for a malformed :id
│   │   └── requestLogger.js      method, URL, status and duration when the response finishes
│   └── models/
│       ├── User.js               email, passwordHash (select: false), role
│       ├── Book.js               owner, author, tags, per-owner unique index
│       ├── Author.js
│       └── toJSON.js             _id -> id, removes __v and passwordHash
└── client/
    ├── .env.example
    └── src/
        ├── main.jsx              wraps the app in AuthProvider
        ├── App.jsx               routes: /login and the protected /
        ├── AuthContext.jsx       AuthProvider and useAuth (session in localStorage)
        ├── ProtectedRoute.jsx    redirects to /login and remembers the page that was asked for
        ├── pages/
        │   ├── LoginPage.jsx     log in / create an account
        │   └── BooksPage.jsx     books, statistics, authors, filters, paging
        ├── api/
        │   ├── request.js        adds the Bearer header, calls the unauthorized handler on 401
        │   ├── auth.js           login, register, getMe
        │   ├── books.js
        │   └── authors.js
        └── components/
            ├── UserBar.jsx       signed-in email and role, log out button
            ├── AuthorsPanel.jsx  edit and delete buttons only for admins
            └── ... (BookForm, BookList, BookItem, BookFilters, StatsPanel, ErrorMessage)
```

## Middleware order

The order in `server.js` is deliberate:

| # | Middleware | Where | Why here |
|---|---|---|---|
| 1 | `requestLogger` | every request | First, so it measures and logs **every** request, also those rejected later with 401, 403 or 404. It logs only method, URL, status and duration, never a body or the `Authorization` header. |
| 2 | `cors(...)` | every request | Before authentication, so the browser's **preflight** `OPTIONS` request is answered without a token, and error responses also carry CORS headers the browser can read. |
| 3 | `express.json()` | every request | Parses JSON bodies before any route needs them; a malformed body goes to the error handler and becomes a JSON `400`. |
| 4 | `POST /api/auth/register`, `POST /api/auth/login` | public routes | Registered **before** `requireAuth`, so they do not need a token. |
| 5 | `requireAuth` | path prefixes `/api/me`, `/api/books`, `/api/authors`, `/api/stats` | Protects whole prefixes, so a route added later under them is protected automatically. Sets `req.user`. |
| 6 | `requireRole('admin')` | `PATCH` and `DELETE /api/authors/:id` | After `requireAuth`, because it needs `req.user`; before `validateId`, so a normal user always gets `403`. |
| 7 | `validateId` | every route with `:id` | Rejects a malformed id with `400` before any database query. |
| 8 | route handlers | | Every book query includes `owner: req.user._id`. |
| 9 | `404` fallback | `/api` | Unknown API routes get a JSON `404`. |
| 10 | error handler `(err, req, res, next)` | last | Turns malformed JSON into `400`, Mongoose validation and cast errors into `400`, duplicate keys (`11000`) into `409`, and anything else (for example a database error inside `requireAuth`) into `500`. |

## Users, passwords and tokens

- **Registration** accepts only `email` and `password`; any other field, including `role`, is ignored, so every new account is a `user`.
- The password must be a string of **at least 8 characters** and **at most 72 bytes**. bcrypt only uses the first 72 bytes of its input, so two long passwords that start with the same 72 bytes would get the same hash. The limit is checked in **bytes** (`Buffer.byteLength(password, 'utf8')`), not characters, because one non-English character can take 2 to 4 bytes.
- The password is hashed with `await bcrypt.hash(password, 12)`. Only `passwordHash` is stored; there is no `password` field, and the password is never logged.
- `passwordHash` has `select: false` in the schema, so normal queries do not load it. Only the login route asks for it with `.select('+passwordHash')`. The shared `toJSON` transform also deletes it, so it cannot be sent by accident.
- A duplicate email is detected by the **unique index** on `email` (error `11000` → `409`), not by searching first.
- **Login** gives the same `401` (`Invalid email or password`, with `WWW-Authenticate: Bearer`) for an unknown email and a wrong password. For an unknown email the password is still compared against a dummy hash, so both cases take about the same time.
- **Tokens** are signed with HS256 and the secret from the environment. The payload contains only `sub` (the user id) and `role`, plus `iat` and `exp`. `jwt.verify` is called with `algorithms: ['HS256']`.
- `requireAuth` answers `401` with `WWW-Authenticate: Bearer` and the generic message `Authentication required` for a missing, malformed, tampered or expired token, and for a token whose user no longer exists. A database error while loading the user is passed to `next(err)` and becomes a `500`.

## Authorization rules

| Route | Rule |
|---|---|
| `POST /api/auth/register`, `POST /api/auth/login` | Public |
| `GET /api/me` | Authenticated |
| `GET/POST /api/books`, `GET/PUT/PATCH/DELETE /api/books/:id` | Authenticated, owner only (another user's book is a `404`) |
| `GET /api/stats` | Authenticated, computed only from the caller's books |
| `GET /api/authors`, `GET /api/authors/:id`, `POST /api/authors` | Authenticated |
| `PATCH /api/authors/:id`, `DELETE /api/authors/:id` | Admin only (`403` for others); deleting an author who still has books of any user is a `409` |

The owner of a book always comes from the token. An `owner` in the request body is ignored when a book is created, and `PUT` and `PATCH` cannot change it.

## Evidence: curl

All requests were run in Git Bash with the script [`docs/auth-evidence.sh`](docs/auth-evidence.sh), which first runs `npm run seed`; the raw output is in [`docs/auth-evidence.txt`](docs/auth-evidence.txt). The script reads the seed and admin passwords from `server/.env` and never prints them. Tokens are kept in shell variables (`$GRACE`, `$ALICE`, `$BOB`, `$ADMIN`). Headers that do not matter here (`Date`, `ETag`, `Connection` and so on) are left out.

**How the special tokens were made:**

- **Tampered token (11):** I took grace's real token, decoded the middle part (the payload), changed `"role":"user"` to `"role":"admin"`, encoded it again and kept the **old signature**. The signature no longer matches the payload, so `jwt.verify` rejects it.
- **Expired token (12):** I signed a token for grace with the **real** secret and `expiresIn: '1s'`, waited 2 seconds and sent it. The signature is valid, but `exp` is in the past, so `jwt.verify` throws `TokenExpiredError`.

#### 1. Register a user (201, no hash in the response)

```bash
curl -i -X POST http://localhost:3000/api/auth/register -H 'Content-Type: application/json' -d '{"email":"Grace@Example.com","password":"grace-password-1"}'
```

```http
HTTP/1.1 201 Created
Content-Type: application/json; charset=utf-8

{"email":"grace@example.com","role":"user","createdAt":"2026-12-15T11:45:57.415Z","updatedAt":"2026-12-15T11:45:57.415Z","id":"6b212875df218b39b6364fe3"}
```

#### 2. Register with an extra "role": "admin" (still a normal user)

```bash
curl -i -X POST http://localhost:3000/api/auth/register -H 'Content-Type: application/json' -d '{"email":"henry@example.com","password":"henry-password-1","role":"admin"}'
```

```http
HTTP/1.1 201 Created
Content-Type: application/json; charset=utf-8

{"email":"henry@example.com","role":"user","createdAt":"2026-12-15T11:45:58.027Z","updatedAt":"2026-12-15T11:45:58.027Z","id":"6b212876df218b39b6364fe4"}
```

#### 3. Duplicate email, different capitals (409)

```bash
curl -i -X POST http://localhost:3000/api/auth/register -H 'Content-Type: application/json' -d '{"email":"GRACE@example.com","password":"another-password"}'
```

```http
HTTP/1.1 409 Conflict
Content-Type: application/json; charset=utf-8

{"error":"An account with this email already exists"}
```

#### 4. Invalid email (400)

```bash
curl -i -X POST http://localhost:3000/api/auth/register -H 'Content-Type: application/json' -d '{"email":"not-an-email","password":"long-enough-1"}'
```

```http
HTTP/1.1 400 Bad Request
Content-Type: application/json; charset=utf-8

{"error":"Validation failed","details":["email must be a valid email address"]}
```

#### 5. Password too short (400)

```bash
curl -i -X POST http://localhost:3000/api/auth/register -H 'Content-Type: application/json' -d '{"email":"ivy@example.com","password":"short"}'
```

```http
HTTP/1.1 400 Bad Request
Content-Type: application/json; charset=utf-8

{"error":"Validation failed","details":["password must be at least 8 characters long"]}
```

#### 6. Log in (200, token and user)

```bash
curl -i -X POST http://localhost:3000/api/auth/login -H 'Content-Type: application/json' -d '{"email":"grace@example.com","password":"grace-password-1"}'
```

```http
HTTP/1.1 200 OK
Content-Type: application/json; charset=utf-8

{"token":"eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiI2YjIxMjg3NWRmMjE4YjM5YjYzNjRmZTMiLCJyb2xlIjoidXNlciIsImlhdCI6MTc5NzMzNTE2MCwiZXhwIjoxNzk3MzM4NzYwfQ.AB6-eUlY6o-AXLYFaKJ6TnKM5ujvKPRTJAYXkUI5wMc","user":{"email":"grace@example.com","role":"user","createdAt":"2026-12-15T11:45:57.415Z","updatedAt":"2026-12-15T11:45:57.415Z","id":"6b212875df218b39b6364fe3"}}
```

#### 7. Wrong password (401)

```bash
curl -i -X POST http://localhost:3000/api/auth/login -H 'Content-Type: application/json' -d '{"email":"grace@example.com","password":"wrong-password"}'
```

```http
HTTP/1.1 401 Unauthorized
WWW-Authenticate: Bearer
Content-Type: application/json; charset=utf-8

{"error":"Invalid email or password"}
```

#### 8. Unknown email (401, same as 7)

```bash
curl -i -X POST http://localhost:3000/api/auth/login -H 'Content-Type: application/json' -d '{"email":"nobody@example.com","password":"wrong-password"}'
```

```http
HTTP/1.1 401 Unauthorized
WWW-Authenticate: Bearer
Content-Type: application/json; charset=utf-8

{"error":"Invalid email or password"}
```

#### 9. GET /api/me with a token (200)

```bash
curl -i http://localhost:3000/api/me -H "Authorization: Bearer $GRACE"
```

```http
HTTP/1.1 200 OK
Content-Type: application/json; charset=utf-8

{"email":"grace@example.com","role":"user","createdAt":"2026-12-15T11:45:57.415Z","updatedAt":"2026-12-15T11:45:57.415Z","id":"6b212875df218b39b6364fe3"}
```

#### 10. GET /api/me without a token (401)

```bash
curl -i http://localhost:3000/api/me
```

```http
HTTP/1.1 401 Unauthorized
WWW-Authenticate: Bearer
Content-Type: application/json; charset=utf-8

{"error":"Authentication required"}
```

#### 11. Tampered token: role changed to admin in the payload, old signature kept (401)

```bash
curl -i http://localhost:3000/api/me -H "Authorization: Bearer $TAMPERED"
```

The token sent here has this payload (`role` changed to `admin`, signature unchanged):

```
{"sub":"6b212875df218b39b6364fe3","role":"admin","iat":1797335162,"exp":1797338762}
```

```http
HTTP/1.1 401 Unauthorized
WWW-Authenticate: Bearer
Content-Type: application/json; charset=utf-8

{"error":"Authentication required"}
```

#### 12. Expired token: signed with the real secret and expiresIn 1s, used 2 seconds later (401)

```bash
curl -i http://localhost:3000/api/me -H "Authorization: Bearer $EXPIRED"
```

```http
HTTP/1.1 401 Unauthorized
WWW-Authenticate: Bearer
Content-Type: application/json; charset=utf-8

{"error":"Authentication required"}
```

#### 13a. Bob reads his own book (200)

```bash
curl -i http://localhost:3000/api/books/6b21287352f8013121786f2c -H "Authorization: Bearer $BOB"
```

```http
HTTP/1.1 200 OK
Content-Type: application/json; charset=utf-8

{"title":"Animal Farm","owner":"6b21287352f8013121786f20","author":{"name":"George Orwell","id":"6b21287352f8013121786f23"},"year":1945,"genre":"fiction","read":true,"rating":null,"tags":[],"createdAt":"2026-12-15T11:45:55.783Z","updatedAt":"2026-12-15T11:45:55.783Z","id":"6b21287352f8013121786f2c"}
```

#### 13b. Alice reads Bob's book (404)

```bash
curl -i http://localhost:3000/api/books/6b21287352f8013121786f2c -H "Authorization: Bearer $ALICE"
```

```http
HTTP/1.1 404 Not Found
Content-Type: application/json; charset=utf-8

{"error":"Book with id 6b21287352f8013121786f2c not found"}
```

#### 14. Create a book with an owner in the body (owner is the caller: 6b212875df218b39b6364fe3)

```bash
curl -i -X POST http://localhost:3000/api/books -H "Authorization: Bearer $GRACE" -H 'Content-Type: application/json' -d '{"title":"Homage to Catalonia","author":"6b21287352f8013121786f23","year":1938,"owner":"000000000000000000000000"}'
```

```http
HTTP/1.1 201 Created
Location: /api/books/6b212881df218b39b6364fe7
Content-Type: application/json; charset=utf-8

{"title":"Homage to Catalonia","owner":"6b212875df218b39b6364fe3","author":{"name":"George Orwell","id":"6b21287352f8013121786f23"},"year":1938,"genre":"other","read":false,"rating":null,"tags":[],"createdAt":"2026-12-15T11:46:09.879Z","updatedAt":"2026-12-15T11:46:09.879Z","id":"6b212881df218b39b6364fe7"}
```

#### 15. A normal user deletes an author (403)

```bash
curl -i -X DELETE http://localhost:3000/api/authors/6b21287352f8013121786f23 -H "Authorization: Bearer $ALICE"
```

```http
HTTP/1.1 403 Forbidden
Content-Type: application/json; charset=utf-8

{"error":"You do not have permission to do this"}
```

#### 16a. The administrator deletes an author who still has books (409)

```bash
curl -i -X DELETE http://localhost:3000/api/authors/6b21287352f8013121786f23 -H "Authorization: Bearer $ADMIN"
```

```http
HTTP/1.1 409 Conflict
Content-Type: application/json; charset=utf-8

{"error":"Cannot delete author \"George Orwell\": they still have 3 book(s)"}
```

#### 16b. The administrator deletes an author without books (204)

```bash
curl -i -X DELETE http://localhost:3000/api/authors/6b212882df218b39b6364fe8 -H "Authorization: Bearer $ADMIN"
```

```http
HTTP/1.1 204 No Content
```

#### 17a. GET /api/stats for alice

```bash
curl -i http://localhost:3000/api/stats -H "Authorization: Bearer $ALICE"
```

```http
HTTP/1.1 200 OK
Content-Type: application/json; charset=utf-8

{"total":5,"read":4,"unread":1,"averageRating":4.5,"byGenre":{"science":1,"fiction":2,"fantasy":2}}
```

#### 17b. GET /api/stats for bob

```bash
curl -i http://localhost:3000/api/stats -H "Authorization: Bearer $BOB"
```

```http
HTTP/1.1 200 OK
Content-Type: application/json; charset=utf-8

{"total":5,"read":2,"unread":3,"averageRating":3,"byGenre":{"history":2,"fiction":2,"science":1}}
```

#### 18. Preflight for a request with an Authorization header (no token needed)

```bash
curl -i -X OPTIONS http://localhost:3000/api/books -H 'Origin: http://localhost:5173' -H 'Access-Control-Request-Method: GET' -H 'Access-Control-Request-Headers: authorization'
```

```http
HTTP/1.1 204 No Content
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin, Access-Control-Request-Headers
Access-Control-Allow-Methods: GET,HEAD,PUT,PATCH,POST,DELETE
Access-Control-Allow-Headers: authorization
Access-Control-Expose-Headers: X-Total-Count,Location
```

**What the results show:**

- 1 and 2: no `passwordHash` in any response, and the extra `"role":"admin"` was ignored (`"role":"user"`).
- 7 and 8: the two failed logins are identical (status, `WWW-Authenticate` header and body).
- 13b: alice gets the same `404` for bob's book as for a book that does not exist.
- 14: the body said `"owner":"000000000000000000000000"`, but the saved owner is grace (`6b212875df218b39b6364fe3`, the same id as in 9).
- 16a: George Orwell has 3 books from **three different users** (alice's *1984*, bob's *Animal Farm* and grace's *Homage to Catalonia*), so even the administrator gets `409`.
- 17: alice and bob get different statistics because each one only counts their own 5 books.
- 18: the preflight gets `204` without any token and is allowed to send the `authorization` header.

## Evidence: mongosh

These commands read the database directly inside the container, without the API.

### A user document

```bash
docker compose exec mongo mongosh readinglist --quiet --eval "db.users.findOne()"
```

```js
{
  _id: ObjectId('6b21287352f8013121786f1f'),
  email: 'alice@example.com',
  passwordHash: '$2b$12$c0JMYO3MgDksB5E2bNLDSOs3EIeSYQ.Ww2s11R2SQAjyOfJqzpbf.',
  role: 'user',
  __v: 0,
  createdAt: ISODate('2026-12-15T11:45:55.753Z'),
  updatedAt: ISODate('2026-12-15T11:45:55.753Z')
}
```

- **Stored:** the email in lower case, the bcrypt hash, the role and the timestamps.
- `passwordHash` starts with `$2b$12$`: `2b` is the bcrypt version and `12` is the cost factor. The salt and the hash follow, so the salt does not need its own field.
- **Not stored:** there is no `password` field and no plain-text password anywhere. The hash is in the database, but the API never returns it (`select: false` and the `toJSON` transform).

### A book document

```bash
docker compose exec mongo mongosh readinglist --quiet --eval "db.books.findOne()"
```

```js
{
  _id: ObjectId('6b21287352f8013121786f27'),
  title: 'The Hobbit',
  owner: ObjectId('6b21287352f8013121786f1f'),
  author: ObjectId('6b21287352f8013121786f22'),
  year: 1937,
  genre: 'fantasy',
  read: true,
  rating: 5,
  tags: [ 'classic', 'adventure' ],
  __v: 0,
  createdAt: ISODate('2026-12-15T11:45:55.783Z'),
  updatedAt: ISODate('2026-12-15T11:45:55.783Z')
}
```

- `owner` and `author` are both stored only as **ObjectId references**, not as copies of the user or the author.
- The `owner` here (`...6f1f`) is the same value as alice's `_id` above, so this book belongs to alice.
- The API adds the author's name with `populate('author', 'name')`; the owner is never populated, because the client only ever sees its own books.

## Evidence: preflight in the browser

Logged in as alice, I opened the Network tab and reloaded the books page. Because the client sends an `Authorization` header to another origin (`localhost:5173` → `localhost:3000`), the browser first sends an `OPTIONS` **preflight** request for `/api/books`.

![Preflight request in the Network tab](docs/preflight-auth.png)

- **Request:** `OPTIONS http://localhost:3000/api/books?order=asc&page=1&limit=10`, with `Access-Control-Request-Headers: authorization`. The preflight itself carries **no token**.
- **Response:** `204 No Content` with
  - `Access-Control-Allow-Origin: http://localhost:5173`
  - `Access-Control-Allow-Headers: authorization`
  - `Access-Control-Allow-Methods: GET,HEAD,PUT,PATCH,POST,DELETE`
  - `Access-Control-Expose-Headers: X-Total-Count,Location`
- These headers allowed the browser to send the real `GET` with `Authorization: Bearer ...` right after. The preflight succeeds without a token only because `cors` is registered **before** `requireAuth`.
- The red, cancelled requests in the list are the first runs of the effects in React's development `StrictMode`; our `AbortController` cancels them and the second run is the real request.

## Reasoning questions

### 1. Order

When I registered `cors()` after `requireAuth`, the browser console showed a CORS error: the response to the preflight request did not pass the access control check because no `Access-Control-Allow-Origin` header was present. The first request that failed was the preflight `OPTIONS` request for `/api/books`, which got `401`. This happens because the preflight does not contain the `Authorization` header, so it reached `requireAuth` first and was rejected before the CORS middleware could add its headers. Because the preflight failed, the browser never sent the real `GET` request (`net::ERR_FAILED`), so `cors` must be registered before authentication.

### 2. Hashing

We use bcrypt instead of SHA-256 because SHA-256 is designed to be fast (100,000 hashes took only about 369 ms on my computer), while bcrypt is intentionally slow, has an adjustable cost, and includes a salt in the hash. In our test, cost 10 took about 84 ms, while cost 14 took about 1507 ms, making password guessing much slower for an attacker. However, the same delay applies to normal logins, so we chose cost 12 (about 0.3 seconds) as a balance between security and performance.

### 3. Tampering

The API rejected the tampered token with a `401` error because the signature no longer matched the modified payload, so `jwt.verify` threw a `JsonWebTokenError` ("invalid signature"). `jwt.decode` would have returned the modified `role: 'admin'` without checking the signature. This is unsafe because anyone can modify the payload and, if the application trusts it, a normal user could be treated as an admin.

### 4. Status codes

- **401:** `GET /api/me` without a token returns `401` because the user is not authenticated; `403` is wrong because the server does not know who the user is yet, and `404` is wrong because the route exists.
- **403:** When alice (a user) tries to delete an author, the API returns `403` because she is authenticated but does not have the required role; `401` is wrong because her token is valid, and `404` is wrong because the author exists.
- **404:** When alice requests bob's book, the API returns `404` because the book should appear as if it does not exist for alice; `403` would reveal that the book exists but she cannot access it, and `401` is wrong because alice is already authenticated.

### 5. Login messages

Both wrong-password and unknown-email attempts returned the same `401` status, `WWW-Authenticate: Bearer` header, and "Invalid email or password" message, with similar response times of about 0.3–0.4 seconds because a dummy hash is used for unknown emails. However, the registration route can still reveal whether an email exists by returning `409`, and very small timing differences could potentially be measured with a large number of requests.

### 6. Logout

After logging out, the old token still returned `200` when sent with curl. This is because logout only removes the token from `localStorage`; JWTs are stateless, so the server only checks the signature and expiration, meaning the token remains valid for up to one hour. To truly invalidate the token, the server would need a mechanism such as a denylist of revoked token ids that `requireAuth` checks, or a `tokenVersion` on the user that changes on logout.

### 7. Token storage

The client stores the token in `localStorage` under the `readingList.session` key, which makes it vulnerable to XSS because malicious JavaScript can read and steal the token. If the token were stored in an `httpOnly` cookie, JavaScript could not access it, so XSS could not directly steal the token, but the browser would automatically send the cookie with requests. This introduces the risk of CSRF, which can be mitigated using `SameSite` cookies or a CSRF token.

## Self-study

### 1. The 72-byte limit of bcrypt

bcrypt only uses the first 72 bytes of a password, so characters after that limit are ignored and two long passwords with the same first 72 bytes would get the same hash. We prevented this by checking the password length in **bytes** with `Buffer.byteLength(password, 'utf8')` before hashing and rejecting passwords longer than 72 bytes. Bytes matter, not characters, because one non-English character can take 2 to 4 bytes.

### 2. The dummy hash in login

A dummy hash is used when the email does not exist, so the server still performs a bcrypt comparison. This makes the response for an unknown email similar to a wrong password, in both content and time, and helps prevent timing-based email enumeration.

### 3. A strong random secret

We used `crypto.randomBytes` to generate a cryptographically secure random value (48 bytes, written as hex). This value was used as the JWT secret instead of a predictable string, and the server refuses to start if the secret is missing or shorter than 32 characters.

### 4. jwt.verify options and errors

We configured `jwt.verify` with `algorithms: ['HS256']`, so it accepts only the HS256 algorithm. This prevents tokens using an unexpected algorithm (for example `none`) from being accepted. `jwt.verify` throws a `TokenExpiredError` when `exp` is in the past and a `JsonWebTokenError` when the token is malformed or the signature is wrong (we saw "invalid signature" in the tampering test). `requireAuth` catches both and answers with the same generic `401`, so the client does not learn why the token was rejected.

### 5. The WWW-Authenticate header

The `WWW-Authenticate: Bearer` header tells the client that the API uses Bearer token authentication. It is returned with `401` responses, for example for a missing, invalid or expired token and for a failed login.

### 6. Making an expired token

We signed a token with the real secret and `expiresIn: '1s'`, so it expired one second after it was created, and sent it 2 seconds later. Its signature was still valid, so the `401` proves that the API also checks the expiry. This was useful for testing how the API handles expired JWTs.

### 7. Refresh tokens

A refresh token is a longer-lived token that can be used to obtain a new short-lived access token without making the user log in again. We did not implement refresh tokens in this project.

## Challenges

### 1. "Connection was reset" with node --watch on Windows

Sometimes I got a "Connection was reset" error because the server was restarting with `--watch` on Windows, for example right after I ran another Node script such as the seed. I solved it by waiting for the server to finish restarting before sending the request again. For the evidence script, which runs the seed and many requests in a row, I started the server with `npm start` (without `--watch`).

### 2. Port 5173 was already in use

Another project was already using port 5173, so Vite started the client on port 5174 instead. The frontend then failed with a "Failed to fetch" error, because CORS only allows the origin in `CLIENT_ORIGIN` (`http://localhost:5173`). I solved it by stopping the other project and starting the client again on port 5173.

### 3. Author PATCH and DELETE routes were mixed up

While adding `requireRole('admin')`, I accidentally pasted the DELETE line over the PATCH line in `server.js`. As a result, `DELETE /api/authors/:id` returned `200` with an updated author, and `PATCH` reached the `404` fallback. I checked the routes, corrected the two lines so that each endpoint handled the intended request, and tested both again (`403` for alice, `200` and `204` for the admin).

### 4. The page styling was deleted

I accidentally used Ctrl+A when pasting new CSS and replaced the whole contents of `index.css`, which removed the page styling. I restored the full CSS file and checked the page again to make sure the styles were working.

### 5. Keeping the seed passwords out of the evidence

I needed to test the seeded users without exposing their passwords. The seed scripts read `SEED_PASSWORD` and `ADMIN_PASSWORD` from `server/.env`, which is ignored by git, while `.env.example` only contains placeholders. The evidence script also reads the passwords from `.env` and keeps the tokens in shell variables, so no password appears in the curl commands, the outputs or this README.