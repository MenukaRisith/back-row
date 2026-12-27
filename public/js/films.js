// Plays the film artwork: a stack of drawn layers filmed by a slowly drifting camera, at 24 frames a second.
import { calm, wideArt } from './lib.js';

const [WIDTH, HEIGHT] = [1600, 900];
const wave = (t, period) => Math.sin((t / period) * Math.PI * 2);
const loop = (t, period) => (((t % period) + period) % period) / period;

async function rasterise(src, scale) {
  const image = new Image();
  image.src = src;
  await image.decode();
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [WIDTH * scale, HEIGHT * scale];
  const fit = Math.max(canvas.width / image.naturalWidth, canvas.height / image.naturalHeight);
  const [w, h] = [image.naturalWidth * fit, image.naturalHeight * fit];
  canvas.getContext('2d').drawImage(image, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
  return canvas;
}

// Layers are large in memory, so only the films used last are kept.
const kept = new Map();
export function loadFilm(movie, scale = 0.8) {
  const key = `${movie.poster} ${scale}`;
  const film = kept.get(key) ?? readFilm(movie, scale);
  kept.delete(key);
  kept.set(key, film);
  if (kept.size > 5) kept.delete(kept.keys().next().value);
  return film;
}

async function readFilm(movie, scale) {
  // A poster uploaded by staff is a single layer that the camera drifts across.
  const layers = movie.art ? await (await fetch(`/art/${movie.art}.json`)).json() : [{ src: wideArt(movie), depth: 1 }];
  return Promise.all(layers.map(async ({ svg, src, ...motion }) => ({
    ...motion, picture: await rasterise(src ?? `data:image/svg+xml,${encodeURIComponent(svg)}`, scale),
  })));
}

const grain = document.createElement('canvas');
grain.width = grain.height = 256;
const specks = grain.getContext('2d').createImageData(256, 256);
for (let i = 0; i < specks.data.length; i += 4) {
  specks.data.fill(Math.random() * 255, i, i + 3);
  specks.data[i + 3] = 20;
}
grain.getContext('2d').putImageData(specks, 0, 0);

// Where each copy of a layer sits at time t, in a 1600x900 frame. Shared by the page and the 3D screen.
export function layerPositions({ depth = 0, bob, sway, beat, fade, blink, flash, ripple, run, fall, fly }, t) {
  const push = 1.08 * (1 + 0.03 * Math.sin(t * 0.13) * depth);
  return (ripple ? [0, 0.5] : [0]).flatMap((half) => {
    let alpha = 1;
    const at = new DOMMatrix().translate(WIDTH / 2, HEIGHT / 2).scale(push)
      .translate(-WIDTH / 2 + Math.sin(t * 0.21) * 46 * depth, -HEIGHT / 2 + Math.cos(t * 0.17) * 16 * depth);
    if (bob) at.translateSelf(wave(t, bob[2]) * bob[0], wave(t + bob[2] / 4, bob[2]) * bob[1]);
    if (sway) at.translateSelf(sway[1], sway[2]).rotateSelf(wave(t, sway[3]) * sway[0]).translateSelf(-sway[1], -sway[2]);
    if (beat) at.scaleSelf(1 + beat[0] * Math.max(0, wave(t, beat[3])), undefined, 1, beat[1], beat[2]);
    if (fade) alpha = fade[0] + (fade[1] - fade[0]) * (0.5 + 0.5 * wave(t, fade[2]));
    if (blink && loop(t, blink[0]) * blink[0] < blink[1]) alpha = Math.floor(t * 18) % 2 ? 0.25 : 0.9;
    if (flash) alpha = Math.max(0, 1 - (loop(t, flash[0]) * flash[0]) / flash[1]);
    if (ripple) {
      const age = loop(t + half * ripple[4], ripple[4]);
      alpha = Math.sin(age * Math.PI);
      at.scaleSelf(ripple[2] + (ripple[3] - ripple[2]) * age, undefined, 1, ripple[0], ripple[1]);
    }
    if (fly) {
      const way = Math.min(loop(t, fly[4]) * 1.5, 1);
      if (way === 1) alpha = 0;
      at.translateSelf(fly[0] + (fly[2] - fly[0]) * way, fly[1] + (fly[3] - fly[1]) * way);
    }
    if (!run && !fall) return [{ at, alpha }];
    // Moving scenery is drawn twice, end to end, so it never runs out.
    const [across, down] = [run ? loop(t * run, WIDTH) * WIDTH : 0, fall ? loop(t * fall, HEIGHT) * HEIGHT : 0];
    const copies = run ? [across - WIDTH + 1, across, across + WIDTH - 1].map((x) => [x, 0]) : [[0, down], [0, down - HEIGHT]];
    return copies.map(([x, y]) => ({ at: at.translate(x, y), alpha }));
  });
}

export function drawFilm(pen, layers, t) {
  const { width, height } = pen.canvas;
  const fit = Math.max(width / WIDTH, height / HEIGHT);
  const frame = new DOMMatrix([fit, 0, 0, fit, (width - WIDTH * fit) / 2, (height - HEIGHT * fit) / 2]);
  for (const layer of layers) {
    for (const { at, alpha } of layerPositions(layer, t)) {
      if (alpha <= 0) continue;
      pen.setTransform(frame.multiply(at));
      pen.globalAlpha = alpha;
      pen.drawImage(layer.picture, 0, 0, WIDTH, HEIGHT);
    }
  }
  pen.globalAlpha = 1;
  pen.setTransform(1, 0, 0, 1, 0, 0);
  const shade = pen.createRadialGradient(width / 2, height / 2, height * 0.35, width / 2, height / 2, Math.max(width, height) * 0.68);
  shade.addColorStop(0, '#0000');
  shade.addColorStop(1, '#0008');
  pen.fillStyle = shade;
  pen.fillRect(0, 0, width, height);
  pen.fillStyle = pen.createPattern(grain, 'repeat');
  pen.translate(-Math.random() * 256, -Math.random() * 256);
  pen.fillRect(0, 0, width + 256, height + 256);
}

// Plays a film straight onto the page while it can be seen. Returns a function that stops it.
export function playOn(canvas, movie, scale) {
  const pen = canvas.getContext('2d');
  let running = true;
  let seen = true;
  let last = -1;
  const watcher = new IntersectionObserver(([entry]) => { seen = entry.isIntersecting; });
  watcher.observe(canvas);
  loadFilm(movie, scale).then((layers) => {
    const tick = (now) => {
      if (!running) return;
      const frame = Math.floor((now / 1000) * 24);
      if (seen && !document.hidden && frame !== last) { last = frame; drawFilm(pen, layers, now / 1000 + 40); }
      if (!calm.matches) requestAnimationFrame(tick);
    };
    requestAnimationFrame((now) => { tick(now); canvas.classList.add('playing'); });
  }, () => {}); // the still picture underneath stays if a film cannot load
  return () => { running = false; watcher.disconnect(); };
}
