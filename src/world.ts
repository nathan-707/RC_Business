import { EVENT_QUIPS, pick, type Quip } from './sim/chatter';

export const W = 1200, H = 720;
const CAR_COLORS = ['#f8fafc', '#ef4444', '#38bdf8', '#facc15', '#22c55e', '#f97316', '#a78bfa', '#f472b6'];
const SHIRTS = ['#ef4444', '#3b82f6', '#22c55e', '#eab308', '#a855f7', '#f97316', '#14b8a6', '#ec4899', '#64748b'];
const SKINS = ['#f1c7a5', '#e0ac86', '#c68c64', '#8d5a3b', '#5c3a24'];

export interface Look {
  floor: string; wall: string; track: string; curb: string; curb2: string; light: string;
  kind: 'gym' | 'turf' | 'community' | 'barn' | 'hall' | 'food' | 'office' | 'lot' | 'brewery' | 'arena' | 'lounge' | 'city';
  title: string;
}

export const LOOKS: Record<string, Look> = {
  sportsplex: { floor: '#c89b62', wall: '#1e3a5f', track: '#2f4f7a', curb: '#f8fafc', curb2: '#1d4ed8', light: '#bfdbfe', kind: 'gym', title: 'Bluegrass Sportsplex' },
  turf: { floor: '#2f7d3a', wall: '#14532d', track: '#3f3f46', curb: '#facc15', curb2: '#18181b', light: '#dcfce7', kind: 'turf', title: 'Sportsplex Turf' },
  community: { floor: '#d6b98c', wall: '#166534', track: '#7c4a2d', curb: '#fb923c', curb2: '#7c2d12', light: '#fef3c7', kind: 'community', title: 'Pritchard Community Center' },
  fairgrounds: { floor: '#8b6b4a', wall: '#7f1d1d', track: '#5b4636', curb: '#e7e5e4', curb2: '#b91c1c', light: '#fde68a', kind: 'barn', title: 'Hardin County Fairgrounds' },
  vfw: { floor: '#6b7280', wall: '#3f4a2a', track: '#374151', curb: '#f8fafc', curb2: '#1e3a8a', light: '#e5e7eb', kind: 'hall', title: 'VFW Hall' },
  foodhall: { floor: '#a16207', wall: '#4a1d3a', track: '#27272a', curb: '#f472b6', curb2: '#18181b', light: '#fbcfe8', kind: 'food', title: 'Social Food Hall' },
  hubhaus: { floor: '#cbd5e1', wall: '#134e4a', track: '#334155', curb: '#2dd4bf', curb2: '#0f172a', light: '#ccfbf1', kind: 'office', title: 'HubHaus' },
  carscoffee: { floor: '#4b5563', wall: '#7dd3fc', track: '#1f2937', curb: '#ef4444', curb2: '#f8fafc', light: '#fef9c3', kind: 'lot', title: 'Cars & Coffee' },
  brewery: { floor: '#3f3f46', wall: '#3b0764', track: '#18181b', curb: '#c4b5fd', curb2: '#4c1d95', light: '#fde68a', kind: 'brewery', title: 'Brewery Lot' },
  showcase: { floor: '#111827', wall: '#0f172a', track: '#374151', curb: '#fbbf24', curb2: '#111827', light: '#fbbf24', kind: 'arena', title: 'Championship Showcase' },
  flagship: { floor: '#1f2937', wall: '#0b1220', track: '#475569', curb: '#e5383b', curb2: '#0b0e13', light: '#38bdf8', kind: 'lounge', title: 'Loose RC Flagship' },
  louisville: { floor: '#1e1b4b', wall: '#0c4a6e', track: '#4b5563', curb: '#38bdf8', curb2: '#0f172a', light: '#7dd3fc', kind: 'city', title: 'Loose RC Louisville' },
};

export interface Station { id: string; x: number; y: number; w: number; h: number; label: string; value: string; icon: string; on?: boolean; alert?: boolean; color?: string }

export interface SceneView {
  venue: string;
  rigs: number;
  cars: number;
  spares: number;
  crowd: number;
  speed: number;
  goggles: boolean;
  glass?: boolean;
  bar?: boolean;
  staff: number;
  stations: Station[];
  quips: Quip[];
  locked?: boolean;
  surface?: string;
}

type Issue = 'crash' | 'battery' | 'signal';
const ISSUE: Record<Issue, { color: string; label: string }> = {
  crash: { color: '#ef4444', label: 'Swap car' },
  battery: { color: '#facc15', label: 'New battery' },
  signal: { color: '#38bdf8', label: 'Fix signal' },
};

interface Person { x: number; y: number; tx: number; ty: number; shirt: string; skin: string; wait: number; want: number; hair: string }
interface Bubble { x: number; y: number; text: string; mood: Quip['mood']; life: number; follow?: () => [number, number] }

export interface ShiftState {
  t: number; duration: number; fixed: number; missed: number; served: number; combo: number; best: number;
  spares: number; maxSpares: number; recharge: number; next: number; rate: number;
  done: (perf: number) => void;
}

const MOOD: Record<Quip['mood'], string> = { happy: '#16a34a', hype: '#d97706', meh: '#64748b', mad: '#dc2626' };

export class World {
  canvas = document.createElement('canvas');
  view: SceneView | null = null;
  shift: ShiftState | null = null;
  private ctx: CanvasRenderingContext2D;
  private t = 0;
  private last = performance.now();
  private people: Person[] = [];
  private bubbles: Bubble[] = [];
  private chat = 0.5;
  private cars: { u: number; issue: Issue | null; ttl: number; x: number; y: number }[] = [];
  private pops: { x: number; y: number; text: string; life: number; color: string }[] = [];
  private venue = '';

  constructor() {
    this.canvas.width = W; this.canvas.height = H;
    this.ctx = this.canvas.getContext('2d')!;
    this.canvas.setAttribute('role', 'img');
    this.canvas.setAttribute('aria-label', 'Venue scene');
    this.canvas.addEventListener('pointerdown', (e) => this.tap(e));
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - this.last) / 1000);
      this.last = now;
      if (this.canvas.isConnected && this.view) { this.update(dt); this.draw(); }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  set(v: SceneView) {
    if (v.venue !== this.venue) { this.venue = v.venue; this.people = []; this.bubbles = []; this.chat = 0.3; }
    this.view = v;
    const n = v.locked ? 3 : Math.round(6 + v.crowd * 26);
    while (this.people.length < n) this.people.push(this.spawn());
    this.people.length = n;
    while (this.cars.length < v.cars) this.cars.push({ u: this.cars.length / Math.max(1, v.cars), issue: null, ttl: 0, x: 0, y: 0 });
    this.cars.length = v.cars;
  }

  say(text: string, mood: Quip['mood'] = 'happy', at?: [number, number]) {
    const p = this.people.length ? pick(this.people) : null;
    const pos = at ?? (p ? [p.x, p.y - 34] : [W / 2, H / 2]);
    this.bubbles.push({ x: pos[0], y: pos[1], text, mood, life: 3.2, follow: !at && p ? () => [p.x, p.y - 34] : undefined });
    this.bubbles = this.bubbles.filter((b, i) => i === this.bubbles.length - 1 || Math.hypot(b.x - pos[0], b.y - pos[1]) > 220);
    if (this.bubbles.length > 3) this.bubbles.shift();
  }

  private spawn(): Person {
    const [x, y] = this.crowdSpot();
    return { x, y, tx: x, ty: y, shirt: pick(SHIRTS), skin: pick(SKINS), hair: pick(['#1f1a17', '#5a3825', '#a16207', '#111', '#9ca3af']), wait: Math.random() * 2, want: 0 };
  }
  private crowdSpot(): [number, number] {
    // spectator strip below the track and the lounge floor
    return Math.random() < 0.75 ? [60 + Math.random() * 700, 580 + Math.random() * 45] : [820 + Math.random() * 170, 540 + Math.random() * 80];
  }

  trackPoint(u: number): [number, number] {
    const a = u * Math.PI * 2;
    const k = this.view ? LOOKS[this.view.venue].kind : 'lounge';
    const wob = k === 'turf' || k === 'lot' ? 0.08 : k === 'barn' ? 0.16 : 0.12;
    const r = 1 + wob * Math.sin(3 * a) - 0.07 * Math.cos(2 * a);
    return [400 + Math.cos(a) * 270 * r, 318 + Math.sin(a) * 138 * r];
  }

  rigPos(i: number): [number, number] {
    return [830 + (i % 4) * 88, 150 + Math.floor(i / 4) * 120];
  }

  startShift(opts: { crashRate: number; spares: number; duration?: number; done: (perf: number) => void }) {
    const sp = Math.max(2, opts.spares);
    this.shift = { t: 0, duration: opts.duration ?? 25, fixed: 0, missed: 0, served: 0, combo: 0, best: 0, spares: sp, maxSpares: sp, recharge: 0, next: 0.8, rate: 0.9 + Math.min(1.1, opts.crashRate * 18), done: opts.done };
    this.say('Race day is on!', 'hype');
  }
  stopShift() {
    this.shift = null;
    for (const c of this.cars) c.issue = null;
    for (const p of this.people) p.want = 0;
  }

  private tap(e: PointerEvent) {
    const r = this.canvas.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * W, y = ((e.clientY - r.top) / r.height) * H;
    const sh = this.shift;
    if (sh) {
      let best: (typeof this.cars)[number] | null = null, bd = 70;
      for (const c of this.cars) if (c.issue) { const d = Math.hypot(c.x - x, c.y - y); if (d < bd) { bd = d; best = c; } }
      if (best) {
        if (best.issue === 'crash') {
          if (sh.spares <= 0) { this.pop(best.x, best.y, 'No spare ready', '#fbbf24'); return; }
          sh.spares--;
        }
        best.issue = null; sh.fixed++; sh.combo++; sh.best = Math.max(sh.best, sh.combo);
        this.pop(best.x, best.y, sh.combo > 2 ? `Streak x${sh.combo}` : 'Fixed!', '#34d399');
        if (Math.random() < 0.5) { const qq = pick(EVENT_QUIPS.fixed); this.say(qq.text, qq.mood, [best.x, best.y - 40]); }
        return;
      }
      for (const p of this.people) if (p.want > 0 && Math.hypot(p.x - x, p.y - 15 - y) < 45) {
        p.want = 0; sh.served++; sh.combo++; sh.best = Math.max(sh.best, sh.combo);
        this.pop(p.x, p.y - 30, 'Served!', '#34d399');
        const qq = pick(EVENT_QUIPS.served); this.say(qq.text, qq.mood, [p.x, p.y - 40]);
        return;
      }
      return;
    }
    // clicking a guest makes them talk
    const p = this.people.find((pp) => Math.hypot(pp.x - x, pp.y - 15 - y) < 26);
    if (p && this.view?.quips.length) { const qq = pick(this.view.quips); this.say(qq.text, qq.mood, [p.x, p.y - 36]); }
  }

  private pop(x: number, y: number, text: string, color: string) { this.pops.push({ x, y, text, life: 1, color }); }

  private update(dt: number) {
    const v = this.view!;
    this.t += dt;
    for (const p of this.people) {
      if (p.want > 0) continue;
      p.wait -= dt;
      const dx = p.tx - p.x, dy = p.ty - p.y, d = Math.hypot(dx, dy);
      if (d > 2) { p.x += (dx / d) * 30 * dt; p.y += (dy / d) * 30 * dt; }
      else if (p.wait <= 0) { [p.tx, p.ty] = this.crowdSpot(); p.wait = 1 + Math.random() * 3; }
    }
    this.cars.forEach((c, i) => {
      if (!c.issue) c.u = (c.u + dt * (0.05 + v.speed * 0.08) * (1 + i * 0.015)) % 1;
      const [x, y] = this.trackPoint(c.u); const [x2, y2] = this.trackPoint(c.u + 0.004);
      const a = Math.atan2(y2 - y, x2 - x);
      const lane = Math.sin(this.t + i * 1.7) * 16;
      c.x = x - Math.sin(a) * lane; c.y = y + Math.cos(a) * lane;
    });
    for (const b of this.bubbles) { b.life -= dt; if (b.follow) [b.x, b.y] = b.follow(); }
    this.bubbles = this.bubbles.filter((b) => b.life > 0);
    for (const p of this.pops) p.life -= dt;
    this.pops = this.pops.filter((p) => p.life > 0);
    this.chat -= dt;
    if (this.chat <= 0 && v.quips.length && !v.locked) {
      const qq = pick(v.quips);
      if (Math.random() < 0.35 && v.cars > 0) {
        const [rx, ry] = this.rigPos(Math.floor(Math.random() * Math.min(v.cars, v.rigs)));
        this.say(qq.text, qq.mood, [rx + 36, ry - 6]);
      } else this.say(qq.text, qq.mood);
      this.chat = this.shift ? 3.5 : 2.6;
    }
    const sh = this.shift;
    if (!sh) return;
    sh.t += dt; sh.next -= dt;
    if (sh.next <= 0 && sh.t < sh.duration - 1.5) {
      const roll = Math.random();
      const free = this.cars.filter((c) => !c.issue);
      if (roll < 0.3 && this.people.length) {
        const p = pick(this.people);
        if (p.want <= 0) p.want = 3.5;
      } else if (free.length) {
        const c = pick(free);
        const r2 = Math.random();
        c.issue = r2 < 0.4 ? 'crash' : r2 < 0.8 ? 'battery' : 'signal';
        c.ttl = 3;
        if (Math.random() < 0.45) { const qq = pick(EVENT_QUIPS[c.issue]); this.say(qq.text, qq.mood, [c.x, c.y - 50]); }
      }
      sh.next = (0.7 + Math.random() * 0.7) / sh.rate;
    }
    if (sh.spares < sh.maxSpares) { sh.recharge += dt; if (sh.recharge > 1.5) { sh.spares++; sh.recharge = 0; } }
    for (const c of this.cars) if (c.issue) {
      c.ttl -= dt;
      if (c.ttl <= 0) { c.issue = null; sh.missed++; sh.combo = 0; this.pop(c.x, c.y, 'Missed', '#fb7185'); const qq = pick(EVENT_QUIPS.missed); this.say(qq.text, qq.mood); }
    }
    for (const p of this.people) if (p.want > 0) {
      p.want -= dt;
      if (p.want <= 0) { p.want = 0; sh.missed++; sh.combo = 0; this.pop(p.x, p.y - 30, 'Left', '#fb7185'); }
    }
    if (sh.t >= sh.duration) {
      const good = sh.fixed + sh.served, total = good + sh.missed;
      const perf = total ? good / total : 0.5;
      const done = sh.done;
      this.stopShift();
      done(perf);
    }
  }

  private draw() {
    const c = this.ctx, v = this.view!, L = LOOKS[v.venue] ?? LOOKS.flagship;
    this.backdrop(c, L);
    // track
    const trace = () => { c.beginPath(); for (let i = 0; i <= 160; i++) { const [x, y] = this.trackPoint(i / 160); i ? c.lineTo(x, y) : c.moveTo(x, y); } c.closePath(); };
    c.lineJoin = 'round';
    trace(); c.lineWidth = 104; c.strokeStyle = L.curb; c.stroke();
    c.setLineDash([18, 18]); c.strokeStyle = L.curb2; c.stroke(); c.setLineDash([]);
    const surf = v.surface === 'crc' ? '#1e3a8a' : v.surface === 'foam' ? '#57534e' : L.track;
    trace(); c.lineWidth = 90; c.strokeStyle = surf; c.stroke();
    trace(); c.setLineDash([10, 14]); c.lineWidth = 2; c.strokeStyle = 'rgba(255,255,255,.22)'; c.stroke(); c.setLineDash([]);
    const [sx, sy] = this.trackPoint(0.25);
    for (let i = 0; i < 9; i++) for (let j = 0; j < 2; j++) { c.fillStyle = (i + j) % 2 ? '#fff' : '#111'; c.fillRect(sx - 10 + j * 10, sy - 45 + i * 10, 10, 10); }
    // infield logo
    c.textAlign = 'center'; c.fillStyle = 'rgba(255,255,255,.85)'; c.font = 'italic 900 26px system-ui';
    c.fillText('LOOSE RC', 400, 326);

    if (!v.locked) this.cars.forEach((car, i) => {
      const [x, y] = this.trackPoint(car.u); const [x2, y2] = this.trackPoint(car.u + 0.004);
      let a = Math.atan2(y2 - y, x2 - x);
      if (car.issue === 'crash') a += 1.3;
      this.car(c, car.x, car.y, a, CAR_COLORS[i % 8]);
      if (car.issue) {
        const is = ISSUE[car.issue];
        c.strokeStyle = is.color; c.lineWidth = 5;
        c.beginPath(); c.arc(car.x, car.y, 30, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (car.ttl / 3)); c.stroke();
        this.tag(c, car.x, car.y + 44, is.label, is.color);
      }
    });

    // pit divider
    if (v.glass) { c.fillStyle = 'rgba(125,211,252,.28)'; c.fillRect(790, 110, 10, 470); c.fillStyle = 'rgba(224,242,254,.8)'; c.fillRect(794, 110, 2, 470); }
    this.props(c, v, L);
    // rigs with racers
    for (let i = 0; i < v.rigs; i++) this.rig(c, i, !v.locked && i < v.cars, v.goggles);
    // staff
    for (let i = 0; i < v.staff; i++) {
      const x = 80 + ((this.t * 40 + i * 260) % 640), y = 548;
      this.person(c, x, y, '#111827', SKINS[i % 5], '#222', true);
    }
    // crowd
    for (const p of [...this.people].sort((a, b) => a.y - b.y)) {
      this.person(c, p.x, p.y, p.shirt, p.skin, p.hair, false);
      if (p.want > 0) {
        c.strokeStyle = '#22c55e'; c.lineWidth = 4;
        c.beginPath(); c.arc(p.x, p.y - 16, 24, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (p.want / 3.5)); c.stroke();
        this.tag(c, p.x, p.y - 50, 'Serve guest', '#22c55e');
      }
    }
    if (!this.shift) for (const s of v.stations) this.station(c, s);
    for (const b of this.bubbles) this.bubble(c, b);
    for (const p of this.pops) {
      c.globalAlpha = Math.max(0, p.life); c.fillStyle = p.color; c.font = 'bold 18px system-ui'; c.textAlign = 'center';
      c.strokeStyle = '#000'; c.lineWidth = 3; c.strokeText(p.text, p.x, p.y - 40 - (1 - p.life) * 30); c.fillText(p.text, p.x, p.y - 40 - (1 - p.life) * 30);
      c.globalAlpha = 1;
    }
    if (v.locked) {
      c.fillStyle = 'rgba(5,8,14,.55)'; c.fillRect(0, 0, W, H);
      c.fillStyle = '#fff'; c.font = '700 28px system-ui'; c.textAlign = 'center';
      c.fillText(`${L.title} is locked`, W / 2, 330);
      c.font = '18px system-ui'; c.fillText('Meet the venue contact to get access', W / 2, 364);
    }
    const sh = this.shift;
    if (sh) {
      c.fillStyle = 'rgba(0,0,0,.7)'; c.beginPath(); c.roundRect(300, 12, 600, 54, 12); c.fill();
      c.fillStyle = '#fff'; c.font = '700 20px system-ui'; c.textAlign = 'center';
      c.fillText(`${Math.ceil(sh.duration - sh.t)}s   Fixed ${sh.fixed}   Served ${sh.served}   Missed ${sh.missed}   Spares ${sh.spares}/${sh.maxSpares}`, 600, 46);
    }
  }

  private props(c: CanvasRenderingContext2D, v: SceneView, L: Look) {
    const top = v.rigs > 4 ? 400 : 290;
    const box = (x: number, y: number, w: number, h: number, fill: string, label: string) => {
      c.fillStyle = fill; c.beginPath(); c.roundRect(x, y, w, h, 8); c.fill();
      c.fillStyle = 'rgba(255,255,255,.85)'; c.font = '700 11px system-ui'; c.textAlign = 'left'; c.fillText(label, x + 8, y + 16);
    };
    // leaderboard
    box(830, top, 160, 90, 'rgba(10,13,19,.9)', 'LEADERBOARD');
    for (let i = 0; i < 4; i++) { c.fillStyle = CAR_COLORS[i]; c.fillRect(840, top + 26 + i * 14, 8, 8); c.fillStyle = 'rgba(255,255,255,.4)'; c.fillRect(854, top + 27 + i * 14, 110 - i * 18 + Math.sin(this.t + i) * 4, 6); }
    // concessions
    box(1010, top, 170, 90, v.bar ? '#78350f' : 'rgba(66,50,20,.92)', v.bar ? 'BAR & KITCHEN' : v.goggles ? 'SIGN-UP TABLE' : 'CONCESSIONS');
    for (let i = 0; i < 5; i++) { c.fillStyle = v.bar ? '#fbbf24' : SHIRTS[i]; c.beginPath(); c.roundRect(1022 + i * 31, top + 34, 20, 34, 4); c.fill(); }
    // tech bench with spares
    box(1010, top + 104, 170, 80, 'rgba(60,20,24,.92)', 'TECH BENCH');
    for (let i = 0; i < Math.min(v.spares, 6); i++) { c.fillStyle = '#cbd5e1'; c.beginPath(); c.roundRect(1020 + (i % 3) * 52, top + 130 + Math.floor(i / 3) * 24, 36, 16, 4); c.fill(); }
    // barrier between track and crowd
    c.fillStyle = L.curb; c.fillRect(40, 532, 720, 5);
  }

  private tag(c: CanvasRenderingContext2D, x: number, y: number, text: string, color: string) {
    c.font = '700 13px system-ui'; const w = c.measureText(text).width + 14;
    c.fillStyle = color; c.beginPath(); c.roundRect(x - w / 2, y - 11, w, 22, 11); c.fill();
    c.fillStyle = '#0a0d13'; c.textAlign = 'center'; c.fillText(text, x, y + 5);
  }

  private bubble(c: CanvasRenderingContext2D, b: Bubble) {
    c.font = '600 15px system-ui';
    const words = b.text.split(' '); const lines: string[] = []; let cur = '';
    for (const w of words) { const t = cur ? cur + ' ' + w : w; if (c.measureText(t).width > 210 && cur) { lines.push(cur); cur = w; } else cur = t; }
    lines.push(cur);
    const w = Math.max(...lines.map((l) => c.measureText(l).width)) + 22, h = lines.length * 19 + 14;
    const x = Math.max(8, Math.min(W - w - 8, b.x - w / 2)), y = Math.max(8, b.y - h - 10);
    c.globalAlpha = Math.min(1, b.life * 2);
    c.fillStyle = '#fff'; c.strokeStyle = MOOD[b.mood]; c.lineWidth = 3;
    c.beginPath(); c.roundRect(x, y, w, h, 12); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(b.x - 7, y + h - 1); c.lineTo(b.x, y + h + 10); c.lineTo(b.x + 7, y + h - 1); c.fill();
    c.fillStyle = '#111827'; c.textAlign = 'left';
    lines.forEach((l, i) => c.fillText(l, x + 11, y + 22 + i * 19));
    c.globalAlpha = 1;
  }

  private car(c: CanvasRenderingContext2D, x: number, y: number, a: number, color: string) {
    c.save(); c.translate(x, y); c.rotate(a); c.scale(1.35, 1.35);
    c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(-11, -5, 24, 14);
    c.fillStyle = color; c.beginPath(); c.roundRect(-12, -7, 24, 14, 4); c.fill();
    c.fillStyle = '#1e3a8a'; c.fillRect(-12, -2, 24, 4);
    c.fillStyle = '#0f172a'; c.fillRect(0, -5, 5, 10);
    c.fillStyle = '#22d3ee'; c.fillRect(9, -2, 3, 4);
    c.restore();
  }

  private person(c: CanvasRenderingContext2D, x: number, y: number, shirt: string, skin: string, hair: string, staff: boolean) {
    const bob = Math.sin(this.t * 8 + x) * 1.2;
    c.fillStyle = 'rgba(0,0,0,.25)'; c.beginPath(); c.ellipse(x, y, 9, 3, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#1f2937'; c.fillRect(x - 5, y - 10, 4, 10); c.fillRect(x + 1, y - 10, 4, 10);
    c.fillStyle = shirt; c.beginPath(); c.roundRect(x - 8, y - 26 + bob, 16, 18, 5); c.fill();
    if (staff) { c.fillStyle = '#facc15'; c.fillRect(x - 8, y - 20 + bob, 16, 4); }
    c.fillStyle = skin; c.beginPath(); c.arc(x, y - 32 + bob, 7, 0, Math.PI * 2); c.fill();
    c.fillStyle = hair; c.beginPath(); c.arc(x, y - 34 + bob, 7, Math.PI, 0); c.fill();
  }

  private rig(c: CanvasRenderingContext2D, i: number, on: boolean, goggles: boolean) {
    const [x, y] = this.rigPos(i);
    c.fillStyle = 'rgba(10,13,19,.85)'; c.beginPath(); c.roundRect(x, y, 76, 104, 8); c.fill();
    c.strokeStyle = on ? CAR_COLORS[i % 8] : '#475569'; c.lineWidth = 2; c.stroke();
    if (!goggles) {
      c.fillStyle = on ? `hsl(${200 + ((this.t * 30 + i * 40) % 50)},70%,40%)` : '#1e293b';
      c.fillRect(x + 12, y + 8, 52, 26);
      if (on) { c.fillStyle = 'rgba(255,255,255,.5)'; c.beginPath(); c.moveTo(x + 38, y + 14); c.lineTo(x + 22, y + 34); c.lineTo(x + 54, y + 34); c.fill(); }
    }
    c.fillStyle = '#334155'; c.beginPath(); c.roundRect(x + 20, y + 56, 36, 40, 8); c.fill();
    if (on) {
      const lean = Math.sin(this.t * 3 + i) * 2;
      c.fillStyle = SHIRTS[(i * 3) % SHIRTS.length]; c.beginPath(); c.roundRect(x + 24 + lean, y + 62, 28, 30, 8); c.fill();
      c.fillStyle = SKINS[i % 5]; c.beginPath(); c.arc(x + 38 + lean, y + 54, 11, 0, Math.PI * 2); c.fill();
      if (goggles) { c.fillStyle = '#e5e7eb'; c.fillRect(x + 27 + lean, y + 49, 22, 8); }
      else { c.fillStyle = '#1f1a17'; c.beginPath(); c.arc(x + 38 + lean, y + 51, 11, Math.PI, 0); c.fill(); }
      c.strokeStyle = '#0a0d13'; c.lineWidth = 3; c.beginPath(); c.ellipse(x + 38 + lean, y + 78, 11, 5, 0, 0, Math.PI * 2); c.stroke();
    }
    c.fillStyle = '#cbd5e1'; c.font = '700 10px system-ui'; c.textAlign = 'center'; c.fillText(`RIG ${i + 1}`, x + 38, y + 116);
  }

  private station(c: CanvasRenderingContext2D, s: Station) {
    const col = s.color ?? (s.on === false ? '#64748b' : '#38bdf8');
    c.fillStyle = 'rgba(10,13,19,.9)'; c.beginPath(); c.roundRect(s.x, s.y, s.w, s.h, 10); c.fill();
    c.strokeStyle = s.alert ? '#f59e0b' : col; c.lineWidth = s.alert ? 3 + Math.sin(this.t * 6) : 2; c.stroke();
    c.textAlign = 'left'; c.font = '22px system-ui'; c.fillStyle = '#fff'; c.fillText(s.icon, s.x + 10, s.y + s.h / 2 + 8);
    c.font = '600 12px system-ui'; c.fillStyle = '#94a3b8'; c.fillText(s.label.toUpperCase(), s.x + 44, s.y + s.h / 2 - 4);
    c.font = '700 15px system-ui'; c.fillStyle = s.on === false ? '#94a3b8' : '#fff'; c.fillText(s.value, s.x + 44, s.y + s.h / 2 + 15);
  }

  private backdrop(c: CanvasRenderingContext2D, L: Look) {
    c.fillStyle = L.floor; c.fillRect(0, 0, W, H);
    c.fillStyle = L.wall; c.fillRect(0, 0, W, 100);
    const k = L.kind;
    const rect = (x: number, y: number, w: number, h: number, col: string) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
    if (k === 'gym' || k === 'community') {
      for (let y = 100; y < H; y += 24) rect(0, y, W, 1, 'rgba(0,0,0,.08)');
      c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 3; c.strokeRect(20, 110, 760, 420);
      c.beginPath(); c.arc(400, 320, 60, 0, Math.PI * 2); c.stroke();
      for (let i = 0; i < 6; i++) rect(40 + i * 200, 20, 120, 50, i % 2 ? 'rgba(255,255,255,.12)' : 'rgba(0,0,0,.15)');
      rect(380, 10, 60, 40, '#fff'); c.strokeStyle = '#f97316'; c.strokeRect(398, 40, 24, 10);
      if (k === 'community') for (let i = 0; i < 12; i++) { c.fillStyle = SHIRTS[i % 9]; c.beginPath(); c.moveTo(i * 100, 0); c.lineTo(i * 100 + 50, 0); c.lineTo(i * 100 + 25, 30); c.fill(); }
    } else if (k === 'turf') {
      for (let x = 0; x < W; x += 100) rect(x, 100, 50, H, 'rgba(255,255,255,.05)');
      for (let x = 50; x < W; x += 100) rect(x, 100, 2, H, 'rgba(255,255,255,.35)');
      rect(30, 20, 140, 70, 'rgba(255,255,255,.15)'); c.strokeStyle = '#fff'; c.strokeRect(30, 20, 140, 70);
    } else if (k === 'barn') {
      for (let x = 0; x < W; x += 40) rect(x, 0, 3, 100, 'rgba(0,0,0,.25)');
      for (let i = 0; i < 8; i++) { rect(20 + i * 150, 70, 70, 30, '#d4a017'); }
      for (let i = 0; i < 40; i++) rect((i * 97) % W, 110 + (i * 53) % 600, 14, 2, 'rgba(250,220,140,.25)');
    } else if (k === 'hall') {
      for (let i = 0; i < 4; i++) { const x = 120 + i * 300; rect(x, 15, 70, 44, '#b91c1c'); for (let j = 0; j < 3; j++) rect(x, 22 + j * 12, 70, 5, '#fff'); rect(x, 15, 30, 22, '#1e3a8a'); }
      for (let y = 100; y < H; y += 60) for (let x = (y / 60) % 2 ? 0 : 60; x < W; x += 120) rect(x, y, 60, 60, 'rgba(255,255,255,.05)');
    } else if (k === 'food') {
      for (let i = 0; i < 6; i++) { rect(20 + i * 200, 18, 170, 70, SHIRTS[i]); rect(20 + i * 200, 18, 170, 14, '#fff'); }
      for (let i = 0; i < 5; i++) { c.fillStyle = '#78350f'; c.beginPath(); c.arc(90 + i * 160, 690, 26, 0, Math.PI * 2); c.fill(); }
    } else if (k === 'office') {
      for (let i = 0; i < 8; i++) rect(30 + i * 150, 15, 110, 70, 'rgba(186,230,253,.35)');
      for (let i = 0; i < 4; i++) { c.fillStyle = '#16a34a'; c.beginPath(); c.arc(30 + i * 380, 110, 18, 0, Math.PI * 2); c.fill(); }
    } else if (k === 'lot') {
      rect(0, 0, W, 100, '#7dd3fc'); c.fillStyle = '#fde047'; c.beginPath(); c.arc(1100, 40, 26, 0, Math.PI * 2); c.fill();
      for (let i = 0; i < 9; i++) { const x = 20 + i * 120; c.fillStyle = CAR_COLORS[i % 8]; c.beginPath(); c.roundRect(x, 62, 90, 30, 10); c.fill(); c.fillStyle = '#0f172a'; c.fillRect(x + 20, 66, 40, 10); }
      for (let x = 0; x < W; x += 80) rect(x, 640, 3, 80, 'rgba(255,255,255,.4)');
    } else if (k === 'brewery') {
      for (let i = 0; i < 30; i++) { c.fillStyle = i % 2 ? '#fde68a' : '#f0abfc'; c.beginPath(); c.arc(i * 42 + 10, 30 + Math.sin(i) * 12, 4, 0, Math.PI * 2); c.fill(); }
      for (let i = 0; i < 5; i++) { c.fillStyle = '#a16207'; c.beginPath(); c.arc(80 + i * 90, 80, 16, 0, Math.PI * 2); c.fill(); }
    } else if (k === 'arena') {
      for (let i = 0; i < 5; i++) { c.fillStyle = `rgba(251,191,36,${0.08 + 0.04 * Math.sin(this.t * 2 + i)})`; c.beginPath(); c.moveTo(120 + i * 240, 0); c.lineTo(20 + i * 240, H); c.lineTo(260 + i * 240, H); c.fill(); }
      for (let i = 0; i < 60; i++) { c.fillStyle = SHIRTS[i % 9]; c.beginPath(); c.arc((i * 41) % W, 20 + (i % 3) * 25, 8, 0, Math.PI * 2); c.fill(); }
    } else {
      rect(0, 92, W, 4, k === 'city' ? '#38bdf8' : '#e5383b');
      rect(0, 84, W, 2, L.light);
      if (k === 'city') for (let i = 0; i < 20; i++) rect(i * 62, 80 - ((i * 37) % 60) - 20, 50, 100, 'rgba(15,23,42,.8)');
      else for (let i = 0; i < 3; i++) { rect(60 + i * 250, 18, 180, 56, '#020617'); c.strokeStyle = '#38bdf8'; c.lineWidth = 2; c.strokeRect(60 + i * 250, 18, 180, 56); }
      rect(800, 100, 400, H, 'rgba(255,255,255,.04)');
    }
    c.textAlign = 'right'; c.font = 'italic 800 20px system-ui'; c.fillStyle = 'rgba(0,0,0,.5)';
    const tw = c.measureText(L.title).width + 24;
    c.fillRect(W - tw - 10, 8, tw, 32);
    c.fillStyle = '#fff'; c.fillText(L.title, W - 22, 31);
  }
}
