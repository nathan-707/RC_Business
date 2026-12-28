import * as D from './data';
import { SCENES, sceneFor, type Scene, type Terms } from './scenes';

export type Phase = 'pilot' | 'buildout' | 'operate' | 'won' | 'lost';

export interface PilotResult {
  turn: number;
  venue: string;
  price: number;
  heats: number;
  capacity: number;
  revenue: number;
  costs: number;
  profit: number;
  crash: number;
  repeat: number;
  sickness: number;
  wtp: number;
  cancelled: boolean;
  notes: string[];
}

export interface PilotState {
  turn: number;
  venue: string;
  price: number;
  speedCap: number;
  helper: boolean;
  upgrades: string[];
  benchTested: boolean;
  signups: number;
  awareness: number;
  showcaseDone: boolean;
  results: PilotResult[];
}

export interface Buildout {
  funding: D.Funding;
  surface: string;
  zone: string;
  skipped: string[];
}

export interface Ops {
  price: number;
  bundles: boolean;
  leagueNights: number;
  membership: boolean;
  privateEvents: boolean;
  outreach: number;
  marketing: number;
  channel: string;
  techHours: number;
  hostHours: number;
  paidGM: boolean;
  speedCap: number;
  hours: string;
}

export interface Line { label: string; amount: number }

export interface MonthReport {
  month: number;
  label: string;
  heats: number;
  capacity: number;
  util: number;
  demand: number;
  lost: number;
  segments: { walkin: number; league: number; members: number; private: number };
  revenue: Line[];
  costs: Line[];
  totalRevenue: number;
  totalCosts: number;
  ebitda: number;
  below: Line[];
  netCash: number;
  cash: number;
  yieldPerHeat: number;
  wearPerHeat: number;
  crashRate: number;
  downtime: number;
  reputation: number;
  breakEven: number;
  news: string[];
}

export interface Decision {
  id: string;
  title: string;
  body: string;
  options: { id: string; label: string; detail: string }[];
}

export interface Modifier { label: string; demand: number; months: number }

export interface GameState {
  version: 1;
  seed: number;
  scenario: D.Scenario;
  phase: Phase;
  cash: number;
  reputation: number;
  pilot: PilotState;
  build: Buildout;
  ops: Ops;
  month: number;
  rigs: number;
  cars: number;
  batteries: number;
  upgrades: string[];
  launchFunding: number;
  capex: number;
  loanBalance: number;
  loanPayment: number;
  equipBalance: number;
  equipPayment: number;
  members: number;
  awareness: number;
  recovered: number;
  modifiers: Modifier[];
  decision: Decision | null;
  history: MonthReport[];
  log: string[];
  outcome: string;
  louisvilleMonths: number;
  condition: number;
  deals: Record<string, Deal>;
  meeting: Meeting | null;
  live: LiveResult | null;
  demoTurn: number;
  achievements: string[];
  league: LeagueDriver[];
  liveShifts: number;
  sponsored?: string | null;
}

export interface Deal { status: 'open' | 'refused'; terms: Terms; retryAt: number; great: boolean }
export interface Meeting { scene: string; beat: number; rapport: number; terms: Terms; reply: string | null; done: boolean }
export interface LiveResult { score: number; label: string }
export interface LeagueDriver { name: string; points: number; color: string }

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const round2 = (v: number) => Math.round(v * 100) / 100;

function rand(s: GameState): number {
  // mulberry32
  s.seed = (s.seed + 0x6d2b79f5) | 0;
  let t = s.seed;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const jitter = (s: GameState, amt: number) => 1 + (rand(s) * 2 - 1) * amt;

export function newGame(scenario: D.Scenario = 'base', seed = Date.now()): GameState {
  return {
    version: 1,
    seed: seed | 0,
    scenario,
    phase: 'pilot',
    cash: round2(D.FOUNDER_CASH - D.PILOT_KIT_COST),
    reputation: 50,
    pilot: { turn: 1, venue: 'sportsplex', price: 15, speedCap: 50, helper: true, upgrades: [], benchTested: false, signups: 0, awareness: 0, showcaseDone: false, results: [] },
    build: { funding: 'sba', surface: 'concrete', zone: 'etown', skipped: [] },
    ops: { price: 18, bundles: true, leagueNights: 0, membership: false, privateEvents: false, outreach: 300, marketing: 1500, channel: 'social', techHours: D.TECH_HOURS, hostHours: D.HOST_HOURS, paidGM: false, speedCap: 40, hours: 'plan' },
    month: 0,
    rigs: 0, cars: 0, batteries: 0,
    upgrades: [],
    launchFunding: 0, capex: 0,
    loanBalance: 0, loanPayment: 0, equipBalance: 0, equipPayment: 0,
    members: 0, awareness: 1, recovered: 0,
    modifiers: [], decision: null, history: [],
    log: [`Bought the Phase 1 pilot kit for $${D.PILOT_KIT_COST.toLocaleString()}.`],
    outcome: '',
    louisvilleMonths: 0,
    condition: 100,
    deals: {}, meeting: null, live: null, demoTurn: -1, achievements: [],
    league: LEAGUE_NAMES.map((name, i) => ({ name, points: 0, color: LEAGUE_COLORS[i] })),
    liveShifts: 0,
  };
}

// ---------------- Pilot ----------------

const LEAGUE_NAMES = ['Ava R.', 'Cole M.', 'Jess T.', 'Owen P.', 'Mia L.', 'Sam K.'];
const LEAGUE_COLORS = ['#f1f5f9', '#ef4444', '#38bdf8', '#facc15', '#22c55e', '#f97316'];

// ---------------- Meetings ----------------

const baseTerms = (): Terms => ({ rent: 1, share: 0, draw: 1 });
export function clock(s: GameState) { return s.phase === 'pilot' ? s.pilot.turn : 100 + s.month + (s.phase === 'buildout' ? -1 : 0); }
export function dealFor(s: GameState, venue: string): Deal | undefined {
  const sc = sceneFor(venue);
  return sc ? s.deals[sc.id] : undefined;
}
export function hasAccess(s: GameState, venue: string) {
  const sc = sceneFor(venue);
  return !sc || s.deals[sc.id]?.status === 'open';
}
export function termsFor(s: GameState, venue: string): Terms {
  const d = dealFor(s, venue);
  return d?.status === 'open' ? d.terms : baseTerms();
}
export function canMeet(s: GameState, sceneId: string): string | null {
  const sc = SCENES.find((x) => x.id === sceneId);
  if (!sc) return 'Unknown contact.';
  const d = s.deals[sceneId];
  if (d?.status === 'open') return 'You already have a deal.';
  if (d?.status === 'refused' && clock(s) < d.retryAt) return `${sc.name} will meet again later.`;
  if (sceneId === 'landlord' && s.phase !== 'buildout') return 'Unavailable.';
  if (sceneId === 'louisville' && (s.phase !== 'operate' || s.month < D.LOUISVILLE_MONTH)) return `Available from month ${D.LOUISVILLE_MONTH}.`;
  if (sceneId !== 'landlord' && sceneId !== 'louisville') {
    if (s.phase !== 'pilot') return 'Unavailable.';
    const v = D.PILOT_VENUES.find((x) => x.id === sc.venues[0])!;
    if (v.unlockTurn && s.pilot.turn < v.unlockTurn) return `Available ${D.PILOT_DATES[v.unlockTurn - 1]}.`;
  }
  return null;
}
export function startMeeting(s: GameState, sceneId: string): string | null {
  const err = canMeet(s, sceneId);
  if (err) return err;
  s.meeting = { scene: sceneId, beat: -1, rapport: 0, terms: baseTerms(), reply: null, done: false };
  return null;
}
export function currentScene(s: GameState): Scene | undefined {
  return s.meeting ? SCENES.find((x) => x.id === s.meeting!.scene) : undefined;
}
export function advanceMeeting(s: GameState) {
  const m = s.meeting, sc = currentScene(s);
  if (!m || !sc || m.done) return;
  if (m.beat >= 0 && m.reply === null) return;
  m.reply = null;
  m.beat++;
  if (m.beat >= sc.beats.length) finishMeeting(s);
}
export function choiceOrder(sceneId: string, beat: number) {
  let h = beat * 7;
  for (const ch of sceneId) h = (h * 31 + ch.charCodeAt(0)) % 997;
  const orders = [[0, 1, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0], [0, 2, 1], [1, 0, 2]];
  return orders[h % orders.length];
}
export function chooseMeeting(s: GameState, i: number): string | null {
  const m = s.meeting, sc = currentScene(s);
  if (!m || !sc || m.done || m.beat < 0 || m.reply !== null) return 'No choice to make.';
  const ch = sc.beats[m.beat].choices[i];
  if (!ch) return 'Unknown choice.';
  if (ch.cost && s.cash < ch.cost) return 'Not enough cash.';
  if (ch.cost) s.cash = round2(s.cash - ch.cost);
  if (ch.rep) s.reputation = clamp(s.reputation + ch.rep, 0, 100);
  m.rapport += ch.rapport;
  if (ch.terms) {
    m.terms.rent = clamp(m.terms.rent + (ch.terms.rent ?? 0), 0, 2);
    m.terms.share = clamp(m.terms.share + (ch.terms.share ?? 0), -0.1, 0.1);
    m.terms.draw = clamp(m.terms.draw + (ch.terms.draw ?? 0), 0.8, 1.5);
  }
  m.reply = ch.reply;
  return null;
}
function finishMeeting(s: GameState) {
  const m = s.meeting!, sc = currentScene(s)!;
  m.done = true;
  if (m.rapport >= sc.pass) {
    const great = m.rapport >= sc.great;
    const terms = { ...m.terms };
    if (great) {
      terms.draw = clamp(terms.draw + 0.1, 0.8, 1.6);
      if (sc.id === 'landlord' || sc.id === 'louisville') terms.rent = clamp(terms.rent - 0.03, 0, 2);
      else terms.rent = clamp(terms.rent - 0.1, 0, 2);
    }
    s.deals[sc.id] = { status: 'open', terms, retryAt: 0, great };
    s.log.unshift(`${sc.name} opened ${sc.place} to you${great ? ' on great terms' : ''}.`);
    if (s.phase === 'pilot' && !hasAccess(s, s.pilot.venue)) s.pilot.venue = sc.venues[0];
    unlock(s, 'handshake');
    if (great) unlock(s, 'closer');
  } else {
    // The landlord can be revisited right away so the buildout is never stuck.
    const retryAt = sc.id === 'landlord' ? clock(s) : clock(s) + 1;
    s.deals[sc.id] = { status: 'refused', terms: baseTerms(), retryAt, great: false };
    s.log.unshift(`${sc.name} turned you down at ${sc.place}.`);
  }
}
export function closeMeeting(s: GameState) {
  if (s.meeting && !s.meeting.done) return;
  s.meeting = null;
}
export function leaveMeeting(s: GameState) {
  // Walking out mid-meeting counts as a refusal.
  if (s.meeting && !s.meeting.done && s.meeting.beat >= 0) {
    s.meeting.rapport = -99;
    finishMeeting(s);
  }
  s.meeting = null;
}
export function stuckInPilot(s: GameState) {
  if (s.phase !== 'pilot' || pilotPassed(s)) return false;
  const open = D.PILOT_VENUES.filter((v) => venueUnlocked(s, v));
  if (open.some((v) => venueAvailable(s, v))) return false;
  return !open.some((v) => { const sc = sceneFor(v.id); return sc && canMeet(s, sc.id) === null; });
}
export function waitPilotTurn(s: GameState): string | null {
  if (!stuckInPilot(s)) return 'You still have venues to try.';
  s.log.unshift('You spent a weekend regrouping after being turned down.');
  advancePilot(s);
  return null;
}

export function describeTerms(t: Terms, share = false) {
  const out: string[] = [];
  if (!share && Math.abs(t.rent - 1) > 0.001) out.push(`${t.rent < 1 ? '' : '+'}${Math.round((t.rent - 1) * 100)}% rent`);
  if (share && Math.abs(t.share) > 0.001) out.push(`${t.share > 0 ? '+' : ''}${Math.round(t.share * 100)}% revenue share`);
  if (Math.abs(t.draw - 1) > 0.001) out.push(`${t.draw > 0 ? '+' : ''}${Math.round((t.draw - 1) * 100)}% turnout`);
  return out.length ? out.join(' · ') : 'Standard terms';
}

export function venueUnlocked(s: GameState, v: D.PilotVenue): boolean {
  if (v.unlockTurn && s.pilot.turn < v.unlockTurn) return false;
  if (v.kind === 'showcase') return s.pilot.signups >= D.SHOWCASE_SIGNUPS && !s.pilot.showcaseDone;
  return true;
}

export function venueAvailable(s: GameState, v: D.PilotVenue): boolean {
  if (!hasAccess(s, v.id)) return false;
  if (v.unlockTurn && s.pilot.turn < v.unlockTurn) return false;
  if (v.kind === 'showcase') return s.pilot.signups >= D.SHOWCASE_SIGNUPS && !s.pilot.showcaseDone;
  return true;
}

export function buyPilotUpgrade(s: GameState, id: string): string | null {
  const u = D.PILOT_UPGRADES.find((x) => x.id === id);
  if (!u || s.phase !== 'pilot') return 'Unavailable.';
  if (s.pilot.upgrades.includes(id)) return 'Already installed.';
  if (s.cash < u.cost) return 'Not enough cash.';
  s.cash = round2(s.cash - u.cost);
  s.pilot.upgrades.push(id);
  return null;
}

export function runBenchTest(s: GameState): string | null {
  if (s.phase !== 'pilot') return 'Unavailable.';
  if (s.pilot.benchTested) return 'Already tested.';
  s.pilot.benchTested = true;
  s.log.unshift('HDZero indoor multipath bench test passed. Phase 2 fleet order is cleared.');
  return null;
}

export function crashRateFor(speedCap: number): number {
  // ~3% at 40%, rising steeply above 50%
  const x = speedCap / 100;
  return 0.012 + 0.045 * x + Math.max(0, x - 0.5) * 0.08;
}

export function sicknessFor(speedCap: number, goggles: boolean): number {
  const x = speedCap / 100;
  const base = goggles ? 0.018 : 0.004;
  return base + (goggles ? 0.05 : 0.015) * x + Math.max(0, x - 0.5) * (goggles ? 0.1 : 0.03);
}

export function venueCost(s: GameState, v: D.PilotVenue, helper = s.pilot.helper) {
  return Math.round(v.rent * termsFor(s, v.id).rent) + v.coi + (helper ? D.HELPER_RATE * D.PILOT_HOURS : 0);
}

export function pilotPreview(s: GameState) {
  const p = s.pilot;
  const v = D.PILOT_VENUES.find((x) => x.id === p.venue)!;
  const has = (id: string) => p.upgrades.includes(id);
  const winter = p.turn <= 6;
  const capacity = Math.round(D.PILOT_RIGS * D.HEATS_PER_RIG_HOUR * D.PILOT_HOURS * (p.helper ? 1 : 0.6));
  const scen = D.SCENARIOS[s.scenario].demand[0];
  const scenAdj = 1 + (scen - 1) * 0.4;
  const terms = termsFor(s, v.id);
  const live = s.live ? s.live.score : 0;
  const visitors = v.draw * terms.draw * (1 + p.awareness) * scenAdj * (winter && v.kind === 'indoor' ? 0.95 : 1);
  let crash = crashRateFor(p.speedCap);
  if (has('spurs')) crash *= 0.8;
  if (winter && !has('lipo')) crash *= 1.2;
  if (v.kind === 'outdoor' && !has('ozite')) crash *= 1.15;
  if (!p.helper) crash *= 1.25;
  crash *= 1 - live * 0.25;
  let sickness = sicknessFor(p.speedCap, true);
  if (has('layout')) sickness *= 0.7;
  const thrill = clamp((p.speedCap - 20) / 40, -0.4, 0.6);
  let wtp = 0.86 - (p.price - 15) * 0.035 + thrill * 0.08 + (p.helper ? 0.02 : -0.08) + (has('bundles') ? 0.02 : 0);
  wtp = clamp(wtp, 0.2, 0.97);
  let repeat = 0.4 - (p.price - 15) * 0.02 + thrill * 0.1 - Math.max(0, crash - 0.04) * 2 - Math.max(0, sickness - 0.05) * 2;
  if (has('bundles')) repeat += 0.07;
  if (!p.helper) repeat -= 0.08;
  repeat = clamp(repeat, 0.05, 0.8);
  const buyers = visitors * wtp;
  const demand = buyers * (1 + repeat);
  const heats = Math.min(capacity, demand * (1 + live * 0.1));
  const avgPrice = has('bundles') ? p.price * (1 - repeat * 0.1) : p.price;
  const revenue = heats * avgPrice;
  const fixed = venueCost(s, v);
  const variable = heats * (D.LINER_COST + D.WEAR_BASE * (crash / 0.03) + avgPrice * D.CARD_PCT + D.CARD_FIXED);
  const share = v.revShare ? clamp(v.revShare + terms.share, 0.05, 0.4) : 0;
  const costs = fixed + variable + revenue * share;
  return { venue: v, capacity, heats, crash, sickness, wtp, repeat, revenue, costs, profit: revenue - costs, fixed };
}

export function runPilotEvent(s: GameState): PilotResult | string {
  if (s.phase !== 'pilot') return 'The pilot is over.';
  const p = s.pilot;
  const v = D.PILOT_VENUES.find((x) => x.id === p.venue);
  if (s.meeting) return 'Finish your meeting first.';
  if (!v || !venueAvailable(s, v)) return 'Meet the venue contact before booking this venue.';
  const pv = pilotPreview(s);
  if (s.cash < pv.fixed) return `You need $${pv.fixed} to book this event.`;
  const notes: string[] = [];
  const cancelChance = p.upgrades.includes('ozite') ? 0.06 : 0.18;
  if (v.kind === 'outdoor' && rand(s) < cancelChance) {
    const costs = v.coi * 0.5;
    s.cash = round2(s.cash - costs);
    const r: PilotResult = { turn: p.turn, venue: v.name, price: p.price, heats: 0, capacity: pv.capacity, revenue: 0, costs, profit: -costs, crash: 0, repeat: 0, sickness: 0, wtp: 0, cancelled: true, notes: ['Rain cancelled the outdoor pop-up.'] };
    p.results.push(r);
    s.live = null;
    advancePilot(s);
    return r;
  }
  const heats = Math.round(Math.min(pv.capacity, pv.heats * jitter(s, 0.08)));
  const scale = pv.heats > 0 ? heats / pv.heats : 0;
  const revenue = pv.revenue * scale;
  const costs = pv.fixed + (pv.costs - pv.fixed) * scale;
  const crash = pv.crash * jitter(s, 0.1);
  const sickness = pv.sickness * jitter(s, 0.1);
  const repeat = clamp(pv.repeat * jitter(s, 0.05), 0, 1);
  const wtp = clamp(pv.wtp * jitter(s, 0.04), 0, 1);
  if (heats >= pv.capacity) notes.push('Sold out: every slot was filled.');
  if (!p.helper) notes.push('Running solo forced staggered time trials and cut capacity.');
  if (crash > D.PILOT_GATES.crash) notes.push('Too many crashes. Lower the novice speed cap or add steel spurs.');
  if (sickness >= D.PILOT_GATES.sickness) notes.push('First-timers felt motion sick. Lower the speed cap or smooth the layout.');
  if (p.price < D.PILOT_GATES.wtpPrice) notes.push('Prices under $15 do not count toward willingness to pay.');
  if (v.kind === 'showcase') {
    p.showcaseDone = true;
    s.reputation = clamp(s.reputation + 8, 0, 100);
    notes.push('The championship showcase boosted your reputation.');
  }
  const r: PilotResult = { turn: p.turn, venue: v.name, price: p.price, heats, capacity: pv.capacity, revenue, costs, profit: revenue - costs, crash, repeat, sickness, wtp, cancelled: false, notes };
  s.cash = round2(s.cash + r.profit);
  p.results.push(r);
  s.live = null;
  if (heats >= pv.capacity) unlock(s, 'soldout');
  p.signups += Math.round(heats * 0.35);
  p.awareness = Math.min(0.35, p.awareness + 0.04);
  const quality = (repeat - 0.35) * 20 - Math.max(0, crash - 0.04) * 60 - Math.max(0, sickness - 0.05) * 60;
  s.reputation = clamp(s.reputation + clamp(quality, -4, 1.5), 0, 100);
  advancePilot(s);
  return r;
}

function advancePilot(s: GameState) {
  s.pilot.turn += 1;
  const v = D.PILOT_VENUES.find((x) => x.id === s.pilot.venue);
  if (!v || !venueAvailable(s, v)) s.pilot.venue = D.PILOT_VENUES.find((x) => venueAvailable(s, x))?.id ?? 'sportsplex';
  if (s.cash < 0) return lose(s, 'The pilot ran out of cash.');
  const cheapest = Math.min(...D.PILOT_VENUES.filter((x) => venueUnlocked(s, x)).map((x) => venueCost(s, x, false)));
  if (s.cash < cheapest && !pilotPassed(s)) return lose(s, 'The pilot ran out of cash to book another event.');
  if (s.pilot.turn > D.PILOT_TURNS && !pilotPassed(s)) {
    lose(s, 'The pilot window closed before you met every validation gate.');
  }
}

export function pilotKpis(s: GameState) {
  const done = s.pilot.results.filter((r) => !r.cancelled);
  const heats = done.reduce((a, r) => a + r.heats, 0);
  const recent = done.slice(-3);
  const avg = (k: 'crash' | 'repeat' | 'sickness') => {
    const n = recent.reduce((a, r) => a + r.heats, 0);
    return n ? recent.reduce((a, r) => a + r[k] * r.heats, 0) / n : null;
  };
  const priced = done.filter((r) => r.price >= D.PILOT_GATES.wtpPrice).slice(-3);
  const pn = priced.reduce((a, r) => a + r.heats, 0);
  const wtp = pn ? priced.reduce((a, r) => a + r.wtp * r.heats, 0) / pn : null;
  const crash = avg('crash'), repeat = avg('repeat'), sickness = avg('sickness');
  const G = D.PILOT_GATES;
  return {
    heats, crash, repeat, sickness, wtp,
    gates: [
      { id: 'heats', label: 'Paid non-friend heats', value: `${heats} / ${G.heats}`, pass: heats >= G.heats, progress: clamp(heats / G.heats, 0, 1) },
      { id: 'crash', label: 'Crash-to-repair ≤ 4%', value: pct(crash), pass: crash !== null && crash <= G.crash },
      { id: 'repeat', label: 'Repeat conversion ≥ 35%', value: pct(repeat), pass: repeat !== null && repeat >= G.repeat },
      { id: 'sickness', label: 'Motion sickness < 5%', value: pct(sickness), pass: sickness !== null && sickness < G.sickness },
      { id: 'wtp', label: 'Willingness to pay ≥ 70% at $15+', value: pct(wtp), pass: wtp !== null && wtp >= G.wtp },
      { id: 'bench', label: 'HDZero bench test', value: s.pilot.benchTested ? 'Passed' : 'Not run', pass: s.pilot.benchTested },
    ],
  };
}
const pct = (v: number | null) => (v === null ? '—' : `${(v * 100).toFixed(1)}%`);

export function pilotPassed(s: GameState) {
  return pilotKpis(s).gates.every((g) => g.pass);
}

export function finishPilot(s: GameState): string | null {
  if (s.phase !== 'pilot') return 'Unavailable.';
  if (!pilotPassed(s)) return 'Meet every validation gate first.';
  s.phase = 'buildout';
  s.log.unshift('Pilot validated. Time to raise launch funding.');
  return null;
}

// ---------------- Buildout ----------------

export function capexLines(b: Buildout): Line[] {
  const surf = D.SURFACES.find((x) => x.id === b.surface)!;
  const lines: Line[] = [];
  for (const c of D.CAPEX) {
    if (b.skipped.includes(c.id) && c.optional) continue;
    let cost = c.cost;
    let label = c.name;
    if (c.id === 'floor') { cost = surf.floor; label = `Floor: ${surf.name}`; }
    if (c.id === 'barriers') { cost = surf.barriers; label = 'Barriers'; }
    lines.push({ label, amount: cost });
  }
  return lines;
}

export function buildoutSummary(b: Buildout) {
  const lines = capexLines(b);
  const capex = round2(lines.reduce((a, l) => a + l.amount, 0));
  const funding = D.LAUNCH_FUNDING;
  const loan = b.funding === 'sba' ? D.SBA_LOAN : 0;
  const payment = b.funding === 'sba' ? D.SBA_PAYMENT : 0;
  return { lines, capex, funding, reserve: round2(funding - capex), loan, payment };
}

export function launch(s: GameState): string | null {
  if (s.phase !== 'buildout') return 'Unavailable.';
  if (!hasAccess(s, 'flagship')) return 'Meet the landlord before signing the lease.';
  const b = buildoutSummary(s.build);
  if (b.reserve < 0) return 'Buildout costs more than the funding.';
  s.launchFunding = b.funding;
  s.capex = b.capex;
  s.loanBalance = b.loan;
  s.loanPayment = b.payment;
  s.cash = round2(s.cash + b.reserve);
  s.rigs = D.BASE_RIGS;
  s.cars = 8;
  s.batteries = s.build.skipped.includes('packs') ? 8 : 24;
  s.month = 1;
  s.phase = 'operate';
  unlock(s, 'grandopening');
  s.awareness = s.build.skipped.includes('opening') ? 0.85 : 1;
  if (s.build.skipped.includes('contingency')) {
    const overrun = Math.round(2000 + rand(s) * 6000);
    s.cash = round2(s.cash - overrun);
    s.log.unshift(`Buildout overrun cost $${overrun.toLocaleString()} with no contingency.`);
  }
  s.log.unshift(`Opened the 3,250 sq ft flagship after a 60-day buildout.`);
  return null;
}

// ---------------- Operations ----------------

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
// Flagship opens in October 2027, alongside the Ford Energy hiring window.
export function monthIndex(m: number) { return (9 + m - 1) % 12; }
export function monthLabel(m: number) {
  const abs = 9 + m - 1;
  return `${MONTHS[abs % 12]} ${2027 + Math.floor(abs / 12)}`;
}
const SEASON = [0.9, 0.92, 1.0, 1.05, 1.08, 1.1, 1.08, 1.02, 0.98, 1.0, 1.0, 1.07];
const SEASON_AVG = SEASON.reduce((a, b) => a + b, 0) / 12;

export function planUtil(m: number): number {
  if (m <= 12) return 0.22 + 0.02 * (m - 1);
  if (m <= 24) return 0.44 + (0.516 - 0.44) * ((m - 12) / 12);
  return 0.516 + (0.558 - 0.516) * (Math.min(m, 36) - 24) / 12;
}

export function hoursOption(s: GameState) { return D.HOURS_OPTIONS.find((h) => h.id === s.ops.hours)!; }
export function monthlyHours(s: GameState) { return Math.round(D.BASE_HOURS_MONTH * hoursOption(s).week / D.BASE_HOURS_WEEK); }

export function activeRigs(s: GameState) { return Math.min(s.rigs, s.cars); }
export function capacity(s: GameState) { return activeRigs(s) * D.HEATS_PER_RIG_HOUR * monthlyHours(s); }

export function staffingCost(o: Ops) {
  return (o.techHours * D.TECH_RATE + o.hostHours * D.HOST_RATE) * D.BURDEN + (o.paidGM ? D.PAID_GM : 0);
}

export function fixedCosts(s: GameState): Line[] {
  const o = s.ops;
  const hrs = hoursOption(s).week / D.BASE_HOURS_WEEK;
  return [
    { label: 'Lease & NNN', amount: D.RENT * termsFor(s, 'flagship').rent },
    { label: 'Utilities & fiber', amount: D.FIXED.utilities * (0.7 + 0.3 * hrs) },
    { label: 'Insurance', amount: D.FIXED.insurance },
    { label: 'Staffing', amount: staffingCost(o) },
    { label: 'Software & POS', amount: D.FIXED.software },
    { label: 'Marketing', amount: o.marketing },
    { label: 'G&A', amount: D.FIXED.ga },
  ];
}

export function hasUp(s: GameState, id: string) { return s.upgrades.includes(id); }
const skipped = (s: GameState, id: string) => s.build.skipped.includes(id);

export function opsCrash(s: GameState) {
  const surf = D.SURFACES.find((x) => x.id === s.build.surface)!;
  let c = crashRateFor(s.ops.speedCap) * surf.wear;
  if (hasUp(s, 'presets')) c *= 0.85;
  if (hasUp(s, 'cooling')) c *= 0.95;
  c *= 1 + (100 - s.condition) / 100;
  return c;
}

export function wearPerHeat(s: GameState) {
  let w = D.WEAR_BASE * (opsCrash(s) / crashRateFor(40));
  if (skipped(s, 'parts')) w *= 1.25;
  if (skipped(s, 'printer')) w *= 1.1;
  return w;
}

export function downtimeRate(s: GameState) {
  const rigs = activeRigs(s);
  if (rigs === 0) return 1;
  const spares = s.cars - rigs;
  const crash = opsCrash(s);
  const need = Math.ceil(rigs / 3);
  let d = 0.01 + Math.max(0, need - spares) * 0.04 * (crash / 0.03) + Math.max(0, crash - 0.04) * 1.5;
  const packsPerRig = s.batteries / rigs;
  if (packsPerRig < 3) d += (3 - packsPerRig) * 0.06;
  const hrs = monthlyHours(s);
  if (s.ops.techHours < hrs) d += ((hrs - s.ops.techHours) / hrs) * 0.25;
  if (skipped(s, 'parts')) d += 0.02;
  return clamp(d, 0, 0.6);
}

export function fnbPerHeat(s: GameState) { return D.FNB_PER_HEAT + (hasUp(s, 'merch') ? 0.75 : 0); }

export function memberGoal(s: GameState) {
  const ch = D.CHANNELS.find((c) => c.id === s.ops.channel)!;
  const m = Math.max(1, s.month);
  const year = Math.min(2, Math.floor((m - 1) / 12));
  return (planUtil(m) * 6144 * D.SCENARIOS[s.scenario].demand[year] * 0.16 / 6) * ch.league * (0.6 + s.reputation / 150);
}

export interface Forecast {
  capacity: number;
  demand: number;
  heats: number;
  segments: MonthReport['segments'];
  racing: { walkin: number; league: number; members: number; private: number };
  fnb: number;
  bar: number;
  licensing: number;
  louisville: number;
  variable: Line[];
  fixed: Line[];
  downtime: number;
  crash: number;
  wear: number;
  events: { one: number; two: number };
}

export function forecast(s: GameState, noise = 1): Forecast {
  const o = s.ops;
  const m = Math.max(1, s.month);
  const year = Math.min(2, Math.floor((m - 1) / 12));
  const scen = D.SCENARIOS[s.scenario].demand[year];
  const zone = D.TAX_ZONES.find((z) => z.id === s.build.zone)!;
  const surf = D.SURFACES.find((x) => x.id === s.build.surface)!;
  const ch = D.CHANNELS.find((c) => c.id === o.channel)!;
  const hrs = hoursOption(s);
  const mi = monthIndex(m);
  const season = SEASON[mi] / SEASON_AVG;
  const mods = s.modifiers.reduce((a, x) => a * x.demand, 1);
  const rep = 0.75 + s.reputation / 100 * 0.4; // ~1.0 at reputation 62
  const live = s.live ? s.live.score : 0;
  let appeal = surf.appeal * zone.demand * hrs.demand * rep * s.awareness * mods * season * noise * termsFor(s, 'flagship').draw * (1 + live * 0.08);
  if (hasUp(s, 'glass')) appeal *= 1.06;
  if (hasUp(s, 'scenery')) appeal *= 1.04;
  if (hasUp(s, 'bar')) appeal *= 1.05;
  if (skipped(s, 'av')) appeal *= 0.95;
  // Extra rigs beyond 6 draw some additional demand.
  appeal *= 1 + Math.max(0, s.rigs - 6) * 0.06;
  const base = planUtil(m) * 6144 * scen * appeal;
  const idx = o.price / 18;
  const elastic = Math.pow(18 / o.price, 1.3);

  // Walk-ins
  let walkin = base * 0.46 * elastic * ch.walkin * (o.bundles ? 1.08 : 0.85);
  if (o.channel === 'sports' && mi >= 3 && mi <= 7) walkin *= 1.12;
  // League nights: each weekly night fills off-peak slots
  const league = base * 0.06 * o.leagueNights * ch.league * (skipped(s, 'av') ? 0.7 : 1) * Math.pow(18 / o.price, 0.8);
  const members = o.membership ? (s.members || Math.round(memberGoal(s) * 0.5)) : 0;
  const memberHeats = members * 6;
  // Private events
  let priv = 0;
  if (o.privateEvents) {
    const reach = 0.55 + 0.45 * Math.min(1.6, Math.sqrt(o.outreach / 300));
    priv = base * 0.18 * reach * ch.private * (hasUp(s, 'booking') ? 1.15 : 1) * (hasUp(s, 'bar') ? 1.15 : 1) * Math.pow(18 / o.price, 0.7);
  }
  const demand = walkin + league + memberHeats + priv;
  const cap = capacity(s);
  const downtime = clamp(downtimeRate(s) - live * 0.02, 0, 0.6);
  const usable = cap * (1 - downtime);
  // Peak-hour crowding: some demand is lost before full capacity.
  const crowd = demand > usable * 0.7 ? usable * 0.7 + (demand - usable * 0.7) * 0.6 : demand;
  const heats = Math.max(0, Math.min(usable, crowd));
  const k = demand > 0 ? heats / demand : 0;
  const seg = { walkin: walkin * k, league: league * k, members: memberHeats * k, private: priv * k };
  const walkYield = o.price * (o.bundles ? 16 / 18 : 1);
  const leagueYield = 10 * idx;
  const one = seg.private * 0.4 / 24;
  const two = seg.private * 0.6 / 48;
  // Private packages include podium and hospitality add-ons that lift effective yield.
  const privRevenue = (one * 269 + two * 479) * idx * 1.45;
  const racing = {
    walkin: seg.walkin * walkYield,
    league: seg.league * leagueYield,
    members: members * 79,
    private: privRevenue,
  };
  const racingTotal = racing.walkin + racing.league + racing.members + racing.private;
  const fnb = heats * fnbPerHeat(s);
  const util = cap ? heats / cap : 0;
  const bar = hasUp(s, 'bar') ? D.BAR_REVENUE * clamp(0.55 + util, 0.6, 1.15) : 0;
  const licensing = hasUp(s, 'license') ? 2500 + s.reputation * 40 : 0;
  const lt = termsFor(s, 'louisville');
  const louisville = hasUp(s, 'louisville') ? (30000 + Math.min(12, s.louisvilleMonths) * 1500) * lt.draw : 0;
  const wear = wearPerHeat(s) * (1 - live * 0.15);
  const variable: Line[] = [
    { label: 'Crash & wear', amount: heats * wear },
    { label: 'Concessions COGS', amount: fnb * D.FNB_COGS },
    { label: 'Card fees', amount: (racingTotal + fnb) * D.CARD_PCT + heats * D.CARD_FIXED },
    { label: 'Peak marshal buffer', amount: heats * D.MARSHAL_BUFFER },
  ];
  if (o.privateEvents && o.outreach > 0) variable.push({ label: 'Corporate outreach', amount: o.outreach });
  if (bar) {
    variable.push({ label: 'Bar & kitchen costs', amount: bar * (1 - D.BAR_EBITDA / D.BAR_REVENUE) - bar * D.ALCOHOL_FEE });
    variable.push({ label: 'Alcohol fee (4%)', amount: bar * D.ALCOHOL_FEE });
  }
  if (licensing) variable.push({ label: 'Licensing kit costs', amount: licensing * 0.45 });
  if (louisville) variable.push({ label: 'Louisville operations', amount: 24000 * lt.rent + louisville * 0.12 });
  return { capacity: cap, demand, heats, segments: seg, racing, fnb, bar, licensing, louisville, variable, fixed: fixedCosts(s), downtime, crash: opsCrash(s), wear, events: { one, two } };
}

export function revenueLines(f: Forecast): Line[] {
  const l: Line[] = [
    { label: 'Walk-ins & bundles', amount: f.racing.walkin },
    { label: 'League nights', amount: f.racing.league },
    { label: 'Memberships', amount: f.racing.members },
    { label: 'Private Grand Prix', amount: f.racing.private },
    { label: 'Concessions & merch', amount: f.fnb },
  ];
  if (f.bar) l.push({ label: 'Bar & kitchen', amount: f.bar });
  if (f.licensing) l.push({ label: 'Hardware licensing', amount: f.licensing });
  if (f.louisville) l.push({ label: 'Louisville location', amount: f.louisville });
  return l;
}
export const sum = (l: Line[]) => l.reduce((a, x) => a + x.amount, 0);

export function breakEvenHeats(s: GameState, f = forecast(s)) {
  const fixed = sum(f.fixed);
  const racing = f.racing.walkin + f.racing.league + f.racing.members + f.racing.private;
  if (f.heats <= 0) return Infinity;
  const perHeatRev = (racing + f.fnb) / f.heats;
  const perHeatVar = f.wear + fnbPerHeat(s) * D.FNB_COGS + perHeatRev * D.CARD_PCT + D.CARD_FIXED + D.MARSHAL_BUFFER;
  const contrib = perHeatRev - perHeatVar;
  return contrib > 0 ? fixed / contrib : Infinity;
}

export function setOps<K extends keyof Ops>(s: GameState, key: K, value: Ops[K]) {
  const o = s.ops;
  const num = (v: unknown, lo: number, hi: number) => clamp(Number(v) || 0, lo, hi);
  switch (key) {
    case 'price': o.price = num(value, 10, 28); break;
    case 'leagueNights': o.leagueNights = Math.round(num(value, 0, 3)); break;
    case 'outreach': o.outreach = num(value, 0, 1500); break;
    case 'marketing': o.marketing = num(value, 0, 5000); break;
    case 'techHours': o.techHours = num(value, 0, 400); break;
    case 'hostHours': o.hostHours = num(value, 0, 300); break;
    case 'speedCap': o.speedCap = num(value, 10, 100); break;
    case 'channel': if (D.CHANNELS.some((c) => c.id === value)) o.channel = value as string; break;
    case 'hours': if (D.HOURS_OPTIONS.some((h) => h.id === value)) o.hours = value as string; break;
    default: (o as unknown as Record<string, unknown>)[key] = Boolean(value);
  }
}

export function buyFleet(s: GameState, kind: 'rig' | 'car' | 'battery'): string | null {
  if (s.phase !== 'operate') return 'Unavailable.';
  const cost = kind === 'rig' ? D.RIG_COST : kind === 'car' ? D.CAR_COST : D.BATTERY_COST * 6;
  if (kind === 'rig' && s.rigs >= D.MAX_RIGS) return 'The sim pit holds at most 8 cockpits.';
  if (kind === 'car' && s.cars >= 14) return 'The pit shelf is full.';
  if (kind === 'battery' && s.batteries >= 48) return 'The charging cabinet is full.';
  if (s.cash < cost) return 'Not enough cash.';
  s.cash = round2(s.cash - cost);
  if (kind === 'rig') s.rigs++;
  if (kind === 'car') s.cars++;
  if (kind === 'battery') s.batteries += 6;
  return null;
}

export function upgradeStatus(s: GameState, u: D.Upgrade): string | null {
  if (hasUp(s, u.id)) return 'Installed';
  if (u.phase3 && s.month < D.PHASE3_MONTH) return `Unlocks in month ${D.PHASE3_MONTH}`;
  if (u.id === 'louisville' && s.month < D.LOUISVILLE_MONTH) return `Unlocks in month ${D.LOUISVILLE_MONTH}`;
  if (u.id === 'louisville' && !hasUp(s, 'bar')) return 'Requires the bar & kitchen';
  if (u.id === 'louisville' && !hasAccess(s, 'louisville')) return 'Meet the broker first';
  if (s.cash < u.cost) return 'Not enough cash';
  return null;
}

export function buyUpgrade(s: GameState, id: string, finance = false): string | null {
  if (s.phase !== 'operate') return 'Unavailable.';
  const u = D.UPGRADES.find((x) => x.id === id);
  if (!u) return 'Unknown upgrade.';
  const st = upgradeStatus(s, u);
  if (finance && id === 'bar') {
    if (st && st !== 'Not enough cash') return st;
    const down = u.cost * D.BAR_DOWN;
    if (s.cash < down) return 'Not enough cash for the down payment.';
    s.cash = round2(s.cash - down);
    s.equipBalance = u.cost - down;
    s.equipPayment = round2((s.equipBalance * 1.12) / D.BAR_FINANCE_MONTHS);
    s.equipBalance = s.equipPayment * D.BAR_FINANCE_MONTHS;
  } else {
    if (st) return st;
    s.cash = round2(s.cash - u.cost);
  }
  s.upgrades.push(id);
  if (id === 'bar') unlock(s, 'bar');
  if (id === 'louisville') unlock(s, 'louisville');
  if (id === 'scenery') s.reputation = clamp(s.reputation + 4, 0, 100);
  if (id === 'glass') s.reputation = clamp(s.reputation + 5, 0, 100);
  s.log.unshift(`Installed ${u.name}.`);
  return null;
}

export function overhaulCost(s: GameState) { return Math.round(s.cars * 120 * (skipped(s, 'printer') ? 1.3 : 1)); }
export function overhaul(s: GameState): string | null {
  if (s.phase !== 'operate') return 'Unavailable.';
  if (s.condition >= 95) return 'The fleet is already in good shape.';
  const c = overhaulCost(s);
  if (s.cash < c) return 'Not enough cash.';
  s.cash = round2(s.cash - c);
  s.condition = 100;
  s.log.unshift('Completed a Monday maintenance overhaul.');
  return null;
}

export function payDownLoan(s: GameState, amount: number): string | null {
  if (s.phase !== 'operate' || s.loanBalance <= 0) return 'No loan to repay.';
  const pay = Math.min(amount, s.loanBalance);
  if (s.cash < pay) return 'Not enough cash.';
  s.cash = round2(s.cash - pay);
  s.loanBalance = round2(s.loanBalance - pay);
  if (s.loanBalance <= 0) s.loanPayment = 0;
  return null;
}

// ---------------- Events ----------------

const DECISIONS: Decision[] = [
  { id: 'knox', title: 'Fort Knox unit wants a weekday buyout', body: 'A unit asks for a discounted Tuesday Grand Prix series.', options: [
    { id: 'yes', label: 'Accept at a discount', detail: '+$3,500 now and +3 reputation' },
    { id: 'no', label: 'Hold full price', detail: 'No change' } ] },
  { id: 'sports', title: 'Sports Park tournament sponsorship', body: 'A regional tournament offers signage and a booth.', options: [
    { id: 'yes', label: 'Sponsor for $2,000', detail: '+12% demand for 2 months' },
    { id: 'no', label: 'Pass', detail: 'No change' } ] },
  { id: 'copycat', title: 'Copycat sim lounge announced', body: 'A competitor is advertising a software-only sim lounge nearby.', options: [
    { id: 'yes', label: 'Counter-campaign for $3,000', detail: 'Keeps demand steady and +2 reputation' },
    { id: 'no', label: 'Ignore it', detail: '−8% demand for 3 months' } ] },
  { id: 'influencer', title: 'Local creator offers a video', body: 'A Kentucky motorsports creator wants to film your FPV feed.', options: [
    { id: 'yes', label: 'Pay $1,200', detail: '+10% demand next month and +2 reputation' },
    { id: 'no', label: 'Decline', detail: 'No change' } ] },
  { id: 'inspection', title: 'Fire marshal follow-up', body: 'The fire marshal wants updated LiPo storage logs and signage.', options: [
    { id: 'yes', label: 'Comply for $800', detail: 'No further trouble' },
    { id: 'no', label: 'Delay it', detail: 'Risk a $4,000 fine' } ] },
  { id: 'staff', title: 'Your RC tech has another offer', body: 'A dealership is recruiting your track marshal.', options: [
    { id: 'yes', label: 'Retention bonus $1,500', detail: '+2 reputation' },
    { id: 'no', label: 'Let them go', detail: '−6% demand for 2 months while retraining' } ] },
];

export function resolveDecision(s: GameState, opt: string): string | null {
  const d = s.decision;
  if (!d) return 'Nothing to decide.';
  if (!d.options.some((o) => o.id === opt)) return 'Unknown option.';
  const yes = opt === 'yes';
  const cost: Record<string, number> = { sports: 2000, copycat: 3000, influencer: 1200, inspection: 800, staff: 1500 };
  if (yes && cost[d.id] && s.cash < cost[d.id]) return 'Not enough cash.';
  let msg = '';
  switch (d.id) {
    case 'knox': if (yes) { s.cash += 3500; s.reputation = clamp(s.reputation + 3, 0, 100); msg = 'Hosted the Fort Knox buyout.'; } else msg = 'Declined the Fort Knox buyout.'; break;
    case 'sports': if (yes) { s.cash -= 2000; s.modifiers.push({ label: 'Sports Park sponsorship', demand: 1.12, months: 2 }); msg = 'Sponsored the Sports Park tournament.'; } else msg = 'Passed on the sponsorship.'; break;
    case 'copycat': if (yes) { s.cash -= 3000; s.reputation = clamp(s.reputation + 2, 0, 100); msg = 'Ran a counter-campaign.'; } else { s.modifiers.push({ label: 'Copycat competitor', demand: 0.92, months: 3 }); msg = 'A copycat lounge is drawing customers.'; } break;
    case 'influencer': if (yes) { s.cash -= 1200; s.reputation = clamp(s.reputation + 2, 0, 100); s.modifiers.push({ label: 'Creator video', demand: 1.1, months: 1 }); msg = 'Creator video went live.'; } else msg = 'Declined the creator.'; break;
    case 'inspection': if (yes) { s.cash -= 800; msg = 'Updated LiPo safety compliance.'; } else if (rand(s) < 0.5) { s.cash -= 4000; msg = 'Fined $4,000 for delayed LiPo compliance.'; } else msg = 'Got away with delaying compliance.'; break;
    case 'staff': if (yes) { s.cash -= 1500; s.reputation = clamp(s.reputation + 2, 0, 100); msg = 'Kept your RC tech.'; } else { s.modifiers.push({ label: 'New tech training', demand: 0.94, months: 2 }); msg = 'Training a replacement tech.'; } break;
  }
  s.cash = round2(s.cash);
  s.decision = null;
  s.log.unshift(msg);
  if (s.cash < 0) lose(s, 'The business ran out of cash.');
  return null;
}

function incident(s: GameState, news: string[]): number {
  let cost = 0;
  const fireRisk = (skipped(s, 'cabinet') ? 0.06 : 0.005) + (skipped(s, 'fire') ? 0.1 : 0);
  if (rand(s) < fireRisk) {
    cost += 6000;
    s.reputation = clamp(s.reputation - 6, 0, 100);
    news.push('A LiPo pack vented in the tech bay. Cleanup and replacement cost $6,000.');
  }
  const rfRisk = (skipped(s, 'antenna') ? 0.25 : 0.06) * (hasUp(s, 'channels') ? 0 : 1);
  if (rand(s) < rfRisk) {
    s.modifiers.push({ label: 'Wireless interference', demand: 0.93, months: 1 });
    s.reputation = clamp(s.reputation - 2, 0, 100);
    news.push('Wireless interference caused video dropouts.');
  }
  if (!hasUp(s, 'cooling') && rand(s) < 0.08) {
    cost += 600;
    news.push('Cameras overheated during grid waits ($600 in repairs).');
  }
  if (rand(s) < 0.06) {
    s.modifiers.push({ label: 'Ford Energy hiring wave', demand: 1.08, months: 2 });
    news.push('New Ford Energy hires are filling the weekend slots.');
  }
  return cost;
}

export function nextMonth(s: GameState): MonthReport | string {
  if (s.phase !== 'operate') return 'The lounge is not operating.';
  if (s.decision) return 'Resolve the pending decision first.';
  if (s.meeting) return 'Finish your meeting first.';
  const o = s.ops;
  const news: string[] = [];
  const incidentCost = incident(s, news);
  const f = forecast(s, jitter(s, 0.05));
  const revenue = revenueLines(f);
  const costs = [...f.fixed, ...f.variable];
  if (incidentCost) costs.push({ label: 'Incidents', amount: incidentCost });
  const totalRevenue = sum(revenue);
  const totalCosts = sum(costs);
  const ebitda = totalRevenue - totalCosts;
  const below: Line[] = [];
  const zone = D.TAX_ZONES.find((z) => z.id === s.build.zone)!;
  if (ebitda > 0) below.push({ label: `Occupational tax (${(zone.rate * 100).toFixed(2)}%)`, amount: ebitda * zone.rate });
  if (s.loanBalance > 0) {
    const interest = s.loanBalance * (0.115 / 12);
    const pay = Math.min(s.loanPayment, s.loanBalance + interest);
    s.loanBalance = round2(Math.max(0, s.loanBalance + interest - pay));
    below.push({ label: 'SBA loan payment', amount: pay });
    if (s.loanBalance <= 0) s.loanPayment = 0;
  }
  if (s.equipBalance > 0) {
    const pay = Math.min(s.equipPayment, s.equipBalance);
    s.equipBalance = round2(s.equipBalance - pay);
    below.push({ label: 'Equipment financing', amount: pay });
  }
  if (s.build.funding === 'equity' && ebitda > 0) below.push({ label: 'Partner distribution (35%)', amount: ebitda * D.EQUITY_SHARE });
  const netCash = ebitda - sum(below);
  s.cash = round2(s.cash + netCash);
  s.recovered = round2(s.recovered + netCash);

  // Reputation
  const hrs = monthlyHours(s);
  const hostNeed = D.HOST_HOURS * (hrs / D.BASE_HOURS_MONTH);
  let dr = 0.45 - Math.max(0, s.reputation - 60) * 0.04;
  dr -= f.downtime * 25;
  dr -= Math.max(0, sicknessFor(o.speedCap, false) - 0.015) * 120;
  if (o.speedCap < 25) dr -= 1;
  if (o.hostHours < hostNeed) dr -= ((hostNeed - o.hostHours) / hostNeed) * 3;
  if (o.price > 22) dr -= (o.price - 22) * 0.5;
  if (o.price < 15) dr += 0.4;
  if (o.paidGM) dr += 1;
  if (skipped(s, 'acoustic')) dr -= 0.8;
  if (hasUp(s, 'presets')) dr += 0.3;
  if (o.leagueNights > 0) dr += 0.3;
  if (f.demand > f.heats * 1.15) { dr -= 0.8; news.push('Customers were turned away at peak times.'); }
  s.reputation = clamp(s.reputation + dr, 0, 100);

  // Awareness follows marketing spend
  const target = 0.75 + 0.25 * Math.sqrt(o.marketing / 1500);
  s.awareness += (clamp(target, 0.7, 1.3) - s.awareness) * 0.35;

  // Memberships
  if (o.membership) {
    const cur = s.members || Math.round(memberGoal(s) * 0.5);
    s.members = Math.round(cur + (memberGoal(s) - cur) * 0.5);
  } else s.members = 0;

  const techCover = clamp(o.techHours / Math.max(1, hrs), 0, 1.3);
  s.condition = clamp(s.condition - (3 + f.heats / 500) * (1.6 - techCover * 0.8), 0, 100);
  if (s.condition < 50) news.push('The fleet is worn down. Schedule a maintenance overhaul.');
  if (hasUp(s, 'louisville')) s.louisvilleMonths++;
  s.modifiers = s.modifiers.map((x) => ({ ...x, months: x.months - 1 })).filter((x) => x.months > 0);

  const racing = f.racing.walkin + f.racing.league + f.racing.members + f.racing.private;
  const report: MonthReport = {
    month: s.month, label: monthLabel(s.month), heats: Math.round(f.heats), capacity: f.capacity,
    util: f.capacity ? f.heats / f.capacity : 0, demand: Math.round(f.demand), lost: Math.round(f.demand - f.heats),
    segments: f.segments, revenue, costs, totalRevenue, totalCosts, ebitda, below, netCash, cash: s.cash,
    yieldPerHeat: f.heats ? racing / f.heats : 0, wearPerHeat: f.wear, crashRate: f.crash, downtime: f.downtime,
    reputation: s.reputation, breakEven: breakEvenHeats(s, f), news,
  };
  s.history.push(report);
  s.live = null;
  if (o.leagueNights > 0) {
    for (const d of s.league) d.points += Math.round((5 + rand(s) * 20) * o.leagueNights);
    if (s.month % 3 === 0) {
      const champ = [...s.league].sort((a, b) => b.points - a.points)[0];
      report.news.push(`${champ.name} won the RS200 Rally League season.`);
      if (s.sponsored === champ.name) {
        s.cash = round2(s.cash + 3000);
        s.reputation = clamp(s.reputation + 3, 0, 100);
        report.news.push(`Your sponsored driver ${champ.name} took the title: +$3,000 in merch and +3 reputation.`);
      }
      s.sponsored = null;
      s.reputation = clamp(s.reputation + 1, 0, 100);
      for (const d of s.league) d.points = 0;
      unlock(s, 'season');
    }
  }
  if (ebitda > 0) unlock(s, 'profit');
  if (s.members >= 50) unlock(s, 'members');
  if (report.util >= 0.5) unlock(s, 'half');
  if (s.recovered >= s.launchFunding) unlock(s, 'payback');
  for (const n of news) s.log.unshift(n);
  s.log = s.log.slice(0, 40);

  if (s.cash < 0) { lose(s, 'The business ran out of cash.'); return report; }
  if (s.reputation < 10) { lose(s, 'Your reputation collapsed and customers stopped coming.'); return report; }
  if (checkWin(s)) return report;
  if (s.month >= D.GAME_MONTHS) { lose(s, 'Three years passed without reaching every goal.'); return report; }
  s.month++;
  if (rand(s) < 0.3) s.decision = DECISIONS[Math.floor(rand(s) * DECISIONS.length)];
  return report;
}

export function goals(s: GameState) {
  const last = s.history.slice(-3);
  const avgUtil = last.length ? last.reduce((a, r) => a + r.util, 0) / last.length : 0;
  return [
    { id: 'payback', label: 'Recover launch funding', pass: s.recovered >= s.launchFunding && s.launchFunding > 0, value: `${money(Math.max(0, s.recovered))} / ${money(s.launchFunding)}`, progress: s.launchFunding ? clamp(s.recovered / s.launchFunding, 0, 1) : 0 },
    { id: 'bar', label: 'Open the Phase 3 bar & kitchen', pass: hasUp(s, 'bar'), value: hasUp(s, 'bar') ? 'Done' : 'Pending', progress: hasUp(s, 'bar') ? 1 : 0 },
    { id: 'lou', label: 'Open the Louisville location', pass: hasUp(s, 'louisville'), value: hasUp(s, 'louisville') ? 'Done' : 'Pending', progress: hasUp(s, 'louisville') ? 1 : 0 },
    { id: 'util', label: `Average ${D.WIN_UTIL * 100}% utilization (3 mo)`, pass: last.length === 3 && avgUtil >= D.WIN_UTIL, value: `${(avgUtil * 100).toFixed(1)}%`, progress: clamp(avgUtil / D.WIN_UTIL, 0, 1) },
    { id: 'profit', label: 'Three profitable months in a row', pass: last.length === 3 && last.every((r) => r.netCash > 0), value: `${last.filter((r) => r.netCash > 0).length} / 3`, progress: last.filter((r) => r.netCash > 0).length / 3 },
  ];
}

export function checkWin(s: GameState) {
  if (s.phase === 'operate' && goals(s).every((g) => g.pass)) {
    s.phase = 'won';
    s.decision = null;
    s.outcome = `You recovered your launch funding and built a thriving FPV racing lounge by ${monthLabel(s.history[s.history.length - 1].month)}.`;
    return true;
  }
  return false;
}

function lose(s: GameState, why: string) {
  s.phase = 'lost';
  s.decision = null;
  s.outcome = why;
}

// ---------------- Live play ----------------

export function applyLive(s: GameState, performance: number): LiveResult {
  // performance 0..1; 0.5 is neutral
  const score = clamp((performance - 0.5) * 2, -1, 1);
  const label = score > 0.5 ? 'Flawless shift' : score > 0.1 ? 'Solid shift' : score > -0.3 ? 'Rough shift' : 'Chaotic shift';
  s.live = { score, label };
  s.liveShifts++;
  s.reputation = clamp(s.reputation + score * 1.5, 0, 100);
  if (performance >= 0.9) unlock(s, 'marshal');
  return s.live;
}

export const SPONSOR_COST = 750;
export function sponsorDriver(s: GameState, name: string): string | null {
  if (s.phase !== 'operate' || !s.ops.leagueNights) return 'Turn on league nights first.';
  if (s.sponsored) return 'You already sponsor a driver this season.';
  if (!s.league.some((d) => d.name === name)) return 'Unknown driver.';
  if (s.cash < SPONSOR_COST) return 'Not enough cash.';
  s.cash = round2(s.cash - SPONSOR_COST);
  s.sponsored = name;
  return null;
}

export function canDemo(s: GameState) {
  return (s.phase === 'pilot' || s.phase === 'operate') && s.demoTurn !== clock(s);
}
export function applyDemo(s: GameState, laps: number, crashes: number): string {
  if (!canDemo(s)) return 'You already ran a demo this turn.';
  s.demoTurn = clock(s);
  const pts = Math.max(0, laps - crashes * 0.25);
  if (pts <= 0) { s.reputation = clamp(s.reputation - 1, 0, 100); return 'The demo fizzled. Reputation dipped.'; }
  const gain = clamp(pts * 0.6, 0, 4);
  s.reputation = clamp(s.reputation + gain, 0, 100);
  if (s.phase === 'pilot') {
    const add = Math.round(pts * 8);
    s.pilot.signups += add;
    s.pilot.awareness = Math.min(0.45, s.pilot.awareness + pts * 0.01);
    if (laps >= 5) unlock(s, 'driver');
    return `Demo drew ${add} new QR signups and +${gain.toFixed(1)} reputation.`;
  }
  s.modifiers.push({ label: 'Demo heat buzz', demand: 1 + clamp(pts * 0.01, 0, 0.06), months: 1 });
  if (laps >= 5) unlock(s, 'driver');
  return `Demo heat buzz: +${gain.toFixed(1)} reputation and more demand this month.`;
}

export const ACHIEVEMENTS: { id: string; name: string; desc: string }[] = [
  { id: 'handshake', name: 'Handshake deal', desc: 'Win access to a venue.' },
  { id: 'closer', name: 'Smooth talker', desc: 'Land great terms in a meeting.' },
  { id: 'soldout', name: 'Sold out', desc: 'Fill every slot at a pilot weekend.' },
  { id: 'marshal', name: 'Pit boss', desc: 'Score 90% or better on a live shift.' },
  { id: 'driver', name: 'Hot lap', desc: 'Complete 5 laps in a demo heat.' },
  { id: 'grandopening', name: 'Grand opening', desc: 'Open the flagship lounge.' },
  { id: 'profit', name: 'In the black', desc: 'Post a profitable month.' },
  { id: 'season', name: 'League champion', desc: 'Finish an RS200 Rally League season.' },
  { id: 'members', name: 'Regulars', desc: 'Reach 50 members.' },
  { id: 'half', name: 'Half full', desc: 'Hit 50% utilization.' },
  { id: 'payback', name: 'Paid back', desc: 'Recover the launch funding.' },
  { id: 'bar', name: 'Last call', desc: 'Open the bar & kitchen.' },
  { id: 'louisville', name: 'Derby City', desc: 'Open in Louisville.' },
];
function unlock(s: GameState, id: string) {
  if (!s.achievements.includes(id)) s.achievements.push(id);
}

export function score(s: GameState) {
  const ebitda = s.history.reduce((a, r) => a + r.ebitda, 0) + s.pilot.results.reduce((a, r) => a + r.profit, 0);
  const bonus = (hasUp(s, 'louisville') ? 50000 : 0) + (hasUp(s, 'license') ? 20000 : 0) + (hasUp(s, 'glass') ? 10000 : 0);
  return Math.max(0, Math.round(ebitda + bonus + s.reputation * 500 + s.achievements.length * 2500));
}

export function money(v: number) {
  const r = Math.round(v);
  return (r < 0 ? '-$' : '$') + Math.abs(r).toLocaleString('en-US');
}

export function serialize(s: GameState) { return JSON.stringify(s); }
export function deserialize(raw: string | null): GameState | null {
  if (!raw) return null;
  try {
    const s = JSON.parse(raw) as GameState;
    if (s?.version !== 1 || !s.pilot || !s.ops || !s.build || !Array.isArray(s.history) || !D.SCENARIOS[s.scenario]) return null;
    if (!s.deals) {
      const fresh = newGame(s.scenario);
      s.deals = {}; s.meeting = null; s.live = null; s.demoTurn = -1; s.achievements = []; s.league = fresh.league; s.liveShifts = 0;
      // Older saves keep access to venues they could already use.
      for (const sc of SCENES) if (sc.id !== 'louisville' || s.upgrades.includes('louisville')) {
        if (sc.id === 'landlord' && s.phase === 'pilot') continue;
        s.deals[sc.id] = { status: 'open', terms: baseTerms(), retryAt: 0, great: false };
      }
    }
    return s;
  } catch { return null; }
}
