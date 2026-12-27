class Markup { constructor(value) { this.value = value; } }
const escapes = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const toMarkup = (value) => {
  if (value instanceof Markup) return value.value;
  if (Array.isArray(value)) return value.map(toMarkup).join('');
  return value == null || value === false ? '' : String(value).replace(/[&<>"']/g, (c) => escapes[c]);
};

// Everything put into the template is escaped, unless it came from html`` itself.
export const html = (strings, ...values) =>
  new Markup(strings.reduce((out, part, i) => out + toMarkup(values[i - 1]) + part));

export const render = (element, markup) => { element.innerHTML = toMarkup(markup); };

export async function api(path, { method = 'GET', body } = {}) {
  const file = body instanceof Blob;
  const response = await fetch(`/api${path}`, {
    method,
    headers: body ? { 'Content-Type': file ? body.type : 'application/json' } : {},
    body: file ? body : body && JSON.stringify(body),
  }).catch(() => { throw new Error('No connection. Check your internet and try again.'); });
  const data = response.status === 204 ? {} : await response.json().catch(() => ({}));
  if (!response.ok) throw Object.assign(new Error(data.error ?? 'Something broke on our side. Try again.'), { status: response.status, data });
  return data;
}

export const rupees = (amount) => `Rs ${amount.toLocaleString('en-LK')}`;
export const runtime = (minutes) => `${Math.floor(minutes / 60) ? `${Math.floor(minutes / 60)} h ` : ''}${minutes % 60 ? `${minutes % 60} min` : ''}`.trim();

// The cinema is in Colombo, so its clock is used wherever the visitor is.
const format = (options) => {
  const formatter = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Colombo', ...options });
  return (iso) => formatter.format(new Date(iso));
};
export const time = format({ hour: 'numeric', minute: '2-digit', hour12: true });
export const hour = (iso) => Number(format({ hour: '2-digit', hour12: false })(iso)) % 24;
export const minutes = (iso) => hour(iso) * 60 + Number(format({ minute: '2-digit' })(iso));
export const dayKey = (iso) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Colombo' }).format(new Date(iso));
const weekday = format({ weekday: 'short', day: 'numeric', month: 'short' });
export const longDay = format({ weekday: 'long', day: 'numeric', month: 'long' });
export const day = (iso) => {
  const key = dayKey(iso);
  if (key === dayKey(Date.now())) return 'Today';
  if (key === dayKey(Date.now() + 864e5)) return 'Tomorrow';
  return weekday(iso);
};

let hideNotice;
export function notify(message) {
  const box = document.querySelector('.notice');
  box.textContent = message;
  box.classList.add('on');
  clearTimeout(hideNotice);
  hideNotice = setTimeout(() => box.classList.remove('on'), 5000);
}

export const calm = matchMedia('(prefers-reduced-motion: reduce)');
export const wideArt = (movie) => (movie.art ? `/art/${movie.art}.svg` : movie.poster);

export const poster = (movie) => html`
  <span class="poster" data-film="${movie.art ?? 'house'}">
    <span class="poster-art"><img src="${movie.poster}" alt="" width="600" height="900" loading="lazy"></span>
    <span class="poster-title">${movie.title}</span>
  </span>`;

// Large words that rise into place one after another.
export const rising = (words) => html`${words.split(' ').map((word, i) => html`<span class="rise"><span style="--i:${i}">${word}</span></span> `)}`;
