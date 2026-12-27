import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { HttpError } from './errors.js';

const scryptAsync = promisify(scrypt);
const COOKIE = 'backrow_session';
const WEEK = 7 * 24 * 60 * 60 * 1000;
const sha256 = (value) => createHash('sha256').update(value).digest('hex');

export async function hashPassword(password) {
  const salt = randomBytes(16);
  const key = await scryptAsync(password, salt, 32);
  return `${salt.toString('hex')}:${key.toString('hex')}`;
}

export async function passwordMatches(password, stored) {
  const [salt, key] = stored.split(':').map((part) => Buffer.from(part, 'hex'));
  return timingSafeEqual(await scryptAsync(password, salt, 32), key);
}

const readCookie = (req) =>
  (req.headers.cookie ?? '')
    .split(';')
    .map((part) => part.trim().split('='))
    .find(([name]) => name === COOKIE)?.[1];

const cookieOptions = (req) => ({ httpOnly: true, sameSite: 'lax', secure: req.secure, path: '/' });

// The browser holds the random token; the database holds only its hash.
export function startSession(db, req, res, userId) {
  const token = randomBytes(32).toString('hex');
  db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(Date.now());
  db.prepare('INSERT INTO sessions VALUES (?, ?, ?)').run(sha256(token), userId, Date.now() + WEEK);
  res.cookie(COOKIE, token, { ...cookieOptions(req), maxAge: WEEK });
}

export function endSession(db, req, res) {
  const token = readCookie(req);
  if (token) db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(sha256(token));
  res.clearCookie(COOKIE, cookieOptions(req));
}

export const loadUser = (db) => (req, res, next) => {
  const token = readCookie(req);
  req.user = token
    ? db.prepare(`SELECT users.id, name, email, role FROM sessions JOIN users ON users.id = user_id
                  WHERE token_hash = ? AND expires_at > ?`).get(sha256(token), Date.now())
    : undefined;
  next();
};

export function requireUser(req, res, next) {
  if (!req.user) throw new HttpError(401, 'Log in to continue.');
  next();
}

export function requireAdmin(req, res, next) {
  if (!req.user) throw new HttpError(401, 'Log in to continue.');
  if (req.user.role !== 'admin') throw new HttpError(403, 'Only cinema staff can do this.');
  next();
}
