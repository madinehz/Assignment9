#!/usr/bin/env bash
API=http://localhost:3000
NO_ID=000000000000000000000000

run() {
  local title="$1"
  shift
  echo
  echo "### $title"
  echo "\$ curl $*"
  curl -s -i "$@" | tr -d '\r' | grep -v -i -E '^(x-powered-by|vary|etag|date|connection|keep-alive|access-control-allow-origin|access-control-expose-headers|content-length):'
  echo
}

TOLKIEN=$(curl -s "$API/api/authors" | grep -o '"name":"J.R.R. Tolkien"[^}]*' | grep -o '[0-9a-f]\{24\}')
FIRST_BOOK=$(curl -s "$API/api/books?limit=1" | grep -o '"id":"[0-9a-f]\{24\}"' | tail -1 | cut -d'"' -f4)

run "1. Statistics before changes" "$API/api/stats"

run "2. List books: sorted by title, page 1, limit 3 (X-Total-Count header)" "$API/api/books?sort=title&order=asc&limit=3&page=1"

run "3. Filter by tag" "$API/api/books?tag=classic&limit=5"

run "4. One book with the author populated" "$API/api/books/$FIRST_BOOK"

echo
echo "### 5. Create an author (201 + Location)"
echo "\$ curl -X POST $API/api/authors -H 'Content-Type: application/json' -d '{\"name\":\"Isaac Asimov\",\"born\":1920}'"
curl -s -i -X POST "$API/api/authors" -H 'Content-Type: application/json' -d '{"name":"Isaac Asimov","born":1920}' | tr -d '\r' | grep -v -i -E '^(x-powered-by|vary|etag|date|connection|keep-alive|access-control-allow-origin|access-control-expose-headers|content-length):'
echo
ASIMOV=$(curl -s "$API/api/authors" | grep -o '"name":"Isaac Asimov"[^}]*' | grep -o '[0-9a-f]\{24\}')

BOOK_BODY="{\"title\":\"Foundation\",\"author\":\"$ASIMOV\",\"year\":1951,\"genre\":\"fiction\",\"tags\":[\"Sci-Fi\",\" Classic \"]}"
echo
echo "### 6. Create a book (201 + Location, author populated, tags trimmed and lowercased)"
echo "\$ curl -X POST $API/api/books -H 'Content-Type: application/json' -d '$BOOK_BODY'"
curl -s -i -X POST "$API/api/books" -H 'Content-Type: application/json' -d "$BOOK_BODY" | tr -d '\r' | grep -v -i -E '^(x-powered-by|vary|etag|date|connection|keep-alive|access-control-allow-origin|access-control-expose-headers|content-length):'
echo
NEW_BOOK=$(curl -s "$API/api/books?q=Foundation" | grep -o '"id":"[0-9a-f]\{24\}"' | tail -1 | cut -d'"' -f4)

DUP_BODY="{\"title\":\"FOUNDATION\",\"author\":\"$ASIMOV\",\"year\":1951}"
run "7. Duplicate title by the same author, different capitals (409)" -X POST "$API/api/books" -H 'Content-Type: application/json' -d "$DUP_BODY"

BAD_BODY="{\"title\":\"\",\"author\":\"$ASIMOV\",\"year\":3000,\"genre\":\"poetry\",\"tags\":[\"a\",\"b\",\"c\",\"d\",\"e\",\"f\"]}"
run "8. Validation errors with details (400)" -X POST "$API/api/books" -H 'Content-Type: application/json' -d "$BAD_BODY"

RATING_BODY="{\"title\":\"I, Robot\",\"author\":\"$ASIMOV\",\"year\":1950,\"read\":false,\"rating\":5}"
run "9. Rating on an unread book (400)" -X POST "$API/api/books" -H 'Content-Type: application/json' -d "$RATING_BODY"

GHOST_BODY="{\"title\":\"Ghost Book\",\"author\":\"$NO_ID\",\"year\":2000}"
run "10. Author that does not exist (400)" -X POST "$API/api/books" -H 'Content-Type: application/json' -d "$GHOST_BODY"

run "11a. Malformed id (400)" "$API/api/books/abc"
run "11b. Well-formed id that does not exist (404)" "$API/api/books/$NO_ID"

run "12. PATCH: mark the new book as read with rating 5 (200)" -X PATCH "$API/api/books/$NEW_BOOK" -H 'Content-Type: application/json' -d '{"read":true,"rating":5}'

run "13. Duplicate author name (409)" -X POST "$API/api/authors" -H 'Content-Type: application/json' -d '{"name":"Isaac Asimov"}'

run "14. Delete an author who still has books (409)" -X DELETE "$API/api/authors/$TOLKIEN"

run "15a. Delete the new book (204)" -X DELETE "$API/api/books/$NEW_BOOK"
run "15b. Delete it again (404)" -X DELETE "$API/api/books/$NEW_BOOK"

run "16. Delete the author now that he has no books (204)" -X DELETE "$API/api/authors/$ASIMOV"

run "17a. Invalid sort field (400)" "$API/api/books?sort=price"
run "17b. Repeated query parameter (400)" "$API/api/books?genre=fiction&genre=science"

run "18a. Sort by rating ascending (where do unrated books go?)" "$API/api/books?sort=rating&order=asc&limit=4"
run "18b. Sort by rating descending" "$API/api/books?sort=rating&order=desc&limit=4"

run "19. Malformed JSON body (400)" -X POST "$API/api/books" -H 'Content-Type: application/json' -d '{"title": "oops"'

run "20. Statistics after changes" "$API/api/stats"