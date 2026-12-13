# Assignment 9 – Reading List (Express 5 + React)

- **Student:** Madineh Zamani
- **Student ID:** 230408909
- **Course:** Web Programming – Fall 2026

A full-stack Reading List app: a REST API written with Node.js and Express 5 (data kept in memory)
and a React client built with Vite that uses it.

## 1. How to install and run

Requirements: Node.js (current LTS) and npm.

### Server (port 3000 by default)

```bash
cd server
npm install
npm run dev        # node --watch server.js  (restarts on file changes)
# or
npm start          # node server.js
```

Environment variables (optional):

| Variable        | Default                 | Meaning                                  |
| --------------- | ----------------------- | ---------------------------------------- |
| `PORT`          | `3000`                  | Port of the API                          |
| `CLIENT_ORIGIN` | `http://localhost:5173` | The only origin allowed by CORS          |

Example (macOS / Linux / Git Bash): `PORT=4000 CLIENT_ORIGIN=http://localhost:5173 npm run dev`
Example (Windows PowerShell): `$env:PORT=4000; npm run dev`

### Client (port 5173)

```bash
cd client
npm install
cp .env.example .env     # Windows: copy .env.example .env
npm run dev
```

| Variable       | Example                 | Meaning                     |
| -------------- | ----------------------- | --------------------------- |
| `VITE_API_URL` | `http://localhost:3000` | Base URL of the Express API |

Open http://localhost:5173 . The client talks to the API directly (no Vite proxy): the server sends the
CORS headers itself with the `cors` package.

## 2. File organization

```
assignment9/
├─ server/
│  ├─ server.js        Express app: middleware, routes, 404 fallback, error middleware
│  ├─ booksStore.js    In-memory data (async functions, immutable updates)
│  ├─ validate.js      Hand-written validation (id, book body, PATCH, query string)
│  ├─ package.json
│  └─ package-lock.json
├─ client/
│  ├─ src/
│  │  ├─ api/books.js          All fetch calls + shared request helper
│  │  ├─ components/
│  │  │  ├─ BookFilters.jsx     Search, genre, read, sort, order
│  │  │  ├─ BookForm.jsx        Add (POST) and edit (PUT) form
│  │  │  ├─ BookItem.jsx        One book: toggle read, rating (PATCH), edit, delete
│  │  │  ├─ BookList.jsx        Loading / error / empty states + list
│  │  │  ├─ StatsPanel.jsx      GET /api/stats
│  │  │  └─ genres.js
│  │  ├─ App.jsx
│  │  ├─ main.jsx
│  │  └─ index.css
│  ├─ .env.example
│  ├─ eslint.config.js
│  ├─ index.html
│  ├─ package.json
│  └─ vite.config.js        (no proxy)
├─ docs/
│  └─ preflight.png
├─ .gitignore
└─ README.md
```

## 3. API summary

| Method and path         | Success                    | Errors        |
| ----------------------- | -------------------------- | ------------- |
| `GET /api/books`        | 200                        | 400           |
| `GET /api/books/:id`    | 200                        | 400, 404      |
| `POST /api/books`       | 201 + `Location` header    | 400, 409      |
| `PUT /api/books/:id`    | 200                        | 400, 404, 409 |
| `PATCH /api/books/:id`  | 200                        | 400, 404, 409 |
| `DELETE /api/books/:id` | 204 (no body)              | 400, 404      |
| `GET /api/stats`        | 200                        | –             |

`GET /api/books` returns `{ books, total, page, limit, totalPages }` and accepts
`genre`, `read`, `q`, `sort` (title, author, year, rating), `order` (asc, desc), `limit` (1–50), `page`.

All errors have the shape `{ "error": "message" }`.

**Test route:** `GET /api/crash` deliberately throws inside an async handler to prove that the
error middleware answers `500 { "error": "Something went wrong" }` without a stack trace.
It is kept on purpose for grading.

## 4. Testing evidence (curl)

### 4.1 200 – list with two query parameters
```
$ curl --include "http://localhost:3000/api/books?genre=fantasy&sort=title&order=desc"
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Content-Type: application/json; charset=utf-8
Content-Length: 290
ETag: W/"122-nSJNRE/sDuKaPEzwl4hF7SQwLWU"
Date: Wed, 09 Dec 2026 22:30:21 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"books":[{"id":5,"title":"The Name of the Wind","author":"Patrick Rothfuss","year":2007,"genre":"fantasy","read":false,"rating":null},{"id":1,"title":"The Hobbit","author":"J.R.R. Tolkien","year":1937,"genre":"fantasy","read":true,"rating":5}],"total":2,"page":1,"limit":50,"totalPages":1}
```

### 4.2 200 – one book
```
$ curl --include http://localhost:3000/api/books/2
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Content-Type: application/json; charset=utf-8
Content-Length: 101
ETag: W/"65-sJIR+FkFOOo7HskNYhvHmhbuIqo"
Date: Wed, 09 Dec 2026 22:30:31 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"id":2,"title":"1984","author":"George Orwell","year":1949,"genre":"fiction","read":true,"rating":4}
```

### 4.3 201 – create (Location header)
```
$ curl --include -X POST http://localhost:3000/api/books -H "Content-Type: application/json" -d '{"title":"Dune","author":"Frank Herbert","year":1965,"genre":"fiction"}'
HTTP/1.1 201 Created
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Location: /api/books/8
Content-Type: application/json; charset=utf-8
Content-Length: 105
ETag: W/"69-bRUU6L2nZZm/3RjqXh8F4RLTPHI"
Date: Wed, 09 Dec 2026 22:30:42 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"id":8,"title":"Dune","author":"Frank Herbert","year":1965,"genre":"fiction","read":false,"rating":null}
```

### 4.4 400 – invalid body
```
$ curl --include -X POST http://localhost:3000/api/books -H "Content-Type: application/json" -d '{"title":"","author":"X","year":3000,"genre":"poetry"}'
HTTP/1.1 400 Bad Request
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Content-Type: application/json; charset=utf-8
Content-Length: 192
ETag: W/"c0-FLHdv0tEtKwGxqsQTIDs6eBwMA0"
Date: Wed, 09 Dec 2026 22:31:03 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"title must be 1 to 100 characters long (after trimming); year must be an integer between 1000 and 2026; genre must be one of: fiction, non-fiction, science, history, fantasy, other"}
```

### 4.5 400 – repeated query parameter
```
$ curl --include "http://localhost:3000/api/books?genre=fiction&genre=history"
HTTP/1.1 400 Bad Request
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Content-Type: application/json; charset=utf-8
Content-Length: 58
ETag: W/"3a-6mT0mDMdSpAfOdjXJoHaV9ooo4w"
Date: Wed, 09 Dec 2026 22:31:13 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Query parameter \"genre\" must not be repeated"}
```

### 4.6 404 – missing book
```
$ curl --include http://localhost:3000/api/books/999
HTTP/1.1 404 Not Found
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Content-Type: application/json; charset=utf-8
Content-Length: 38
ETag: W/"26-NCNuNg8Bq8kpSh64K6XedJL3BrE"
Date: Wed, 09 Dec 2026 22:31:24 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Book with id 999 not found"}
```

### 4.7 409 – duplicate
```
$ curl --include -X POST http://localhost:3000/api/books -H "Content-Type: application/json" -d '{"title":"dune","author":"frank herbert","year":1965,"genre":"fiction"}'
HTTP/1.1 409 Conflict
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Content-Type: application/json; charset=utf-8
Content-Length: 70
ETag: W/"46-sH1m2DTrrPP/6Sbd/T/JACjoxO0"
Date: Wed, 09 Dec 2026 22:31:34 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"A book titled \"dune\" by \"frank herbert\" already exists"}
```

### 4.8 PUT and PATCH on the same book
```
$ curl --include -X PUT http://localhost:3000/api/books/8 -H "Content-Type: application/json" -d '{"title":"Dune","author":"Frank Herbert","year":1965,"genre":"fiction","read":true,"rating":5}'
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Content-Type: application/json; charset=utf-8
Content-Length: 101
ETag: W/"65-J5DQCHlXXFFR8UMn+unZ2GqX4xQ"
Date: Wed, 09 Dec 2026 22:31:44 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"id":8,"title":"Dune","author":"Frank Herbert","year":1965,"genre":"fiction","read":true,"rating":5}

$ curl --include -X PATCH http://localhost:3000/api/books/8 -H "Content-Type: application/json" -d '{"rating":3}'
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Content-Type: application/json; charset=utf-8
Content-Length: 101
ETag: W/"65-NoN7AWbbYSIz+L8k6AegT+qFlFE"
Date: Wed, 09 Dec 2026 22:31:56 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"id":8,"title":"Dune","author":"Frank Herbert","year":1965,"genre":"fiction","read":true,"rating":3}

$ curl --include -X PUT http://localhost:3000/api/books/8 -H "Content-Type: application/json" -d '{"rating":3}'
HTTP/1.1 400 Bad Request
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Content-Type: application/json; charset=utf-8
Content-Length: 258
ETag: W/"102-u+7jvNvDPBzeNKu5hXXqsbzEXPU"
Date: Wed, 09 Dec 2026 22:32:07 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"title is required and must be a string; author is required and must be a string; year must be an integer between 1000 and 2026; genre must be one of: fiction, non-fiction, science, history, fantasy, other; rating is only allowed when read is true"}
```

PATCH with only `{"rating":3}` changed just the rating (from 5 to 3) and kept the other fields. PUT with the same body returned 400, because PUT replaces the whole book, so it needs all the fields (title, author, year, genre).

### 4.9 204 delete, then 404 for the same delete
```
$ curl --include -X DELETE http://localhost:3000/api/books/8
HTTP/1.1 204 No Content
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Date: Wed, 09 Dec 2026 22:32:18 GMT
Connection: keep-alive
Keep-Alive: timeout=5



$ curl --include -X DELETE http://localhost:3000/api/books/8
HTTP/1.1 404 Not Found
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Content-Type: application/json; charset=utf-8
Content-Length: 36
ETag: W/"24-h0UF16CcN9f8dKhBtZhZzRBAmEA"
Date: Wed, 09 Dec 2026 22:32:31 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Book with id 8 not found"}
```

### 4.10 GET /api/stats before and after a change
```
$ curl --include http://localhost:3000/api/stats      # before the POST in 4.3
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Content-Type: application/json; charset=utf-8
Content-Length: 125
ETag: W/"7d-sMUUmKTxAcu6WpBqCXhYRorvIXY"
Date: Wed, 09 Dec 2026 22:29:29 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"total":7,"read":4,"unread":3,"averageRating":4,"byGenre":{"fantasy":2,"fiction":1,"science":2,"history":1,"non-fiction":1}}


$ curl --include http://localhost:3000/api/stats      # after the POST in 4.3
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Content-Type: application/json; charset=utf-8
Content-Length: 125
ETag: W/"7d-+qOGirI776DSVzdsctvj5Hus6Ck"
Date: Wed, 09 Dec 2026 22:30:52 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"total":8,"read":4,"unread":4,"averageRating":4,"byGenre":{"fantasy":2,"fiction":2,"science":2,"history":1,"non-fiction":1}}

```

### 4.11 Preflight (OPTIONS) in the browser Network tab

![OPTIONS preflight in Chrome DevTools](docs/preflight.png)

When the client sends a PATCH request (ticking "Read" on a book), the browser first sends an OPTIONS preflight request. The server answers with 204 No Content and the headers Access-Control-Allow-Origin: http://localhost:5173, Access-Control-Allow-Methods: GET,HEAD,PUT,PATCH,POST,DELETE and Access-Control-Allow-Headers: content-type. Only after that does the browser send the real PATCH request.

## 5. Reasoning questions

1. **Parameters.** id is a route parameter because it identifies one specific book. genre and sort are query parameters because they are optional filters or sorting options for a list of books. If id were in the query string (/api/books?id=5), the same URL /api/books would sometimes return a list and sometimes one book, so a single book would no longer have its own address for GET, PUT, PATCH and DELETE.

2. **Body parsing (experiment).** When I moved express.json() below the routes, req.body was undefined in the POST handler because the JSON body had not been parsed before the request reached the route. The POST returned 400 because the server could not validate the required fields from the body.

3. **One response (experiment).** When I removed the return before the early 404 response and requested /api/books/999, the client still received the 404 JSON, but the handler continued executing and reached res.json(book). The server log showed the error "Cannot set headers after they are sent to the client", because the handler tried to send a second response for the same request.

4. **PUT and PATCH.** PATCH is better when I only want to change one field, such as marking a book as read or changing its rating. PUT is better when I want to replace the complete book with a new complete representation.

5. **CORS (experiment).** When I set CLIENT_ORIGIN to the wrong value, the browser blocked the response because the server did not allow the browser's origin, and the browser console showed a CORS error. The server still received and logged the request because CORS is enforced by browsers. curl still works because curl is not a browser and does not enforce the browser's same-origin policy.

6. **Validation.** The server must validate the data because the client cannot be trusted. Someone can send requests directly to the API without using the React application, so the server must make sure that all stored data follows the required rules.

7. **State.** After restarting the server, the changes were lost and the books returned to the initial seed data. This shows that the data is stored only in the server's memory. To keep the data after a restart, the application would need persistent storage such as a database or a file.

## 6. Self-study notes

- **URLSearchParams:** URLSearchParams is used to create the query string part of a URL and automatically encodes special characters correctly. I used it in `client/src/api/books.js` in the `getBooks` function to convert filters such as q, genre, sort, and order into query parameters.
- **localeCompare:** localeCompare compares two strings and returns a negative, zero, or positive number, which can be used for sorting strings alphabetically. I used it in `server/booksStore.js` in the `compareBooks` function to sort books by title and author.
- **import.meta.env and the VITE_ prefix:** Vite provides environment variables to the browser through `import.meta.env`, and client-side variables must start with `VITE_`; only these variables are sent to the browser, so secret values are not exposed. I used `import.meta.env.VITE_API_URL` in `api/books.js` to get the server API URL, and I also included it in `.env.example`. After changing `.env`, the dev server must be restarted.
- **Empty 204 response in Express 5:** A 204 response means the request was successful but there is no content to return, so it should not have a response body. I used `res.status(204).end()` in the DELETE route in `server.js`, and the client request function also handles 204 responses without trying to read a body.
- **AbortController and AbortError:** AbortController can create a signal that is passed to fetch, and calling `controller.abort()` cancels the request and causes an AbortError. I used it in `App.jsx` inside `useEffect` to cancel the previous request when the filters change, so an old response does not replace the new results.

## 7. Challenges I faced

1. **Data disappearing after restarting the server.** The books disappeared whenever the server restarted because the data was stored only in memory. I learned that the current application does not have persistent storage, so the data returns to the initial seed data after a restart.
2. **Port already in use.** I got an EADDRINUSE error because I accidentally started the server twice in two different terminals. I stopped the extra server process and learned that only one process can use the same port at the same time.
3. **Sending JSON with curl on Windows.** I had some problems with JSON quotes when using curl in PowerShell. I used Git Bash instead, which made it easier to send the JSON requests correctly.
4. **Rating and read validation.** I had a problem when I tried to mark a rated book as unread because the API returned a 400 error. I learned that the validation rules require a book with a rating to have `read: true`, so the client now sends `rating: null` together with `read: false`.