import './style.css';
import * as D from './sim/data';
import * as G from './sim/game';
import { Track } from './track';
import { cutscene } from './cutscene';
import { playDemo, playShift } from './live';
import { SCENES, sceneFor } from './sim/scenes';

const SAVE = 'loose-rc-save-v1';
const app = document.getElementById('app')!;
const toastEl = document.getElementById('toast')!;
const track = new Track();
const { money } = G;

type Tab = 'ops' | 'sales' | 'fleet' | 'finance' | 'league';
let state: G.GameState | null = null;
let tab: Tab = 'ops';
let modal: '' | 'help' | 'report' | 'reset' = '';
let scenario: D.Scenario = 'base';

function load(): G.GameState | null {
  try { return G.deserialize(localStorage.getItem(SAVE)); } catch { return null; }
}
function save() {
  try {
    if (state) localStorage.setItem(SAVE, G.serialize(state));
    else localStorage.removeItem(SAVE);
  } catch { /* storage unavailable */ }
}
let toastTimer = 0;
function toast(msg: string, ok = false) {
  toastEl.textContent = msg;
  toastEl.classList.toggle('ok', ok);
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toastEl.classList.remove('show'), 2600);
}
const pct = (v: number, d = 1) => `${(v * 100).toFixed(d)}%`;
const signed = (v: number) => `<span class="${v < 0 ? 'neg' : 'pos'}">${v >= 0 ? '+' : ''}${money(v)}</span>`;
const num = (v: number) => Math.round(v).toLocaleString('en-US');
const bar = (p: number, cls = '') => `<div class="bar ${cls}"><i style="width:${Math.max(0, Math.min(1, p)) * 100}%"></i></div>`;

function slider(key: string, label: string, value: number, min: number, max: number, step: number, fmt: (v: number) => string, hint = '') {
  return `<label class="slider"><span class="row"><span>${label}</span><b data-out="${key}">${fmt(value)}</b></span>
  <input type="range" data-range="${key}" min="${min}" max="${max}" step="${step}" value="${value}" aria-label="${label}">
  ${hint ? `<small>${hint}</small>` : ''}</label>`;
}
function toggle(key: string, label: string, on: boolean, hint = '') {
  return `<button class="toggle ${on ? 'on' : ''}" data-act="toggle" data-key="${key}" aria-pressed="${on}">
  <span class="sw"></span><span><b>${label}</b>${hint ? `<small>${hint}</small>` : ''}</span></button>`;
}
function choice(act: string, key: string, items: { id: string; name: string; blurb?: string; disabled?: boolean }[], cur: string) {
  return `<div class="choices">${items.map((i) => `<button class="choice ${i.id === cur ? 'on' : ''}" data-act="${act}" data-key="${key}" data-id="${i.id}" ${i.disabled ? 'disabled' : ''} aria-pressed="${i.id === cur}"><b>${i.name}</b>${i.blurb ? `<small>${i.blurb}</small>` : ''}</button>`).join('')}</div>`;
}
function lines(l: G.Line[]) {
  return `<table class="ledger">${l.map((x) => `<tr><td>${x.label}</td><td>${money(x.amount)}</td></tr>`).join('')}</table>`;
}

const FMT: Record<string, (v: number) => string> = {
  'pilot.price': (v) => `$${v}`, 'pilot.speedCap': (v) => `${v}%`,
  'ops.price': (v) => `$${v}`, 'ops.speedCap': (v) => `${v}%`, 'ops.leagueNights': (v) => `${v} / week`,
  'ops.outreach': (v) => `${money(v)}/mo`, 'ops.marketing': (v) => `${money(v)}/mo`,
  'ops.techHours': (v) => `${v} h/mo`, 'ops.hostHours': (v) => `${v} h/mo`,
};

// ---------------- Screens ----------------

function titleScreen() {
  const saved = load();
  return `<main class="title">
    <div class="hero">
      <p class="eyebrow">Elizabethtown, Kentucky · I-65 corridor</p>
      <h1>LOOSE <span>RC</span></h1>
      <p class="lede">Run an indoor FPV RC racing lounge. Guests sit in full-size sim cockpits and drive real rally cars around your track.</p>
      <ol class="steps">
        <li><b>Phase 1 · Pilot</b><span>Prove demand with a $10,054 portable 4-rig kit.</span></li>
        <li><b>Phase 2 · Flagship</b><span>Raise $190,812 and open a 3,250 sq ft lounge.</span></li>
        <li><b>Phase 3 · Expansion</b><span>Add a bar and kitchen, then expand to Louisville.</span></li>
      </ol>
      <h3>Market conditions</h3>
      ${choice('scenario', 'scenario', (Object.keys(D.SCENARIOS) as D.Scenario[]).map((id) => ({ id, name: D.SCENARIOS[id].name, blurb: D.SCENARIOS[id].blurb })), scenario)}
      <div class="actions">
        <button class="primary big" data-act="start">Start new business</button>
        ${saved ? `<button class="big" data-act="continue">Continue saved game</button>` : ''}
        <button class="big ghost" data-act="help">How to play</button>
      </div>
    </div>
    <div class="track-slot"></div>
  </main>`;
}

function header(s: G.GameState) {
  const when = s.phase === 'pilot' ? `Pilot ${Math.min(s.pilot.turn, D.PILOT_TURNS)} / ${D.PILOT_TURNS} · ${D.PILOT_DATES[Math.min(s.pilot.turn, D.PILOT_TURNS) - 1]}`
    : s.phase === 'buildout' ? 'Funding & buildout' : `Month ${s.month} / ${D.GAME_MONTHS} · ${G.monthLabel(s.month)}`;
  const stage = s.phase === 'pilot' ? 0 : s.phase === 'buildout' ? 1 : s.month >= D.PHASE3_MONTH ? 3 : 2;
  return `<header class="top">
    <button class="brand" data-act="home" title="Back to title">LOOSE <span>RC</span></button>
    <nav class="phases" aria-label="Progress">${['Pilot', 'Buildout', 'Flagship', 'Expansion'].map((p, i) => `<span class="${i < stage ? 'done' : i === stage ? 'cur' : ''}">${p}</span>`).join('')}</nav>
    <div class="stats">
      <div><small>Cash</small><b data-testid="cash" class="${s.cash < 5000 && s.phase === 'operate' ? 'neg' : ''}">${money(s.cash)}</b></div>
      <div><small>Reputation</small><b>${Math.round(s.reputation)}</b></div>
      <div class="when"><small>${D.SCENARIOS[s.scenario].name}</small><b>${when}</b></div>
    </div>
    <div class="tools"><button class="ghost" data-act="help">Help</button><button class="ghost" data-act="reset">Restart</button></div>
  </header>`;
}

function pilotScreen(s: G.GameState) {
  const p = s.pilot;
  const k = G.pilotKpis(s);
  const passed = G.pilotPassed(s);
  const over = p.turn > D.PILOT_TURNS;
  const pv = G.pilotPreview(s);
  const last = p.results[p.results.length - 1];
  track.view = { mode: 'pilot', cars: 4, rigs: 4, spares: 1, speed: p.speedCap / 100, glass: false, bar: false, outdoor: pv.venue.kind === 'outdoor', busy: pv.heats / pv.capacity };
  const venues = D.PILOT_VENUES.map((v) => {
    const unlocked = G.venueUnlocked(s, v);
    const sc = sceneFor(v.id);
    const deal = sc ? s.deals[sc.id] : undefined;
    if (unlocked && sc && !G.hasAccess(s, v.id)) {
      const err = G.canMeet(s, sc.id);
      return `<button class="choice venue meet" data-act="meet" data-id="${sc.id}" ${err ? 'disabled' : ''}>
      <b>${v.name}</b><small>${err ?? `Meet ${sc.name}, ${sc.role.toLowerCase()}, to get access.`}</small><em>${deal ? 'Turned down' : 'Meeting required'}</em></button>`;
    }
    const ok = G.venueAvailable(s, v);
    const lock = v.kind === 'showcase' ? (p.showcaseDone ? 'Already held' : `Needs ${D.SHOWCASE_SIGNUPS} QR signups (${p.signups})`) : v.unlockTurn ? `Opens ${D.PILOT_DATES[v.unlockTurn - 1]}` : '';
    const cost = G.venueCost(s, v);
    const share = v.revShare ? Math.min(0.4, Math.max(0.05, v.revShare + G.termsFor(s, v.id).share)) : 0;
    return `<button class="choice venue ${v.id === p.venue ? 'on' : ''}" data-act="venue" data-id="${v.id}" ${ok ? '' : 'disabled'} aria-pressed="${v.id === p.venue}">
      <b>${v.name}</b><small>${ok ? v.blurb : lock}</small><em>${money(cost)} to book${share ? ` + ${pct(share, 0)} share` : ''}</em>
      ${deal?.status === 'open' ? `<small class="pos">${G.describeTerms(deal.terms, !!v.revShare)}</small>` : ''}</button>`;
  }).join('');
  const ready = G.venueAvailable(s, pv.venue);
  return `<main class="grid">
    <section class="col">
      <div class="card flush"><div class="track-slot"></div></div>
      <div class="card">
        <h2>Validation gates</h2>
        <p class="muted">Quality gates use your last three events. Meet all six before the pilot window closes.</p>
        <ul class="gates">${k.gates.map((g) => `<li class="${g.pass ? 'pass' : ''}"><span>${g.pass ? '✓' : '○'}</span>${g.label}<b>${g.value}</b></li>`).join('')}</ul>
        ${bar(k.heats / D.PILOT_GATES.heats)}
        ${passed ? `<button class="primary big wide" data-act="finishPilot">Pilot validated — raise funding</button>` : ''}
      </div>
      ${last ? `<div class="card"><h2>Last event · ${last.venue}</h2>
        <div class="kpis"><div><small>Heats</small><b>${last.heats}/${last.capacity}</b></div><div><small>Revenue</small><b>${money(last.revenue)}</b></div><div><small>Costs</small><b>${money(last.costs)}</b></div><div><small>Profit</small><b>${signed(last.profit)}</b></div></div>
        ${last.notes.map((n) => `<p class="note">${n}</p>`).join('')}</div>` : `<div class="card"><h2>Your pilot kit</h2>${lines(D.PILOT_KIT.map((x) => ({ label: x.name, amount: x.cost })))}<p class="muted">You started with ${money(D.FOUNDER_CASH)} of founder cash.</p></div>`}
    </section>
    <section class="col">
      ${over ? `<div class="card"><h2>Pilot window closed</h2><p>You met every gate. Raise your launch funding to continue.</p></div>` : `
      <div class="card">
        <h2>Book a pilot weekend</h2>
        <p class="muted">Meet each venue's contact to unlock it. Two 4-hour blocks on 4 rigs. Booking cost includes rent, a 1-day liability rider and the pit helper if hired.</p>
        <div class="venues">${venues}</div>
      </div>
      <div class="card">
        <h2>Event setup</h2>
        ${slider('pilot.price', 'Heat price', p.price, 10, 24, 1, FMT['pilot.price'], 'Test $15 against $18. Only $15+ counts toward willingness to pay.')}
        ${slider('pilot.speedCap', 'Novice speed cap', p.speedCap, 10, 100, 5, FMT['pilot.speedCap'], '30–50% keeps crashes and motion sickness down.')}
        ${toggle('pilot.helper', 'Pit helper ($15/hr)', p.helper, 'Without a helper you run staggered time trials at 60% capacity, with more crashes and fewer repeat drivers.')}
        <div class="forecast">
          <div><small>Expected heats</small><b>${Math.round(pv.heats)} / ${pv.capacity}</b></div>
          <div><small>Expected profit</small><b>${signed(pv.profit)}</b></div>
          <div><small>Crash risk</small><b class="${pv.crash > D.PILOT_GATES.crash ? 'neg' : 'pos'}">${pct(pv.crash)}</b></div>
          <div><small>Sickness risk</small><b class="${pv.sickness >= D.PILOT_GATES.sickness ? 'neg' : 'pos'}">${pct(pv.sickness)}</b></div>
        </div>
        ${passed ? `<button class="primary big wide" data-act="finishPilot">Raise funding</button>` : ''}
        ${!ready ? (G.stuckInPilot(s)
          ? `<p class="note">Every available contact turned you down.</p><button class="primary big wide" data-act="waitPilot">Regroup until next weekend</button>`
          : `<p class="note">Meet a venue contact above to unlock your first booking.</p>`)
        : `<div class="play-row">
          <button class="${passed ? '' : 'primary '}big" data-act="liveShift" ${s.cash < pv.fixed ? 'disabled' : ''}>▶ Play live shift</button>
          <button class="big" data-act="pilotEvent" ${s.cash < pv.fixed ? 'disabled' : ''}>Auto-run weekend</button>
        </div>
        <p class="muted">A good live shift cuts crashes and boosts turnout. Auto-run gives the normal result.</p>`}
        ${ready && s.cash < pv.fixed ? `<p class="note neg">You need ${money(pv.fixed)} to book this. Pick a cheaper venue or drop the helper.</p>` : ''}
      </div>`}
      ${demoCard(s)}
      <div class="card">
        <h2>Pit upgrades</h2>
        <div class="list">
          <div class="item"><div><b>HDZero indoor bench test</b><small>Kit already purchased. Required before ordering the Phase 2 fleet.</small></div>
            <button data-act="bench" ${p.benchTested ? 'disabled' : ''}>${p.benchTested ? 'Passed' : 'Run test'}</button></div>
          ${D.PILOT_UPGRADES.map((u) => {
            const has = p.upgrades.includes(u.id);
            return `<div class="item"><div><b>${u.name}</b><small>${u.blurb}</small></div><button data-act="pilotUp" data-id="${u.id}" ${has || s.cash < u.cost ? 'disabled' : ''}>${has ? 'Installed' : money(u.cost)}</button></div>`;
          }).join('')}
        </div>
      </div>
    </section>
  </main>`;
}

function buildoutScreen(s: G.GameState) {
  const b = s.build;
  const sum = G.buildoutSummary(b);
  track.view = { mode: 'flagship', cars: 6, rigs: 6, spares: 2, speed: 0.4, glass: false, bar: false, outdoor: false, busy: 0.3, surface: D.SURFACES.find((x) => x.id === b.surface)!.name };
  return `<main class="grid">
    <section class="col">
      <div class="card">
        <h2>Launch funding · ${money(sum.funding)}</h2>
        <p class="muted">Covers the flagship buildout plus a six-month operating reserve.</p>
        ${choice('build', 'funding', (Object.keys(D.FUNDING) as D.Funding[]).map((id) => ({ id, ...D.FUNDING[id] })), b.funding)}
        <h3>Location</h3>
        ${choice('build', 'zone', D.TAX_ZONES.map((z) => ({ id: z.id, name: z.name, blurb: `${(z.rate * 100).toFixed(2)}% occupational tax${z.demand < 1 ? ` · ${pct(1 - z.demand, 0)} less traffic` : ' · best traffic'}` })), b.zone)}
        <h3>Track surface</h3>
        ${choice('build', 'surface', D.SURFACES.map((x) => ({ id: x.id, name: x.name, blurb: `${money(x.floor + x.barriers)} · ${x.blurb}` })), b.surface)}
      </div>
      <div class="card flush"><div class="track-slot"></div></div>
    </section>
    <section class="col">
      <div class="card">
        <h2>Buildout budget</h2>
        <p class="muted">Uncheck optional items to keep more cash. Each cut has a cost later.</p>
        <div class="capex">${D.CAPEX.map((c) => {
          const surf = D.SURFACES.find((x) => x.id === b.surface)!;
          const cost = c.id === 'floor' ? surf.floor : c.id === 'barriers' ? surf.barriers : c.cost;
          const on = !b.skipped.includes(c.id);
          return `<label class="cx ${on ? '' : 'off'}"><input type="checkbox" data-capex="${c.id}" ${on ? 'checked' : ''} ${c.optional ? '' : 'disabled'}>
            <span>${c.name}${c.optional ? `<small class="${on ? '' : 'neg'}">${on ? 'If cut: ' : ''}${c.optional}</small>` : ''}</span><b>${money(cost)}</b></label>`;
        }).join('')}</div>
        <div class="totals">
          <div><span>Startup CapEx</span><b>${money(sum.capex)}</b></div>
          <div><span>Operating reserve</span><b>${money(sum.reserve)}</b></div>
          <div><span>Monthly loan payment</span><b>${money(sum.payment)}</b></div>
          <div><span>Fixed costs (plan)</span><b>${money(D.PLAN_FIXED)}/mo</b></div>
        </div>
        ${G.hasAccess(s, 'flagship')
          ? `<p class="note pos">Lease agreed with ${sceneFor('flagship')!.name}: ${G.describeTerms(G.termsFor(s, 'flagship'))}.</p><button class="primary big wide" data-act="launch">Sign the lease and open</button>`
          : `<button class="primary big wide" data-act="meet" data-id="landlord">Meet the landlord, ${sceneFor('flagship')!.name}</button>`}
      </div>
    </section>
  </main>`;
}

function chart(s: G.GameState) {
  const h = s.history;
  if (!h.length) return `<p class="muted">Run your first month to see results here.</p>`;
  const W = 600, H = 180;
  const max = Math.max(1, ...h.map((r) => Math.max(r.totalRevenue, r.totalCosts)));
  const bw = Math.min(40, (W - 50) / Math.max(12, h.length));
  const axis = [0, 0.5, 1].map((f) => { const yy = H - f * (H - 20); return `<line x1="48" x2="${W}" y1="${yy}" y2="${yy}" stroke="#263043"/><text x="44" y="${Math.max(10, yy)}" fill="#93a0b5" font-size="10" text-anchor="end">$${Math.round(max * f / 1000)}k</text>`; }).join('');
  const bars = h.map((r, i) => {
    const rh = (r.totalRevenue / max) * (H - 20), ch = (r.totalCosts / max) * (H - 20);
    return `<rect x="${50 + i * bw + 1}" y="${H - rh}" width="${bw * 0.55}" height="${rh}" fill="#38bdf8"><title>${r.label}: ${money(r.totalRevenue)} revenue</title></rect>
      <rect x="${50 + i * bw + 1 + bw * 0.55}" y="${H - ch}" width="${bw * 0.35}" height="${ch}" fill="#e5383b"><title>${r.label}: ${money(r.totalCosts)} costs</title></rect>`;
  }).join('');
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Monthly revenue and costs">${axis}${bars}</svg>
    <p class="legend"><i style="background:#38bdf8"></i>Revenue <i style="background:#e5383b"></i>Operating costs · ${h[0].label} to ${h[h.length - 1].label}</p>`;
}

function tips(s: G.GameState, f: G.Forecast) {
  const o = s.ops, t: string[] = [];
  if (!o.leagueNights) t.push('League nights are off. Add them in Sales to fill slow weekdays.');
  if (!o.membership) t.push('Memberships are off. Turn on the $79 monthly pass in Sales.');
  if (!o.privateEvents) t.push('Private Grand Prix events are off. Enable them in Sales.');
  if (s.condition < 60) t.push('Fleet condition is low. Run an overhaul in Fleet.');
  if (s.cars - G.activeRigs(s) < Math.ceil(G.activeRigs(s) / 3)) t.push('Too few spare cars. Buy more in Fleet.');
  if (s.batteries < G.activeRigs(s) * 3) t.push('You need 3 battery packs per active rig.');
  if (o.techHours < G.monthlyHours(s)) t.push('Your RC tech does not cover all open hours.');
  if (o.speedCap > 50) t.push('The novice speed cap is above 50%, which drives up crash wear.');
  if (f.demand > f.heats * 1.1) t.push('Demand exceeds what you can serve. Consider another cockpit or higher prices.');
  if (s.month >= D.PHASE3_MONTH && !G.hasUp(s, 'bar')) t.push('Phase 3 is unlocked. Build the bar & kitchen in Fleet.');
  if (G.hasUp(s, 'bar') && !G.hasUp(s, 'louisville')) t.push(`Save ${money(D.UPGRADES.find((u) => u.id === 'louisville')!.cost)} to open the Louisville location${s.month < D.LOUISVILLE_MONTH ? ` from month ${D.LOUISVILLE_MONTH}` : ''}.`);
  return t;
}

function opsTab(s: G.GameState) {
  const o = s.ops;
  const hrs = G.monthlyHours(s);
  return `
    <h3>Open hours</h3>
    ${choice('ops', 'hours', D.HOURS_OPTIONS.map((h) => ({ id: h.id, name: h.name, blurb: h.id === 'plan' ? 'Tue–Thu 12–9, Fri 12–11, Sat 10–11, Sun 12–8' : `${h.demand > 1 ? '+' : ''}${Math.round((h.demand - 1) * 100)}% demand` })), o.hours)}
    <h3>Staffing</h3>
    ${slider('ops.techHours', 'Track marshal / RC tech ($19.51/hr)', o.techHours, 0, 400, 4, FMT['ops.techHours'], `Cover all ${hrs} open hours to avoid downtime.`)}
    ${slider('ops.hostHours', 'Front desk host ($15/hr)', o.hostHours, 0, 300, 5, FMT['ops.hostHours'], 'Hosts keep peak-time guests happy.')}
    ${toggle('ops.paidGM', `Hire a paid general manager (${money(D.PAID_GM)}/mo)`, o.paidGM, 'The plan assumes an unpaid founder. A paid GM steadily lifts reputation.')}
    <p class="muted">Monthly payroll with 18% burden: <b>${money(G.staffingCost(o))}</b></p>
    <h3>Driving</h3>
    ${slider('ops.speedCap', 'Novice speed cap', o.speedCap, 10, 100, 5, FMT['ops.speedCap'], `Crash rate ${pct(G.opsCrash(s))} · wear $${G.wearPerHeat(s).toFixed(2)}/heat (plan $1.50)`)}`;
}

function salesTab(s: G.GameState, f: G.Forecast) {
  const o = s.ops;
  const idx = o.price / 18;
  return `
    ${slider('ops.price', 'Arrive & Drive single heat', o.price, 10, 28, 1, FMT['ops.price'], 'Plan price is $18. Louisville karting charges $25. Other products scale with this price.')}
    ${toggle('ops.bundles', 'Multi-heat bundles', o.bundles, `2-pack ${money(32 * idx)} · 3-pack ${money(42 * idx)}. More walk-ins at a lower yield.`)}
    ${slider('ops.leagueNights', 'Weekly league nights', o.leagueNights, 0, 3, 1, FMT['ops.leagueNights'], `${money(30 * idx)} per driver for 3 heats + qualifying.`)}
    ${toggle('ops.membership', 'Founding member pass ($79/mo)', o.membership, `${s.members || (o.membership ? Math.round(G.memberGoal(s) * 0.5) : 0)} members · 6 heats each per month.`)}
    ${toggle('ops.privateEvents', 'Private Grand Prix events', o.privateEvents, `1-hr ${money(269 * idx)} · 2-hr ${money(479 * idx)} plus hospitality add-ons.`)}
    ${o.privateEvents ? slider('ops.outreach', 'Corporate & Fort Knox outreach', o.outreach, 0, 1500, 50, FMT['ops.outreach'], `About ${f.events.one.toFixed(1)} one-hour and ${f.events.two.toFixed(1)} two-hour events expected.`) : ''}
    <h3>Marketing</h3>
    ${slider('ops.marketing', 'Monthly marketing budget', o.marketing, 0, 5000, 100, FMT['ops.marketing'], `Plan budget is $1,500. Marketing reach is ${pct(s.awareness, 0)} of the plan level.`)}
    ${choice('ops', 'channel', D.CHANNELS, o.channel)}`;
}

function fleetTab(s: G.GameState) {
  const act = G.activeRigs(s);
  const up = (u: D.Upgrade) => {
    const st = G.upgradeStatus(s, u);
    const fin = u.id === 'bar' && (st === null || st === 'Not enough cash');
    const down = u.cost * D.BAR_DOWN;
    if (st === 'Meet the broker first') {
      const err = G.canMeet(s, 'louisville');
      return `<div class="item"><div><b>${u.name} · ${money(u.cost)}</b><small>${u.blurb}</small></div>
      <div class="btns"><button class="primary" data-act="meet" data-id="louisville" ${err ? 'disabled' : ''}>${err ?? 'Meet the broker'}</button></div></div>`;
    }
    return `<div class="item"><div><b>${u.name} · ${money(u.cost)}</b><small>${u.blurb}</small></div>
      <div class="btns"><button data-act="upgrade" data-id="${u.id}" ${st ? 'disabled' : ''}>${st ?? 'Buy'}</button>
      ${fin ? `<button data-act="finance" ${s.cash < down ? 'disabled' : ''} title="30% down, rest over 36 months">Finance (${money(down)} down)</button>` : ''}</div></div>`;
  };
  return `
    <div class="kpis"><div><small>Cockpits</small><b>${s.rigs}/${D.MAX_RIGS}</b></div><div><small>Cars</small><b>${s.cars}</b></div><div><small>Spares</small><b>${s.cars - act}</b></div><div><small>LiPo packs</small><b>${s.batteries}</b></div></div>
    <div class="row"><span>Fleet condition</span><b>${Math.round(s.condition)}%</b></div>${bar(s.condition / 100, s.condition < 50 ? 'bad' : '')}
    <div class="btns wrap">
      <button data-act="overhaul" ${s.condition >= 95 || s.cash < G.overhaulCost(s) ? 'disabled' : ''}>${s.condition >= 95 ? 'Fleet in good shape' : `Overhaul ${money(G.overhaulCost(s))}`}</button>
      <button data-act="fleet" data-id="rig" ${s.rigs >= D.MAX_RIGS || s.cash < D.RIG_COST ? 'disabled' : ''}>+ Cockpit ${money(D.RIG_COST)}</button>
      <button data-act="fleet" data-id="car" ${s.cars >= 14 || s.cash < D.CAR_COST ? 'disabled' : ''}>+ Car ${money(D.CAR_COST)}</button>
      <button data-act="fleet" data-id="battery" ${s.batteries >= 48 || s.cash < D.BATTERY_COST * 6 ? 'disabled' : ''}>+ 6 packs ${money(D.BATTERY_COST * 6)}</button>
    </div>
    <p class="muted">Each cockpit runs 4 heats an hour. Keep one spare car per three rigs and three packs per rig.</p>
    <h3>Upgrades</h3><div class="list">${D.UPGRADES.filter((u) => !u.phase3).map(up).join('')}</div>
    <h3>Phase 3 expansion</h3><div class="list">${D.UPGRADES.filter((u) => u.phase3).map(up).join('')}</div>`;
}

function financeTab(s: G.GameState, f: G.Forecast) {
  const y = Math.min(2, Math.floor((s.month - 1) / 12));
  const yr = s.history.filter((r) => Math.floor((r.month - 1) / 12) === y);
  const ebitda = yr.reduce((a, r) => a + r.ebitda, 0);
  const rev = G.revenueLines(f);
  return `
    <div class="kpis">
      <div><small>Year ${y + 1} EBITDA</small><b>${signed(ebitda)}</b></div>
      <div><small>Plan full-year</small><b>${money(D.SCENARIOS[s.scenario].planEbitda[y])}</b></div>
      <div><small>SBA loan</small><b>${money(s.loanBalance)}</b></div>
      <div><small>Equipment loan</small><b>${money(s.equipBalance)}</b></div>
    </div>
    ${s.loanBalance > 0 ? `<button data-act="payLoan" ${s.cash < Math.min(10000, s.loanBalance) ? 'disabled' : ''}>Pay ${money(Math.min(10000, s.loanBalance))} toward the SBA loan</button>` : ''}
    <div class="two">
      <div><h3>Expected revenue</h3>${lines(rev)}</div>
      <div><h3>Expected costs</h3>${lines([...f.fixed, ...f.variable])}</div>
    </div>
    <p class="muted">Kentucky's 6% sales tax is charged on top of ticket prices at the register.</p>
    <h3>Business plan price menu</h3>
    <table class="ledger">${D.PRODUCTS.map((p) => `<tr><td>${p.name}</td><td>${money(p.price)} · $${p.perHeat.toFixed(2)}/heat</td></tr>`).join('')}</table>`;
}

function demoCard(s: G.GameState) {
  const ok = G.canDemo(s);
  return `<div class="card demo"><div><h2>Demo heat</h2><p class="muted">${s.phase === 'pilot' ? 'Drive a car yourself to attract QR signups and build reputation.' : 'Drive a showcase lap to build buzz for this month.'} Once per turn.</p></div>
    <button class="big" data-act="demo" ${ok ? '' : 'disabled'}>${ok ? '🏁 Drive' : 'Done this turn'}</button></div>`;
}

function leagueTab(s: G.GameState) {
  const rows = [...s.league].sort((a, b) => b.points - a.points);
  const top = Math.max(1, rows[0].points);
  return `<h3>RS200 Rally League</h3>
    <p class="muted">${s.ops.leagueNights ? `Season ends in month ${Math.ceil(s.month / 3) * 3}. Each finished season lifts reputation.` : 'Turn on league nights in Sales to start a season.'}</p>
    <p class="muted">${s.sponsored ? `You sponsor <b>${s.sponsored}</b>. A title pays $3,000 and +3 reputation.` : `Sponsor a driver for ${money(G.SPONSOR_COST)}. If they win the season, you earn $3,000 and +3 reputation.`}</p>
    <ol class="standings">${rows.map((d, i) => `<li><span>${i + 1}</span><i style="background:${d.color}"></i><b>${d.name}</b><div class="bar"><i style="width:${(d.points / top) * 100}%;background:${d.color}"></i></div><em>${d.points}</em>
      ${s.sponsored === d.name ? '<span class="pos">★</span>' : `<button data-act="sponsor" data-id="${d.name}" ${s.sponsored || !s.ops.leagueNights || s.cash < G.SPONSOR_COST ? 'disabled' : ''}>Sponsor</button>`}</li>`).join('')}</ol>
    <h3>Achievements · ${s.achievements.length} / ${G.ACHIEVEMENTS.length}</h3>
    <div class="badges">${G.ACHIEVEMENTS.map((a) => `<div class="badge ${s.achievements.includes(a.id) ? 'got' : ''}"><b>${a.name}</b><small>${a.desc}</small></div>`).join('')}</div>
    <h3>Venue partners</h3>
    <ul class="log">${SCENES.filter((sc) => s.deals[sc.id]?.status === 'open').map((sc) => `<li>${sc.name} · ${sc.place} · ${G.describeTerms(s.deals[sc.id].terms, sc.id === 'foodhall' || sc.id === 'hubhaus')}</li>`).join('') || '<li>None yet.</li>'}</ul>`;
}

function operateScreen(s: G.GameState) {
  const f = G.forecast(s);
  const rev = G.sum(G.revenueLines(f));
  const cost = G.sum(f.fixed) + G.sum(f.variable);
  const be = G.breakEvenHeats(s, f);
  const act = G.activeRigs(s);
  const util = f.capacity ? f.heats / f.capacity : 0;
  track.view = { mode: 'flagship', cars: Math.max(1, Math.round(act * Math.min(1, 0.3 + util * 1.5))), rigs: s.rigs, spares: s.cars - act, speed: s.ops.speedCap / 100, glass: G.hasUp(s, 'glass'), bar: G.hasUp(s, 'bar'), outdoor: false, busy: util * 1.6, surface: D.SURFACES.find((x) => x.id === s.build.surface)!.name };
  const t = tips(s, f);
  const tabs: [Tab, string][] = [['ops', 'Operations'], ['sales', 'Sales'], ['fleet', 'Fleet & upgrades'], ['league', 'League'], ['finance', 'Finance']];
  const body = tab === 'ops' ? opsTab(s) : tab === 'sales' ? salesTab(s, f) : tab === 'fleet' ? fleetTab(s) : tab === 'league' ? leagueTab(s) : financeTab(s, f);
  const last = s.history[s.history.length - 1];
  return `<main class="grid">
    <section class="col">
      <div class="card flush"><div class="track-slot"></div>
        <div class="kpis pad">
          <div><small>Forecast heats</small><b>${num(f.heats)}</b></div>
          <div><small>Utilization</small><b>${pct(util)}</b></div>
          <div><small>Break-even</small><b>${isFinite(be) ? num(be) : '—'}</b></div>
          <div><small>Forecast EBITDA</small><b>${signed(rev - cost)}</b></div>
        </div>
      </div>
      <div class="card">
        <h2>Goals by month ${D.GAME_MONTHS}</h2>
        <ul class="goals">${G.goals(s).map((g) => `<li class="${g.pass ? 'pass' : ''}"><div class="row"><span>${g.pass ? '✓ ' : ''}${g.label}</span><b>${g.value}</b></div>${bar(g.progress, g.pass ? 'good' : '')}</li>`).join('')}</ul>
      </div>
      <div class="card"><h2>Performance</h2>${chart(s)}
        ${last ? `<button data-act="report">View ${last.label} report</button>` : ''}</div>
      <div class="card"><h2>News</h2>
        ${s.modifiers.map((m) => `<span class="chip ${m.demand < 1 ? 'neg' : 'pos'}">${m.label} ${m.demand > 1 ? '+' : ''}${Math.round((m.demand - 1) * 100)}% · ${m.months} mo</span>`).join('')}
        <ul class="log">${s.log.slice(0, 6).map((l) => `<li>${l}</li>`).join('')}</ul></div>
    </section>
    <section class="col">
      <div class="card sticky">
        <div class="row"><div><small class="muted">Next month</small><h2>${G.monthLabel(s.month)}</h2></div>
        <div class="btns"><button class="primary big" data-act="liveShift">▶ Live shift</button><button class="big" data-act="next">Auto-run month ${s.month}</button></div></div>
        ${t.length ? `<ul class="tips">${t.slice(0, 4).map((x) => `<li>${x}</li>`).join('')}</ul>` : `<p class="muted">Everything looks on track.</p>`}
      </div>
      ${demoCard(s)}
      <div class="card">
        <div class="tabs" role="tablist">${tabs.map(([id, n]) => `<button role="tab" aria-selected="${tab === id}" class="${tab === id ? 'on' : ''}" data-act="tab" data-id="${id}">${n}</button>`).join('')}</div>
        <div class="tabbody">${body}</div>
      </div>
    </section>
  </main>`;
}

function endScreen(s: G.GameState) {
  const won = s.phase === 'won';
  const heats = s.history.reduce((a, r) => a + r.heats, 0) + s.pilot.results.reduce((a, r) => a + r.heats, 0);
  const rev = s.history.reduce((a, r) => a + r.totalRevenue, 0) + s.pilot.results.reduce((a, r) => a + r.revenue, 0);
  const ebitda = s.history.reduce((a, r) => a + r.ebitda, 0) + s.pilot.results.reduce((a, r) => a + r.profit, 0);
  return `<main class="end ${won ? 'won' : 'lost'}">
    <div class="card">
      <p class="eyebrow">${won ? 'Checkered flag' : 'Red flag'}</p>
      <h1>${won ? 'You built Loose RC' : 'Business closed'}</h1>
      <p class="lede">${s.outcome}</p>
      <div class="kpis">
        <div><small>Score</small><b>${num(G.score(s))}</b></div>
        <div><small>Heats run</small><b>${num(heats)}</b></div>
        <div><small>Revenue</small><b>${money(rev)}</b></div>
        <div><small>Operating profit</small><b>${money(ebitda)}</b></div>
      </div>
      ${s.history.length ? chart(s) : ''}
      <div class="actions"><button class="primary big" data-act="again">Play again</button></div>
    </div>
  </main>`;
}

function modalView(s: G.GameState | null) {
  if (s?.meeting) return cutscene(s);
  if (s?.phase === 'operate' && s.decision && modal !== 'report') {
    const d = s.decision;
    return `<div class="overlay"><div class="modal" role="dialog" aria-modal="true" aria-label="${d.title}"><p class="eyebrow">Decision</p><h2>${d.title}</h2><p>${d.body}</p>
      <div class="choices">${d.options.map((o) => `<button class="choice" data-act="decide" data-id="${o.id}"><b>${o.label}</b><small>${o.detail}</small></button>`).join('')}</div></div></div>`;
  }
  if (modal === 'help') return `<div class="overlay"><div class="modal" role="dialog" aria-modal="true" aria-label="How to play"><h2>How to play</h2>
    <ol class="help">
      <li><b>Meetings.</b> Meet each venue's contact and choose what to say. Your answers decide whether the venue opens and on what terms.</li>
      <li><b>Live play.</b> Play a live pit shift to handle crashes and battery swaps, or drive a demo heat yourself.</li>
      <li><b>Pilot.</b> Book venues around Elizabethtown, set a price and novice speed cap, and run up to ${D.PILOT_TURNS} pilot weekends. Hit 600 paid heats and the quality gates.</li>
      <li><b>Buildout.</b> Choose your funding, location, track surface and equipment. The default budget matches the business plan exactly.</li>
      <li><b>Flagship.</b> Each turn is one month. Turn on leagues, memberships and private events, manage staff and marketing, and keep the fleet maintained.</li>
      <li><b>Expansion.</b> From month ${D.PHASE3_MONTH}, build the bar & kitchen. From month ${D.LOUISVILLE_MONTH}, open in Louisville.</li>
    </ol>
    <p><b>Win</b> by completing every goal within ${D.GAME_MONTHS} months. <b>Lose</b> if cash runs out, the pilot fails, reputation collapses, or time runs out.</p>
    <p class="muted">Progress saves automatically in this browser.</p>
    <button class="primary" data-act="close">Got it</button></div></div>`;
  if (modal === 'reset') return `<div class="overlay"><div class="modal" role="dialog" aria-modal="true" aria-label="Restart"><h2>Restart?</h2><p>Your current business will be discarded.</p>
    <div class="actions"><button class="danger" data-act="again">Discard and restart</button><button data-act="close">Keep playing</button></div></div></div>`;
  if (modal === 'report' && s && s.history.length) {
    const r = s.history[s.history.length - 1];
    return `<div class="overlay"><div class="modal wide" role="dialog" aria-modal="true" aria-label="Monthly report"><p class="eyebrow">Month ${r.month} report</p><h2>${r.label}</h2>
      <div class="kpis"><div><small>Heats</small><b>${num(r.heats)}</b></div><div><small>Utilization</small><b>${pct(r.util)}</b></div><div><small>Yield / heat</small><b>$${r.yieldPerHeat.toFixed(2)}</b></div><div><small>Net cash</small><b>${signed(r.netCash)}</b></div></div>
      ${r.news.map((n) => `<p class="note">${n}</p>`).join('')}
      <div class="two"><div><h3>Revenue ${money(r.totalRevenue)}</h3>${lines(r.revenue)}<h3>EBITDA ${money(r.ebitda)}</h3>${r.below.length ? `<p class="muted">Paid after EBITDA</p>${lines(r.below)}` : ''}</div>
      <div><h3>Costs ${money(r.totalCosts)}</h3>${lines(r.costs)}</div></div>
      <button class="primary" data-act="close">Continue</button></div></div>`;
  }
  return '';
}

function selectorFor(el: HTMLElement): string | null {
  const keys = ['act', 'id', 'key', 'range', 'capex'].filter((k) => el.dataset[k] !== undefined);
  return keys.length ? keys.map((k) => `[data-${k}="${CSS.escape(el.dataset[k]!)}"]`).join('') : null;
}

function render() {
  const y = window.scrollY;
  const prev = document.activeElement as HTMLElement | null;
  const hadModal = !!app.querySelector('.modal, .cutscene');
  const focusSel = prev && app.contains(prev) ? selectorFor(prev) : null;
  const capexY = app.querySelector('.capex')?.scrollTop ?? 0;
  const s = state;
  let html: string;
  if (!s) {
    track.view = { mode: 'flagship', cars: 6, rigs: 6, spares: 2, speed: 0.6, glass: true, bar: true, outdoor: false, busy: 0.8 };
    html = titleScreen();
  } else if (s.phase === 'won' || s.phase === 'lost') html = endScreen(s);
  else html = header(s) + (s.phase === 'pilot' ? pilotScreen(s) : s.phase === 'buildout' ? buildoutScreen(s) : operateScreen(s));
  app.innerHTML = html + modalView(s);
  app.querySelector('.track-slot')?.appendChild(track.canvas);
  const cx = app.querySelector('.capex'); if (cx) cx.scrollTop = capexY;
  window.scrollTo(0, y);
  const dlg = app.querySelector<HTMLElement>('.modal, .cutscene');
  if (dlg) {
    for (const c of Array.from(app.children)) if (!c.classList.contains('overlay') && !c.classList.contains('cutscene')) (c as HTMLElement).inert = true;
    const inside = focusSel ? dlg.querySelector<HTMLElement>(focusSel) : null;
    (inside ?? dlg.querySelector<HTMLElement>('button.primary, button:not(:disabled)'))?.focus({ preventScroll: true });
  } else if (focusSel && !hadModal) {
    (app.querySelector(focusSel) as HTMLElement | null)?.focus({ preventScroll: true });
  } else if (hadModal) {
    app.querySelector<HTMLElement>('[data-act=liveShift], [data-act=next], [data-act=pilotEvent], [data-act=launch], [data-act=start]')?.focus({ preventScroll: true });
  }
}

let seenAch = 0;
function commit(err?: string | null, ok?: string) {
  const n = state?.achievements.length ?? 0;
  if (state && n > seenAch && !err) {
    const a = G.ACHIEVEMENTS.find((x) => x.id === state!.achievements[n - 1]);
    toast(`🏆 ${a?.name}${ok ? ` · ${ok}` : ''}`, true);
  } else if (err) toast(err);
  else if (ok) toast(ok, true);
  seenAch = n;
  save();
  render();
}

app.addEventListener('click', (e) => {
  const el = (e.target as HTMLElement).closest<HTMLElement>('[data-act]');
  if (!el) return;
  const { act, id = '', key = '' } = el.dataset;
  const s = state;
  switch (act) {
    case 'scenario': scenario = id as D.Scenario; return render();
    case 'start': toastEl.classList.remove('show'); state = G.newGame(scenario); seenAch = 0; tab = 'ops'; modal = 'help'; window.scrollTo(0, 0); return commit();
    case 'continue': state = load(); seenAch = state?.achievements.length ?? 0; try { const t = localStorage.getItem(SAVE + '-tab') as Tab; if (['ops', 'sales', 'fleet', 'finance', 'league'].includes(t)) tab = t; } catch { /* ignore */ } return render();
    case 'help': modal = 'help'; return render();
    case 'close': modal = ''; return render();
    case 'reset': modal = 'reset'; return render();
    case 'home': state = null; modal = ''; return render();
    case 'again': state = null; modal = ''; save(); window.scrollTo(0, 0); return render();
  }
  if (!s) return;
  switch (act) {
    case 'venue': s.pilot.venue = id; return commit();
    case 'meet': toastEl.classList.remove('show'); return commit(G.startMeeting(s, id));
    case 'nextBeat': G.advanceMeeting(s); return commit();
    case 'choose': return commit(G.chooseMeeting(s, Number(id)));
    case 'closeMeeting': G.closeMeeting(s); return commit();
    case 'leaveMeeting': G.leaveMeeting(s); return commit();
    case 'waitPilot': return commit(G.waitPilotTurn(s));
    case 'liveShift': return startLive(s);
    case 'demo': return startDemo(s);
    case 'sponsor': return commit(G.sponsorDriver(s, id), `Sponsoring ${id}`);
    case 'toggle':
      if (key === 'pilot.helper') s.pilot.helper = !s.pilot.helper;
      else { const k = key.slice(4) as keyof G.Ops; G.setOps(s, k, !s.ops[k] as never); }
      return commit();
    case 'pilotEvent': { const r = G.runPilotEvent(s); return typeof r === 'string' ? commit(r) : commit(null, r.cancelled ? 'Rain cancelled the pop-up.' : `Ran ${r.heats} heats · ${money(r.profit)} profit`); }
    case 'pilotUp': return commit(G.buyPilotUpgrade(s, id), `Installed ${D.PILOT_UPGRADES.find((u) => u.id === id)?.name}`);
    case 'bench': return commit(G.runBenchTest(s), 'HDZero bench test passed');
    case 'finishPilot': { const r = G.finishPilot(s); window.scrollTo(0, 0); return commit(r); }
    case 'build': (s.build as unknown as Record<string, string>)[key] = id; return commit();
    case 'launch': { const r = G.launch(s); tab = 'sales'; try { localStorage.setItem(SAVE + '-tab', tab); } catch { /* ignore */ } window.scrollTo(0, 0); return commit(r); }
    case 'tab': tab = id as Tab; try { localStorage.setItem(SAVE + '-tab', tab); } catch { /* ignore */ } return render();
    case 'ops': G.setOps(s, key as keyof G.Ops, id as never); return commit();
    case 'fleet': return commit(G.buyFleet(s, id as 'rig'), id === 'rig' ? 'Added a cockpit' : id === 'car' ? 'Added a car' : 'Added 6 LiPo packs');
    case 'overhaul': return commit(G.overhaul(s), 'Fleet overhauled');
    case 'upgrade': return commit(G.buyUpgrade(s, id), `Installed ${D.UPGRADES.find((u) => u.id === id)?.name}`);
    case 'finance': return commit(G.buyUpgrade(s, 'bar', true), 'Bar & kitchen financed and opened');
    case 'payLoan': return commit(G.payDownLoan(s, 10000), 'Loan payment made');
    case 'report': modal = 'report'; return render();
    case 'decide': { const e2 = G.resolveDecision(s, id); return commit(e2, s.log[0]); }
    case 'next': {
      const r = G.nextMonth(s);
      if (typeof r === 'string') return commit(r);
      if (s.phase === 'operate') modal = 'report';
      return commit();
    }
  }
});

function startLive(s: G.GameState) {
  const pilot = s.phase === 'pilot';
  app.inert = true;
  playShift({
    cars: pilot ? 4 : G.activeRigs(s),
    crashRate: pilot ? G.pilotPreview(s).crash : G.opsCrash(s),
    spares: pilot ? 1 : s.cars - G.activeRigs(s),
    onDone: (perf) => {
      app.inert = false;
      if (perf === null) return render();
      const res = G.applyLive(s, perf);
      if (pilot) {
        const r = G.runPilotEvent(s);
        return typeof r === 'string' ? commit(r) : commit(null, `${res.label} · ${r.heats} heats · ${money(r.profit)}`);
      }
      const r = G.nextMonth(s);
      if (typeof r === 'string') return commit(r);
      r.news.unshift(`${res.label} on the live pit shift.`);
      if (s.phase === 'operate') modal = 'report';
      commit();
    },
  });
}

function startDemo(s: G.GameState) {
  app.inert = true;
  playDemo({
    onDone: (r) => {
      app.inert = false;
      if (!r) return render();
      commit(null, G.applyDemo(s, r.laps, r.crashes));
    },
  });
}

app.addEventListener('input', (e) => {
  const el = e.target as HTMLInputElement;
  const key = el.dataset.range;
  if (!key) return;
  const out = app.querySelector(`[data-out="${key}"]`);
  if (out) out.textContent = FMT[key](Number(el.value));
});

app.addEventListener('change', (e) => {
  const el = e.target as HTMLInputElement;
  const s = state;
  if (!s) return;
  if (el.dataset.capex) {
    const id = el.dataset.capex;
    s.build.skipped = el.checked ? s.build.skipped.filter((x) => x !== id) : [...s.build.skipped, id];
    return commit();
  }
  const key = el.dataset.range;
  if (!key) return;
  const v = Number(el.value);
  if (key === 'pilot.price') s.pilot.price = v;
  else if (key === 'pilot.speedCap') s.pilot.speedCap = v;
  else G.setOps(s, key.slice(4) as keyof G.Ops, v as never);
  commit();
});

document.addEventListener('keydown', (e) => {
  if (state?.meeting && /^[1-3]$/.test(e.key)) {
    const b = app.querySelector<HTMLButtonElement>(`[data-act=choose][data-n="${e.key}"]`);
    if (b && !b.disabled) b.click();
    return;
  }
  if (e.key === 'Escape' && modal && (!state?.decision || modal === 'report')) { modal = ''; render(); }
});

render();
