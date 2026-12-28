import type { Scene } from './sim/scenes';
import * as G from './sim/game';

function character(sc: Scene, mood: number) {
  const L = sc.look;
  const hair = {
    short: `<path d="M150 120 Q150 60 200 60 Q250 60 250 120 Q235 90 200 92 Q165 90 150 120Z" fill="${L.hair}"/>`,
    long: `<path d="M144 130 Q140 56 200 56 Q260 56 256 130 L262 230 L232 230 L236 120 Q200 96 164 120 L168 230 L138 230Z" fill="${L.hair}"/>`,
    cap: `<path d="M148 112 Q150 58 200 58 Q250 58 252 112Z" fill="${L.shirt}"/><rect x="190" y="104" width="86" height="12" rx="6" fill="${L.shirt}"/>`,
    bun: `<circle cx="200" cy="52" r="20" fill="${L.hair}"/><path d="M148 124 Q146 62 200 62 Q254 62 252 124 Q230 88 200 90 Q170 88 148 124Z" fill="${L.hair}"/>`,
    bald: `<path d="M150 128 Q150 108 156 104 L158 136Z M250 128 Q250 108 244 104 L242 136Z" fill="${L.hair}"/>`,
  }[L.style];
  const mouth = mood > 0 ? 'M184 168 Q200 184 216 168' : mood < 0 ? 'M184 176 Q200 162 216 176' : 'M186 171 L214 171';
  const brow = mood < 0 ? 'M172 118 L192 124 M228 118 L208 124' : 'M172 120 L192 118 M228 120 L208 118';
  return `<svg class="portrait" viewBox="0 0 400 400" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
    <path d="M90 400 Q96 250 200 240 Q304 250 310 400Z" fill="${L.shirt}"/>
    <path d="M176 240 L200 280 L224 240Z" fill="#f8fafc" opacity=".85"/>
    <rect x="184" y="196" width="32" height="50" fill="${L.skin}"/>
    <ellipse cx="200" cy="140" rx="52" ry="64" fill="${L.skin}"/>
    ${hair}
    <path d="${brow}" stroke="#2b1d16" stroke-width="5" stroke-linecap="round"/>
    <circle cx="182" cy="138" r="5" fill="#1f2937"/><circle cx="218" cy="138" r="5" fill="#1f2937"/>
    <path d="${mouth}" stroke="#5b2a20" stroke-width="5" fill="none" stroke-linecap="round"/>
    <rect x="226" y="300" width="40" height="14" rx="3" fill="${L.accent}"/>
  </svg>`;
}

function backdrop(sc: Scene) {
  const L = sc.look;
  return `<svg class="backdrop" viewBox="0 0 1000 560" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${L.bg}"/><stop offset="1" stop-color="#07090d"/></linearGradient></defs>
    <rect width="1000" height="560" fill="url(#g)"/>
    ${[0, 1, 2, 3, 4].map((i) => `<rect x="${60 + i * 190}" y="40" width="120" height="8" rx="4" fill="${L.accent}" opacity=".7"/>`).join('')}
    <rect x="0" y="330" width="1000" height="230" fill="#0b0f16" opacity=".7"/>
    <path d="M0 330 L1000 330" stroke="${L.accent}" stroke-opacity=".4" stroke-width="2"/>
    ${[0, 1, 2, 3, 4, 5, 6].map((i) => `<path d="M${500 + (i - 3) * 60} 330 L${500 + (i - 3) * 260} 560" stroke="#fff" stroke-opacity=".05"/>`).join('')}
    <g opacity=".5" transform="translate(640 150)">
      <rect width="280" height="150" rx="10" fill="#0b0f16" stroke="${L.accent}"/>
      <rect x="40" y="35" width="200" height="80" rx="40" fill="none" stroke="#e5383b" stroke-width="10"/><circle cx="80" cy="35" r="7" fill="#fff"/><circle cx="200" cy="115" r="7" fill="${L.accent}"/>
    </g>
    <text x="780" y="135" fill="${L.accent}" font-size="18" font-family="system-ui" font-weight="700" text-anchor="middle" opacity=".8">${sc.place.toUpperCase()}</text>
  </svg>`;
}

export function cutscene(s: G.GameState): string {
  const m = s.meeting!, sc = G.currentScene(s)!;
  const deal = s.deals[sc.id];
  const mood = m.done ? (deal?.status === 'open' ? 1 : -1) : m.rapport > 1 ? 1 : m.rapport < 0 ? -1 : 0;
  const meter = Math.max(0, Math.min(1, (m.rapport + 3) / (sc.great + 3)));
  let line: string, actions: string;
  if (m.done) {
    const open = deal?.status === 'open';
    line = open ? (deal!.great ? sc.best : sc.yes) : sc.no;
    const share = sc.id === 'foodhall' || sc.id === 'hubhaus';
    actions = `<div class="deal ${open ? 'open' : 'refused'}"><b>${open ? (deal!.great ? 'Great deal secured' : 'Access granted') : 'Turned down'}</b>
      <span>${open ? G.describeTerms(deal!.terms, share) : sc.id === 'landlord' ? 'You can try again.' : 'Try again after your next turn.'}</span></div>
      <button class="primary big" data-act="closeMeeting">Continue</button>`;
  } else if (m.beat < 0) {
    line = sc.intro;
    actions = `<div class="actions"><button class="primary big" data-act="nextBeat">Start the pitch</button><button class="ghost" data-act="leaveMeeting">Not now</button></div>`;
  } else if (m.reply !== null) {
    line = m.reply;
    actions = `<button class="primary big" data-act="nextBeat">Continue</button>`;
  } else {
    const beat = sc.beats[m.beat];
    line = beat.line;
    actions = `<div class="dialogue">${G.choiceOrder(sc.id, m.beat).map((i, n) => { const ch = beat.choices[i]; return `<button class="choice" data-act="choose" data-id="${i}" data-n="${n + 1}" ${ch.cost && s.cash < ch.cost ? 'disabled' : ''}>
      <span class="key">${n + 1}</span><span>${ch.text}${ch.cost ? `<small>Costs ${G.money(ch.cost)}</small>` : ''}</span></button>`; }).join('')}</div>
      <button class="ghost small" data-act="leaveMeeting">Walk away</button>`;
  }
  const step = m.done ? sc.beats.length : Math.max(0, m.beat + 1);
  return `<div class="cutscene ${m.beat < 0 ? 'enter' : ''}" role="dialog" aria-modal="true" aria-label="Meeting with ${sc.name}" style="--accent:${sc.look.accent}">
    ${backdrop(sc)}
    <div class="letterbox top-bar"><span>${sc.place}</span><span>Pitch ${step} / ${sc.beats.length}</span></div>
    <div class="stage">
      <div class="actor">${character(sc, mood)}</div>
      <div class="rapport"><small>Rapport</small><div class="bar"><i style="width:${meter * 100}%;background:${sc.look.accent}"></i></div></div>
    </div>
    <div class="speech">
      <div class="speaker"><b>${sc.name}</b><span>${sc.role}</span></div>
      <p class="line">${line}</p>
      ${actions}
    </div>
  </div>`;
}
