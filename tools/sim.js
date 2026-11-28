// Balance simulator: plays whole runs with a simple bot and reports how they end.
//   node tools/sim.js            300 runs each with the careful bot and the random bot
//   node tools/sim.js 1000       more runs
// The careful bot defends every threat and rests whoever went on a job, so it wins
// more often than a person will. Use it to compare versions, not as a target.
global.localStorage = { getItem() { return null; }, setItem() {}, removeItem() {} };
const G = require('../game.js');
const pick = a => a[Math.floor(Math.random() * a.length)];
let SMART = true, PLAN = 'smart';
// how good the crew is at a plan: the best dice each role gets from whoever autoAssign puts there
const crewFit = (plan, ids) => { const a = G.autoAssign(plan, ids), P = G.PLANS[plan]; return P.roles.reduce((s, r, i) => { const m = G.S.crew.find(c => c.id === a[i]); return s + (m ? Math.max(...r.a.map(x => m.actions[x] || 0)) : -1); }, 0); };
// smart: weighs the target's defences against the crew; spam: always the plan the crew is best at; weak: the old bot, the job's weakness
const choosePlan = (j, ids) => {
  const plans = Object.keys(G.PLANS);
  if (!SMART) return plans[Math.floor(Math.random() * plans.length)];
  if (PLAN === 'weak') return j.weak;
  const score = p => crewFit(p, ids) + (PLAN === 'smart' ? 2 * G.approachNet(j, p) : 0);
  return plans.slice().sort((a, b) => score(b) - score(a))[0];
};

async function oneRun() {
  G.newRun(); const S=()=>G.S; let guard=0, wars=0, framed=0;
  while(!S().over && guard++<200){
    const s=S();
    if ((s.offers.length || Object.keys(G.claims()).length) && Math.random()<0.85){
      const score = j => (G.S.coin<4 && j.type==='rob' ? 5 : 0) + (j.client ? G.S.fac[j.client].status*0.5 : 0) - G.S.fac[j.victim].status * 0.5 + (j.type==='seize' && G.S.coin>=4 ? 4 : 0) - (j.type==='frame'?1:0) + (j.type==='sabotage' && G.S.fac[j.victim].goal && G.S.fac[j.victim].goal.victim==='you' ? 4 : 0) - j.tier*0.5;
      let j = !s.offers.length ? null : SMART ? s.offers.slice().sort((a,b)=>score(b)-score(a))[0] : pick(s.offers); if (j && j.type==='frame') framed++;
      const cl = Object.entries(G.claims()).filter(([id,c])=>G.S.loc[id].owner!=='you').sort((a,b)=>b[1].clock-a[1].clock)[0];
      if (cl && (SMART ? s.coin>=2 || !s.offers.some(o=>o.type==='rob') : Math.random()<0.5)) { const own = s.offers.find(o=>o.target===cl[0]); j = own || G.makeJob('seize', cl[0], null); }
      const ids = G.hands().filter(m=>m.harm<3).slice(0,3).map(m=>m.id);
      if (ids.length && j) await G.runHeist(j, choosePlan(j, ids), ids);
    }
    if (s.over) break;
    const e = G.entanglement(); if (e.resolve) e.resolve(Math.random()<0.5?'pay':'refuse');
    if (s.over) break;
    const ce = G.crewEvent(); if (ce) { const ok = ce.choice.filter(c => !c.dis); G.resolveCrewEvent(ce, pick(ok).k); }
    while ((s.promos || []).length) { const m = s.crew.find(c => c.id === s.promos[0]); if (!m) { s.promos.shift(); continue; } G.promote(m.id, pick(Object.keys(G.ABILITIES[m.pb]))); }
    if (s.over) break;
    s.phase='downtime';
    // sensible downtime: rest the spent, then cover the important activities once each
    const free = [];
    for (const m of s.crew) {
      const slots = m.isYou ? [String(m.id), 'b'+m.id] : [String(m.id)];
      for (const key of slots) {
        if (m.spent || m.harm>=3) { s.dt[key] = m.harm>=1 && G.dtOK(m,'recover') && key===String(m.id) ? {k:'recover'} : G.dtOK(m,'vice') ? {k:'vice'} : null; if (!s.dt[key]) delete s.dt[key]; continue; }
        if (m.stress>=6 && G.dtOK(m,'vice') && key===String(m.id)) { s.dt[key]={k:'vice'}; continue; }
        if (m.harm>=2 && G.dtOK(m,'recover') && key===String(m.id)) { s.dt[key]={k:'recover'}; continue; }
        free.push([m,key]);
      }
    }
    const wants = [];
    for (const t of G.threats().sort((a,b)=>b.g.clock-a.g.clock)) if (t.g.clock>=2) wants.push({k:'defend', f:t.loc});
    if (s.heat>=3) wants.push({k:'lielow'});
    if (SMART) { const enemy = G.players().filter(f=>s.fac[f].status<=-2).sort((a,b)=>s.fac[a].status-s.fac[b].status)[0]; if (enemy) wants.push({k:'court',f:enemy}); }
    if (s.heat>=4 || s.wanted>=2) wants.push({k:'court',f:'watch'});
    if (G.hands().length < (SMART ? 5 : 4)) wants.push({k:'recruit'});
    wants.push({k:'info'},{k:'hustle'},{k:'acquire'},{k:'court',f:pick(G.players())},{k:'train'});
    for (const w of wants) { const i = free.findIndex(sl => G.dtOK(sl[0], w.k)); if (i < 0) continue; const [m, key] = free.splice(i, 1)[0]; s.dt[key] = w; }
    { const ks = Object.keys(G.UPGRADES).sort((a, b) => G.UPGRADES[a].coin - G.UPGRADES[b].coin); for (const k of SMART ? ks : [pick(ks)]) if (!G.hasUp(k) && s.coin - G.UPGRADES[k].coin >= G.upkeep()) G.buyUpgrade(k); }
    G.runDowntime(); if (s.candidates) G.joinRecruit(0); if (s.over) break;
    G.factionTurn(); if (s.over) break;
    G.newCycle();
  }
  const s=S(); return {over:s.over||'timeout', cycles:s.cycle, turf:G.turf(), alive:G.players().length, framed, seized:(s.stats||{}).seized||0, lost:(s.stats||{}).lost||0, heatAtEnd:s.wanted};
}

async function simulate(runs = 300, smart = true) {
  SMART = smart;
  const res = []; for (let i = 0; i < runs; i++) res.push(await oneRun());
  const by = {}; res.forEach(r => (by[r.over] = (by[r.over] || 0) + 1));
  const avg = k => +(res.reduce((a, r) => a + r[k], 0) / res.length).toFixed(1);
  return { runs, by, cycles: avg('cycles'), turf: avg('turf'), seized: avg('seized'), lostToFactions: avg('lost'), results: res };
}
module.exports = { simulate, setPlan: p => (PLAN = p) };

if (require.main === module) {
  (async () => {
    const n = +process.argv[2] || 300;
    for (const [label, smart] of [['careful bot', true], ['random bot', false]]) {
      const r = await simulate(n, smart);
      const pct = k => Math.round(((r.by[k] || 0) / n) * 100) + '%';
      console.log(label.padEnd(12), 'wins', pct('win').padStart(4), '· lair lost', pct('lair').padStart(4), '· Watch', pct('crackdown').padStart(4), '· other', String(Math.round(((n - (r.by.win || 0) - (r.by.lair || 0) - (r.by.crackdown || 0)) / n) * 100) + '%').padStart(4),
        '·', r.cycles, 'cycles ·', r.seized, 'places taken,', r.lostToFactions, 'lost back');
    }
  })().catch(e => { console.error(e.stack); process.exit(1); });
}
