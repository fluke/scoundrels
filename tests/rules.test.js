// Rules tests: run with  npm test  (no dependencies, Node 20+).
global.localStorage = { getItem() { return null; }, setItem() {}, removeItem() {} };
const test = require('node:test');
const assert = require('node:assert/strict');
const G = require('../game.js');

// make every die come up v while fn runs
function withDice(v, fn) {
  const real = Math.random;
  Math.random = () => (v - 1) / 6 + 0.01;
  try { return fn(); } finally { Math.random = real; }
}
const fresh = () => { G.newRun({ classic: true }); return G.S; };
const placeOf = pred => Object.keys(G.LOCS).find(id => G.LOCS[id].kind !== 'lair' && pred(G.owner(id)));
const tier = f => ({ watch: 3, varrow: 3, guild: 2, lanterns: 2, choir: 1, kings: 1 })[f];

test('a new run: the Spider, three crew, one lair', () => {
  const S = fresh();
  assert.ok(G.spider());
  assert.equal(G.hands().length, 3);
  assert.equal(G.owner(G.lairId()), 'you');
  assert.equal(G.turf(), 1);
  assert.equal(S.offers.length, 3);
});

test('heat overflows into the wanted level', () => {
  const S = fresh();
  G.addHeat(G.HEAT_MAX + 2);
  assert.equal(S.wanted, 1);
  assert.equal(S.heat, 2);
});

test('from wanted 3 the Watch raids one of your places each time it rises', () => {
  const S = fresh();
  const id = placeOf(o => o !== 'you' && o !== 'watch');
  S.loc[id].owner = 'you';
  S.wanted = 1; G.addHeat(G.HEAT_MAX);
  assert.equal(G.owner(id), 'you', 'no raid at wanted 2');
  G.addHeat(G.HEAT_MAX);
  assert.equal(S.wanted, 3);
  assert.equal(G.owner(id), 'watch', 'raided at wanted 3');
  assert.equal(G.owner(G.lairId()), 'you', 'the lair is never raided');
});

test('wanted 4 puts your lair under siege, and cooling down lifts it', () => {
  const S = fresh();
  S.wanted = 3; G.addHeat(G.HEAT_MAX);
  assert.equal(S.wanted, G.WANTED_MAX);
  assert.ok(S.siege && S.siege.target === G.lairId());
  assert.equal(S.over, undefined === S.over ? undefined : S.over, 'the run goes on');
  assert.ok(!S.over);
  G.addHeat(-1);
  assert.equal(S.wanted, 3);
  assert.equal(S.siege, null);
});

test('a clean seize takes a weak faction\'s place in one job, and they move to take it back', () => {
  fresh();
  const id = placeOf(o => tier(o) === 1);
  const victim = G.owner(id);
  const j = G.makeJob('seize', id, null); j.ticks = 4;
  G.applyJob(j, 'success', false);
  assert.equal(G.owner(id), 'you');
  const g = G.S.fac[victim].goal;
  assert.ok(g && g.target === id && g.victim === 'you' && g.retake);
});

test('a great house\'s place takes more than one job', () => {
  fresh();
  const id = placeOf(o => o === 'varrow');
  assert.equal(G.claimMax(id), 6);
  const j = G.makeJob('seize', id, null); j.ticks = 4;
  G.applyJob(j, 'success', false);
  assert.equal(G.owner(id), 'varrow');
  assert.equal(G.claims()[id].clock, 4);
  const j2 = G.makeJob('seize', id, null); j2.ticks = 3;
  G.applyJob(j2, 'success', true);
  assert.equal(G.owner(id), 'you');
});

test('owners shore up your claim only in cycles you didn\'t hit it', () => {
  const S = fresh();
  const id = placeOf(o => tier(o) === 2);
  G.players().forEach(f => (S.fac[f].goal = null));
  S.claims = { [id]: { clock: 3, max: 6, hit: S.cycle } };
  G.factionTurn();
  assert.equal(G.claims()[id].clock, 3, 'hit this cycle: untouched');
  G.claims()[id].hit = S.cycle - 1;
  G.factionTurn();
  assert.equal(G.claims()[id].clock, 2, 'missed a cycle: shored up by 1');
});

test('defending pushes a faction\'s clock back', () => {
  const S = fresh();
  const m = G.hands()[0];
  S.fac.kings.goal = { target: G.lairId(), victim: 'you', clock: 5, max: 8 };
  assert.ok(G.threats().some(t => t.f === 'kings'));
  assert.ok(G.dtOK(m, 'defend'));
  assert.ok(!G.dtOK(G.spider(), 'defend'), 'the Spider doesn\'t fight');
  S.dt = { [m.id]: { k: 'defend', f: G.lairId() } };
  withDice(6, () => G.runDowntime());
  assert.equal(S.fac.kings.goal.clock, 3);
});

test('money-making downtime happens once per cycle, however many people you put on it', () => {
  const S = fresh();
  const [a, b] = G.hands();
  S.coin = 0;
  S.dt = { [a.id]: { k: 'hustle' }, [b.id]: { k: 'hustle' } };
  assert.ok(G.dtTaken('hustle', null, String(b.id)), 'the menu shows it as taken');
  withDice(6, () => G.runDowntime());
  assert.equal(S.coin, 3);
});

test('recruiting is a 6-clock filled in downtime; someone joins when it fills', () => {
  const S = fresh();
  const m = G.hands()[0], before = S.crew.length;
  S.dt = { [m.id]: { k: 'recruit' } };
  withDice(5, () => G.runDowntime());
  assert.equal(S.recruitClock, 2);
  S.dt = { [m.id]: { k: 'recruit' } };
  withDice(6, () => G.runDowntime());
  assert.equal(S.recruitClock, 5);
  assert.equal(S.crew.length, before);
  S.dt = { [m.id]: { k: 'recruit' } };
  withDice(2, () => G.runDowntime());
  assert.equal(S.recruitClock, 0);
  // you choose from the playbooks you don't have yet
  const have = S.crew.map(c => c.pb);
  assert.deepEqual(S.candidates.map(c => c.pb).sort(), G.freePlaybooks().sort());
  assert.ok(S.candidates.every(c => !have.includes(c.pb)));
  const pb = S.candidates[0].pb;
  G.joinRecruit(0);
  assert.equal(S.crew.length, before + 1, 'someone joins at 6/6');
  assert.equal(S.crew.filter(c => c.pb === pb).length, 1);
});

test('plans are weighed against the owner and the place, and the owner learns', () => {
  const S = fresh();
  // the Gutter Kings' tavern: they're ready for assault, soft against stealth; a tavern favours social, not stealth
  const J = G.makeJob('rob', 'rooksend.1', null);
  assert.equal(G.approachNet(J, 'assault'), -1);
  assert.equal(G.approachNet(J, 'stealth'), 0);
  assert.equal(G.approachNet(J, 'social'), 1);
  // used against them this cycle: next cycle they've half-learned it
  S.fac.kings.seen = { social: 2 };
  G.newCycle();
  assert.equal(G.approachNet(J, 'social'), 0);
});

test('coin over the purse is lost at the end of the cycle; lair upgrades cost coin and rep', () => {
  const S = fresh();
  S.coin = 30; S.rep = 0;
  G.newCycle();
  assert.equal(S.coin, G.purse());
  assert.equal(G.buyUpgrade('vault'), false, 'needs rep too');
  S.rep = 10;
  assert.equal(G.buyUpgrade('vault'), true);
  assert.equal(G.purse(), 20);
  assert.equal(S.coin, 10 - G.UPGRADES.vault.coin);
});

test('every crew member has a history', () => {
  fresh();
  for (const m of G.S.crew) { const b = G.bio(m); assert.ok(b.past && b.from && b.look && b.want); }
});

test('every class has something to say in each situation, and a face', () => {
  fresh();
  for (const pb of ['Cutter', 'Hound', 'Leech', 'Lurk', 'Slide', 'Whisper'])
    for (const k of ['start', 'good', 'bad', 'hurt', 'strain', 'broke', 'vice', 'join']) assert.ok(G.BARKS[pb][k].length, pb + ' ' + k);
  for (const m of G.S.crew) assert.match(G.portrait(m, 50), /^<svg/);
});

test('a normal run shuffles the city outside Rook\'s End', () => {
  const seen = new Set();
  for (let i = 0; i < 6; i++) { G.newRun(); seen.add(JSON.stringify(Object.fromEntries(Object.entries(G.S.loc).map(([k, v]) => [k, v.owner])))); assert.equal(G.S.loc['rooksend.0'].owner, 'you'); }
  assert.ok(seen.size > 1);
});

test('legacy: notoriety at the end, perks at the start, a veteran carries on', () => {
  const store = {}; global.localStorage = { getItem: k => store[k] ?? null, setItem: (k, v) => (store[k] = v), removeItem: k => delete store[k] };
  try {
    G.newRun({ mod: 'lean' });
    assert.equal(G.S.coin, 0, 'lean times: no coin');
    // keep a survivor for the next run
    const vet = G.hands()[0], best = Math.max(...Object.values(vet.actions));
    G.keepVeteran(vet.id);
    const v = G.loadLegacy().veteran;
    assert.ok(v.traits.includes('Veteran'));
    assert.equal(Math.max(...Object.values(v.actions)), Math.min(4, best + 1));
    const l = G.loadLegacy(); l.notoriety = 10; G.saveLegacy(l);
    assert.equal(G.buyPerk('coin'), true);
    G.newRun();
    assert.ok(G.S.crew.some(m => m.name === vet.name && m.traits.includes('Veteran')), 'the veteran is back');
    assert.equal(new Set(G.S.crew.map(m => m.pb)).size, G.S.crew.length, 'still one of each playbook');
    assert.equal(G.S.coin, 7, 'the stash');
    assert.equal(G.loadLegacy().veteran, null, 'only once');
  } finally { global.localStorage = { getItem() { return null; }, setItem() {}, removeItem() {} }; }
});

test('quirks change the dice', () => {
  fresh();
  const m = G.hands()[0]; m.traits = []; m.actions.sway = 1; m.actions.prowl = 2; m.harm = 0; m.traumas = [];
  assert.equal(G.diceFor(m, 'sway'), 1);
  m.traits = ['Silver-tongued', 'Clumsy'];
  assert.equal(G.diceFor(m, 'sway'), 2);
  assert.equal(G.diceFor(m, 'prowl'), 1);
  assert.equal(G.gainQuirk(m, ['Brawler']), 'Brawler');
  assert.equal(G.gainQuirk(m, ['Jumpy']), null, 'three quirks at most');
});

test('the crew bring you problems, and every answer works', () => {
  for (let i = 0; i < 400; i++) {
    const S = fresh(); S.cycle = 5; S.coin = i % 7;
    G.hands().forEach(m => { m.stress = i % 8; m.wins = i % 4; if (i % 3 === 0) m.lastFoe = 'lanterns'; });
    S.fac.choir.status = -2;
    const e = G.crewEvent(true);
    assert.ok(e && e.t && e.choice.length >= 2);
    const c = e.choice[i % e.choice.length];
    const t = G.resolveCrewEvent(e, c.k);
    assert.equal(typeof t, 'string');
    assert.ok(S.coin >= 0, 'never spends coin you don\'t have: ' + e.t + ' / ' + c.k);
  }
});

test('enough good scores make someone Notorious, once', async () => {
  const S = fresh();
  const m = G.hands()[0]; m.wins = G.PROMO_AT - 1;
  S.coin = 0;
  const j = G.makeJob('rob', S.offers[0].target, null);
  const assign = G.autoAssign('stealth', [m.id]);
  const real = Math.random; Math.random = () => 0.99;
  try { await G.runHeist(j, 'stealth', assign); } finally { Math.random = real; }
  assert.deepEqual(S.promos, [m.id]);
  const k = Object.keys(G.ABILITIES[m.pb])[0];
  assert.equal(G.promote(m.id, k), true);
  assert.ok(m.traits.includes(k));
  assert.equal(G.promote(m.id, Object.keys(G.ABILITIES[m.pb])[1]), false);
});

test('losing a partner hurts, and leaves a grudge', () => {
  fresh();
  const [a, b] = G.hands(); b.traits = []; b.stress = 0;
  G.makePartners(a, b);
  a.lastFoe = 'lanterns'; a.harm = 4;
  G.checkDeaths();
  assert.equal(b.bond, null);
  assert.equal(b.stress, 3);
  assert.ok(b.traits.includes('Grudge') && b.grudge === 'lanterns');
});

test('crew back from a job can only rest', () => {
  fresh();
  const m = G.hands()[0];
  m.spent = true; m.stress = 3;
  assert.ok(!G.dtOK(m, 'hustle'));
  assert.ok(!G.dtOK(m, 'defend'));
  assert.ok(G.dtOK(m, 'vice'));
});

test('roles: one person per role, and the Spider never goes', () => {
  fresh();
  for (const plan of Object.keys(G.PLANS)) {
    const a = G.autoAssign(plan, G.S.crew.map(m => m.id));
    const ids = Object.values(a).filter(Boolean);
    assert.equal(new Set(ids).size, ids.length, plan + ': nobody holds two roles');
    assert.ok(!ids.includes(G.spider().id), plan + ': the Spider stays home');
  }
});

test('a heist runs to an outcome and the crew who went are spent', async () => {
  fresh();
  const j = G.S.offers[0];
  const assign = G.autoAssign('stealth', G.hands().map(m => m.id));
  const sum = await G.runHeist(j, 'stealth', assign);
  assert.ok(['success', 'blown', 'routed', 'abort'].includes(sum.outcome));
  const went = Object.values(assign).filter(Boolean);
  G.S.crew.filter(m => went.includes(m.id)).forEach(m => assert.ok(m.spent, m.name + ' is spent'));
});

test('whole runs finish, with either bot, in a sensible number of cycles', async () => {
  const { simulate } = require('../tools/sim.js');
  for (const smart of [true, false]) {
    const r = await simulate(40, smart);
    const ended = r.results.filter(x => ['win', 'lair', 'crackdown', 'nocrew', 'spider'].includes(x.over)).length;
    assert.ok(ended >= 38, (smart ? 'careful' : 'random') + ' bot: runs should end (' + JSON.stringify(r.by) + ')');
    assert.ok(r.cycles < 45, 'runs should be short, got ' + r.cycles + ' cycles');
  }
});
