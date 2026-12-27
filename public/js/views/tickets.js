import { tilt } from '../motion.js';
import { api, day, html, longDay, notify, render, rupees, runtime, time, wideArt } from '../lib.js';

const seatList = (booking) => booking.seats.map(({ seat }) => seat).join(', ');
const typeCount = (booking) => ['adult', 'child'].map((type) => [booking.seats.filter((seat) => seat.type === type).length, type])
  .filter(([count]) => count).map(([count, type]) => `${count} ${count === 1 ? type : { adult: 'adults', child: 'children' }[type]}`).join(', ');

const loadImage = async (src) => { const image = new Image(); image.src = src; await image.decode(); return image; };

async function drawTicket(booking) {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [1080, 1500];
  const pen = canvas.getContext('2d');
  await Promise.all([document.fonts.load('60px "Dela Gothic One"'), document.fonts.load('600 30px Onest')]);
  const [art, qr] = await Promise.all([loadImage(wideArt(booking)), loadImage(`/api/bookings/${booking.code}/qr.svg`)]);
  pen.fillStyle = '#ffffff';
  pen.fillRect(0, 0, 1080, 1500);
  const scale = Math.max(1080 / art.naturalWidth, 607 / art.naturalHeight);
  pen.save();
  pen.beginPath();
  pen.rect(0, 0, 1080, 607);
  pen.clip();
  pen.drawImage(art, (1080 - art.naturalWidth * scale) / 2, (607 - art.naturalHeight * scale) / 2, art.naturalWidth * scale, art.naturalHeight * scale);
  pen.restore();
  pen.fillStyle = '#0b1a1c';
  let size = 68;
  do pen.font = `${size--}px "Dela Gothic One"`; while (pen.measureText(booking.title).width > 960);
  pen.fillText(booking.title, 60, 715);
  const row = (label, value, x, y) => {
    pen.font = '500 28px Onest'; pen.fillStyle = '#4b5f61'; pen.fillText(label, x, y);
    pen.font = '700 40px Onest'; pen.fillStyle = '#0b1a1c'; pen.fillText(value, x, y + 50, 960);
  };
  row('When', `${longDay(booking.starts_at)}, ${time(booking.starts_at)}`, 60, 800);
  row('Seats', `Hall ${booking.hall}: ${seatList(booking)}`, 60, 920);
  pen.setLineDash([14, 14]); pen.strokeStyle = '#9fb0b1'; pen.lineWidth = 4;
  pen.beginPath(); pen.moveTo(0, 1040); pen.lineTo(1080, 1040); pen.stroke();
  pen.drawImage(qr, 50, 1080, 380, 380);
  row('Ticket code', booking.code, 480, 1160);
  row('Paid', rupees(booking.total), 480, 1290);
  return new Promise((done) => { canvas.toBlob(done, 'image/png'); });
}

export async function ticketPage({ id }) {
  const { booking } = await api(`/bookings/${id}`);
  const fresh = location.search === '?new';
  const body = html`
    <section class="wrap done">
      <div class="done-words">
        <h1>${fresh ? 'You’re booked' : 'Your ticket'}</h1>
        <p>${fresh ? `${rupees(booking.total)} paid with the sample card. ` : ''}Show the code at the door of Hall ${booking.hall}. Doors open 15 minutes before the film.</p>
        <div class="done-actions"><button type="button" class="button" data-save>Download ticket</button><a class="button quiet" href="/tickets">My tickets</a></div>
      </div>
      <div class="slot${fresh && ' printing'}">
        <article class="ticket" aria-label="Ticket ${booking.code}">
          <img class="ticket-art" src="${wideArt(booking)}" alt="">
          <div class="ticket-main">
            <h2>${booking.title}</h2>
            <dl><div><dt>When</dt><dd>${longDay(booking.starts_at)}, ${time(booking.starts_at)}</dd></div>
              <div><dt>Hall ${booking.hall}</dt><dd>${seatList(booking)}</dd></div>
              <div><dt>Tickets</dt><dd>${typeCount(booking)}</dd></div></dl>
          </div>
          <div class="ticket-stub"><img src="/api/bookings/${booking.code}/qr.svg" alt="QR code for ticket ${booking.code}" width="150" height="150"><p><span>Ticket code</span><b>${booking.code}</b><span>Paid</span><b>${rupees(booking.total)}</b></p></div>
        </article>
      </div>
    </section>`;
  const start = (page) => {
    // Refreshing should show the ticket, not print it again.
    if (fresh) history.replaceState({}, '', location.pathname);
    tilt(page, '.ticket');
    page.querySelector('[data-save]').addEventListener('click', async ({ currentTarget: button }) => {
      button.disabled = true;
      try {
        const link = document.createElement('a');
        link.href = URL.createObjectURL(await drawTicket(booking));
        link.download = `back-row-${booking.code}.png`;
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
      } catch {
        notify('The ticket could not be saved. Take a screenshot of it instead.');
      }
      button.disabled = false;
    });
  };
  return { name: 'ticket-page', title: 'Your ticket', body, start };
}

export async function historyPage() {
  const { bookings } = await api('/bookings');
  const now = new Date().toISOString();
  const [ahead, seen] = [bookings.filter((b) => b.starts_at > now), bookings.filter((b) => b.starts_at <= now)];
  const list = (items) => html`<ul class="stubs">${items.map((booking) => html`
    <li><a class="stub" href="/ticket/${booking.code}"><img src="${wideArt(booking)}" alt="" loading="lazy">
      <span class="stub-film"><strong>${booking.title}</strong><span>${day(booking.starts_at)}, ${time(booking.starts_at)}, ${runtime(booking.duration)}</span></span>
      <span class="stub-seats"><b>${seatList(booking)}</b><span>Hall ${booking.hall}</span></span><b class="stub-paid">${rupees(booking.total)}</b></a></li>`)}</ul>`;
  const body = html`<section class="wrap history"><h1>My tickets</h1>
    ${ahead.length > 0 && html`<h2>Coming up</h2>${list(ahead)}`}
    ${seen.length > 0 && html`<h2>Already seen</h2>${list(seen)}`}
    ${!bookings.length && html`<div class="nothing"><p>You haven’t booked anything yet.</p><a class="button" href="/">See the films</a></div>`}</section>`;
  return { title: 'My tickets', body };
}

export async function checkPage({ id }) {
  const { ticket } = await api(`/bookings/${id}/check`);
  const over = Date.parse(ticket.starts_at) < Date.now() - 4 * 3600e3;
  const body = html`<section class="message wrap check${over && ' over'}">
    <h1>${over ? 'This showing is over' : 'Real ticket'}</h1>
    <p><strong>${ticket.title}</strong><br>${longDay(ticket.starts_at)}, ${time(ticket.starts_at)}<br>Hall ${ticket.hall}, seats ${ticket.seats.join(', ')}</p></section>`;
  return { title: 'Check a ticket', body };
}
