import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS movies (
    id INTEGER PRIMARY KEY,
    title TEXT NOT NULL,
    genre TEXT NOT NULL,
    duration INTEGER NOT NULL CHECK (duration BETWEEN 1 AND 400),
    language TEXT NOT NULL,
    description TEXT NOT NULL,
    poster TEXT NOT NULL,
    art TEXT
  );
  CREATE TABLE IF NOT EXISTS showtimes (
    id INTEGER PRIMARY KEY,
    movie_id INTEGER NOT NULL REFERENCES movies(id) ON DELETE CASCADE,
    hall INTEGER NOT NULL CHECK (hall IN (1, 2)),
    starts_at TEXT NOT NULL,
    price INTEGER NOT NULL CHECK (price > 0),
    UNIQUE (hall, starts_at)
  );
  CREATE TABLE IF NOT EXISTS bookings (
    id INTEGER PRIMARY KEY,
    code TEXT NOT NULL UNIQUE,
    user_id INTEGER NOT NULL REFERENCES users(id),
    showtime_id INTEGER NOT NULL REFERENCES showtimes(id),
    total INTEGER NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
  -- The primary key is what makes selling one seat twice impossible.
  CREATE TABLE IF NOT EXISTS booked_seats (
    showtime_id INTEGER NOT NULL REFERENCES showtimes(id),
    seat TEXT NOT NULL,
    booking_id INTEGER NOT NULL REFERENCES bookings(id),
    type TEXT NOT NULL,
    price INTEGER NOT NULL,
    PRIMARY KEY (showtime_id, seat)
  );
  CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
  CREATE INDEX IF NOT EXISTS showtimes_by_movie ON showtimes (movie_id, starts_at);
  CREATE INDEX IF NOT EXISTS bookings_by_user ON bookings (user_id);
  CREATE INDEX IF NOT EXISTS seats_by_booking ON booked_seats (booking_id);
`;

export function openDatabase(file) {
  if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  db.exec(SCHEMA);
  return db;
}

export function transaction(db, work) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = work();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}
