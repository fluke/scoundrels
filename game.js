'use strict';
/* Scoundrels — a roguelite crew simulator built on Blades in the Dark style rules.
   Logic first, UI at the bottom. Runs from file:// with no build step. */

// ================= Data =================
const ATTR = {
  insight: ['hunt', 'study', 'survey', 'tinker'],
  prowess: ['finesse', 'prowl', 'skirmish', 'wreck'],
  resolve: ['attune', 'command', 'consort', 'sway'],
};
const ALL_ACTIONS = Object.values(ATTR).flat();
const PLAYBOOKS = {
  Cutter:  { a: { skirmish: 2, command: 1, wreck: 1 }, d: 'a dangerous fighter' },
  Hound:   { a: { hunt: 2, survey: 1, prowl: 1 }, d: 'a deadly sharpshooter and tracker' },
  Leech:   { a: { tinker: 2, wreck: 1, study: 1 }, d: 'a saboteur and alchemist' },
  Lurk:    { a: { prowl: 2, finesse: 1, survey: 1 }, d: 'a stealthy infiltrator' },
  Slide:   { a: { sway: 2, consort: 1, finesse: 1 }, d: 'a subtle manipulator' },
  Spider:  { a: { consort: 2, study: 1, command: 1 }, d: 'a devious mastermind' },
  Whisper: { a: { attune: 2, study: 1, survey: 1 }, d: 'an arcane adept' },
};
const VICES = ['Faith', 'Gambling', 'Luxury', 'Obligation', 'Pleasure', 'Stupor', 'Weird'];
const TRAUMAS = {
  Cold:     'Sway & Consort −1d',
  Haunted:  '+1 stress whenever stressed on a score',
  Obsessed: 'vices clear 1 less stress',
  Paranoid: 'cannot be assisted',
  Reckless: 'Skirmish & Wreck +1d, but +1 heat per score',
  Soft:     'Skirmish & Wreck −1d',
  Unstable: 'random ±1d on every roll',
  Vicious:  '+1 heat per score',
};
const TRAITS = {
  Steady: 'resist rolls +1d',
  Lucky: 'once per score, a failed roll is rerolled for free',
  'Cool-headed': 'takes 1 less stress from consequences',
  Greedy: '+1 coin per score, +1 heat',
};
const FIRST = ['Wren','Brask','Sil','Hollis','Mara','Tobin','Vex','Ilsa','Corrin','Jun','Edda','Pell','Ruck','Siv','Nell','Dace','Orla','Kett','Fenn','Lyra','Bram','Quint','Talia','Oskar'];
const LAST = ['Ashby','Coil','Dunmore','Grell','Hask','Marrow','Penhallow','Quill','Rook','Slate','Tarn','Vane','Crane','Mott','Fell','Harrow'];
// The city. Everything on the map is driven by this table (and S.dist for live state), so restyling the map
// or adding factions means extending these entries. Coordinates are in a 1000×1330 view.
const DIST = {
  spires:  { n: 'the Spires',  x: 330, y: 170,  wealth: 3, perk: 'Old money. Scores here pay +2 coin.' },
  saltquay:       { n: 'Saltquay',   x: 385, y: 415,  wealth: 1, perk: 'Fences: side hustles earn +1 coin. Gear and recruits here.', acts: ['acquire', 'recruit'] },
  gildmoor: { n: 'Gildmoor', x: 620, y: 375,  wealth: 2, perk: 'A discreet physicker works here.', acts: ['recover'] },
  hollowmere:   { n: 'Hollowmere',  x: 835, y: 455,  wealth: 1, perk: 'Ghost-haunted manors. Targets here are weak to Occult.' },
  magistry: { n: 'the Magistry', x: 605, y: 590,  wealth: 2, perk: 'The Watch house: bribe the Watch here.', acts: ['bribe'] },
  rooksend:   { n: "Rook's End", x: 385, y: 600,  wealth: 0, perk: 'Your lair. Lie low and recruit here.', acts: ['recruit'] },
  lanternside:   { n: 'Lanternside',   x: 150, y: 625,  wealth: 1, perk: 'Pleasure houses: vices here clear +1 stress.' },
  gutterlights: { n: 'Gutterlights', x: 830, y: 800,  wealth: 1, perk: 'Black market: acquire gear here for free.', acts: ['acquire'] },
  tallowrow:  { n: 'Tallow Row',  x: 400, y: 800,  wealth: 0, perk: 'Back-alley physicker; desperate recruits.', acts: ['recover', 'recruit'] },
  cinderhill:   { n: 'Cinderhill',   x: 630, y: 880,  wealth: 0, perk: 'Labour gangs: recruiting here is free.', acts: ['recruit'] },
  fenmarch: { n: 'Fenmarch', x: 130, y: 930,  wealth: 0, perk: 'Quiet farmland: lying low here removes +1 heat.' },
  gallowgate:   { n: 'Gallowgate',   x: 430, y: 1120, wealth: 0, perk: 'The Pit, the city prison. Its guards take bribes too.', acts: ['bribe'] },
};
const ROADS = [
  ['spires', 'saltquay'], ['spires', 'gildmoor'], ['saltquay', 'gildmoor'], ['saltquay', 'rooksend'],
  ['gildmoor', 'magistry'], ['gildmoor', 'hollowmere'], ['hollowmere', 'magistry'], ['hollowmere', 'gutterlights'],
  ['magistry', 'rooksend'], ['magistry', 'cinderhill'], ['magistry', 'gutterlights'], ['rooksend', 'lanternside'],
  ['rooksend', 'tallowrow'], ['lanternside', 'tallowrow'], ['lanternside', 'fenmarch'], ['tallowrow', 'cinderhill'],
  ['tallowrow', 'gallowgate'], ['cinderhill', 'gutterlights'], ['cinderhill', 'gallowgate'], ['fenmarch', 'gallowgate'],
];
const LAIR = 'rooksend', TURF_WIN = 7, TRAVEL_DAYS = 0.4;
const near = d => ROADS.filter(r => r.includes(d)).map(r => (r[0] === d ? r[1] : r[0]));
function hops(a, b) {
  if (a === b) return 0;
  const seen = new Set([a]); let frontier = [a], n = 0;
  while (frontier.length) { n++; const next = []; for (const f of frontier) for (const g of near(f)) { if (g === b) return n; if (!seen.has(g)) { seen.add(g); next.push(g); } } frontier = next; }
  return 99;
}
const RIVAL = 'the Grey Lanterns';
const PLANS = {
  stealth:   { n: 'Stealth',   hint: 'Prowl, Finesse, Tinker, Survey' },
  assault:   { n: 'Assault',   hint: 'Skirmish, Wreck, Command — +2 heat' },
  deception: { n: 'Deception', hint: 'Sway, Consort, Finesse, Study' },
  occult:    { n: 'Occult',    hint: 'Attune, Study, Tinker' },
  social:    { n: 'Social',    hint: 'Consort, Sway, Command' },
};
const OBSTACLES = {
  stealth: [
    { n: 'Get over the wall', a: ['prowl', 'finesse', 'wreck'] },
    { n: 'Pick the strongroom lock', a: ['tinker', 'finesse'] },
    { n: 'Slip past the patrol', a: ['prowl', 'survey'] },
    { n: 'Find the hidden safe', a: ['survey', 'study', 'hunt'] },
    { n: 'Disable the alarm-bell wires', a: ['tinker', 'study'] },
  ],
  assault: [
    { n: 'Break down the door', a: ['wreck', 'skirmish'] },
    { n: 'Put down the guards', a: ['skirmish', 'hunt', 'command'] },
    { n: 'Hold the courtyard', a: ['skirmish', 'command', 'hunt'] },
    { n: 'Haul the loot out', a: ['wreck', 'command'] },
    { n: 'Cow the staff', a: ['command', 'skirmish'] },
  ],
  deception: [
    { n: 'Pass the doorman', a: ['sway', 'consort', 'finesse'] },
    { n: 'Keep the cover story straight', a: ['sway', 'study'] },
    { n: 'Lift the keys', a: ['finesse', 'prowl'] },
    { n: 'Walk out with it', a: ['sway', 'command', 'finesse'] },
    { n: 'Forge the seal', a: ['tinker', 'study'] },
  ],
  occult: [
    { n: 'Read the ward-sigils', a: ['attune', 'study'] },
    { n: 'Quiet the bound ghost', a: ['attune', 'command'] },
    { n: 'Open the sealed vault', a: ['attune', 'tinker'] },
    { n: 'Trace the spirit-lock', a: ['study', 'attune', 'survey'] },
  ],
  social: [
    { n: 'Win over the steward', a: ['consort', 'sway'] },
    { n: 'Call in an old favour', a: ['consort', 'command'] },
    { n: 'Arrange the switch', a: ['finesse', 'consort'] },
    { n: 'Smooth over suspicions', a: ['sway', 'command'] },
  ],
};
const COMPLICATIONS = [
  { n: 'Complication: a guard raises his lantern', a: ['skirmish', 'sway', 'prowl'] },
  { n: 'Complication: the mark came home early', a: ['sway', 'finesse', 'command'] },
  { n: 'Complication: something stirs in the walls', a: ['attune', 'skirmish', 'prowl'] },
];
const TARGETS = [
  ['a tallow merchant\'s strongbox', 'the Saltworks payroll', 'a fence\'s back room', 'a gambling den\'s take'],
  ['a councillor\'s townhouse', 'the customs house ledgers', 'a smuggler\'s bonded warehouse', 'a duelling club\'s purse'],
  ['the Lanternside bank vault', 'a noble\'s winter gala', 'the Ashen Chapel reliquary', 'a whale-oil refinery'],
  ['the Magistrate\'s archive', 'the storm-tower treasury', 'the Grey Lanterns\' counting house'],
];
const ACTS = {
  move:    { n: 'Move here',       days: 0,   d: 'travel only' },
  hustle:  { n: 'Side hustle',     days: 2,   a: ['consort', 'sway', 'finesse'], d: 'earn 1–3 coin' },
  acquire: { n: 'Acquire gear',    days: 1.5, a: ['tinker', 'consort', 'finesse'], cost: 1, d: 'gain gear (pays for flashbacks)' },
  vice:    { n: 'Indulge vice',    days: 1,   d: 'clear stress; overindulging causes trouble' },
  recover: { n: 'See the physicker', days: 2, cost: 1, d: 'heal one level of harm' },
  lielow:  { n: 'Lie low',         days: 2,   d: '−2 heat (on your turf)' },
  bribe:   { n: 'Bribe the Watch', days: 1,   a: ['consort', 'sway'], cost: 2, d: '−1 to −4 heat' },
  recruit: { n: 'Recruit',         days: 2,   a: ['consort', 'command', 'sway'], cost: 2, d: 'a new scoundrel joins (max 6)' },
  strike:  { n: 'Strike the rival', days: 2,  a: ['skirmish', 'wreck', 'command'], d: 'break their hold on this district; risky' },
};
const HARM = ['', 'Bruised', 'Wounded (−1d)', 'Broken (can\'t work)', 'Dead'];
const DAY_MS = 7000, HEAT_MAX = 9, WANTED_MAX = 4, STRESS_MAX = 9;

// ================= Helpers =================
const rnd = () => Math.random();
const rint = (a, b) => a + Math.floor(rnd() * (b - a + 1));
const pick = arr => arr[Math.floor(rnd() * arr.length)];
const shuffle = arr => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const cap = s => s[0].toUpperCase() + s.slice(1);
const d6 = () => rint(1, 6);
function roll(n) {
  const dice = n > 0 ? Array.from({ length: n }, d6) : [d6(), d6()];
  const best = n > 0 ? Math.max(...dice) : Math.min(...dice);
  const crit = n > 0 && dice.filter(x => x === 6).length >= 2;
  return { dice, best, crit, tier: crit ? 'crit' : best === 6 ? 'full' : best >= 4 ? 'partial' : 'bad' };
}
const FACES = ['', '⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];
const showDice = r => r.dice.map(x => FACES[x]).join('');

// ================= State =================
let S = null;
const nid = () => S.nextId++;
const tier = () => (S.rep >= 14 ? 2 : S.rep >= 6 ? 1 : 0);
const member = id => S.crew.find(m => m.id === id);
const score = id => S.scores.find(s => s.id === id);
let logHook = () => {};
function log(msg) { S.log.unshift('Day ' + Math.floor(S.time) + ' — ' + msg); S.log.length = Math.min(S.log.length, 80); logHook(msg); }

function makeMember(pb) {
  pb = pb || pick(Object.keys(PLAYBOOKS));
  const actions = {}; ALL_ACTIONS.forEach(a => (actions[a] = 0));
  Object.assign(actions, PLAYBOOKS[pb].a);
  // one extra dot somewhere, so two of a playbook aren't identical
  const extra = pick(ALL_ACTIONS); actions[extra] = Math.min(3, actions[extra] + 1);
  const used = new Set(S.crew.map(m => m.name.split(' ')[0]));
  const first = pick(FIRST.filter(f => !used.has(f))) || pick(FIRST);
  const m = { id: nid(), name: first + ' ' + pick(LAST), pb, actions, vice: pick(VICES), stress: 0, harm: 0,
    traumas: [], traits: [], bond: null, xp: 0, busy: null, out: false, scores: 0, loc: LAIR };
  if (rnd() < 0.6) m.traits.push(pick(Object.keys(TRAITS)));
  const others = S.crew.filter(o => !o.bond);
  if (others.length && rnd() < 0.35) { const o = pick(others); m.bond = o.id; o.bond = m.id; }
  return m;
}
function attr(m, name) { return ATTR[name].filter(a => m.actions[a] > 0).length; }

function makeScore() {
  const open = Object.keys(DIST).filter(d => DIST[d].wealth <= tier() + 1 && d !== LAIR);
  const d = pick(open);
  const t = DIST[d].wealth;
  return { id: nid(), name: cap(pick(TARGETS[t])), district: d, tier: t,
    payout: 2 + t * 2 + rint(0, 2) + (d === 'spires' ? 2 : 0), rep: 1 + t, heat: 2 + t,
    weak: d === 'hollowmere' ? 'occult' : pick(Object.keys(PLANS)), intel: 0, expires: Math.floor(S.time) + rint(5, 8) };
}
const owner = d => S.dist[d].owner;
const turf = () => Object.keys(S.dist).filter(d => owner(d) === 'you').length;
const rivalTurf = s => owner(s.district) === 'rival';

function newRun() {
  S = { time: 1, coin: 4, gear: 1, rep: 0, heat: 0, wanted: 0, rival: 2, rivalMax: 8,
    crew: [], acts: [], scores: [], log: [], fallen: [], nextId: 1, over: null, inHeist: false, scoresDone: 0, dist: {} };
  Object.keys(DIST).forEach(d => (S.dist[d] = { owner: null, heat: 0 }));
  S.dist[LAIR].owner = 'you';
  shuffle(['hollowmere', 'gutterlights', 'cinderhill', 'fenmarch', 'gildmoor', 'gallowgate']).slice(0, 3).forEach(d => (S.dist[d].owner = 'rival'));
  shuffle(Object.keys(PLAYBOOKS)).slice(0, 3).forEach(pb => S.crew.push(makeMember(pb)));
  for (let i = 0; i < 3; i++) S.scores.push(makeScore());
  log('Your crew claims a cold cellar in ' + DIST[LAIR].n + '. ' + cap(RIVAL) + ' hold ' + Object.keys(S.dist).filter(d => owner(d) === 'rival').map(d => DIST[d].n).join(', ') + '.');
}

// ---- dice for a member on an action, with all modifiers
function diceFor(m, action) {
  let d = m.actions[action] || 0;
  if (m.harm >= 2) d -= 1;
  if (m.traumas.includes('Cold') && (action === 'sway' || action === 'consort')) d -= 1;
  if (m.traumas.includes('Soft') && (action === 'skirmish' || action === 'wreck')) d -= 1;
  if (m.traumas.includes('Reckless') && (action === 'skirmish' || action === 'wreck')) d += 1;
  if (m.traumas.includes('Unstable')) d += pick([-1, 1]);
  return Math.max(0, d);
}
function bestAction(m, actions) {
  let best = null;
  for (const a of actions) { const d = diceFor(m, a); if (!best || d > best.d) best = { a, d }; }
  return best || { a: actions[0], d: 0 };
}

// ---- stress / harm / heat
function addStress(m, n, onScore) {
  if (n <= 0) return;
  if (onScore && m.traumas.includes('Haunted')) n += 1;
  m.stress += n;
  if (m.stress >= STRESS_MAX) {
    m.stress = 0;
    const t = pick(Object.keys(TRAUMAS).filter(t => !m.traumas.includes(t)));
    m.traumas.push(t);
    m.out = true;
    log(m.name + ' breaks under the strain — gains trauma: ' + t + '.');
    if (m.traumas.length >= 4) { m.retiring = true; }
  }
}
function addHarm(m, level) {
  // severe harm to someone already wounded is fatal: Darkest Dungeon's death's door
  const next = level >= 3 && m.harm >= 2 ? 4 : m.harm >= level ? m.harm + 1 : level;
  m.harm = Math.min(4, next);
  if (m.harm >= 3) m.out = true;
  return m.harm;
}
function addHeat(n) {
  S.heat += n;
  while (S.heat >= HEAT_MAX) {
    S.heat -= HEAT_MAX; S.wanted += 1;
    log('Wanted level rises to ' + S.wanted + '. The Watch is circling.');
  }
  if (S.heat < 0) S.heat = 0;
  if (S.wanted >= WANTED_MAX) endRun('crackdown');
}
function addRival(n) {
  S.rival = Math.max(0, S.rival + n);
  if (S.rival >= S.rivalMax) { S.rival = 0; rivalStrike(); }
}
function rivalStrike() {
  const theirs = Object.keys(S.dist).filter(d => owner(d) === 'rival');
  const targets = [...new Set(theirs.flatMap(near))].filter(d => owner(d) !== 'rival' && d !== LAIR);
  if (targets.length && rnd() < 0.7) {
    const mine = targets.filter(d => owner(d) === 'you');
    const d = mine.length ? pick(mine) : pick(targets);
    log(cap(RIVAL) + ' take ' + DIST[d].n + (owner(d) === 'you' ? ' from you!' : '.'));
    S.dist[d].owner = 'rival';
    return;
  }
  rivalStrikeOld();
}
function rivalStrikeOld() {
  const idle = S.crew.filter(m => !m.busy);
  const r = rnd();
  if (r < 0.35 && S.coin > 0) { const lost = Math.min(S.coin, rint(2, 4)); S.coin -= lost; log(cap(RIVAL) + ' raid your stash: −' + lost + ' coin.'); }
  else if (r < 0.7 && idle.length) { const m = pick(idle); addHarm(m, 2); log(cap(RIVAL) + ' jump ' + m.name + ' in an alley: ' + HARM[m.harm] + '.'); checkDeaths(); }
  else { addHeat(3); log(cap(RIVAL) + ' tip off the Watch about you: +3 heat.'); }
}
function removeMember(m, why) {
  S.crew = S.crew.filter(x => x !== m);
  S.acts = S.acts.filter(a => a.mid !== m.id);
  S.crew.forEach(o => { if (o.bond === m.id) o.bond = null; });
  S.fallen.push({ name: m.name, pb: m.pb, why, day: Math.floor(S.time) });
  log(m.name + ' ' + why + '.');
}
function checkDeaths() {
  S.crew.filter(m => m.harm >= 4).forEach(m => removeMember(m, 'is dead'));
  S.crew.filter(m => m.retiring && !m.busy).forEach(m => removeMember(m, 'has had enough and leaves the life'));
  if (!S.over && S.crew.length === 0) endRun('nocrew');
}
function endRun(why) {
  if (S.over) return;
  S.over = why;
  const hist = loadHistory();
  hist.unshift({ why, days: Math.floor(S.time), rep: S.rep, scores: S.scoresDone, at: Date.now() });
  try { localStorage.setItem('scoundrels.history', JSON.stringify(hist.slice(0, 20))); localStorage.removeItem('scoundrels.save.v2'); } catch (e) {}
  ui.gameOver && ui.gameOver();
}
function checkWin() { if (!S.over && turf() >= TURF_WIN) endRun('win'); }
function loadHistory() { try { return JSON.parse(localStorage.getItem('scoundrels.history') || '[]'); } catch (e) { return []; } }
function save() { if (S.over) return; try { localStorage.setItem('scoundrels.save.v2', JSON.stringify(S)); } catch (e) {} }
function load() { try { const s = JSON.parse(localStorage.getItem('scoundrels.save.v2')); if (s && s.crew) { S = s; return true; } } catch (e) {} return false; }

// ================= Downtime =================
function actCost(key, d) {
  if (key === 'acquire' && d === 'gutterlights') return 0;
  if (key === 'recruit' && d === 'cinderhill') return 0;
  return ACTS[key].cost || 0;
}
function placeOK(key, d, m) {
  const D = DIST[d], o = owner(d);
  switch (key) {
    case 'move': return m.loc !== d;
    case 'vice': return true;
    case 'hustle': return o !== 'rival';
    case 'lielow': return o === 'you';
    case 'strike': return o === 'rival';
    default: return !!(D.acts && D.acts.includes(key));
  }
}
function canStart(m, key, d) {
  if (!m || m.busy || S.over || !d) return false;
  if (S.coin < actCost(key, d)) return false;
  if (!placeOK(key, d, m)) return false;
  if (m.harm >= 3 && !['recover', 'vice', 'lielow', 'move'].includes(key)) return false;
  if (key === 'recover' && m.harm === 0) return false;
  if (key === 'vice' && m.stress === 0) return false;
  if (key === 'recruit' && S.crew.length + S.acts.filter(a => a.key === 'recruit').length >= 6) return false;
  return true;
}
function startAct(m, key, d, sid) {
  const A = key === 'scout' ? { n: 'Scout', days: 1 } : ACTS[key];
  if (key !== 'scout') S.coin -= actCost(key, d);
  const travel = hops(m.loc, d) * TRAVEL_DAYS;
  const act = { id: nid(), key, mid: m.id, sid, from: m.loc, to: d, start: S.time, travelEnd: S.time + travel, end: S.time + travel + A.days };
  S.acts.push(act); m.busy = act.id;
  return act;
}
function finishAct(act) {
  S.acts = S.acts.filter(a => a !== act);
  const m = member(act.mid); if (!m) return;
  m.busy = null; m.loc = act.to || m.loc;
  const here = m.loc;
  const A = ACTS[act.key];
  const R = A && A.a ? roll(bestAction(m, A.a).d) : null;
  const res = R ? ' (' + showDice(R) + ')' : '';
  switch (act.key) {
    case 'scout': {
      const s = score(act.sid);
      const ba = bestAction(m, ['survey', 'hunt', 'study']); const r = roll(ba.d);
      if (!s) { log(m.name + ' scouted, but the chance was gone.'); break; }
      const gain = r.best === 6 ? 2 : 1;
      s.intel = Math.min(3, s.intel + gain);
      if (r.best <= 3) addHeat(1);
      log(m.name + ' scouts ' + s.name + ' (' + showDice(r) + '): +' + gain + ' intel' + (r.best <= 3 ? ', but was noticed (+1 heat)' : '') + '. Weak to ' + PLANS[s.weak].n + '.');
      break;
    }
    case 'move': log(m.name + ' arrives in ' + DIST[here].n + '.'); break;
    case 'hustle': {
      const c = (R.best === 6 ? 3 : R.best >= 4 ? 2 : 1) + (here === 'saltquay' ? 1 : 0);
      S.coin += c; if (R.best >= 4 && R.best < 6) addHeat(1);
      log(m.name + ' works a side hustle' + res + ': +' + c + ' coin' + (R.best >= 4 && R.best < 6 ? ', +1 heat' : '') + '.');
      break;
    }
    case 'acquire': {
      const g = R.best === 6 ? 2 : 1; S.gear += g; if (R.best <= 3) addHeat(1);
      log(m.name + ' acquires gear' + res + ': +' + g + ' gear' + (R.best <= 3 ? ', +1 heat' : '') + '.');
      break;
    }
    case 'vice': {
      const n = Math.min(attr(m, 'insight'), attr(m, 'prowess'), attr(m, 'resolve'));
      const r = roll(n); let clear = r.best + (here === 'lanternside' ? 1 : 0); if (m.traumas.includes('Obsessed')) clear -= 1;
      const over = clear > m.stress;
      m.stress = Math.max(0, m.stress - clear);
      if (over) {
        const t = rint(1, 3);
        if (t === 1) { addHeat(2); log(m.name + ' overindulges in ' + m.vice + ' (' + showDice(r) + ') and makes a scene: +2 heat.'); }
        else if (t === 2 && S.coin > 0) { S.coin -= 1; log(m.name + ' overindulges in ' + m.vice + ' (' + showDice(r) + ') and blows 1 coin.'); }
        else { const a = startAct(m, 'vice', here); a.end = S.time + 1.5; a.lost = true; log(m.name + ' overindulges in ' + m.vice + ' (' + showDice(r) + ') and goes missing for a while.'); }
      } else log(m.name + ' indulges in ' + m.vice + ' (' + showDice(r) + '): −' + clear + ' stress.');
      break;
    }
    case 'recover': m.harm = Math.max(0, m.harm - 1); if (m.harm < 3) m.out = false; log(m.name + ' recovers: now ' + (HARM[m.harm] || 'healthy') + '.'); break;
    case 'lielow': { const h = here === 'fenmarch' ? 3 : 2; addHeat(-h); log(m.name + ' keeps the crew\'s heads down: −' + h + ' heat.'); break; }
    case 'bribe': { const h = R.best === 6 ? 4 : R.best >= 4 ? 3 : 1; addHeat(-h); log(m.name + ' greases palms at the Watch house' + res + ': −' + h + ' heat.'); break; }
    case 'recruit': {
      const n = makeMember(); if (R.best === 6) { const a = pick(ALL_ACTIONS); n.actions[a] = Math.min(3, n.actions[a] + 1); }
      if (R.best <= 3) addRival(1);
      S.crew.push(n); log(m.name + ' brings in ' + n.name + ', a ' + n.pb + res + '.' + (R.best <= 3 ? ' Word got around (+1 rival).' : ''));
      break;
    }
    case 'strike': {
      addHeat(1);
      const D = DIST[here].n;
      if (owner(here) !== 'rival') { log(m.name + ' finds ' + RIVAL + ' already gone from ' + D + '.'); break; }
      if (R.best === 6) { S.dist[here].owner = 'you'; S.rival = Math.max(0, S.rival - 2); log(m.name + ' drives ' + RIVAL + ' out of ' + D + res + ' — it\'s yours now.'); }
      else if (R.best >= 4) { S.dist[here].owner = null; addHarm(m, 1); log(m.name + ' breaks ' + RIVAL + '\'s hold on ' + D + res + ', but takes a beating (' + HARM[m.harm] + ').'); }
      else { addRival(1); addHarm(m, 2); log(m.name + ' walks into an ambush in ' + D + res + ': rival +1, ' + HARM[m.harm] + '.'); }
      checkDeaths(); checkWin();
      break;
    }
  }
  if (m.retiring) checkDeaths();
}

const EVENTS = [
  () => { addHeat(1); log('A Watch sweep through the district: +1 heat.'); },
  () => { S.scores.push(makeScore()); log('A tip comes in: a new score is on offer.'); },
  () => { const m = pick(S.crew); addStress(m, 1); log(m.name + '\'s ' + m.vice.toLowerCase() + ' is calling: +1 stress.'); },
  () => { addRival(1); log(cap(RIVAL) + ' expand their turf: rival +1.'); },
  () => { S.coin += 1; log('An old debt is repaid: +1 coin.'); },
  () => { S.gear += 1; log('Something useful falls off a cart: +1 gear.'); },
];
function dayTick() {
  const day = Math.floor(S.time);
  if (day % 3 === 0) addRival(1);
  if (turf() >= 3 && day % 4 === 0) addRival(1);
  if (day % 2 === 0) Object.values(S.dist).forEach(x => (x.heat = Math.max(0, x.heat - 1)));
  if ((day - 1) % 7 === 0) {
    const income = turf() - 1;
    if (income > 0) { S.coin += income; log('Your turf pays out: +' + income + ' coin.'); }
    const cost = Math.ceil(S.crew.length / 2);
    if (S.coin >= cost) { S.coin -= cost; log('Week\'s end: paid ' + cost + ' coin in upkeep.'); }
    else { S.coin = 0; S.crew.forEach(m => addStress(m, 2)); log('Week\'s end: couldn\'t cover upkeep. The crew grumbles (+2 stress each).'); }
  }
  S.scores = S.scores.filter(s => { if (s.expires < day) { log(s.name + ' — the chance has passed.'); return false; } return true; });
  if (S.scores.length < 4 && rnd() < 0.45) S.scores.push(makeScore());
  if (S.scores.length < 2) S.scores.push(makeScore());
  if (rnd() < 0.25) pick(EVENTS)();
  checkDeaths();
  save();
}
// advance city time by dd days, resolving activities and day boundaries in order
function advance(dd) {
  const target = S.time + dd;
  while (!S.over) {
    const next = S.acts.reduce((b, a) => (a.end <= target && (!b || a.end < b.end) ? a : b), null);
    const nextDay = Math.floor(S.time) + 1;
    if (next && next.end < nextDay) { S.time = Math.max(S.time, next.end); finishAct(next); }
    else if (nextDay <= target) { S.time = nextDay; dayTick(); }
    else break;
  }
  if (!S.over) S.time = target;
}

// ================= Heists =================
// The heist runs itself. The player is only asked at key moments (via ui.choose).
let H = null;
const POS = ['controlled', 'risky', 'desperate'];
function engagementDice(s, plan) {
  return 1 + Math.min(2, s.intel) + (plan === s.weak ? 1 : 0) - (s.tier >= 2 ? 1 : 0) - (S.dist[s.district].heat >= 3 ? 1 : 0);
}
const canJoin = (m, s) => !m.busy && m.harm < 3 && hops(m.loc, s.district) <= 1;
async function runHeist(sid, plan, ids) {
  const s = score(sid);
  const crew = ids.map(member);
  crew.forEach(m => { m.busy = 'score'; m.out = false; m.luckUsed = false; });
  S.inHeist = true;
  const pool = shuffle(OBSTACLES[plan]).slice(0, Math.min(4, 2 + s.tier));
  H = { s, plan, crew, alarm: 0, alarmMax: 4, pos: 1, obstacles: pool.map(o => ({ ...o, done: false })), cur: 0,
    flashbacks: 2, bonusCoin: 0, heatExtra: plan === 'assault' ? 2 : 0, aborted: false, lines: [] };
  const say = (t, cls) => { H.lines.push({ t, cls }); ui.heistUpdate(); };
  say('The crew moves on ' + s.name + ' in ' + DIST[s.district].n + '. Plan: ' + PLANS[plan].n + '.', 'sys');
  await ui.wait();
  const ed = engagementDice(s, plan);
  const er = roll(ed);
  H.pos = er.best === 6 ? 0 : er.best >= 4 ? 1 : 2;
  say('Engagement roll ' + ed + 'd ' + showDice(er) + ' — you start in a ' + POS[H.pos] + ' position.', er.best === 6 ? 'r6' : er.best >= 4 ? 'r4' : 'r1');
  if (er.best <= 3) { H.obstacles.splice(1, 0, { ...pick(COMPLICATIONS), done: false }); say('Things are already going wrong.', 'r1'); }
  await ui.wait();

  for (H.cur = 0; H.cur < H.obstacles.length; H.cur++) {
    const ob = H.obstacles[H.cur];
    while (!ob.done) {
      if (H.aborted) return finishHeist('abort');
      if (H.alarm >= H.alarmMax) return finishHeist('blown');
      const active = crew.filter(m => !m.out && m.harm < 3);
      if (!active.length) return finishHeist('routed');
      // the best person for the job steps up
      let best = null;
      for (const m of active) { const b = bestAction(m, ob.a); if (!best || b.d > best.d || (b.d === best.d && m.stress < best.m.stress)) best = { m, ...b }; }
      const m = best.m; let dice = best.d; const notes = [];
      if (m.bond && active.some(o => o.id === m.bond)) { dice++; notes.push('old partners +1d'); }
      if (dice <= 1 && !m.traumas.includes('Paranoid')) {
        const helper = active.filter(o => o !== m && (o.actions[best.a] || 0) > 0 && o.stress < STRESS_MAX - 2)[0];
        if (helper) { dice++; addStress(helper, 1, true); notes.push(helper.name.split(' ')[0] + ' assists +1d'); }
      }
      say('<b>' + ob.n + '</b> — ' + m.name + ' tries to ' + cap(best.a) + ' (' + POS[H.pos] + ', ' + dice + 'd' + (notes.length ? '; ' + notes.join(', ') : '') + ')');
      await ui.wait();
      let r = roll(dice); let pushed = false, flashed = false;
      say('&nbsp;&nbsp;' + showDice(r) + ' ' + label(r), cls(r));
      while (r.best <= 3) {
        if (m.traits.includes('Lucky') && !m.luckUsed) { m.luckUsed = true; r = roll(dice); say('&nbsp;&nbsp;Lucky! Reroll: ' + showDice(r) + ' ' + label(r), cls(r)); continue; }
        const opts = [];
        if (!pushed) opts.push({ k: 'push', t: 'Push yourself (+1d, ' + m.name.split(' ')[0] + ' takes 2 stress)' });
        if (!flashed && H.flashbacks > 0) opts.push({ k: 'flash', t: 'Flashback — ' + (S.gear > 0 ? 'spend 1 gear' : '2 stress') + ' (+1d, controlled) [' + H.flashbacks + ' left]' });
        if (!opts.length) break;
        opts.push({ k: 'accept', t: 'Let it ride' });
        const c = await ui.choose(m.name + ' is about to fail. Intervene?', opts);
        if (c === 'push') { pushed = true; addStress(m, 2, true); dice++; r = roll(dice); say('&nbsp;&nbsp;' + m.name + ' digs deep: ' + showDice(r) + ' ' + label(r), cls(r)); }
        else if (c === 'flash') {
          flashed = true; H.flashbacks--; if (S.gear > 0) S.gear--; else addStress(m, 2, true);
          H.pos = 0; dice++; r = roll(dice);
          say('&nbsp;&nbsp;<i>Flashback:</i> "Of course — we planned for this." ' + showDice(r) + ' ' + label(r), cls(r));
        } else break;
        if (m.out) break;
      }
      if (H.pos === 2) m.xp++;
      if (r.tier === 'crit') { ob.done = true; H.pos = Math.max(0, H.pos - 1); H.bonusCoin++; say('&nbsp;&nbsp;Critical! Done cleanly, and a little extra in the pocket.', 'r6'); }
      else if (r.tier === 'full') { ob.done = true; say('&nbsp;&nbsp;Done.', 'r6'); }
      else if (r.tier === 'partial') { ob.done = true; await consequence(m, say); }
      else { await consequence(m, say); H.alarm++; H.pos = Math.min(2, H.pos + 1); say('&nbsp;&nbsp;Alarm ' + H.alarm + '/' + H.alarmMax + '. Position worsens to ' + POS[H.pos] + '.', 'r1'); }
      ui.heistUpdate();
      await ui.wait();
    }
  }
  return finishHeist('success');
}
const label = r => (r.tier === 'crit' ? 'critical' : r.tier === 'full' ? 'success' : r.tier === 'partial' ? 'success, at a cost' : 'failure');
const cls = r => (r.best === 6 ? 'r6' : r.best >= 4 ? 'r4' : 'r1');

async function consequence(m, say) {
  const p = H.pos;
  const table = p === 0 ? ['stress1', 'stress1', 'heat1'] : p === 1 ? ['harm2', 'stress2', 'alarm', 'heat1'] : ['harm3', 'harm2alarm', 'alarm2'];
  const c = pick(table);
  const cool = m.traits.includes('Cool-headed') ? 1 : 0;
  const harm = async (lvl) => {
    const c2 = await ui.choose(m.name + ' is about to take level ' + lvl + ' harm (' + HARM[lvl] + ').', [
      { k: 'resist', t: 'Resist (roll Prowess, costs stress, reduces harm by 1)' }, { k: 'take', t: 'Take it' }]);
    if (c2 === 'resist') {
      const n = attr(m, 'prowess') + (m.traits.includes('Steady') ? 1 : 0);
      const r = roll(n); const cost = r.crit ? 0 : 6 - r.best;
      addStress(m, cost, true); lvl -= 1;
      say('&nbsp;&nbsp;' + m.name + ' resists ' + showDice(r) + ': ' + cost + ' stress.', 'sys');
      if (m.out) say('&nbsp;&nbsp;' + m.name + ' is out of the score.', 'r1');
    }
    if (lvl > 0) { addHarm(m, lvl); say('&nbsp;&nbsp;' + m.name + ' is hurt: ' + HARM[m.harm] + '.', 'r1'); if (m.harm >= 3) say('&nbsp;&nbsp;' + m.name + ' is out of the score.', 'r1'); }
  };
  if (c === 'stress1' || c === 'stress2') { const n = Math.max(0, (c === 'stress1' ? 1 : 2) - cool); addStress(m, n, true); say('&nbsp;&nbsp;The nerves bite: ' + m.name + ' +' + n + ' stress.', 'r4'); if (m.out) say('&nbsp;&nbsp;' + m.name + ' is out of the score.', 'r1'); }
  else if (c === 'heat1') { H.heatExtra++; say('&nbsp;&nbsp;Someone saw a face: +1 heat.', 'r4'); }
  else if (c === 'alarm') { H.alarm++; say('&nbsp;&nbsp;A shout somewhere: alarm ' + H.alarm + '/' + H.alarmMax + '.', 'r4'); }
  else if (c === 'alarm2') { H.alarm += 2; say('&nbsp;&nbsp;Bells! Alarm ' + H.alarm + '/' + H.alarmMax + '.', 'r1'); }
  else if (c === 'harm2') await harm(2);
  else if (c === 'harm3') await harm(3);
  else if (c === 'harm2alarm') { H.alarm++; say('&nbsp;&nbsp;Alarm ' + H.alarm + '/' + H.alarmMax + '.', 'r1'); await harm(2); }
}

function finishHeist(outcome) {
  const s = H.s; const done = H.obstacles.filter(o => o.done).length;
  let coin = 0, rep = 0, heat = s.heat + H.heatExtra;
  if (outcome === 'success') { coin = s.payout + H.bonusCoin; rep = s.rep; }
  else if (outcome === 'blown') { coin = done * 2 >= H.obstacles.length ? Math.floor(s.payout / 2) : 0; heat += 2; }
  else if (outcome === 'routed') { heat += 2; }
  else if (outcome === 'abort') { heat = Math.ceil(heat / 2); }
  H.crew.forEach(m => {
    if (m.traits.includes('Greedy') && outcome === 'success') { coin++; heat++; }
    if (m.traumas.includes('Vicious') || m.traumas.includes('Reckless')) heat++;
  });
  
  S.coin += coin; S.rep += rep; addHeat(heat);
  if (outcome === 'success') S.scoresDone++;
  const dd = S.dist[s.district]; dd.heat = Math.min(4, dd.heat + 2);
  let claim = '';
  if (outcome === 'success') {
    if (dd.owner === 'rival') { dd.owner = null; S.rival = Math.max(0, S.rival - 2); claim = 'You break ' + RIVAL + '\'s hold on ' + DIST[s.district].n + '.'; }
    else if (dd.owner === null) { dd.owner = 'you'; claim = DIST[s.district].n + ' is your turf now.'; }
  }
  if (claim) log(claim);
  // advancement
  const ups = [];
  H.crew.forEach(m => {
    m.busy = null; m.out = m.harm >= 3; m.scores++; m.xp++; m.loc = s.district;
    if (m.xp >= 4) { m.xp -= 4; const opts = ALL_ACTIONS.filter(a => m.actions[a] < 3); const a = pick(opts.filter(x => m.actions[x] > 0).concat(opts)); m.actions[a]++; ups.push(m.name + ' improves ' + cap(a) + ' to ' + m.actions[a]); }
  });
  S.scores = S.scores.filter(x => x !== s);
  const words = { success: 'The score comes off.', blown: 'The alarm is up — the crew scatters with what they can carry.', routed: 'The crew is broken and drags itself home.', abort: 'You call it off and slip away.' };
  const summary = { outcome, text: words[outcome] + (claim ? ' ' + claim : ''), coin, rep, heat, ups, dead: H.crew.filter(m => m.harm >= 4).map(m => m.name) };
  log(s.name + ': ' + words[outcome] + ' +' + coin + ' coin, +' + rep + ' rep, +' + heat + ' heat.');
  S.inHeist = false;
  checkDeaths();
  checkWin();
  save();
  H.summary = summary;
  return summary;
}

// ================= UI =================
const ui = { wait: () => Promise.resolve(), choose: async (q, o) => o[0].k, heistUpdate: () => {} };
if (typeof document !== 'undefined') initUI();

function initUI() {
  const $ = sel => document.querySelector(sel);
  let paused = true, speed = 1, selected = null, focus = LAIR, fast = false;
  const modal = $('#modal'), box = $('#modalBox');
  const openModal = html => { box.innerHTML = html; modal.classList.remove('hidden'); };
  const closeModal = () => modal.classList.add('hidden');
  const modalOpen = () => !modal.classList.contains('hidden');
  const esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  const pips = (n, max) => '<span class="pips">' + Array.from({ length: max }, (_, i) => (i < n ? '<span class="f">■</span>' : '<span class="e">□</span>')).join('') + '</span>';
  const clock = (n, max, c = '') => '<span class="clock ' + c + '">' + Array.from({ length: max }, (_, i) => '<i class="' + (i < n ? 'f' : '') + '"></i>').join('') + '</span>';
  const dots = n => '●'.repeat(n);
  const first = m => esc(m.name.split(' ')[0]);
  // only touch the DOM when the markup actually changed, so elements under the cursor survive
  const setHTML = (sel, html) => { const el = $(sel); if (el._html !== html) { el._html = html; el.innerHTML = html; } };
  logHook = () => renderLog();

  function setPaused(p) { paused = p; $('#btnPause').textContent = p ? '▶ Play' : '❚❚ Pause'; }

  function renderStats() {
    setHTML('#stats', [
      ['Day', Math.floor(S.time)], ['Coin', S.coin], ['Gear', S.gear], ['Turf', turf() + ' / ' + TURF_WIN], ['Rep', S.rep], ['Tier', tier()], ['Crew', S.crew.length],
    ].map(([k, v]) => '<span class="st">' + k + ' <b>' + v + '</b></span>').join(''));
  }
  function actLabel(a) { return a.key === 'scout' ? 'Scouting ' + ((score(a.sid) || {}).name || '') : a.lost ? 'Missing' : ACTS[a.key].n; }
  function memberHTML(m) {
    const act = S.acts.find(a => a.id === m.busy);
    let status = 'Idle in ' + DIST[m.loc].n;
    if (m.busy === 'score') status = 'On a score';
    else if (act) {
      const p = Math.min(100, (100 * (S.time - act.start)) / Math.max(0.01, act.end - act.start));
      status = (S.time < act.travelEnd ? 'Heading to ' + DIST[act.to].n + ' — ' : DIST[act.to].n + ': ') + actLabel(act) + '<div class="bar"><div style="width:' + p + '%"></div></div>';
    } else if (m.harm >= 3) status = 'Laid up in ' + DIST[m.loc].n + ' — needs a physicker';
    const top = ALL_ACTIONS.filter(a => m.actions[a] > 0).sort((a, b) => m.actions[b] - m.actions[a]).map(a => cap(a) + ' ' + dots(m.actions[a])).join(' · ');
    const bond = m.bond && member(m.bond) ? ' · <span class="trait">old partners with ' + first(member(m.bond)) + '</span>' : '';
    return '<div class="card member ' + (selected === m.id ? 'sel ' : '') + (m.busy ? 'busy' : '') + '" data-member="' + m.id + '">' +
      '<div class="mhead"><b>' + esc(m.name) + '</b><span class="pb">' + m.pb + '</span></div>' +
      '<div class="small">' + status + '</div>' +
      '<div class="small">' + top + '</div>' +
      '<div class="row"><span>Stress ' + pips(m.stress, STRESS_MAX) + '</span><span class="harm' + Math.min(3, m.harm) + '">' + (HARM[m.harm] || '') + '</span></div>' +
      '<div class="small">Vice: ' + m.vice + ' · XP ' + m.xp + '/4' +
      m.traits.map(t => ' · <span class="trait" title="' + TRAITS[t] + '">' + t + '</span>').join('') + bond +
      m.traumas.map(t => ' · <span class="trauma" title="' + TRAUMAS[t] + '">' + t + '</span>').join('') + '</div></div>';
  }
  function renderCrew() {
    setHTML('#crew', S.crew.map(memberHTML).join('') + (S.fallen.length ? '<div class="small">Gone: ' + S.fallen.map(f => esc(f.name) + ' (' + f.why.replace('is ', '').replace('has had enough and leaves the life', 'retired') + ')').join(', ') + '</div>' : ''));
  }

  // ---- the map
  function tokenPos(m) {
    const act = S.acts.find(a => a.id === m.busy);
    if (act && S.time < act.travelEnd && act.from !== act.to) {
      const t = (S.time - act.start) / (act.travelEnd - act.start), A = DIST[act.from], B = DIST[act.to];
      return { x: A.x + (B.x - A.x) * t, y: A.y + (B.y - A.y) * t, moving: true };
    }
    const d = DIST[act ? act.to : m.loc];
    return { x: d.x, y: d.y };
  }
  function renderMap() {
    const keys = Object.keys(DIST);
    const hull = ['spires', 'gildmoor', 'hollowmere', 'gutterlights', 'cinderhill', 'gallowgate', 'fenmarch', 'lanternside', 'saltquay'].map(k => DIST[k].x + ',' + DIST[k].y).join(' ');
    let svg = '<polygon class="land" points="' + hull + '"/>';
    svg += ROADS.map(([a, b]) => '<line class="road" x1="' + DIST[a].x + '" y1="' + DIST[a].y + '" x2="' + DIST[b].x + '" y2="' + DIST[b].y + '"/>').join('');
    const sel = selected && member(selected);
    for (const k of keys) {
      const D = DIST[k], st = S.dist[k];
      const scores = S.scores.filter(s => s.district === k);
      const reach = sel && !sel.busy ? hops(sel.loc, k) : null;
      svg += '<g class="dist ' + (st.owner || 'none') + (focus === k ? ' focus' : '') + '" data-dist="' + k + '">' +
        '<circle r="70" cx="' + D.x + '" cy="' + D.y + '"/>' +
        '<text class="dname" x="' + D.x + '" y="' + (D.y - 18) + '">' + esc(D.n) + (k === LAIR ? ' ⌂' : '') + '</text>' +
        '<text class="dsub" x="' + D.x + '" y="' + (D.y + 2) + '">' + (st.owner === 'you' ? 'your turf' : st.owner === 'rival' ? 'Grey Lanterns' : 'unclaimed') + '</text>' +
        '<text class="dheat" x="' + D.x + '" y="' + (D.y + 22) + '">' + (st.heat ? '🔥'.repeat(st.heat) : '') + '</text>' +
        (scores.length ? '<g class="badge"><circle r="17" cx="' + (D.x + 56) + '" cy="' + (D.y - 52) + '"/><text x="' + (D.x + 56) + '" y="' + (D.y - 46) + '">◆' + (scores.length > 1 ? scores.length : '') + '</text></g>' : '') +
        (reach !== null && reach > 0 ? '<text class="dreach" x="' + D.x + '" y="' + (D.y + 48) + '">' + (reach * TRAVEL_DAYS).toFixed(1) + 'd away</text>' : '') +
        '</g>';
    }
    // crew tokens, fanned out around their district
    const byPlace = {};
    S.crew.forEach(m => { const p = tokenPos(m); const key = p.moving ? 'm' + m.id : Math.round(p.x) + ',' + Math.round(p.y); (byPlace[key] = byPlace[key] || []).push({ m, p }); });
    Object.values(byPlace).forEach(group => group.forEach(({ m, p }, i) => {
      // a row of tokens along the bottom edge of the district, or a lone token on the road when travelling
      const x = p.x + (p.moving ? 0 : (i - (group.length - 1) / 2) * 44), y = p.y + (p.moving ? 0 : 70);
      svg += '<g class="tok ' + (selected === m.id ? 'sel ' : '') + (m.busy ? 'busy ' : '') + (m.harm >= 3 ? 'hurt' : '') + '" data-member="' + m.id + '"><circle r="20" cx="' + x + '" cy="' + y + '"/><text x="' + x + '" y="' + (y + 6) + '">' + m.name[0] + m.name.split(' ')[1][0] + '</text></g>';
    }));
    setHTML('#map', '<svg viewBox="0 60 1000 1150" preserveAspectRatio="xMidYMid meet">' + svg + '</svg>');
  }
  function renderRunning() {
    setHTML('#running', S.acts.length ? S.acts.map(a => {
      const mm = member(a.mid); const p = Math.min(100, (100 * (S.time - a.start)) / Math.max(0.01, a.end - a.start));
      return '<div class="card tight"><div class="row"><span>' + (mm ? esc(mm.name) : '?') + ' — ' + esc(actLabel(a)) + ' · ' + DIST[a.to].n + '</span><span class="small">' + Math.max(0, a.end - S.time).toFixed(1) + 'd</span></div><div class="bar"><div style="width:' + p + '%"></div></div></div>';
    }).join('') : '<div class="small">Nothing under way.</div>');
  }

  // ---- the selected district
  function scoreHTML(s, m) {
    const left = s.expires - Math.floor(S.time);
    const scouting = S.acts.some(a => a.sid === s.id);
    return '<div class="card score"><div class="row"><b>' + esc(s.name) + '</b><span class="small">tier ' + s.tier + '</span></div>' +
      '<div class="small">' + s.payout + ' coin · +' + s.rep + ' rep · ' + s.heat + ' heat · ' + (left <= 0 ? 'last day' : left + 'd left') + '</div>' +
      '<div style="margin-top:4px">' + (rivalTurf(s) ? '<span class="tag rival">their turf</span>' : '') + '<span class="tag">intel ' + s.intel + '</span>' + (s.intel ? '<span class="tag">weak to ' + PLANS[s.weak].n + '</span>' : '') + '</div>' +
      '<div class="btns"><button data-plan="' + s.id + '">Plan the score</button><button data-scout="' + s.id + '" ' + (m && !m.busy && m.harm < 3 && s.intel < 3 && !scouting ? '' : 'disabled') + '>' + (m ? 'Scout with ' + first(m) : 'Scout (select crew)') + '</button></div></div>';
  }
  function renderDistrict() {
    const k = focus, D = DIST[k], st = S.dist[k], m = selected && member(selected);
    const here = S.crew.filter(c => !c.busy && c.loc === k);
    const travel = m && !m.busy ? hops(m.loc, k) * TRAVEL_DAYS : 0;
    const acts = Object.keys(ACTS).filter(key => (m ? placeOK(key, k, m) : placeOK(key, k, { loc: null })) && !(key === 'move' && !m));
    let html = '<div class="card"><div class="row"><b class="big">' + esc(D.n) + (k === LAIR ? ' ⌂' : '') + '</b><span class="own-' + (st.owner || 'none') + '">' + (st.owner === 'you' ? 'your turf' : st.owner === 'rival' ? RIVAL : 'unclaimed') + '</span></div>' +
      '<div class="small">' + D.perk + '</div>' +
      '<div class="row"><span class="small">Local heat ' + (st.heat >= 3 ? '(−1d engagement)' : '') + '</span>' + clock(st.heat, 4) + '</div>' +
      '<div class="small">Here: ' + (here.length ? here.map(first).join(', ') : 'nobody') + '</div></div>';
    html += '<h2>' + (m ? 'Send ' + first(m) + (travel ? ' <span class="hint">+' + travel.toFixed(1) + 'd travel</span>' : '') : 'Things to do here <span class="hint">select a scoundrel</span>') + '</h2>';
    html += acts.map(key => {
      const A = ACTS[key], c = actCost(key, k);
      return '<div class="card act tight"><div><b>' + A.n + '</b>' + (c ? ' <span class="small">(' + c + ' coin)</span>' : '') + '<div class="small">' + A.d + (A.a ? ' · ' + A.a.map(cap).join('/') : '') + (A.days ? ' · ' + A.days + 'd' : '') + '</div></div>' +
        '<button data-act="' + key + '" ' + (canStart(m, key, k) ? '' : 'disabled') + '>' + (m ? 'Send ' + first(m) : 'Select crew') + '</button></div>';
    }).join('');
    const scores = S.scores.filter(s => s.district === k);
    if (scores.length) html += '<h2>Scores here</h2>' + scores.map(s => scoreHTML(s, m)).join('');
    setHTML('#district', html);
  }
  function renderThreats() {
    setHTML('#threats', '<div class="card">' +
      '<div class="row"><span>Heat</span>' + clock(S.heat, HEAT_MAX) + '</div>' +
      '<div class="row"><span>Wanted level</span>' + clock(S.wanted, WANTED_MAX) + '</div>' +
      '<div class="row"><span>' + cap(RIVAL) + ' move on you</span>' + clock(S.rival, S.rivalMax) + '</div>' +
      '<div class="row"><span>Turf</span><span class="small">' + turf() + ' / ' + TURF_WIN + ' districts to rule the city</span></div></div>');
  }
  function renderScoreList() {
    setHTML('#scorelist', S.scores.map(s => '<div class="card tight" data-dist="' + s.district + '"><div class="row"><span>◆ ' + esc(s.name) + '</span><span class="small">' + DIST[s.district].n + '</span></div><div class="small">tier ' + s.tier + ' · ' + s.payout + ' coin · ' + Math.max(0, s.expires - Math.floor(S.time)) + 'd left' + (s.intel ? ' · intel ' + s.intel : '') + (rivalTurf(s) ? ' · <span class="trauma">their turf</span>' : '') + '</div></div>').join('') || '<div class="small">No scores on offer. Wait for tips.</div>');
  }
  function renderLog() { setHTML('#log', S.log.slice(0, 30).map(l => '<div>' + esc(l) + '</div>').join('')); }
  function render() { renderStats(); renderCrew(); renderMap(); renderRunning(); renderDistrict(); renderThreats(); renderScoreList(); }

  // ---- input (pointerdown, so re-renders between press and release can't eat clicks)
  document.body.addEventListener('pointerdown', e => {
    if (e.button !== 0 || modalOpen()) return;
    const t = e.target.closest('[data-member],[data-act],[data-plan],[data-scout],[data-dist],[data-speed]');
    if (!t || (S.over && !t.dataset.speed)) return;
    if (t.dataset.member) { const id = +t.dataset.member; selected = selected === id ? null : id; }
    else if (t.dataset.act) {
      const m = member(selected), key = t.dataset.act;
      if (canStart(m, key, focus)) { startAct(m, key, focus); log(m.name + (key === 'move' ? ' heads for ' : ' — ' + ACTS[key].n + ' in ') + DIST[focus].n + '.'); selected = null; }
    }
    else if (t.dataset.scout) { const m = member(selected), s = score(+t.dataset.scout); if (m && !m.busy && s) { startAct(m, 'scout', s.district, s.id); log(m.name + ' goes to scout ' + s.name + '.'); selected = null; } }
    else if (t.dataset.plan) { openPlan(+t.dataset.plan); }
    else if (t.dataset.dist) { focus = t.dataset.dist; }
    else if (t.dataset.speed) { speed = +t.dataset.speed; document.querySelectorAll('.spd').forEach(b => b.classList.toggle('on', b === t)); }
    render();
  });
  $('#btnPause').onclick = () => setPaused(!paused);
  $('#btnHelp').onclick = () => { setPaused(true); help(); };
  $('#btnNew').onclick = () => { if (S.over || confirm('Abandon this run and start a new one?')) { try { localStorage.removeItem('scoundrels.save.v2'); } catch (e) {} newRun(); selected = null; focus = LAIR; setPaused(true); closeModal(); render(); renderLog(); } };
  document.addEventListener('keydown', e => { if (e.code === 'Space' && !modalOpen()) { e.preventDefault(); setPaused(!paused); } });

  function help() {
    openModal('<h3>How it works</h3>' +
      '<p>You run a crew of scoundrels in a haunted city. <b>Time passes</b> while unpaused (Space). Select a scoundrel (card or map token), click a district, then pick what to do there. Travelling takes time, so where your people are matters.</p>' +
      '<p><b>Districts</b> each offer different things: a physicker in Gildmoor, the Watch house in the Magistry, a black market in Gutterlights. You can lie low and hustle on your own turf.</p>' +
      '<p><b>Scores</b> (◆) are heists. Crew must be in the district or next door to join. Pick a plan, then watch it unfold. Roll d6s equal to the action rating and keep the highest: 6 is a success, 4–5 a success at a cost, 1–3 trouble. Step in at key moments: <b>push</b>, <b>flashback</b>, <b>resist</b>, or <b>abort</b>. A successful score in unclaimed ground makes it your turf; in rival ground it breaks their hold.</p>' +
      '<p><b>Stress</b> at 9 means trauma. Four traumas and they retire. <b>Harm</b> 4 is death. <b>Heat</b> raises your wanted level — at 4 the Watch cracks down and the run ends. Local heat makes scores in that district harder. ' + cap(RIVAL) + ' expand when their clock fills. Upkeep is due every 7 days; turf pays income.</p>' +
      '<p>Hold <b>' + TURF_WIN + ' districts</b> to rule the city.</p><button id="close">Got it</button>');
    $('#close').onclick = closeModal;
  }

  function openPlan(sid) {
    const s = score(sid); if (!s) return;
    setPaused(true); focus = s.district;
    let plan = s.intel ? s.weak : 'stealth'; const chosen = new Set();
    const draw = () => {
      const acts = [...new Set(OBSTACLES[plan].flatMap(o => o.a))];
      const heat = S.dist[s.district].heat >= 3;
      openModal('<h3>' + esc(s.name) + '</h3><div class="small">' + DIST[s.district].n + ' · tier ' + s.tier + ' · ' + s.payout + ' coin · +' + s.rep + ' rep · ' + s.heat + ' heat · intel ' + s.intel + (s.intel ? ' · weak to ' + PLANS[s.weak].n : '') + (rivalTurf(s) ? ' · ' + RIVAL + ' turf' : '') + '</div>' +
        '<div class="plans">' + Object.entries(PLANS).map(([k, p]) => '<button data-p="' + k + '" class="' + (k === plan ? 'on' : '') + '" title="' + p.hint + '">' + p.n + '</button>').join('') + '</div>' +
        '<div class="small">' + PLANS[plan].hint + ' · ' + Math.min(4, 2 + s.tier) + ' obstacles · crew must be in ' + DIST[s.district].n + ' or next door</div>' +
        '<div class="pick">' + S.crew.map(m => {
          const ok = canJoin(m, s);
          const why = m.busy ? 'busy' : m.harm >= 3 ? 'laid up' : 'too far — in ' + DIST[m.loc].n;
          const best = acts.map(a => ({ a, d: diceFor(m, a) })).filter(x => x.d > 0).sort((x, y) => y.d - x.d).slice(0, 3).map(x => cap(x.a) + ' ' + x.d + 'd').join(', ') || 'no useful skills';
          return '<label class="' + (ok ? '' : 'dis') + '"><input type="checkbox" data-c="' + m.id + '" ' + (chosen.has(m.id) ? 'checked' : '') + ' ' + (ok ? '' : 'disabled') + '> <b>' + esc(m.name) + '</b> <span class="pb">' + m.pb + '</span> <span class="small">' + best + ' · stress ' + m.stress + (m.harm ? ' · ' + HARM[m.harm] : '') + (ok ? '' : ' · ' + why) + '</span></label>';
        }).join('') + '</div>' +
        '<p>Engagement roll: <b>' + Math.max(0, engagementDice(s, plan)) + 'd</b> <span class="small">(1 + intel ' + Math.min(2, s.intel) + (plan === s.weak && s.intel ? ' + weakness 1' : '') + (s.tier >= 2 ? ' − 1 hard target' : '') + (heat ? ' − 1 local heat' : '') + ')</span> · Gear for flashbacks: ' + S.gear + '</p>' +
        '<button id="go" ' + (chosen.size ? '' : 'disabled') + '>Launch the score</button> <button id="cancel">Not yet</button>');
      box.querySelectorAll('[data-p]').forEach(b => (b.onclick = () => { plan = b.dataset.p; draw(); }));
      box.querySelectorAll('[data-c]').forEach(c => (c.onchange = () => { c.checked ? chosen.add(+c.dataset.c) : chosen.delete(+c.dataset.c); if (chosen.size > 4) chosen.delete(+c.dataset.c); draw(); }));
      $('#cancel').onclick = closeModal;
      $('#go').onclick = () => startHeist(sid, plan, [...chosen]);
    };
    draw();
  }

  // ---- heist view
  let chooseResolve = null;
  ui.wait = () => new Promise(r => setTimeout(r, fast ? 120 : 850));
  ui.choose = (q, opts) => new Promise(res => {
    const p = $('#prompt'); if (!p) return res(opts[opts.length - 1].k);
    p.innerHTML = '<div class="q">' + q + '</div>' + opts.map(o => '<button data-k="' + o.k + '">' + o.t + '</button>').join('');
    chooseResolve = k => { p.innerHTML = ''; chooseResolve = null; res(k); };
    p.querySelectorAll('[data-k]').forEach(b => (b.onclick = () => chooseResolve(b.dataset.k)));
  });
  ui.heistUpdate = () => {
    if (!H || !$('#hside')) return;
    $('#hside').innerHTML = '<div>Position: <b class="pos-' + POS[H.pos] + '">' + POS[H.pos] + '</b></div>' +
      '<div class="row"><span>Alarm</span>' + clock(H.alarm, H.alarmMax) + '</div>' +
      '<div class="small">Flashbacks left: ' + H.flashbacks + ' · Gear: ' + S.gear + '</div><h2>Obstacles</h2>' +
      H.obstacles.map((o, i) => '<div class="obs ' + (o.done ? 'done' : i === H.cur ? 'cur' : '') + '">' + o.n + '</div>').join('') +
      '<h2>Crew</h2>' + H.crew.map(m => '<div class="small"><b>' + first(m) + '</b> ' + pips(m.stress, STRESS_MAX) + ' <span class="harm' + Math.min(3, m.harm) + '">' + (HARM[m.harm] || '') + '</span>' + (m.out ? ' <span class="trauma">out</span>' : '') + '</div>').join('');
    const hl = $('#hlog'); hl.innerHTML = H.lines.map(l => '<div class="' + (l.cls || '') + '">' + l.t + '</div>').join(''); hl.scrollTop = hl.scrollHeight;
  };
  async function startHeist(sid, plan, ids) {
    fast = false;
    openModal('<h3>' + esc(score(sid).name) + '</h3><div class="heist"><div id="hside"></div><div><div id="hlog"></div><div id="prompt"></div>' +
      '<div class="row" style="margin-top:8px"><span><button id="abort">Abort the score</button> <button id="fast">Fast</button></span></div></div></div>');
    $('#abort').onclick = () => { if (H) { H.aborted = true; if (chooseResolve) chooseResolve('accept'); } };
    $('#fast').onclick = e => { fast = !fast; e.target.classList.toggle('on', fast); };
    const sum = await runHeist(sid, plan, ids);
    ui.heistUpdate();
    $('#prompt').innerHTML = '<div class="q">' + sum.text + '</div><div>+' + sum.coin + ' coin · +' + sum.rep + ' rep · +' + sum.heat + ' heat' +
      (sum.dead.length ? ' · <span class="trauma">Lost: ' + sum.dead.join(', ') + '</span>' : '') + (sum.ups.length ? '<br>' + sum.ups.join('<br>') : '') + '</div>' +
      '<button id="back">Back to the city</button>';
    $('#abort').disabled = true;
    $('#back').onclick = () => { H = null; closeModal(); render(); renderLog(); if (S.over) ui.gameOver(); };
  }

  ui.gameOver = () => {
    if (H) return; // shown after the heist summary
    setPaused(true);
    const words = { win: 'Your crew rules the city. Every fence, every watchman, every gang answers to you.', crackdown: 'The Watch kicks in your door. The crew is scattered, hanged or hauled away.', nocrew: 'No one is left. The cellar is cold and the city forgets your names.' };
    const hist = loadHistory();
    openModal('<h3>' + (S.over === 'win' ? 'Victory' : 'The end of the crew') + '</h3><p>' + words[S.over] + '</p>' +
      '<p>' + Math.floor(S.time) + ' days · ' + S.scoresDone + ' scores · ' + turf() + ' districts · ' + S.rep + ' rep</p>' +
      (S.fallen.length ? '<p class="small">Remembered: ' + S.fallen.map(f => esc(f.name) + ', ' + f.pb + ' (' + f.why + ')').join('; ') + '</p>' : '') +
      '<h2>Past runs</h2><div class="small">' + hist.map(h => h.why + ' — day ' + h.days + ', ' + h.rep + ' rep, ' + h.scores + ' scores').join('<br>') + '</div>' +
      '<p><button id="again">New run</button></p>');
    $('#again').onclick = () => { newRun(); selected = null; focus = LAIR; closeModal(); render(); renderLog(); };
  };

  // ---- loop
  let last = performance.now(), acc = 0;
  function frame(now) {
    const dt = Math.min(250, now - last); last = now;
    if (!paused && !S.over && !S.inHeist && !modalOpen()) advance((dt * speed) / DAY_MS);
    acc += dt; if (acc > 120) { acc = 0; render(); }
    requestAnimationFrame(frame);
  }
  if (!load() || !S.dist) { newRun(); help(); }
  render(); renderLog();
  requestAnimationFrame(frame);
}

if (typeof module !== 'undefined') module.exports = { get S() { return S; }, newRun, advance, runHeist, startAct, canStart, ACTS, PLANS, ui, engagementDice, DIST, canJoin, hops, turf };
