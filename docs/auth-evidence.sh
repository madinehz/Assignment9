#!/usr/bin/env bash
API=http://localhost:3000
JSON='Content-Type: application/json'
HIDE='^(x-powered-by|vary|etag|date|connection|keep-alive|access-control-allow-origin|access-control-expose-headers|content-length):'

SEED_PW=$(grep '^SEED_PASSWORD=' server/.env | cut -d= -f2- | tr -d '\r')
ADMIN_PW=$(grep '^ADMIN_PASSWORD=' server/.env | cut -d= -f2- | tr -d '\r')

title() {
  echo
  echo "### $1"
  echo "\$ $2"
}

call() {
  curl -s -i "$@" | tr -d '\r' | grep -v -i -E "$HIDE"
  echo
}

token_of() {
  curl -s -X POST "$API/api/auth/login" -H "$JSON" -d "{\"email\":\"$1\",\"password\":\"$2\"}" | sed 's/.*"token":"\([^"]*\)".*/\1/'
}

(cd server && npm run seed > /dev/null)
sleep 1

title "1. Register a user (201, no hash in the response)" \
  "curl -i -X POST $API/api/auth/register -H '$JSON' -d '{\"email\":\"Grace@Example.com\",\"password\":\"grace-password-1\"}'"
call -X POST "$API/api/auth/register" -H "$JSON" -d '{"email":"Grace@Example.com","password":"grace-password-1"}'

title "2. Register with an extra \"role\": \"admin\" (still a normal user)" \
  "curl -i -X POST $API/api/auth/register -H '$JSON' -d '{\"email\":\"henry@example.com\",\"password\":\"henry-password-1\",\"role\":\"admin\"}'"
call -X POST "$API/api/auth/register" -H "$JSON" -d '{"email":"henry@example.com","password":"henry-password-1","role":"admin"}'

title "3. Duplicate email, different capitals (409)" \
  "curl -i -X POST $API/api/auth/register -H '$JSON' -d '{\"email\":\"GRACE@example.com\",\"password\":\"another-password\"}'"
call -X POST "$API/api/auth/register" -H "$JSON" -d '{"email":"GRACE@example.com","password":"another-password"}'

title "4. Invalid email (400)" \
  "curl -i -X POST $API/api/auth/register -H '$JSON' -d '{\"email\":\"not-an-email\",\"password\":\"long-enough-1\"}'"
call -X POST "$API/api/auth/register" -H "$JSON" -d '{"email":"not-an-email","password":"long-enough-1"}'

title "5. Password too short (400)" \
  "curl -i -X POST $API/api/auth/register -H '$JSON' -d '{\"email\":\"ivy@example.com\",\"password\":\"short\"}'"
call -X POST "$API/api/auth/register" -H "$JSON" -d '{"email":"ivy@example.com","password":"short"}'

title "6. Log in (200, token and user)" \
  "curl -i -X POST $API/api/auth/login -H '$JSON' -d '{\"email\":\"grace@example.com\",\"password\":\"grace-password-1\"}'"
call -X POST "$API/api/auth/login" -H "$JSON" -d '{"email":"grace@example.com","password":"grace-password-1"}'

title "7. Wrong password (401)" \
  "curl -i -X POST $API/api/auth/login -H '$JSON' -d '{\"email\":\"grace@example.com\",\"password\":\"wrong-password\"}'"
call -X POST "$API/api/auth/login" -H "$JSON" -d '{"email":"grace@example.com","password":"wrong-password"}'

title "8. Unknown email (401, same as 7)" \
  "curl -i -X POST $API/api/auth/login -H '$JSON' -d '{\"email\":\"nobody@example.com\",\"password\":\"wrong-password\"}'"
call -X POST "$API/api/auth/login" -H "$JSON" -d '{"email":"nobody@example.com","password":"wrong-password"}'

GRACE=$(token_of grace@example.com grace-password-1)
ALICE=$(token_of alice@example.com "$SEED_PW")
BOB=$(token_of bob@example.com "$SEED_PW")
ADMIN=$(token_of admin@example.com "$ADMIN_PW")

title "9. GET /api/me with a token (200)" \
  "curl -i $API/api/me -H \"Authorization: Bearer \$GRACE\""
call "$API/api/me" -H "Authorization: Bearer $GRACE"

title "10. GET /api/me without a token (401)" \
  "curl -i $API/api/me"
call "$API/api/me"

TAMPERED=$(node -e '
const [header, payload, signature] = process.argv[1].split(".");
const data = JSON.parse(Buffer.from(payload, "base64url").toString());
data.role = "admin";
console.log([header, Buffer.from(JSON.stringify(data)).toString("base64url"), signature].join("."));
' "$GRACE")

title "11. Tampered token: role changed to admin in the payload, old signature kept (401)" \
  "curl -i $API/api/me -H \"Authorization: Bearer \$TAMPERED\""
echo "payload of \$TAMPERED: $(node -e 'console.log(Buffer.from(process.argv[1].split(".")[1], "base64url").toString())' "$TAMPERED")"
call "$API/api/me" -H "Authorization: Bearer $TAMPERED"

GRACE_ID=$(curl -s "$API/api/me" -H "Authorization: Bearer $GRACE" | grep -o '"id":"[0-9a-f]\{24\}"' | cut -d'"' -f4)
EXPIRED=$(cd server && node --env-file=.env --input-type=module -e '
import jwt from "jsonwebtoken";
console.log(jwt.sign({ sub: process.argv[1], role: "user" }, process.env.JWT_SECRET, { algorithm: "HS256", expiresIn: "1s" }));
' "$GRACE_ID")
sleep 2

title "12. Expired token: signed with the real secret and expiresIn 1s, used 2 seconds later (401)" \
  "curl -i $API/api/me -H \"Authorization: Bearer \$EXPIRED\""
call "$API/api/me" -H "Authorization: Bearer $EXPIRED"

BOB_BOOK=$(curl -s "$API/api/books?limit=1" -H "Authorization: Bearer $BOB" | grep -o '"id":"[0-9a-f]\{24\}"' | tail -1 | cut -d'"' -f4)

title "13a. Bob reads his own book (200)" \
  "curl -i $API/api/books/$BOB_BOOK -H \"Authorization: Bearer \$BOB\""
call "$API/api/books/$BOB_BOOK" -H "Authorization: Bearer $BOB"

title "13b. Alice reads Bob's book (404)" \
  "curl -i $API/api/books/$BOB_BOOK -H \"Authorization: Bearer \$ALICE\""
call "$API/api/books/$BOB_BOOK" -H "Authorization: Bearer $ALICE"

ORWELL=$(curl -s "$API/api/authors" -H "Authorization: Bearer $GRACE" | grep -o '"name":"George Orwell"[^}]*' | grep -o '[0-9a-f]\{24\}')
BODY="{\"title\":\"Homage to Catalonia\",\"author\":\"$ORWELL\",\"year\":1938,\"owner\":\"000000000000000000000000\"}"

title "14. Create a book with an owner in the body (owner is the caller: $GRACE_ID)" \
  "curl -i -X POST $API/api/books -H \"Authorization: Bearer \$GRACE\" -H '$JSON' -d '$BODY'"
call -X POST "$API/api/books" -H "Authorization: Bearer $GRACE" -H "$JSON" -d "$BODY"

title "15. A normal user deletes an author (403)" \
  "curl -i -X DELETE $API/api/authors/$ORWELL -H \"Authorization: Bearer \$ALICE\""
call -X DELETE "$API/api/authors/$ORWELL" -H "Authorization: Bearer $ALICE"

title "16a. The administrator deletes an author who still has books (409)" \
  "curl -i -X DELETE $API/api/authors/$ORWELL -H \"Authorization: Bearer \$ADMIN\""
call -X DELETE "$API/api/authors/$ORWELL" -H "Authorization: Bearer $ADMIN"

NEW_AUTHOR=$(curl -s -X POST "$API/api/authors" -H "Authorization: Bearer $ALICE" -H "$JSON" -d '{"name":"Ursula K. Le Guin","born":1929}' | grep -o '"id":"[0-9a-f]\{24\}"' | cut -d'"' -f4)

title "16b. The administrator deletes an author without books (204)" \
  "curl -i -X DELETE $API/api/authors/$NEW_AUTHOR -H \"Authorization: Bearer \$ADMIN\""
call -X DELETE "$API/api/authors/$NEW_AUTHOR" -H "Authorization: Bearer $ADMIN"

title "17a. GET /api/stats for alice" \
  "curl -i $API/api/stats -H \"Authorization: Bearer \$ALICE\""
call "$API/api/stats" -H "Authorization: Bearer $ALICE"

title "17b. GET /api/stats for bob" \
  "curl -i $API/api/stats -H \"Authorization: Bearer \$BOB\""
call "$API/api/stats" -H "Authorization: Bearer $BOB"

title "18. Preflight for a request with an Authorization header (no token needed)" \
  "curl -i -X OPTIONS $API/api/books -H 'Origin: http://localhost:5173' -H 'Access-Control-Request-Method: GET' -H 'Access-Control-Request-Headers: authorization'"
curl -s -i -X OPTIONS "$API/api/books" -H 'Origin: http://localhost:5173' -H 'Access-Control-Request-Method: GET' -H 'Access-Control-Request-Headers: authorization' | tr -d '\r' | grep -v -i -E '^(x-powered-by|date|connection|keep-alive|content-length):'
echo