import { api, calm, html, notify, render } from './lib.js';
import { homePage } from './views/home.js';
import { moviePage } from './views/movie.js';
import { seatsPage } from './views/seats.js';
import { checkPage, historyPage, ticketPage } from './views/tickets.js';
import { loginPage } from './views/login.js';
import { staffPage } from './views/staff.js';

const page = document.querySelector('#page');
const menu = document.querySelector('.bar nav');
const routes = [
  [/^\/$/, homePage],
  [/^\/movie\/(\d+)$/, moviePage],
  [/^\/seats\/(\d+)$/, seatsPage],
  [/^\/ticket\/(\w+)$/, ticketPage],
  [/^\/check\/(\w+)$/, checkPage],
  [/^\/tickets$/, historyPage],
  [/^\/login$/, loginPage],
  [/^\/staff$/, staffPage],
];

export const session = { user: null };
let leave;
let visit = 0;

export function drawMenu() {
  const { user } = session;
  const here = (path) => (location.pathname === path ? html` aria-current="page"` : '');
  render(menu, html`
    <a href="/"${here('/')}>Films</a>
    ${user && html`<a href="/tickets"${here('/tickets')}>My tickets</a>`}
    ${user?.role === 'admin' && html`<a href="/staff"${here('/staff')}>Staff</a>`}
    ${user ? html`<button type="button" class="link" data-logout>Log out</button>` : html`<a href="/login"${here('/login')}>Log in</a>`}`);
}

export function go(path, { replace = false } = {}) {
  history[replace ? 'replaceState' : 'pushState']({}, '', path);
  return show();
}

async function show() {
  const turn = ++visit;
  const { pathname } = location;
  const [pattern, view] = routes.find(([route]) => route.test(pathname)) ?? [];
  let result;
  try {
    if (!view) throw Object.assign(new Error('There is no page at this address.'), { status: 404 });
    result = await view({ id: pattern.exec(pathname)[1], session });
  } catch (error) {
    if (error.status === 401) return go(`/login?next=${encodeURIComponent(pathname)}`, { replace: true });
    result = {
      title: 'Not found',
      body: html`<section class="message wrap"><h1>${error.status === 404 ? 'Nothing on this screen' : 'The film snapped'}</h1><p>${error.message}</p><a class="button" href="/">See the films</a></section>`,
    };
  }
  if (turn !== visit) return;

  const swap = () => {
    leave?.();
    leave = undefined;
    render(page, result.body);
    page.className = result.name ?? '';
    document.body.dataset.page = result.name ?? '';
    document.title = result.title ? `${result.title} | Back Row` : 'Back Row';
    drawMenu();
    scrollTo(0, 0);
    leave = result.start?.(page);
  };
  if (document.startViewTransition && !calm.matches) await document.startViewTransition(swap).updateCallbackDone;
  else swap();
  if (turn > 1) page.focus({ preventScroll: true });
}

document.addEventListener('click', async (event) => {
  if (event.target.closest('[data-logout]')) {
    await api('/auth/logout', { method: 'POST' }).catch((error) => notify(error.message));
    session.user = (await api('/auth/me')).user;
    return go('/');
  }
  const link = event.target.closest('a[href^="/"]');
  if (!link || link.hasAttribute('download') || event.ctrlKey || event.metaKey || event.shiftKey || event.button) return;
  event.preventDefault();
  // The next page opens as a circle from where you clicked, like an old film.
  const { style } = document.documentElement;
  style.setProperty('--x', `${event.clientX || innerWidth / 2}px`);
  style.setProperty('--y', `${event.clientY || innerHeight / 2}px`);
  // Lets the poster you clicked grow into the picture on the next page.
  link.querySelector('.poster-art')?.style.setProperty('view-transition-name', 'film-art');
  go(link.getAttribute('href'));
});
addEventListener('popstate', show);

const dimmer = document.querySelector('.dimmer');
const showLights = () => dimmer.setAttribute('aria-checked', document.documentElement.dataset.lights === 'up');
dimmer.addEventListener('click', () => {
  const lights = document.documentElement.dataset.lights === 'up' ? 'down' : 'up';
  document.documentElement.dataset.lights = lights;
  localStorage.setItem('lights', lights);
  showLights();
});
showLights();

session.user = await api('/auth/me').then(({ user }) => user, () => null);
show();
