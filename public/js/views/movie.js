import { ROWS, SEATS_PER_ROW } from '/shared/pricing.js';
import { playOn } from '../films.js';
import { api, day, dayKey, html, render, rising, rupees, runtime, time, wideArt } from '../lib.js';

const CAPACITY = ROWS.length * SEATS_PER_ROW;

export async function moviePage({ id }) {
  const { movie } = await api(`/movies/${id}`);
  const days = Map.groupBy(movie.showtimes, ({ starts_at }) => dayKey(starts_at));

  const body = html`
    <article class="feature">
      <div class="feature-film"><img src="${wideArt(movie)}" alt="" width="1600" height="900"><canvas width="1600" height="900" aria-hidden="true"></canvas></div>
      <div class="wrap feature-body">
        <div class="feature-words">
          <h1>${rising(movie.title)}</h1>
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
    const stop = playOn(page.querySelector('canvas'), movie, 1);
    const list = page.querySelector('.showings');
    if (!list) return stop;
    const show = (key) => render(list, days.get(key).map((showtime, i) => {
      const left = CAPACITY - showtime.sold;
      const facts = html`<b>${time(showtime.starts_at)}</b><span>Hall ${showtime.hall}</span><span>from ${rupees(showtime.price)}</span><span class="left"><i style="--full:${(showtime.sold / CAPACITY).toFixed(3)}"></i>${left ? `${left} seats left` : 'Sold out'}</span>`;
      return html`<li style="--i:${i}">${left ? html`<a class="showing" href="/seats/${showtime.id}">${facts}</a>` : html`<span class="showing full">${facts}</span>`}</li>`;
    }));
    show(days.keys().next().value);
    page.querySelector('.days').addEventListener('click', (event) => {
      const button = event.target.closest('[data-day]');
      if (!button) return;
      page.querySelectorAll('[data-day]').forEach((other) => other.setAttribute('aria-pressed', other === button));
      show(button.dataset.day);
    });
    return stop;
  }

  return { name: 'movie', title: movie.title, body, start };
}
