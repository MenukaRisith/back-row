import { api, calm, day, dayKey, hour, html, minutes, poster, render, rising, rupees, runtime, time, wideArt } from '../lib.js';
import { playPictures, reveal, tilt } from '../motion.js';
import { tryHall } from '../try-hall.js';

const PARTS = [['Any time', 0, 24], ['Morning', 0, 12], ['Afternoon', 12, 17], ['Evening', 17, 21], ['Night', 21, 24]];
const WALK = 0.3; // how much of the scroll is spent walking to the screen; the rest shows the films
const CLOSES = 24 * 60;

const card = (movie, showtimes) => html`
  <li style="view-transition-name:film-${movie.id}"><a class="film" href="/movie/${movie.id}" data-id="${movie.id}">
    ${poster(movie)}
    <span class="film-facts"><b>${movie.genre}</b><span>${runtime(movie.duration)}</span></span>
    <span class="film-next">${showtimes.length ? `${day(showtimes[0].starts_at)}, ${time(showtimes[0].starts_at)}` : 'No showings yet'}</span>
  </a></li>`;

const slot = (opens) => ({ movie, showtime }, i) => {
  const from = minutes(showtime.starts_at);
  const left = ((from - opens) / (CLOSES - opens)) * 100;
  const width = (Math.min(movie.duration, CLOSES - from) / (CLOSES - opens)) * 100;
  return html`<li style="--left:${left.toFixed(2)}%;--width:${width.toFixed(2)}%;--i:${i}"><a class="slot-film" href="/seats/${showtime.id}" data-id="${movie.id}">
    <span class="still"><img src="${wideArt(movie)}" alt="" loading="lazy"></span>
    <b>${time(showtime.starts_at)}</b><strong>${movie.title}</strong><span class="slot-price">${rupees(showtime.price)}</span></a></li>`;
};

export async function homePage({ session }) {
  const [{ movies }, picks] = await Promise.all([api('/movies'), api('/recommendations')]);
  const films = new Map(movies.map((movie) => [movie.id, movie]));
  const showings = movies.flatMap((movie) => movie.showtimes.map((showtime) => ({ movie, showtime })))
    .sort((a, b) => a.showtime.starts_at.localeCompare(b.showtime.starts_at));
  const acts = [...new Set(showings.map(({ movie }) => movie))].slice(0, 4);
  const byDay = Map.groupBy(showings, ({ showtime }) => dayKey(showtime.starts_at));
  const days = [...byDay].slice(0, 7);
  const genres = [...new Set(movies.map(({ genre }) => genre))].sort();

  const body = html`
    ${acts.length > 0 && html`
    <section class="journey" style="--acts:${acts.length}" aria-label="Showing next">
      <div class="stage">
        <img class="screen-flat" src="${wideArt(acts[0])}" alt=""><canvas aria-hidden="true"></canvas>
        <div class="stage-shade"></div>
        <div class="opening on">
          <h1>${rising('Sit down before you pay')}</h1>
          <p>Pick a seat and see the screen from exactly there.</p>
          <div class="row"><button type="button" class="button" data-to="tonight">Find a showing</button><button type="button" class="button quiet" data-act="0">Walk in</button></div>
        </div>
        ${acts.map((movie) => html`
          <article class="act" inert>
            <h2>${rising(movie.title)}</h2>
            <p>${movie.genre}, ${runtime(movie.duration)}, in ${movie.language}</p>
            <div class="row"><a class="button" href="/seats/${movie.showtimes[0].id}">Book ${day(movie.showtimes[0].starts_at).replace(/^To/, 'to')}, ${time(movie.showtimes[0].starts_at)}</a><a class="button quiet" href="/movie/${movie.id}">All showings</a></div>
          </article>`)}
        <div class="reels" role="group" aria-label="Films showing next">
          ${acts.map((movie, i) => html`<button type="button" data-act="${i}" aria-label="${movie.title}"><img src="${wideArt(movie)}" alt=""><i></i></button>`)}
        </div>
      </div>
    </section>
    <section class="board" id="tonight" aria-labelledby="board-title">
      <div class="wrap">
        <div class="board-top"><h2 id="board-title" class="huge" data-reveal>${rising(day(days[0][1][0].showtime.starts_at))}</h2>
          <div class="days" role="group" aria-label="Day">${days.map(([key, [first]], i) => html`<button type="button" data-day="${key}" aria-pressed="${i === 0}">${day(first.showtime.starts_at)}</button>`)}</div></div>
        <div class="halls"></div>
      </div>
    </section>`}
    <section class="wrap programme" aria-labelledby="programme">
      <div class="programme-top"><h2 id="programme" class="huge" data-reveal>${rising('Now playing')}</h2><p class="count" role="status"></p></div>
      <form class="filters" role="search">
        <label class="field">Title or genre<input type="search" name="words" autocomplete="off" placeholder="Try “elephant”"></label>
        <label class="field">Genre<select name="genre"><option value="">All genres</option>${genres.map((genre) => html`<option>${genre}</option>`)}</select></label>
        <label class="field">Day<select name="day"><option value="">Any day</option>${days.map(([key, [first]]) => html`<option value="${key}">${day(first.showtime.starts_at)}</option>`)}</select></label>
        <label class="field">Time<select name="part">${PARTS.map(([name], i) => html`<option value="${i}">${name}</option>`)}</select></label>
      </form>
      <ul class="films" data-reveal></ul>
    </section>
    ${picks.movies.length > 0 && html`
    <section class="picks" aria-labelledby="picks"><div class="wrap">
      <h2 id="picks" class="huge" data-reveal>${rising(session.user ? `Next for you, ${session.user.name.split(' ')[0]}` : 'Selling fastest')}</h2>
      <ul class="picks-list">${picks.movies.map((movie) => html`
        <li data-reveal><a class="pick" href="/movie/${movie.id}" data-id="${movie.id}"><span class="still"><img src="${wideArt(movie)}" alt="" loading="lazy"></span><strong>${movie.title}</strong><span class="pick-story">${movie.description}</span></a></li>`)}</ul>
    </div></section>`}`;

  function start(page) {
    const ends = [reveal(page), playPictures(page, films)];
    tilt(page, '.film .poster');

    const form = page.querySelector('.filters');
    const list = page.querySelector('.films');
    const fill = () => {
      const { words, genre, day: chosenDay, part } = Object.fromEntries(new FormData(form));
      const [, from, to] = PARTS[part];
      const wanted = words.trim().toLowerCase();
      const byTime = Boolean(chosenDay) || part !== '0';
      const found = movies.map((movie) => [movie, movie.showtimes.filter(({ starts_at }) =>
        (!chosenDay || dayKey(starts_at) === chosenDay) && hour(starts_at) >= from && hour(starts_at) < to)])
        .filter(([movie, showtimes]) => (!genre || movie.genre === genre)
          && `${movie.title} ${movie.genre}`.toLowerCase().includes(wanted) && (!byTime || showtimes.length));
      page.querySelector('.count').textContent = found.length === 1 ? '1 film' : `${found.length} films`;
      render(list, found.length ? found.map(([movie, showtimes]) => card(movie, showtimes))
        : html`<li class="nothing"><p>No film fits all of that.</p><button type="button" class="button quiet" data-clear>Clear the filters</button></li>`);
    };
    // Posters slide to their new places instead of jumping.
    const filter = () => {
      if (!document.startViewTransition || calm.matches) return fill();
      document.documentElement.dataset.move = 'sort';
      return document.startViewTransition(fill).finished.finally(() => { delete document.documentElement.dataset.move; });
    };
    form.addEventListener('input', filter);
    form.addEventListener('submit', (event) => event.preventDefault());
    list.addEventListener('click', (event) => {
      if (event.target.closest('[data-clear]')) { form.reset(); filter(); form.words.focus(); }
    });
    fill();
    if (!acts.length) return () => ends.forEach((end) => end());

    // The day's programme, drawn to scale: one line for each hall
    const halls = page.querySelector('.halls');
    const drawBoard = (key) => {
      // The scale starts at the day's first showing, so an evening visit has no empty morning.
      const first = Math.floor(minutes(byDay.get(key)[0].showtime.starts_at) / 60);
      const opens = Math.min(first - (first % 2), 20) * 60;
      const hours = Array.from({ length: (CLOSES - opens) / 120 + 1 }, (_, i) => opens / 60 + i * 2);
      render(halls, html`
        <ol class="hours" aria-hidden="true">${hours.map((h) => html`<li style="--left:${(((h * 60 - opens) / (CLOSES - opens)) * 100).toFixed(2)}%">${h === 24 ? 'midnight' : `${h % 12 || 12} ${h < 12 ? 'am' : 'pm'}`}</li>`)}</ol>
        ${[1, 2].map((hall) => {
          const running = byDay.get(key).filter(({ showtime }) => showtime.hall === hall);
          return html`<div class="hall-line"><h3>Hall ${hall}</h3>${running.length ? html`<ul>${running.map(slot(opens))}</ul>` : html`<p>Nothing more today.</p>`}</div>`;
        })}`);
    };
    drawBoard(days[0][0]);
    page.querySelector('.board .days').addEventListener('click', (event) => {
      const button = event.target.closest('[data-day]');
      if (!button) return;
      page.querySelectorAll('.board [data-day]').forEach((other) => other.setAttribute('aria-pressed', other === button));
      const title = page.querySelector('#board-title');
      render(title, rising(button.textContent));
      drawBoard(button.dataset.day);
    });

    // Scroll: walk to the screen, then one film after another
    const trip = page.querySelector('.journey');
    const stage = page.querySelector('.stage');
    const opening = page.querySelector('.opening');
    const panels = [...page.querySelectorAll('.act')];
    const thumbs = [...page.querySelectorAll('.reels button')];
    const flat = page.querySelector('.screen-flat');
    let hall;
    let shown = 0;
    const onScroll = () => {
      const length = trip.offsetHeight - innerHeight;
      const p = Math.min(Math.max((scrollY - trip.offsetTop) / length, 0), 1);
      hall?.travel(p / WALK);
      const along = ((p - WALK * 0.86) / (1 - WALK * 0.86)) * acts.length;
      const act = p < WALK * 0.86 ? -1 : Math.min(Math.floor(along), acts.length - 1);
      const entering = p < WALK * 0.28;
      opening.classList.toggle('on', entering);
      opening.inert = !entering;
      stage.classList.toggle('in-film', act >= 0);
      panels.forEach((panel, i) => { panel.classList.toggle('on', i === act); panel.inert = i !== act; });
      thumbs.forEach((thumb, i) => {
        thumb.setAttribute('aria-pressed', i === act);
        thumb.style.setProperty('--done', i < act ? 1 : i === act ? Math.min(along - act, 1).toFixed(3) : 0);
      });
      const film = Math.max(act, 0);
      if (film !== shown) {
        shown = film;
        flat.src = wideArt(acts[film]);
        hall?.showFilm(acts[film]);
      }
    };
    addEventListener('scroll', onScroll, { passive: true });
    addEventListener('resize', onScroll);
    onScroll();
    ends.push(() => { removeEventListener('scroll', onScroll); removeEventListener('resize', onScroll); });

    page.addEventListener('click', (event) => {
      const button = event.target.closest('[data-act], [data-to]');
      if (!button) return;
      const { act, to } = button.dataset;
      const length = trip.offsetHeight - innerHeight;
      const top = to ? page.querySelector(`#${to}`).offsetTop
        : trip.offsetTop + length * (WALK * 0.86 + (1 - WALK * 0.86) * ((Number(act) + 0.4) / acts.length));
      scrollTo({ top, behavior: calm.matches ? 'auto' : 'smooth' });
    });

    tryHall(page.querySelector('.stage canvas'), { mode: 'journey' }).then((made) => { hall = made; hall.showFilm(acts[shown]); onScroll(); });
    ends.push(() => hall?.close());
    return () => ends.forEach((end) => end());
  }

  return { name: 'home', body, start };
}
