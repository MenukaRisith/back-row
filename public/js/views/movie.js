import { ROWS, SEATS_PER_ROW } from '/shared/pricing.js';
import { api, day, dayKey, html, render, rupees, runtime, time, wideArt } from '../lib.js';

const CAPACITY = ROWS.length * SEATS_PER_ROW;

export async function moviePage({ id }) {
  const { movie } = await api(`/movies/${id}`);
  const days = Map.groupBy(movie.showtimes, ({ starts_at }) => dayKey(starts_at));

  const body = html`
    <article>
      <div class="film-top" data-film="${movie.art ?? 'house'}">
        <img src="${wideArt(movie)}" alt="" width="1600" height="900">
      </div>
      <div class="wrap film-body">
        <div class="film-about">
          <h1>${movie.title}</h1>
          <p class="film-line">${movie.genre}, ${runtime(movie.duration)}, in ${movie.language}</p>
          <p class="film-story">${movie.description}</p>
        </div>
        <section class="times" aria-labelledby="times">
          <h2 id="times">Choose a showing</h2>
          ${days.size ? html`
            <div class="days" role="group" aria-label="Day">${[...days].slice(0, 14).map(([key, [first]], i) => html`<button type="button" data-day="${key}" aria-pressed="${i === 0}">${day(first.starts_at)}</button>`)}</div>
            <ul class="showings"></ul>` : html`<p>No showings are scheduled yet.</p>`}
        </section>
      </div>
    </article>`;

  function start(page) {
    const list = page.querySelector('.showings');
    if (!list) return;
    const show = (key) => render(list, days.get(key).map((showtime) => {
      const left = CAPACITY - showtime.sold;
      const facts = html`<b>${time(showtime.starts_at)}</b><span>Hall ${showtime.hall}</span><span>from ${rupees(showtime.price)}</span><span class="left">${left ? `${left} seats left` : 'Sold out'}</span>`;
      return html`<li>${left ? html`<a class="showing" href="/seats/${showtime.id}">${facts}</a>` : html`<span class="showing full">${facts}</span>`}</li>`;
    }));
    show(days.keys().next().value);
    page.querySelector('.days').addEventListener('click', (event) => {
      const button = event.target.closest('[data-day]');
      if (!button) return;
      page.querySelectorAll('[data-day]').forEach((other) => other.setAttribute('aria-pressed', other === button));
      show(button.dataset.day);
    });
  }

  return { name: 'movie', title: movie.title, body, start };
}
