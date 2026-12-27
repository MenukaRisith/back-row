# Back Row

Movie ticket booking for an invented cinema in Colombo. Pick a seat and you sit down in it: the page flies you into a 3D hall, where the film is playing, and shows the screen from exactly there, before you pay.

PULZ’27, ../CodeFlow Web Development. Menuka Risith Rupalal, Grade 13, Kekirawa Central College.

- **Live site:** https://back-row.15.235.141.197.sslip.io
- **Walkthrough video:** ADD LINK AFTER RECORDING

## Test accounts

| Role | Email | Password |
| --- | --- | --- |
| Admin | `admin@backrow.example` | `house-lights-up` |
| User | `user@backrow.example` | `popcorn-please` |

These are public on purpose, for judging. Payments use a sample card and take no money.

## Run it

Needs Node.js 22.13 or newer.

```
git clone https://github.com/MenukaRisith/back-row
cd back-row
npm install
npm start
```

Open http://localhost:3000. The database is created and filled on the first start. `npm test` runs the tests, and `npm run art` redraws the film artwork.

| Setting | Default | What it does |
| --- | --- | --- |
| `PORT` | `3000` | Port to listen on |
| `DATA_DIR` | `./data` | Where the database and uploaded posters are kept. When hosted, this must be a disk that survives restarts |

The `Dockerfile` runs the same app with its data in `/data`.

## Features

| Required | Where |
| --- | --- |
| Film listing with poster, title, genre, duration | `/` |
| Film details and showtimes | `/movie/:id` |
| Seat map: free, selected, booked | `/seats/:showtimeId` |
| Booking summary, total and confirmation | Review window, then `/ticket/:code` |
| Login and booking history | `/login`, `/tickets` |
| Admin panel for films and showtimes | `/staff` |
| Phone and desktop layouts | Every page |

Extras: search and filters by title, genre, day and time; adult, child and VIP prices; recommendations; light and dark mode (the house lights switch, which also changes the lights in the 3D hall); downloadable ticket with a QR code that opens a door-check page.

## Architecture

```
server.js            starts the app
src/app.js           middleware, security headers, error handling
src/db.js            database tables and transactions
src/auth.js          passwords, sessions, requireUser and requireAdmin
src/seed.js          test accounts, films, and a rolling week of showings
src/routes/          auth, movies, bookings, admin
shared/pricing.js    seat and price rules, used by the server and the browser
public/js/main.js    page routing in the browser
public/js/films.js   plays the drawn films by moving their layers
public/js/hall.js    the 3D hall: room, curtains, light and camera
public/js/film-screen.js  shows a film on the 3D screen
public/js/motion.js  scroll, tilt and hover effects
public/js/views/     one file for each page
tools/draw-art.js    draws the film artwork as SVG, whole and in layers
test/api.test.js     API tests
```

Node.js and Express serve a JSON API and the static files. SQLite stores the data, through the module built into Node.js. The browser side is plain JavaScript modules, so there is no build step.

Each film is a list of drawn layers with rules for how they move (`public/art/*.json`). `layerPositions()` works out where every layer is at a given moment. On the 3D screen the layers are textures that stay on the graphics card, because copying a finished picture there for every frame took about 40 ms and made scrolling stutter. Animations are turned off for visitors who ask their device for less motion, and the site works without 3D.

## Database

| Table | Columns | Notes |
| --- | --- | --- |
| `users` | id, name, email, password_hash, role, created_at | email is unique, role is `user` or `admin` |
| `sessions` | token_hash, user_id, expires_at | last 7 days |
| `movies` | id, title, genre, duration, language, description, poster, art | `art` is set only for the built-in films |
| `showtimes` | id, movie_id, hall, starts_at, price | times are stored in UTC and shown in Colombo time |
| `bookings` | id, code, user_id, showtime_id, total, created_at | code is the ticket code |
| `booked_seats` | showtime_id, seat, booking_id, type, price | primary key (showtime_id, seat) |
| `settings` | key, value | how far ahead the programme is filled |

A user has many bookings, a booking has many booked seats, and a film has many showtimes. The primary key on `booked_seats` means the database itself refuses to sell a seat twice. A booking is saved in one transaction, so it gets all its seats or none.

## API

| Method and path | Access | What it does |
| --- | --- | --- |
| `GET /api/movies` | Anyone | Films with their coming showtimes |
| `GET /api/movies/:id` | Anyone | One film, with seats sold for each showtime |
| `GET /api/showtimes/:id` | Anyone | A showtime and its booked seats |
| `GET /api/recommendations` | Anyone | Three films, by your genres if you are logged in |
| `GET /api/auth/me` | Anyone | Who is logged in |
| `POST /api/auth/register` | Anyone | `{ name, email, password }` |
| `POST /api/auth/login` | Anyone | `{ email, password }` |
| `POST /api/auth/logout` | Anyone | Ends the session |
| `POST /api/bookings` | User | `{ showtimeId, tickets: [{ seat, type }] }` |
| `GET /api/bookings` | User | Your bookings |
| `GET /api/bookings/:code` | Owner | One booking |
| `GET /api/bookings/:code/qr.svg` | Anyone with the code | The QR code |
| `GET /api/bookings/:code/check` | Anyone with the code | Film, time and seats, without a name |
| `GET /api/admin/programme` | Admin | Showtimes with seats sold and income |
| `POST /api/admin/posters` | Admin | Uploads a PNG, JPG or WebP up to 3 MB |
| `POST /api/admin/movies` | Admin | Adds a film |
| `POST /api/admin/showtimes` | Admin | `{ movieId, hall, price, startsAt }` |
| `DELETE /api/admin/showtimes/:id` | Admin | Removes a showing nobody has booked |

Errors come back as `{ "error": "message" }` with a matching status code.

## Login and security

1. Passwords are hashed with scrypt and a random salt.
2. Logging in creates a random token. The browser keeps it in an `HttpOnly` cookie that page scripts cannot read, and the database keeps only its SHA-256 hash.
3. Every API request looks up the token. `requireAdmin` guards all of `/api/admin` on the server, so hiding the Staff link is only a convenience.
4. The server works out every price itself and ignores any price sent to it.
5. SQL uses bound parameters, page text is escaped, uploaded posters are checked by their first bytes, requests from other websites are refused, and eight wrong passwords cause a ten-minute wait.

## Limits

There is no way to cancel a booking. Both halls have the same 96 seats. Wrong password counts are kept in memory, so they reset when the server restarts.

## Credits

| What | Licence |
| --- | --- |
| [Express](https://expressjs.com) and [compression](https://github.com/expressjs/compression) | MIT |
| [Three.js](https://threejs.org) | MIT |
| [node-qrcode](https://github.com/soldair/node-qrcode) | MIT |
| [Dela Gothic One](https://fonts.google.com/specimen/Dela+Gothic+One) | SIL Open Font License |
| [Onest](https://fonts.google.com/specimen/Onest) | SIL Open Font License |

The films, posters, logo and 3D hall are original to this project. The artwork comes from `tools/draw-art.js`.
