// Tessera motion: vault orbit, layered stack and Gate ring. Plain SVG/CSS, no libraries.
// Animations pause off screen and stay still for people who ask for reduced motion.
(() => {
  const NS = 'http://www.w3.org/2000/svg';
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const C = { acc: '#d9774b', gold: '#e2b25a', em: '#2fae86', ink: '#f3ede4', ink2: '#b3a99c', line: '#3a332c' };
  const el = (tag, attrs = {}, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; };
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // Run a frame loop only while the element is visible.
  const loop = (node, frame) => {
    if (still) { frame(0); return; }
    let on = false, raf = 0, t0 = performance.now();
    const tick = (t) => { frame((t - t0) / 1000); if (on) raf = requestAnimationFrame(tick); };
    new IntersectionObserver(([e]) => { const v = e.isIntersecting; if (v && !on) { on = true; raf = requestAnimationFrame(tick); } else if (!v) { on = false; cancelAnimationFrame(raf); } }).observe(node);
    frame(0);
  };

  // 1. Vault orbit: a glowing core, a tilted orbit with ticks, guards travelling around it.
  document.querySelectorAll('[data-orbit]').forEach((host) => {
    const W = 640, H = 440, cx = 320, cy = 250, rx = 268, ry = 140;
    const s = el('svg', { viewBox: `0 50 ${W} ${H - 40}`, class: 'mo-orbit', role: 'img', 'aria-label': 'A Tessera vault at the centre, with its guards around it: post-quantum keys, the agent Gate, the Sentinel and guardians.' }, host);
    const d = el('defs', {}, s);
    const g1 = el('radialGradient', { id: 'moGlow' }, d);
    el('stop', { offset: '0', 'stop-color': C.acc, 'stop-opacity': '.55' }, g1); el('stop', { offset: '.45', 'stop-color': C.acc, 'stop-opacity': '.16' }, g1); el('stop', { offset: '1', 'stop-color': C.acc, 'stop-opacity': '0' }, g1);
    const g2 = el('radialGradient', { id: 'moCore', cx: '.4', cy: '.35' }, d);
    el('stop', { offset: '0', 'stop-color': '#2a1a12' }, g2); el('stop', { offset: '1', 'stop-color': '#0b0a09' }, g2);
    el('ellipse', { cx, cy, rx: 230, ry: 150, fill: 'url(#moGlow)' }, s);
    // faint inner orbit and the main orbit with moving ticks
    el('ellipse', { cx, cy, rx: rx * 0.55, ry: ry * 0.55, fill: 'none', stroke: C.line, 'stroke-dasharray': '2 6' }, s);
    el('ellipse', { cx, cy, rx, ry, fill: 'none', stroke: '#4a423a', 'stroke-width': 1.2 }, s);
    const ticks = el('ellipse', { cx, cy, rx, ry, fill: 'none', stroke: C.ink2, 'stroke-width': 6, 'stroke-dasharray': '1.2 26', opacity: '.55' }, s);
    const links = el('g', {}, s), sats = el('g', {}, s);
    // core
    el('circle', { cx, cy, r: 46, fill: 'none', stroke: C.acc, 'stroke-opacity': '.35' }, s);
    el('circle', { cx, cy, r: 30, fill: 'url(#moCore)', stroke: C.acc, 'stroke-width': 2.5 }, s);
    const ringA = el('ellipse', { cx, cy, rx: 44, ry: 14, fill: 'none', stroke: C.acc, 'stroke-width': 1.6 }, s);
    const ringB = el('ellipse', { cx, cy, rx: 40, ry: 12, fill: 'none', stroke: C.gold, 'stroke-width': 1, 'stroke-opacity': '.8' }, s);
    const pill = el('g', {}, s);
    el('rect', { x: cx - 64, y: cy + 46, width: 128, height: 30, rx: 15, fill: '#16130f', stroke: '#5a3a2a' }, pill);
    const pt = el('text', { x: cx, y: cy + 66, 'text-anchor': 'middle', fill: C.ink, 'font-size': 14, 'font-weight': 700, 'font-family': 'Archivo,system-ui,sans-serif' }, pill); pt.textContent = 'Tessera Vault';
    const guards = [
      { n: '1024', t: 'one-time PQ keys', c: C.em, kind: 'globe', a: -1.57 },
      { n: 'Gate', t: 'AI agent leash', c: C.acc, kind: 'poly', a: 0.25 },
      { n: 'Sentinel', t: 'freeze switch', c: C.gold, kind: 'globe', a: 2.9 },
      { n: '2 of 3', t: 'guardian recovery', c: C.em, kind: 'poly', a: 1.55 },
    ].map((g) => {
      const line = el('line', { stroke: g.c, 'stroke-opacity': '.55', 'stroke-width': 1.2 }, links);
      const pulse = el('circle', { r: 3, fill: g.c }, links);
      const grp = el('g', {}, sats);
      if (g.kind === 'globe') { [16, 11, 6].forEach((r) => el('ellipse', { rx: r, ry: r * 0.62, fill: 'none', stroke: g.c, 'stroke-opacity': '.8', 'stroke-dasharray': '2 3' }, grp)); el('ellipse', { rx: 6, ry: 16, fill: 'none', stroke: g.c, 'stroke-opacity': '.5', 'stroke-dasharray': '2 3' }, grp); }
      else { el('polygon', { points: '0,-15 14,-5 9,13 -9,13 -14,-5', fill: 'none', stroke: g.c, 'stroke-opacity': '.85', 'stroke-dasharray': '3 3' }, grp); el('polygon', { points: '0,-7 7,-2 4,6 -4,6 -7,-2', fill: 'none', stroke: g.c, 'stroke-opacity': '.6' }, grp); }
      el('circle', { r: 2.6, fill: g.c }, grp);
      const lab = el('g', {}, sats);
      const a = el('text', { 'text-anchor': 'middle', fill: C.ink, 'font-size': 15, 'font-weight': 700, 'font-family': 'Archivo,system-ui,sans-serif' }, lab); a.textContent = g.n;
      const b = el('text', { 'text-anchor': 'middle', y: 16, fill: C.ink2, 'font-size': 11.5, 'font-family': 'Archivo,system-ui,sans-serif' }, lab); b.textContent = g.t;
      return { ...g, line, pulse, grp, lab };
    });
    loop(host, (t) => {
      ticks.setAttribute('stroke-dashoffset', String(-t * 14));
      ringA.setAttribute('transform', `rotate(${-24 + t * 40} ${cx} ${cy})`);
      ringB.setAttribute('transform', `rotate(${50 - t * 26} ${cx} ${cy})`);
      guards.forEach((g, i) => {
        const ang = g.a + t * 0.12, x = cx + rx * Math.cos(ang), y = cy + ry * Math.sin(ang);
        const k = 0.82 + 0.18 * ((Math.sin(ang) + 1) / 2); // nearer the front, a little bigger
        g.grp.setAttribute('transform', `translate(${x} ${y}) scale(${k})`);
        g.lab.setAttribute('transform', `translate(${x} ${y - 34 * k})`);
        g.line.setAttribute('x1', cx); g.line.setAttribute('y1', cy); g.line.setAttribute('x2', x); g.line.setAttribute('y2', y);
        const p = ((t * 0.45 + i * 0.27) % 1);
        g.pulse.setAttribute('cx', cx + (x - cx) * p); g.pulse.setAttribute('cy', cy + (y - cy) * p);
        g.pulse.setAttribute('opacity', String(Math.sin(p * Math.PI)));
      });
    });
  });

  // 2. Layers: isometric plates that open up when scrolled into view; the active layer glows.
  document.querySelectorAll('[data-layers]').forEach((host) => {
    const items = JSON.parse(host.dataset.layers);
    const stack = document.createElement('div'); stack.className = 'mo-stack';
    stack.innerHTML = '<div class="mo-floor"></div>' + items.map((it, i) => `<div class="mo-plate" style="--i:${i}"><span class="mo-no">0${i + 1}</span><span class="mo-name">${esc(it.name)}</span><i></i><i></i><i></i></div>`).join('');
    const list = document.createElement('ol'); list.className = 'mo-list';
    list.innerHTML = items.map((it, i) => `<li data-i="${i}"><span class="pill">${esc(it.tag)}</span><b>${esc(it.name)}</b><p>${esc(it.text)}</p></li>`).join('');
    host.append(stack, list);
    const plates = [...stack.querySelectorAll('.mo-plate')], rows = [...list.children];
    let cur = 0, timer = 0;
    const set = (i) => { cur = i; plates.forEach((p, k) => p.classList.toggle('on', k === i)); rows.forEach((r, k) => r.classList.toggle('on', k === i)); };
    rows.forEach((r, i) => { r.onmouseenter = () => { set(i); clearInterval(timer); }; r.onclick = () => set(i); });
    set(0);
    new IntersectionObserver(([e]) => {
      host.classList.toggle('open', e.isIntersecting || still);
      clearInterval(timer);
      if (e.isIntersecting && !still) timer = setInterval(() => set((cur + 1) % items.length), 2600);
    }, { threshold: 0.35 }).observe(host);
  });

  // 3. Gate ring: guards travel round the Gate; the one at the front is explained below.
  document.querySelectorAll('[data-ring]').forEach((host) => {
    const items = JSON.parse(host.dataset.ring);
    const W = 640, H = 360, cx = 320, cy = 175, rx = 250, ry = 130;
    host.classList.add('mo-ring');
    const s = el('svg', { viewBox: `0 0 ${W} ${H}`, 'aria-hidden': 'true' });
    host.appendChild(s);
    const d = el('defs', {}, s); const g = el('radialGradient', { id: 'moRing' }, d);
    el('stop', { offset: '0', 'stop-color': C.acc, 'stop-opacity': '.35' }, g); el('stop', { offset: '1', 'stop-color': C.acc, 'stop-opacity': '0' }, g);
    el('ellipse', { cx, cy, rx: 200, ry: 120, fill: 'url(#moRing)' }, s);
    const path = el('ellipse', { cx, cy, rx, ry, fill: 'none', stroke: '#4a423a', 'stroke-dasharray': '2 6' }, s);
    const lines = items.map(() => el('line', { stroke: '#5a3a2a', 'stroke-width': 1 }, s));
    const core = document.createElement('div'); core.className = 'mo-core';
    core.innerHTML = `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M12 2l8 4v6c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10V6z" fill="none" stroke="${C.acc}" stroke-width="2"/></svg><b>Gate</b><span>Live</span>`;
    host.appendChild(core);
    const chips = items.map((it) => { const c = document.createElement('div'); c.className = 'mo-chip'; c.textContent = it.name; host.appendChild(c); return c; });
    const cap = document.createElement('div'); cap.className = 'mo-cap'; cap.setAttribute('aria-live', 'polite'); host.appendChild(cap);
    let shown = -1;
    loop(host, (t) => {
      const bw = host.clientWidth, sc = bw / W;
      let front = 0, best = -9;
      items.forEach((it, i) => {
        const ang = (i / items.length) * Math.PI * 2 + t * 0.18 - Math.PI / 2;
        const x = cx + rx * Math.cos(ang), y = cy + ry * Math.sin(ang);
        lines[i].setAttribute('x1', cx); lines[i].setAttribute('y1', cy); lines[i].setAttribute('x2', x); lines[i].setAttribute('y2', y);
        const depth = Math.sin(ang);
        chips[i].style.transform = `translate(-50%,-50%) translate(${x * sc}px,${y * sc}px) scale(${Math.min(1, sc * 1.25) * (0.86 + 0.14 * (depth + 1) / 2)})`;
        chips[i].style.opacity = String(0.55 + 0.45 * (depth + 1) / 2);
        if (depth > best) { best = depth; front = i; }
      });
      if (front !== shown) {
        shown = front; chips.forEach((c, k) => c.classList.toggle('on', k === front));
        cap.innerHTML = `<b>${esc(items[front].name)}</b><span>${esc(items[front].text)}</span>`;
      }
      core.style.transform = `translate(-50%,-50%) translate(${cx * sc}px,${cy * sc}px) scale(${Math.min(1, sc * 1.25)})`;
    });
  });
})();
