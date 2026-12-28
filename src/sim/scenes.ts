// Fictional venue contacts and their meeting scenes.

export interface Terms {
  rent: number; // multiplier on rent
  share: number; // added to revenue share
  draw: number; // multiplier on turnout
}

export interface Choice {
  text: string;
  reply: string;
  rapport: number;
  terms?: Partial<Terms>;
  cost?: number;
  rep?: number;
}

export interface Beat {
  line: string;
  choices: Choice[];
}

export interface Scene {
  id: string;
  venues: string[];
  name: string;
  role: string;
  place: string;
  look: { skin: string; hair: string; shirt: string; style: 'short' | 'long' | 'cap' | 'bun' | 'bald'; bg: string; accent: string };
  intro: string;
  beats: Beat[];
  pass: number;
  great: number;
  yes: string;
  best: string;
  no: string;
}

const c = (text: string, reply: string, rapport: number, extra: Partial<Choice> = {}): Choice => ({ text, reply, rapport, ...extra });

export const SCENES: Scene[] = [
  {
    id: 'sportsplex', venues: ['sportsplex', 'turf'], name: 'Dana Whitfield', role: 'Facility manager', place: 'Bluegrass Sportsplex',
    look: { skin: '#e0ac86', hair: '#5a3825', shirt: '#1d4ed8', style: 'bun', bg: '#16324f', accent: '#38bdf8' },
    intro: 'You want to race RC cars on my floors? Talk me through it. I have a league practice in twenty minutes.',
    beats: [
      { line: 'My biggest worry is the floor. Scuffs come out of my budget.', choices: [
        c('Our cars weigh about four pounds, and we lay down cove-base curbs.', 'Four pounds? I pictured go-karts. That helps.', 2),
        c('We will bring a protective Ozite floor layer if you want it.', 'I would like that. I can knock a little off the rate.', 2, { terms: { rent: -0.1 }, cost: 80 }),
        c('Relax, nothing bad will happen.', 'That is what everyone says right before something bad happens.', -2),
      ] },
      { line: 'What about insurance? The board will ask.', choices: [
        c('Every event carries a liability rider that names your facility.', 'Good. Send me the certificate.', 2),
        c('Insurance is mostly a formality for toy cars.', 'It is not a formality to me.', -2),
        c('I can add your facility and post a safety marshal at the wall.', 'Now you are speaking my language.', 3, { cost: 40 }),
      ] },
      { line: 'Why should my regulars care?', choices: [
        c('Tournament families get something fun to do between games.', 'Parents waiting around all Saturday. I like that.', 2, { terms: { draw: 0.1 } }),
        c('We could run a free demo heat for your staff.', 'My staff would love that. They will tell everyone.', 2, { terms: { draw: 0.15 }, cost: 50 }),
        c('Honestly, I just need the space.', 'At least you are honest.', 0),
      ] },
    ],
    pass: 3, great: 6,
    yes: 'All right. You can book the court and the turf at our standard rates.',
    best: 'You have won me over. I will give you a better rate and put you on our events board.',
    no: 'I am not comfortable yet. Come back after you have run another event.',
  },
  {
    id: 'community', venues: ['community'], name: 'Marcus Bell', role: 'Recreation coordinator', place: 'Pritchard Community Center',
    look: { skin: '#8d5a3b', hair: '#1f1a17', shirt: '#15803d', style: 'short', bg: '#14352a', accent: '#4ade80' },
    intro: 'Welcome in. We get a lot of kids and families through here. Is this safe for them?',
    beats: [
      { line: 'Some of our kids are eight. Can they actually drive?', choices: [
        c('We cap novice speed at 30 to 50 percent from the seat.', 'A speed limit you control. Parents will appreciate that.', 2),
        c('Sure, full speed is half the fun.', 'Full speed for an eight-year-old? No.', -2),
        c('We will offer a family bundle so siblings can share.', 'That keeps it affordable for families.', 2, { terms: { draw: 0.1 } }),
      ] },
      { line: 'The center likes programs that give back.', choices: [
        c('We will host a free youth heat at the start of each weekend.', 'That is generous. I will lower your rental.', 3, { terms: { rent: -0.15 }, cost: 60 }),
        c('We will donate a trophy to your youth league.', 'A nice gesture.', 1, { cost: 25, rep: 2 }),
        c('We are a business. We need every dollar.', 'I understand, but that is not how we pick partners.', -1),
      ] },
      { line: 'How loud is this going to be?', choices: [
        c('It is electric. Quieter than a basketball game.', 'Electric is good.', 2),
        c('We will keep the PA low during other programs.', 'Thoughtful. Thank you.', 2),
        c('People love the noise.', 'The book club next door will not.', -1),
      ] },
    ],
    pass: 3, great: 6,
    yes: 'You are approved for the gym at the usual rate.',
    best: 'I will list you in the community newsletter. Families will show up.',
    no: 'I do not think this fits our families right now.',
  },
  {
    id: 'fairgrounds', venues: ['fairgrounds'], name: 'Earl Pruitt', role: 'Fair board secretary', place: 'Hardin County Fairgrounds',
    look: { skin: '#e8b894', hair: '#b8b8b8', shirt: '#92400e', style: 'cap', bg: '#3a2a17', accent: '#fbbf24' },
    intro: 'Pull up a chair. What exactly is an FPV racing lounge?',
    beats: [
      { line: 'I have seen hobbyists race RC trucks. How is this different?', choices: [
        c('You sit in a real sim cockpit and drive from the car\'s camera.', 'From inside the car? Well, I will be.', 2),
        c('Let me show you the live camera feed right now.', 'Look at that! My grandson would go wild.', 3, { terms: { draw: 0.1 } }),
        c('It is basically the same thing.', 'Then why would anyone pay?', -1),
      ] },
      { line: 'We take a deposit and expect the hall left spotless.', choices: [
        c('We will sign the deposit and clean up before we leave.', 'That is all I ask.', 2),
        c('Can we skip the deposit this once?', 'Rules are rules.', -2),
        c('We will bring our own barriers and leave no marks.', 'Good. I will trim the day rate a bit.', 2, { terms: { rent: -0.1 } }),
      ] },
      { line: 'Batteries indoors make the fire folks nervous.', choices: [
        c('Packs charge in vented Bat-Safe boxes and are never left alone.', 'Sounds like you have done your homework.', 2),
        c('I will walk your fire marshal through the setup.', 'Do that and we are square.', 3, { cost: 30 }),
        c('They are small batteries. Nothing to worry about.', 'Small fires still burn.', -2),
      ] },
    ],
    pass: 3, great: 6,
    yes: 'The hall is yours to book at $250 a day.',
    best: 'I will tell the whole fair board. Expect a crowd.',
    no: 'Not today. Try me again later.',
  },
  {
    id: 'vfw', venues: ['vfw'], name: 'Rita Kowalski', role: 'Post commander', place: 'VFW hall',
    look: { skin: '#d9a07a', hair: '#3b2f2f', shirt: '#4d5d2a', style: 'short', bg: '#262e1a', accent: '#a3e635' },
    intro: 'State your business. We host a lot of Fort Knox families here.',
    beats: [
      { line: 'What do our members get out of this?', choices: [
        c('A military discount for service members and their families.', 'That goes a long way around here.', 3, { terms: { draw: 0.15 } }),
        c('We will run a unit-versus-unit leaderboard.', 'Friendly rivalry. I approve.', 2, { terms: { draw: 0.1 } }),
        c('We pay rent. That is the deal.', 'Fair, but cold.', 0),
      ] },
      { line: 'I need to know you will run a tight operation.', choices: [
        c('Every heat has a briefing, a waiver and a timed rotation.', 'Disciplined. Good.', 2),
        c('We will have a dedicated pit helper on the floor.', 'Proper staffing. Good.', 2),
        c('We will figure it out as we go.', 'That is not a plan.', -2),
      ] },
      { line: 'Any chance you could support our fundraiser?', choices: [
        c('We will donate $100 to the post fund.', 'Much appreciated. I will cut your rent.', 2, { cost: 100, terms: { rent: -0.25 }, rep: 2 }),
        c('We can offer a free race night prize.', 'That works.', 1, { cost: 30 }),
        c('Maybe next year.', 'Understood.', 0),
      ] },
    ],
    pass: 3, great: 6,
    yes: 'Approved. The hall is available.',
    best: 'I will spread the word across the post.',
    no: 'Denied for now. Come back with a better pitch.',
  },
  {
    id: 'foodhall', venues: ['foodhall'], name: 'Priya Raman', role: 'Events director', place: 'Social Food Hall',
    look: { skin: '#b97a56', hair: '#1c1410', shirt: '#9d174d', style: 'long', bg: '#3b1530', accent: '#f472b6' },
    intro: 'The upstairs Overlook is our best event space. Convince me this belongs there.',
    beats: [
      { line: 'How much room do you need?', choices: [
        c('A compact 600 to 800 square foot layout.', 'Compact works. We can still seat diners.', 2),
        c('The whole floor, every weekend.', 'That is a lot to ask.', -1),
        c('Whatever corner you can spare.', 'I need a firmer plan than that.', 0),
      ] },
      { line: 'I would rather share revenue than charge rent.', choices: [
        c('20 percent of revenue, as a residency.', 'Twenty is fair.', 2),
        c('15 percent, and we bring our own crowd through social clips.', 'Bold. I will try fifteen.', 1, { terms: { share: -0.05 } }),
        c('25 percent if you promote us to diners.', 'Deal. I will push it hard.', 3, { terms: { share: 0.05, draw: 0.2 } }),
      ] },
      { line: 'Will this look good in our space?', choices: [
        c('We will put the live FPV feed on a big screen for spectators.', 'A live feed over dinner. That is a vibe.', 2, { terms: { draw: 0.1 } }),
        c('We will add branded rally scenery.', 'Love it.', 2, { cost: 60 }),
        c('It is plywood and sandbags. It is what it is.', 'Hmm. Not very photogenic.', -1),
      ] },
    ],
    pass: 3, great: 6,
    yes: 'You have a residency in the Overlook.',
    best: 'Welcome aboard. I will feature you on our marquee.',
    no: 'I will pass for now. Pitch me again later.',
  },
  {
    id: 'hubhaus', venues: ['hubhaus'], name: 'Theo Grant', role: 'Community lead', place: 'HubHaus',
    look: { skin: '#f0c4a0', hair: '#a16207', shirt: '#0f766e', style: 'short', bg: '#0f2f33', accent: '#2dd4bf' },
    intro: 'Hey! I heard you built custom racing hardware. Show me what you have got.',
    beats: [
      { line: 'What makes your setup special?', choices: [
        c('Custom circuit boards and software that make it drive like a real car.', 'Custom boards? That is seriously cool.', 3),
        c('It is mostly off-the-shelf hobby gear.', 'Oh. Okay.', -1),
        c('Four drive modes: Normal, Rain, Sport and Rally.', 'A rain mode? I need to try that.', 2),
      ] },
      { line: 'Our crowd is young professionals. How do you hook them?', choices: [
        c('A weekly leaderboard with bragging rights.', 'Competition sells itself here.', 2, { terms: { draw: 0.1 } }),
        c('Team-building Grand Prix nights for local companies.', 'Our member companies would book that.', 2, { terms: { draw: 0.1 } }),
        c('Cheap tickets.', 'Price is not really their thing.', 0),
      ] },
      { line: 'We usually take 25 percent.', choices: [
        c('25 percent works.', 'Great.', 1),
        c('How about 20 percent if we commit to regular dates?', 'Regular dates are worth it. Twenty.', 1, { terms: { share: -0.05 } }),
        c('10 percent or I walk.', 'Then you might be walking.', -3),
      ] },
    ],
    pass: 3, great: 6,
    yes: 'Let us do it. HubHaus is open to you.',
    best: 'This is going to be huge. I will blast it to our members.',
    no: 'I am going to hold off for now.',
  },
  {
    id: 'carscoffee', venues: ['carscoffee'], name: 'Vic Moreno', role: 'Car meet organizer', place: 'Cars & Coffee',
    look: { skin: '#c68c64', hair: '#111', shirt: '#b91c1c', style: 'cap', bg: '#3a1414', accent: '#fb7185' },
    intro: 'Ford RS200s? The Group B rally car? Okay, you have my attention.',
    beats: [
      { line: 'Car people can smell a fake. Does it feel real?', choices: [
        c('Tuned steering, smooth takeoff and instant braking priority.', 'Now that is proper car feel.', 3),
        c('It is a toy, but a fast one.', 'A toy. Hmm.', -1),
        c('Try a lap yourself and judge.', 'Oh, I will. And I will tell my friends.', 2, { terms: { draw: 0.1 } }),
      ] },
      { line: 'I cannot have cars flying into someone\'s paint job.', choices: [
        c('Sandbagged outer walls, and cars auto-stop if the signal drops.', 'Auto-stop. Smart.', 2),
        c('We will set up well away from the show cars.', 'Appreciated.', 2),
        c('A little risk keeps it exciting.', 'Not near a restored Mustang.', -3),
      ] },
      { line: 'What happens if it rains?', choices: [
        c('We bring a canopy and pack up safely.', 'Prepared. Good.', 2, { cost: 40 }),
        c('We reschedule and let everyone know.', 'Reasonable.', 1),
        c('We race anyway.', 'In the rain? With lithium batteries?', -2),
      ] },
    ],
    pass: 3, great: 6,
    yes: 'You can set up at the meet.',
    best: 'I am putting you front and center at the next meet.',
    no: 'I do not think you are ready for my crowd.',
  },
  {
    id: 'brewery', venues: ['brewery'], name: 'Hannah Brooks', role: 'Taproom owner', place: 'Local brewery',
    look: { skin: '#f1c7a5', hair: '#c2410c', shirt: '#6d28d9', style: 'long', bg: '#2a1b45', accent: '#c4b5fd' },
    intro: 'Weeknight crowds have been thin. What are you proposing for my parking lot?',
    beats: [
      { line: 'Will your racers buy drinks?', choices: [
        c('Spectators will hang out and watch the live feed on a big screen.', 'Longer stays mean more pints.', 2, { terms: { draw: 0.1 } }),
        c('We could co-host a brewery cup night.', 'A brewery cup! I am in.', 3, { terms: { draw: 0.15 }, cost: 50 }),
        c('That is your problem.', 'Charming.', -2),
      ] },
      { line: 'I need proof you are insured off-premises.', choices: [
        c('Our rider explicitly covers off-premises RC events.', 'Perfect.', 2),
        c('I think so?', 'You think so?', -2),
        c('I will email the certificate tonight.', 'Please do.', 1),
      ] },
      { line: 'I charge a small lot fee.', choices: [
        c('Happy to pay it.', 'Thanks.', 1),
        c('Waive it and I will send my signups your way.', 'You drive a fair bargain.', 1, { terms: { rent: -1 } }),
        c('I will pay double for the prime spot.', 'Prime spot is yours.', 2, { terms: { rent: 1, draw: 0.15 } }),
      ] },
    ],
    pass: 3, great: 6,
    yes: 'The lot is yours on event nights.',
    best: 'I will announce it on our chalkboard and socials.',
    no: 'I will think about it. Come back later.',
  },
  {
    id: 'landlord', venues: ['flagship'], name: 'Gordon Hale', role: 'Commercial landlord', place: '3,250 sq ft flex suite',
    look: { skin: '#e5b48f', hair: '#6b7280', shirt: '#334155', style: 'bald', bg: '#1e293b', accent: '#fbbf24' },
    intro: 'So you want to lease my flex suite for a racing lounge. I have heard stranger. Barely.',
    beats: [
      { line: 'How do I know you will make rent?', choices: [
        c('We ran 600 paid pilot heats and have six months of reserves.', 'Real numbers and a reserve. That is reassuring.', 3),
        c('Trust me, this will be huge.', 'I have heard that before.', -2),
        c('Our SBA lender has reviewed the plan.', 'A lender on board helps.', 2),
      ] },
      { line: 'Assembly occupancy means permits and fire inspection.', choices: [
        c('We budgeted $8,500 for permits and will meet the fire marshal first.', 'You planned for it. Good.', 2),
        c('We will sort permits out after we open.', 'Absolutely not.', -3),
        c('We will use a second-generation retail layout to limit changes.', 'Fewer changes to my building. I like that.', 2),
      ] },
      { line: 'The asking rate is $19.29 a square foot all-in.', choices: [
        c('We accept the asking rate.', 'Then we have a deal.', 1),
        c('Could you take 5 percent off for a longer lease?', 'For a longer commitment, I can do that.', 1, { terms: { rent: -0.05 } }),
        c('Half that or nothing.', 'You are joking.', -3),
      ] },
    ],
    pass: 2, great: 5,
    yes: 'Welcome to the building. Let us draw up the lease.',
    best: 'I like your plan. I will include better signage on the road frontage.',
    no: 'I need to see a more serious proposal. Come back tomorrow.',
  },
  {
    id: 'louisville', venues: ['louisville'], name: 'Simone Carter', role: 'Louisville property broker', place: 'Louisville metro',
    look: { skin: '#7a4a2e', hair: '#1a1a1a', shirt: '#0369a1', style: 'bun', bg: '#0c2a3d', accent: '#7dd3fc' },
    intro: 'Louisville already has karting and sim lounges. Why would yours win here?',
    beats: [
      { line: 'Karting charges $25 a race. What is your angle?', choices: [
        c('Real cars, real physics, $18 a heat and no crash injuries.', 'Cheaper and safer than karting. Compelling.', 3),
        c('We will match their price.', 'Then why switch?', -1),
        c('Live physical racing that software sims cannot match.', 'That is a real difference.', 2),
      ] },
      { line: 'Can you prove the model travels?', choices: [
        c('Our Elizabethtown flagship has the books to show it.', 'A proven unit. That is what I wanted to hear.', 3),
        c('We will hire a local manager before opening.', 'Local leadership matters.', 2, { cost: 2000 }),
        c('Every city is the same.', 'Louisville is not Elizabethtown.', -2),
      ] },
      { line: 'I have two sites. One is cheaper, one is busier.', choices: [
        c('Take the busier site near the entertainment district.', 'Prime traffic. You will pay a bit more.', 2, { terms: { draw: 0.15, rent: 0.1 } }),
        c('Take the cheaper flex site.', 'Lower overhead. Sensible.', 1, { terms: { rent: -0.1 } }),
        c('Surprise me.', 'I do not do surprises.', -1),
      ] },
    ],
    pass: 3, great: 6,
    yes: 'I will get you the keys to a Louisville site.',
    best: 'Excellent. I will introduce you to the neighborhood business group too.',
    no: 'I am not ready to represent this. Revisit next month.',
  },
];

export function sceneFor(venue: string) {
  return SCENES.find((s) => s.venues.includes(venue));
}
