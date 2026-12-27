import { randomUUID } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import express, { Router } from 'express';
import { requireAdmin } from '../auth.js';
import { HttpError, integer, text } from '../errors.js';

const CLEANING_MINUTES = 15;

// Trust the first bytes of the file, not its name.
function imageType(bytes) {
  if (bytes.subarray(0, 4).toString('hex') === '89504e47') return 'png';
  if (bytes.subarray(0, 3).toString('hex') === 'ffd8ff') return 'jpg';
  if (bytes.subarray(0, 4).toString() === 'RIFF' && bytes.subarray(8, 12).toString() === 'WEBP') return 'webp';
  return null;
}

export function adminRoutes(db, uploadsDir) {
  const router = Router();
  mkdirSync(uploadsDir, { recursive: true });

  // Every route below this line is staff only.
  router.use(requireAdmin);

  router.get('/programme', (req, res) => {
    const showtimes = db.prepare(`
      SELECT showtimes.*, title, duration,
             COUNT(seat) AS sold, COALESCE(SUM(booked_seats.price), 0) AS income
      FROM showtimes JOIN movies ON movies.id = movie_id
      LEFT JOIN booked_seats ON booked_seats.showtime_id = showtimes.id
      WHERE starts_at > ? GROUP BY showtimes.id ORDER BY starts_at`).all(new Date().toISOString());
    res.json({ showtimes, movies: db.prepare('SELECT * FROM movies ORDER BY title').all() });
  });

  router.post('/posters', express.raw({ type: 'image/*', limit: '3mb' }), async (req, res) => {
    const type = Buffer.isBuffer(req.body) ? imageType(req.body) : null;
    if (!type) throw new HttpError(400, 'Use a PNG, JPG or WebP picture.');
    const name = `${randomUUID()}.${type}`;
    await writeFile(join(uploadsDir, name), req.body);
    res.status(201).json({ poster: `/uploads/${name}` });
  });

  router.post('/movies', (req, res) => {
    const { title, genre, duration, language, description, poster } = req.body ?? {};
    if (!/^\/uploads\/[\w-]+\.(png|jpg|webp)$/.test(poster ?? '')) throw new HttpError(400, 'Add a poster picture.');
    const { lastInsertRowid } = db
      .prepare('INSERT INTO movies (title, genre, duration, language, description, poster) VALUES (?, ?, ?, ?, ?, ?)')
      .run(text(title, 'Title', 80), text(genre, 'Genre', 30), integer(duration, 'Duration', 1, 400),
        text(language, 'Language', 30), text(description, 'Description', 600), poster);
    res.status(201).json({ id: Number(lastInsertRowid) });
  });

  router.post('/showtimes', (req, res) => {
    const movie = db.prepare('SELECT * FROM movies WHERE id = ?').get(Number(req.body?.movieId) || 0);
    if (!movie) throw new HttpError(400, 'Choose a film.');
    const hall = integer(req.body.hall, 'Hall', 1, 2);
    const price = integer(req.body.price, 'Price', 100, 10000);
    const start = new Date(req.body.startsAt);
    if (Number.isNaN(start.getTime())) throw new HttpError(400, 'Choose a date and time.');
    if (start <= new Date()) throw new HttpError(400, 'Choose a time in the future.');

    const minutes = (count) => count * 60_000;
    const clash = db.prepare(`SELECT starts_at, title, duration FROM showtimes JOIN movies ON movies.id = movie_id
                              WHERE hall = ?`).all(hall).find((other) => {
      const otherStart = Date.parse(other.starts_at);
      return start.getTime() < otherStart + minutes(other.duration + CLEANING_MINUTES)
        && otherStart < start.getTime() + minutes(movie.duration + CLEANING_MINUTES);
    });
    if (clash) throw new HttpError(409, `Hall ${hall} is showing ${clash.title} then.`, { clash });

    const { lastInsertRowid } = db
      .prepare('INSERT INTO showtimes (movie_id, hall, starts_at, price) VALUES (?, ?, ?, ?)')
      .run(movie.id, hall, start.toISOString(), price);
    res.status(201).json({ id: Number(lastInsertRowid) });
  });

  router.delete('/showtimes/:id', (req, res) => {
    if (db.prepare('SELECT 1 FROM bookings WHERE showtime_id = ?').get(req.params.id)) {
      throw new HttpError(409, 'People hold tickets for this showing, so it has to stay.');
    }
    const { changes } = db.prepare('DELETE FROM showtimes WHERE id = ?').run(req.params.id);
    if (!changes) throw new HttpError(404, 'That showing is already gone.');
    res.status(204).end();
  });

  return router;
}
