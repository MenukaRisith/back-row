import { isVip, MAX_SEATS, ROWS, seatPrice, SEATS_PER_ROW, totalPrice } from '/shared/pricing.js';
import { api, calm, day, html, notify, render, rupees, time, wideArt } from '../lib.js';
import { tryHall } from '../try-hall.js';
import { go } from '../main.js';

const REFRESH = 8000;
const numbers = Array.from({ length: SEATS_PER_ROW }, (_, i) => i + 1);

export async function seatsPage({ id, session }) {
  const { showtime, movie, taken: firstTaken } = await api(`/showtimes/${id}`);
  const saveKey = `seats-${id}`;
  let taken = new Set(firstTaken);
  // Seats survive a trip to the login page and a refresh.
  const chosen = new Map(JSON.parse(sessionStorage.getItem(saveKey) ?? '[]').filter(([seat]) => !taken.has(seat)));
  const tickets = () => [...chosen].map(([seat, type]) => ({ seat, type }));
  const total = () => totalPrice(showtime.price, tickets());
  const when = `${day(showtime.starts_at)}, ${time(showtime.starts_at)}`;

  const body = html`
    <div class="booking">
      <section class="view" aria-label="View of the hall">
        <img class="screen-flat" src="${wideArt(movie)}" alt=""><canvas aria-hidden="true"></canvas>
        <p class="view-name" aria-live="polite"></p>
        <button type="button" class="button quiet view-back" hidden>See the whole hall</button>
      </section>
      <section class="choose">
        <a class="back" href="/movie/${movie.id}">${movie.title}</a>
        <h1>Choose your seats</h1>
        <p class="choose-when">${when}, Hall ${showtime.hall}</p>
        <div class="map">
          <div class="map-screen">Screen</div>
          <div class="map-seats" role="group" aria-label="Seats. Move with the arrow keys.">
            ${[...ROWS].map((row) => html`<div class="map-row"><span class="map-letter" aria-hidden="true">${row}</span>${numbers.map((n) => html`<button type="button" class="seat${isVip(row) && ' vip'}" data-seat="${row}${n}" tabindex="-1">${n}</button>`)}</div>`)}
          </div>
          <ul class="key"><li><i class="seat"></i>Free</li><li><i class="seat vip"></i>VIP</li><li><i class="seat" aria-pressed="true"></i>Yours</li><li><i class="seat" aria-disabled="true"></i>Booked</li></ul>
        </div>
        <div class="basket"></div>
      </section>
    </div>
    <dialog class="pay" aria-labelledby="pay-title"></dialog>`;

  function start(page) {
    const map = page.querySelector('.map-seats');
    const basket = page.querySelector('.basket');
    const dialog = page.querySelector('.pay');
    const viewName = page.querySelector('.view-name');
    const viewBack = page.querySelector('.view-back');
    const buttons = new Map([...map.querySelectorAll('[data-seat]')].map((button) => [button.dataset.seat, button]));
    let hall;
    let focus = 'A1';

    function sit(seat) {
      hall?.look(seat ?? 'overview');
      viewName.textContent = seat ? `The screen from ${seat}` : 'Tap a seat to sit in it';
      viewBack.hidden = !seat;
    }

    function draw() {
      sessionStorage.setItem(saveKey, JSON.stringify([...chosen]));
      for (const [seat, button] of buttons) {
        const mine = chosen.has(seat);
        const gone = taken.has(seat);
        button.setAttribute('aria-pressed', mine);
        button.setAttribute('aria-disabled', gone);
        button.setAttribute('aria-label', `${seat}, ${isVip(seat) ? 'VIP, ' : ''}${gone ? 'booked' : rupees(seatPrice(showtime.price, seat, 'adult'))}`);
        button.tabIndex = seat === focus ? 0 : -1;
      }
      hall?.paintSeats(taken, new Set(chosen.keys()));
      render(basket, chosen.size ? html`
        <ul>${tickets().map(({ seat, type }) => html`
          <li><button type="button" class="link" data-sit="${seat}" aria-label="See the view from ${seat}">${seat}</button>
            <span class="types" role="group" aria-label="Ticket for ${seat}">${['adult', 'child'].map((option) => html`<button type="button" data-type="${option}" data-for="${seat}" aria-pressed="${option === type}">${option === 'adult' ? 'Adult' : 'Child'}</button>`)}</span>
            <b>${rupees(seatPrice(showtime.price, seat, type))}</b>
            <button type="button" class="remove" data-remove="${seat}" aria-label="Remove ${seat}"><svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="m3 3 10 10M13 3 3 13"/></svg></button></li>`)}</ul>
        <div class="basket-pay"><p><span>Total</span><strong>${rupees(total())}</strong></p><button type="button" class="button" data-review>Review booking</button></div>`
        : html`<p class="basket-empty">Seats cost ${rupees(seatPrice(showtime.price, 'A1', 'adult'))}, or ${rupees(seatPrice(showtime.price, 'H1', 'adult'))} in the VIP rows at the back. Children pay less.</p>`);
    }

    function toggle(seat) {
      focus = seat;
      if (taken.has(seat)) notify(`${seat} is already booked.`);
      else if (chosen.has(seat)) { chosen.delete(seat); sit([...chosen.keys()].at(-1)); }
      else if (chosen.size >= MAX_SEATS) notify(`You can book up to ${MAX_SEATS} seats at once.`);
      else { chosen.set(seat, 'adult'); sit(seat); }
      draw();
    }

    function losing(seats) {
      seats.forEach((seat) => taken.add(seat));
      const lost = [...chosen.keys()].filter((seat) => taken.has(seat));
      lost.forEach((seat) => chosen.delete(seat));
      if (lost.length) { notify(`Someone just booked ${lost.join(', ')}. Choose another seat.`); sit([...chosen.keys()].at(-1)); }
      draw();
    }

    map.addEventListener('click', (event) => {
      const button = event.target.closest('[data-seat]');
      if (button) toggle(button.dataset.seat);
    });
    map.addEventListener('keydown', (event) => {
      const [dr, dn] = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[event.key] ?? [];
      if (dr === undefined) return;
      event.preventDefault();
      const next = `${ROWS[ROWS.indexOf(focus[0]) + dr]}${Number(focus.slice(1)) + dn}`;
      if (!buttons.has(next)) return;
      buttons.get(focus).tabIndex = -1;
      focus = next;
      buttons.get(focus).tabIndex = 0;
      buttons.get(focus).focus();
    });
    viewBack.addEventListener('click', () => sit());

    basket.addEventListener('click', (event) => {
      const button = event.target.closest('button');
      if (!button) return;
      const { sit: seat, remove, type } = button.dataset;
      if (seat) sit(seat);
      if (remove) { toggle(remove); buttons.get(remove).focus(); }
      if (type) {
        chosen.set(button.dataset.for, type);
        draw();
        basket.querySelector(`[data-for="${button.dataset.for}"][data-type="${type}"]`).focus();
      }
      if ('review' in button.dataset) review();
    });

    // The house lights fade and you are left looking at the film from your seat.
    async function lightsDown() {
      if (!hall || hall.flat || calm.matches) return;
      page.querySelector('.booking').classList.add('lights-down');
      page.querySelector('.view').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      sit([...chosen.keys()][0]);
      viewName.textContent = 'Enjoy the film';
      hall.dim();
      await new Promise((done) => { setTimeout(done, 2200); });
    }

    function review() {
      if (!session.user) {
        notify('Log in to finish. Your seats stay chosen.');
        go(`/login?next=${encodeURIComponent(location.pathname)}`);
        return;
      }
      render(dialog, html`
        <form method="dialog">
          <h2 id="pay-title">Check your booking</h2>
          <p><strong>${movie.title}</strong><br>${when}, Hall ${showtime.hall}</p>
          <table><thead><tr><th scope="col">Seat</th><th scope="col">Ticket</th><th scope="col">Price</th></tr></thead>
            <tbody>${tickets().map(({ seat, type }) => html`<tr><td>${seat}</td><td>${type === 'adult' ? 'Adult' : 'Child'}${isVip(seat) && ', VIP'}</td><td>${rupees(seatPrice(showtime.price, seat, type))}</td></tr>`)}</tbody>
            <tfoot><tr><th scope="row" colspan="2">Total</th><td>${rupees(total())}</td></tr></tfoot></table>
          <p class="sample">Paying with a sample card. No real money is taken.</p>
          <p class="error" role="alert"></p>
          <div class="pay-actions"><button class="button quiet" value="cancel">Change seats</button><button class="button" type="button" data-pay>Pay ${rupees(total())}</button></div>
        </form>`);
      dialog.showModal();
    }
    dialog.addEventListener('click', async (event) => {
      const button = event.target.closest('[data-pay]');
      if (!button) return;
      button.disabled = true;
      button.textContent = 'Booking…';
      try {
        const { booking } = await api('/bookings', { method: 'POST', body: { showtimeId: showtime.id, tickets: tickets() } });
        sessionStorage.removeItem(saveKey);
        dialog.close();
        await lightsDown();
        go(`/ticket/${booking.code}?new`, { replace: true });
      } catch (error) {
        if (error.data?.taken) { dialog.close(); losing(error.data.taken); return; }
        dialog.querySelector('.error').textContent = error.message;
        button.disabled = false;
        button.textContent = `Pay ${rupees(total())}`;
      }
    });

    draw();
    sit();
    tryHall(page.querySelector('canvas'), { onPick: toggle }).then((made) => {
      hall = made;
      hall.showFilm(movie);
      draw();
      sit([...chosen.keys()].at(-1));
    });
    const refresh = setInterval(async () => {
      if (document.hidden) return;
      const latest = await api(`/showtimes/${id}`).catch(() => null);
      if (latest && latest.taken.length !== taken.size && !dialog.open) losing(latest.taken);
    }, REFRESH);
    return () => { clearInterval(refresh); hall?.close(); };
  }

  return { name: 'seats', title: `Seats for ${movie.title}`, body, start };
}
