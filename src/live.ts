// Real-time minigames played on a canvas overlay.

const COLORS = ['#f1f5f9', '#ef4444', '#38bdf8', '#facc15', '#22c55e', '#f97316', '#a78bfa', '#f472b6'];
const W = 900, H = 560;

export function trackPoint(u: number): [number, number] {
  const a = u * Math.PI * 2;
  const r = 1 + 0.14 * Math.sin(3 * a) - 0.08 * Math.cos(2 * a);
  return [W / 2 + Math.cos(a) * 310 * r, H / 2 + Math.sin(a) * 175 * r];
}
const HALF = 52;
const SAMPLES = Array.from({ length: 240 }, (_, i) => trackPoint(i / 240));

function nearest(x: number, y: number) {
  let best = 0, d = Infinity;
  for (let i = 0; i < SAMPLES.length; i++) {
    const [sx, sy] = SAMPLES[i];
    const dd = (sx - x) ** 2 + (sy - y) ** 2;
    if (dd < d) { d = dd; best = i; }
  }
  return { i: best, d: Math.sqrt(d) };
}

function drawTrack(c: CanvasRenderingContext2D) {
  c.fillStyle = '#0f141d'; c.fillRect(0, 0, W, H);
  const trace = () => { c.beginPath(); SAMPLES.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); };
  c.lineJoin = 'round';
  trace(); c.lineWidth = HALF * 2 + 14; c.strokeStyle = '#e5383b'; c.stroke();
  c.setLineDash([20, 20]); c.strokeStyle = '#0b0e13'; c.stroke(); c.setLineDash([]);
  trace(); c.lineWidth = HALF * 2; c.strokeStyle = '#3b4556'; c.stroke();
  trace(); c.setLineDash([12, 16]); c.lineWidth = 2; c.strokeStyle = 'rgba(255,255,255,.2)'; c.stroke(); c.setLineDash([]);
  const [sx, sy] = SAMPLES[0];
  for (let i = 0; i < 10; i++) for (let j = 0; j < 2; j++) {
    c.fillStyle = (i + j) % 2 ? '#fff' : '#111';
    c.fillRect(sx - HALF + i * (HALF / 5), sy - 10 + j * 10, HALF / 5, 10);
  }
}

function drawCar(c: CanvasRenderingContext2D, x: number, y: number, ang: number, color: string, scale = 1.3) {
  c.save(); c.translate(x, y); c.rotate(ang); c.scale(scale, scale);
  c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(-11, -5, 24, 14);
  c.fillStyle = color; c.beginPath(); c.roundRect(-12, -7, 24, 14, 4); c.fill();
  c.fillStyle = '#1e3a8a'; c.fillRect(-12, -2, 24, 4);
  c.fillStyle = '#0f172a'; c.fillRect(0, -5, 5, 10);
  c.fillStyle = '#22d3ee'; c.fillRect(9, -2, 3, 4);
  c.restore();
}

interface Shell { root: HTMLElement; canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; hud: HTMLElement; foot: HTMLElement; close: () => void }

function shell(title: string, help: string): Shell {
  const root = document.createElement('div');
  root.className = 'overlay live';
  root.innerHTML = `<div class="live-box" role="dialog" aria-modal="true" aria-label="${title}">
    <div class="row"><h2>${title}</h2><div class="live-hud"></div></div>
    <p class="muted">${help}</p>
    <canvas width="${W}" height="${H}"></canvas>
    <div class="live-foot"></div></div>`;
  document.body.appendChild(root);
  const canvas = root.querySelector('canvas')!;
  return { root, canvas, ctx: canvas.getContext('2d')!, hud: root.querySelector('.live-hud')!, foot: root.querySelector('.live-foot')!, close: () => root.remove() };
}

function button(label: string, cls: string, fn: () => void) {
  const b = document.createElement('button');
  b.className = cls; b.textContent = label; b.onclick = fn;
  return b;
}

type Issue = 'crash' | 'battery' | 'signal';
const ISSUE: Record<Issue, { label: string; color: string; icon: string }> = {
  crash: { label: 'Crash! Swap spare', color: '#ef4444', icon: '!' },
  battery: { label: 'Low battery', color: '#facc15', icon: '⚡' },
  signal: { label: 'Signal drop', color: '#38bdf8', icon: '~' },
};

export function playShift(opts: { cars: number; crashRate: number; spares: number; onDone: (perf: number | null) => void }) {
  const sh = shell('Live pit shift', 'Click or tap each problem on the track before its timer runs out. Crashes need a spare car, which recharges after a few seconds.');
  const DURATION = 20;
  const cars = Array.from({ length: Math.max(2, opts.cars) }, (_, i) => ({ u: i / Math.max(2, opts.cars), v: 0.07 + i * 0.004, issue: null as Issue | null, ttl: 0, x: 0, y: 0 }));
  let t = 0, fixed = 0, missed = 0, combo = 0, best = 0;
  let spares = Math.max(2, opts.spares);
  const maxSpares = spares;
  let recharge = 0;
  let next = 1;
  let running = false, raf = 0, last = 0;
  const pops: { x: number; y: number; text: string; life: number; color: string }[] = [];
  const rate = 0.9 + Math.min(1.2, opts.crashRate * 20);

  const end = (perf: number | null) => { running = false; cancelAnimationFrame(raf); sh.close(); opts.onDone(perf); };

  const frame = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (running) {
      t += dt;
      next -= dt;
      if (next <= 0 && t < DURATION - 1.5) {
        const free = cars.filter((c) => !c.issue);
        if (free.length) {
          const c = free[Math.floor(Math.random() * free.length)];
          const roll = Math.random();
          c.issue = roll < 0.4 ? 'crash' : roll < 0.8 ? 'battery' : 'signal';
          c.ttl = 3;
        }
        next = (0.8 + Math.random() * 0.8) / rate;
      }
      if (spares < maxSpares) { recharge += dt; if (recharge > 1.5) { spares++; recharge = 0; } }
      for (const c of cars) {
        if (c.issue) {
          c.ttl -= dt;
          if (c.ttl <= 0) { c.issue = null; missed++; combo = 0; pops.push({ x: c.x, y: c.y, text: 'Missed', life: 1, color: '#fb7185' }); }
        } else c.u = (c.u + c.v * dt) % 1;
      }
      if (t >= DURATION) {
        running = false;
        const total = fixed + missed;
        const perf = total ? fixed / total : 0.5;
        sh.foot.replaceChildren(button('See results', 'primary big', () => end(perf)));
        const p = document.createElement('p');
        p.textContent = `You handled ${fixed} of ${total} problems. Best streak: ${best}.`;
        sh.foot.prepend(p);
        (sh.foot.querySelector('button') as HTMLButtonElement).focus();
      }
    }
    const c = sh.ctx;
    drawTrack(c);
    cars.forEach((car, i) => {
      const [x, y] = trackPoint(car.u); const [x2, y2] = trackPoint(car.u + 0.004);
      const ang = Math.atan2(y2 - y, x2 - x);
      const lane = ((i % 3) - 1) * 22;
      car.x = x - Math.sin(ang) * lane; car.y = y + Math.cos(ang) * lane;
      drawCar(c, car.x, car.y, car.issue === 'crash' ? ang + 1.2 : ang, COLORS[i % COLORS.length]);
      if (car.issue) {
        const is = ISSUE[car.issue];
        c.strokeStyle = is.color; c.lineWidth = 5;
        c.beginPath(); c.arc(car.x, car.y, 30, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (car.ttl / 3)); c.stroke();
        c.fillStyle = is.color; c.beginPath(); c.arc(car.x, car.y - 44, 14, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#111'; c.font = 'bold 18px system-ui'; c.textAlign = 'center'; c.fillText(is.icon, car.x, car.y - 38);
        c.fillStyle = '#fff'; c.font = '600 13px system-ui'; c.fillText(is.label, car.x, car.y + 48);
      }
    });
    for (const p of pops) { p.life -= dt; c.globalAlpha = Math.max(0, p.life); c.fillStyle = p.color; c.font = 'bold 16px system-ui'; c.textAlign = 'center'; c.fillText(p.text, p.x, p.y - 60 - (1 - p.life) * 30); c.globalAlpha = 1; }
    while (pops.length && pops[0].life <= 0) pops.shift();
    c.textAlign = 'center'; c.fillStyle = 'rgba(255,255,255,.75)'; c.font = '700 22px system-ui';
    c.fillText(running ? `${Math.ceil(DURATION - t)}s` : t >= DURATION ? 'Shift over' : 'Ready?', W / 2, H / 2);
    c.font = '14px system-ui'; c.fillText(`Spare cars ready: ${spares}/${maxSpares}`, W / 2, H / 2 + 26);
    sh.hud.textContent = `Fixed ${fixed} · Missed ${missed} · Streak ${combo}`;
    raf = requestAnimationFrame(frame);
  };

  sh.canvas.addEventListener('pointerdown', (e) => {
    if (!running) return;
    const r = sh.canvas.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * W, y = ((e.clientY - r.top) / r.height) * H;
    let target: (typeof cars)[number] | null = null, bd = 60;
    for (const c of cars) if (c.issue) { const d = Math.hypot(c.x - x, c.y - y); if (d < bd) { bd = d; target = c; } }
    if (!target) return;
    if (target.issue === 'crash') {
      if (spares <= 0) { pops.push({ x: target.x, y: target.y, text: 'No spare ready', life: 0.8, color: '#fbbf24' }); return; }
      spares--;
    }
    target.issue = null; fixed++; combo++; best = Math.max(best, combo);
    pops.push({ x: target.x, y: target.y, text: combo > 2 ? `Streak x${combo}` : 'Fixed', life: 0.8, color: '#34d399' });
  });

  const start = button('Start shift', 'primary big', () => {
    running = true;
    sh.foot.replaceChildren(button('Abandon shift', 'ghost', () => end(null)));
  });
  sh.foot.append(start, button('Skip', 'ghost', () => end(null)));
  start.focus();
  last = performance.now();
  raf = requestAnimationFrame(frame);
}

export function playDemo(opts: { onDone: (r: { laps: number; crashes: number } | null) => void }) {
  const sh = shell('Demo heat', 'Drive with the arrow keys or WASD, or hold the on-screen pedals. Complete as many clean laps as you can in 30 seconds.');
  const DURATION = 30;
  const [sx, sy] = SAMPLES[0];
  const [nx, ny] = SAMPLES[2];
  const car = { x: sx, y: sy, a: Math.atan2(ny - sy, nx - sx), v: 0 };
  const keys = new Set<string>();
  let t = 0, laps = 0, crashes = 0, progress = 0, lastIdx = 0, bump = 0;
  let running = false, raf = 0, last = performance.now();
  const trail: [number, number][] = [];

  const map: Record<string, string> = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' };
  const kd = (e: KeyboardEvent) => { const k = map[e.code]; if (k) { keys.add(k); e.preventDefault(); } };
  const ku = (e: KeyboardEvent) => { const k = map[e.code]; if (k) keys.delete(k); };
  window.addEventListener('keydown', kd); window.addEventListener('keyup', ku);
  const end = (r: { laps: number; crashes: number } | null) => {
    running = false; cancelAnimationFrame(raf);
    window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku);
    sh.close(); opts.onDone(r);
  };

  const pads = document.createElement('div');
  pads.className = 'pads';
  for (const [k, label] of [['left', '◀'], ['up', '▲ Gas'], ['down', '▼ Brake'], ['right', '▶']]) {
    const b = document.createElement('button');
    b.textContent = label; b.setAttribute('aria-label', k);
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); keys.add(k); b.setPointerCapture(e.pointerId); });
    const up = () => keys.delete(k);
    b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('lostpointercapture', up);
    pads.append(b);
  }

  const frame = (now: number) => {
    const dt = Math.min(0.04, (now - last) / 1000); last = now;
    if (running) {
      t += dt;
      if (keys.has('up')) car.v += 260 * dt;
      if (keys.has('down')) car.v -= 380 * dt;
      car.v *= 1 - 0.9 * dt;
      car.v = Math.max(-60, Math.min(330, car.v));
      const steer = (keys.has('left') ? -1 : 0) + (keys.has('right') ? 1 : 0);
      car.a += steer * 3.4 * dt * Math.min(1, Math.abs(car.v) / 80) * Math.sign(car.v || 1);
      car.x += Math.cos(car.a) * car.v * dt; car.y += Math.sin(car.a) * car.v * dt;
      const n = nearest(car.x, car.y);
      bump -= dt;
      if (n.d > HALF - 8) {
        const [px, py] = SAMPLES[n.i];
        const k = (HALF - 8) / n.d;
        car.x = px + (car.x - px) * k; car.y = py + (car.y - py) * k;
        if (bump <= 0 && Math.abs(car.v) > 120) { crashes++; bump = 0.6; }
        car.v *= 0.6;
      }
      let d = n.i - lastIdx;
      if (d > 120) d -= 240; if (d < -120) d += 240;
      progress += d; lastIdx = n.i;
      if (progress >= 240) { laps++; progress -= 240; }
      trail.push([car.x, car.y]); if (trail.length > 40) trail.shift();
      if (t >= DURATION) {
        running = false; keys.clear();
        const p = document.createElement('p');
        p.textContent = `You finished ${laps} lap${laps === 1 ? '' : 's'} with ${crashes} wall hit${crashes === 1 ? '' : 's'}.`;
        const b = button('Collect reward', 'primary big', () => end({ laps, crashes }));
        sh.foot.replaceChildren(p, b); b.focus();
      }
    }
    const c = sh.ctx;
    drawTrack(c);
    c.strokeStyle = 'rgba(56,189,248,.35)'; c.lineWidth = 6; c.beginPath();
    trail.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke();
    drawCar(c, car.x, car.y, car.a, '#f1f5f9', 1.6);
    c.textAlign = 'center'; c.fillStyle = 'rgba(255,255,255,.8)'; c.font = '700 24px system-ui';
    c.fillText(running ? `${Math.ceil(DURATION - t)}s` : t >= DURATION ? 'Checkered flag' : 'Ready?', W / 2, H / 2);
    c.font = '14px system-ui'; c.fillText(`${Math.round(Math.abs(car.v) / 22)} mph`, W / 2, H / 2 + 26);
    sh.hud.textContent = `Laps ${laps} · Wall hits ${crashes}`;
    raf = requestAnimationFrame(frame);
  };
  const start = button('Start demo', 'primary big', () => {
    running = true;
    sh.foot.replaceChildren(pads, button('Quit demo', 'ghost', () => end(null)));
    sh.canvas.focus();
  });
  sh.foot.append(start, button('Cancel', 'ghost', () => end(null)));
  start.focus();
  raf = requestAnimationFrame(frame);
}
