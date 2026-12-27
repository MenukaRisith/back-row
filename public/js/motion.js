import { playOn } from './films.js';
import { calm } from './lib.js';

// Adds .in to things as they scroll into view, once.
export function reveal(root) {
  const watcher = new IntersectionObserver((entries) => entries.forEach(({ isIntersecting, target }) => {
    if (!isIntersecting) return;
    target.classList.add('in');
    watcher.unobserve(target);
  }), { rootMargin: '0px 0px -12% 0px' });
  root.querySelectorAll('[data-reveal]').forEach((item) => watcher.observe(item));
  return () => watcher.disconnect();
}

// Turns a card in 3D towards the pointer, and moves the shine across it.
export function tilt(root, selector) {
  if (calm.matches) return;
  root.addEventListener('pointermove', (event) => {
    const card = event.pointerType === 'mouse' && event.target.closest(selector);
    if (!card) return;
    const box = card.getBoundingClientRect();
    card.style.setProperty('--px', ((event.clientX - box.left) / box.width - 0.5).toFixed(3));
    card.style.setProperty('--py', ((event.clientY - box.top) / box.height - 0.5).toFixed(3));
  });
  root.addEventListener('pointerout', (event) => {
    const card = event.target.closest(selector);
    if (card && !card.contains(event.relatedTarget)) ['--px', '--py'].forEach((name) => card.style.removeProperty(name));
  });
}

// A still picture starts playing when it is pointed at or focused. On touch screens, when it reaches the middle.
export function playPictures(root, films) {
  if (calm.matches) return () => {};
  const playing = new Map();
  const start = (card) => {
    if (playing.has(card)) return;
    const frame = card.querySelector('.poster-art, .still');
    const canvas = document.createElement('canvas');
    const wide = frame.clientWidth > frame.clientHeight;
    [canvas.width, canvas.height] = wide ? [640, 360] : [400, 500];
    frame.append(canvas);
    playing.set(card, playOn(canvas, films.get(Number(card.dataset.id)), 0.5));
  };
  const stop = (card) => {
    playing.get(card)?.();
    playing.delete(card);
    const canvas = card.querySelector('canvas');
    canvas?.classList.remove('playing');
    setTimeout(() => canvas?.remove(), 300);
  };
  const on = (event) => { const card = event.target.closest('[data-id]'); if (card) start(card); };
  const off = (event) => { const card = event.target.closest('[data-id]'); if (card && !card.contains(event.relatedTarget)) stop(card); };
  let watcher;
  if (matchMedia('(hover: hover)').matches) {
    root.addEventListener('pointerover', on);
    root.addEventListener('pointerout', off);
  } else {
    watcher = new IntersectionObserver((entries) => entries.forEach(({ isIntersecting, target }) => (isIntersecting ? start : stop)(target)), { rootMargin: '-48% 0px -48% 0px' });
    root.querySelectorAll('[data-id]').forEach((card) => watcher.observe(card));
  }
  root.addEventListener('focusin', on);
  root.addEventListener('focusout', off);
  return () => { watcher?.disconnect(); playing.forEach((end) => end()); };
}
