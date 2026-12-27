// Projects a film inside the 3D hall. The layers live on the graphics card, so nothing is copied for each frame.
import * as THREE from '/vendor/three.module.js';
import { drawFilm, layerPositions, loadFilm } from './films.js';
import { calm } from './lib.js';

const [WIDTH, HEIGHT] = [1600, 900];
const ROLL = 0.6;
const cover = 'varying vec2 spot; void main(){ spot = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';

function averageColour(layers) {
  const pen = Object.assign(document.createElement('canvas'), { width: 16, height: 9 }).getContext('2d', { willReadFrequently: true });
  drawFilm(pen, layers, 40);
  const { data } = pen.getImageData(0, 0, 16, 9);
  const sum = [0, 0, 0];
  for (let i = 0; i < data.length; i++) if (i % 4 < 3) sum[i % 4] += data[i] / 144;
  return `rgb(${sum.map(Math.round).join()})`;
}

export function createFilmScreen(renderer) {
  const target = new THREE.WebGLRenderTarget(1440, 810, { type: THREE.HalfFloatType, depthBuffer: false });
  // Measured like the drawings: from the top left, 1600 by 900.
  const camera = new THREE.OrthographicCamera(0, WIDTH, 0, HEIGHT, -1, 1);
  const quad = new THREE.PlaneGeometry(WIDTH, HEIGHT).translate(WIDTH / 2, HEIGHT / 2, 0);
  const finish = new THREE.ShaderMaterial({
    transparent: true, depthTest: false, side: THREE.DoubleSide, uniforms: { t: { value: 0 } }, vertexShader: cover,
    fragmentShader: `uniform float t; varying vec2 spot;
      void main(){
        float grain = fract(sin(dot(floor(spot * vec2(1440.0, 810.0)) + t, vec2(12.9898, 78.233))) * 43758.5453);
        float edge = smoothstep(0.3, 0.95, length((spot - 0.5) * vec2(1.25, 1.0)));
        gl_FragColor = vec4(vec3(0.0), edge * 0.62 + grain * 0.13);
      }`,
  });

  function build(layers) {
    const scene = new THREE.Scene();
    const parts = layers.map((layer, order) => {
      const map = new THREE.CanvasTexture(layer.picture);
      Object.assign(map, { colorSpace: THREE.SRGBColorSpace, premultiplyAlpha: true, generateMipmaps: false, minFilter: THREE.LinearFilter });
      const meshes = layerPositions(layer, 40).map(() => {
        const mesh = new THREE.Mesh(quad, new THREE.ShaderMaterial({
          transparent: true, depthTest: false, side: THREE.DoubleSide,
          blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
          uniforms: { map: { value: map }, alpha: { value: 1 } }, vertexShader: cover,
          fragmentShader: 'uniform sampler2D map; uniform float alpha; varying vec2 spot; void main(){ gl_FragColor = texture2D(map, vec2(spot.x, 1.0 - spot.y)) * alpha; }',
        }));
        Object.assign(mesh, { matrixAutoUpdate: false, frustumCulled: false, renderOrder: order });
        scene.add(mesh);
        return mesh;
      });
      return { layer, map, meshes };
    });
    const top = new THREE.Mesh(quad, finish);
    top.renderOrder = parts.length;
    top.frustumCulled = false;
    scene.add(top);
    return {
      parts,
      scene,
      close() { parts.forEach(({ map, meshes }) => { map.dispose(); meshes.forEach(({ material }) => material.dispose()); }); },
    };
  }

  // Draws a film into the target, moved down by some part of its height.
  function project(film, t, shift) {
    film.parts.forEach(({ layer, meshes }) => layerPositions(layer, t).forEach(({ at, alpha }, i) => {
      meshes[i].visible = alpha > 0;
      meshes[i].material.uniforms.alpha.value = alpha;
      meshes[i].matrix.set(at.a, at.c, 0, at.e, at.b, at.d, 0, at.f, 0, 0, 1, 0, 0, 0, 0, 1);
    }));
    target.viewport.set(0, -Math.round(shift * target.height), target.width, target.height);
    renderer.setRenderTarget(target);
    renderer.render(film.scene, camera);
  }

  let film;
  let old;
  let changedAt = 0;
  let wanted = 0;
  let lastFrame = -1;
  let closed = false;

  return {
    texture: target.texture,

    // Resolves to the film's average colour once it is on screen.
    async show(movie) {
      const turn = ++wanted;
      const layers = await loadFilm(movie, 0.9);
      if (turn !== wanted || closed) return undefined;
      const next = build(layers);
      // One picture a frame, so loading a film never causes a stutter.
      for (const { map } of next.parts) {
        renderer.initTexture(map);
        await new Promise(requestAnimationFrame);
        if (turn !== wanted || closed) { next.close(); return undefined; }
      }
      old?.close();
      old = film;
      film = next;
      changedAt = performance.now() / 1000;
      lastFrame = -1;
      return averageColour(layers);
    },

    draw(now) {
      const seconds = now / 1000;
      const frame = Math.floor(seconds * 24);
      const rolling = old && !calm.matches && seconds - changedAt < ROLL;
      if (!film || (!rolling && (frame === lastFrame || (calm.matches && lastFrame > 0)))) return;
      lastFrame = frame;
      finish.uniforms.t.value = frame % 97;
      const tone = renderer.toneMapping;
      const clear = renderer.autoClear;
      renderer.toneMapping = THREE.NoToneMapping;
      renderer.autoClear = false;
      renderer.setRenderTarget(target);
      renderer.clear();
      if (rolling) {
        // The picture slips upwards like a frame in the projector gate.
        const k = (1 - (1 - Math.max(seconds - changedAt, 0) / ROLL) ** 3) * 1.06;
        project(old, seconds + 40, -k);
        project(film, seconds + 40, 1.06 - k);
      } else {
        old?.close();
        old = undefined;
        project(film, seconds + 40, 0);
      }
      renderer.setRenderTarget(null);
      renderer.toneMapping = tone;
      renderer.autoClear = clear;
    },

    close() {
      closed = true;
      film?.close();
      old?.close();
      finish.dispose();
      quad.dispose();
      target.dispose();
    },
  };
}
