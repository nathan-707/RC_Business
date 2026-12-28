import { describe, expect, it } from 'vitest';
import * as D from '../src/sim/data';
import * as G from '../src/sim/game';
import { loungeQuips, pilotQuips, venueLines } from '../src/sim/chatter';

describe('customer chatter', () => {
  it('has lines for every venue', () => {
    for (const v of D.PILOT_VENUES) expect(venueLines(v.id).length).toBeGreaterThan(0);
  });

  it('reacts to pilot pricing and staffing', () => {
    const s = G.newGame('base', 1);
    s.pilot.price = 22;
    s.pilot.helper = false;
    const q = pilotQuips(s);
    expect(q.some((x) => x.text.includes('$22') && x.mood === 'mad')).toBe(true);
    expect(q.some((x) => x.text.includes('line so slow'))).toBe(true);
  });

  it('reacts to lounge operations', () => {
    const s = G.newGame('base', 1);
    s.phase = 'buildout';
    s.deals.landlord = { status: 'open', terms: { rent: 1, share: 0, draw: 1 }, retryAt: 0, great: false };
    G.launch(s);
    G.setOps(s, 'leagueNights', 2);
    G.setOps(s, 'hostHours', 0);
    const q = loungeQuips(s);
    expect(q.some((x) => x.text.includes('League night'))).toBe(true);
    expect(q.some((x) => x.text.includes('front desk'))).toBe(true);
  });
});
