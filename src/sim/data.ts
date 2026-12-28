// Business-plan figures used by the simulation.
// Values marked "game" are gameplay assumptions where the plan gives no figure.

export type Scenario = 'conservative' | 'base' | 'optimistic';

export const SCENARIOS: Record<Scenario, { name: string; blurb: string; demand: number[]; planEbitda: number[] }> = {
  conservative: { name: 'Conservative', blurb: 'Slow ramp. Plan Year 1 EBITDA is only $21,718.', demand: [0.667, 0.653, 0.683], planEbitda: [21718, 119420, 177079] },
  base: { name: 'Base case', blurb: 'The plan baseline: 33% → 48% → 54% utilization.', demand: [1, 1, 1], planEbitda: [137904, 294137, 356624] },
  optimistic: { name: 'Optimistic', blurb: 'Strong demand. Plan Year 1 EBITDA is $222,401.', demand: [1.242, 1.209, 1.186], planEbitda: [222401, 399759, 462246] },
};

export const FOUNDER_CASH = 12500; // game: covers the pilot kit plus working capital
export const PILOT_KIT: { name: string; cost: number }[] = [
  { name: '5 portable rally cars (4 active + 1 spare)', cost: 3116.9 },
  { name: '4 Logitech G923 folding rigs + DJI Goggles N3', cost: 3192 },
  { name: 'I-Lap timing decoder + 5 transponders', cost: 370 },
  { name: 'Plywood walls, sandbags, cove base, Bat-Safe boxes', cost: 2075 },
  { name: 'Event liability rider, hygiene liners, banners', cost: 850 },
  { name: 'HDZero indoor multipath bench-test kit', cost: 450 },
];
export const PILOT_KIT_COST = 10053.9;
export const PILOT_TURNS = 12;
export const PILOT_RIGS = 4;
export const PILOT_HOURS = 8; // two 4-hour blocks per pilot weekend
export const HEATS_PER_RIG_HOUR = 4;
export const LINER_COST = 0.2;
export const HELPER_RATE = 15;

export const PILOT_GATES = {
  heats: 600,
  crash: 0.04,
  repeat: 0.35,
  sickness: 0.05,
  wtp: 0.7,
  wtpPrice: 15,
};

export interface PilotVenue {
  id: string;
  name: string;
  kind: 'indoor' | 'host' | 'outdoor' | 'showcase';
  rent: number; // per weekend
  coi: number;
  revShare: number;
  draw: number; // interested non-friend visitors
  blurb: string;
  unlockTurn?: number;
}

export const PILOT_VENUES: PilotVenue[] = [
  { id: 'sportsplex', name: 'Bluegrass Sportsplex court', kind: 'indoor', rent: 240, coi: 100, revShare: 0, draw: 56, blurb: '$30/hr court. Steady, affordable indoor block.' },
  { id: 'turf', name: 'Bluegrass Sportsplex turf', kind: 'indoor', rent: 600, coi: 125, revShare: 0, draw: 76, blurb: '$75/hr turf. Bigger crowd, pricier floor.' },
  { id: 'community', name: 'Pritchard Community Center', kind: 'indoor', rent: 200, coi: 100, revShare: 0, draw: 50, blurb: 'Family-heavy gym crowd.' },
  { id: 'fairgrounds', name: 'Hardin County Fairgrounds', kind: 'indoor', rent: 250, coi: 150, revShare: 0, draw: 61, blurb: '$250/day hall with lots of room.' },
  { id: 'vfw', name: 'VFW / American Legion hall', kind: 'indoor', rent: 150, coi: 75, revShare: 0, draw: 45, blurb: 'Cheap hall near Fort Knox families.' },
  { id: 'foodhall', name: 'Social Food Hall residency', kind: 'host', rent: 0, coi: 100, revShare: 0.2, draw: 63, blurb: 'No rent; the host keeps 20% of revenue.' },
  { id: 'hubhaus', name: 'HubHaus pop-up', kind: 'host', rent: 0, coi: 100, revShare: 0.25, draw: 68, blurb: 'Busy host venue at a 25% revenue share.' },
  { id: 'carscoffee', name: 'Cars & Coffee lot', kind: 'outdoor', rent: 0, coi: 175, revShare: 0, draw: 88, blurb: 'Spring car-meet crowd. Weather can cancel it.', unlockTurn: 7 },
  { id: 'brewery', name: 'Brewery parking lot', kind: 'outdoor', rent: 50, coi: 150, revShare: 0, draw: 78, blurb: 'Outdoor evening crowd. Weather can cancel it.', unlockTurn: 7 },
  { id: 'showcase', name: 'Championship showcase', kind: 'showcase', rent: 300, coi: 200, revShare: 0, draw: 109, blurb: 'Self-hosted final for your QR signups. No host split.' },
];

export const SHOWCASE_SIGNUPS = 150; // game

export interface PilotUpgrade {
  id: string;
  name: string;
  cost: number;
  blurb: string;
}
export const PILOT_UPGRADES: PilotUpgrade[] = [
  { id: 'spurs', name: 'Hardened steel spur gears', cost: 75, blurb: '$15 per car. Cuts crash repairs.' },
  { id: 'lipo', name: 'Insulated LiPo transport case', cost: 90, blurb: 'Stops winter cold-sag failures.' },
  { id: 'layout', name: 'Smooth flat track layout', cost: 120, blurb: 'Fewer motion-sick first-timers.' },
  { id: 'ozite', name: 'Ozite floor + outdoor canopy', cost: 880, blurb: 'Better grip and weather cover outdoors.' },
  { id: 'bundles', name: 'POS bundle tracking', cost: 60, blurb: '2-heat bundles lift repeat conversion.' },
];

export const PILOT_DATES = ['Dec 28', 'Jan 11', 'Jan 25', 'Feb 8', 'Feb 22', 'Mar 8', 'Mar 22', 'Apr 5', 'Apr 19', 'May 3', 'May 17', 'May 31'];

// ---------- Phase 2 ----------
export const CAR_COST = 554.37;
export const RIG_COST = 2113.98;
export const BATTERY_COST = 40;
export const RENT = 5224.38;
export const SQFT = 3250;
export const RENT_PER_SF = 19.29;
export const LAUNCH_FUNDING = 190812.34;
export const PLAN_CAPEX = 85486.6;
export const PLAN_FIXED = 17554.29;
export const BASE_RIGS = 6;
export const MAX_RIGS = 8;
export const BASE_HOURS_WEEK = 59;
export const BASE_HOURS_MONTH = 256;

export interface CapexItem {
  id: string;
  group: string;
  name: string;
  cost: number;
  optional?: string; // consequence of skipping
}

export const CAPEX: CapexItem[] = [
  { id: 'fleet', group: 'Fleet', name: '8-car fleet (6 active + 2 spares)', cost: 4434.96 },
  { id: 'packs', group: 'Fleet', name: '16 extra LiPo packs', cost: 640, optional: 'Fewer packs slow battery swaps and cut capacity.' },
  { id: 'parts', group: 'Fleet', name: 'Spare-parts inventory + cooling fans', cost: 2700, optional: 'Wear costs rise and repairs take longer.' },
  { id: 'rigs', group: 'Cockpits', name: '6 direct-drive cockpits with HDZero monitors', cost: 12683.88 },
  { id: 'antenna', group: 'Cockpits', name: 'Overhead antenna array', cost: 360, optional: 'Wireless interference becomes more likely.' },
  { id: 'floor', group: 'Track', name: 'Track floor', cost: 5200 },
  { id: 'barriers', group: 'Track', name: 'Track barriers', cost: 2800 },
  { id: 'av', group: 'Track', name: 'Race director PC, timing, dual 65" TVs', cost: 2600, optional: 'Leagues and spectators lose the live leaderboard.' },
  { id: 'cabinet', group: 'Tech bay', name: 'Justrite LiPo charging cabinet', cost: 3299, optional: 'Higher battery fire risk.' },
  { id: 'batsafe', group: 'Tech bay', name: '4 Bat-Safe XL boxes', cost: 620 },
  { id: 'chargers', group: 'Tech bay', name: '2 quad-channel chargers', cost: 400 },
  { id: 'printer', group: 'Tech bay', name: 'Bambu Lab P1S 3D printer', cost: 750, optional: 'Replacement parts cost more.' },
  { id: 'fire', group: 'Tech bay', name: 'Pit benches, wall outlets, fire detection', cost: 2800, optional: 'Much higher fire risk and inspection trouble.' },
  { id: 'acoustic', group: 'Facility', name: 'Acoustic baffles + lounge flooring', cost: 4200, optional: 'A noisier lounge hurts reputation.' },
  { id: 'electric', group: 'Facility', name: 'Electrical drops', cost: 3500 },
  { id: 'furnish', group: 'Facility', name: 'Front desk, seating, merch rack, signage', cost: 5200 },
  { id: 'deposit', group: 'Pre-opening', name: 'Lease deposit + buildout-month rent', cost: 10448.76 },
  { id: 'permits', group: 'Pre-opening', name: 'LLC, plans, permits, A-3 occupancy', cost: 8500 },
  { id: 'pos', group: 'Pre-opening', name: 'POS, waiver iPad, router', cost: 950 },
  { id: 'insurance', group: 'Pre-opening', name: 'Insurance down payment', cost: 3400 },
  { id: 'opening', group: 'Pre-opening', name: 'Grand opening marketing', cost: 4500, optional: 'Opening-month traffic starts lower.' },
  { id: 'contingency', group: 'Pre-opening', name: 'Buildout contingency', cost: 5500, optional: 'Buildout overruns come out of cash.' },
];

export interface Surface {
  id: string;
  name: string;
  floor: number;
  barriers: number;
  wear: number;
  appeal: number;
  blurb: string;
}
export const SURFACES: Surface[] = [
  { id: 'concrete', name: 'Sealed concrete + beveled barriers', floor: 5200, barriers: 2800, wear: 1, appeal: 1, blurb: 'Plan choice. Beveled walls prevent flips.' },
  { id: 'pvc', name: 'Concrete + round PVC pipe', floor: 5200, barriers: 560, wear: 1.6, appeal: 0.95, blurb: 'Cheap, but cars submarine and flip.' },
  { id: 'crc', name: 'CRC Fasttrak high-grip carpet', floor: 10800, barriers: 2800, wear: 1.35, appeal: 1.04, blurb: 'Grippy and pricey; traction rolls break arms.' },
  { id: 'foam', name: 'RCP modular foam tiles', floor: 12000, barriers: 2800, wear: 1.45, appeal: 0.97, blurb: 'Built for micro cars; tiles separate.' },
];


export type Funding = 'sba' | 'equity';
export const FUNDING: Record<Funding, { name: string; blurb: string }> = {
  sba: { name: 'SBA 7(a) + local partners', blurb: '$162,190 loan at 11.5% over 10 years ($2,280/mo) plus $26,393 partner equity.' },
  equity: { name: 'All-equity local partners', blurb: 'No loan payment. Partners take 35% of every profitable month.' },
};
export const SBA_LOAN = 162190;
export const SBA_PAYMENT = 2280;
export const EQUITY_SHARE = 0.35; // game

export const TAX_ZONES = [
  { id: 'etown', name: 'Elizabethtown', rate: 0.0195, demand: 1 },
  { id: 'radcliff', name: 'Radcliff', rate: 0.02, demand: 0.97 },
  { id: 'glendale', name: 'Unincorporated Hardin Co. / Glendale', rate: 0.01, demand: 0.95 },
];

export const FIXED = {
  utilities: 950,
  insurance: 708.33,
  software: 200,
  marketing: 1500,
  ga: 600,
};
export const TECH_RATE = 19.51;
export const HOST_RATE = 15;
export const BURDEN = 1.18;
export const TECH_HOURS = 256;
export const HOST_HOURS = 140;
export const PAID_GM = 8168.96; // full paid staffing minus baseline

export const PRODUCTS = [
  { name: 'Arrive & Drive single', price: 18, perHeat: 18 },
  { name: '2-heat bundle', price: 32, perHeat: 16 },
  { name: '3-heat endurance pack', price: 42, perHeat: 14 },
  { name: 'Weekly league night', price: 30, perHeat: 10 },
  { name: 'Private 1-hr Grand Prix', price: 269, perHeat: 11.21 },
  { name: '2-hr corporate / birthday GP', price: 479, perHeat: 9.98 },
  { name: 'Founding member monthly pass', price: 79, perHeat: 13.17 },
];

export const FNB_PER_HEAT = 2.75;
export const FNB_COGS = 0.35;
export const WEAR_BASE = 1.5;
export const CARD_PCT = 0.026;
export const CARD_FIXED = 0.1;
export const MARSHAL_BUFFER = 0.4;

export const HOURS_OPTIONS = [
  { id: 'short', name: 'Weekends-heavy (44 h/wk)', week: 44, demand: 0.86 },
  { id: 'plan', name: 'Plan schedule (59 h/wk)', week: 59, demand: 1 },
  { id: 'long', name: 'Extended (70 h/wk)', week: 70, demand: 1.08 },
];

export const CHANNELS = [
  { id: 'social', name: 'FPV social clips', walkin: 1.1, league: 1, private: 1, blurb: 'Boosts walk-ins.' },
  { id: 'knox', name: 'Fort Knox / MWR outreach', walkin: 1, league: 1.05, private: 1.3, blurb: 'Boosts private and corporate events.' },
  { id: 'sports', name: 'Sports Park families', walkin: 1.06, league: 1, private: 1.12, blurb: 'Tournament families; strongest in spring and summer.' },
  { id: 'league', name: 'Sim-racer & RC clubs', walkin: 0.98, league: 1.35, private: 1, blurb: 'Boosts leagues and memberships.' },
];

export interface Upgrade {
  id: string;
  name: string;
  cost: number;
  blurb: string;
  phase3?: boolean;
}
export const UPGRADES: Upgrade[] = [
  { id: 'presets', name: 'Surface-specific drive presets', cost: 1500, blurb: 'Lower crash wear and happier drivers.' },
  { id: 'channels', name: 'Hardened multi-car channel plan', cost: 1200, blurb: 'Prevents wireless interference.' },
  { id: 'cooling', name: 'Active cooling fans', cost: 400, blurb: 'No camera overheating on the grid.' },
  { id: 'merch', name: 'Expanded merch line', cost: 2500, blurb: '+$0.75 concessions and merch per heat.' },
  { id: 'booking', name: 'Online group booking portal', cost: 3000, blurb: '+15% private Grand Prix bookings.' },
  { id: 'scenery', name: 'Rally scenery overhaul', cost: 4000, blurb: 'Raises spectator appeal and reputation.' },
  { id: 'glass', name: 'Acoustic glass wall', cost: 26500, blurb: 'Phase 3. Quieter lounge, +6% demand.', phase3: true },
  { id: 'bar', name: 'Full bar & kitchen', cost: 135000, blurb: 'Phase 3. Up to +$22,000/mo food and bar sales.', phase3: true },
  { id: 'license', name: 'Hardware licensing program', cost: 20000, blurb: 'Phase 3. Sell LC Car v1 / LC Ground v1 kits to FEC operators.', phase3: true },
  { id: 'louisville', name: 'Louisville second location', cost: 150000, blurb: 'Phase 3. Replicate the lounge against Louisville karting.', phase3: true },
];

export const BAR_REVENUE = 22000;
export const BAR_EBITDA = 5160;
export const ALCOHOL_FEE = 0.04;
export const PHASE3_MONTH = 18;
export const LOUISVILLE_MONTH = 24;
export const BAR_DOWN = 0.3;
export const BAR_FINANCE_MONTHS = 36;
export const GAME_MONTHS = 36;
export const WIN_UTIL = 0.4;
