import { Router } from 'express';
import { endSession, hashPassword, passwordMatches, startSession } from '../auth.js';
import { HttpError, text } from '../errors.js';

const MAX_FAILURES = 8;
const FAILURE_WINDOW = 10 * 60 * 1000;

export function authRoutes(db) {
  const router = Router();
  const findUser = db.prepare('SELECT * FROM users WHERE email = ?');
  const publicUser = ({ id, name, email, role }) => ({ id, name, email, role });
  // shortcut: failures are counted in memory, move them to the database if the app runs on several servers
  const failures = new Map();

  function recentFailures(key) {
    for (const [k, entry] of failures) if (Date.now() - entry.since > FAILURE_WINDOW) failures.delete(k);
    return failures.get(key) ?? { count: 0, since: Date.now() };
  }

  router.get('/me', (req, res) => res.json({ user: req.user ?? null }));

  router.post('/register', async (req, res) => {
    const name = text(req.body?.name, 'Your name', 60);
    const email = text(req.body?.email, 'Email', 120).toLowerCase();
    const password = text(req.body?.password, 'Password', 200);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, 'That email address looks incomplete.');
    if (password.length < 8) throw new HttpError(400, 'Use at least 8 characters for the password.');
    const hash = await hashPassword(password);
    if (findUser.get(email)) throw new HttpError(409, 'That email already has an account. Log in instead.');
    const { lastInsertRowid } = db
      .prepare('INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)')
      .run(name, email, hash);
    startSession(db, req, res, lastInsertRowid);
    res.status(201).json({ user: { id: Number(lastInsertRowid), name, email, role: 'user' } });
  });

  router.post('/login', async (req, res) => {
    const email = text(req.body?.email, 'Email', 120).toLowerCase();
    const password = text(req.body?.password, 'Password', 200);
    const key = `${req.ip} ${email}`;
    const past = recentFailures(key);
    if (past.count >= MAX_FAILURES) throw new HttpError(429, 'Too many tries. Wait ten minutes and try again.');
    const user = findUser.get(email);
    if (!user || !(await passwordMatches(password, user.password_hash))) {
      failures.set(key, { ...past, count: past.count + 1 });
      throw new HttpError(401, 'That email and password do not match.');
    }
    failures.delete(key);
    startSession(db, req, res, user.id);
    res.json({ user: publicUser(user) });
  });

  router.post('/logout', (req, res) => {
    endSession(db, req, res);
    res.json({ user: null });
  });

  return router;
}
