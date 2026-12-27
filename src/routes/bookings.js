import { randomInt } from 'node:crypto';
import { Router } from 'express';
import QRCode from 'qrcode';
import { isSeat, MAX_SEATS, seatPrice, TICKET_TYPES } from '../../shared/pricing.js';
import { requireUser } from '../auth.js';
import { transaction } from '../db.js';
import { HttpError } from '../errors.js';

// No 0/O or 1/I, so a code can be read out at the door.
const CODE_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const newCode = () => Array.from({ length: 8 }, () => CODE_LETTERS[randomInt(CODE_LETTERS.length)]).join('');

function readTickets(body) {
  const tickets = body?.tickets;
  if (!Array.isArray(tickets) || !tickets.length) throw new HttpError(400, 'Choose at least one seat.');
  if (tickets.length > MAX_SEATS) throw new HttpError(400, `You can book up to ${MAX_SEATS} seats at once.`);
  for (const ticket of tickets) {
    if (!isSeat(ticket?.seat) || !Object.hasOwn(TICKET_TYPES, ticket.type)) {
      throw new HttpError(400, 'One of those seats does not exist.');
    }
  }
  if (new Set(tickets.map(({ seat }) => seat)).size !== tickets.length) {
    throw new HttpError(400, 'The same seat was chosen twice.');
  }
  return tickets;
}

export function bookingRoutes(db) {
  const router = Router();
  const details = `
    SELECT bookings.id, code, total, bookings.created_at, user_id, starts_at, hall, showtime_id,
           movies.id AS movie_id, title, genre, duration, poster, art
    FROM bookings JOIN showtimes ON showtimes.id = showtime_id JOIN movies ON movies.id = movie_id`;
  const seatsOf = db.prepare('SELECT seat, type, price FROM booked_seats WHERE booking_id = ? ORDER BY seat');
  const withSeats = ({ user_id, ...booking }) => ({ ...booking, seats: seatsOf.all(booking.id) });

  function findBooking(code) {
    const booking = db.prepare(`${details} WHERE code = ?`).get(code);
    if (!booking) throw new HttpError(404, 'No ticket has that code.');
    return booking;
  }

  router.post('/', requireUser, (req, res) => {
    const tickets = readTickets(req.body);
    const code = transaction(db, () => {
      const showtime = db.prepare('SELECT * FROM showtimes WHERE id = ?').get(Number(req.body.showtimeId) || 0);
      if (!showtime) throw new HttpError(404, 'That showing was taken off the programme.');
      if (showtime.starts_at <= new Date().toISOString()) throw new HttpError(409, 'That showing has already started.');

      const isTaken = db.prepare('SELECT 1 FROM booked_seats WHERE showtime_id = ? AND seat = ?');
      const taken = tickets.map(({ seat }) => seat).filter((seat) => isTaken.get(showtime.id, seat));
      if (taken.length) {
        throw new HttpError(409, `Someone just booked ${taken.join(', ')}. Choose another seat.`, { taken });
      }

      // Prices come from the database, never from the request.
      const priced = tickets.map(({ seat, type }) => ({ seat, type, price: seatPrice(showtime.price, seat, type) }));
      const total = priced.reduce((sum, { price }) => sum + price, 0);
      const bookingCode = newCode();
      const { lastInsertRowid: bookingId } = db
        .prepare('INSERT INTO bookings (code, user_id, showtime_id, total) VALUES (?, ?, ?, ?)')
        .run(bookingCode, req.user.id, showtime.id, total);
      const addSeat = db.prepare('INSERT INTO booked_seats (showtime_id, seat, booking_id, type, price) VALUES (?, ?, ?, ?, ?)');
      for (const { seat, type, price } of priced) addSeat.run(showtime.id, seat, bookingId, type, price);
      return bookingCode;
    });
    res.status(201).json({ booking: withSeats(findBooking(code)) });
  });

  router.get('/', requireUser, (req, res) => {
    const bookings = db.prepare(`${details} WHERE user_id = ? ORDER BY bookings.id DESC`).all(req.user.id);
    res.json({ bookings: bookings.map(withSeats) });
  });

  router.get('/:code', requireUser, (req, res) => {
    const booking = findBooking(req.params.code);
    if (booking.user_id !== req.user.id) throw new HttpError(404, 'No ticket has that code.');
    res.json({ booking: withSeats(booking) });
  });

  router.get('/:code/qr.svg', async (req, res) => {
    const { code } = findBooking(req.params.code);
    const url = `${req.protocol}://${req.get('host')}/check/${code}`;
    res.type('svg').send(await QRCode.toString(url, { type: 'svg', margin: 1, width: 240 }));
  });

  // What the door scanner opens. It proves the ticket is real without showing whose it is.
  router.get('/:code/check', (req, res) => {
    const { title, starts_at, hall, id } = findBooking(req.params.code);
    res.json({ ticket: { title, starts_at, hall, seats: seatsOf.all(id).map(({ seat }) => seat) } });
  });

  return router;
}
