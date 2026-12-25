// Tessera robot: a small 3D mascot for the AI-agent sections.
// Loads three.js only when a [data-robot] element scrolls into view. Eyes and head follow the pointer;
// a click or tap makes it jump and wave. Still image if WebGL is missing or reduced motion is asked for.
const hosts = [...document.querySelectorAll('[data-robot]')];
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const poster = (h) => { if (!h.querySelector('img')) { const i = new Image(); i.src = 'brand/robot.png'; i.alt = 'The Tessera robot'; i.className = 'robot-poster'; h.appendChild(i); } };
hosts.forEach(poster);

const pointer = { x: 0, y: 0 };
addEventListener('pointermove', (e) => { pointer.x = e.clientX / innerWidth * 2 - 1; pointer.y = e.clientY / innerHeight * 2 - 1; }, { passive: true });

let THREE;
const io = new IntersectionObserver(async (entries) => {
  for (const e of entries) {
    if (!e.isIntersecting || e.target._robot) continue;
    e.target._robot = true;
    try { THREE = THREE || await import('./vendor/three.module.min.js'); mount(e.target); } catch (err) { /* keep the poster */ }
  }
}, { rootMargin: '200px' });
hosts.forEach((h) => io.observe(h));

function mount(host) {
  const canvas = document.createElement('canvas');
  let R;
  try { R = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); } catch { return; }
  R.setPixelRatio(Math.min(devicePixelRatio, 2)); R.outputColorSpace = THREE.SRGBColorSpace; R.toneMapping = THREE.ACESFilmicToneMapping;
  R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
  host.appendChild(canvas);
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  cam.position.set(0.6, 2.3, 9.2);
  scene.add(new THREE.HemisphereLight('#fff1e0', '#2a1d14', 0.9));
  const key = new THREE.DirectionalLight('#ffe7cc', 2.2); key.position.set(3, 6, 5); key.castShadow = true; key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -3, right: 3, top: 4, bottom: -1 }); scene.add(key);
  const rim = new THREE.DirectionalLight('#7fb0ff', 1.1); rim.position.set(-5, 4, -4); scene.add(rim);

  const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.55, metalness: 0.05, ...o });
  const add = (mesh, p, parent) => { mesh.castShadow = true; if (p) mesh.position.set(...p); parent.add(mesh); return mesh; };
  const box = (w, h, d, m, p, parent) => add(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m), p, parent);
  const cyl = (r, h, m, p, rot, parent) => { const c = add(new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 24), m), p, parent); if (rot) c.rotation.set(...rot); return c; };
  const sph = (r, m, p, parent) => add(new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), m), p, parent);

  const green = M('#3fbf3f', { roughness: 0.45 }), dgreen = M('#1f6b2a'), red = M('#e8573a', { roughness: 0.4 }), white = M('#f3efe6'), black = M('#141414');
  const navy = M('#2a2457', { roughness: 0.4, metalness: 0.2 }), cream = M('#e6dcc4', { roughness: 0.6 }), brass = M('#b8893a', { metalness: 0.8, roughness: 0.3 }), dark = M('#2b2b2b', { roughness: 0.8 });

  const bot = new THREE.Group(); scene.add(bot);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(2.2, 48), new THREE.ShadowMaterial({ opacity: 0.35 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const wheels = [];
  for (const sx of [-0.55, 0.55]) {
    const tr = new THREE.Group(); tr.position.set(sx, 0.42, 0); bot.add(tr);
    box(0.42, 0.62, 1.25, dark, [0, 0, 0], tr); box(0.46, 0.3, 1.0, cream, [0, 0.24, 0], tr); box(0.47, 0.18, 0.4, green, [0, 0.3, 0.25], tr);
    for (const z of [-0.38, 0, 0.38]) wheels.push(cyl(0.22, 0.48, brass, [0, -0.08, z], [0, 0, Math.PI / 2], tr));
  }
  box(0.72, 0.4, 0.5, dark, [0, 0.92, 0], bot);
  const body = new THREE.Group(); body.position.y = 1.05; bot.add(body);
  box(1.05, 0.95, 0.8, navy, [0, 0.5, 0], body); box(0.5, 0.14, 0.05, cream, [0, 0.16, 0.41], body);
  const chest = ['#d9774b', '#e2b25a', '#3a332c', '#3a332c', '#2fae86', '#d9774b', '#e2b25a', '#3a332c', '#e2b25a']
    .map((c, i) => box(0.1, 0.1, 0.03, M(c, { emissive: c, emissiveIntensity: 0.15 }), [(i % 3 - 1) * 0.12, 0.62 - Math.floor(i / 3) * 0.12, 0.41], body));
  const arms = [];
  for (const s of [-1, 1]) {
    const sh = new THREE.Group(); sh.position.set(s * 0.66, 0.82, 0); body.add(sh);
    sph(0.17, cream, [0, 0, 0], sh); cyl(0.12, 0.42, cream, [0, -0.26, 0], null, sh); box(0.2, 0.16, 0.2, green, [s * 0.02, -0.2, 0.1], sh);
    const el = new THREE.Group(); el.position.y = -0.5; sh.add(el); sph(0.11, dark, [0, 0, 0], el); cyl(0.11, 0.36, cream, [0, -0.22, 0], null, el);
    const hand = new THREE.Group(); hand.position.y = -0.46; el.add(hand); box(0.2, 0.16, 0.14, cream, [0, 0, 0], hand);
    for (let f = 0; f < 3; f++) sph(0.045, green, [(f - 1) * 0.07, -0.12, 0], hand);
    arms.push({ sh, el, s });
  }
  const head = new THREE.Group(); head.position.y = 1.0; body.add(head);
  box(1.5, 1.05, 1.05, green, [0, 0.55, 0], head);
  box(0.45, 0.18, 0.95, green, [-0.42, 1.15, 0], head); box(0.45, 0.18, 0.95, green, [0.42, 1.15, 0], head);
  box(0.2, 0.18, 0.02, dgreen, [-0.35, 0.92, 0.53], head); box(0.22, 0.12, 0.02, dgreen, [0.5, 0.88, 0.53], head); box(0.9, 0.07, 0.02, dgreen, [0, 0.2, 0.53], head);
  const pupils = [];
  for (const s of [-1, 1]) {
    box(0.5, 0.38, 0.06, red, [s * 0.33, 0.56, 0.56], head);
    box(0.36, 0.28, 0.03, white, [s * 0.33, 0.56, 0.595], head);
    pupils.push({ m: box(0.16, 0.28, 0.03, black, [s * 0.33 + 0.1, 0.56, 0.6], head), cx: s * 0.33 });
  }
  box(0.18, 0.07, 0.06, red, [0, 0.6, 0.56], head); box(0.2, 0.07, 0.06, red, [-0.65, 0.6, 0.5], head); box(0.2, 0.07, 0.06, red, [0.65, 0.6, 0.5], head);
  cyl(0.17, 0.08, brass, [-0.78, 0.55, 0], [0, 0, Math.PI / 2], head);
  const ant = new THREE.Group(); ant.position.set(0.35, 1.24, -0.1); head.add(ant);
  cyl(0.025, 0.45, brass, [0, 0.22, 0], null, ant);
  const bulb = sph(0.08, M('#3fbf3f', { emissive: '#3fbf3f', emissiveIntensity: 0.4 }), [0, 0.48, 0], ant);

  // a Tessera tile that floats beside it
  const tile = new THREE.Group(); tile.position.set(1.7, 2.3, 0.3); scene.add(tile);
  box(0.62, 0.16, 0.62, M('#e2b25a', { metalness: 0.6, roughness: 0.3, emissive: '#e2b25a', emissiveIntensity: 0.25 }), [0, 0, 0], tile);
  ['#d9774b', '#e2b25a', '#3a332c', '#3a332c', '#2fae86', '#d9774b', '#e2b25a', '#3a332c', '#e2b25a']
    .forEach((c, i) => box(0.15, 0.03, 0.15, M(c), [(i % 3 - 1) * 0.18, 0.09, (Math.floor(i / 3) - 1) * 0.18], tile));
  const glow = new THREE.PointLight('#ffc36b', 3, 4, 1.6); tile.add(glow);

  let joy = -9;
  host.addEventListener('click', () => { joy = performance.now() / 1000; });
  host.addEventListener('pointerenter', () => { if (performance.now() / 1000 - joy > 2.5) joy = performance.now() / 1000; });

  const size = () => { const w = host.clientWidth, h = host.clientHeight; R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); cam.lookAt(0.35, 1.75, 0); };
  new ResizeObserver(size).observe(host); size();

  const frame = (t) => {
    const j = t - joy, hop = j > 0 && j < 1.3 ? Math.abs(Math.sin(j * Math.PI * 1.55)) * 0.45 * (1 - j / 1.3) : 0;
    const cheer = j > 0 && j < 2.2 ? Math.sin(Math.PI * Math.min(1, j / 2.2)) : 0;
    bot.position.y = hop + Math.sin(t * 2) * 0.02;
    bot.rotation.y = -0.25 + pointer.x * 0.35 + Math.sin(t * 0.5) * 0.05;
    head.rotation.y = pointer.x * 0.25; head.rotation.x = pointer.y * 0.18; head.rotation.z = Math.sin(t * 0.9) * 0.04;
    pupils.forEach((p) => { p.m.position.x = p.cx + THREE.MathUtils.clamp(pointer.x * 0.12, -0.1, 0.1); p.m.position.y = 0.56 - pointer.y * 0.04; });
    const blink = (t % 4.2) < 0.12; pupils.forEach((p) => { p.m.scale.y = blink ? 0.15 : 1; });
    arms.forEach((a) => {
      const idle = Math.sin(t * 1.6 + (a.s > 0 ? Math.PI : 0)) * 0.08;
      a.sh.rotation.set(idle - cheer * 0.2, 0, a.s * (0.12 + cheer * 2.4));
      a.el.rotation.set(-cheer * 0.4, 0, a.s > 0 && cheer > 0.3 ? Math.sin(t * 14) * 0.45 : 0);
    });
    wheels.forEach((w) => { w.rotation.x = Math.sin(t * 1.2) * 0.3; });
    ant.rotation.z = Math.sin(t * 6) * (0.08 + cheer * 0.2);
    bulb.material.emissiveIntensity = 0.4 + 0.5 * (0.5 + 0.5 * Math.sin(t * 4));
    chest.forEach((c, i) => { c.material.emissiveIntensity = 0.15 + cheer * (0.5 + 0.5 * Math.sin(t * 10 + i)); });
    tile.position.y = 2.3 + Math.sin(t * 1.4) * 0.12; tile.rotation.set(0.5, t * 0.6, 0.15);
    glow.intensity = 3 + cheer * 6;
    R.render(scene, cam);
  };
  if (still) { frame(0.4); return; }
  let on = false, raf = 0;
  const loop = (ms) => { frame(ms / 1000); if (on) raf = requestAnimationFrame(loop); };
  new IntersectionObserver(([e]) => { if (e.isIntersecting && !on) { on = true; raf = requestAnimationFrame(loop); } else if (!e.isIntersecting) { on = false; cancelAnimationFrame(raf); } }).observe(host);
  host.classList.add('robot-live');
}
