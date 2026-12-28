export interface TrackView {
  mode: 'pilot' | 'flagship';
  cars: number;
  rigs: number;
  spares: number;
  speed: number;
  glass: boolean;
  bar: boolean;
  outdoor: boolean;
  busy: number;
  surface?: string;
}

const COLORS = ['#f1f5f9', '#ef4444', '#38bdf8', '#facc15', '#22c55e', '#f97316', '#a78bfa', '#f472b6'];

export class Track {
  canvas = document.createElement('canvas');
  view: TrackView = { mode: 'pilot', cars: 4, rigs: 4, spares: 1, speed: 0.5, glass: false, bar: false, outdoor: false, busy: 0.5 };
  private t = 0;
  private last = performance.now();

  constructor() {
    this.canvas.width = 900;
    this.canvas.height = 520;
    this.canvas.setAttribute('aria-label', 'Live view of the RC track and sim pit');
    this.canvas.setAttribute('role', 'img');
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - this.last) / 1000);
      this.last = now;
      this.t += dt * (0.35 + this.view.speed);
      if (this.canvas.isConnected) this.draw();
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  private path(u: number): [number, number] {
    const a = u * Math.PI * 2;
    const cx = 270, cy = 262;
    const r = 1 + 0.16 * Math.sin(3 * a) - 0.1 * Math.cos(2 * a);
    return [cx + Math.cos(a) * 165 * r, cy + Math.sin(a) * 145 * r];
  }

  private draw() {
    const c = this.canvas.getContext('2d')!;
    const v = this.view;
    c.fillStyle = v.outdoor ? '#2b3036' : '#11161f';
    c.fillRect(0, 0, 900, 520);
    // arena
    c.fillStyle = v.outdoor ? '#3a3f46' : '#1a212d';
    c.fillRect(16, 16, 508, 488);
    if (v.outdoor) {
      c.strokeStyle = 'rgba(255,255,255,.12)';
      c.lineWidth = 2;
      for (let x = 40; x < 520; x += 60) { c.beginPath(); c.moveTo(x, 20); c.lineTo(x, 70); c.stroke(); }
    }
    const trace = (off = 0) => {
      c.beginPath();
      for (let i = 0; i <= 200; i++) {
        const u = i / 200;
        const [x, y] = this.path(u);
        const [x2, y2] = this.path(u + 0.002);
        const ang = Math.atan2(y2 - y, x2 - x) + Math.PI / 2;
        const px = x + Math.cos(ang) * off, py = y + Math.sin(ang) * off;
        i ? c.lineTo(px, py) : c.moveTo(px, py);
      }
      c.closePath();
    };
    c.lineJoin = 'round';
    trace(); c.lineWidth = 92; c.strokeStyle = '#e5383b'; c.stroke();
    c.setLineDash([18, 18]); c.strokeStyle = '#0b0e13'; c.stroke(); c.setLineDash([]);
    trace(); c.lineWidth = 78; c.strokeStyle = v.mode === 'pilot' ? '#5b4a3a' : '#3b4556'; c.stroke();
    trace(); c.setLineDash([10, 14]); c.lineWidth = 2; c.strokeStyle = 'rgba(255,255,255,.18)'; c.stroke(); c.setLineDash([]);
    // start line
    const [sx, sy] = this.path(0.25);
    for (let i = 0; i < 8; i++) for (let j = 0; j < 2; j++) {
      c.fillStyle = (i + j) % 2 ? '#fff' : '#111';
      c.fillRect(sx - 8 + j * 8, sy - 36 + i * 9, 8, 9);
    }
    c.fillStyle = 'rgba(255,255,255,.6)';
    c.font = '600 12px system-ui, sans-serif';
    c.textAlign = 'left';
    c.fillText(v.mode === 'pilot' ? 'PORTABLE PILOT TRACK' : 'TRACK ARENA · 1,800 SQ FT', 28, 36);
    c.fillStyle = 'rgba(255,255,255,.45)';
    c.font = '11px system-ui, sans-serif';
    c.fillText(v.mode === 'pilot' ? 'Plywood walls + cove base' : (v.surface ?? 'Sealed concrete + beveled barriers'), 28, 494);

    for (let i = 0; i < v.cars; i++) {
      const u = (this.t * 0.08 * (1 + i * 0.012) + i / Math.max(1, v.cars)) % 1;
      const [x, y] = this.path(u);
      const [x2, y2] = this.path(u + 0.004);
      const ang = Math.atan2(y2 - y, x2 - x);
      const lane = Math.sin(this.t * 1.3 + i * 2) * 18;
      c.save();
      c.translate(x - Math.sin(ang) * lane, y + Math.cos(ang) * lane);
      c.rotate(ang);
      c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(-11, -5, 24, 14);
      c.fillStyle = COLORS[i % COLORS.length];
      c.beginPath(); c.roundRect(-12, -7, 24, 14, 4); c.fill();
      c.fillStyle = '#1e3a8a'; c.fillRect(-12, -2, 24, 4);
      c.fillStyle = '#0f172a'; c.fillRect(0, -5, 5, 10);
      c.fillStyle = '#22d3ee'; c.fillRect(9, -2, 3, 4);
      c.restore();
    }

    // divider
    if (v.glass) {
      c.fillStyle = 'rgba(56,189,248,.35)'; c.fillRect(530, 16, 8, 488);
      c.fillStyle = 'rgba(186,230,253,.8)'; c.fillRect(533, 16, 2, 488);
    } else {
      c.strokeStyle = '#f59e0b'; c.setLineDash([8, 8]); c.lineWidth = 2;
      c.beginPath(); c.moveTo(534, 16); c.lineTo(534, 504); c.stroke(); c.setLineDash([]);
    }
    // pit
    c.fillStyle = '#161d29'; c.fillRect(546, 16, 338, 488);
    c.textAlign = 'left';
    c.fillStyle = 'rgba(255,255,255,.6)'; c.font = '600 12px system-ui, sans-serif';
    c.fillText(v.mode === 'pilot' ? 'FOLDING G923 RIGS' : 'SIM PIT & SPECTATOR LOUNGE', 560, 40);
    for (let i = 0; i < v.rigs; i++) {
      const col = i % 4, row = Math.floor(i / 4);
      const x = 562 + col * 80, y = 54 + row * 92;
      const on = i < v.cars;
      c.fillStyle = '#0b0f16'; c.fillRect(x, y, 68, 80);
      c.strokeStyle = on ? '#38bdf8' : '#334155'; c.lineWidth = 2; c.strokeRect(x, y, 68, 80);
      c.fillStyle = on ? `hsl(${190 + ((this.t * 40 + i * 30) % 60)},80%,45%)` : '#1e293b';
      c.fillRect(x + 10, y + 8, 48, 14);
      c.fillStyle = COLORS[i % COLORS.length]; c.fillRect(x + 10, y + 24, 48, 3);
      c.fillStyle = '#475569'; c.beginPath(); c.arc(x + 34, y + 52, 13, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#cbd5e1'; c.font = '10px system-ui'; c.textAlign = 'center'; c.fillText(`RIG ${i + 1}`, x + 34, y + 76);
    }
    c.textAlign = 'left';
    const top = v.rigs > 4 ? 246 : 160;
    // leaderboard
    c.fillStyle = '#0b0f16'; c.fillRect(560, top, 150, 110);
    c.strokeStyle = '#334155'; c.strokeRect(560, top, 150, 110);
    c.fillStyle = '#38bdf8'; c.font = '600 11px system-ui'; c.fillText('LEADERBOARD', 570, top + 18);
    for (let i = 0; i < 5; i++) {
      c.fillStyle = COLORS[i]; c.fillRect(570, top + 30 + i * 14, 8, 8);
      c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(584, top + 31 + i * 14, 100 - i * 14 + Math.sin(this.t + i) * 4, 6);
    }
    // concessions / bar
    c.fillStyle = v.bar ? '#3b2414' : '#2a2614'; c.fillRect(722, top, 150, 110);
    c.strokeStyle = v.bar ? '#f59e0b' : '#a16207'; c.strokeRect(722, top, 150, 110);
    c.fillStyle = '#fde68a'; c.font = '600 11px system-ui';
    c.fillText(v.bar ? 'BAR & KITCHEN' : v.mode === 'pilot' ? 'QR SIGNUPS' : 'CONCESSIONS', 732, top + 18);
    if (v.bar) {
      c.fillStyle = '#92400e'; c.fillRect(734, top + 34, 126, 12);
      for (let i = 0; i < 6; i++) { c.fillStyle = '#fbbf24'; c.beginPath(); c.arc(744 + i * 21, top + 60, 5, 0, Math.PI * 2); c.fill(); }
      for (let i = 0; i < 3; i++) { c.fillStyle = '#78350f'; c.beginPath(); c.arc(756 + i * 42, top + 88, 11, 0, Math.PI * 2); c.fill(); }
    } else {
      for (let i = 0; i < 4; i++) { c.fillStyle = COLORS[i + 1]; c.fillRect(734 + i * 32, top + 40, 22, 40); }
    }
    // tech bay
    const by = top + 124;
    c.fillStyle = '#2a1518'; c.fillRect(560, by, 190, 490 - by);
    c.strokeStyle = '#7f1d1d'; c.strokeRect(560, by, 190, 490 - by);
    c.fillStyle = '#fca5a5'; c.font = '600 11px system-ui'; c.fillText('TECH & LIPO BAY', 570, by + 18);
    for (let i = 0; i < Math.min(v.spares, 8); i++) {
      c.fillStyle = '#94a3b8'; c.beginPath(); c.roundRect(572 + (i % 4) * 42, by + 32 + Math.floor(i / 4) * 24, 30, 16, 4); c.fill();
    }
    c.fillStyle = 'rgba(255,255,255,.6)'; c.font = '11px system-ui';
    c.fillText(`${v.spares} spare car${v.spares === 1 ? '' : 's'}`, 570, 480);
    // crowd
    c.fillStyle = '#141a24'; c.fillRect(762, by, 110, 490 - by);
    c.strokeStyle = '#334155'; c.strokeRect(762, by, 110, 490 - by);
    c.fillStyle = 'rgba(255,255,255,.6)'; c.font = '600 11px system-ui'; c.fillText('GUESTS', 772, by + 18);
    const n = Math.round(4 + v.busy * 22);
    for (let i = 0; i < n; i++) {
      const gx = 776 + ((i * 37) % 84) + Math.sin(this.t + i) * 2;
      const gy = by + 34 + ((i * 53) % Math.max(10, 440 - by));
      c.fillStyle = COLORS[i % COLORS.length]; c.globalAlpha = 0.7;
      c.beginPath(); c.arc(gx, gy, 4, 0, Math.PI * 2); c.fill(); c.globalAlpha = 1;
    }
  }
}
