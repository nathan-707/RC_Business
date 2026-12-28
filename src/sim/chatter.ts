import * as D from './data';
import * as G from './game';

export type Mood = 'happy' | 'meh' | 'mad' | 'hype';
export interface Quip { text: string; mood: Mood }

const q = (text: string, mood: Mood): Quip => ({ text, mood });

const VENUE_LINES: Record<string, string[]> = {
  sportsplex: ['Way better than waiting between games!', 'My brother is playing on the next court.'],
  turf: ['So much room on this turf!', 'The whole team came to watch.'],
  community: ['My kids are begging for another turn.', 'Great for a family Saturday.'],
  fairgrounds: ['Never seen anything like this at the fairgrounds.', 'This barn is perfect for racing.'],
  vfw: ['Our unit is coming back for a rematch.', 'Best thing to happen at the post all year.'],
  foodhall: ['Tacos and racing? Perfect combo.', 'I can watch the race from my table!'],
  hubhaus: ['Best lunch break ever.', 'Our startup team wants a rematch.'],
  carscoffee: ['An RS200! Group B legend!', 'Came for the cars, stayed for the racing.'],
  brewery: ['One more heat, then one more pint.', 'This parking lot is the place to be.'],
  showcase: ['Championship day! Let\'s go!', 'I\'ve been practicing for this final.'],
  flagship: ['This lounge looks incredible.', 'Finally something fun in Elizabethtown.'],
  louisville: ['Louisville needed this!', 'Beats paying $25 for karting.'],
};

export function venueLines(venue: string): Quip[] {
  return (VENUE_LINES[venue] ?? VENUE_LINES.flagship).map((t) => q(t, 'happy'));
}

export function pilotQuips(s: G.GameState): Quip[] {
  const p = s.pilot;
  const pv = G.pilotPreview(s);
  const out: Quip[] = [...venueLines(p.venue)];
  if (p.price >= 20) out.push(q(`$${p.price} a heat? That's steep.`, 'mad'));
  else if (p.price <= 13) out.push(q(`Only $${p.price}? What a deal!`, 'hype'));
  else out.push(q(`$${p.price} for ten minutes of racing is fair.`, 'happy'));
  if (pv.crash > D.PILOT_GATES.crash) out.push(q('Cars keep breaking down out there.', 'mad'));
  if (pv.sickness >= D.PILOT_GATES.sickness) out.push(q('Whoa, those goggles made me dizzy.', 'mad'));
  if (p.speedCap < 25) out.push(q('Is this thing even moving?', 'meh'));
  if (p.speedCap >= 35 && p.speedCap <= 50) out.push(q('Feels just like driving a real rally car!', 'hype'));
  if (!p.helper) out.push(q('Why is the line so slow?', 'mad'), q('The owner is running around alone.', 'meh'));
  else out.push(q('The pit crew is super quick.', 'happy'));
  if (pv.repeat >= D.PILOT_GATES.repeat) out.push(q('I need one more heat!', 'hype'));
  else out.push(q('One heat was enough for me.', 'meh'));
  if (p.upgrades.includes('bundles')) out.push(q('Grabbing the two-heat bundle.', 'happy'));
  return out;
}

export function loungeQuips(s: G.GameState): Quip[] {
  const o = s.ops;
  const f = G.forecast(s);
  const out: Quip[] = [...venueLines('flagship')];
  if (o.price >= 23) out.push(q(`$${o.price}? I could go karting for that.`, 'mad'));
  else if (o.price <= 14) out.push(q(`$${o.price} a heat is a steal!`, 'hype'));
  else out.push(q('Cheaper than Louisville karting.', 'happy'));
  if (o.bundles) out.push(q('The three-pack is the way to go.', 'happy'));
  else out.push(q('Wish there was a multi-heat deal.', 'meh'));
  if (o.leagueNights) out.push(q('League night is my favorite night.', 'hype'));
  if (o.membership) out.push(q('My monthly pass pays for itself.', 'happy'));
  if (o.privateEvents) out.push(q('Booking a Grand Prix for my birthday!', 'hype'));
  if (f.downtime > 0.06) out.push(q('Half the rigs are down again.', 'mad'));
  if (s.condition < 60) out.push(q('My car feels kind of beat up.', 'mad'));
  if (o.speedCap > 55) out.push(q('Too fast! I crashed on turn one.', 'mad'));
  if (o.speedCap < 25) out.push(q('Can we go a little faster?', 'meh'));
  if (o.hostHours < 100) out.push(q('Nobody is at the front desk.', 'mad'));
  if (o.techHours < G.monthlyHours(s)) out.push(q('Where is the track marshal?', 'mad'));
  if (f.demand > f.heats * 1.1) out.push(q('We waited forever for a rig.', 'mad'));
  if (G.hasUp(s, 'bar')) out.push(q('Burgers and racing. I live here now.', 'hype'));
  else out.push(q('Grabbing a snack before my heat.', 'happy'));
  if (G.hasUp(s, 'glass')) out.push(q('Love watching through the glass wall.', 'happy'));
  if (s.reputation >= 70) out.push(q('Everyone at work is talking about this place.', 'hype'));
  if (s.reputation < 40) out.push(q('Heard mixed things about this place.', 'meh'));
  if (o.marketing >= 3000) out.push(q('Saw your FPV clips all over my feed.', 'happy'));
  return out;
}

export const EVENT_QUIPS: Record<string, Quip[]> = {
  crash: [q('Ouch! I hit the wall!', 'mad'), q('My car is stuck!', 'mad')],
  battery: [q('My car is slowing down!', 'meh'), q('Battery is dying!', 'meh')],
  signal: [q('My screen froze!', 'mad'), q('Lost the video feed!', 'mad')],
  fixed: [q('Back in the race!', 'hype'), q('Nice save, pit crew!', 'happy')],
  missed: [q('This is taking forever.', 'mad'), q('I want a refund.', 'mad')],
  served: [q('Thanks for the snack!', 'happy'), q('Ready to race!', 'hype')],
  lap: [q('What a lap!', 'hype'), q('Did you see that drift?', 'hype')],
};

export function pick<T>(arr: T[], r = Math.random()): T {
  return arr[Math.floor(r * arr.length) % arr.length];
}
