// The cinema hall in 3D. The home page looks at its screen; the seat page sits you down in it.
import * as THREE from '/vendor/three.module.js';
import { isVip, ROWS, SEATS_PER_ROW } from '/shared/pricing.js';
import { calm } from './lib.js';

const SCREEN = { width: 11.2, height: 6.3, y: 4.5, z: -9.5 };
const COLOURS = { open: '#2f8f88', vip: '#e0a11b', taken: '#26383b', selected: '#ff5a3c' };
const allSeats = [...ROWS].flatMap((row) => Array.from({ length: SEATS_PER_ROW }, (_, i) => `${row}${i + 1}`));

function seatPosition(seat) {
  const row = ROWS.indexOf(seat[0]);
  const number = Number(seat.slice(1));
  const aisle = number > SEATS_PER_ROW / 2 ? 0.5 : -0.5;
  return new THREE.Vector3((number - (SEATS_PER_ROW + 1) / 2) * 0.78 + aisle, row * 0.34, row * 1.25);
}

function roundedBox(width, height, depth, radius) {
  const [w, h] = [width / 2 - radius, height / 2 - radius];
  const shape = new THREE.Shape();
  shape.absarc(w, h, radius, 0, Math.PI / 2);
  shape.absarc(-w, h, radius, Math.PI / 2, Math.PI);
  shape.absarc(-w, -h, radius, Math.PI, Math.PI * 1.5);
  shape.absarc(w, -h, radius, Math.PI * 1.5, Math.PI * 2);
  const bevel = Math.min(radius, depth / 3);
  return new THREE.ExtrudeGeometry(shape, { depth: depth - bevel * 2, bevelSize: 0, bevelThickness: bevel, bevelSegments: 2, curveSegments: 4 })
    .translate(0, 0, -(depth - bevel * 2) / 2);
}

export function createHall(canvas, { onPick, homeView = 'overview' } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#0b1a1c');
  const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 80);

  const add = (geometry, material, x = 0, y = 0, z = 0) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    scene.add(mesh);
    return mesh;
  };
  const paint = (color, extra) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...extra });

  // Room
  const wall = paint('#1d5a5c');
  const trim = paint('#e0a11b', { roughness: 0.5 });
  const carpet = paint('#7c2a26');
  add(new THREE.PlaneGeometry(16, 12).rotateX(-Math.PI / 2), carpet, 0, -0.02, -5);
  [...ROWS].forEach((_, row) => add(new THREE.BoxGeometry(16, 0.34 * row + 0.4, 1.25), carpet, 0, (0.34 * row - 0.4) / 2 - 0.02, row * 1.25 + 0.1));
  add(new THREE.PlaneGeometry(16, 24).rotateX(Math.PI / 2), paint('#123638'), 0, 9, 1);
  add(new THREE.PlaneGeometry(16, 10), wall, 0, 4.5, SCREEN.z - 0.3);
  for (const side of [-1, 1]) {
    add(new THREE.PlaneGeometry(24, 10).rotateY(-side * Math.PI / 2), wall, side * 8, 4.5, 1);
    for (let i = 0; i < 7; i++) {
      add(roundedBox(0.25, 5.6, 1.7, 0.1), paint(i % 2 ? '#227073' : '#17494b'), side * 7.85, 4.7, -7 + i * 2.7);
      const lamp = add(new THREE.SphereGeometry(0.16, 16, 12), new THREE.MeshBasicMaterial({ color: '#ffd98a' }), side * 7.6, 3.1, -5.65 + i * 2.7);
      lamp.name = 'lamp';
    }
    // Curtain: one wavy sheet
    const curtain = new THREE.PlaneGeometry(2.1, 8.6, 48, 1);
    const points = curtain.attributes.position;
    for (let i = 0; i < points.count; i++) points.setZ(i, Math.sin(points.getX(i) * 17) * 0.13);
    curtain.computeVertexNormals();
    add(curtain, paint('#c8402c', { side: THREE.DoubleSide }), side * 6.85, 4.4, SCREEN.z + 0.35);
  }
  add(new THREE.BoxGeometry(16, 1, 0.5), paint('#a93424'), 0, 8.5, SCREEN.z + 0.5);
  add(new THREE.BoxGeometry(16, 0.12, 0.55), trim, 0, 7.98, SCREEN.z + 0.52);
  add(new THREE.BoxGeometry(13, 0.7, 1.4), paint('#123638'), 0, 0.33, SCREEN.z + 0.8);
  add(new THREE.BoxGeometry(13, 0.08, 1.45), trim, 0, 0.7, SCREEN.z + 0.8);

  // Screen: the film's own picture, drifting slowly
  const film = document.createElement('canvas');
  film.width = 1280;
  film.height = 720;
  const filmTexture = new THREE.CanvasTexture(film);
  filmTexture.colorSpace = THREE.SRGBColorSpace;
  const screen = add(new THREE.PlaneGeometry(SCREEN.width, SCREEN.height), new THREE.MeshBasicMaterial({ map: filmTexture }), 0, SCREEN.y, SCREEN.z);
  screen.material.color.setScalar(0);
  add(new THREE.PlaneGeometry(SCREEN.width + 0.3, SCREEN.height + 0.3), new THREE.MeshBasicMaterial({ color: '#050d0e' }), 0, SCREEN.y, SCREEN.z - 0.02);

  // Seats: three parts, drawn 96 times each
  const parts = [
    [roundedBox(0.66, 0.78, 0.16, 0.13), [0, 0.72, 0.26], -0.14],
    [roundedBox(0.6, 0.18, 0.56, 0.07), [0, 0.42, -0.04], 0],
    [roundedBox(0.72, 0.36, 0.5, 0.05), [0, 0.18, 0.02], 0],
  ].map(([geometry, offset, tilt], i) => {
    geometry.rotateX(-tilt).translate(...offset);
    const mesh = new THREE.InstancedMesh(geometry, paint(i === 2 ? '#10292b' : '#ffffff', { roughness: 0.7 }), allSeats.length);
    allSeats.forEach((seat, n) => mesh.setMatrixAt(n, new THREE.Matrix4().setPosition(seatPosition(seat))));
    mesh.computeBoundingSphere();
    scene.add(mesh);
    return mesh;
  });
  const glow = new Map(allSeats.map((seat) => [seat, new THREE.Color(isVip(seat) ? COLOURS.vip : COLOURS.open)]));
  function paintSeats(taken = new Set(), selected = new Set()) {
    allSeats.forEach((seat, n) => {
      const state = selected.has(seat) ? 'selected' : taken.has(seat) ? 'taken' : isVip(seat) ? 'vip' : 'open';
      glow.get(seat).set(COLOURS[state]);
      parts[0].setColorAt(n, glow.get(seat));
      parts[1].setColorAt(n, glow.get(seat));
    });
    parts[0].instanceColor.needsUpdate = true;
    parts[1].instanceColor.needsUpdate = true;
  }
  paintSeats();

  // Light: the house lamps, and whatever the film throws back at the seats
  const house = new THREE.HemisphereLight('#ffe9c8', '#31504f', 1);
  const front = new THREE.DirectionalLight('#fff1da', 1);
  front.position.set(3, 9, 6);
  const spill = new THREE.PointLight('#ffffff', 0, 40, 1.1);
  spill.position.set(0, SCREEN.y, SCREEN.z + 2.5);
  scene.add(house, front, spill);

  const lightsUp = () => document.documentElement.dataset.lights === 'up' && homeView !== 'film';
  let level = lightsUp() ? 1 : 0;
  let brightness = 0;
  let wanted = 1;
  let loading = 0;

  async function showFilm(url) {
    const turn = ++loading;
    const image = new Image();
    image.src = url;
    await image.decode();
    if (turn !== loading) return;
    wanted = 0;
    while (brightness > 0.05 && !calm.matches && !closed) await new Promise(requestAnimationFrame);
    if (turn !== loading || closed) return;
    const pen = film.getContext('2d');
    const scale = Math.max(film.width / image.naturalWidth, film.height / image.naturalHeight);
    const [w, h] = [image.naturalWidth * scale, image.naturalHeight * scale];
    pen.drawImage(image, (film.width - w) / 2, (film.height - h) / 2, w, h);
    filmTexture.needsUpdate = true;
    const sample = document.createElement('canvas');
    sample.width = sample.height = 1;
    const dot = sample.getContext('2d');
    dot.drawImage(film, 0, 0, 1, 1);
    const [r, g, b] = dot.getImageData(0, 0, 1, 1).data;
    spill.color.setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace).lerp(new THREE.Color('#ffffff'), 0.25);
    wanted = 1;
  }

  // Camera
  const goal = { position: new THREE.Vector3(), target: new THREE.Vector3() };
  const at = { position: new THREE.Vector3(), target: new THREE.Vector3() };
  let sitting = false;
  function look(view = homeView) {
    sitting = view !== 'overview';
    if (view === 'overview') {
      const pull = camera.aspect < 1.2 ? 4 : 0;
      goal.position.set(0, 9.6 + pull, 15.5 + pull);
      goal.target.set(0, 0.9, 1.6);
    } else if (view === 'film') {
      goal.position.set(0, 4.3, 9.8);
      goal.target.set(0, 3.7, SCREEN.z);
    } else {
      const seat = seatPosition(view);
      goal.position.copy(seat).add(new THREE.Vector3(0, 1.32, -0.05));
      goal.target.set(seat.x * 0.35, SCREEN.y - 0.7, SCREEN.z);
    }
  }

  const pointer = new THREE.Vector2();
  const lean = new THREE.Vector2();
  const onMove = (event) => {
    const box = canvas.getBoundingClientRect();
    pointer.set(((event.clientX - box.left) / box.width) * 2 - 1, 1 - ((event.clientY - box.top) / box.height) * 2);
    canvas.style.cursor = onPick && !sitting && seatAt() ? 'pointer' : '';
  };
  const ray = new THREE.Raycaster();
  const seatAt = () => {
    ray.setFromCamera(pointer, camera);
    const [hit] = ray.intersectObjects(parts);
    return hit && allSeats[hit.instanceId];
  };
  const onClick = (event) => {
    onMove(event);
    const seat = !sitting && seatAt();
    if (seat) onPick(seat);
  };
  const surface = homeView === 'film' ? canvas.parentElement : canvas;
  surface.addEventListener('pointermove', onMove);
  if (onPick) canvas.addEventListener('click', onClick);

  function resize() {
    const { clientWidth: width, clientHeight: height } = canvas;
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    // On the home page the words sit on the left, so the screen moves right. On a phone it moves up.
    if (homeView === 'film') {
      const wide = width > 900;
      camera.fov = wide ? 50 : 78;
      camera.setViewOffset(width, height, wide ? -width * 0.2 : 0, wide ? 0 : height * 0.2, width, height);
    } else {
      camera.fov = camera.aspect < 1.2 ? 68 : 55;
    }
    camera.updateProjectionMatrix();
    if (!sitting) look('overview');
  }
  const sizes = new ResizeObserver(resize);
  sizes.observe(canvas);

  let onScreen = true;
  let closed = false;
  const visibility = new IntersectionObserver(([entry]) => { onScreen = entry.isIntersecting; });
  visibility.observe(canvas);

  const lamps = scene.children.filter((child) => child.name === 'lamp');
  const lampOn = new THREE.Color('#ffd98a');
  const lampOff = new THREE.Color('#5a3d17');
  let last = performance.now();
  function frame(now) {
    if (closed) return;
    requestAnimationFrame(frame);
    if (!onScreen || document.hidden) return;
    const step = Math.min((now - last) / 1000, 0.05);
    last = now;
    const ease = (speed) => (calm.matches ? 1 : 1 - Math.exp(-speed * step));

    level += ((lightsUp() ? 1 : 0) - level) * ease(3);
    brightness += (wanted - brightness) * ease(7);
    house.intensity = 0.35 + level * 1.9;
    front.intensity = 0.12 + level * 1.5;
    spill.intensity = brightness * (30 - level * 18);
    screen.material.color.setScalar(brightness);
    for (const lamp of lamps) lamp.material.color.lerpColors(lampOff, lampOn, level);

    at.position.lerp(goal.position, ease(2.6));
    at.target.lerp(goal.target, ease(3.4));
    if (!calm.matches) {
      lean.lerp(pointer, ease(2.5));
      const drift = 1 - 0.035 * (1 + Math.sin(now / 5200));
      filmTexture.repeat.set(drift, drift);
      filmTexture.offset.set((1 - drift) * (0.5 + 0.5 * Math.sin(now / 7300)), (1 - drift) / 2);
    }
    const reach = sitting ? 0.35 : 0.9;
    camera.position.copy(at.position).add(new THREE.Vector3(lean.x * reach, lean.y * reach * 0.4, 0));
    camera.lookAt(at.target);
    renderer.render(scene, camera);
  }

  look();
  // Start a little further away and settle in.
  at.position.copy(goal.position).add(calm.matches ? new THREE.Vector3() : new THREE.Vector3(0, 1.2, 4));
  at.target.copy(goal.target);
  resize();
  requestAnimationFrame(frame);

  return {
    showFilm,
    paintSeats,
    look,
    close() {
      closed = true;
      sizes.disconnect();
      visibility.disconnect();
      surface.removeEventListener('pointermove', onMove);
      scene.traverse((item) => { item.geometry?.dispose(); item.material?.dispose(); });
      filmTexture.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}

// The site has to work without 3D, so a failure here leaves the flat picture showing.
export async function tryHall(canvas, options) {
  try {
    const hall = createHall(canvas, options);
    canvas.parentElement.classList.add('has-3d');
    return hall;
  } catch {
    return { showFilm() {}, paintSeats() {}, look() {}, close() {} };
  }
}
