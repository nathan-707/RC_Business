# Loose RC — FPV Racing Lounge Tycoon

A browser business simulation based on the Loose RC business plan. You take an indoor FPV RC racing lounge in Elizabethtown, Kentucky from a portable pilot to a flagship venue and a Louisville expansion.

## Run locally

Requires Node.js 20.19+ or 22.12+.

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # core simulation tests
npm run build    # type-check and build to dist/
npm run preview  # serve the production build
```

Progress is saved in the browser's localStorage.

## How to play

1. **Pilot.** Spend founder cash on the $10,053.90 portable kit and run up to 12 pilot weekends at local venues. Outdoor pop-ups open in late March. Pass the validation gates: 600 paid heats, crash repairs at or below 4%, repeat conversion of at least 35%, motion sickness under 5%, at least 70% willingness to pay at $15 or more, and the HDZero bench test.
2. **Buildout.** Raise the $190,812 launch pool with an SBA 7(a) loan or all-equity partners. Pick a location and track surface, and trim optional items from the $85,487 buildout budget.
3. **Flagship.** Each turn is one month. Six cockpits running four heats an hour over 256 hours give 6,144 heats of capacity. Manage pricing, bundles, league nights, memberships, private Grand Prix events, marketing, staffing, speed caps and fleet upkeep against $17,554 of monthly fixed costs.
4. **Expansion.** From month 18, build the $135,000 bar and kitchen, the acoustic glass wall and a hardware licensing program. From month 24, open a Louisville location.

**Win** within 36 months by recovering the launch funding, opening the bar and kitchen and the Louisville location, averaging 40% utilization, and posting three profitable months in a row. **Lose** if cash runs out, the pilot fails, reputation collapses or time runs out.

## In-world play

Each venue is drawn as its own scene with a crowd and seated racers. Travel between pilot venues on the town map. Tap the stations along the bottom of a scene to manage tickets, speed, crew, gear, marketing and expansion. Guests comment in speech bubbles on your prices, staffing and what happens on track.

## Meetings and live play

- **Venue meetings.** Each pilot venue, the flagship landlord and the Louisville broker is a fictional contact you meet in a cut scene. Your answers decide whether they let you in and whether you get lower rent, a different revenue share or bigger crowds. A refusal can be retried on the next turn.
- **Race day.** Run each turn live in the venue scene by fixing crashes, low batteries and signal drops and serving waiting guests. Your result changes crashes, wear and turnout for that turn. You can also skip to results.
- **Demo heat.** Drive an RC car yourself once per turn to earn signups, reputation or a demand boost.
- **League and achievements.** Sponsor a driver in the RS200 Rally League and unlock achievements that add to your score.

## Code layout

- `src/sim/data.ts` holds the business plan figures.
- `src/sim/game.ts` is the simulation.
- `src/sim/scenes.ts` holds the venue contacts and their dialogue.
- `src/cutscene.ts` and `src/live.ts` render meetings and the real-time minigames.
- `src/sim/chatter.ts` picks what customers say.
- `src/main.ts` and `src/world.ts` render the interface and the venue scenes.
- `tests/game.test.ts` covers the simulation.

Figures the plan does not specify, such as pilot venue turnout, upgrade prices, licensing income and the Louisville location's economics, are gameplay assumptions.
