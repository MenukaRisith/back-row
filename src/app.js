import { join } from 'node:path';
import compression from 'compression';
import express from 'express';
import { loadUser } from './auth.js';
import { HttpError } from './errors.js';
import { adminRoutes } from './routes/admin.js';
import { authRoutes } from './routes/auth.js';
import { bookingRoutes } from './routes/bookings.js';
import { movieRoutes } from './routes/movies.js';

const root = join(import.meta.dirname, '..');

export function createApp(db, uploadsDir) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use((req, res, next) => {
    res.set({
      'Content-Security-Policy': "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'same-origin',
    });
    next();
  });

  app.use(compression());
  app.use('/shared', express.static(join(root, 'shared')));
  app.use('/vendor', express.static(join(root, 'node_modules/three/build'), { maxAge: '7d' }));
  app.use('/uploads', express.static(uploadsDir, { maxAge: '30d' }));
  app.use(express.static(join(root, 'public')));

  app.use('/api', loadUser(db), (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    // Another website must not be able to act with a visitor's cookie.
    const origin = req.get('origin');
    if (req.method !== 'GET' && origin && URL.parse(origin)?.host !== req.get('host')) {
      throw new HttpError(403, 'This request came from another website.');
    }
    next();
  });
  app.use('/api', express.json({ limit: '20kb' }));
  app.use('/api/auth', authRoutes(db));
  app.use('/api/bookings', bookingRoutes(db));
  app.use('/api/admin', adminRoutes(db, uploadsDir));
  app.use('/api', movieRoutes(db));
  app.use('/api', () => { throw new HttpError(404, 'There is nothing at this address.'); });

  // Pages are drawn in the browser, so every page address gets the same document.
  app.get('/{*page}', (req, res) => res.sendFile(join(root, 'public/index.html')));

  app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    const status = error.status ?? 500;
    if (status >= 500) console.error(error);
    const message = error instanceof HttpError ? error.message
      : status === 413 ? 'That file is too large. Keep it under 3 MB.'
      : status < 500 ? 'That request could not be read.' : 'Something broke on our side. Try again.';
    res.status(status).json({ error: message, ...error.details });
  });

  return app;
}
