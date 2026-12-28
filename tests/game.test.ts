import { describe, expect, it } from 'vitest';
import * as D from '../src/sim/data';
import * as G from '../src/sim/game';
import { SCENES } from '../src/sim/scenes';

function meet(s: G.GameState, id: string, best = true) {
  expect(G.startMeeting(s, id)).toBeNull();
  G.advanceMeeting(s);
  const sc = SCENES.find((x) => x.id === id)!;
  for (const b of sc.beats) {
    const order = b.choices.map((c, i) => ({ c, i })).sort((a, z) => (best ? z.c.rapport - a.c.rapport : a.c.rapport - z.c.rapport));
    const pick = order.find((o) => !o.c.cost || o.c.cost <= s.cash)!;
    expect(G.chooseMeeting(s, pick.i)).toBeNull();
    G.advanceMeeting(s);
  }
  G.closeMeeting(s);
}

function playPilot(s: G.GameState) {
  meet(s, 'sportsplex');
  s.pilot.speedCap = 40;
  s.pilot.price = 15;
  for (const id of ['spurs', 'lipo', 'layout', 'bundles']) G.buyPilotUpgrade(s, id);
  G.runBenchTest(s);
  while (s.phase === 'pilot' && !G.pilotPassed(s) && s.pilot.turn <= D.PILOT_TURNS) {
    if (G.canMeet(s, 'carscoffee') === null) meet(s, 'carscoffee');
    const avail = D.PILOT_VENUES.filter((v) => G.venueAvailable(s, v)).map((v) => v.id);
    s.pilot.venue = ['showcase', 'carscoffee', 'turf'].find((v) => avail.includes(v))!;
    G.runPilotEvent(s);
  }
}

function openLounge(scenario: D.Scenario = 'base', seed = 7) {
  const s = G.newGame(scenario, seed);
  playPilot(s);
  expect(G.finishPilot(s)).toBeNull();
  s.deals.landlord = { status: 'open', terms: { rent: 1, share: 0, draw: 1 }, retryAt: 0, great: false };
  expect(G.launch(s)).toBeNull();
  G.setOps(s, 'leagueNights', 2);
  G.setOps(s, 'membership', true);
  G.setOps(s, 'privateEvents', true);
  return s;
}

function step(s: G.GameState) {
  if (s.decision) G.resolveDecision(s, 'no');
  return G.nextMonth(s) as G.MonthReport;
}

describe('business plan figures', () => {
  it('matches the pilot kit and Phase 2 CapEx totals', () => {
    expect(D.PILOT_KIT.reduce((a, x) => a + x.cost, 0)).toBeCloseTo(D.PILOT_KIT_COST, 2);
    const b = G.buildoutSummary(G.newGame().build);
    expect(b.capex).toBeCloseTo(85486.6, 2);
    expect(b.reserve).toBeCloseTo(105325.74, 2);
    expect(b.payment).toBe(2280);
  });

  it('matches plan capacity and fixed costs', () => {
    const s = openLounge();
    expect(G.capacity(s)).toBe(6144);
    expect(G.sum(G.fixedCosts(s))).toBeCloseTo(17554.29, 1);
    expect(G.staffingCost(s.ops)).toBeCloseTo(8371.58, 1);
    expect(G.wearPerHeat(s)).toBeCloseTo(1.5, 5);
  });

  it('keeps break-even near the plan', () => {
    const s = openLounge();
    s.members = 40;
    const be = G.breakEvenHeats(s);
    expect(be).toBeGreaterThan(1100);
    expect(be).toBeLessThan(1400);
  });
});

describe('pilot', () => {
  it('starts with founder cash minus the kit', () => {
    expect(G.newGame().cash).toBeCloseTo(D.FOUNDER_CASH - D.PILOT_KIT_COST, 2);
  });

  it('locks outdoor venues until spring', () => {
    const s = G.newGame();
    const lot = D.PILOT_VENUES.find((v) => v.id === 'carscoffee')!;
    expect(G.venueAvailable(s, lot)).toBe(false);
    s.pilot.venue = 'carscoffee';
    expect(typeof G.runPilotEvent(s)).toBe('string');
    s.pilot.turn = 7;
    expect(G.venueAvailable(s, lot)).toBe(false);
    meet(s, 'carscoffee');
    expect(G.venueAvailable(s, lot)).toBe(true);
  });

  it('raises crash and sickness risk with the speed cap', () => {
    const s = G.newGame();
    s.pilot.speedCap = 40;
    const low = G.pilotPreview(s);
    s.pilot.speedCap = 90;
    const high = G.pilotPreview(s);
    expect(high.crash).toBeGreaterThan(low.crash);
    expect(high.sickness).toBeGreaterThan(low.sickness);
  });

  it('cuts capacity without a helper', () => {
    const s = G.newGame();
    const full = G.pilotPreview(s).capacity;
    s.pilot.helper = false;
    expect(G.pilotPreview(s).capacity).toBeLessThan(full);
  });

  it('refuses events and upgrades the player cannot afford', () => {
    const s = G.newGame();
    meet(s, 'sportsplex');
    s.cash = 50;
    expect(G.runPilotEvent(s)).toMatch(/need/);
    expect(G.buyPilotUpgrade(s, 'ozite')).toBe('Not enough cash.');
  });

  it('fails when the pilot window closes without validation', () => {
    const s = G.newGame('base', 3);
    meet(s, 'sportsplex');
    s.pilot.speedCap = 100;
    s.pilot.price = 12;
    for (let i = 0; i < D.PILOT_TURNS && s.phase === 'pilot'; i++) G.runPilotEvent(s);
    expect(s.phase).toBe('lost');
  });

  it('requires the bench test before funding', () => {
    const s = G.newGame('base', 7);
    playPilot(s);
    s.pilot.benchTested = false;
    expect(G.finishPilot(s)).not.toBeNull();
  });
});

describe('operations', () => {
  it('produces a base-case first year close to the plan', () => {
    const s = openLounge();
    for (let i = 0; i < 12; i++) {
      if (s.condition < 70) G.overhaul(s);
      step(s);
    }
    const rev = s.history.reduce((a, r) => a + r.totalRevenue, 0);
    const ebitda = s.history.reduce((a, r) => a + r.ebitda, 0);
    expect(rev).toBeGreaterThan(360000);
    expect(rev).toBeLessThan(500000);
    expect(ebitda).toBeGreaterThan(80000);
    expect(ebitda).toBeLessThan(180000);
  });

  it('lowers demand as price rises', () => {
    const s = openLounge();
    const a = G.forecast(s).demand;
    G.setOps(s, 'price', 26);
    expect(G.forecast(s).demand).toBeLessThan(a);
  });

  it('clamps out-of-range settings', () => {
    const s = openLounge();
    G.setOps(s, 'price', 500);
    G.setOps(s, 'marketing', -20);
    G.setOps(s, 'channel', 'nope');
    expect(s.ops.price).toBe(28);
    expect(s.ops.marketing).toBe(0);
    expect(s.ops.channel).toBe('social');
  });

  it('increases downtime without spares or staff', () => {
    const s = openLounge();
    const base = G.downtimeRate(s);
    s.cars = 6;
    expect(G.downtimeRate(s)).toBeGreaterThan(base);
    s.cars = 8;
    G.setOps(s, 'techHours', 0);
    expect(G.downtimeRate(s)).toBeGreaterThan(base);
  });

  it('caps cockpit purchases', () => {
    const s = openLounge();
    expect(G.buyFleet(s, 'rig')).toBeNull();
    expect(G.buyFleet(s, 'rig')).toBeNull();
    expect(G.buyFleet(s, 'rig')).toMatch(/at most 8/);
  });

  it('gates Phase 3 upgrades and supports financing', () => {
    const s = openLounge();
    expect(G.buyUpgrade(s, 'bar')).toMatch(/Unlocks/);
    s.month = D.PHASE3_MONTH;
    expect(G.buyUpgrade(s, 'louisville')).toMatch(/Unlocks in month 24/);
    s.month = D.LOUISVILLE_MONTH;
    expect(G.buyUpgrade(s, 'louisville')).toMatch(/Requires/);
    s.cash = 50000;
    expect(G.buyUpgrade(s, 'bar')).toBe('Not enough cash');
    expect(G.buyUpgrade(s, 'bar', true)).toBeNull();
    expect(s.cash).toBeCloseTo(50000 - 135000 * D.BAR_DOWN, 2);
    expect(s.equipBalance).toBeGreaterThan(0);
    expect(G.forecast(s).bar).toBeGreaterThan(0);
  });

  it('pays down the SBA loan', () => {
    const s = openLounge();
    const r = step(s);
    expect(r.below.some((l) => l.label === 'SBA loan payment')).toBe(true);
    expect(s.loanBalance).toBeLessThan(D.SBA_LOAN);
  });

  it('blocks the next month until a decision is resolved', () => {
    const s = openLounge();
    s.decision = { id: 'knox', title: 't', body: 'b', options: [{ id: 'yes', label: 'y', detail: '' }, { id: 'no', label: 'n', detail: '' }] };
    expect(G.nextMonth(s)).toMatch(/decision/);
    const cash = s.cash;
    G.resolveDecision(s, 'yes');
    expect(s.cash).toBe(cash + 3500);
  });
});

describe('endings', () => {
  it('can be won with a sound strategy', () => {
    const s = openLounge();
    while (s.phase === 'operate') {
      if (s.condition < 70) G.overhaul(s);
      if (s.month >= D.PHASE3_MONTH) {
        G.buyUpgrade(s, 'bar', true);
        if (G.canMeet(s, 'louisville') === null) meet(s, 'louisville');
        if (s.cash > 170000) G.buyUpgrade(s, 'louisville');
      }
      step(s);
    }
    expect(s.phase).toBe('won');
  });

  it('goes bankrupt when the lounge is mismanaged', () => {
    const s = openLounge();
    G.setOps(s, 'leagueNights', 0);
    G.setOps(s, 'membership', false);
    G.setOps(s, 'privateEvents', false);
    G.setOps(s, 'paidGM', true);
    G.setOps(s, 'marketing', 5000);
    while (s.phase === 'operate') step(s);
    expect(s.phase).toBe('lost');
    expect(s.outcome).toMatch(/cash/);
  });

  it('ends after 36 months if goals are unmet', () => {
    const s = openLounge();
    while (s.phase === 'operate') {
      if (s.condition < 70) G.overhaul(s);
      step(s);
    }
    expect(s.phase).toBe('lost');
    expect(s.history).toHaveLength(36);
  });
});

describe('saving', () => {
  it('round-trips state and rejects bad data', () => {
    const s = openLounge();
    expect(G.deserialize(G.serialize(s))).toEqual(s);
    expect(G.deserialize('{oops')).toBeNull();
    expect(G.deserialize('{"version":2}')).toBeNull();
    expect(G.deserialize(null)).toBeNull();
  });
});

describe('venue meetings', () => {
  it('blocks booking until the contact agrees', () => {
    const s = G.newGame('base', 1);
    expect(G.runPilotEvent(s)).toMatch(/Meet the venue contact/);
    meet(s, 'sportsplex');
    expect(s.deals.sportsplex.status).toBe('open');
    expect(s.deals.sportsplex.great).toBe(true);
    expect(typeof G.runPilotEvent(s)).toBe('object');
  });

  it('refuses a bad pitch and allows a retry next turn', () => {
    const s = G.newGame('base', 1);
    meet(s, 'community', false);
    expect(s.deals.community.status).toBe('refused');
    expect(G.startMeeting(s, 'community')).toMatch(/later/);
    meet(s, 'sportsplex');
    G.runPilotEvent(s);
    expect(G.canMeet(s, 'community')).toBeNull();
  });

  it('applies negotiated terms', () => {
    const s = G.newGame('base', 1);
    const v = D.PILOT_VENUES.find((x) => x.id === 'community')!;
    const before = G.venueCost(s, v);
    meet(s, 'community');
    expect(G.venueCost(s, v)).toBeLessThan(before);
  });

  it('every scene can be won and lost', () => {
    for (const sc of SCENES) {
      const hi = sc.beats.reduce((a, b) => a + Math.max(...b.choices.map((c) => c.rapport)), 0);
      const lo = sc.beats.reduce((a, b) => a + Math.min(...b.choices.map((c) => c.rapport)), 0);
      expect(hi).toBeGreaterThanOrEqual(sc.great);
      expect(lo).toBeLessThan(sc.pass);
    }
  });

  it('lets the player regroup when every contact refuses', () => {
    const s = G.newGame('base', 1);
    for (const sc of SCENES) if (G.canMeet(s, sc.id) === null) meet(s, sc.id, false);
    expect(G.stuckInPilot(s)).toBe(true);
    expect(G.waitPilotTurn(s)).toBeNull();
    expect(G.stuckInPilot(s)).toBe(false);
  });

  it('requires the landlord before launch', () => {
    const s = G.newGame('base', 7);
    playPilot(s);
    G.finishPilot(s);
    expect(G.launch(s)).toMatch(/landlord/);
    meet(s, 'landlord', false);
    meet(s, 'landlord');
    expect(G.launch(s)).toBeNull();
    expect(G.fixedCosts(s)[0].amount).toBeLessThan(D.RENT);
  });

  it('treats walking away as a refusal', () => {
    const s = G.newGame('base', 1);
    G.startMeeting(s, 'vfw');
    G.advanceMeeting(s);
    G.leaveMeeting(s);
    expect(s.deals.vfw.status).toBe('refused');
    expect(s.meeting).toBeNull();
  });
});

describe('live play', () => {
  it('rewards a good shift and clears it after the turn', () => {
    const s = openLounge();
    const base = G.forecast(s).demand;
    G.applyLive(s, 1);
    expect(G.forecast(s).demand).toBeGreaterThan(base);
    expect(s.achievements).toContain('marshal');
    step(s);
    expect(s.live).toBeNull();
  });

  it('allows one demo heat per turn', () => {
    const s = G.newGame('base', 1);
    G.applyDemo(s, 5, 0);
    expect(s.pilot.signups).toBeGreaterThan(0);
    expect(G.canDemo(s)).toBe(false);
    expect(G.applyDemo(s, 5, 0)).toMatch(/already/);
  });

  it('lets the player sponsor one league driver per season', () => {
    const s = openLounge();
    expect(G.sponsorDriver(s, s.league[0].name)).toBeNull();
    expect(G.sponsorDriver(s, s.league[1].name)).toMatch(/already/);
    for (let i = 0; i < 3; i++) step(s);
    expect(s.sponsored).toBeNull();
    expect(s.achievements).toContain('season');
  });

  it('migrates older saves', () => {
    const old = JSON.parse(G.serialize(openLounge()));
    delete old.deals; delete old.league; delete old.achievements;
    const s = G.deserialize(JSON.stringify(old))!;
    expect(G.hasAccess(s, 'flagship')).toBe(true);
    expect(s.league.length).toBeGreaterThan(0);
  });
});
