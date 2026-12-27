import { api, html } from '../lib.js';
import { go } from '../main.js';

export async function loginPage({ session }) {
  const next = new URLSearchParams(location.search).get('next') ?? '/';
  const safeNext = /^\/(?![/\\])/.test(next) ? next : '/';
  const body = html`
    <section class="wrap door">
      <div class="door-card">
        <h1>Log in</h1>
        <form novalidate>
          <label class="field" data-only="join" hidden>Your name<input name="name" autocomplete="name" maxlength="60"></label>
          <label class="field">Email<input name="email" type="email" autocomplete="email" maxlength="120" required></label>
          <label class="field">Password<input name="password" type="password" autocomplete="current-password" maxlength="200" required></label>
          <p class="hint" data-only="join" hidden>Use at least 8 characters.</p>
          <p class="error" role="alert"></p>
          <button class="button">Log in</button>
        </form>
        <p class="door-switch"><span>New here?</span> <button type="button" class="link" data-switch>Create an account</button></p>
      </div>
    </section>`;

  function start(page) {
    const form = page.querySelector('form');
    const error = page.querySelector('.error');
    let joining = false;
    page.querySelector('[data-switch]').addEventListener('click', ({ currentTarget }) => {
      joining = !joining;
      const name = joining ? 'Create an account' : 'Log in';
      page.querySelector('h1').textContent = name;
      form.querySelector('.button').textContent = name;
      page.querySelectorAll('[data-only]').forEach((part) => { part.hidden = !joining; });
      form.password.autocomplete = joining ? 'new-password' : 'current-password';
      page.querySelector('.door-switch span').textContent = joining ? 'Already have an account?' : 'New here?';
      currentTarget.textContent = joining ? 'Log in' : 'Create an account';
      error.textContent = '';
    });
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const button = form.querySelector('.button');
      button.disabled = true;
      error.textContent = '';
      try {
        const { user } = await api(`/auth/${joining ? 'register' : 'login'}`, { method: 'POST', body: Object.fromEntries(new FormData(form)) });
        session.user = user;
        go(safeNext, { replace: true });
      } catch (problem) {
        error.textContent = problem.message;
        button.disabled = false;
      }
    });
  }

  return { title: 'Log in', body, start };
}
