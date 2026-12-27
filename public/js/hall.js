// The cinema hall in 3D. On the home page you travel through it; on the seat page you sit down in it.
import * as THREE from '/vendor/three.module.js';
import { isVip, ROWS, SEATS_PER_ROW } from '/shared/pricing.js';
import { createFilmScreen } from './film-screen.js';
import { calm } from './lib.js';

const SCREEN = { width: 11.2, height: 6.3, y: 4.5, z: -9.5 };
const STEP = { rise: 0.34, depth: 1.25 };
const COLOURS = { open: '#a3121f', vip: '#d09a45', taken: '#3a1216', selected: '#ffe2ad' };
const FOLDED = 1.2;
const allSeats = [...ROWS].flatMap((row) => Array.from({ length: SEATS_PER_ROW }, (_, i) => `${row}${i + 1}`));
const smooth = (x) => { const k = Math.min(Math.max(x, 0), 1); return k * k * (3 - 2 * k); };

function seatPosition(seat) {
  const row = ROWS.indexOf(seat[0]);
  const number = Number(seat.slice(1));
  const aisle = number > SEATS_PER_ROW / 2 ? 0.5 : -0.5;
  return new THREE.Vector3((number - (SEATS_PER_ROW + 1) / 2) * 0.78 + aisle, row * STEP.rise, row * STEP.depth);
}

function roundedBox(width, height, depth, radius) {
  const [w, h] = [width / 2 - radius, height / 2 - radius];
  const shape = new THREE.Shape();
  shape.absarc(w, h, radius, 0, Math.PI / 2);
  shape.absarc(-w, h, radius, Math.PI / 2, Math.PI);
  shape.absarc(-w, -h, radius, Math.PI, Math.PI * 1.5);
  shape.absarc(w, -h, radius, Math.PI * 1.5, Math.PI * 2);
  const bevel = Math.min(radius, depth / 2.5);
  return new THREE.ExtrudeGeometry(shape, { depth: depth - bevel * 2, bevelSize: bevel * 0.4, bevelThickness: bevel, bevelSegments: 3, curveSegments: 5 })
    .translate(0, 0, -(depth - bevel * 2) / 2);
}

function glowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const pen = canvas.getContext('2d');
  const light = pen.createRadialGradient(64, 64, 0, 64, 64, 64);
  light.addColorStop(0, '#fff');
  light.addColorStop(0.25, '#fff6');
  light.addColorStop(1, '#fff0');
  pen.fillStyle = light;
  pen.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}

export function createHall(canvas, { onPick, mode = 'seats' } = {}) {
  const journey = mode === 'journey';
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#0d0304');
  scene.fog = new THREE.Fog('#0d0304', 16, 42);
  const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 80);

  const add = (geometry, material, x = 0, y = 0, z = 0) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.receiveShadow = true;
    scene.add(mesh);
    return mesh;
  };
  const paint = (color, extra) => new THREE.MeshStandardMaterial({ color, roughness: 0.82, ...extra });

  // Room: everything is one red, so the film is the only other colour.
  const wall = paint('#5c0d16');
  const carpet = paint('#6b0f19', { roughness: 0.95 });
  const brass = paint('#c08a3e', { roughness: 0.35, metalness: 0.6 });
  const glow = glowTexture();
  add(new THREE.PlaneGeometry(16, 12).rotateX(-Math.PI / 2), carpet, 0, -0.02, -5);
  [...ROWS, ''].forEach((_, row) => {
    const last = row === ROWS.length;
    const depth = last ? 8 : STEP.depth;
    const z = row * STEP.depth + (last ? 3.5 : 0.1);
    add(new THREE.BoxGeometry(16, STEP.rise * row + 0.4, depth), carpet, 0, (STEP.rise * row - 0.4) / 2 - 0.02, z);
    // Small lights on the aisle steps
    if (row) for (const side of [-1, 1]) {
      add(new THREE.BoxGeometry(0.16, 0.035, 0.02), new THREE.MeshBasicMaterial({ color: '#ffcf8a' }), side * 0.4, STEP.rise * (row - 0.45), z - depth / 2 - 0.012);
    }
  });
  add(new THREE.PlaneGeometry(16, 30).rotateX(Math.PI / 2), paint('#2b0509'), 0, 9, 4);
  for (let i = 0; i < 6; i++) add(new THREE.BoxGeometry(16, 0.5, 0.4), paint('#3d070d'), 0, 8.8, -7 + i * 4);
  add(new THREE.PlaneGeometry(16, 10), wall, 0, 4.5, SCREEN.z - 0.3);

  const lampMaterial = new THREE.MeshBasicMaterial({ color: '#ffd9a0' });
  const haloMaterial = new THREE.SpriteMaterial({ map: glow, color: '#ff9a4d', blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
  for (const side of [-1, 1]) {
    add(new THREE.PlaneGeometry(30, 10).rotateY(-side * Math.PI / 2), wall, side * 8, 4.5, 4);
    for (let i = 0; i < 8; i++) {
      const z = -7 + i * 2.7;
      add(roundedBox(0.22, 6, 2, 0.1), paint(i % 2 ? '#7a101c' : '#690d18'), side * 7.9, 4.6, z);
      const next = z + 1.35;
      add(new THREE.CylinderGeometry(0.09, 0.15, 0.62, 16), lampMaterial, side * 7.62, 3.5, next);
      add(new THREE.CylinderGeometry(0.17, 0.17, 0.05, 16), brass, side * 7.62, 3.16, next);
      const halo = new THREE.Sprite(haloMaterial);
      halo.position.set(side * 7.5, 3.6, next);
      halo.scale.set(3.4, 4.6, 1);
      scene.add(halo);
    }
  }

  // Curtains: pleated sheets, squeezed towards the walls to open them
  const curtains = [-1, 1].map((side) => {
    const sheet = new THREE.PlaneGeometry(1, 8.4, 150, 1);
    const points = sheet.attributes.position;
    for (let i = 0; i < points.count; i++) {
      const x = points.getX(i) + 0.5;
      points.setXYZ(i, x * -side, points.getY(i), Math.sin(x * 88) * 0.14 + Math.sin(x * 37) * 0.06);
    }
    sheet.computeVertexNormals();
    return add(sheet, paint('#b01424', { side: THREE.DoubleSide, roughness: 0.6 }), side * 7.95, 4.3, SCREEN.z + 0.5);
  });
  const valance = new THREE.PlaneGeometry(16, 1.3, 220, 6);
  const drape = valance.attributes.position;
  for (let i = 0; i < drape.count; i++) {
    const x = drape.getX(i);
    const low = (0.65 - drape.getY(i)) / 1.3;
    drape.setY(i, drape.getY(i) - low * Math.abs(Math.sin((x * Math.PI) / 2)) * 0.45);
    drape.setZ(i, Math.sin(x * 11) * 0.07);
  }
  valance.computeVertexNormals();
  add(valance, paint('#8c0f1c', { side: THREE.DoubleSide, roughness: 0.6 }), 0, 8.4, SCREEN.z + 0.85);
  add(new THREE.BoxGeometry(13.4, 0.75, 1.5), paint('#3d070d'), 0, 0.35, SCREEN.z + 0.9);
  add(new THREE.BoxGeometry(13.4, 0.07, 1.55), brass, 0, 0.75, SCREEN.z + 0.9);

  // Screen
  const film = createFilmScreen(renderer);
  const screen = add(new THREE.PlaneGeometry(SCREEN.width, SCREEN.height), new THREE.MeshBasicMaterial({ map: film.texture, toneMapped: false, fog: false }), 0, SCREEN.y, SCREEN.z);
  add(new THREE.PlaneGeometry(SCREEN.width + 0.35, SCREEN.height + 0.35), new THREE.MeshBasicMaterial({ color: '#050101' }), 0, SCREEN.y, SCREEN.z - 0.02);

  // The projector's beam: four thin walls of light from the back of the hall to the corners of the screen
  const lens = [0, 7.9, 15];
  const corners = [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([x, y]) => [(x * SCREEN.width) / 2, SCREEN.y + (y * SCREEN.height) / 2, SCREEN.z]);
  const beam = new THREE.BufferGeometry();
  beam.setAttribute('position', new THREE.Float32BufferAttribute(corners.flatMap((corner, i) => [...lens, ...corner, ...corners[(i + 1) % 4]]), 3));
  beam.setAttribute('reach', new THREE.Float32BufferAttribute(corners.flatMap(() => [0, 1, 1]), 1));
  const beamMaterial = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { colour: { value: new THREE.Color('#ffffff') }, strength: { value: 0 } },
    vertexShader: 'attribute float reach; varying float far; void main(){ far = reach; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform vec3 colour; uniform float strength; varying float far; void main(){ gl_FragColor = vec4(colour, strength * mix(0.2, 0.025, sqrt(far))); }',
  });
  scene.add(new THREE.Mesh(beam, beamMaterial));

  const DUST = 420;
  const dustHome = Array.from({ length: DUST }, () => ({ along: 0.12 + Math.random() * 0.85, x: Math.random() - 0.5, y: Math.random() - 0.5, pace: 0.4 + Math.random() }));
  const dust = new THREE.BufferGeometry();
  dust.setAttribute('position', new THREE.BufferAttribute(new Float32Array(DUST * 3), 3));
  const dustMaterial = new THREE.PointsMaterial({ map: glow, size: 0.07, color: '#ffe9cf', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const motes = new THREE.Points(dust, dustMaterial);
  motes.frustumCulled = false;
  scene.add(motes);
  function moveDust(t) {
    const place = dust.attributes.position;
    dustHome.forEach(({ along, x, y, pace }, i) => {
      const dx = x + Math.sin(t * 0.13 * pace + i) * 0.06;
      const dy = y + Math.cos(t * 0.1 * pace + i * 2) * 0.06;
      place.setXYZ(i, dx * SCREEN.width * along, lens[1] + (SCREEN.y - lens[1]) * along + dy * SCREEN.height * along, lens[2] + (SCREEN.z - lens[2]) * along);
    });
    place.needsUpdate = true;
  }

  // Seats: tip-up cushions, like a real cinema. A cushion folds down when someone has the seat.
  const velvet = () => paint('#ffffff', { roughness: 0.65 });
  const many = (geometry, material) => {
    const mesh = new THREE.InstancedMesh(geometry, material, allSeats.length);
    mesh.castShadow = mesh.receiveShadow = true;
    scene.add(mesh);
    return mesh;
  };
  const backs = many(roundedBox(0.62, 0.84, 0.17, 0.14).rotateX(0.14).translate(0, 0.78, 0.28), velvet());
  const cushions = many(roundedBox(0.58, 0.17, 0.5, 0.07).translate(0, 0, -0.27), velvet());
  const arm = roundedBox(0.09, 0.5, 0.5, 0.04);
  const frames = many(arm.clone().translate(-0.37, 0.3, 0.02), paint('#2b060a', { roughness: 0.5 }));
  const others = many(arm.clone().translate(0.37, 0.3, 0.02), paint('#2b060a', { roughness: 0.5 }));
  const spots = allSeats.map(seatPosition);
  const matrix = new THREE.Matrix4();
  const hinge = new THREE.Matrix4();
  spots.forEach((spot, n) => [backs, frames, others].forEach((mesh) => mesh.setMatrixAt(n, matrix.makeTranslation(spot))));
  const fold = allSeats.map(() => FOLDED);
  const foldGoal = allSeats.map(() => FOLDED);
  function placeCushion(n) {
    const { x, y, z } = spots[n];
    cushions.setMatrixAt(n, hinge.makeRotationX(fold[n]).setPosition(x, y + 0.46, z + 0.2));
  }
  allSeats.forEach((_, n) => placeCushion(n));
  [backs, cushions, frames, others].forEach((mesh) => mesh.computeBoundingSphere());

  const colour = new THREE.Color();
  function paintSeats(taken = new Set(), selected = new Set()) {
    allSeats.forEach((seat, n) => {
      const state = selected.has(seat) ? 'selected' : taken.has(seat) ? 'taken' : isVip(seat) ? 'vip' : 'open';
      foldGoal[n] = state === 'selected' || state === 'taken' ? 0 : FOLDED;
      colour.set(COLOURS[state]);
      backs.setColorAt(n, colour);
      cushions.setColorAt(n, colour);
    });
    backs.instanceColor.needsUpdate = cushions.instanceColor.needsUpdate = true;
  }
  paintSeats();

  // Light: the house lamps, and whatever the film throws back at the seats
  const house = new THREE.HemisphereLight('#ffd9b0', '#5a0c14', 1);
  const front = new THREE.DirectionalLight('#ffe3c2', 1);
  front.position.set(5, 11, 1);
  front.target.position.set(0, 0, 4);
  front.castShadow = true;
  front.shadow.mapSize.set(2048, 2048);
  Object.assign(front.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, far: 26 });
  front.shadow.bias = -0.0006;
  const spill = new THREE.PointLight('#ffffff', 0, 40, 1.05);
  spill.position.set(0, SCREEN.y, SCREEN.z + 3);
  scene.add(house, front, front.target, spill);
  renderer.shadowMap.needsUpdate = true;

  let dimmed = false;
  const lightsUp = () => !journey && !dimmed && document.documentElement.dataset.lights === 'up';
  let level = lightsUp() ? 1 : 0;
  let open = calm.matches ? 1 : 0;
  let opening = 0;

  async function showFilm(movie) {
    const light = await film.show(movie);
    if (closed || !light) return;
    filmLight.set(light).lerp(new THREE.Color('#ffffff'), 0.2);
    opening ||= performance.now() + 350;
  }
  const filmLight = new THREE.Color('#ffffff');

  // Camera
  const at = { position: new THREE.Vector3(), target: new THREE.Vector3() };
  const goal = { position: new THREE.Vector3(), target: new THREE.Vector3() };
  const from = { position: new THREE.Vector3(), target: new THREE.Vector3() };
  let flight = { start: 0, length: 1, lift: 0 };
  let sitting = false;
  let progress = 0;
  let travelled = 0;

  const coverDistance = () => {
    const half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    return Math.min(SCREEN.height / 2 / half, SCREEN.width / 2 / (half * camera.aspect)) * 0.95;
  };
  function place(view) {
    if (view === 'overview') {
      const pull = Math.max(0, 1.05 - camera.aspect) * 9;
      goal.position.set(0, 8 + pull * 0.5, 13 + pull);
      goal.target.set(0, 1.5, 0.2);
    } else {
      const seat = seatPosition(view);
      goal.position.copy(seat).add(new THREE.Vector3(0, 1.34, -0.05));
      goal.target.set(seat.x * 0.35, SCREEN.y - 0.7, SCREEN.z);
    }
  }
  function look(view = 'overview') {
    place(view);
    sitting = view !== 'overview';
    from.position.copy(at.position);
    from.target.copy(at.target);
    const distance = from.position.distanceTo(goal.position);
    flight = { start: performance.now(), length: calm.matches ? 1 : 700 + Math.min(distance, 12) * 85, lift: Math.min(distance * 0.12, 1.1) };
  }
  // Home page: back of the hall, down the aisle, into the screen
  function followJourney() {
    const end = new THREE.Vector3(0, SCREEN.y, SCREEN.z + coverDistance());
    const path = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 5.3, 13.4), new THREE.Vector3(0, 3.7, 6.5), new THREE.Vector3(0, 2.9, 0), end], false, 'centripetal');
    const k = smooth(travelled);
    at.position.copy(path.getPoint(k));
    at.target.set(0, 3.8 + (SCREEN.y - 3.8) * k, SCREEN.z);
    const [width, height] = [canvas.clientWidth, canvas.clientHeight];
    const aside = 1 - smooth(travelled * 1.6);
    const wide = width > 900;
    camera.setViewOffset(width, height, wide ? -width * 0.19 * aside : 0, wide ? 0 : height * 0.17 * aside, width, height);
  }

  const pointer = new THREE.Vector2();
  const lean = new THREE.Vector2();
  const ray = new THREE.Raycaster();
  const seatAt = () => {
    ray.setFromCamera(pointer, camera);
    const [hit] = ray.intersectObjects([backs, cushions]);
    return hit && allSeats[hit.instanceId];
  };
  const onMove = (event) => {
    const box = canvas.getBoundingClientRect();
    pointer.set(((event.clientX - box.left) / box.width) * 2 - 1, 1 - ((event.clientY - box.top) / box.height) * 2);
    if (onPick) canvas.style.cursor = !sitting && seatAt() ? 'pointer' : '';
  };
  const onClick = (event) => {
    onMove(event);
    const seat = !sitting && seatAt();
    if (seat) onPick(seat);
  };
  const surface = journey ? canvas.parentElement : canvas;
  surface.addEventListener('pointermove', onMove);
  if (onPick) canvas.addEventListener('click', onClick);

  function resize() {
    const { clientWidth: width, clientHeight: height } = canvas;
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.fov = camera.aspect < 1 ? 72 : 52;
    camera.updateProjectionMatrix();
    if (!journey && !sitting) { place('overview'); at.position.copy(goal.position); at.target.copy(goal.target); }
  }
  const sizes = new ResizeObserver(resize);
  sizes.observe(canvas);

  let onScreen = true;
  let closed = false;
  const visibility = new IntersectionObserver(([entry]) => { onScreen = entry.isIntersecting; });
  visibility.observe(canvas);

  const lampOn = new THREE.Color('#ffe0b0');
  const lampOff = new THREE.Color('#8a4a1e');
  let last = performance.now();
  function frame(now) {
    if (closed) return;
    requestAnimationFrame(frame);
    if (!onScreen || document.hidden) return;
    const step = Math.min((now - last) / 1000, 0.05);
    last = now;
    const ease = (speed) => (calm.matches ? 1 : 1 - Math.exp(-speed * step));

    film.draw(now);
    if (opening && now > opening) open += (1 - open) * ease(1.5);
    curtains.forEach((curtain) => { curtain.scale.x = 7.95 - 6.15 * open; });
    const lit = smooth(open * 1.25 - 0.1);
    const flicker = calm.matches ? 1 : 0.94 + 0.06 * Math.sin(now / 70) * Math.sin(now / 113);
    screen.material.color.setScalar(lit);

    level += ((lightsUp() ? 1 : 0) - level) * ease(2.4);
    house.intensity = 0.5 + level * 2.1;
    front.intensity = 0.55 + level * 1.7;
    spill.color.lerp(filmLight, ease(4));
    spill.intensity = lit * flicker * (52 - level * 26);
    lampMaterial.color.lerpColors(lampOff, lampOn, 0.25 + level * 0.75);
    haloMaterial.opacity = 0.16 + level * 0.42;

    let folding = false;
    fold.forEach((value, n) => {
      if (Math.abs(foldGoal[n] - value) < 0.004) return;
      fold[n] += (foldGoal[n] - value) * ease(7);
      placeCushion(n);
      folding = true;
    });
    if (folding) { cushions.instanceMatrix.needsUpdate = true; renderer.shadowMap.needsUpdate = true; }

    if (journey) {
      travelled += (progress - travelled) * ease(5);
      followJourney();
    } else {
      const k = smooth((now - flight.start) / flight.length);
      at.position.lerpVectors(from.position, goal.position, k);
      at.position.y += Math.sin(k * Math.PI) * flight.lift;
      at.target.lerpVectors(from.target, goal.target, k);
    }
    const inside = journey ? 1 - smooth(travelled * 1.3) : sitting ? 0.55 : 0.12;
    beamMaterial.uniforms.colour.value.copy(spill.color).lerp(lampOn, 0.35);
    beamMaterial.uniforms.strength.value = lit * flicker * inside * 0.85;
    dustMaterial.opacity = lit * inside * 0.8;
    if (!calm.matches || now < 2000) moveDust(now / 1000);

    if (!calm.matches) lean.lerp(pointer, ease(2.5));
    const reach = journey ? 0.7 * (1 - smooth(travelled)) : sitting ? 0.22 : 0.9;
    camera.position.set(at.position.x + lean.x * reach, at.position.y + lean.y * reach * 0.4, at.position.z);
    camera.lookAt(at.target.x + (sitting ? lean.x * 2.4 : 0), at.target.y + (sitting ? lean.y * 1.2 : 0), at.target.z);
    renderer.render(scene, camera);
  }

  resize();
  if (!journey) {
    place('overview');
    at.position.copy(goal.position).add(new THREE.Vector3(0, 0.6, 5));
    at.target.copy(goal.target);
    look();
  }
  requestAnimationFrame(frame);

  return {
    showFilm,
    paintSeats,
    look,
    travel(amount) { progress = amount; },
    dim() { dimmed = true; },
    close() {
      closed = true;
      sizes.disconnect();
      visibility.disconnect();
      surface.removeEventListener('pointermove', onMove);
      scene.traverse((item) => { item.geometry?.dispose(); item.material?.dispose(); });
      film.close();
      glow.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
