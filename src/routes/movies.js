import { Router } from 'express';
import { HttpError } from '../errors.js';

export function movieRoutes(db) {
  const router = Router();
  const now = () => new Date().toISOString();
  const allMovies = db.prepare('SELECT * FROM movies ORDER BY id');
  const oneMovie = db.prepare('SELECT * FROM movies WHERE id = ?');
  const upcoming = db.prepare('SELECT * FROM showtimes WHERE starts_at > ? ORDER BY starts_at');
  const upcomingFor = db.prepare(`
    SELECT showtimes.*, (SELECT COUNT(*) FROM booked_seats WHERE showtime_id = showtimes.id) AS sold
    FROM showtimes WHERE movie_id = ? AND starts_at > ? ORDER BY starts_at`);

  router.get('/movies', (req, res) => {
    const byMovie = Map.groupBy(upcoming.all(now()), (showtime) => showtime.movie_id);
    res.json({ movies: allMovies.all().map((movie) => ({ ...movie, showtimes: byMovie.get(movie.id) ?? [] })) });
  });

  router.get('/movies/:id', (req, res) => {
    const movie = oneMovie.get(req.params.id);
    if (!movie) throw new HttpError(404, 'That film is not in the programme.');
    res.json({ movie: { ...movie, showtimes: upcomingFor.all(movie.id, now()) } });
  });

  router.get('/showtimes/:id', (req, res) => {
    const showtime = db.prepare('SELECT * FROM showtimes WHERE id = ?').get(req.params.id);
    if (!showtime) throw new HttpError(404, 'That showing was taken off the programme.');
    const taken = db.prepare('SELECT seat FROM booked_seats WHERE showtime_id = ?').all(showtime.id);
    res.json({ showtime, movie: oneMovie.get(showtime.movie_id), taken: taken.map(({ seat }) => seat) });
  });

  // Films you have not booked, the genres you book most first, then whatever sells best.
  router.get('/recommendations', (req, res) => {
    const userId = req.user?.id ?? 0;
    const movies = db.prepare(`
      WITH mine AS (
        SELECT movies.id, movies.genre FROM bookings
        JOIN showtimes ON showtimes.id = showtime_id JOIN movies ON movies.id = movie_id
        WHERE user_id = :userId)
      SELECT movies.*,
        (SELECT COUNT(*) FROM mine WHERE mine.genre = movies.genre) AS genre_match,
        (SELECT COUNT(*) FROM booked_seats JOIN showtimes ON showtimes.id = showtime_id
          WHERE movie_id = movies.id) AS sold
      FROM movies
      WHERE id NOT IN (SELECT id FROM mine)
        AND EXISTS (SELECT 1 FROM showtimes WHERE movie_id = movies.id AND starts_at > :now)
      ORDER BY genre_match DESC, sold DESC, id LIMIT 3`).all({ userId, now: now() });
    res.json({ movies });
  });

  return router;
}
