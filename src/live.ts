// Real-time minigames played on a canvas overlay.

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
