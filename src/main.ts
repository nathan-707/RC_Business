import './style.css';
import * as D from './sim/data';
import * as G from './sim/game';
import { cutscene } from './cutscene';
import { playDemo } from './live';
import { SCENES, sceneFor } from './sim/scenes';
import { loungeQuips, pilotQuips, pick, venueLines, type Quip } from './sim/chatter';
import { LOOKS, W, H, World, type Station } from './world';

const SAVE = 'loose-rc-save-v1';
const app = document.getElementById('app')!;
const toastEl = document.getElementById('toast')!;
const world = new World();
const { money } = G;

let state: G.GameState | null = null;
let modal: '' | 'help' | 'report' | 'reset' | 'goals' | 'ledger' = '';
let panel = '';
let view: 'venue' | 'map' | 'louisville' = 'venue';
let visiting = 'sportsplex';
let scenario: D.Scenario = 'base';
let seenAch = 0;

function load(): G.GameState | null { try { return G.deserialize(localStorage.getItem(SAVE)); } catch { return null; } }
function save() { try { state ? localStorage.setItem(SAVE, G.serialize(state)) : localStorage.removeItem(SAVE); } catch { /* storage unavailable */ } }
let toastTimer = 0;
function toast(msg: string, ok = false) {
  toastEl.textContent = msg; toastEl.classList.toggle('ok', ok); toastEl.classList.add('show');
  clearTimeout(toastTimer); toastTimer = window.setTimeout(() => toastEl.classList.remove('show'), 2600);
}
const pct = (v: number, d = 1) => `${(v * 100).toFixed(d)}%`;
const signed = (v: number) => `<span class="${v < 0 ? 'neg' : 'pos'}">${v >= 0 ? '+' : ''}${money(v)}</span>`;
const num = (v: number) => Math.round(v).toLocaleString('en-US');
const bar = (p: number, cls = '') => `<div class="bar ${cls}"><i style="width:${Math.max(0, Math.min(1, p)) * 100}%"></i></div>`;
const lines = (l: G.Line[]) => `<table class="ledger">${l.map((x) => `<tr><td>${x.label}</td><td>${money(x.amount)}</td></tr>`).join('')}</table>`;

// Big in-world style controls
function stepper(key: string, label: string, value: string, hint = '') {
  return `<div class="stepper"><div><b>${label}</b>${hint ? `<small>${hint}</small>` : ''}</div>
    <div class="steps-ctl"><button data-act="step" data-key="${key}" data-id="-1" aria-label="Decrease ${label}">−</button><output>${value}</output><button data-act="step" data-key="${key}" data-id="1" aria-label="Increase ${label}">+</button></div></div>`;
}
function lever(key: string, label: string, on: boolean, hint = '') {
  return `<button class="lever ${on ? 'on' : ''}" data-act="lever" data-key="${key}" aria-pressed="${on}"><span class="knob"></span><span><b>${label}</b><small>${on ? 'On' : 'Off'}${hint ? ` · ${hint}` : ''}</small></span></button>`;
}
function cards(act: string, key: string, items: { id: string; name: string; blurb?: string; icon?: string }[], cur: string) {
  return `<div class="choices">${items.map((i) => `<button class="choice ${i.id === cur ? 'on' : ''}" data-act="${act}" data-key="${key}" data-id="${i.id}" aria-pressed="${i.id === cur}">${i.icon ? `<span class="ico">${i.icon}</span>` : ''}<b>${i.name}</b>${i.blurb ? `<small>${i.blurb}</small>` : ''}</button>`).join('')}</div>`;
}
function shop(act: string, id: string, name: string, blurb: string, label: string, disabled: boolean, icon = '🔧') {
  return `<button class="shop" data-act="${act}" data-id="${id}" ${disabled ? 'disabled' : ''}><span class="ico">${icon}</span><span class="grow"><b>${name}</b><small>${blurb}</small></span><em>${label}</em></button>`;
}

const STEPS: Record<string, { step: number; min: number; max: number }> = {
  'pilot.price': { step: 1, min: 10, max: 24 }, 'pilot.speedCap': { step: 5, min: 10, max: 100 },
  'ops.price': { step: 1, min: 10, max: 28 }, 'ops.speedCap': { step: 5, min: 10, max: 100 },
  'ops.leagueNights': { step: 1, min: 0, max: 3 }, 'ops.outreach': { step: 100, min: 0, max: 1500 },
  'ops.marketing': { step: 250, min: 0, max: 5000 }, 'ops.techHours': { step: 32, min: 0, max: 400 }, 'ops.hostHours': { step: 20, min: 0, max: 300 },
};

function slot(i: number, s: Omit<Station, 'x' | 'y' | 'w' | 'h'>): Station {
  return { ...s, x: 12 + i * 197, y: 640, w: 189, h: 68 };
}

// ---------------- Title ----------------
function titleScreen() {
  const saved = load();
  world.set({ venue: 'flagship', rigs: 6, cars: 6, spares: 2, crowd: 0.8, speed: 0.6, goggles: false, glass: true, bar: true, staff: 2, stations: [], quips: venueLines('flagship') });
  return `<main class="title">
    <div class="title-bg" data-world></div>
    <div class="hero">
      <p class="eyebrow">Elizabethtown, Kentucky · I-65 corridor</p>
      <h1>LOOSE <span>RC</span></h1>
      <p class="lede">Build an indoor FPV RC racing lounge. Meet venue owners, run race days and grow from a pop-up to a regional brand.</p>
      <h3>Market conditions</h3>
      ${cards('scenario', 'scenario', (Object.keys(D.SCENARIOS) as D.Scenario[]).map((id, i) => ({ id, name: D.SCENARIOS[id].name, blurb: D.SCENARIOS[id].blurb, icon: ['🌧️', '⛅', '☀️'][i] })), scenario)}
      <div class="actions">
        <button class="primary big" data-act="start">Start new business</button>
        ${saved ? `<button class="big" data-act="continue">Continue saved game</button>` : ''}
        <button class="big ghost" data-act="help">How to play</button>
      </div>
    </div>
  </main>`;
}

function hud(s: G.GameState) {
  const when = s.phase === 'pilot' ? `Pilot ${Math.min(s.pilot.turn, D.PILOT_TURNS)}/${D.PILOT_TURNS} · ${D.PILOT_DATES[Math.min(s.pilot.turn, D.PILOT_TURNS) - 1]}`
    : s.phase === 'buildout' ? 'Buildout' : `Month ${s.month}/${D.GAME_MONTHS} · ${G.monthLabel(s.month)}`;
  const stage = s.phase === 'pilot' ? 0 : s.phase === 'buildout' ? 1 : s.month >= D.PHASE3_MONTH ? 3 : 2;
  return `<header class="top">
    <button class="brand" data-act="home" title="Back to title">LOOSE <span>RC</span></button>
    <nav class="phases" aria-label="Progress">${['Pilot', 'Buildout', 'Flagship', 'Expansion'].map((p, i) => `<span class="${i < stage ? 'done' : i === stage ? 'cur' : ''}">${p}</span>`).join('')}</nav>
    <div class="stats">
      <div><small>Cash</small><b data-testid="cash" class="${s.cash < 5000 && s.phase === 'operate' ? 'neg' : ''}">${money(s.cash)}</b></div>
      <div><small>Reputation</small><b>★ ${Math.round(s.reputation)}</b></div>
      <div><small>${D.SCENARIOS[s.scenario].name}</small><b>${when}</b></div>
    </div>
    <div class="tools">
      ${s.phase !== 'buildout' ? `<button data-act="goals">🎯 Goals</button>` : ''}
      ${s.phase === 'operate' ? `<button data-act="ledger">📒 Ledger</button>` : ''}
      <button class="ghost" data-act="help">Help</button><button class="ghost" data-act="reset">Restart</button>
    </div>
  </header>`;
}

function stage(stations: Station[], extra = '') {
  const live = !!world.shift;
  const spots = live ? '' : stations.map((st) => `<button class="spot ${panel === st.id ? 'sel' : ''}" data-act="station" data-id="${st.id}" aria-label="${st.label}: ${st.value}"
    style="left:${(st.x / W) * 100}%;top:${(st.y / H) * 100}%;width:${(st.w / W) * 100}%;height:${(st.h / H) * 100}%"></button>`).join('');
  const mobile = live || !stations.length ? '' : `<div class="mstations">${stations.map((st) => `<button class="${panel === st.id ? 'on' : ''} ${st.alert ? 'alert' : ''}" data-act="station" data-id="${st.id}"><span class="ico">${st.icon}</span><b>${st.label}</b><small>${st.value}</small></button>`).join('')}</div>`;
  return `<div class="scene-col"><div class="scene ${live ? 'playing' : ''}"><div class="world" data-world></div>${spots}${extra}</div>${mobile}</div>`;
}

function drawer(title: string, body: string) {
  return `<aside class="drawer" aria-label="${title}"><div class="row"><h2>${title}</h2><button class="ghost" data-act="closePanel" aria-label="Close panel">✕</button></div>${body}</aside>`;
}

// ---------------- Pilot ----------------
const MAP_POS: Record<string, [number, number]> = {
  sportsplex: [18, 30], turf: [30, 18], community: [46, 34], fairgrounds: [14, 70], vfw: [34, 62],
  foodhall: [62, 22], hubhaus: [70, 48], carscoffee: [84, 22], brewery: [86, 70], showcase: [56, 76],
};

function townMap(s: G.GameState) {
  return `<div class="townmap">
    <svg viewBox="0 0 100 60" preserveAspectRatio="none" aria-hidden="true">
      <rect width="100" height="60" fill="#1d3324"/>
      <path d="M0 30 C30 26 60 36 100 28" stroke="#6b7280" stroke-width="2.4" fill="none"/>
      <path d="M50 0 C46 20 56 40 52 60" stroke="#9ca3af" stroke-width="3" fill="none"/>
      <path d="M10 0 C20 30 30 40 40 60 M70 0 C74 30 80 40 95 60" stroke="#4b5563" stroke-width="1.2" fill="none"/>
      <ellipse cx="80" cy="50" rx="8" ry="4" fill="#1e40af" opacity=".6"/>
    </svg>
    <span class="road">I-65</span>
    ${D.PILOT_VENUES.map((v) => {
      const [x, y] = MAP_POS[v.id];
      const L = LOOKS[v.id];
      const unlocked = G.venueUnlocked(s, v);
      const open = G.venueAvailable(s, v);
      const sc = sceneFor(v.id);
      const deal = sc ? s.deals[sc.id] : undefined;
      const status = !unlocked ? (v.kind === 'showcase' ? (s.pilot.showcaseDone ? 'Held' : `${s.pilot.signups}/${D.SHOWCASE_SIGNUPS} signups`) : `Opens ${D.PILOT_DATES[v.unlockTurn! - 1]}`)
        : open ? `Open · ${money(G.venueCost(s, v))}` : deal ? 'Turned down' : `Meet ${sc!.name.split(' ')[0]}`;
      return `<button class="pin ${open ? 'open' : ''} ${v.id === visiting ? 'here' : ''}" data-act="visit" data-id="${v.id}" ${unlocked ? '' : 'disabled'} style="left:${x}%;top:${y}%;--c:${L.curb};--w:${L.wall}">
        <span class="bldg"></span><b>${v.name}</b><small>${status}</small></button>`;
    }).join('')}
  </div>`;
}

function pilotScreen(s: G.GameState) {
  const p = s.pilot;
  const v = D.PILOT_VENUES.find((x) => x.id === visiting) ?? D.PILOT_VENUES[0];
  const open = G.venueAvailable(s, v);
  if (open) p.venue = v.id;
  const pv = G.pilotPreview(s);
  const k = G.pilotKpis(s);
  const passed = G.pilotPassed(s);
  const over = p.turn > D.PILOT_TURNS;
  const sc = sceneFor(v.id);
  const stations: Station[] = open && !over ? [
    slot(0, { id: 'price', label: 'Ticket booth', value: `$${p.price} / heat`, icon: '🎟️' }),
    slot(1, { id: 'speed', label: 'Speed governor', value: `${p.speedCap}% cap`, icon: '🏎️', alert: pv.crash > D.PILOT_GATES.crash }),
    slot(2, { id: 'crew', label: 'Pit crew', value: p.helper ? 'Helper on' : 'Solo', icon: '🦺', on: p.helper }),
    slot(3, { id: 'bench', label: 'Workbench', value: `${p.upgrades.length}/${D.PILOT_UPGRADES.length} upgrades`, icon: '🔧', alert: !p.benchTested }),
    slot(4, { id: 'demo', label: 'Demo car', value: G.canDemo(s) ? 'Drive now' : 'Done', icon: '🏁', on: G.canDemo(s) }),
    slot(5, { id: 'map', label: 'Town map', value: 'Travel', icon: '🗺️' }),
  ] : [];
  world.set({ venue: v.id, rigs: 4, cars: 4, spares: 1, crowd: pv.heats / pv.capacity, speed: p.speedCap / 100, goggles: true, staff: p.helper ? 1 : 0, stations, quips: pilotQuips(s), locked: !open });
  const deal = sc ? s.deals[sc.id] : undefined;
  let body = '';
  if (panel === 'price') body = drawer('Ticket booth', stepper('pilot.price', 'Heat price', `$${p.price}`, 'Only $15+ counts toward willingness to pay.') +
    `<p class="muted">Expected crowd: ${Math.round(pv.heats)} of ${pv.capacity} heats · ${signed(pv.profit)} profit</p>`);
  if (panel === 'speed') body = drawer('Speed governor', stepper('pilot.speedCap', 'Novice speed cap', `${p.speedCap}%`, '30–50% keeps crashes and dizziness down.') +
    `<div class="kpis"><div><small>Crash risk</small><b class="${pv.crash > 0.04 ? 'neg' : 'pos'}">${pct(pv.crash)}</b></div><div><small>Dizziness</small><b class="${pv.sickness >= 0.05 ? 'neg' : 'pos'}">${pct(pv.sickness)}</b></div></div>`);
  if (panel === 'crew') body = drawer('Pit crew', lever('pilot.helper', 'Hire a pit helper', p.helper, '$15/hr') + `<p class="muted">Going solo cuts capacity to 60% and raises crashes.</p>`);
  if (panel === 'bench') body = drawer('Workbench', shop('bench', '', 'HDZero bench test', 'Required before ordering the Phase 2 fleet.', p.benchTested ? 'Passed' : 'Run test', p.benchTested, '📡') +
    D.PILOT_UPGRADES.map((u, i) => { const has = p.upgrades.includes(u.id); return shop('pilotUp', u.id, u.name, u.blurb, has ? 'Installed' : money(u.cost), has || s.cash < u.cost, ['⚙️', '🧊', '🛣️', '⛺', '🎫'][i]); }).join(''));

  const meetErr = sc ? G.canMeet(s, sc.id) : null;
  const overlay = !open && sc ? `<div class="scene-cta"><button class="primary big" data-act="meet" data-id="${sc.id}" ${meetErr ? 'disabled' : ''}>${meetErr ?? `Meet ${sc.name}`}</button><button class="big" data-act="map">Back to map</button></div>` : '';

  return `<main class="play">
    <div class="strip">
      <div class="gatebar">${k.gates.map((g) => `<span class="gate ${g.pass ? 'pass' : ''}" title="${g.label}">${g.pass ? '✓' : '○'} ${({ heats: 'Heats', crash: 'Crashes', repeat: 'Repeat', sickness: 'Dizzy', wtp: 'Buyers', bench: 'Bench test' } as Record<string, string>)[g.id]} ${g.value}</span>`).join('')}</div>
      ${view === 'map' ? `<button data-act="venueView">Back to venue</button>` : `<button data-act="map">🗺️ Town map</button>`}
    </div>
    ${view === 'map' ? townMap(s) : `<div class="scene-wrap ${body ? 'with-drawer' : ''}">${stage(stations, overlay)}${body}</div>`}
    <div class="dock">
      <div class="dock-info">
        <b>${v.name}</b>
        <small>${open ? `${money(G.venueCost(s, v))} to book${v.revShare ? ` + ${pct(Math.min(0.4, Math.max(0.05, v.revShare + G.termsFor(s, v.id).share)), 0)} share` : ''}${deal?.status === 'open' ? ` · ${G.describeTerms(deal.terms, !!v.revShare)}` : ''}` : 'Locked'}</small>
      </div>
      <div class="btns">
        ${world.shift ? `<button class="ghost" data-act="abandon">Abandon race day</button>` : `
        ${passed ? `<button class="primary big" data-act="finishPilot">Raise funding →</button>` : ''}
        ${G.stuckInPilot(s) ? `<button class="primary big" data-act="waitPilot">Regroup until next weekend</button>` : ''}
        ${open && !over ? `<button class="${passed ? '' : 'primary '}big" data-act="liveShift" ${s.cash < pv.fixed ? 'disabled' : ''}>▶ Run race day</button>
          <button class="ghost" data-act="pilotEvent" ${s.cash < pv.fixed ? 'disabled' : ''}>Skip to results</button>` : ''}`}
      </div>
    </div>
    ${open && s.cash < pv.fixed ? `<p class="note neg">You need ${money(pv.fixed)} to book this. Try a cheaper venue or drop the helper.</p>` : ''}
  </main>`;
}

// ---------------- Buildout ----------------
const CAPEX_ICON: Record<string, string> = { packs: '🔋', parts: '🧰', antenna: '📡', av: '📺', cabinet: '🗄️', printer: '🖨️', fire: '🧯', acoustic: '🔇', opening: '📣', contingency: '🛟' };

function buildoutScreen(s: G.GameState) {
  const b = s.build;
  const sum = G.buildoutSummary(b);
  const leased = G.hasAccess(s, 'flagship');
  const surf = D.SURFACES.find((x) => x.id === b.surface)!;
  const zone = D.TAX_ZONES.find((z) => z.id === b.zone)!;
  const stations: Station[] = [
    slot(0, { id: 'funding', label: 'Bank', value: b.funding === 'sba' ? 'SBA loan' : 'Equity', icon: '🏦' }),
    slot(1, { id: 'zone', label: 'Location', value: zone.name.split(' ')[0], icon: '📍' }),
    slot(2, { id: 'surface', label: 'Track surface', value: surf.name.split(' ')[0] + ' ' + surf.name.split(' ')[1], icon: '🛣️' }),
    slot(3, { id: 'capex', label: 'Equipment', value: `${D.CAPEX.length - b.skipped.length}/${D.CAPEX.length} items`, icon: '📦' }),
    slot(4, { id: 'landlord', label: 'Landlord', value: leased ? 'Lease agreed' : 'Meet now', icon: '🔑', alert: !leased }),
  ];
  world.set({ venue: 'flagship', rigs: 6, cars: 6, spares: 2, crowd: 0.2, speed: 0.4, goggles: false, staff: 0, stations, surface: b.surface,
    quips: [{ text: 'Can\'t wait for opening day!', mood: 'hype' }, { text: 'Is this going to be a racing lounge?', mood: 'happy' }] });
  let body = '';
  if (panel === 'funding') body = drawer(`Launch funding · ${money(sum.funding)}`, cards('build', 'funding', (Object.keys(D.FUNDING) as D.Funding[]).map((id) => ({ id, ...D.FUNDING[id], icon: id === 'sba' ? '🏦' : '🤝' })), b.funding));
  if (panel === 'zone') body = drawer('Location', cards('build', 'zone', D.TAX_ZONES.map((z) => ({ id: z.id, name: z.name, icon: '📍', blurb: `${(z.rate * 100).toFixed(2)}% tax${z.demand < 1 ? ` · ${pct(1 - z.demand, 0)} less traffic` : ' · best traffic'}` })), b.zone));
  if (panel === 'surface') body = drawer('Track surface', cards('build', 'surface', D.SURFACES.map((x) => ({ id: x.id, name: x.name, blurb: `${money(x.floor + x.barriers)} · ${x.blurb}` })), b.surface));
  if (panel === 'capex') body = drawer('Equipment', `<p class="muted">Tap optional gear to add or remove it. Core gear is always included.</p><div class="gear">${D.CAPEX.filter((c) => c.optional).map((c) => {
    const on = !b.skipped.includes(c.id);
    return `<button class="gearitem ${on ? 'on' : ''}" data-act="capex" data-id="${c.id}" aria-pressed="${on}"><span class="ico">${CAPEX_ICON[c.id]}</span><b>${c.name}</b><small>${money(c.cost)}</small>${on ? '' : `<small class="neg">${c.optional}</small>`}</button>`;
  }).join('')}</div>`);
  if (panel === 'landlord') body = drawer('Landlord', leased ? `<p class="pos">Lease agreed: ${G.describeTerms(G.termsFor(s, 'flagship'))}.</p>` : `<p>Talk to ${sceneFor('flagship')!.name} to secure the lease.</p><button class="primary big" data-act="meet" data-id="landlord">Meet the landlord</button>`);
  return `<main class="play">
    <div class="strip"><div class="gatebar"><span class="gate">CapEx ${money(sum.capex)}</span><span class="gate">Reserve ${money(sum.reserve)}</span><span class="gate">Loan ${money(sum.payment)}/mo</span></div></div>
    <div class="scene-wrap ${body ? 'with-drawer' : ''}">${stage(stations)}${body}</div>
    <div class="dock"><div class="dock-info"><b>3,250 sq ft flagship</b><small>Tap the stations below the track to plan your buildout.</small></div>
      <div class="btns">${leased ? `<button class="primary big" data-act="launch">Open the doors →</button>` : `<button class="primary big" data-act="meet" data-id="landlord">Meet the landlord</button>`}</div></div>
  </main>`;
}

// ---------------- Operate ----------------
function tips(s: G.GameState, f: G.Forecast) {
  const o = s.ops, t: string[] = [];
  if (!o.leagueNights || !o.membership || !o.privateEvents) t.push('Open the Ticket booth and League board to add more ways to earn.');
  if (s.condition < 60) t.push('Fleet is worn. Visit the Tech bay.');
  if (s.cars - G.activeRigs(s) < Math.ceil(G.activeRigs(s) / 3)) t.push('Buy spare cars in the Tech bay.');
  if (s.batteries < G.activeRigs(s) * 3) t.push('Buy more LiPo packs in the Tech bay.');
  if (o.techHours < G.monthlyHours(s)) t.push('Add RC tech hours at the Staff room.');
  if (f.demand > f.heats * 1.1) t.push('Guests are being turned away. Add a cockpit or raise prices.');
  if (s.month >= D.PHASE3_MONTH && !G.hasUp(s, 'bar')) t.push('Phase 3 is open. Build the bar & kitchen at Expansion.');
  if (G.hasUp(s, 'bar') && !G.hasUp(s, 'louisville')) t.push(`Save ${money(D.UPGRADES.find((u) => u.id === 'louisville')!.cost)} for Louisville${s.month < D.LOUISVILLE_MONTH ? ` (month ${D.LOUISVILLE_MONTH})` : ''}.`);
  return t;
}

function upgradeShop(s: G.GameState, u: D.Upgrade) {
  const st = G.upgradeStatus(s, u);
  if (st === 'Meet the broker first') {
    const err = G.canMeet(s, 'louisville');
    return shop('meet', 'louisville', `${u.name} · ${money(u.cost)}`, u.blurb, err ?? 'Meet broker', !!err, '🏙️');
  }
  const icon: Record<string, string> = { presets: '🎛️', channels: '📶', cooling: '🌀', merch: '👕', booking: '📅', scenery: '🌲', glass: '🪟', bar: '🍔', license: '🔌', louisville: '🏙️' };
  let html = shop('upgrade', u.id, `${u.name} · ${money(u.cost)}`, u.blurb, st ?? 'Buy', !!st, icon[u.id]);
  if (u.id === 'bar' && (st === null || st === 'Not enough cash')) {
    const down = u.cost * D.BAR_DOWN;
    html += shop('finance', 'bar', 'Finance the bar & kitchen', '30% down, rest over 36 months.', `${money(down)} down`, s.cash < down, '💳');
  }
  return html;
}

function operateScreen(s: G.GameState) {
  const o = s.ops;
  const f = G.forecast(s);
  const rev = G.sum(G.revenueLines(f)), cost = G.sum(f.fixed) + G.sum(f.variable);
  const act = G.activeRigs(s);
  const util = f.capacity ? f.heats / f.capacity : 0;
  const idx = o.price / 18;
  const inLou = view === 'louisville' && G.hasUp(s, 'louisville');
  const stations: Station[] = [
    slot(0, { id: 'tickets', label: 'Ticket booth', value: `$${o.price} / heat`, icon: '🎟️', alert: !o.membership || !o.privateEvents }),
    slot(1, { id: 'league', label: 'League board', value: o.leagueNights ? `${o.leagueNights} night${o.leagueNights > 1 ? 's' : ''}/wk` : 'Off', icon: '🏆', on: !!o.leagueNights, alert: !o.leagueNights }),
    slot(2, { id: 'staff', label: 'Staff room', value: money(G.staffingCost(o)), icon: '🦺', alert: o.techHours < G.monthlyHours(s) }),
    slot(3, { id: 'tech', label: 'Tech bay', value: `Fleet ${Math.round(s.condition)}%`, icon: '🔧', alert: s.condition < 60 }),
    slot(4, { id: 'ads', label: 'Billboard', value: `${money(o.marketing)}/mo`, icon: '📣' }),
    slot(5, { id: 'expand', label: 'Expansion', value: s.month >= D.PHASE3_MONTH ? 'Open' : `Month ${D.PHASE3_MONTH}`, icon: '🏗️', on: s.month >= D.PHASE3_MONTH, alert: s.month >= D.PHASE3_MONTH && !G.hasUp(s, 'bar') }),
  ];
  world.set({ venue: inLou ? 'louisville' : 'flagship', rigs: s.rigs, cars: Math.max(1, Math.round(act * Math.min(1, 0.35 + util * 1.5))), spares: s.cars - act,
    crowd: Math.min(1, util * 1.8), speed: o.speedCap / 100, goggles: false, glass: G.hasUp(s, 'glass'), bar: G.hasUp(s, 'bar'),
    staff: (o.techHours > 0 ? 1 : 0) + (o.hostHours > 0 ? 1 : 0) + (o.paidGM ? 1 : 0), stations, surface: s.build.surface,
    quips: inLou ? venueLines('louisville') : loungeQuips(s) });

  let body = '';
  if (panel === 'tickets') body = drawer('Ticket booth',
    stepper('ops.price', 'Single heat', `$${o.price}`, 'Plan price $18. Louisville karting is $25.') +
    lever('ops.bundles', 'Multi-heat bundles', o.bundles, `2-pack ${money(32 * idx)} · 3-pack ${money(42 * idx)}`) +
    lever('ops.membership', 'Member pass $79/mo', o.membership, `${s.members || (o.membership ? Math.round(G.memberGoal(s) * 0.5) : 0)} members`) +
    lever('ops.privateEvents', 'Private Grand Prix', o.privateEvents, `1-hr ${money(269 * idx)} · 2-hr ${money(479 * idx)}`) +
    (o.privateEvents ? stepper('ops.outreach', 'Corporate outreach', `${money(o.outreach)}/mo`, `~${(f.events.one + f.events.two).toFixed(1)} events expected`) : ''));
  if (panel === 'league') {
    const rows = [...s.league].sort((a, b) => b.points - a.points);
    body = drawer('RS200 Rally League', stepper('ops.leagueNights', 'League nights', `${o.leagueNights}/wk`, `${money(30 * idx)} per driver`) +
      `<p class="muted">${s.sponsored ? `You sponsor <b>${s.sponsored}</b>. A title pays $3,000.` : `Tap a driver to sponsor them for ${money(G.SPONSOR_COST)}. Season ends month ${Math.ceil(s.month / 3) * 3}.`}</p>
      <div class="drivers">${rows.map((d, i) => `<button class="driver ${s.sponsored === d.name ? 'on' : ''}" data-act="sponsor" data-id="${d.name}" ${s.sponsored || !o.leagueNights || s.cash < G.SPONSOR_COST ? 'disabled' : ''} style="--c:${d.color}">
        <span class="helmet"></span><b>${i + 1}. ${d.name}</b><small>${d.points} pts${s.sponsored === d.name ? ' · ★ yours' : ''}</small></button>`).join('')}</div>`);
  }
  if (panel === 'staff') body = drawer('Staff room',
    cards('ops', 'hours', D.HOURS_OPTIONS.map((h) => ({ id: h.id, name: h.name, icon: '🕒' })), o.hours) +
    stepper('ops.techHours', 'RC tech', `${o.techHours} h`, `$19.51/hr · cover ${G.monthlyHours(s)} open hours`) +
    stepper('ops.hostHours', 'Front desk host', `${o.hostHours} h`, '$15/hr') +
    lever('ops.paidGM', 'Paid general manager', o.paidGM, `${money(D.PAID_GM)}/mo`));
  if (panel === 'tech') body = drawer('Tech bay',
    `<div class="row"><span>Fleet condition</span><b>${Math.round(s.condition)}%</b></div>${bar(s.condition / 100, s.condition < 50 ? 'bad' : '')}
    <div class="fleet">${Array.from({ length: s.cars }, (_, i) => `<span class="mini ${i < act ? 'on' : ''}" title="${i < act ? 'Active' : 'Spare'}"></span>`).join('')}</div>
    <p class="muted">${s.rigs} cockpits · ${act} active cars · ${s.cars - act} spares · ${s.batteries} LiPo packs</p>` +
    stepper('ops.speedCap', 'Novice speed cap', `${o.speedCap}%`, `Wear $${G.wearPerHeat(s).toFixed(2)}/heat`) +
    shop('overhaul', '', 'Overhaul fleet', 'Restores condition to 100%.', s.condition >= 95 ? 'Good shape' : money(G.overhaulCost(s)), s.condition >= 95 || s.cash < G.overhaulCost(s), '🛠️') +
    shop('fleet', 'rig', 'Add cockpit', 'More capacity.', money(D.RIG_COST), s.rigs >= D.MAX_RIGS || s.cash < D.RIG_COST, '💺') +
    shop('fleet', 'car', 'Add car', 'Keeps rigs running after crashes.', money(D.CAR_COST), s.cars >= 14 || s.cash < D.CAR_COST, '🚗') +
    shop('fleet', 'battery', 'Add 6 LiPo packs', 'Three packs per rig.', money(D.BATTERY_COST * 6), s.batteries >= 48 || s.cash < D.BATTERY_COST * 6, '🔋') +
    `<h3>Upgrades</h3>` + D.UPGRADES.filter((u) => !u.phase3).map((u) => upgradeShop(s, u)).join(''));
  if (panel === 'ads') body = drawer('Billboard', stepper('ops.marketing', 'Monthly ads', money(o.marketing), `Reach ${pct(s.awareness, 0)} of plan`) +
    cards('ops', 'channel', D.CHANNELS.map((c, i) => ({ ...c, icon: ['📱', '🎖️', '⚽', '🎮'][i] })), o.channel));
  if (panel === 'expand') body = drawer('Expansion', D.UPGRADES.filter((u) => u.phase3).map((u) => upgradeShop(s, u)).join('') +
    (s.loanBalance > 0 ? shop('payLoan', '', 'Pay down SBA loan', `Balance ${money(s.loanBalance)}`, money(Math.min(10000, s.loanBalance)), s.cash < Math.min(10000, s.loanBalance), '🏦') : ''));

  const t = tips(s, f);
  const goals = G.goals(s);
  return `<main class="play">
    <div class="strip">
      <div class="gatebar">
        <span class="gate">Heats ${num(f.heats)}</span><span class="gate">Busy ${pct(util, 0)}</span>
        <span class="gate ${rev - cost >= 0 ? 'pass' : 'bad'}">Forecast ${money(rev - cost)}</span>
        <span class="gate">Goals ${goals.filter((g) => g.pass).length}/${goals.length}</span>
        ${s.modifiers.map((m) => `<span class="gate ${m.demand < 1 ? 'bad' : 'pass'}">${m.label}</span>`).join('')}
      </div>
      ${G.hasUp(s, 'louisville') ? `<button data-act="swapCity">${inLou ? 'Back to Elizabethtown' : 'Visit Louisville'}</button>` : ''}
    </div>
    <div class="scene-wrap ${body ? 'with-drawer' : ''}">${stage(stations)}${body}</div>
    <div class="dock">
      <div class="dock-info"><b>${G.monthLabel(s.month)}</b><small>${world.shift ? 'Tap problems on the track and serve waiting guests.' : t[0] ?? 'Everything looks on track.'}</small></div>
      <div class="btns">${world.shift ? `<button class="ghost" data-act="abandon">Abandon race day</button>` : `
        <button data-act="demo" ${G.canDemo(s) ? '' : 'disabled'}>🏁 ${G.canDemo(s) ? 'Drive demo' : 'Demo done'}</button>
        <button class="primary big" data-act="liveShift">▶ Run race day</button>
        <button class="ghost" data-act="next">Skip to results</button>`}</div>
    </div>
  </main>`;
}

function chart(s: G.GameState) {
  const h = s.history;
  if (!h.length) return `<p class="muted">Run your first month to see results here.</p>`;
  const CW = 600, CH = 180;
  const max = Math.max(1, ...h.map((r) => Math.max(r.totalRevenue, r.totalCosts)));
  const bw = Math.min(40, (CW - 50) / Math.max(12, h.length));
  const axis = [0, 0.5, 1].map((f) => { const y = CH - f * (CH - 20); return `<line x1="48" x2="${CW}" y1="${y}" y2="${y}" stroke="#263043"/><text x="44" y="${Math.max(10, y)}" fill="#93a0b5" font-size="10" text-anchor="end">$${Math.round(max * f / 1000)}k</text>`; }).join('');
  const bars = h.map((r, i) => { const rh = (r.totalRevenue / max) * (CH - 20), ch = (r.totalCosts / max) * (CH - 20);
    return `<rect x="${50 + i * bw + 1}" y="${CH - rh}" width="${bw * 0.55}" height="${rh}" fill="#38bdf8"/><rect x="${50 + i * bw + 1 + bw * 0.55}" y="${CH - ch}" width="${bw * 0.35}" height="${ch}" fill="#e5383b"/>`; }).join('');
  return `<svg class="chart" viewBox="0 0 ${CW} ${CH}" role="img" aria-label="Monthly revenue and costs">${axis}${bars}</svg><p class="legend"><i style="background:#38bdf8"></i>Revenue <i style="background:#e5383b"></i>Costs</p>`;
}

function endScreen(s: G.GameState) {
  const won = s.phase === 'won';
  const heats = s.history.reduce((a, r) => a + r.heats, 0) + s.pilot.results.reduce((a, r) => a + r.heats, 0);
  const rev = s.history.reduce((a, r) => a + r.totalRevenue, 0) + s.pilot.results.reduce((a, r) => a + r.revenue, 0);
  const profit = s.history.reduce((a, r) => a + r.ebitda, 0) + s.pilot.results.reduce((a, r) => a + r.profit, 0);
  return `<main class="end ${won ? 'won' : 'lost'}"><div class="card">
    <p class="eyebrow">${won ? 'Checkered flag' : 'Red flag'}</p><h1>${won ? 'You built Loose RC' : 'Business closed'}</h1><p class="lede">${s.outcome}</p>
    <div class="kpis"><div><small>Score</small><b>${num(G.score(s))}</b></div><div><small>Heats run</small><b>${num(heats)}</b></div><div><small>Revenue</small><b>${money(rev)}</b></div><div><small>Operating profit</small><b>${money(profit)}</b></div></div>
    ${s.history.length ? chart(s) : ''}<div class="actions"><button class="primary big" data-act="again">Play again</button></div></div></main>`;
}

function dialog(label: string, inner: string, wide = false) {
  return `<div class="overlay"><div class="modal ${wide ? 'wide' : ''}" role="dialog" aria-modal="true" aria-label="${label}">${inner}</div></div>`;
}

function modalView(s: G.GameState | null) {
  if (s?.meeting) return cutscene(s);
  if (s?.phase === 'operate' && s.decision && modal !== 'report') {
    const d = s.decision;
    return dialog(d.title, `<p class="eyebrow">Decision</p><h2>${d.title}</h2><p>${d.body}</p><div class="choices">${d.options.map((o) => `<button class="choice" data-act="decide" data-id="${o.id}"><b>${o.label}</b><small>${o.detail}</small></button>`).join('')}</div>`);
  }
  if (modal === 'help') return dialog('How to play', `<h2>How to play</h2><ol class="help">
    <li><b>Travel.</b> Open the town map and pick a venue. Meet its contact to unlock it.</li>
    <li><b>Run the venue.</b> Tap the stations along the bottom of the scene to set prices, speed, crew and gear.</li>
    <li><b>Race day.</b> Tap cars with problems and serve waiting guests before their timers run out. A good race day boosts results.</li>
    <li><b>Listen to guests.</b> Their speech bubbles tell you what they think. Tap a guest to hear more.</li>
    <li><b>Grow.</b> Pass the pilot, open the flagship, then add the bar & kitchen and expand to Louisville.</li></ol>
    <p><b>Win</b> by completing every goal within ${D.GAME_MONTHS} months. <b>Lose</b> if cash runs out, the pilot fails, reputation collapses or time runs out.</p>
    <button class="primary" data-act="close">Got it</button>`);
  if (modal === 'reset') return dialog('Restart', `<h2>Restart?</h2><p>Your current business will be discarded.</p><div class="actions"><button class="danger" data-act="again">Discard and restart</button><button data-act="close">Keep playing</button></div>`);
  if (modal === 'goals' && s) {
    const list = s.phase === 'pilot' ? `<ul class="gates">${G.pilotKpis(s).gates.map((g) => `<li class="${g.pass ? 'pass' : ''}"><span>${g.pass ? '✓' : '○'}</span>${g.label}<b>${g.value}</b></li>`).join('')}</ul>`
      : `<ul class="goals">${G.goals(s).map((g) => `<li class="${g.pass ? 'pass' : ''}"><div class="row"><span>${g.pass ? '✓ ' : ''}${g.label}</span><b>${g.value}</b></div>${bar(g.progress, g.pass ? 'good' : '')}</li>`).join('')}</ul>`;
    return dialog('Goals', `<h2>Goals</h2>${list}<h3>Achievements · ${s.achievements.length}/${G.ACHIEVEMENTS.length}</h3>
      <div class="badges">${G.ACHIEVEMENTS.map((a) => `<div class="badge ${s.achievements.includes(a.id) ? 'got' : ''}"><b>${a.name}</b><small>${a.desc}</small></div>`).join('')}</div>
      <h3>Partners</h3><ul class="log">${SCENES.filter((sc) => s.deals[sc.id]?.status === 'open').map((sc) => `<li>${sc.name} · ${sc.place} · ${G.describeTerms(s.deals[sc.id].terms, sc.id === 'foodhall' || sc.id === 'hubhaus')}</li>`).join('') || '<li>None yet.</li>'}</ul>
      <button class="primary" data-act="close">Close</button>`, true);
  }
  if (modal === 'ledger' && s) {
    const f = G.forecast(s);
    return dialog('Ledger', `<h2>Ledger</h2>${chart(s)}<div class="two"><div><h3>Expected revenue</h3>${lines(G.revenueLines(f))}</div><div><h3>Expected costs</h3>${lines([...f.fixed, ...f.variable])}</div></div>
      <p class="muted">SBA loan ${money(s.loanBalance)} · Equipment loan ${money(s.equipBalance)} · Break-even ${num(G.breakEvenHeats(s, f))} heats</p>
      <h3>News</h3><ul class="log">${s.log.slice(0, 6).map((l) => `<li>${l}</li>`).join('')}</ul><button class="primary" data-act="close">Close</button>`, true);
  }
  if (modal === 'report' && s) {
    if (s.phase === 'pilot' || (s.phase === 'buildout')) {
      const r = s.pilot.results[s.pilot.results.length - 1];
      if (r) return dialog('Race day report', `<p class="eyebrow">Race day report</p><h2>${r.venue}</h2>
        <div class="kpis"><div><small>Heats</small><b>${r.heats}/${r.capacity}</b></div><div><small>Revenue</small><b>${money(r.revenue)}</b></div><div><small>Costs</small><b>${money(r.costs)}</b></div><div><small>Profit</small><b>${signed(r.profit)}</b></div></div>
        ${r.notes.map((n) => `<p class="note">${n}</p>`).join('')}<button class="primary" data-act="close">Continue</button>`);
    }
    const r = s.history[s.history.length - 1];
    if (r) return dialog('Monthly report', `<p class="eyebrow">Month ${r.month} report</p><h2>${r.label}</h2>
      <div class="kpis"><div><small>Heats</small><b>${num(r.heats)}</b></div><div><small>Utilization</small><b>${pct(r.util)}</b></div><div><small>Yield / heat</small><b>$${r.yieldPerHeat.toFixed(2)}</b></div><div><small>Net cash</small><b>${signed(r.netCash)}</b></div></div>
      ${r.news.map((n) => `<p class="note">${n}</p>`).join('')}
      <div class="two"><div><h3>Revenue ${money(r.totalRevenue)}</h3>${lines(r.revenue)}<h3>EBITDA ${money(r.ebitda)}</h3>${lines(r.below)}</div><div><h3>Costs ${money(r.totalCosts)}</h3>${lines(r.costs)}</div></div>
      <button class="primary" data-act="close">Continue</button>`, true);
  }
  return '';
}

function selectorFor(el: HTMLElement): string | null {
  const keys = ['act', 'id', 'key'].filter((k) => el.dataset[k] !== undefined);
  return keys.length ? keys.map((k) => `[data-${k}="${CSS.escape(el.dataset[k]!)}"]`).join('') : null;
}

function render() {
  const y = window.scrollY;
  const prev = document.activeElement as HTMLElement | null;
  const hadModal = !!app.querySelector('.modal, .cutscene');
  const focusSel = prev && app.contains(prev) ? selectorFor(prev) : null;
  const drawerY = app.querySelector('.drawer')?.scrollTop ?? 0;
  const s = state;
  let html: string;
  if (!s) html = titleScreen();
  else if (s.phase === 'won' || s.phase === 'lost') html = endScreen(s);
  else html = hud(s) + (s.phase === 'pilot' ? pilotScreen(s) : s.phase === 'buildout' ? buildoutScreen(s) : operateScreen(s));
  app.innerHTML = html + modalView(s);
  app.querySelector('[data-world]')?.appendChild(world.canvas);
  const dr = app.querySelector('.drawer'); if (dr) dr.scrollTop = drawerY;
  window.scrollTo(0, y);
  const dlg = app.querySelector<HTMLElement>('.modal, .cutscene');
  if (dlg) {
    for (const c of Array.from(app.children)) if (!c.classList.contains('overlay') && !c.classList.contains('cutscene')) (c as HTMLElement).inert = true;
    ((focusSel && dlg.querySelector<HTMLElement>(focusSel)) || dlg.querySelector<HTMLElement>('button.primary, button:not(:disabled)'))?.focus({ preventScroll: true });
  } else if (focusSel && !hadModal) (app.querySelector(focusSel) as HTMLElement | null)?.focus({ preventScroll: true });
  else if (hadModal) app.querySelector<HTMLElement>('[data-act=liveShift], [data-act=launch], [data-act=start]')?.focus({ preventScroll: true });
}

function commit(err?: string | null, ok?: string) {
  const n = state?.achievements.length ?? 0;
  if (state && n > seenAch && !err) toast(`🏆 ${G.ACHIEVEMENTS.find((x) => x.id === state!.achievements[n - 1])?.name}${ok ? ` · ${ok}` : ''}`, true);
  else if (err) toast(err);
  else if (ok) toast(ok, true);
  seenAch = n;
  save(); render();
}

function react(s: G.GameState) {
  const list: Quip[] = s.phase === 'pilot' ? pilotQuips(s) : s.phase === 'operate' ? loungeQuips(s) : [];
  if (!list.length) return;
  const strong = list.filter((q) => q.mood !== 'happy');
  const q = pick(strong.length ? strong : list);
  world.say(q.text, q.mood);
}

function finishTurn(s: G.GameState, label?: string) {
  panel = '';
  if (s.phase === 'pilot') {
    const r = G.runPilotEvent(s);
    if (typeof r === 'string') return commit(r);
    if (label) r.notes.unshift(label);
    if (s.phase === 'pilot') modal = 'report';
    if (!G.venueAvailable(s, D.PILOT_VENUES.find((v) => v.id === visiting)!)) visiting = s.pilot.venue;
    return commit();
  }
  const r = G.nextMonth(s);
  if (typeof r === 'string') return commit(r);
  if (label) r.news.unshift(label);
  if (s.phase === 'operate') modal = 'report';
  commit();
}

app.addEventListener('click', (e) => {
  const el = (e.target as HTMLElement).closest<HTMLElement>('[data-act]');
  if (!el) return;
  const { act, id = '', key = '' } = el.dataset;
  const s = state;
  if (world.shift && act !== 'abandon') return;
  switch (act) {
    case 'scenario': scenario = id as D.Scenario; return render();
    case 'start': toastEl.classList.remove('show'); state = G.newGame(scenario); seenAch = 0; modal = 'help'; panel = ''; view = 'map'; visiting = 'sportsplex'; return commit();
    case 'continue': state = load(); seenAch = state?.achievements.length ?? 0; visiting = state?.pilot.venue ?? 'sportsplex'; view = 'venue'; panel = ''; return render();
    case 'help': modal = 'help'; return render();
    case 'close': modal = ''; return render();
    case 'reset': modal = 'reset'; return render();
    case 'home': state = null; modal = ''; panel = ''; return render();
    case 'again': state = null; modal = ''; panel = ''; save(); window.scrollTo(0, 0); return render();
  }
  if (!s) return;
  switch (act) {
    case 'map': view = 'map'; panel = ''; return render();
    case 'venueView': view = 'venue'; return render();
    case 'visit': visiting = id; view = 'venue'; panel = ''; return commit();
    case 'swapCity': view = view === 'louisville' ? 'venue' : 'louisville'; return render();
    case 'station':
      if (id === 'map') { view = 'map'; panel = ''; return render(); }
      if (id === 'demo') { if (G.canDemo(s)) return startDemo(s); return toast('You already drove a demo this turn.'); }
      panel = panel === id ? '' : id; return render();
    case 'closePanel': panel = ''; return render();
    case 'goals': modal = 'goals'; return render();
    case 'ledger': modal = 'ledger'; return render();
    case 'step': {
      const cfg = STEPS[key]; const [grp, f] = key.split('.');
      const obj = (grp === 'pilot' ? s.pilot : s.ops) as unknown as Record<string, number>;
      const nv = Math.max(cfg.min, Math.min(cfg.max, obj[f] + cfg.step * Number(id)));
      if (grp === 'pilot') obj[f] = nv; else G.setOps(s, f as keyof G.Ops, nv as never);
      commit(); return react(s);
    }
    case 'lever': {
      if (key === 'pilot.helper') s.pilot.helper = !s.pilot.helper;
      else { const k = key.slice(4) as keyof G.Ops; G.setOps(s, k, !s.ops[k] as never); }
      commit(); return react(s);
    }
    case 'meet': toastEl.classList.remove('show'); panel = ''; return commit(G.startMeeting(s, id));
    case 'nextBeat': G.advanceMeeting(s); return commit();
    case 'choose': return commit(G.chooseMeeting(s, Number(id)));
    case 'closeMeeting': G.closeMeeting(s); return commit();
    case 'leaveMeeting': G.leaveMeeting(s); return commit();
    case 'waitPilot': return commit(G.waitPilotTurn(s));
    case 'liveShift': return startLive(s);
    case 'abandon': world.stopShift(); return render();
    case 'demo': return startDemo(s);
    case 'sponsor': return commit(G.sponsorDriver(s, id), `Sponsoring ${id}`);
    case 'pilotEvent': case 'next': return finishTurn(s);
    case 'pilotUp': return commit(G.buyPilotUpgrade(s, id), `Installed ${D.PILOT_UPGRADES.find((u) => u.id === id)?.name}`);
    case 'bench': return commit(G.runBenchTest(s), 'HDZero bench test passed');
    case 'finishPilot': { const r = G.finishPilot(s); panel = ''; view = 'venue'; return commit(r); }
    case 'build': (s.build as unknown as Record<string, string>)[key] = id; return commit();
    case 'capex': s.build.skipped = s.build.skipped.includes(id) ? s.build.skipped.filter((x) => x !== id) : [...s.build.skipped, id]; return commit();
    case 'launch': { const r = G.launch(s); panel = ''; view = 'venue'; return commit(r, 'Grand opening!'); }
    case 'ops': G.setOps(s, key as keyof G.Ops, id as never); commit(); return react(s);
    case 'fleet': return commit(G.buyFleet(s, id as 'rig'), id === 'rig' ? 'Added a cockpit' : id === 'car' ? 'Added a car' : 'Added 6 LiPo packs');
    case 'overhaul': return commit(G.overhaul(s), 'Fleet overhauled');
    case 'upgrade': return commit(G.buyUpgrade(s, id), `Installed ${D.UPGRADES.find((u) => u.id === id)?.name}`);
    case 'finance': return commit(G.buyUpgrade(s, 'bar', true), 'Bar & kitchen financed and opened');
    case 'payLoan': return commit(G.payDownLoan(s, 10000), 'Loan payment made');
    case 'decide': { const err = G.resolveDecision(s, id); return commit(err, s.log[0]); }
  }
});

function startLive(s: G.GameState) {
  const pilot = s.phase === 'pilot';
  panel = ''; view = 'venue';
  render();
  world.startShift({
    crashRate: pilot ? G.pilotPreview(s).crash : G.opsCrash(s),
    spares: pilot ? 1 : s.cars - G.activeRigs(s),
    done: (perf) => { const res = G.applyLive(s, perf); finishTurn(s, `${res.label} on race day (${Math.round(perf * 100)}% handled).`); },
  });
  render();
}

function startDemo(s: G.GameState) {
  app.inert = true;
  playDemo({ onDone: (r) => { app.inert = false; if (!r) return render(); commit(null, G.applyDemo(s, r.laps, r.crashes)); } });
}

document.addEventListener('keydown', (e) => {
  if (state?.meeting && /^[1-3]$/.test(e.key)) {
    const b = app.querySelector<HTMLButtonElement>(`[data-act=choose][data-n="${e.key}"]`);
    if (b && !b.disabled) b.click();
    return;
  }
  if (e.key === 'Escape') {
    if (modal && (!state?.decision || modal === 'report')) { modal = ''; render(); }
    else if (panel) { panel = ''; render(); }
  }
});

render();
