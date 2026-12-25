// Tessera robot: a rendered 3D mascot for the AI-agent sections.
// Two short silent clips: "idle" loops, "wave" plays once on hover, click, tap or Enter.
// Clips load only when a [data-robot] element is near the screen. Without them, or with reduced motion, the still image stays.
const clips = false; // set to true once brand/mascot-idle and brand/mascot-wave are in place
const still = !clips || matchMedia('(prefers-reduced-motion: reduce)').matches;

const clip = (name, loop) => {
  const v = document.createElement('video');
  v.muted = true; v.defaultMuted = true; v.playsInline = true; v.loop = loop; v.preload = 'auto'; v.tabIndex = -1;
  v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.setAttribute('aria-hidden', 'true'); v.disablePictureInPicture = true;
  for (const [ext, type] of [['webm', 'video/webm; codecs="vp9"'], ['mp4', 'video/mp4']]) {
    const s = document.createElement('source'); s.src = `brand/mascot-${name}.${ext}`; s.type = type; v.appendChild(s);
  }
  return v;
};

for (const host of document.querySelectorAll('[data-robot]')) {
  const img = new Image(960, 640); img.src = 'brand/mascot.webp'; img.alt = 'The Tessera robot'; img.className = 'robot-poster'; host.appendChild(img);
  if (still) { host.removeAttribute('title'); host.style.cursor = 'default'; continue; }
  host.tabIndex = 0; host.setAttribute('role', 'button'); host.setAttribute('aria-label', 'Tessera robot: press to make it wave');

  let idle, wave, seen = false, last = -9999;
  const play = (v) => v.play().catch(() => {});
  const mount = () => {
    idle = clip('idle', true); wave = clip('wave', false); host.append(idle, wave);
    idle.addEventListener('playing', () => host.classList.add('robot-live'), { once: true });
    wave.addEventListener('playing', () => host.classList.add('robot-wave'));
    // the wave ends on the first idle frame, so the loop restarts from there
    wave.addEventListener('ended', () => { idle.currentTime = 0; play(idle); host.classList.remove('robot-wave'); });
  };
  const greet = () => {
    if (!wave || !wave.paused || performance.now() - last < 1200) return;
    last = performance.now(); wave.currentTime = 0; play(wave);
  };
  host.addEventListener('click', greet);
  host.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') greet(); });
  host.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); greet(); } });

  new IntersectionObserver((es) => {
    seen = es[es.length - 1].isIntersecting;
    if (seen && !idle) mount();
    if (!idle) return;
    if (seen) play(idle); else { idle.pause(); wave.pause(); host.classList.remove('robot-wave'); }
  }, { rootMargin: '150px' }).observe(host);
}
