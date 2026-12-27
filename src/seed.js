import { hashPassword } from './auth.js';
import { transaction } from './db.js';

const DAY = 24 * 60 * 60 * 1000;
const DAYS_AHEAD = 7;
const COLOMBO = 5.5 * 60 * 60 * 1000;

// Test accounts for the judges. They are also listed in README.md.
export const TEST_ACCOUNTS = [
  { name: 'Box Office', email: 'admin@backrow.example', password: 'house-lights-up', role: 'admin' },
  { name: 'Nimali Perera', email: 'user@backrow.example', password: 'popcorn-please', role: 'user' },
];

// [title, art, genre, minutes, language, description]
const MOVIES = [
  ['Night Mail to Badulla', 'train', 'Mystery', 112, 'Sinhala', 'The last sleeper leaves Colombo with eleven passengers and arrives with twelve. A ticket inspector has until sunrise, and nine arches, to work out who got on.'],
  ['Signal from Sigiriya', 'signal', 'Sci-fi', 128, 'English', 'A schoolgirl repairing her grandfather’s radio picks up a countdown. It is coming from inside the rock, and it started fifteen centuries ago.'],
  ['Room for One Elephant', 'elephant', 'Comedy', 96, 'Sinhala', 'Mr. Gunapala wins an elephant in a village raffle. He lives on the second floor.'],
  ['Eighteen Masks', 'mask', 'Horror', 104, 'Sinhala', 'A carver in Ambalangoda is asked to finish a set of eighteen demon masks. He has made seventeen. The last one is already wearing his face.'],
  ['Kite Season', 'kite', 'Family', 89, 'Tamil', 'Two rival cousins, one roll of string and the largest kite Galle Face has ever seen. The wind has its own plans.'],
  ['Two Overs Left', 'cricket', 'Drama', 118, 'English', 'A village team needs fourteen runs under borrowed floodlights. The generator has fuel for ten more minutes.'],
  ['Stilt', 'stilt', 'Thriller', 107, 'Sinhala', 'A stilt fisherman sees something land on the reef at night. By morning, everyone on the beach says he was never there.'],
  ['Monsoon Radio', 'radio', 'Romance', 101, 'Tamil', 'She reads the flood warnings on air. He keeps calling in with the wrong song requests. The roads close, the lines stay open.'],
];

// [hall, Colombo time, position in MOVIES, price]
const DAILY = [
  [1, '10:30', 4, 900], [1, '13:15', 2, 1100], [1, '16:00', 0, 1200], [1, '19:00', 1, 1400], [1, '22:00', 3, 1200],
  [2, '10:00', 2, 900], [2, '12:30', 7, 1100], [2, '15:00', 5, 1200], [2, '18:00', 6, 1300], [2, '20:45', 0, 1400],
];

export async function seed(db) {
  if (!db.prepare('SELECT 1 FROM users').get()) {
    const add = db.prepare('INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)');
    for (const { name, email, password, role } of TEST_ACCOUNTS) add.run(name, email, await hashPassword(password), role);
  }
  if (!db.prepare('SELECT 1 FROM movies').get()) {
    const add = db.prepare('INSERT INTO movies (id, title, art, genre, duration, language, description, poster) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
    MOVIES.forEach(([title, art, ...rest], i) => add.run(i + 1, title, art, ...rest, `/art/${art}-poster.svg`));
  }
  fillProgramme(db);
}

// Keeps a week of showings ahead of today. Each day is filled once, so a showing staff remove stays removed.
export function fillProgramme(db, now = Date.now()) {
  const today = Math.floor((now + COLOMBO) / DAY);
  const filled = Number(db.prepare("SELECT value FROM settings WHERE key = 'filled_until'").get()?.value ?? today - 1);
  const add = db.prepare(`INSERT OR IGNORE INTO showtimes (movie_id, hall, starts_at, price)
                          SELECT id, ?, ?, ? FROM movies WHERE id = ?`);
  transaction(db, () => {
    for (let day = Math.max(filled + 1, today); day < today + DAYS_AHEAD; day++) {
      const date = new Date(day * DAY).toISOString().slice(0, 10);
      for (const [hall, time, movie, price] of DAILY) {
        add.run(hall, new Date(`${date}T${time}:00+05:30`).toISOString(), price, movie + 1);
      }
    }
    db.prepare("INSERT OR REPLACE INTO settings VALUES ('filled_until', ?)").run(String(Math.max(filled, today + DAYS_AHEAD - 1)));
  });
}
