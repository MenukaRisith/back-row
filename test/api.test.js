import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { isSeat, seatPrice, totalPrice } from '../shared/pricing.js';
import { createApp } from '../src/app.js';
import { openDatabase } from '../src/db.js';
import { fillProgramme, seed, TEST_ACCOUNTS } from '../src/seed.js';

const uploads = mkdtempSync(join(tmpdir(), 'backrow-'));
const db = openDatabase(':memory:');
const [admin, visitor] = TEST_ACCOUNTS;
let server;
let base;

before(async () => {
  await seed(db);
  server = createApp(db, uploads).listen(0);
  await new Promise((ready) => server.once('listening', ready));
  base = `http://localhost:${server.address().port}`;
});
after(() => {
  server.closeAllConnections();
  server.close();
  rmSync(uploads, { recursive: true });
});

async function call(method, path, { body, cookie, headers } = {}) {
  const raw = Buffer.isBuffer(body);
  const response = await fetch(base + path, {
    method,
    headers: { ...(body && { 'Content-Type': raw ? 'image/png' : 'application/json' }), ...(cookie && { cookie }), ...headers },
    body: raw ? body : body && JSON.stringify(body),
  });
  const type = response.headers.get('content-type') ?? '';
  return {
    status: response.status,
    cookie: response.headers.get('set-cookie')?.split(';')[0],
    setCookie: response.headers.get('set-cookie'),
    data: type.includes('json') ? await response.json() : await response.text(),
  };
}
const login = async ({ email, password }) => (await call('POST', '/api/auth/login', { body: { email, password } })).cookie;
const tomorrow = () => db.prepare('SELECT * FROM showtimes WHERE starts_at > ? ORDER BY starts_at').all(new Date(Date.now() + 864e5).toISOString());

test('prices: child, adult and VIP rows', () => {
  assert.equal(seatPrice(1200, 'A1', 'adult'), 1200);
  assert.equal(seatPrice(1200, 'A1', 'child'), 720);
  assert.equal(seatPrice(1200, 'H12', 'adult'), 1800);
  assert.equal(totalPrice(1200, [{ seat: 'A1', type: 'adult' }, { seat: 'G2', type: 'child' }]), 2520);
  assert.deepEqual(['A1', 'H12', 'A0', 'A13', 'I1', 'a1', undefined].map(isSeat), [true, true, false, false, false, false, false]);
});

test('films list their showings, and a missing film is a 404', async () => {
  const { data } = await call('GET', '/api/movies');
  assert.equal(data.movies.length, 8);
  assert.ok(data.movies.every((movie) => movie.showtimes.length && movie.poster && movie.genre && movie.duration));
  assert.equal((await call('GET', '/api/movies/999')).status, 404);
});

test('accounts: sign up, log in, log out', async () => {
  const body = { name: 'Asha', email: 'Asha@Example.com', password: 'long enough' };
  const joined = await call('POST', '/api/auth/register', { body });
  assert.equal(joined.status, 201);
  assert.equal(joined.data.user.role, 'user');
  assert.match(joined.setCookie, /HttpOnly/);
  assert.equal((await call('POST', '/api/auth/register', { body })).status, 409);
  assert.equal((await call('POST', '/api/auth/register', { body: { ...body, email: 'b@c.lk', password: 'short' } })).status, 400);
  assert.equal((await call('POST', '/api/auth/login', { body: { ...body, password: 'wrong wrong' } })).status, 401);
  const cookie = await login({ email: 'asha@example.com', password: body.password });
  assert.equal((await call('GET', '/api/auth/me', { cookie })).data.user.name, 'Asha');
  await call('POST', '/api/auth/logout', { cookie });
  assert.equal((await call('GET', '/api/auth/me', { cookie })).data.user, null);
  assert.ok(!db.prepare('SELECT password_hash FROM users').all().some((row) => row.password_hash.includes('long enough')));
});

test('nobody can sign up as an admin', async () => {
  const { data } = await call('POST', '/api/auth/register', { body: { name: 'X', email: 'x@y.lk', password: 'long enough', role: 'admin' } });
  assert.equal(data.user.role, 'user');
  assert.equal(db.prepare('SELECT role FROM users WHERE email = ?').get('x@y.lk').role, 'user');
});

test('guessing a password is stopped after eight tries', async () => {
  const body = { email: 'nobody@example.com', password: 'guess' };
  for (let i = 0; i < 8; i++) assert.equal((await call('POST', '/api/auth/login', { body })).status, 401);
  assert.equal((await call('POST', '/api/auth/login', { body })).status, 429);
});

test('booking: server sets the price, and a seat sells once', async () => {
  const cookie = await login(visitor);
  const [showtime] = tomorrow();
  const body = { showtimeId: showtime.id, total: 1, tickets: [{ seat: 'H6', type: 'adult', price: 1 }, { seat: 'C3', type: 'child' }] };
  assert.equal((await call('POST', '/api/bookings', { body })).status, 401);

  const race = await Promise.all([1, 2, 3].map(() => call('POST', '/api/bookings', { body, cookie })));
  assert.deepEqual(race.map(({ status }) => status).sort(), [201, 409, 409]);
  const { booking } = race.find(({ status }) => status === 201).data;
  assert.equal(booking.total, totalPrice(showtime.price, body.tickets));
  assert.deepEqual(race.find(({ status }) => status === 409).data.taken, ['H6', 'C3']);

  // One taken seat refuses the whole booking, so the free one is not lost.
  const mixed = { showtimeId: showtime.id, tickets: [{ seat: 'A1', type: 'adult' }, { seat: 'H6', type: 'adult' }] };
  assert.equal((await call('POST', '/api/bookings', { body: mixed, cookie })).status, 409);
  assert.deepEqual((await call('GET', `/api/showtimes/${showtime.id}`)).data.taken.sort(), ['C3', 'H6']);

  assert.equal((await call('GET', '/api/bookings', { cookie })).data.bookings[0].code, booking.code);
  const stranger = await login(admin);
  assert.equal((await call('GET', `/api/bookings/${booking.code}`, { cookie: stranger })).status, 404);
  assert.match((await call('GET', `/api/bookings/${booking.code}/qr.svg`)).data, /<svg/);
  assert.deepEqual(Object.keys((await call('GET', `/api/bookings/${booking.code}/check`)).data.ticket), ['title', 'starts_at', 'hall', 'seats']);

  const { movies } = (await call('GET', '/api/recommendations', { cookie })).data;
  assert.ok(movies.length && movies.every(({ id }) => id !== showtime.movie_id));
});

test('bad bookings are refused', async () => {
  const cookie = await login(visitor);
  const showtimeId = tomorrow()[1].id;
  const seats = (...list) => list.map((seat) => ({ seat, type: 'adult' }));
  const bad = [
    [], seats('Z9'), seats('A1', 'A1'), seats('A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7', 'A8', 'A9'),
    [{ seat: 'A1', type: 'free' }], [{ seat: 'A1', type: 'constructor' }], [null],
  ];
  for (const tickets of bad) assert.equal((await call('POST', '/api/bookings', { body: { showtimeId, tickets }, cookie })).status, 400);
  assert.equal((await call('POST', '/api/bookings', { body: { showtimeId: 'x', tickets: seats('A1') }, cookie })).status, 404);
  const past = db.prepare('INSERT INTO showtimes (movie_id, hall, starts_at, price) VALUES (1, 1, ?, 100)').run('2020-01-01T00:00:00.000Z');
  assert.equal((await call('POST', '/api/bookings', { body: { showtimeId: Number(past.lastInsertRowid), tickets: seats('A1') }, cookie })).status, 409);
});

test('every admin route refuses visitors and regular users', async () => {
  const cookie = await login(visitor);
  const routes = [['GET', 'programme'], ['POST', 'movies'], ['POST', 'showtimes'], ['POST', 'posters'], ['DELETE', 'showtimes/1']];
  for (const [method, path] of routes) {
    const body = method === 'POST' ? {} : undefined;
    assert.equal((await call(method, `/api/admin/${path}`, { body })).status, 401, path);
    assert.equal((await call(method, `/api/admin/${path}`, { body, cookie })).status, 403, path);
  }
});

test('staff can add a film, schedule it, and cannot double-book a hall', async () => {
  const cookie = await login(admin);
  const png = Buffer.from('89504e470d0a1a0a0000', 'hex');
  assert.equal((await call('POST', '/api/admin/posters', { body: Buffer.from('<svg onload=alert(1)>'), cookie })).status, 400);
  const { poster } = (await call('POST', '/api/admin/posters', { body: png, cookie })).data;
  const film = { title: 'Test Reel', genre: 'Drama', duration: 90, language: 'English', description: 'A test.', poster };
  assert.equal((await call('POST', '/api/admin/movies', { body: { ...film, duration: 0 }, cookie })).status, 400);
  assert.equal((await call('POST', '/api/admin/movies', { body: { ...film, poster: 'https://evil.example/x.png' }, cookie })).status, 400);
  const { id: movieId } = (await call('POST', '/api/admin/movies', { body: film, cookie })).data;

  const start = new Date(Date.now() + 40 * 864e5);
  const show = { movieId, hall: 1, price: 1000, startsAt: start.toISOString() };
  const added = await call('POST', '/api/admin/showtimes', { body: show, cookie });
  assert.equal(added.status, 201);
  const at = (minutes) => ({ ...show, startsAt: new Date(start.getTime() + minutes * 60_000).toISOString() });
  assert.equal((await call('POST', '/api/admin/showtimes', { body: at(104), cookie })).status, 409);
  assert.equal((await call('POST', '/api/admin/showtimes', { body: at(105), cookie })).status, 201);
  assert.equal((await call('POST', '/api/admin/showtimes', { body: { ...show, hall: 2 }, cookie })).status, 201);
  assert.equal((await call('POST', '/api/admin/showtimes', { body: { ...show, startsAt: '2020-01-01' }, cookie })).status, 400);

  assert.equal((await call('GET', `/api/movies/${movieId}`)).data.movie.showtimes.length, 3);
  assert.equal((await call('DELETE', `/api/admin/showtimes/${added.data.id}`, { cookie })).status, 204);
  const sold = db.prepare('SELECT showtime_id FROM bookings').get().showtime_id;
  assert.equal((await call('DELETE', `/api/admin/showtimes/${sold}`, { cookie })).status, 409);
});

test('another website cannot use a visitor’s cookie', async () => {
  const cookie = await login(visitor);
  for (const origin of ['https://evil.example', 'null']) {
    assert.equal((await call('POST', '/api/auth/logout', { body: {}, cookie, headers: { origin } })).status, 403);
  }
});

test('the programme rolls forward without bringing back removed showings', () => {
  const count = () => db.prepare('SELECT COUNT(*) AS n FROM showtimes').get().n;
  const before = count();
  fillProgramme(db);
  assert.equal(count(), before);
  fillProgramme(db, Date.now() + 864e5);
  assert.equal(count(), before + 10);
});
