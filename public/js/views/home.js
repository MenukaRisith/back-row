import { api, day, dayKey, hour, html, poster, render, runtime, time, wideArt } from '../lib.js';
import { tryHall } from '../try-hall.js';

const PARTS = [['Any time', 0, 24], ['Morning', 0, 12], ['Afternoon', 12, 17], ['Evening', 17, 21], ['Night', 21, 24]];

const film = (movie, showtimes) => html`
  <li><a class="film" href="/movie/${movie.id}">
    ${poster(movie)}
    <span class="film-facts"><b>${movie.genre}</b><span>${runtime(movie.duration)}</span></span>
    <span class="film-next">${showtimes.length ? `${day(showtimes[0].starts_at)}, ${time(showtimes[0].starts_at)}` : 'No showings yet'}</span>
  </a></li>`;

export async function homePage({ session }) {
  const [{ movies }, picks] = await Promise.all([api('/movies'), api('/recommendations')]);
  const reels = movies.filter((movie) => movie.showtimes.length).sort((a, b) => a.showtimes[0].starts_at.localeCompare(b.showtimes[0].starts_at)).slice(0, 4);
  const genres = [...new Set(movies.map(({ genre }) => genre))].sort();
  const days = [...new Map(movies.flatMap(({ showtimes }) => showtimes).map(({ starts_at }) => [dayKey(starts_at), starts_at])).values()].sort().slice(0, 7);

  const body = html`
    ${reels.length > 0 && html`
    <section class="screen" aria-label="Showing next">
      <div class="screen-room"><img class="screen-flat" src="${wideArt(reels[0])}" alt=""><canvas aria-hidden="true"></canvas></div>
      <div class="wrap screen-words">
        <div class="now"></div>
        <div class="reels" role="group" aria-label="Films showing next">
          ${reels.map((movie, i) => html`<button type="button" data-reel="${i}" aria-label="${movie.title}"><img src="${wideArt(movie)}" alt=""></button>`)}
        </div>
      </div>
    </section>`}
    <section class="wrap programme" aria-labelledby="programme">
      <div class="programme-top"><h1 id="programme">This week’s films</h1><p class="count" role="status"></p></div>
      <form class="filters" role="search">
        <label class="field">Title or genre<input type="search" name="words" autocomplete="off" placeholder="Try “elephant”"></label>
        <label class="field">Genre<select name="genre"><option value="">All genres</option>${genres.map((genre) => html`<option>${genre}</option>`)}</select></label>
        <label class="field">Day<select name="day"><option value="">Any day</option>${days.map((iso) => html`<option value="${dayKey(iso)}">${day(iso)}</option>`)}</select></label>
        <label class="field">Time<select name="part">${PARTS.map(([name], i) => html`<option value="${i}">${name}</option>`)}</select></label>
      </form>
      <ul class="films"></ul>
    </section>
    ${picks.movies.length > 0 && html`
    <section class="picks" aria-labelledby="picks"><div class="wrap">
      <h2 id="picks">${session.user ? `Next for you, ${session.user.name.split(' ')[0]}` : 'Selling fastest'}</h2>
      <ul class="picks-list">${picks.movies.map((movie) => html`
        <li><a class="pick" href="/movie/${movie.id}"><img src="${wideArt(movie)}" alt="" loading="lazy"><span><strong>${movie.title}</strong><span>${movie.description}</span></span></a></li>`)}</ul>
    </div></section>`}`;

  function start(page) {
    const form = page.querySelector('.filters');
    const list = page.querySelector('.films');
    const filter = () => {
      const { words, genre, day: chosenDay, part } = Object.fromEntries(new FormData(form));
      const [, from, to] = PARTS[part];
      const wanted = words.trim().toLowerCase();
      const byTime = Boolean(chosenDay) || part !== '0';
      const found = movies.map((movie) => [movie, movie.showtimes.filter(({ starts_at }) =>
        (!chosenDay || dayKey(starts_at) === chosenDay) && hour(starts_at) >= from && hour(starts_at) < to)])
        .filter(([movie, showtimes]) => (!genre || movie.genre === genre)
          && `${movie.title} ${movie.genre}`.toLowerCase().includes(wanted) && (!byTime || showtimes.length));
      page.querySelector('.count').textContent = found.length === 1 ? '1 film' : `${found.length} films`;
      render(list, found.length ? found.map(([movie, showtimes]) => film(movie, showtimes))
        : html`<li class="nothing"><p>No film fits all of that.</p><button type="button" class="button quiet" data-clear>Clear the filters</button></li>`);
    };
    form.addEventListener('input', filter);
    form.addEventListener('submit', (event) => event.preventDefault());
    list.addEventListener('click', (event) => {
      if (event.target.closest('[data-clear]')) { form.reset(); filter(); form.words.focus(); }
    });
    filter();
    if (!reels.length) return undefined;

    const now = page.querySelector('.now');
    const flat = page.querySelector('.screen-flat');
    let hall;
    const play = (index) => {
      const movie = reels[index];
      const next = movie.showtimes.slice(0, 3);
      page.querySelectorAll('[data-reel]').forEach((button, i) => button.setAttribute('aria-pressed', i === index));
      render(now, html`
        <h2>${movie.title}</h2>
        <p>${movie.genre}, ${runtime(movie.duration)}, in ${movie.language}</p>
        <div class="now-times">${next.map((showtime, i) => html`
          <a class="${i ? 'button quiet' : 'button'}" href="/seats/${showtime.id}">${i ? day(showtime.starts_at) : `Book ${day(showtime.starts_at).replace(/^To/, 'to')}`} ${time(showtime.starts_at)}</a>`)}</div>`);
      flat.src = wideArt(movie);
      hall?.showFilm(wideArt(movie));
    };
    play(0);
    page.querySelector('.reels').addEventListener('click', (event) => {
      const button = event.target.closest('[data-reel]');
      if (button) play(Number(button.dataset.reel));
    });
    tryHall(page.querySelector('canvas'), { homeView: 'film' }).then((made) => { hall = made; hall.showFilm(flat.src); });
    return () => hall?.close();
  }

  return { name: 'home', body, start };
}
