import { ROWS, SEATS_PER_ROW } from '/shared/pricing.js';
import { api, day, dayKey, html, notify, render, rupees, time } from '../lib.js';

const CAPACITY = ROWS.length * SEATS_PER_ROW;

export async function staffPage() {
  // The server refuses this request unless the visitor is staff, so nothing here needs hiding.
  let { showtimes, movies } = await api('/admin/programme');
  const options = () => html`<option value="">Choose a film</option>${movies.map((movie) => html`<option value="${movie.id}">${movie.title}</option>`)}`;
  const body = html`
    <section class="wrap staff">
      <h1>Staff office</h1>
      <div class="staff-forms">
        <form data-form="movie"><h2>Add a film</h2>
          <div class="pair"><label class="field wide">Title<input name="title" maxlength="80" required></label>
            <label class="field">Genre<input name="genre" maxlength="30" required list="genres"></label>
            <label class="field">Minutes<input name="duration" type="number" min="1" max="400" required></label>
            <label class="field">Language<input name="language" maxlength="30" required></label>
            <label class="field">Poster<input name="file" type="file" accept="image/png,image/jpeg,image/webp" required></label>
            <label class="field wide">Description<textarea name="description" rows="3" maxlength="600" required></textarea></label></div>
          <datalist id="genres">${[...new Set(movies.map(({ genre }) => genre))].map((genre) => html`<option value="${genre}">`)}</datalist>
          <p class="error" role="alert"></p><button class="button">Add film</button></form>
        <form data-form="showtime"><h2>Schedule a showing</h2>
          <div class="pair"><label class="field wide">Film<select name="movieId" required>${options()}</select></label>
            <label class="field">Day<input name="date" type="date" min="${dayKey(Date.now())}" required></label>
            <label class="field">Colombo time<input name="time" type="time" required></label>
            <label class="field">Hall<select name="hall"><option>1</option><option>2</option></select></label>
            <label class="field">Price in rupees<input name="price" type="number" min="100" max="10000" step="50" value="1200" required></label></div>
          <p class="error" role="alert"></p><button class="button">Schedule showing</button></form>
      </div>
      <h2>Programme</h2>
      <div class="days" role="group" aria-label="Day"></div>
      <div class="table"><table><thead><tr><th scope="col">Time</th><th scope="col">Film</th><th scope="col">Hall</th><th scope="col">Sold</th><th scope="col">Income</th><th scope="col"><span class="hidden">Remove</span></th></tr></thead><tbody></tbody></table></div>
    </section>`;

  function start(page) {
    const rows = page.querySelector('tbody');
    const tabs = page.querySelector('.days');
    let shown = showtimes[0] && dayKey(showtimes[0].starts_at);

    function draw() {
      const days = Map.groupBy(showtimes, ({ starts_at }) => dayKey(starts_at));
      if (!days.has(shown)) shown = days.keys().next().value;
      render(tabs, [...days].map(([key, [first]]) => html`<button type="button" data-day="${key}" aria-pressed="${key === shown}">${day(first.starts_at)}</button>`));
      render(rows, (days.get(shown) ?? []).map((show) => html`<tr><td><b>${time(show.starts_at)}</b></td><td>${show.title}</td><td>${show.hall}</td>
        <td><span class="sold"><meter min="0" max="${CAPACITY}" value="${show.sold}"></meter>${show.sold} of ${CAPACITY}</span></td><td>${rupees(show.income)}</td>
        <td>${show.sold ? '' : html`<button type="button" class="link" data-remove="${show.id}" aria-label="Remove ${show.title} at ${time(show.starts_at)}">Remove</button>`}</td></tr>`));
    }
    const reload = async () => { ({ showtimes, movies } = await api('/admin/programme')); draw(); };
    draw();

    tabs.addEventListener('click', (event) => {
      const button = event.target.closest('[data-day]');
      if (!button) return;
      shown = button.dataset.day;
      draw();
      tabs.querySelector(`[data-day="${shown}"]`).focus();
    });
    rows.addEventListener('click', async (event) => {
      const button = event.target.closest('[data-remove]');
      if (!button) return;
      if (button.textContent === 'Remove') { button.textContent = 'Really remove?'; return; }
      try { await api(`/admin/showtimes/${button.dataset.remove}`, { method: 'DELETE' }); notify('Showing removed.'); } catch (error) { notify(error.message); }
      await reload();
    });

    const send = {
      async movie(form, { file, ...film }) {
        const { poster } = await api('/admin/posters', { method: 'POST', body: file });
        await api('/admin/movies', { method: 'POST', body: { ...film, poster } });
        await reload();
        render(page.querySelector('[name=movieId]'), options());
        return `${film.title} is in the programme. Schedule its first showing next.`;
      },
      async showtime(form, { date, time: at, ...show }) {
        await api('/admin/showtimes', { method: 'POST', body: { ...show, startsAt: `${date}T${at}:00+05:30` } });
        shown = date;
        await reload();
        return 'Showing scheduled.';
      },
    };
    page.querySelectorAll('form').forEach((form) => form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const [error, button] = [form.querySelector('.error'), form.querySelector('.button')];
      error.textContent = '';
      button.disabled = true;
      try { notify(await send[form.dataset.form](form, Object.fromEntries(new FormData(form)))); form.reset(); } catch (problem) { error.textContent = problem.message; }
      button.disabled = false;
    }));
  }

  return { title: 'Staff office', body, start };
}
