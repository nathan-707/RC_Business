import { describe, expect, it } from 'vitest';
import * as D from '../src/sim/data';
import * as G from '../src/sim/game';

function playPilot(s: G.GameState) {
  s.pilot.speedCap = 40;
  s.pilot.price = 15;
  for (const id of ['spurs', 'lipo', 'layout', 'bundles']) G.buyPilotUpgrade(s, id);
  G.runBenchTest(s);
  while (s.phase === 'pilot' && !G.pilotPassed(s) && s.pilot.turn <= D.PILOT_TURNS) {
    const avail = D.PILOT_VENUES.filter((v) => G.venueAvailable(s, v)).map((v) => v.id);
    s.pilot.venue = ['showcase', 'carscoffee', 'turf'].find((v) => avail.includes(v))!;
    G.runPilotEvent(s);
  }
}

function openLounge(scenario: D.Scenario = 'base', seed = 7) {
  const s = G.newGame(scenario, seed);
  playPilot(s);
  expect(G.finishPilot(s)).toBeNull();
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
    s.cash = 50;
    expect(G.runPilotEvent(s)).toMatch(/need/);
    expect(G.buyPilotUpgrade(s, 'ozite')).toBe('Not enough cash.');
  });

  it('fails when the pilot window closes without validation', () => {
    const s = G.newGame('base', 3);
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
