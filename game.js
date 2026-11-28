'use strict';
/* Scoundrels — a roguelite crew simulator built on Blades in the Dark style rules.
   Logic first, UI at the bottom. Runs from file:// with no build step. */

// ================= Rules data =================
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
// each vice has a price and a habit of going wrong, like any good vice
const VICE_INFO = {
  Faith:      { at: 'the Chapel of Ash',       cost: 1, d: '1 coin. Sometimes finds a sign (+1 intel); sometimes prays through the night and misses the next cycle.' },
  Gambling:   { at: 'the Pit Fights',          cost: 0, d: 'Free, but they might lose 2 coin, win 2, or owe the wrong people (+1 heat).' },
  Luxury:     { at: 'the Velvet Rooms',        cost: 2, d: '2 coin, clears 1 more stress. Sometimes buys something gaudy (−1 coin).' },
  Obligation: { at: 'their family',            cost: 1, d: '1 coin. Sometimes a favour comes back (+1 rep); sometimes family trouble keeps them away next cycle.' },
  Pleasure:   { at: 'the Smoke Den',           cost: 1, d: '1 coin. Sometimes makes a scene (+1 heat), or doesn\'t come home and misses the next cycle.' },
  Stupor:     { at: 'the Drowned Rat',         cost: 1, d: '1 coin. Often still in a haze, missing the next cycle.' },
  Weird:      { at: 'the Bone Orchard',        cost: 0, d: 'Free. Sometimes they see something (+1 intel); sometimes something follows them home (+2 stress).' },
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
  'Silver-tongued': '+1d to Sway and Consort',
  'Quick hands': '+1d to Finesse and Tinker',
  Brawler: '+1d to Skirmish',
  'Light-fingered': 'often pockets 1 extra coin from a good score',
  'Iron gut': 'vices clear 1 more stress',
  Loyal: 'helps a crewmate without taking stress',
  'Loose lips': 'often brings 1 extra heat home from a score',
  Squeamish: '+1 stress whenever someone on the job gets hurt',
  Jumpy: '−1d in a desperate position',
  Clumsy: '−1d to Prowl and Finesse',
  Spendthrift: 'vices cost 1 more coin',
  Veteran: 'survived a crew before: no penalty for working out of position',
};
const PASTS = ['a lamplighter', 'a dockhand', 'a disgraced Watch sergeant', 'a chapel orphan', 'a foundry stoker', 'an eel-farmer\'s child', 'a failed law clerk', 'a pit fighter', 'a cardsharp', 'a chandler\'s apprentice', 'an army deserter', 'a gravedigger', 'a pickpocket since six', 'a ruined gentleman', 'a canal smuggler', 'a physick\'s assistant', 'a bell-ringer', 'a debt collector'];
const LOOKS = ['scarred knuckles', 'a coat far too good for them', 'one clouded eye', 'ink-stained fingers', 'a quiet, unsettling smile', 'burn-marked hands', 'a soft voice in a hard face', 'a notched ear', 'silver rings on every finger', 'a limp they never explain', 'the smell of tallow', 'a habit of chewing liquorice root', 'hair the colour of ash', 'a laugh like a dropped tray'];
const WANTS = ['wants to buy back their mother\'s house', 'owes House Varrow a debt they won\'t talk about', 'swears they saw something alive in the Lagoon', 'keeps a ledger of every slight', 'is saving for passage out of the city', 'hates the Watch with a cold, quiet hate', 'collects keys to doors they\'ll never open', 'is looking for a sister who vanished in Gallowgate', 'wants their name on a building one day', 'won\'t work on bell-days', 'still sends money to an old teacher', 'thinks the Choir took their brother'];
// what each class says, and when: going in, a great roll, a failure, getting hurt, under strain, breaking, indulging, joining
const BARKS = {
  Cutter: {
    start: ['"Let\'s get this over with."', '"Point me at it."', '"Anyone gets in the way, that\'s their problem."'],
    good: ['"Next."', '"That\'s one."', '"Stay down."', '"Too easy."'],
    bad: ['"Bit more of a fight than I wanted."', '"He hits back. Noted."', '"Fine. Harder, then."'],
    hurt: ['"Bleeding\'s just a feeling."', '"I\'ve had worse. Last week."', '"Keep moving, I\'ll catch up."'],
    strain: ['"My hands won\'t stop shaking."', '"I\'m going to break something. Maybe someone."'],
    broke: ['"I\'m done. I\'m done with all of it."'],
    vice: ['"Pour. Don\'t talk."'],
    join: ['"You need someone hurt? I\'m listening."'] },
  Hound: {
    start: ['"Wind\'s right. Let\'s go."', '"I\'ll be on the roof."', '"Count of three. Or don\'t count."'],
    good: ['"Saw them before they saw me."', '"Clean shot."', '"Trail\'s warm."', '"Got him."'],
    bad: ['"Lost them in the fog."', '"Wind took it."', '"Damn. Moved at the last second."'],
    hurt: ['"Winged me. Lucky shot."', '"I can still aim. Mostly."'],
    strain: ['"Everyone\'s watching me. I can feel it."', '"Too many windows."'],
    broke: ['"I can\'t see straight any more."'],
    vice: ['"Quiet. That\'s all I want."'],
    join: ['"I find things. People, mostly."'] },
  Leech: {
    start: ['"Nobody touch the blue one."', '"I brought extra. Just in case."', '"This should be educational."'],
    good: ['"Told you the mixture was right."', '"Pretty, isn\'t it?"', '"Science."'],
    bad: ['"That wasn\'t meant to smoke."', '"Step back. Further."', '"Interesting. Bad, but interesting."'],
    hurt: ['"Ah. That\'s an artery. Probably."', '"I can patch this. Hold the lamp."'],
    strain: ['"My notes are wrong. All of them."', '"I haven\'t slept. I don\'t need to."'],
    broke: ['"It all burns, in the end."'],
    vice: ['"Just a little something to steady the hands."'],
    join: ['"I can make anything open. Or explode."'] },
  Lurk: {
    start: ['"Never here."', '"See you inside."', '"Keep them talking. I\'ll do the rest."'],
    good: ['"Easy as breathing."', '"Window was open. Ish."', '"They\'ll never know."'],
    bad: ['"Floorboard. Of course."', '"Someone\'s awake."', '"Not my best work."'],
    hurt: ['"Caught on the glass. Keep quiet."', '"Don\'t look. It\'s fine."'],
    strain: ['"Every shadow\'s got someone in it."', '"I keep hearing footsteps."'],
    broke: ['"I can\'t go back in. I can\'t."'],
    vice: ['"Nobody asks questions in there."'],
    join: ['"Doors are suggestions."'] },
  Slide: {
    start: ['"Smile, everyone. We belong here."', '"Let me do the talking."', '"Wear the good coat."'],
    good: ['"They\'ll thank us later."', '"Trust me, darling."', '"And they paid for the privilege."'],
    bad: ['"They didn\'t buy it."', '"Smile. Keep walking."', '"Tough room."'],
    hurt: ['"Not the face. Never the face."', '"That was rude."'],
    strain: ['"Which name am I using tonight?"', '"I\'ve lied so much I forget the truth."'],
    broke: ['"Nobody believes me. Why would they?"'],
    vice: ['"Put it on my account. Someone\'s account."'],
    join: ['"I know everyone worth knowing. Now I know you."'] },
  Whisper: {
    start: ['"The dead are restless tonight."', '"Don\'t step on the chalk."', '"Something is waiting for us."'],
    good: ['"The dead agree."', '"It listened."', '"The veil is thin here."'],
    bad: ['"It\'s angry now."', '"Something followed me back."', '"That voice wasn\'t mine."'],
    hurt: ['"The cold is getting in."', '"I saw my own grave."'],
    strain: ['"They won\'t stop whispering."', '"I can see through the walls. I don\'t want to."'],
    broke: ['"Let them in. Let them all in."'],
    vice: ['"Something to drown out the voices."'],
    join: ['"The ghosts told me to find you."'] },
  Spider: {
    start: ['"As planned."', '"Everyone knows their part."'],
    good: ['"As planned."'], bad: ['"Adjust."'], hurt: ['"Noted."'], strain: ['"Hold it together."'], broke: ['"Not now. Not now."'],
    vice: ['"Just one. Then back to work."'], join: [''] },
};
const bark = (m, kind) => { const B = BARKS[m.pb] && BARKS[m.pb][kind]; return B && B.length ? pick(B).trim() || null : null; };
// a line in the heist log, from someone, with their face beside it
function hsay(m, kind) { if (typeof H === 'undefined' || !H) return; const b = bark(m, kind); if (!b) return; H.lines.push({ t: '<i>' + b + '</i>', cls: 'bark', who: m.id }); ui.heistUpdate(); }
const FROM = ['Saltquay', 'Gildmoor', 'Hollowmere', 'Rook\'s End', 'Lanternside', 'Gutterlights', 'Tallow Row', 'Cinderhill', 'Fenmarch', 'Gallowgate', 'the Spires', 'the Magistry'];
// a short history for anyone who doesn't have one (old saves too)
function bio(m) {
  if (!m.bio) m.bio = { past: pick(PASTS), from: pick(FROM), look: pick(LOOKS), want: pick(WANTS) };
  return m.bio;
}
const FIRST = ['Wren','Brask','Sil','Hollis','Mara','Tobin','Vex','Ilsa','Corrin','Jun','Edda','Pell','Ruck','Siv','Nell','Dace','Orla','Kett','Fenn','Lyra','Bram','Quint','Talia','Oskar'];
const LAST = ['Ashby','Coil','Dunmore','Grell','Hask','Marrow','Penhallow','Quill','Rook','Slate','Tarn','Vane','Crane','Mott','Fell','Harrow'];
// Each approach needs three people in three roles. Every obstacle on a job belongs to one of the roles.
const PLANS = {
  stealth: { n: 'Stealth', roles: [
    { n: 'Infiltrator', a: ['prowl', 'finesse'], obs: ['Get over the wall', 'Slip past the patrol', 'Climb to the high window'] },
    { n: 'Breaker', a: ['tinker', 'wreck', 'finesse'], obs: ['Pick the strongroom lock', 'Cut the alarm-bell wires', 'Crack the safe'] },
    { n: 'Lookout', a: ['survey', 'hunt', 'study'], obs: ['Time the guard rotation', 'Find the hidden safe', 'Spot the tripwire'] }] },
  assault: { n: 'Assault', extra: '+2 heat', roles: [
    { n: 'Muscle', a: ['skirmish', 'wreck'], obs: ['Break down the door', 'Put down the guards', 'Haul the loot out'] },
    { n: 'Shooter', a: ['hunt', 'skirmish'], obs: ['Cover the courtyard', 'Pick off the bell-ringer', 'Hold the stairs'] },
    { n: 'Leader', a: ['command', 'skirmish', 'sway'], obs: ['Cow the staff', 'Keep the crew moving', 'Call the retreat in time'] }] },
  deception: { n: 'Deception', roles: [
    { n: 'Face', a: ['sway', 'consort'], obs: ['Pass the doorman', 'Charm the steward', 'Talk your way out'] },
    { n: 'Hand', a: ['finesse', 'prowl'], obs: ['Lift the keys', 'Swap the ledger', 'Palm the seal'] },
    { n: 'Forger', a: ['study', 'tinker'], obs: ['Forge the invitation', 'Keep the cover story straight', 'Fake the manifest'] }] },
  occult: { n: 'Occult', roles: [
    { n: 'Medium', a: ['attune', 'command'], obs: ['Quiet the bound ghost', 'Bargain with the echo', 'Hold the spirit back'] },
    { n: 'Ward-breaker', a: ['tinker', 'attune'], obs: ['Break the ward-sigils', 'Open the sealed vault', 'Unpin the spirit-lock'] },
    { n: 'Scholar', a: ['study', 'survey'], obs: ['Read the old diagrams', 'Find the true name', 'Trace the binding'] }] },
  social: { n: 'Social', roles: [
    { n: 'Face', a: ['consort', 'sway'], obs: ['Win over the steward', 'Work the room', 'Smooth over suspicions'] },
    { n: 'Fixer', a: ['command', 'consort'], obs: ['Call in an old favour', 'Lean on the right clerk', 'Arrange the meeting'] },
    { n: 'Hand', a: ['finesse', 'sway'], obs: ['Arrange the switch', 'Plant the evidence', 'Slip the note'] }] },
};
Object.values(PLANS).forEach(P => (P.hint = P.roles.map(r => r.n + ' (' + r.a.map(a => a[0].toUpperCase() + a.slice(1)).join('/') + ')').join(' · ') + (P.extra ? ' · ' + P.extra : '')));
// how each faction guards what it holds: plans they're ready for (−1d) and the one they're soft against (+1d)
const DEFENCES = {
  varrow:   { strong: ['assault', 'social'],    weak: 'deception', why: 'house guards and old manners, but a new face in livery goes unchallenged' },
  guild:    { strong: ['stealth', 'deception'], weak: 'social',    why: 'good locks and double ledgers, but every clerk has a price' },
  lanterns: { strong: ['stealth', 'assault'],   weak: 'occult',    why: 'they know every back canal and fight dirty, but they\'re superstitious sailors' },
  choir:    { strong: ['occult', 'social'],     weak: 'assault',   why: 'their ghosts and sermons are strong, but they\'re zealots, not fighters' },
  kings:    { strong: ['assault', 'deception'], weak: 'stealth',   why: 'numerous and full of tricks, but drunk by midnight' },
};
// what the kind of place favours
const PLACE_MODS = {
  manor:      { social: 1, assault: -1 },
  warehouse:  { stealth: 1, social: -1 },
  tavern:     { social: 1, stealth: -1 },
  den:        { deception: 1, assault: -1 },
  fence:      { assault: 1, deception: -1 },
  infirmary:  { occult: 1, assault: -1 },
  shrine:     { stealth: 1, occult: -1 },
  informants: { deception: 1, stealth: -1 },
};
// everything about the target that bears on a plan: the owner's defences, the place, and what they've learned
function approachMods(j, plan) {
  const parts = [], D = DEFENCES[j.victim], P = PLACE_MODS[LOCS[j.target].kind] || {};
  if (D && D.strong.includes(plan)) parts.push(['they\'re ready for ' + PLANS[plan].n, -1]);
  if (D && D.weak === plan) parts.push(['their soft spot', 1]);
  if (P[plan]) parts.push([(P[plan] > 0 ? 'suits a ' : 'hard in a ') + KINDS[LOCS[j.target].kind].n.toLowerCase(), P[plan]]);
  if (modIs('fog') && (plan === 'stealth' || plan === 'occult')) parts.push(['fog season', 1]);
  if (modIs('fog') && plan === 'assault') parts.push(['fog season', -1]);
  if (modIs('dead') && plan === 'occult') parts.push(['restless dead', 1]);
  const seen = Math.min(2, ((S.fac[j.victim] || {}).seen || {})[plan] || 0);
  if (seen) parts.push(['they\'ve seen this before', -seen]);
  return parts;
}
const approachNet = (j, plan) => approachMods(j, plan).reduce((a, p) => a + p[1], 0);
const COMPLICATIONS = [
  { n: 'Complication: a guard raises his lantern', a: ['skirmish', 'sway', 'prowl'] },
  { n: 'Complication: the mark came home early', a: ['sway', 'finesse', 'command'] },
  { n: 'Complication: something stirs in the walls', a: ['attune', 'skirmish', 'prowl'] },
];

// ================= The city =================
// Everything on the map is driven by these tables plus live state in S.loc / S.fac.
const FACTIONS = {
  watch:    { n: 'the City Watch',    short: 'Watch',    color: '#9b9891', tier: 3, d: 'The law, such as it is. Their posts can\'t be taken; they answer heat.', fixed: true },
  varrow:   { n: 'House Varrow',      short: 'Varrow',   color: '#6a4a86', tier: 3, d: 'Old nobility with old grudges and deep pockets.' },
  guild:    { n: 'the Tallow Guild',  short: 'Guild',    color: '#b08530', tier: 2, d: 'Merchants and chandlers, and the muscle they hire.' },
  lanterns: { n: 'the Grey Lanterns', short: 'Lanterns', color: '#3c6e99', tier: 2, d: 'Smugglers who run the canals after dark.' },
  choir:    { n: 'the Ashen Choir',   short: 'Choir',    color: '#b8432a', tier: 1, d: 'A death-cult that bargains with ghosts.' },
  kings:    { n: 'the Gutter Kings',  short: 'Kings',    color: '#4f7f3c', tier: 1, d: 'A street gang: numerous, hungry and vicious.' },
};
const YOU = { n: 'your crew', short: 'You', color: '#141414' };
const fname = f => (f === 'you' ? YOU.n : FACTIONS[f].n);
const fcolor = f => (f === 'you' ? YOU.color : FACTIONS[f].color);
const KINDS = {
  lair:       { n: 'Lair',       d: 'Your base. Lose it and the run is over.' },
  den:        { n: 'Den',        d: '+1 coin each cycle', coin: 1 },
  fence:      { n: 'Fence',      d: '+1 coin each cycle and +1 coin on every job', coin: 1 },
  manor:      { n: 'Manor',      d: '+2 coin each cycle', coin: 2 },
  warehouse:  { n: 'Warehouse',  d: '+1 gear each cycle' },
  infirmary:  { n: 'Infirmary',  d: 'Recovering costs nothing' },
  tavern:     { n: 'Tavern',     d: '+1 coin each cycle; vices clear +1 stress', coin: 1 },
  informants: { n: 'Informants', d: '+1d on every engagement roll' },
  shrine:     { n: 'Shrine',     d: '+1 rep each cycle' },
  watchhouse: { n: 'Watch post', d: 'The Watch\'s. Can\'t be taken.' },
};
// a short tagline for the map, and a line for the district panel
const FLAVOR = {
  spires:       ['bells & old blood', 'Towers of the founding houses. Bells every hour, and nobody walks here without a reason.'],
  saltquay:     ['wharves & bonded stores', 'Wharves, bonded stores and fish-gut gutters. Every crate has two manifests.'],
  gildmoor:     ['banks & velvet', 'Banks, physicks and velvet salons. Money talks quietly here.'],
  hollowmere:   ['chapels & bone gardens', 'A sunken parish of chapels and bone gardens. The ash never quite settles.'],
  magistry:     ['courts & ledgers', 'Courts, ledgers and the Watch\'s own house. Everything gets written down, eventually.'],
  rooksend:     ['tenements & cellars', 'Crooked tenements over flooded cellars. Home, for now.'],
  lanternside:  ['canals & lamplight', 'Canal houses lit all night. The smugglers keep the lamps burning.'],
  gutterlights: ['night markets', 'Night markets and smoke dens under strung lanterns. Open till dawn.'],
  tallowrow:    ['vats & chandlers', 'Rendering vats and candle works. The whole row smells of fat and money.'],
  cinderhill:   ['foundries & slag', 'Foundries and slag heaps. The sky here glows orange all night.'],
  fenmarch:     ['reeds & eel farms', 'Reed beds, eel farms and creeks the Watch has never mapped.'],
  gallowgate:   ['the Pit & the gallows', 'The Pit, the gallows, and the market that grew up around them.'],
};
const DIST = {
  spires:       { n: 'the Spires',  x: 330, y: 170,  locs: [['Varrow Manor', 'manor', 'varrow'], ['the Crown Exchange', 'manor', 'varrow'], ['Spirewatch Barracks', 'watchhouse', 'watch']] },
  saltquay:     { n: 'Saltquay',    x: 385, y: 415,  locs: [['Bonded Warehouse Nine', 'warehouse', 'lanterns'], ['the Drowned Rat', 'tavern', 'lanterns'], ['the Fishmarket Fence', 'fence', 'lanterns']] },
  gildmoor:     { n: 'Gildmoor',    x: 620, y: 375,  locs: [['the Gilded Physick', 'infirmary', 'varrow'], ['the Velvet Rooms', 'den', 'varrow'], ['Gildmoor Bank', 'manor', 'guild']] },
  hollowmere:   { n: 'Hollowmere',  x: 835, y: 455,  locs: [['the Chapel of Ash', 'shrine', 'choir'], ['Hollow Manor', 'manor', 'choir'], ['the Bone Orchard', 'informants', 'choir']] },
  magistry:     { n: 'the Magistry', x: 605, y: 590, locs: [['the Watch House', 'watchhouse', 'watch'], ['the Hall of Records', 'informants', 'guild'], ['the Guildhall', 'manor', 'guild']] },
  rooksend:     { n: "Rook's End",  x: 385, y: 600,  locs: [['the Cellar', 'lair', 'you'], ['the Crooked Rook', 'tavern', 'kings'], ['Mother Gant\'s Pawnshop', 'fence', 'kings']] },
  lanternside:  { n: 'Lanternside', x: 150, y: 625,  locs: [['the Lantern Houses', 'den', 'lanterns'], ['the Silk Row Baths', 'den', 'guild'], ['the Canal Docks', 'warehouse', 'lanterns']] },
  gutterlights: { n: 'Gutterlights', x: 830, y: 800, locs: [['the Night Bazaar', 'fence', 'kings'], ['the Smoke Den', 'den', 'kings'], ['Sister Moll\'s Clinic', 'infirmary', 'choir']] },
  tallowrow:    { n: 'Tallow Row',  x: 400, y: 800,  locs: [['the Tallow Works', 'warehouse', 'guild'], ['the Chandler\'s Rest', 'tavern', 'guild'], ['the Whispering Wall', 'informants', 'kings']] },
  cinderhill:   { n: 'Cinderhill',  x: 630, y: 880,  locs: [['the Cinder Foundry', 'warehouse', 'guild'], ['the Pit Fights', 'den', 'kings'], ['the Miners\' Hall', 'tavern', 'kings']] },
  fenmarch:     { n: 'Fenmarch',    x: 130, y: 930,  locs: [['the Marsh Shrine', 'shrine', 'choir'], ['the Fen Farms', 'manor', 'choir'], ['Smugglers\' Creek', 'warehouse', 'lanterns']] },
  gallowgate:   { n: 'Gallowgate',  x: 430, y: 1120, locs: [['the Pit', 'watchhouse', 'watch'], ['the Gallows Market', 'fence', 'kings'], ['the Hangman\'s Inn', 'tavern', 'lanterns']] },
};
const ROADS = [
  ['spires', 'saltquay'], ['spires', 'gildmoor'], ['saltquay', 'gildmoor'], ['saltquay', 'rooksend'],
  ['gildmoor', 'magistry'], ['gildmoor', 'hollowmere'], ['hollowmere', 'magistry'], ['hollowmere', 'gutterlights'],
  ['magistry', 'rooksend'], ['magistry', 'cinderhill'], ['magistry', 'gutterlights'], ['rooksend', 'lanternside'],
  ['rooksend', 'tallowrow'], ['lanternside', 'tallowrow'], ['lanternside', 'fenmarch'], ['tallowrow', 'cinderhill'],
  ['tallowrow', 'gallowgate'], ['cinderhill', 'gutterlights'], ['cinderhill', 'gallowgate'], ['fenmarch', 'gallowgate'],
];
const LOCS = {};
Object.entries(DIST).forEach(([d, D]) => D.locs.forEach(([n, kind, owner], i) => (LOCS[d + '.' + i] = { id: d + '.' + i, d, n, kind, owner0: owner })));
const near = d => ROADS.filter(r => r.includes(d)).map(r => (r[0] === d ? r[1] : r[0]));

// ================= City geometry (drawn once, deterministic) =================
// Districts are islands: the land is cut by canals along the borders between districts,
// with wider water for the river, the lagoon and the harbour. Positions come from DIST.
const WORLD = { w: 2000, h: 1460 };
const WATER = { // half-width of the water between two districts, where it's more than a canal
  'gildmoor|spires': 62, 'saltquay|spires': 56, 'lanternside|spires': 56, 'rooksend|spires': 56, // the lagoon: the Spires stand on an island
  'cinderhill|gallowgate': 20, 'gallowgate|tallowrow': 16,            // the Gallow Cut
  'lanternside|rooksend': 16, 'cinderhill|gutterlights': 14,
};
// the Grey River runs between the northern and southern districts, coast to coast
const NORTH_BANK = ['spires', 'saltquay', 'gildmoor', 'hollowmere', 'magistry', 'rooksend', 'lanternside'];
const SOUTH_BANK = ['gutterlights', 'tallowrow', 'cinderhill', 'fenmarch', 'gallowgate'];
NORTH_BANK.forEach(a => SOUTH_BANK.forEach(b => (WATER[[a, b].sort().join('|')] = 38)));
const CANAL = 9;
function mulberry(seed) { return () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function polyArea(p) { let a = 0; for (let i = 0; i < p.length; i++) { const [x1, y1] = p[i], [x2, y2] = p[(i + 1) % p.length]; a += x1 * y2 - x2 * y1; } return a / 2; }
function centroid(p) {
  let a = 0, cx = 0, cy = 0;
  for (let i = 0; i < p.length; i++) { const [x1, y1] = p[i], [x2, y2] = p[(i + 1) % p.length]; const f = x1 * y2 - x2 * y1; a += f; cx += (x1 + x2) * f; cy += (y1 + y2) * f; }
  a /= 2; return [cx / (6 * a), cy / (6 * a)];
}
function inside(pt, p) {
  let c = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [xi, yi] = p[i], [xj, yj] = p[j]; if ((yi > pt[1]) !== (yj > pt[1]) && pt[0] < ((xj - xi) * (pt[1] - yi)) / (yj - yi) + xi) c = !c; }
  return c;
}
// keep the part of polygon p where (pt - m)·n <= 0
function clipHalf(p, m, n) {
  const out = [], f = q => (q[0] - m[0]) * n[0] + (q[1] - m[1]) * n[1];
  for (let i = 0; i < p.length; i++) {
    const a = p[i], b = p[(i + 1) % p.length], fa = f(a), fb = f(b);
    if (fa <= 0) out.push(a);
    if ((fa <= 0) !== (fb <= 0)) { const t = fa / (fa - fb); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
  }
  return out;
}
function hull(pts) {
  const p = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = [];
  for (const q of p) { while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  for (const q of p.slice().reverse()) { while (up.length >= 2 && cross(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}
const GEO = (() => {
  const rng = mulberry(1847);
  const pos = {};
  Object.entries(DIST).forEach(([k, D]) => (pos[k] = [Math.round(230 + (D.x - 130) * 2.2), Math.round(150 + (D.y - 170) * 1.2)]));
  // coastline: the hull of the districts pushed outward, then roughened with layered waves
  const keys = Object.keys(pos), pts = keys.map(k => pos[k]);
  const cx = pts.reduce((a, p) => a + p[0], 0) / pts.length, cy = pts.reduce((a, p) => a + p[1], 0) / pts.length;
  const h = hull(pts).map(([x, y]) => { const dx = x - cx, dy = y - cy, d = Math.hypot(dx, dy); return [x + (dx / d) * 200, y + (dy / d) * 175]; });
  const ph = [rng() * 6, rng() * 6, rng() * 6];
  // distance from the centre to the hull along a ray
  const rayHull = th => { const dx = Math.cos(th), dy = Math.sin(th); let best = 0;
    for (let i = 0; i < h.length; i++) { const a = h[i], b = h[(i + 1) % h.length], ex = b[0] - a[0], ey = b[1] - a[1], den = dx * ey - dy * ex; if (Math.abs(den) < 1e-9) continue;
      const t = ((a[0] - cx) * ey - (a[1] - cy) * ex) / den, u = ((a[0] - cx) * dy - (a[1] - cy) * dx) / den; if (t > 0 && u >= 0 && u <= 1) best = Math.max(best, t); }
    return best; };
  const coast = [], NC = 240;
  for (let i = 0; i < NC; i++) {
    const th = (i / NC) * Math.PI * 2, s = th * 900;   // s: roughly the distance along the shore
    const w = 70 * Math.sin(s / 300 + ph[0]) + 28 * Math.sin(s / 105 + ph[1]) + 9 * Math.sin(s / 31 + ph[2]) + 3 * Math.sin(s / 11) - 14;
    const r = Math.max(120, rayHull(th) + w);
    coast.push([cx + Math.cos(th) * r, cy + Math.sin(th) * r]);
  }
  if (polyArea(coast) < 0) coast.reverse();
  // district cells: the coast clipped by the bisector with every other district, set back by the water between them
  const cells = {};
  for (const k of keys) {
    let poly = coast;
    for (const o of keys) {
      if (o === k) continue;
      const a = pos[k], b = pos[o], d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [(b[0] - a[0]) / d, (b[1] - a[1]) / d];
      const w = WATER[[k, o].sort().join('|')] || CANAL;
      const m = [(a[0] + b[0]) / 2 - n[0] * w, (a[1] + b[1]) / 2 - n[1] * w];
      poly = clipHalf(poly, m, n);
    }
    cells[k] = poly;
  }
  // the water: for every pair of districts with water between them, the strip along their shared border
  const region = {};
  for (const k of keys) { let poly = coast; for (const o of keys) { if (o === k) continue; const a = pos[k], b = pos[o], d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [(b[0] - a[0]) / d, (b[1] - a[1]) / d]; poly = clipHalf(poly, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], n); } region[k] = poly; }
  const waters = [];
  for (const [pair, w] of Object.entries(WATER)) {
    const [a, b] = pair.split('|'), A = pos[a], B = pos[b], d = Math.hypot(B[0] - A[0], B[1] - A[1]), n = [(B[0] - A[0]) / d, (B[1] - A[1]) / d], m = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2];
    const sa = clipHalf(region[a], [m[0] - n[0] * w, m[1] - n[1] * w], [-n[0], -n[1]]), sb = clipHalf(region[b], [m[0] + n[0] * w, m[1] + n[1] * w], n);
    const river = (NORTH_BANK.includes(a) && SOUTH_BANK.includes(b)) || (NORTH_BANK.includes(b) && SOUTH_BANK.includes(a));
    [sa, sb].forEach(p => { if (p.length >= 3 && Math.abs(polyArea(p)) > 40) waters.push({ p, pair, river }); });
  }
  // each district gets a street grain, a few avenues, and three places laid out like a legend
  const info = {};
  for (const k of keys) {
    const c = centroid(cells[k]);
    const ang = Math.round(rng() * 60 - 30);
    const ys = cells[k].map(p => p[1]), top = Math.min(...ys);
    const label = [c[0], Math.max(top + 40, c[1] - 62)];
    const places = DIST[k].locs.map((_, i) => {
      let p = [c[0] - 92, c[1] - 18 + i * 40];
      for (let tries = 0; tries < 8 && !inside(p, cells[k]); tries++) p = [p[0] + (c[0] - p[0]) * 0.3, p[1] + (c[1] - p[1]) * 0.3];
      return p;
    });
    const avenues = [0, 90, 35 + rng() * 30].map(d => ang + d);
    info[k] = { c, ang, label, places, avenues };
  }
  // bridges where neighbouring districts meet
  const bridges = ROADS.map(([a, b]) => {
    const A = pos[a], B = pos[b], m = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2], d = Math.hypot(B[0] - A[0], B[1] - A[1]);
    const w = WATER[[a, b].sort().join('|')] || CANAL;
    return { m, ang: (Math.atan2(B[1] - A[1], B[0] - A[0]) * 180) / Math.PI, len: 2 * w + 22, ok: inside(m, coast) };
  });
  // the shared Voronoi edges between a northern and a southern district, chained west to east
  const segs = [];
  for (const a of NORTH_BANK) for (const b of SOUTH_BANK) {
    const A = pos[a], B = pos[b], d = Math.hypot(B[0] - A[0], B[1] - A[1]), n = [(B[0] - A[0]) / d, (B[1] - A[1]) / d], m = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2];
    const on = region[a].filter(p => Math.abs((p[0] - m[0]) * n[0] + (p[1] - m[1]) * n[1]) < 0.5);
    const onB = on.filter(p => region[b].some(q => Math.hypot(q[0] - p[0], q[1] - p[1]) < 1));
    if (onB.length >= 2) segs.push([onB[0], onB[onB.length - 1]]);
  }
  const same = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 2;
  let course = [];
  if (segs.length) {
    const ends = segs.flat(), deg = p => ends.filter(q => same(p, q)).length;
    let cur = ends.filter(p => deg(p) === 1).sort((p, q) => p[0] - q[0])[0] || ends.slice().sort((p, q) => p[0] - q[0])[0];
    const left = segs.slice(); course = [cur];
    while (left.length) {
      const i = left.findIndex(sg => same(sg[0], cur) || same(sg[1], cur)); if (i < 0) break;
      const sg = left.splice(i, 1)[0]; cur = same(sg[0], cur) ? sg[1] : sg[0]; course.push(cur);
    }
    // run it out past the coast at both ends
    const ext = (p, q) => { const d = Math.hypot(p[0] - q[0], p[1] - q[1]) || 1; return [p[0] + ((p[0] - q[0]) / d) * 90, p[1] + ((p[1] - q[1]) / d) * 90]; };
    if (course.length >= 2) course = [ext(course[0], course[1]), ...course, ext(course[course.length - 1], course[course.length - 2])];
  }
  // a few rocky islets off the coast, one with a lighthouse
  const islets = [0.06, 0.41, 0.77].map((f, n) => {
    const i = Math.floor(coast.length * f), p = coast[i], dx = p[0] - cx, dy = p[1] - cy, d = Math.hypot(dx, dy), r = 34 + n * 10;
    let off = r + 70; const at = o => [p[0] + (dx / d) * o, p[1] + (dy / d) * o];
    // well clear of the shore all round
    while (off < 600 && coast.some(q => Math.hypot(q[0] - at(off)[0], q[1] - at(off)[1]) < r * 1.3 + 30)) off += 15;
    const c = at(off), ir = mulberry(300 + n);
    return { c, light: n === 0, p: Array.from({ length: 14 }, (_, j) => { const t = (j / 14) * Math.PI * 2, rr = r * (0.75 + ir() * 0.4); return [c[0] + Math.cos(t) * rr, c[1] + Math.sin(t) * rr * 0.8]; }) };
  });
  const riverPts = [];
  for (let i = 0; i < course.length - 1; i++) {
    const p0 = course[Math.max(0, i - 1)], p1 = course[i], p2 = course[i + 1], p3 = course[Math.min(course.length - 1, i + 2)];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6], c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    for (let t = 0; t < 1; t += 1 / 12) { const u = 1 - t; riverPts.push([u * u * u * p1[0] + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * p2[0], u * u * u * p1[1] + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t * t * t * p2[1]]); }
  }
  if (course.length) riverPts.push(course[course.length - 1]);
  const waterMid = pair => { let A = 0, X = 0, Y = 0; waters.filter(w => w.pair === pair).forEach(w => { const a = Math.abs(polyArea(w.p)), c = centroid(w.p); A += a; X += c[0] * a; Y += c[1] * a; }); return A ? [X / A, Y / A] : null; };
  return { pos, coast, cells, info, bridges, waters, course, islets, riverPts, waterMid };
})();
const placePos = id => { const [d, i] = id.split('.'); return GEO.info[d].places[+i]; };
const STATUS = { '-3': 'At war', '-2': 'Hostile', '-1': 'Wary', '0': 'Neutral', '1': 'Helpful', '2': 'Friendly', '3': 'Allied' };
const RELW = { '-3': 'at war with', '-2': 'hostile to', '-1': 'wary of', '0': 'neutral to', '1': 'friendly with', '2': 'allied with', '3': 'sworn to' };
const START_RELS = [['lanterns', 'kings', -2], ['varrow', 'choir', -2], ['guild', 'kings', -1], ['guild', 'varrow', 1], ['lanterns', 'guild', -1], ['choir', 'kings', 1], ['varrow', 'lanterns', -1]];
const JOBS = {
  rob:      { n: 'Rob',      d: 'Take what they have. Pays in coin; they\'ll hold it against you.' },
  sabotage: { n: 'Sabotage', d: 'Wreck their current scheme: their goal loses 3 progress and they lose a turn.' },
  seize:    { n: 'Seize',    d: 'Take the place for yourself. They will not forgive it.' },
  frame:    { n: 'Frame',    d: 'Pin it on another faction. The two of them grow to hate each other; you stay clean.' },
};
const DT = {
  vice:    { n: 'Indulge vice',     d: 'clear stress' },
  recover: { n: 'Recover',          d: 'heal one level of harm (1 coin; free with an infirmary)' },
  train:   { n: 'Train',            d: '+2 xp' },
  acquire: { n: 'Acquire gear',     a: ['tinker', 'consort', 'finesse'], d: '+1–2 gear' },
  info:    { n: 'Gather info',      a: ['survey', 'study', 'consort'], d: '+1–2 intel for the next job' },
  lielow:  { n: 'Lie low',          d: '−3 heat' },
  hustle:  { n: 'Work the streets', a: ['consort', 'sway', 'finesse'], d: '+1–3 coin' },
  court:   { n: 'Court a faction',  a: ['consort', 'sway', 'command'], d: 'raise your standing with them (the Watch: lowers heat)' },
  recruit: { n: 'Recruit',          a: ['consort', 'sway', 'command'], d: 'find someone new: ticks the recruiting clock (6: 3, 4–5: 2, 1–3: 1); at 6/6 they join' },
  defend:  { n: 'Defend a place',   a: ['skirmish', 'command', 'hunt'], d: 'push back a faction (or the Watch) moving on one of your places (6: −2, 4–5: −1, 1–3: nothing and 2 stress)' },
};
// your places that some faction is moving on: [{ loc, f, g }]
function threats() {
  const t = players().filter(f => S.fac[f].goal && S.fac[f].goal.victim === 'you' && owner(S.fac[f].goal.target) === 'you')
    .map(f => ({ loc: S.fac[f].goal.target, f, g: S.fac[f].goal }));
  if (S.siege) t.unshift({ loc: S.siege.target, f: 'watch', g: S.siege });
  return t;
}
const HARM = ['', 'Bruised', 'Wounded (−1d)', 'Broken (can\'t work)', 'Dead'];
const STRESS_MAX = 9, HEAT_MAX = 9, WANTED_MAX = 4, TURF_WIN = 6;

// ================= Helpers =================
const rnd = () => Math.random();
const rint = (a, b) => a + Math.floor(rnd() * (b - a + 1));
const pick = arr => arr[Math.floor(rnd() * arr.length)];
const shuffle = arr => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const cap = s => s[0].toUpperCase() + s.slice(1);
const d6 = () => rint(1, 6);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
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
const member = id => S.crew.find(m => m.id === id);
const spider = () => S.crew.find(m => m.isYou);
const hands = () => S.crew.filter(m => !m.isYou); // the people you send on jobs
const owner = id => S.loc[id].owner;
const holdings = f => Object.keys(LOCS).filter(id => S.loc[id].owner === f);
const turf = () => holdings('you').length;
// lair upgrades, bought in downtime with coin and rep
const UPGRADES = {
  vault:     { n: 'Hidden vault',      coin: 6,  rep: 4,  d: 'hold up to 20 coin instead of 10' },
  armoury:   { n: 'Armoury',           coin: 9,  rep: 6,  d: 'gear holds 8 instead of 4, and 3 flashbacks a job instead of 2' },
  surgeon:   { n: 'Back-room surgeon', coin: 9,  rep: 8,  d: 'recovering costs nothing' },
  safehouse: { n: 'Safehouses',        coin: 9,  rep: 9,  d: 'lying low clears 5 heat instead of 3' },
  training:  { n: 'Training rooms',    coin: 9,  rep: 9,  d: 'training gives 4 xp instead of 2' },
  doors:     { n: 'Bolt-holes',        coin: 12, rep: 9,  d: '+1d to defend any of your places' },
  ledger:    { n: 'A fence\'s ledger',  coin: 12, rep: 12, d: '+1 coin on every successful job' },
  eyes:      { n: 'Street eyes',       coin: 15, rep: 12, d: '+1 intel each cycle (up to 3)' },
};
const hasUp = k => !!(S.ups && S.ups[k]);
const purse = () => (hasUp('vault') ? 20 : 10);
const gearMax = () => (hasUp('armoury') ? 8 : 4);
function buyUpgrade(k) {
  const U = UPGRADES[k]; if (!U || hasUp(k) || S.coin < U.coin || S.rep < U.rep) return false;
  S.coin -= U.coin; S.rep -= U.rep; S.ups = S.ups || {}; S.ups[k] = true; log('You fit out the lair: ' + U.n + ' (' + U.d + ').'); return true;
}
const upkeep = () => hands().length;
const has = kind => holdings('you').some(id => LOCS[id].kind === kind);
const alive = f => f === 'watch' || holdings(f).length > 0;
const players = () => Object.keys(FACTIONS).filter(f => f !== 'watch' && alive(f));
const relKey = (a, b) => [a, b].sort().join('|');
const rel = (a, b) => S.rel[relKey(a, b)] || 0;
function setRel(a, b, v) { S.rel[relKey(a, b)] = clamp(v, -3, 3); }
function setStatus(f, v) {
  if (f === 'watch') return;
  const before = S.fac[f].status; S.fac[f].status = clamp(v, -3, 3);
  if (S.fac[f].status === -3 && before > -3) log(cap(fname(f)) + ' declare war on you.');
  if (S.fac[f].status === 3 && before < 3) log(cap(fname(f)) + ' now count you as allies.');
}
let logHook = () => {};
function log(msg) { S.log.unshift('Cycle ' + S.cycle + ' — ' + msg); S.log.length = Math.min(S.log.length, 120); logHook(msg); }

function bondUp(m) {
  const others = S.crew.filter(o => o !== m && !o.bond && !o.isYou);
  if (others.length && rnd() < 0.35) { const o = pick(others); m.bond = o.id; o.bond = m.id; }
}
// ---- quirks: small habits people pick up, for better or worse
const GOOD = ['Steady', 'Lucky', 'Cool-headed', 'Greedy', 'Silver-tongued', 'Quick hands', 'Brawler', 'Light-fingered', 'Iron gut', 'Loyal'];
const BAD = ['Loose lips', 'Squeamish', 'Jumpy', 'Clumsy', 'Spendthrift'];
// promotion: after three good scores, a scoundrel becomes Notorious and picks one of two
const ABILITIES = {
  Cutter:  { Battleborn: { d: '+1d to Skirmish, and +1d to resist harm', dice: ['skirmish'] }, Terrifying: { d: '+1d to Command and Wreck', dice: ['command', 'wreck'] } },
  Hound:   { Sharpshooter: { d: '+1d to Hunt and Survey', dice: ['hunt', 'survey'] }, Tracker: { d: '+1d to the engagement roll on any score they go on' } },
  Leech:   { Saboteur: { d: '+1d to Wreck and Tinker', dice: ['wreck', 'tinker'] }, 'Field medic': { d: 'after each score, patches up the worst-hurt person who went (−1 harm)' } },
  Lurk:    { Ghost: { d: '+1d to Prowl and Finesse', dice: ['prowl', 'finesse'] }, 'Light step': { d: 'scores they go on can take one more alarm' } },
  Slide:   { 'Smooth talker': { d: '+1d to Sway and Consort', dice: ['sway', 'consort'] }, Fixer: { d: '+1 coin from every good score' } },
  Whisper: { Seer: { d: '+1d to Attune and Study', dice: ['attune', 'study'] }, Warded: { d: 'the crew on their scores take 1 less stress from nerves' } },
};
const QUIRK_DICE = { 'Silver-tongued': [1, ['sway', 'consort']], 'Quick hands': [1, ['finesse', 'tinker']], Brawler: [1, ['skirmish']], Clumsy: [-1, ['prowl', 'finesse']] };
Object.values(ABILITIES).forEach(A => Object.entries(A).forEach(([k, v]) => { if (v.dice) QUIRK_DICE[k] = [1, v.dice]; }));
const hasT = (m, t) => m.traits.includes(t);
const isBad = t => BAD.includes(t);
function traitInfo(m, t) {
  if (t === 'Grudge') return 'hates ' + fname(m.grudge) + ': +1d on jobs against them';
  for (const A of Object.values(ABILITIES)) if (A[t]) return 'Notorious: ' + A[t].d;
  return TRAITS[t] || '';
}
const traitName = (m, t) => (t === 'Grudge' && FACTIONS[m.grudge] ? 'Hates the ' + FACTIONS[m.grudge].short : t);
// pick up a quirk from the pool, if there's room (three at most, not counting Veteran or Notorious)
function gainQuirk(m, pool, f) {
  if (m.traits.filter(t => GOOD.includes(t) || BAD.includes(t) || t === 'Grudge').length >= 3) return null;
  if (pool.includes('Grudge') && (!f || m.grudge)) pool = pool.filter(t => t !== 'Grudge');
  const opts = pool.filter(t => !hasT(m, t)); if (!opts.length) return null;
  const q = pick(opts); m.traits.push(q); if (q === 'Grudge') m.grudge = f;
  return q;
}
function makeRivals(a, b) {
  [a, b].forEach(x => { const o = x.rival && member(x.rival); if (o) o.rival = null; if (x.bond === (x === a ? b : a).id) x.bond = null; });
  a.rival = b.id; b.rival = a.id;
}
function makePartners(a, b) { a.bond = b.id; b.bond = a.id; if (a.rival === b.id) a.rival = b.rival = null; }
function promote(id, k) {
  const m = member(id); S.promos = (S.promos || []).filter(x => x !== id);
  if (!m || !ABILITIES[m.pb] || !ABILITIES[m.pb][k] || m.notorious) return false;
  m.traits.push(k); m.notorious = k; log(m.name + ' is Notorious now: ' + k + ' (' + ABILITIES[m.pb][k].d + ').'); return true;
}

// ---- crew business: between jobs, someone brings you a problem
const KIN = ['brother', 'sister', 'cousin', 'old friend', 'uncle', 'former cellmate'];
const LOOT = ['a ledger of bribes', 'a silver reliquary', 'a sealed letter', 'a pouch of uncut stones', 'a map of the old sewers', 'a captain\'s signet ring'];
function crewEvent(force) {
  if (!force && (S.cycle < 2 || rnd() > 0.5)) return null;
  const ppl = hands().filter(m => m.harm < 4 && !m.retiring); if (!ppl.length) return null;
  const fn = x => x.name.split(' ')[0];
  const m = pick(ppl), n = fn(m), b = bio(m), foes = players(), evs = [];
  const ev = (t, choice, resolve, extra) => evs.push({ m, t, choice, resolve, ...extra });
  if (foes.length) {
    const f = pick(foes), c = rint(2, 4);
    ev(n + '\'s ' + pick(KIN) + ' owes ' + fname(f) + ' ' + c + ' coin, and they\'ve started asking ' + n + ' for it.',
      [{ k: 'pay', t: 'Pay it (' + c + ' coin)', dis: S.coin < c }, { k: 'alone', t: 'Let ' + n + ' sort it out' }, { k: 'no', t: 'Not our problem' }],
      k => {
        if (k === 'pay') { S.coin -= c; m.stress = Math.max(0, m.stress - 2); return 'You pay. ' + n + ' won\'t forget it (−2 stress).'; }
        if (k === 'alone') {
          if (rnd() < 0.5) { m.awayNext = 'settling a family debt'; const q = gainQuirk(m, ['Grudge'], f); return n + ' handles it their own way, and is away next cycle' + (q ? '. They hate ' + fname(f) + ' now (+1d on jobs against them)' : '') + '.'; }
          addHarm(m, 2); return n + ' tries to talk them round and comes back bloodied: ' + HARM[m.harm] + '.';
        }
        addStress(m, 3); return n + ' says nothing, but it eats at them (+3 stress).';
      });
  }
  if (hands().length < 5 && freePlaybooks().length)
    ev('Someone who knew ' + n + ' back when they were ' + b.past + ' turns up looking for work.',
      [{ k: 'take', t: 'Hear them out (recruiting +3)' }, { k: 'no', t: 'Send them away' }],
      k => {
        if (k === 'no') return 'They go, muttering.';
        S.recruitClock = Math.min(RECRUIT_MAX - 1, (S.recruitClock || 0) + 3);
        if (rnd() < 0.25) { addHeat(2); return 'They talk to you, and then, it turns out, to the Watch (+2 heat). Recruiting ' + S.recruitClock + '/' + RECRUIT_MAX + ' all the same.'; }
        return n + ' vouches for them. Recruiting ' + S.recruitClock + '/' + RECRUIT_MAX + '.';
      });
  if (ppl.length >= 2) {
    const c = pick(ppl.filter(x => x !== m)), o = fn(c);
    if (m.bond !== c.id)
      ev(n + ' and ' + o + ' ' + pick(['are at each other\'s throats over the split', 'nearly come to blows over an insult', 'won\'t stop arguing about the last job', 'both want the warm bunk by the stove']) + '.',
        [{ k: 'a', t: 'Side with ' + n }, { k: 'c', t: 'Side with ' + o }, { k: 'both', t: 'Knock their heads together' }],
        k => {
          if (k === 'both') { addStress(m, 1); addStress(c, 1); if (!m.bond && !c.bond && rnd() < 0.4) { makePartners(m, c); return 'They sulk, then share a bottle. Partners now (+1d when they work together).'; } return 'They sulk (+1 stress each).'; }
          const [w, l] = k === 'a' ? [m, c] : [c, m]; w.stress = Math.max(0, w.stress - 1); addStress(l, 2);
          if (rnd() < 0.5 && l.rival !== w.id) { makeRivals(w, l); return fn(l) + ' takes it badly (+2 stress). They\'re rivals now, and won\'t help each other on a job.'; }
          return fn(w) + ' is pleased (−1 stress); ' + fn(l) + ' takes it badly (+2 stress).';
        }, { other: c });
  }
  if (foes.length) {
    const f = pick(foes), what = pick(LOOT);
    ev(n + ' lifted ' + what + ' off a ' + FACTIONS[f].short + ' courier.',
      [{ k: 'sell', t: 'Sell it (+2 coin, +1 heat)' }, { k: 'read', t: 'Study it (+1 intel)' }, { k: 'give', t: 'Give it back, for goodwill' }],
      k => {
        if (k === 'sell') { S.coin += 2; addHeat(1); return 'A fence takes it, no questions (+2 coin, +1 heat).'; }
        if (k === 'read') { S.intel = Math.min(3, S.intel + 1); return 'There\'s something useful in it (+1 intel).'; }
        if (rnd() < 0.6) { setStatus(f, S.fac[f].status + 1); return cap(fname(f)) + ' accept it with a nod: standing now ' + STATUS[S.fac[f].status] + '.'; }
        return cap(fname(f)) + ' take it and say nothing.';
      });
  }
  ev(n + ' hasn\'t been home to ' + b.from + ' in years, and it\'s showing.',
    [{ k: 'go', t: 'Let them go (away next cycle, stress cleared)' }, { k: 'stay', t: 'We need you here (+2 stress)' }],
    k => { if (k === 'go') { m.awayNext = 'visiting ' + b.from; m.stress = 0; return n + ' packs a bag. Back in a cycle, lighter.'; } addStress(m, 2); return n + ' stays, and sulks (+2 stress).'; });
  const enemies = foes.filter(f => S.fac[f].status <= -1);
  if (enemies.length) {
    const f = pick(enemies);
    ev(cap(fname(f)) + ' offered ' + n + ' good money to talk about you. ' + n + ' told you instead.',
      [{ k: 'pay', t: 'Pay them to stay sweet (2 coin)', dis: S.coin < 2 }, { k: 'trust', t: 'Trust them' }],
      k => {
        if (k === 'pay') { S.coin -= 2; const q = gainQuirk(m, ['Loyal']); return n + ' pockets it and grins' + (q ? '. Loyal now (helps others without stress).' : '.'); }
        if (rnd() < 0.6) { const q = gainQuirk(m, ['Loyal']); return n + ' turns them down flat' + (q ? '. Loyal now (helps others without stress).' : '.'); }
        addHeat(2); const q = gainQuirk(m, ['Loose lips']); return n + ' says no, but a few drinks later says rather more (+2 heat)' + (q ? '. Loose lips now.' : '.');
      });
  }
  if (m.stress >= 5) {
    const V = VICE_INFO[m.vice] || { at: 'the bottle' };
    ev(n + ' has been at ' + V.at + ' every night this week.',
      [{ k: 'let', t: 'Let them (−3 stress, away next cycle)' }, { k: 'drag', t: 'Drag them home (you take 2 stress)' }],
      k => {
        if (k === 'let') { m.stress = Math.max(0, m.stress - 3); m.awayNext = 'still at ' + V.at; if (rnd() < 0.3) { const q = gainQuirk(m, ['Spendthrift']); if (q) return n + ' comes back calmer and poorer. Spendthrift now (vices cost 1 more).'; } return n + ' comes back calmer, eventually.'; }
        const you = spider(); if (you) addStress(you, 2); return 'You haul ' + n + ' home by the collar. It costs you (+2 stress).';
      });
  }
  if (ppl.length >= 2) {
    const pairs = [];
    ppl.forEach(a => ppl.forEach(c => { if (a !== c && a.rival !== c.id) ALL_ACTIONS.forEach(x => { if (a.actions[x] >= 2 && c.actions[x] === 0) pairs.push([a, c, x]); }); }));
    if (pairs.length) {
      const [a, c, x] = pick(pairs);
      evs.push({ m: a, other: c, t: fn(a) + ' offers to teach ' + fn(c) + ' to ' + cap(x) + '.',
        choice: [{ k: 'yes', t: 'Do it (both only rest this downtime)' }, { k: 'no', t: 'No time for that' }],
        resolve: k => { if (k === 'no') return 'Maybe another time.'; c.actions[x] = 1; a.spent = c.spent = true; if (!a.bond && !c.bond && rnd() < 0.3) { makePartners(a, c); return fn(c) + ' learns ' + cap(x) + ' (1). They get on well: partners now.'; } return fn(c) + ' learns ' + cap(x) + ' (1).'; } });
    }
  }
  if ((m.wins || 0) >= 2)
    ev('They\'re singing about ' + n + ' in the taverns of Rook\'s End.',
      [{ k: 'enjoy', t: 'Let them sing (+1 rep, +1 heat)' }, { k: 'hush', t: 'Keep it quiet' }],
      k => { if (k === 'enjoy') { S.rep++; addHeat(1); m.stress = Math.max(0, m.stress - 1); return n + ' buys a round (+1 rep, +1 heat, −1 stress).'; } return n + ' grumbles but keeps their head down.'; });
  if (m.lastFoe && FACTIONS[m.lastFoe] && alive(m.lastFoe) && !hasT(m, 'Grudge')) {
    const f = m.lastFoe;
    ev(n + ' still carries the marks from ' + fname(f) + '. They want payback.',
      [{ k: 'promise', t: 'Promise them it\'s coming' }, { k: 'calm', t: 'Talk them down (+2 stress)' }],
      k => { m.lastFoe = null; if (k === 'promise') { const q = gainQuirk(m, ['Grudge'], f); return q ? n + ' hates ' + fname(f) + ' now: +1d on jobs against them.' : n + ' nods, grim.'; } addStress(m, 2); return n + ' lets it go, mostly (+2 stress).'; });
  }
  ev(n + ' brought home a ' + pick(['three-legged dog', 'one-eyed cat', 'crow with a bad wing', 'half-drowned ferret']) + '.',
    [{ k: 'keep', t: 'Keep it (1 coin; everyone −1 stress)', dis: S.coin < 1 }, { k: 'no', t: 'Out it goes' }],
    k => { if (k === 'keep') { S.coin -= 1; S.crew.forEach(x => (x.stress = Math.max(0, x.stress - 1))); return 'The cellar is a little warmer for it (everyone −1 stress).'; } addStress(m, 1); return n + ' takes it back to the street, sadly (+1 stress).'; });
  if (!m.traits.some(t => GOOD.includes(t)) || rnd() < 0.3)
    ev(n + ' wants lessons from ' + pick(['an old fencing master', 'a retired cracksman', 'a Lagoon smuggler', 'a defrocked priest', 'a card sharp']) + '.',
      [{ k: 'pay', t: 'Pay for it (2 coin)', dis: S.coin < 2 }, { k: 'no', t: 'Can\'t spare it' }],
      k => { if (k === 'no') return 'Another time.'; S.coin -= 2; const q = gainQuirk(m, GOOD.filter(t => t !== 'Greedy')); return q ? n + ' picks up something useful: ' + q + ' (' + TRAITS[q] + ').' : n + ' learns a few tricks.'; });
  return evs.length ? pick(evs) : null;
}
function resolveCrewEvent(e, k) {
  const c = e.choice.find(x => x.k === k && !x.dis) || e.choice.find(x => !x.dis);
  const t = e.resolve(c.k);
  log(e.t + ' ' + t); checkDeaths();
  return t;
}
// when the recruiting clock fills: one candidate for each playbook you don't have
function joinRecruit(i) {
  const c = (S.candidates || [])[i]; if (!c || hands().length >= 5) { S.candidates = null; return null; }
  S.candidates = null; S.crew.push(c); bondUp(c); log(c.name + ', a ' + c.pb + ', joins the crew.'); return c;
}
// ---- portraits: a low-poly bust lit from the left, dressed by class, coloured per person
const CLASS_COLORS = {
  Cutter:  ['#8b2f22', '#6e3b2a', '#7a2431'],
  Hound:   ['#4f6b3a', '#6b6435', '#3f5e4e'],
  Leech:   ['#a0782a', '#8a6a3a', '#9b5d2a'],
  Lurk:    ['#34425a', '#44444f', '#2c4a50'],
  Slide:   ['#5c3f7a', '#7a3f63', '#4a4a86'],
  Whisper: ['#2f6a6a', '#3a5a7a', '#2a6050'],
  Spider:  ['#2e2e2e', '#3e3226', '#26323e'],
};
const SKINS = ['#f0d2b6', '#e8c5a0', '#d4a77f', '#b07b55', '#8a5a3b', '#5e3d2a'];
const HAIRS = ['#1d1a17', '#4a3422', '#7a5a3a', '#b8b2a6', '#8a3a22', '#d9c08a'];
function shade(hex, f) { const n = parseInt(hex.slice(1), 16), c = [n >> 16, (n >> 8) & 255, n & 255].map(v => Math.max(0, Math.min(255, Math.round(f > 0 ? v + (255 - v) * f : v * (1 + f))))); return '#' + c.map(v => v.toString(16).padStart(2, '0')).join(''); }
function looks(m) {
  if (!m.looks) { const r = mulberry(m.id * 7919 + m.name.length); m.looks = { coat: Math.floor(r() * 3), skin: Math.floor(r() * SKINS.length), hair: Math.floor(r() * HAIRS.length) }; }
  return m.looks;
}
function portrait(m, size) {
  const L = looks(m), coat = (CLASS_COLORS[m.pb] || CLASS_COLORS.Cutter)[L.coat], skin = SKINS[L.skin], hair = HAIRS[L.hair];
  const P = (pts, fill, extra) => '<polygon points="' + pts + '" fill="' + fill + '"' + (extra || '') + '/>';
  const lit = c => shade(c, 0.18), dark = c => shade(c, -0.28);
  // the background keeps the class colour; the figure goes grey
  const bg = '<rect width="100" height="100" fill="' + shade(coat, -0.25) + '"/>' + P('0,100 0,62 100,40 100,100', shade(coat, -0.45)) + '<circle cx="38" cy="34" r="34" fill="' + shade(coat, 0.12) + '" opacity=".55"/>';
  let s = '';
  // shoulders and collar
  s += P('12,100 22,76 50,69 50,100', lit(coat)) + P('50,69 78,76 88,100 50,100', dark(coat)) + P('22,76 12,100 18,100 26,80', shade(coat, 0.32));
  // neck
  s += P('43,56 50,56 50,72 43,70', skin) + P('50,56 57,56 57,70 50,72', dark(skin)) + P('42,70 50,84 58,70 50,74', dark(dark(coat)));
  // head: left half in the light, right half in shade, a darker jaw
  s += P('50,21 39,25 34,36 36,50 43,59 50,61', lit(skin)) + P('50,21 61,25 66,36 64,50 57,59 50,61', dark(skin)) + P('43,59 50,61 57,59 50,55', shade(skin, -0.38));
  s += P('50,39 53.5,48 50,48', shade(skin, -0.35));
  const tired = m.stress >= 6;
  if (tired) s += P('41,41 47,41 46,43 42,43', shade(skin, -0.45)) + P('53,41 59,41 58,43 54,43', shade(skin, -0.55));
  const eye = m.pb === 'Whisper' ? '#9ff0e4' : '#141414';
  s += '<rect x="41.5" y="37" width="5" height="2.6" fill="' + eye + '"/><rect x="53.5" y="37" width="5" height="2.6" fill="' + eye + '"/>';
  s += P('47,52 53,52 52,53.5 48,53.5', shade(skin, -0.45));
  // hair
  s += P('34,36 37,24 50,17 50,27 39,30', hair) + P('66,36 63,24 50,17 50,27 61,30', dark(hair));
  // dress by class
  const band = shade(coat, 0.1);
  if (m.pb === 'Cutter') s += P('34,30 66,30 66,34 34,34', coat) + P('66,31 73,27 72,35', dark(coat)) + '<path d="M40 43 L44 51" stroke="' + shade(skin, 0.45) + '" stroke-width="1.6"/>';
  if (m.pb === 'Hound') s += P('37,28 39,13 50,11 50,28', lit(hair === HAIRS[3] ? '#4a3a2a' : shade(coat, -0.45))) + P('50,11 61,13 63,28 50,28', shade(coat, -0.6)) + P('37,26 63,26 63,29 37,29', band) + P('22,29 78,29 72,34 28,34', shade(coat, -0.55));
  if (m.pb === 'Leech') s += P('34,29 66,29 66,33 34,33', '#3a2f24') + '<circle cx="43" cy="30" r="5" fill="#c9a24a" stroke="#5a4520" stroke-width="1.5"/><circle cx="57" cy="30" r="5" fill="#a8842f" stroke="#5a4520" stroke-width="1.5"/><circle cx="42" cy="29" r="1.6" fill="#f3e6bf"/>' + P('40,72 50,86 60,72 60,100 40,100', shade('#d8d2c4', -0.1));
  if (m.pb === 'Lurk' || m.pb === 'Whisper') {
    s += P('27,62 30,30 40,15 50,12 50,22 37,34 36,60', lit(coat)) + P('73,62 70,30 60,15 50,12 50,22 63,34 64,60', dark(coat)) + P('36,34 64,34 62,42 38,42', 'rgba(0,0,0,.35)');
    if (m.pb === 'Lurk') s += P('37,49 63,49 60,62 40,62', shade(coat, -0.35));
    else s += '<circle cx="50" cy="80" r="4" fill="#9ff0e4"/><circle cx="50" cy="80" r="7" fill="#9ff0e4" opacity=".25"/><path d="M28 90 l4 -6 M72 90 l-4 -6" stroke="#9ff0e4" stroke-width="1.2" opacity=".7"/>';
  }
  if (m.pb === 'Slide') s += P('38,24 39,5 50,4 50,24', '#1f1f1f') + P('50,4 61,5 62,24 50,24', '#141414') + P('38,20 62,20 62,23 38,23', band) + P('30,24 70,24 67,27 33,27', '#141414') + P('46,74 50,70 54,74 50,82', '#efece4');
  if (m.pb === 'Spider') s += P('30,78 38,58 46,70', shade(coat, 0.15)) + P('70,78 62,58 54,70', shade(coat, -0.2)) + '<g fill="none" stroke="#c9a24a" stroke-width="1.3"><circle cx="44" cy="38.5" r="4"/><circle cx="56" cy="38.5" r="4"/><path d="M48 38.5h4M58 92 q-8 -10 -16 0"/></g>';
  // hurt: a bandage
  if (m.harm >= 1 && m.harm < 4) s += P('35,33 65,27 66,31 36,37', '#efece4') + (m.harm >= 2 ? '<circle cx="58" cy="30" r="1.8" fill="#9e1b10"/>' : '');
  // ink: outlines, hatching in the shade, a few scratches
  const ink = 'fill="none" stroke="#0d0d0d" stroke-linejoin="round"';
  s += '<polygon points="50,21 61,25 66,36 64,50 57,59 50,61 43,59 36,50 34,36 39,25" ' + ink + ' stroke-width="1.4"/>' +
    '<polyline points="12,100 22,76 50,69 78,76 88,100" ' + ink + ' stroke-width="1.6"/>' +
    P('50,21 61,25 66,36 64,50 57,59 50,61', 'url(#phatch)') + P('50,69 78,76 88,100 50,100', 'url(#phatch)') + P('57,56 57,70 50,72 50,56', 'url(#phatch)');
  const r = mulberry(m.id * 31 + 7);
  for (let i = 0; i < 5; i++) { const x = r() * 100, y = r() * 100; s += '<path d="M' + x.toFixed(1) + ' ' + y.toFixed(1) + 'l' + (r() * 10 - 5).toFixed(1) + ' ' + (r() * 6 - 3).toFixed(1) + '" stroke="#e9e6df" stroke-width=".5" opacity=".35"/>'; }
  // greyscale with a little extra contrast; only blood keeps its colour
  s = s.replace(/#([0-9a-f]{6})/gi, (h, x) => { if (x.toLowerCase() === '9e1b10') return h; const n = parseInt(x, 16), l = 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255), v = Math.max(0, Math.min(255, Math.round((l - 118) * 1.15 + 132))); return '#' + v.toString(16).padStart(2, '0').repeat(3); });
  return '<svg class="portrait" viewBox="0 0 100 100" width="' + size + '" height="' + size + '" aria-hidden="true"><g filter="url(#pgrit)">' + bg + s + '<rect width="100" height="100" fill="url(#pvig)"/></g></svg>';
}
const freePlaybooks = () => Object.keys(PLAYBOOKS).filter(p => p !== 'Spider' && !S.crew.some(m => m.pb === p));
function makeMember(pb, candidate) {
  pb = pb || pick(freePlaybooks().length ? freePlaybooks() : Object.keys(PLAYBOOKS));
  const actions = {}; ALL_ACTIONS.forEach(a => (actions[a] = 0));
  Object.assign(actions, PLAYBOOKS[pb].a);
  const extra = pick(ALL_ACTIONS); actions[extra] = Math.min(3, actions[extra] + 1);
  const used = new Set(S.crew.map(m => m.name.split(' ')[0]));
  const first = pick(FIRST.filter(f => !used.has(f))) || pick(FIRST);
  const m = { id: nid(), name: first + ' ' + pick(LAST), pb, actions, vice: pick(VICES), stress: 0, harm: 0,
    traumas: [], traits: [], bond: null, xp: 0, out: false, scores: 0 };
  if (rnd() < 0.6) m.traits.push(pick(GOOD));
  if (rnd() < 0.55) m.traits.push(pick(BAD.filter(t => t !== 'Spendthrift' || VICE_INFO[m.vice].cost)));
  bio(m);
  if (!candidate) bondUp(m);
  return m;
}
const attr = (m, name) => ATTR[name].filter(a => m.actions[a] > 0).length;

function newRun(opts) {
  opts = opts || {};
  S = { cycle: 1, phase: 'jobs', coin: 4, gear: 1, intel: 0, rep: 0, heat: 0, wanted: 0,
    crew: [], loc: {}, dheat: {}, fac: {}, rel: {}, offers: [], dt: {}, log: [], fallen: [], report: [], flash: [],
    nextId: 1, over: null, scoresDone: 0, inHeist: false, recruitClock: 0, ups: {} };
  Object.values(LOCS).forEach(L => (S.loc[L.id] = { owner: L.owner0 }));
  Object.keys(DIST).forEach(d => (S.dheat[d] = 0));
  Object.keys(FACTIONS).forEach(f => (S.fac[f] = { status: 0, goal: null, stalled: false }));
  if (opts.classic) START_RELS.forEach(([a, b, v]) => setRel(a, b, v));
  else {
    // a different city: who holds what outside Rook's End, and who hates whom
    const ids = Object.keys(LOCS).filter(id => LOCS[id].d !== 'rooksend' && !['watch', 'you'].includes(LOCS[id].owner0));
    const owners = shuffle(ids.map(id => LOCS[id].owner0));
    ids.forEach((id, i) => (S.loc[id].owner = owners[i]));
    const fs = Object.keys(FACTIONS).filter(f => f !== 'watch'), pairs = [];
    fs.forEach((a, i) => fs.slice(i + 1).forEach(b => pairs.push([a, b])));
    const vals = START_RELS.map(r => r[2]);
    shuffle(pairs).slice(0, vals.length).forEach(([a, b], i) => setRel(a, b, vals[i]));
  }
  S.mod = opts.classic ? null : opts.mod || null;
  if (S.mod === 'war') { const fs = shuffle(Object.keys(FACTIONS).filter(f => f !== 'watch')); setRel(fs[0], fs[1], -3); S.warPair = [fs[0], fs[1]]; }
  S.fac.kings.status = (loadLegacy().perks || {}).kings ? 0 : -1; // you set up on their turf
  const you = makeMember('Spider'); you.isYou = true; you.traits = []; S.crew.push(you);
  const leg = opts.classic ? { perks: {} } : loadLegacy(), pk = leg.perks || {};
  const vet = leg.veteran;
  if (vet) { vet.id = nid(); S.crew.push(vet); leg.veteran = null; saveLegacy(leg); }
  const starters = (pk.fourth ? 4 : 3) - (vet ? 1 : 0);
  shuffle(Object.keys(PLAYBOOKS).filter(p => p !== 'Spider' && (!vet || p !== vet.pb))).slice(0, starters).forEach(pb => S.crew.push(makeMember(pb)));
  if (pk.coin) S.coin += 3;
  if (pk.gear) S.gear += 2;
  if (pk.intel) S.intel = 2;
  if (pk.recruit) S.recruitClock = 3;
  if (pk.vault) S.ups.vault = true;
  if (S.mod === 'lean') S.coin = 0;
  players().forEach(f => (S.fac[f].goal = pickGoal(f)));
  S.offers = genOffers();
  if (vet) log(vet.name + ', a ' + vet.pb + ' who survived the last crew, is back for more' + (vet.runsSurvived > 1 ? ' (' + vet.runsSurvived + ' crews now)' : '') + '.');
  if (S.mod) log('This run: ' + MODS[S.mod].n + '. ' + MODS[S.mod].d + (S.warPair ? ' (' + fname(S.warPair[0]) + ' and ' + fname(S.warPair[1]) + '.)' : ''));
  log('You — ' + you.name + ', the Spider — take a cold cellar in Rook\'s End, on Gutter Kings ground. Every corner of this city belongs to someone.');
}

// ---- dice for a member on an action
function diceFor(m, action) {
  let d = m.actions[action] || 0;
  if (m.harm >= 2) d -= 1;
  if (m.traumas.includes('Cold') && (action === 'sway' || action === 'consort')) d -= 1;
  if (m.traumas.includes('Soft') && (action === 'skirmish' || action === 'wreck')) d -= 1;
  if (m.traumas.includes('Reckless') && (action === 'skirmish' || action === 'wreck')) d += 1;
  if (m.traumas.includes('Unstable')) d += pick([-1, 1]);
  for (const t of m.traits) { const q = QUIRK_DICE[t]; if (q && q[1].includes(action)) d += q[0]; }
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
  const was = m.stress;
  m.stress += n;
  if (onScore && was < 6 && m.stress >= 6 && m.stress < STRESS_MAX) hsay(m, 'strain');
  if (m.stress >= STRESS_MAX) {
    if (onScore) hsay(m, 'broke');
    m.stress = 0;
    const t = pick(Object.keys(TRAUMAS).filter(t => !m.traumas.includes(t)));
    m.traumas.push(t); m.out = true;
    log(m.name + ' breaks under the strain — gains trauma: ' + t + '.');
    if (m.traumas.length >= 4) m.retiring = true;
  }
}
function addHarm(m, level) {
  // severe harm to someone already wounded is fatal
  const next = level >= 3 && m.harm >= 2 ? 4 : m.harm >= level ? m.harm + 1 : level;
  m.harm = Math.min(4, next);
  if (m.harm >= 3) m.out = true;
  return m.harm;
}
const lairId = () => Object.keys(LOCS).find(id => LOCS[id].kind === 'lair');
function addHeat(n) {
  S.heat += n;
  while (S.heat >= HEAT_MAX && S.wanted < WANTED_MAX) {
    S.heat -= HEAT_MAX; S.wanted += 1;
    // each step up, the Watch raids one of your places
    const mine = S.wanted >= 3 ? holdings('you').filter(id => LOCS[id].kind !== 'lair') : [];
    if (mine.length) { const t = pick(mine); S.loc[t].owner = 'watch'; S.stats = S.stats || {}; S.stats.raided = (S.stats.raided||0)+1; (S.flash = S.flash || []).push(t); log('Wanted level rises to ' + S.wanted + '. The Watch raids ' + LOCS[t].n + ' and shuts it down.'); }
    else log('Wanted level rises to ' + S.wanted + '. The Watch is circling.');
    if (S.wanted >= WANTED_MAX && !S.siege) { S.siege = { target: lairId(), victim: 'you', clock: 0, max: 8, watch: true }; log('The Watch lays siege to your lair. Cool things down, or hold them off.'); }
  }
  if (S.heat >= HEAT_MAX) S.heat = HEAT_MAX - 1;
  // cooling below zero brings the wanted level down
  while (S.heat < 0 && S.wanted > 0) { S.wanted -= 1; S.heat += HEAT_MAX; log('Wanted level falls to ' + S.wanted + '.'); }
  if (S.heat < 0) S.heat = 0;
  if (S.siege && S.wanted < WANTED_MAX) { S.siege = null; log('The Watch lifts the siege on your lair.'); }
}
// ================= Legacy: what outlives a run =================
const LEGACY_KEY = 'scoundrels.legacy';
const MODS = {
  plague:  { n: 'Plague year',          bonus: 2, d: 'Vices clear 1 less stress. Every job pays 1 more coin.' },
  captain: { n: 'A new Watch captain',  bonus: 2, d: 'Every job draws 1 more heat, and pays 2 more coin.' },
  war:     { n: 'Open war',             bonus: 1, d: 'Two factions start at war with each other.' },
  lean:    { n: 'Lean times',           bonus: 2, d: 'You start with no coin. Working the streets pays 1 more.' },
  fog:     { n: 'Fog season',           bonus: 1, d: 'Stealth and Occult plans +1; Assault −1.' },
  dead:    { n: 'Restless dead',        bonus: 2, d: 'Occult plans +1. A job that fails costs everyone who went 1 stress.' },
};
const modIs = k => S && S.mod === k;
const PERKS = {
  coin:    { n: 'A stash under the floor', cost: 4,  d: 'start with 3 more coin' },
  gear:    { n: 'Old tools',               cost: 3,  d: 'start with 2 more gear' },
  intel:   { n: 'An old informant',        cost: 3,  d: 'start with 2 intel' },
  recruit: { n: 'A name people know',      cost: 4,  d: 'the recruiting clock starts at 3/6' },
  kings:   { n: 'Friends on the street',   cost: 5,  d: 'the Gutter Kings start neutral, not hostile' },
  vault:   { n: 'A dry cellar',            cost: 6,  d: 'start with the hidden vault built' },
  fourth:  { n: 'Loyal muscle',            cost: 10, d: 'start with a fourth crew member' },
};
TRAITS.Veteran = 'has done this before: no −1d for stepping in out of position';
function loadLegacy() { try { const l = JSON.parse(localStorage.getItem(LEGACY_KEY)); if (l && l.wall) return l; } catch (e) {} return { notoriety: 0, perks: {}, wall: [], veteran: null, runs: 0 }; }
function saveLegacy(l) { try { localStorage.setItem(LEGACY_KEY, JSON.stringify(l)); } catch (e) {} }
function buyPerk(k) { const l = loadLegacy(), P = PERKS[k]; if (!P || l.perks[k] || l.notoriety < P.cost) return false; l.notoriety -= P.cost; l.perks[k] = true; saveLegacy(l); return true; }
const EPITAPHS = {
  dead: ['They never did learn to duck.', 'Buried without a name, which is how they wanted it.', 'The river took the body. The city took the rest.', 'Owed money to half of Rook\'s End. Nobody came to collect.', 'Someone still leaves a candle for them.'],
  gone: ['Walked out one night and didn\'t look back.', 'Last seen on a boat heading out past the lighthouse.', 'Found religion, or something like it.', 'They say they keep a tavern now, somewhere quieter.', 'The work took everything they had.'],
  end: { crackdown: 'Hanged at Gallowgate when the Watch came.', lair: 'Fled the city when the cellar fell.', nocrew: 'Drank alone in the cold cellar until the end.', win: 'Lived to see the city answer to them.', spider: 'The web died with them.' },
};
// put someone on the wall: their face, their story, how it ended
function remember(m, why, fate) {
  const l = loadLegacy();
  l.wall.unshift({ id: m.id, name: m.name, pb: m.pb, why, run: (l.runs || 0) + 1, cycle: S.cycle, scores: m.scores || 0, looks: looks(m), bio: bio(m), traumas: m.traumas.slice(), dead: /dead/.test(why),
    epitaph: fate || pick(/dead/.test(why) ? EPITAPHS.dead : EPITAPHS.gone) });
  l.wall = l.wall.slice(0, 60); saveLegacy(l);
}
// the end of a run: notoriety earned, and the Spider's fate on the wall
function settleLegacy() {
  const l = loadLegacy();
  const earned = 1 + turf() + Math.floor(S.cycle / 4) + Math.floor((S.scoresDone || 0) / 3) + (S.over === 'win' ? 5 : 0) + (S.mod && MODS[S.mod] ? MODS[S.mod].bonus : 0);
  l.notoriety += earned; l.runs = (l.runs || 0) + 1; saveLegacy(l);
  const you = spider(); if (you && S.over !== 'spider') remember(you, S.over === 'win' ? 'retired a legend' : 'the crew fell', EPITAPHS.end[S.over]);
  S.earned = earned;
}
// after a run, one survivor can carry on into the next, harder for it
function keepVeteran(id) {
  const m = S.crew.find(x => x.id === id && !x.isYou && x.harm < 4); if (!m) return null;
  const v = JSON.parse(JSON.stringify(m));
  const best = ALL_ACTIONS.filter(a => v.actions[a] > 0).sort((a, b) => v.actions[b] - v.actions[a]).slice(0, 2);
  best.forEach(a => (v.actions[a] = Math.min(4, v.actions[a] + 1)));
  if (!v.traits.includes('Veteran')) v.traits.push('Veteran');
  v.traumas = v.traumas.slice(1); v.stress = 0; v.harm = 0; v.xp = 0; v.out = false; v.spent = false; v.away = false; v.awayNext = false; v.bond = null; v.rival = null; v.lastFoe = null; v.retiring = false;
  v.runsSurvived = (v.runsSurvived || 0) + 1;
  const l = loadLegacy(); l.veteran = v; saveLegacy(l); return v;
}
function removeMember(m, why) {
  S.crew = S.crew.filter(x => x !== m);
  delete S.dt[m.id];
  S.crew.forEach(o => {
    if (o.rival === m.id) o.rival = null;
    if (o.bond !== m.id) return;
    o.bond = null;
    if (!/dead/.test(why) || o.isYou) return;
    addStress(o, 3);
    const q = m.lastFoe && FACTIONS[m.lastFoe] ? gainQuirk(o, ['Grudge'], m.lastFoe) : null;
    log(o.name + ' buries their partner (+3 stress)' + (q ? ' and swears vengeance on ' + fname(m.lastFoe) : '') + '.');
  });
  S.fallen.push({ name: m.name, pb: m.pb, why, cycle: S.cycle });
  remember(m, why);
  log(m.name + ' ' + why + '.');
}
function checkDeaths() {
  const you = spider();
  if (you && you.harm >= 4) { removeMember(you, 'is dead'); return endRun('spider'); }
  if (you && you.retiring) { removeMember(you, 'has had enough and leaves the life'); return endRun('spider'); }
  S.crew.filter(m => m.harm >= 4).forEach(m => removeMember(m, 'is dead'));
  S.crew.filter(m => m.retiring && !S.inHeist).forEach(m => removeMember(m, 'has had enough and leaves the life'));
  if (!S.over && !hands().length && S.coin < 2) endRun('nocrew');
}
function checkWin() { if (!S.over && turf() >= TURF_WIN) endRun('win'); }
let onGameOver = () => {};
function endRun(why) {
  if (S.over) return;
  S.over = why;
  settleLegacy();
  const hist = loadHistory();
  hist.unshift({ why, cycles: S.cycle, turf: turf(), rep: S.rep, scores: S.scoresDone, at: Date.now() });
  try { localStorage.setItem('scoundrels.history', JSON.stringify(hist.slice(0, 20))); localStorage.removeItem(SAVE_KEY); } catch (e) {}
  onGameOver();
}
const SAVE_KEY = 'scoundrels.save.v3';
const VERSION = '0.8';
function runSummary() {
  if (!S) return '';
  const ending = { win: 'won', crackdown: 'Watch crackdown', nocrew: 'no crew left', lair: 'lair lost', spider: 'the Spider fell' }[S.over] || 'still playing';
  return [
    'Scoundrels ' + VERSION + ' — ' + ending + ' at cycle ' + S.cycle,
    'Places held ' + turf() + '/' + TURF_WIN + (S.stats ? ' · taken ' + (S.stats.seized || 0) + ', lost to factions ' + (S.stats.lost || 0) + ', raided ' + (S.stats.raided || 0) : '') + ' · jobs ' + S.scoresDone + ' · coin ' + S.coin + ' · heat ' + S.heat + ' · wanted ' + S.wanted,
    'Standing: ' + players().map(f => FACTIONS[f].short + ' ' + S.fac[f].status).join(', '),
    'Crew: ' + S.crew.map(m => m.name + ' (' + m.pb + (m.isYou ? ', you' : '') + ', stress ' + m.stress + (m.harm ? ', ' + HARM[m.harm] : '') + ')').join('; '),
    S.fallen.length ? 'Lost: ' + S.fallen.map(f => f.name + ' (' + f.why + ')').join('; ') : '',
  ].filter(Boolean).join('\n');
}
function loadHistory() { try { return JSON.parse(localStorage.getItem('scoundrels.history') || '[]'); } catch (e) { return []; } }
function save() { if (S.over || S.inHeist) return; try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch (e) {} }
function load() { try { const s = JSON.parse(localStorage.getItem(SAVE_KEY)); if (s && s.fac) { S = s; return true; } } catch (e) {} return false; }

// ================= Factions =================
// How much faction f wants to hurt whoever owns location id (higher = more)
function grudge(f, id) { const o = owner(id); return o === 'you' ? -S.fac[f].status : -rel(f, o); }
function pickGoal(f) {
  const mine = holdings(f); if (!mine.length) return null;
  const myD = new Set(mine.map(id => LOCS[id].d));
  const reach = new Set([...myD, ...[...myD].flatMap(near)]);
  const cands = Object.keys(LOCS).filter(id => {
    const o = owner(id), L = LOCS[id];
    if (o === f || o === 'watch' || !reach.has(L.d)) return false;
    if (L.kind === 'lair' && S.fac[f].status > -2) return false; // only an open war goes after your lair
    if (o !== 'you' && rel(f, o) >= 2) return false;              // never attack real allies
    return true;
  });
  if (!cands.length) return null;
  const top = Math.max(...cands.map(id => grudge(f, id)));
  const t = pick(cands.filter(id => grudge(f, id) >= top - 1));
  const v = owner(t);
  return { target: t, victim: v, clock: 0, max: LOCS[t].kind === 'lair' ? 8 : v === 'you' ? 6 : FACTIONS[v].tier >= 3 ? 8 : 6 };
}
// the mover's place nearest to a target: where its arrow starts
function nearestHolding(f, id) {
  const B = placePos(id);
  const mine = f === 'watch' ? Object.keys(LOCS).filter(x => LOCS[x].kind === 'watchhouse') : holdings(f).filter(x => x !== id);
  return mine.sort((a, b) => Math.hypot(placePos(a)[0] - B[0], placePos(a)[1] - B[1]) - Math.hypot(placePos(b)[0] - B[0], placePos(b)[1] - B[1]))[0] || null;
}
function factionTurn() {
  const R = []; S.flash = [];
  if (S.siege) {
    const r = roll(3), g = S.siege; g.clock = Math.min(g.max, g.clock + (r.best === 6 ? 3 : r.best >= 4 ? 2 : 1));
    if (g.clock >= g.max) { R.push({ f: 'watch', loc: g.target, from: nearestHolding('watch', g.target), t: 'The Watch breaks down the door of ' + LOCS[g.target].n + '.', bad: true }); S.report = R; S.lastTurn = { cycle: S.cycle, items: R }; endRun('crackdown'); return R; }
    R.push({ f: 'watch', loc: g.target, from: nearestHolding('watch', g.target), t: 'The Watch tightens the siege on ' + LOCS[g.target].n + ': ' + g.clock + '/' + g.max + '.', bad: true });
  }
  // owners shore up places you're trying to take
  for (const [id, c] of Object.entries(claims())) {
    const o = owner(id);
    if (o === 'you') { delete claims()[id]; continue; }
    if (o === 'watch' || !alive(o) || S.fac[o].stalled || c.hit === S.cycle) continue;
    c.clock -= 1;
    if (c.clock <= 0) { delete claims()[id]; R.push({ f: o, loc: id, t: cap(fname(o)) + ' secure ' + LOCS[id].n + ' again. Your claim on it is gone.' }); }
    else R.push({ f: o, loc: id, t: cap(fname(o)) + ' shore up ' + LOCS[id].n + ': your clock falls to ' + c.clock + '/' + c.max + '.' });
  }
  for (const f of shuffle(players())) {
    const F = S.fac[f];
    if (!F.goal || owner(F.goal.target) !== F.goal.victim) F.goal = pickGoal(f);
    if (!F.goal) continue;
    const g = F.goal, L = LOCS[g.target], from = nearestHolding(f, g.target);
    if (F.stalled) { F.stalled = false; R.push({ f, t: cap(fname(f)) + ' are still picking up the pieces after your sabotage.' }); continue; }
    const r = roll(FACTIONS[f].tier);
    let ticks = r.best === 6 ? 3 : r.best >= 4 ? 2 : 1;
    if (g.victim !== 'you' && rel(f, g.victim) <= -3) ticks++;
    if (g.victim === 'you' && F.status <= -3) ticks++;
    g.clock = Math.min(g.max, g.clock + ticks);
    if (g.clock >= g.max) {
      S.loc[g.target].owner = f; S.flash.push(g.target);
      if (g.victim === 'you') {
        S.stats = S.stats || { seized: 0, lost: 0 }; S.stats.lost++;
        if (!g.retake) setStatus(f, F.status - 1);
        R.push({ f, loc: g.target, from, t: cap(fname(f)) + (g.retake ? ' take back ' : ' take ') + L.n + ' in ' + DIST[L.d].n + ' from you!', bad: true });
        if (L.kind === 'lair') { R.push({ f, loc: g.target, t: 'Your lair has fallen.', bad: true }); S.report = R; S.lastTurn = { cycle: S.cycle, items: R }; endRun('lair'); return R; }
      } else {
        setRel(f, g.victim, rel(f, g.victim) - 1);
        R.push({ f, loc: g.target, from, t: cap(fname(f)) + ' seize ' + L.n + ' in ' + DIST[L.d].n + ' from ' + fname(g.victim) + '.' });
        if (!alive(g.victim)) R.push({ f: g.victim, t: cap(fname(g.victim)) + ' have lost their last holding. They are finished.', bad: true });
      }
      F.goal = pickGoal(f);
    } else {
      R.push({ f, loc: g.target, from, t: cap(fname(f)) + ' move on ' + L.n + ' (' + (g.victim === 'you' ? 'yours' : FACTIONS[g.victim].short) + '): ' + g.clock + '/' + g.max + '.', warn: g.victim === 'you' });
    }
  }
  // the city shifts: common enemies draw factions together, old feuds flare
  const P = players();
  for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
    const a = P[i], b = P[j];
    const common = P.find(c => c !== a && c !== b && rel(a, c) <= -2 && rel(b, c) <= -2);
    if (common && rel(a, b) < 2 && rnd() < 0.3) { setRel(a, b, rel(a, b) + 1); R.push({ f: a, pair: [a, b], t: cap(fname(a)) + ' and ' + fname(b) + ' find common cause against ' + fname(common) + '.' }); }
  }
  if (P.length >= 2 && rnd() < 0.5) {
    const [a, b] = shuffle(P);
    setRel(a, b, rel(a, b) - 1);
    R.push({ f: a, pair: [a, b], t: 'A brawl between ' + fname(a) + ' and ' + fname(b) + ' leaves bad blood (' + RELW[rel(a, b)] + ').' });
  }
  // grudges against you get acted on
  P.filter(f => S.fac[f].status <= -2 && (!S.fac[f].goal || S.fac[f].goal.victim !== 'you')).forEach(f => {
    const g = pickGoal(f); if (g && g.victim === 'you') { S.fac[f].goal = g; R.push({ f, loc: g.target, from: nearestHolding(f, g.target), warn: true, t: cap(fname(f)) + ' turn their attention to you: they want ' + LOCS[g.target].n + '.', warn: true }); }
  });
  S.report = R;
  S.lastTurn = { cycle: S.cycle, items: R };
  return R;
}

// ================= Jobs =================
function makeJob(type, target, client, third) {
  const o = owner(target), L = LOCS[target], tier = FACTIONS[o].tier;
  const fee = client ? 2 + tier : 0;
  const loot = type === 'rob' ? 2 + 2 * tier + (KINDS[L.kind].coin || 0) : type === 'seize' ? 1 + tier : 0;
  const title = JOBS[type].n + ' ' + L.n;
  return { id: nid(), type, target, victim: o, client: client || null, third: third || null, tier,
    payout: fee + loot + (modIs('plague') ? 1 : 0) + (modIs('captain') ? 2 : 0), rep: 1 + tier, heat: 2 + Math.ceil(tier / 2) + (modIs('captain') ? 1 : 0),
    weak: pick(Object.keys(PLANS).filter(p => !(DEFENCES[o] || { strong: [] }).strong.includes(p) && !((PLACE_MODS[L.kind] || {})[p] < 0))), name: title, district: L.d };
}
function genOffers() {
  const out = [], P = players();
  for (let tries = 0; out.length < 3 && tries < 40; tries++) {
    const clients = P.filter(c => S.fac[c].status >= -1);
    if (!clients.length) break;
    const c = pick(clients);
    const enemies = P.filter(t => t !== c && rel(c, t) <= 0).sort((a, b) => rel(c, a) - rel(c, b));
    if (!enemies.length) continue;
    const t = rnd() < 0.7 ? enemies[0] : pick(enemies);
    const locs = holdings(t).filter(id => LOCS[id].kind !== 'watchhouse');
    if (!locs.length) continue;
    const target = pick(locs);
    if (out.some(j => j.target === target)) continue;
    const type = pick(['rob', 'rob', 'sabotage', 'seize', 'frame']);
    let third = null;
    if (type === 'frame') { const th = P.filter(x => x !== c && x !== t); if (!th.length) continue; third = pick(th); }
    out.push(makeJob(type, target, c, third));
  }
  return out;
}
const claims = () => (S.claims = S.claims || {});
const claimMax = id => { const F = FACTIONS[owner(id)]; return !F ? 4 : F.tier >= 3 ? 6 : F.tier === 2 ? 4 : 4; };
function jobEffects(j) {
  const v = fname(j.victim);
  const e = [];
  if (j.type === 'rob') e.push('+' + j.payout + ' coin', v + ' −1');
  if (j.type === 'sabotage') e.push(v + ' lose 3 progress and a turn', v + ' −1');
  if (j.type === 'seize') { const c = claims()[j.target]; e.push('+3–4 on your clock to take it (now ' + (c ? c.clock : 0) + '/' + claimMax(j.target) + ')', v + ' −1'); }
  if (j.type === 'frame') e.push(v + ' and ' + fname(j.third) + ' −2 to each other', 'you stay clean (unless it goes loud)');
  if (j.type === 'seize') e.push('+' + (1 + j.tier) + ' coin from the till');
  if (j.client) e.push(fname(j.client) + ' +1' + (j.type !== 'rob' ? ', pay ' + (2 + j.tier) + ' coin' : ''));
  return e.join(' · ');
}
function engagementDice(j, plan) {
  const parts = [['base', 1]];
  if (S.intel) parts.push(['intel', Math.min(2, S.intel)]);
  if (has('informants')) parts.push(['informants', 1]);
  if (j.client && S.fac[j.client].status >= 2) parts.push(['friends inside', 1]);
  if (plan === j.weak && S.intel) parts.push(['weakness', 1]);
  if (j.tier >= 3) parts.push(['hard target', -1]);
  if (S.dheat[j.district] >= 3) parts.push(['local heat', -1]);
  parts.push(...approachMods(j, plan));
  return { n: parts.reduce((a, p) => a + p[1], 0), parts };
}
function applyJob(j, outcome, loud) {
  const v = j.victim, lines = [];
  if (outcome === 'success') {
    if (j.type === 'rob') setStatus(v, S.fac[v].status - 1);
    if (j.type === 'sabotage') { const g = S.fac[v].goal; if (g) g.clock = Math.max(0, g.clock - 3); S.fac[v].stalled = true; setStatus(v, S.fac[v].status - 1); lines.push(cap(fname(v)) + '\'s plans are in ruins.'); }
    if (j.type === 'seize') setStatus(v, S.fac[v].status - 1);
    if (j.type === 'frame') {
      setRel(v, j.third, rel(v, j.third) - 2);
      lines.push(cap(fname(v)) + ' blame ' + fname(j.third) + '. They are now ' + RELW[rel(v, j.third)] + ' them.');
      if (loud) { setStatus(v, S.fac[v].status - 1); lines.push('But it went loud — ' + fname(v) + ' suspect you too.'); }
    }
    if (j.client) setStatus(j.client, S.fac[j.client].status + 1);
  } else {
    if (outcome !== 'abort') { setStatus(v, S.fac[v].status - 1); lines.push(cap(fname(v)) + ' know it was you.'); }
    if (j.client) { setStatus(j.client, S.fac[j.client].status - 1); lines.push(cap(fname(j.client)) + ' are disappointed in you.'); }
  }
  // a seize job ticks your clock on the place; when it fills, the place is yours
  if (j.type === 'seize' && j.ticks) {
    const c = claims()[j.target] = claims()[j.target] || { clock: 0, max: claimMax(j.target) };
    c.clock = Math.min(c.max, c.clock + j.ticks); c.hit = S.cycle;
    if (c.clock >= c.max) {
      delete claims()[j.target];
      S.loc[j.target].owner = 'you'; S.flash = [j.target]; setStatus(v, S.fac[v].status - 1);
      S.stats = S.stats || { seized: 0, lost: 0 }; S.stats.seized++;
      lines.push(LOCS[j.target].n + ' is yours now.');
      if (!alive(v)) lines.push(cap(fname(v)) + ' have lost their last holding. They are finished.');
      else {
        S.fac[v].goal = { target: j.target, victim: 'you', clock: 0, max: 8, retake: true };
        lines.push(cap(fname(v)) + ' want it back and are already moving on it (0/8). Defend it in downtime, or sabotage them.');
      }
    } else lines.push('Your clock on ' + LOCS[j.target].n + ': +' + j.ticks + ' (' + c.clock + '/' + c.max + '). ' + cap(fname(v)) + ' will try to shore it up.');
  }
  return lines;
}

// ---- entanglements: the city pushes back after every job
function entanglement() {
  const r = d6() + Math.floor(S.heat / 3) + S.wanted;
  const enemies = players().filter(f => S.fac[f].status <= -1).sort((a, b) => S.fac[a].status - S.fac[b].status);
  if (r <= 3) return { t: 'A quiet stretch. Nobody comes knocking.' };
  if (r === 4) { const m = pick(S.crew); addStress(m, 2); return { t: 'Bad dreams and worse company: ' + m.name + ' +2 stress.' }; }
  if (r === 5) return { t: 'A Watch sergeant comes round with his hand out.', choice: [{ k: 'pay', t: 'Pay him (2 coin)' }, { k: 'refuse', t: 'Refuse (+2 heat)' }], resolve: k => { if (k === 'pay' && S.coin >= 2) { S.coin -= 2; return 'You pay. He tips his cap.'; } addHeat(2); return 'He leaves, writing in his little book. +2 heat.'; } };
  if (r === 6 && enemies.length) { const f = enemies[0], m = pick(hands().length ? hands() : S.crew); addHarm(m, 2); checkDeaths(); return { t: cap(fname(f)) + ' jump ' + m.name + ' in an alley: ' + HARM[m.harm] + '.' }; }
  if (r >= 7) { const lost = Math.min(S.coin, 3); S.coin -= lost; addHeat(1); return { t: 'The Watch raid one of your haunts: −' + lost + ' coin, +1 heat.' }; }
  addHeat(1); return { t: 'Loose talk in the taverns: +1 heat.' };
}

// ---- downtime
const ONCE = ['hustle', 'acquire', 'info', 'lielow', 'recruit'];
const RECRUIT_MAX = 6;
const PROMO_AT = 4;
// is activity k (for faction f) already claimed by another downtime slot this cycle?
function dtTaken(k, f, exceptKey) {
  if (!ONCE.includes(k) && k !== 'court' && k !== 'defend') return false;
  return Object.entries(S.dt).some(([key, p]) => key !== exceptKey && p && p.k === k && (!['court', 'defend'].includes(k) || p.f === f));
}
function dtOK(m, k) {
  if (m.away) return false;
  if (m.spent && !['vice', 'recover'].includes(k)) return false;
  if (m.harm >= 3 && !['recover', 'vice'].includes(k)) return false;
  if (k === 'recover' && (m.harm === 0 || (!has('infirmary') && !hasUp('surgeon') && S.coin < 1))) return false;
  if (k === 'vice' && m.stress === 0) return false;
  if (k === 'defend' && (m.isYou || !threats().length)) return false;
  if (k === 'recruit' && (hands().length >= 5 || !freePlaybooks().length || S.candidates)) return false;
  return true;
}
function dtWhyNot(m, k) {
  if (m.away) return 'away: ' + m.away;
  if (m.spent && !['vice', 'recover'].includes(k)) return 'back from the job';
  if (m.harm >= 3 && !['recover', 'vice'].includes(k)) return 'too hurt';
  if (k === 'recover') return m.harm === 0 ? 'not hurt' : 'needs 1 coin';
  if (k === 'vice') return 'no stress';
  if (k === 'defend') return m.isYou ? 'the crew does this, not you' : 'nothing under threat';
  if (k === 'recruit') return S.candidates ? 'choose your recruit first' : 'crew is full';
  return '';
}
function runDowntime() {
  const lines = [];
  const jobs = [];
  for (const m of S.crew) { jobs.push([m, S.dt[m.id]]); if (m.isYou) jobs.push([m, S.dt['b' + m.id]]); }
  const claimed = new Set();
  for (const [m, plan] of jobs) {
    if (!plan || !S.crew.includes(m) || !dtOK(m, plan.k)) continue;
    const claim = ['court', 'defend'].includes(plan.k) ? plan.k + ':' + plan.f : plan.k;
    if ((ONCE.includes(plan.k) || ['court', 'defend'].includes(plan.k)) && claimed.has(claim)) continue;
    claimed.add(claim);
    const A = DT[plan.k];
    const R = A.a ? roll(bestAction(m, A.a).d + (m.isYou && plan.k === 'court' ? 1 : 0) + (plan.k === 'defend' && hasUp('doors') ? 1 : 0)) : null;
    const res = R ? ' (' + showDice(R) + ')' : '';
    switch (plan.k) {
      case 'vice': {
        const V = VICE_INFO[m.vice] || { at: 'somewhere', cost: 0 };
        const r = roll(Math.min(attr(m, 'insight'), attr(m, 'prowess'), attr(m, 'resolve')));
        let clear = r.best + (hasT(m, 'Iron gut') ? 1 : 0) + (has('tavern') ? 1 : 0) - (m.traumas.includes('Obsessed') ? 1 : 0) + (m.vice === 'Luxury' ? 1 : 0) - (modIs('plague') ? 1 : 0);
        const vcost = V.cost + (hasT(m, 'Spendthrift') ? 1 : 0);
        const paid = S.coin >= vcost; if (paid) S.coin -= vcost; else clear = Math.floor(clear / 2);
        const over = clear > m.stress; m.stress = Math.max(0, m.stress - clear);
        let t = m.name + ' goes to ' + V.at + ' for ' + m.vice.toLowerCase() + ' (' + showDice(r) + ')' + (vcost ? (paid ? ', −' + vcost + ' coin' : ', but can\'t pay and only half-enjoys it') : '') + ': ' + (over ? 'stress cleared' : '−' + clear + ' stress');
        if (over) { addHeat(1); t += ', but overindulges and makes a scene (+1 heat)'; }
        // what else happens, sometimes
        const x = rnd(), away = why => { m.awayNext = why; t += '. ' + why.charAt(0).toUpperCase() + why.slice(1) + ': away next cycle'; };
        if (m.vice === 'Faith') { if (x < 0.25) { S.intel = Math.min(3, S.intel + 1); t += '. They find a sign (+1 intel)'; } else if (x < 0.35) away('prays through the night'); }
        if (m.vice === 'Gambling') { if (x < 0.3) { const l = Math.min(2, S.coin); S.coin -= l; t += '. Loses ' + l + ' coin at the tables'; } else if (x < 0.5) { S.coin += 2; t += '. Wins 2 coin'; } else if (x < 0.6) { addHeat(1); t += '. Owes the wrong people (+1 heat)'; } }
        if (m.vice === 'Luxury' && x < 0.15 && S.coin > 0) { S.coin -= 1; t += '. Buys something gaudy (−1 coin)'; }
        if (m.vice === 'Obligation') { if (x < 0.25) { S.rep += 1; t += '. A favour comes back (+1 rep)'; } else if (x < 0.35) away('family trouble'); }
        if (m.vice === 'Pleasure') { if (x < 0.25) { addHeat(1); t += '. Makes a scene (+1 heat)'; } else if (x < 0.35) away('doesn\'t come home'); }
        if (m.vice === 'Stupor' && x < 0.2) away('still in a haze');
        if (m.vice === 'Weird') { if (x < 0.25) { S.intel = Math.min(3, S.intel + 1); t += '. They see something (+1 intel)'; } else if (x < 0.4) { m.stress = Math.min(STRESS_MAX - 1, m.stress + 2); t += '. Something follows them home (+2 stress)'; } }
        const b = bark(m, 'vice'); lines.push(t + '.' + (b ? ' <i>' + b + '</i>' : ''));
        break;
      }
      case 'recover': if (!has('infirmary') && !hasUp('surgeon')) S.coin -= 1; m.harm = Math.max(0, m.harm - 1); m.out = false; lines.push(m.name + ' recovers: ' + (HARM[m.harm] || 'healthy') + '.'); break;
      case 'train': { const x = hasUp('training') ? 4 : 2; m.xp += x; lines.push(m.name + ' trains: +' + x + ' xp.'); break; }
      case 'acquire': { const g = R.best === 6 ? 2 : 1; S.gear = Math.min(gearMax(), S.gear + g); if (R.best <= 3) addHeat(1); lines.push(m.name + ' acquires gear' + res + ': +' + g + ' gear' + (R.best <= 3 ? ', +1 heat' : '') + '.'); break; }
      case 'info': { const g = R.best === 6 ? 2 : 1; S.intel = Math.min(3, S.intel + g); lines.push(m.name + ' gathers information' + res + ': +' + g + ' intel.'); break; }
      case 'lielow': { const h = hasUp('safehouse') ? 5 : 3; addHeat(-h); lines.push(m.name + ' keeps the crew\'s heads down: −' + h + ' heat.'); break; }
      case 'hustle': { const c = R.best === 6 ? 3 : R.best >= 4 ? 2 : 1; const c2 = c + (modIs('lean') ? 1 : 0); S.coin += c2; lines.push(m.name + ' works the streets' + res + ': +' + c2 + ' coin.'); break; }
      case 'recruit': {
        const t = R.best === 6 ? 3 : R.best >= 4 ? 2 : 1;
        S.recruitClock = Math.min(RECRUIT_MAX, (S.recruitClock || 0) + t);
        if (S.recruitClock >= RECRUIT_MAX && hands().length < 5 && freePlaybooks().length) {
          S.recruitClock = 0;
          S.candidates = freePlaybooks().map(pb => makeMember(pb, true));
          lines.push(m.name + ' asks around' + res + ' and turns up ' + S.candidates.length + ' people willing to join. Choose one.');
        } else lines.push(m.name + ' asks around' + res + ': recruiting ' + S.recruitClock + '/' + RECRUIT_MAX + '.');
        break;
      }
      case 'defend': {
        const t = threats().find(x => x.loc === plan.f); if (!t) break;
        const d = R.best === 6 ? 2 : R.best >= 4 ? 1 : 0;
        t.g.clock = Math.max(0, t.g.clock - d); S.stats = S.stats || {}; S.stats.defended = (S.stats.defended||0)+1;
        if (R.best <= 3) m.stress = Math.min(STRESS_MAX, m.stress + 2);
        lines.push(m.name + ' holds ' + LOCS[t.loc].n + ' against ' + fname(t.f) + res + ': their clock −' + d + ' (' + t.g.clock + '/' + t.g.max + ')' + (R.best <= 3 ? ', +2 stress' : '') + '.');
        break;
      }
      case 'court': {
        const f = plan.f;
        if (f === 'watch') { const h = R.best === 6 ? 4 : R.best >= 4 ? 3 : 1; addHeat(-h); lines.push(m.name + ' greases palms at the Watch house' + res + ': −' + h + ' heat.'); break; }
        if (!alive(f)) break;
        if (R.best >= 4) { setStatus(f, S.fac[f].status + 1); if (R.best < 6) S.coin = Math.max(0, S.coin - 1); lines.push(m.name + ' courts ' + fname(f) + res + ': standing now ' + STATUS[S.fac[f].status] + (R.best < 6 ? ' (cost 1 coin in gifts)' : '') + '.'); }
        else lines.push(m.name + ' courts ' + fname(f) + res + ', but they aren\'t interested.');
        break;
      }
    }
    if (m.xp >= 4) { m.xp -= 4; const opts = ALL_ACTIONS.filter(a => m.actions[a] < 3); const a = pick(opts.filter(x => m.actions[x] > 0).concat(opts)); if (!a) continue; m.actions[a]++; lines.push(m.name + ' improves ' + cap(a) + ' to ' + m.actions[a] + '.'); }
  }
  S.dt = {};
  checkDeaths();
  lines.forEach(l => log(l));
  return lines;
}


// ---- the start of each cycle: income, upkeep, heat cools, new offers
function newCycle() {
  S.cycle++;
  Object.values(S.fac).forEach(F => { if (F.seen) Object.keys(F.seen).forEach(p => (F.seen[p] = Math.max(0, F.seen[p] - 1))); });
  const mine = holdings('you');
  const coin = mine.reduce((a, id) => a + (KINDS[LOCS[id].kind].coin || 0), 0);
  const gear = mine.filter(id => LOCS[id].kind === 'warehouse').length;
  const rep = mine.filter(id => LOCS[id].kind === 'shrine').length;
  const cost = upkeep();
  S.coin += coin; S.gear = Math.min(gearMax(), S.gear + gear); S.rep += rep;
  if (hasUp('eyes')) S.intel = Math.min(3, S.intel + 1);
  const allies = players().filter(f => S.fac[f].status >= 3).length; S.coin += allies;
  if (S.coin >= cost) { S.coin -= cost; log('Turf pays ' + (coin + allies) + ' coin' + (gear ? ', ' + gear + ' gear' : '') + '; upkeep costs ' + cost + '.'); }
  else { S.coin = 0; S.crew.forEach(m => addStress(m, 2)); log('You can\'t cover upkeep. The crew grumbles (+2 stress each).'); }
  if (S.coin > purse()) { const lost = S.coin - purse(); S.coin = purse(); log('You can only keep ' + purse() + ' coin hidden; ' + lost + ' goes on drink, bribes and sticky fingers.' + (hasUp('vault') ? '' : ' A vault would hold more.')); }
  Object.keys(S.dheat).forEach(d => (S.dheat[d] = Math.max(0, S.dheat[d] - 1)));
  addHeat(-1); // the city forgets, slowly
  S.crew.forEach(m => { m.out = m.harm >= 3; m.spent = false; m.away = m.awayNext || false; m.awayNext = false; if (m.away) log(m.name + ' is away this cycle: ' + m.away + '.'); });
  S.offers = genOffers();
  S.phase = 'jobs';
  checkDeaths();
  save();
}

// ================= Heists =================
let H = null;
const POS = ['controlled', 'risky', 'desperate'];
// assign: role index -> member id (or null). Older callers may pass an array of ids; they fill roles in order.
function autoAssign(plan, ids) {
  const roles = PLANS[plan].roles, out = {}, used = new Set();
  const pool = ids.map(member).filter(m => m && !m.isYou && m.harm < 3 && !m.away);
  roles.forEach((r, i) => {
    const best = pool.filter(m => !used.has(m.id)).sort((a, b) => bestAction(b, r.a).d - bestAction(a, r.a).d)[0];
    out[i] = best ? best.id : null; if (best) used.add(best.id);
  });
  return out;
}
async function runHeist(job, plan, assign) {
  if (Array.isArray(assign)) assign = autoAssign(plan, assign);
  const roles = PLANS[plan].roles;
  const crew = [...new Set(Object.values(assign).filter(Boolean))].map(member).filter(m => m && !m.isYou);
  crew.forEach(m => { m.out = false; m.luckUsed = false; });
  S.inHeist = true;
  const n = Math.min(4, 2 + job.tier), order = shuffle([0, 1, 2]);
  const pool = Array.from({ length: n }, (_, i) => { const ri = i < 3 ? order[i] : rint(0, 2), r = roles[ri]; return { n: pick(r.obs), a: r.a, role: ri }; });
  H = { job, plan, crew, assign, alarm: 0, alarmMax: 4 + (crew.some(m => hasT(m, 'Light step')) ? 1 : 0), pos: 1, obstacles: pool.map(o => ({ ...o, done: false })), cur: 0,
    flashbacks: hasUp('armoury') ? 3 : 2, bonusCoin: 0, heatExtra: plan === 'assault' ? 2 : 0, aborted: false, lines: [] };
  const say = (t, cls) => { H.lines.push({ t, cls }); ui.heistUpdate(); };
  say('You send ' + crew.map(m => m.name.split(' ')[0]).join(', ') + ' against ' + LOCS[job.target].n + ' in ' + DIST[job.district].n + '. The plan: ' + PLANS[plan].n + '. You watch from the shadows.', 'sys');
  if (crew.length) hsay(pick(crew), 'start');
  await ui.wait();
  const net = approachNet(job, plan);
  H.edge = Math.sign(net);
  if (S.fac[job.victim]) { const sn = (S.fac[job.victim].seen = S.fac[job.victim].seen || {}); sn[plan] = Math.min(4, (sn[plan] || 0) + 2); }
  const tracker = crew.find(m => hasT(m, 'Tracker'));
  const ed = engagementDice(job, plan).n + (tracker ? 1 : 0);
  if (tracker) say(tracker.name + ' has been tracking them for days (+1d).', 'sys');
  const er = roll(ed);
  H.pos = er.best === 6 ? 0 : er.best >= 4 ? 1 : 2;
  S.intel = 0;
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
      // whoever holds the role does it; if they're not there, someone else steps in out of position
      let best = null; const notes = [];
      const holder = ob.role != null ? member(H.assign[ob.role]) : null;
      if (holder && active.includes(holder)) best = { m: holder, ...bestAction(holder, ob.a) };
      else {
        for (const m of active) { const b = bestAction(m, ob.a); if (!best || b.d > best.d || (b.d === best.d && m.stress < best.m.stress)) best = { m, ...b }; }
        if (ob.role != null && !best.m.traits.includes('Veteran')) { best.d = Math.max(0, best.d - 1); notes.push((holder ? holder.name.split(' ')[0] + ' is down, ' : 'no ' + roles[ob.role].n + ', ') + 'out of position −1d'); }
      }
      const m = best.m; let dice = best.d;
      if (m.bond && active.some(o => o.id === m.bond)) { dice++; notes.push('old partners +1d'); }
      if (H.edge > 0) { dice++; notes.push('the plan fits +1d'); }
      if (hasT(m, 'Grudge') && m.grudge === job.victim) { dice++; notes.push(m.name.split(' ')[0] + ' hates them +1d'); }
      if (hasT(m, 'Jumpy') && H.pos === 2) { dice = Math.max(0, dice - 1); notes.push('jumpy −1d'); }
      if (H.edge < 0 && ob.role != null) { dice = Math.max(0, dice - 1); notes.push('they\'re ready for this −1d'); }
      if (dice <= 1 && !m.traumas.includes('Paranoid')) {
        const helper = active.filter(o => o !== m && o.rival !== m.id && (o.actions[best.a] || 0) > 0 && o.stress < STRESS_MAX - 2)[0];
        if (helper) { dice++; if (!hasT(helper, 'Loyal')) addStress(helper, 1, true); notes.push(helper.name.split(' ')[0] + ' assists +1d'); }
      }
      say('<b>' + ob.n + '</b>' + (ob.role != null ? ' <span class="role">' + roles[ob.role].n + '</span>' : '') + ' — ' + m.name + ' tries to ' + cap(best.a) + ' (' + POS[H.pos] + ', ' + dice + 'd' + (notes.length ? '; ' + notes.join(', ') : '') + ')');
      await ui.wait();
      let r = roll(dice); let pushed = false, flashed = false;
      say('&nbsp;&nbsp;' + showDice(r) + ' ' + label(r), cls(r));
      if ((r.best === 6 || r.best <= 3) && rnd() < 0.6) hsay(m, r.best === 6 ? 'good' : 'bad');
      while (r.best <= 3) {
        if (m.traits.includes('Lucky') && !m.luckUsed) { m.luckUsed = true; r = roll(dice); say('&nbsp;&nbsp;Lucky! Reroll: ' + showDice(r) + ' ' + label(r), cls(r)); continue; }
        const opts = [];
        const fn = m.name.split(' ')[0], you = spider();
        if (!pushed) opts.push({ k: 'push', t: 'Lean on ' + fn + ' (+1d, ' + fn + ' takes 2 stress)' });
        if (!flashed && H.flashbacks > 0 && you) opts.push({ k: 'flash', t: 'Flashback: you planned for this (' + (S.gear > 0 ? '1 gear' : '2 of your stress') + '; +1d, controlled) [' + H.flashbacks + ' left]' });
        if (!opts.length) break;
        opts.push({ k: 'accept', t: 'Let it ride' });
        const c = await ui.choose(fn + ' is about to fail. Do you step in?', opts);
        if (c === 'push') { pushed = true; addStress(m, 2, true); dice++; r = roll(dice); say('&nbsp;&nbsp;You lean on ' + fn + ', who digs deep: ' + showDice(r) + ' ' + label(r), cls(r)); }
        else if (c === 'flash') {
          flashed = true; H.flashbacks--; if (S.gear > 0) S.gear--; else addStress(you, 2);
          H.pos = 0; dice++; r = roll(dice);
          say('&nbsp;&nbsp;<i>Flashback:</i> a week ago, you saw this coming and arranged for it. ' + showDice(r) + ' ' + label(r), cls(r));
          checkDeaths(); if (S.over) return finishHeist('abort');
        } else break;
        if (m.out) break;
      }
      if (H.pos === 2) m.xp++;
      if (r.tier === 'crit') {
        const desp = H.pos === 2; ob.done = true; H.pos = Math.max(0, H.pos - 1); H.bonusCoin++; say('&nbsp;&nbsp;Critical! Done cleanly, and a little extra in the pocket.', 'r6');
        if (desp && rnd() < 0.35) { const q = gainQuirk(m, GOOD.filter(t => t !== 'Greedy')); if (q) say('&nbsp;&nbsp;' + m.name + ' is a natural under pressure: gains <b>' + q + '</b> (' + TRAITS[q] + ').', 'r6'); }
      }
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
  const cool = (m.traits.includes('Cool-headed') ? 1 : 0) + (H.crew.some(o => hasT(o, 'Warded') && o.harm < 3) ? 1 : 0);
  const harm = async lvl => {
    const you = spider(), fn = m.name.split(' ')[0];
    const opts = [{ k: 'resist', t: fn + ' resists (rolls Prowess, ' + fn + ' takes the stress, harm −1)' }];
    if (you) opts.push({ k: 'shield', t: 'You take the fall (you roll Resolve and take the stress, harm −1)' });
    opts.push({ k: 'take', t: 'Let ' + fn + ' take it' });
    const c2 = await ui.choose(m.name + ' is about to take level ' + lvl + ' harm (' + HARM[lvl] + (lvl >= 3 && m.harm >= 2 ? ' — this would kill them' : '') + ').', opts);
    if (c2 === 'shield') {
      const r = roll(attr(you, 'resolve')); const cost = r.crit ? 0 : 6 - r.best;
      addStress(you, cost); lvl -= 1;
      say('&nbsp;&nbsp;You pull strings to cover for ' + fn + ' ' + showDice(r) + ': you take ' + cost + ' stress.', 'sys');
    }
    if (c2 === 'resist') {
      const n = attr(m, 'prowess') + (m.traits.includes('Steady') ? 1 : 0) + (hasT(m, 'Battleborn') ? 1 : 0);
      const r = roll(n); const cost = r.crit ? 0 : 6 - r.best;
      addStress(m, cost, true); lvl -= 1;
      say('&nbsp;&nbsp;' + m.name + ' resists ' + showDice(r) + ': ' + cost + ' stress.', 'sys');
      if (m.out) say('&nbsp;&nbsp;' + m.name + ' is out of the score.', 'r1');
    }
    if (lvl > 0) {
      addHarm(m, lvl); if (FACTIONS[H.job.victim]) m.lastFoe = H.job.victim;
      H.crew.filter(o => o !== m && hasT(o, 'Squeamish') && !o.out && o.harm < 3).forEach(o => { addStress(o, 1, true); say('&nbsp;&nbsp;' + o.name + ' goes pale at the sight (+1 stress).', 'r4'); });
      if (m.harm === 3 && rnd() < 0.4) { const q = gainQuirk(m, ['Jumpy', 'Squeamish']); if (q) say('&nbsp;&nbsp;' + m.name + ' won\'t be quite the same after this: <b>' + q + '</b>.', 'r1'); }
      say('&nbsp;&nbsp;' + m.name + ' is hurt: ' + HARM[m.harm] + '.', 'r1'); if (m.harm < 4) hsay(m, 'hurt'); if (m.harm >= 3) say('&nbsp;&nbsp;' + m.name + ' is out of the score.', 'r1'); }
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
  const j = H.job; const done = H.obstacles.filter(o => o.done).length;
  let coin = 0, rep = 0, heat = j.heat + H.heatExtra;
  if (outcome === 'success') { coin = j.payout + H.bonusCoin + (j.payout && has('fence') ? 1 : 0) + (hasUp('ledger') ? 1 : 0); rep = j.rep; }
  else if (outcome === 'blown') { coin = j.type === 'rob' && done * 2 >= H.obstacles.length ? Math.floor(j.payout / 2) : 0; heat += 2; }
  else if (outcome === 'routed') heat += 2;
  else if (outcome === 'abort') heat = Math.ceil(heat / 2);
  H.crew.forEach(m => {
    if (m.traits.includes('Greedy') && outcome === 'success') { coin++; heat++; }
    if (outcome === 'success') {
      if (hasT(m, 'Light-fingered') && rnd() < 0.5) coin++;
      if (hasT(m, 'Fixer')) coin++;
      m.wins = (m.wins || 0) + 1;
      if (m.wins === PROMO_AT && !m.notorious && ABILITIES[m.pb] && m.harm < 4) (S.promos = S.promos || []).push(m.id);
    }
    if (hasT(m, 'Loose lips') && rnd() < 0.5) heat++;
    if (m.traumas.includes('Vicious') || m.traumas.includes('Reckless')) heat++;
    m.out = m.harm >= 3; m.scores++; m.xp++; m.spent = true;
  });
  // what the job did to them: patched up, bickering, closer, or blaming each other
  const tales = [], back = H.crew.filter(m => m.harm < 4), fn = m => m.name.split(' ')[0];
  const medic = back.find(m => hasT(m, 'Field medic') && m.harm < 3), sick = back.filter(m => m.harm > 0).sort((a, b) => b.harm - a.harm)[0];
  if (medic && sick) { sick.harm--; if (sick.harm < 3) sick.out = false; tales.push(fn(medic) + ' patches up ' + (sick === medic ? 'their own wounds' : fn(sick)) + ' (−1 harm).'); }
  back.forEach((a, i) => back.slice(i + 1).forEach(c => {
    if (a.rival === c.id) { addStress(a, 1); addStress(c, 1); tales.push(fn(a) + ' and ' + fn(c) + ' bicker the whole way (+1 stress each).'); }
    else if (outcome === 'success' && !a.bond && !c.bond && rnd() < 0.15) { makePartners(a, c); tales.push(fn(a) + ' and ' + fn(c) + ' come home laughing. Partners now (+1d together).'); }
    else if (['blown', 'routed'].includes(outcome) && a.bond !== c.id && !a.rival && !c.rival && rnd() < 0.2) { makeRivals(a, c); tales.push(fn(a) + ' blames ' + fn(c) + ' for how it went. Rivals now.'); }
  }));
  if (modIs('dead') && outcome !== 'success') H.crew.forEach(m => { if (m.harm < 4) addStress(m, 1); });
  S.coin += coin; S.rep += rep; S.dheat[j.district] = Math.min(4, S.dheat[j.district] + 2);
  if (outcome === 'success') S.scoresDone++;
  j.ticks = outcome === 'success' ? (H.alarm >= 2 ? 3 : 4) : outcome === 'blown' && done * 2 >= H.obstacles.length ? 1 : 0;
  const effects = applyJob(j, outcome, H.alarm >= 2);
  const ups = tales.slice();
  H.crew.forEach(m => { if (m.xp >= 4) { m.xp -= 4; const opts = ALL_ACTIONS.filter(a => m.actions[a] < 3); const a = pick(opts.filter(x => m.actions[x] > 0).concat(opts)); if (!a) return; m.actions[a]++; ups.push(m.name + ' improves ' + cap(a) + ' to ' + m.actions[a] + '.'); } });
  S.offers = S.offers.filter(o => o.id !== j.id);
  const words = { success: 'The job comes off.', blown: 'The alarm is up — the crew scatters with what they can carry.', routed: 'The crew is broken and drags itself home.', abort: 'You call it off and slip away.' };
  log(j.name + ': ' + words[outcome] + ' +' + coin + ' coin, +' + rep + ' rep, +' + heat + ' heat. ' + effects.join(' '));
  S.inHeist = false;
  addHeat(heat);
  checkDeaths(); checkWin();
  H.summary = { outcome, text: words[outcome], coin, rep, heat, effects, ups, dead: H.crew.filter(m => m.harm >= 4).map(m => m.name) };
  return H.summary;
}

// ================= UI =================
const ui = { wait: () => Promise.resolve(), choose: async (q, o) => o[0].k, heistUpdate: () => {} };
if (typeof document !== 'undefined') initUI();

function initUI() {
  document.body.insertAdjacentHTML('afterbegin', '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>' +
    '<filter id="pgrit" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="1.1" numOctaves="2" seed="7" result="n"/><feColorMatrix in="n" type="saturate" values="0" result="g"/>' +
    '<feComponentTransfer in="g" result="c"><feFuncR type="linear" slope=".55" intercept=".62"/><feFuncG type="linear" slope=".55" intercept=".62"/><feFuncB type="linear" slope=".55" intercept=".62"/></feComponentTransfer>' +
    '<feBlend in="SourceGraphic" in2="c" mode="multiply" result="b"/><feComposite in="b" in2="SourceGraphic" operator="in"/></filter>' +
    '<pattern id="phatch" width="2.6" height="2.6" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><rect width=".8" height="2.6" fill="#000" opacity=".45"/></pattern>' +
    '<radialGradient id="pvig" cx="45%" cy="40%" r="70%"><stop offset="55%" stop-color="#000" stop-opacity="0"/><stop offset="100%" stop-color="#000" stop-opacity=".7"/></radialGradient></defs></svg>');
  const $ = sel => document.querySelector(sel);
  let focus = 'rooksend', tab = 'jobs', fast = false, skip = false;
  const modal = $('#modal'), box = $('#modalBox');
  const openModal = html => { box.innerHTML = html; modal.classList.remove('hidden'); };
  const closeModal = () => modal.classList.add('hidden');
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const pips = (n, max) => '<span class="pips">' + Array.from({ length: max }, (_, i) => (i < n ? '<span class="f">■</span>' : '<span class="e">□</span>')).join('') + '</span>';
  const clock = (n, max, color) => '<span class="clock">' + Array.from({ length: max }, (_, i) => '<i' + (i < n ? ' class="f"' + (color ? ' style="background:' + color + ';border-color:' + color + '"' : '') : '') + '></i>').join('') + '</span>';
  const dots = n => '●'.repeat(n);
  const first = m => esc(m.name.split(' ')[0]);
  const swatch = f => '<i class="sw" style="background:' + fcolor(f) + '"></i>';
  const fmt = f => swatch(f) + esc(f === 'you' ? 'You' : FACTIONS[f].short);
  const statusTag = f => '<span class="st' + S.fac[f].status + '">' + STATUS[S.fac[f].status] + ' (' + (S.fac[f].status > 0 ? '+' : '') + S.fac[f].status + ')</span>';
  logHook = () => renderLog();

  // ---------- panels
  function renderStats() {
    $('#stats').innerHTML = [['Cycle', S.cycle], ['Coin', S.coin + '/' + purse()], ['Gear', S.gear + '/' + gearMax()], ['Intel', S.intel], ['Rep', S.rep], ['Turf', turf() + ' / ' + TURF_WIN], ['Crew', S.crew.length]]
      .map(([k, v]) => '<span class="st">' + k + ' <b>' + v + '</b></span>').join('') +
      '<span class="st">Heat ' + clock(S.heat, HEAT_MAX) + '</span><span class="st">Wanted ' + clock(S.wanted, WANTED_MAX) + '</span>';
  }
  function memberHTML(m) {
    const top = ALL_ACTIONS.filter(a => m.actions[a] > 0).sort((a, b) => m.actions[b] - m.actions[a]).map(a => cap(a) + ' ' + dots(m.actions[a])).join(' · ');
    const rival = m.rival && member(m.rival) ? ' · <span class="trauma quirk" title="won\'t help each other; +1 stress each when on a job together">rivals with ' + first(member(m.rival)) + '</span>' : '';
    const bond = m.bond && member(m.bond) ? ' · <span class="trait">old partners with ' + first(member(m.bond)) + '</span>' : '';
    const slot = key => {
      const plan = S.dt[key] || {};
      return '<div class="dt"><select data-dt="' + key + '"><option value="">— no action —</option>' +
        Object.entries(DT).map(([k, A]) => { const taken = ONCE.includes(k) && dtTaken(k, null, key); return '<option value="' + k + '" ' + (plan.k === k ? 'selected' : '') + ' ' + (dtOK(m, k) && !taken ? '' : 'disabled') + '>' + A.n + (taken ? ' (someone\'s on it)' : !dtOK(m, k) ? ' (' + dtWhyNot(m, k) + ')' : '') + '</option>'; }).join('') + '</select>' +
        (plan.k === 'defend' ? ' <select data-dtf="' + key + '">' + threats().map(x => { const taken = dtTaken('defend', x.loc, key); return '<option value="' + x.loc + '" ' + (plan.f === x.loc ? 'selected' : '') + ' ' + (taken ? 'disabled' : '') + '>' + esc(LOCS[x.loc].n) + ' vs ' + esc(FACTIONS[x.f].short) + ' ' + x.g.clock + '/' + x.g.max + (taken ? ' (taken)' : '') + '</option>'; }).join('') + '</select>' : '') +
        (plan.k === 'court' ? ' <select data-dtf="' + key + '">' + ['watch'].concat(players()).map(f => { const taken = dtTaken('court', f, key); return '<option value="' + f + '" ' + (plan.f === f ? 'selected' : '') + ' ' + (taken ? 'disabled' : '') + '>' + esc(FACTIONS[f].short) + (taken ? ' (taken)' : '') + '</option>'; }).join('') + '</select>' : '') +
        (plan.k ? '<div class="small">' + DT[plan.k].d + (DT[plan.k].a ? ' · ' + DT[plan.k].a.map(cap).join('/') : '') + (m.isYou && plan.k === 'court' ? ' · +1d: your web of contacts' : '') + '</div>' : '') + '</div>';
    };
    const dt = S.phase === 'downtime' ? (m.spent ? '<div class="small spent">Back from the job: can only rest (vice or recover).</div>' : '') + slot(String(m.id)) + (m.isYou ? slot('b' + m.id) : '') : '';
    return '<div class="card member' + (m.isYou ? ' you' : '') + '">' +
      (m.isYou ? '<div class="youbar">You — the Spider</div><div class="small"><i>You don\'t go on jobs. You plan them, pay for flashbacks with your own nerve, and take the fall when it counts. Two downtime actions.</i></div>' : '') +
      '<div class="mtop">' + portrait(m, 58) + '<div class="mtxt"><div class="mhead"><b>' + esc(m.name) + '</b><span class="pb">' + m.pb + (m.notorious ? ' · Notorious' : '') + '</span></div>' +
      (() => { const b = bio(m); return '<div class="bio">' + esc(cap(b.past)) + ' from ' + esc(b.from) + '. ' + esc(cap(b.look)) + '; ' + esc(b.want) + '.</div></div></div>'; })() + (m.away ? '<div class="small away">Away this cycle: ' + esc(m.away) + '.</div>' : '') +
      '<div class="small">' + top + '</div>' +
      '<div class="row"><span>Stress ' + pips(m.stress, STRESS_MAX) + '</span><span class="harm' + Math.min(3, m.harm) + '">' + (HARM[m.harm] || '') + '</span></div>' +
      '<div class="small">Vice: <span class="vice" title="' + esc((VICE_INFO[m.vice] || {}).d || '') + '">' + m.vice + '</span> · XP ' + m.xp + '/4' +
      m.traits.map(t => ' · <span class="' + (isBad(t) ? 'trauma quirk' : ABILITIES[m.pb] && ABILITIES[m.pb][t] ? 'trait notorious' : 'trait') + '" title="' + esc(traitInfo(m, t)) + '">' + esc(traitName(m, t)) + '</span>').join('') + bond + rival +
      m.traumas.map(t => ' · <span class="trauma" title="' + TRAUMAS[t] + '">' + t + '</span>').join('') + '</div>' + dt + '</div>';
  }
  function renderCrew() {
    $('#crew').innerHTML = (hands().length < 5 ? clockLine(S.recruitClock || 0, RECRUIT_MAX, '#141414', '<b>Recruiting</b><br><span class="small">' + (S.phase === 'downtime' ? 'Put someone on <i>Recruit</i> to fill it; at ' + RECRUIT_MAX + ' someone new joins.' : 'Fill it with the <i>Recruit</i> downtime action.') + '</span>', 'mine recruit') : '<div class="small">The crew is full.</div>') + S.crew.map(memberHTML).join('') +
      (S.fallen.length ? '<div class="small">Gone: ' + S.fallen.map(f => esc(f.name) + ' (' + f.why.replace('is ', '').replace('has had enough and leaves the life', 'retired') + ')').join(', ') + '</div>' : '');
  }

  // ---------- the map
  // ---------- the map: built once, with a live layer on top; drag to pan, scroll to zoom
  const pts = p => p.map(q => q[0].toFixed(1) + ',' + q[1].toFixed(1)).join(' ');
  const view = { x: 0, y: 0, w: WORLD.w, h: WORLD.h };
  function fitCity() {
    const svg = $('#mapsvg'); if (!svg) return;
    const r = svg.getBoundingClientRect(); if (!r.width) return;
    const xs = GEO.coast.map(p => p[0]), ys = GEO.coast.map(p => p[1]);
    const box = { x: Math.min(...xs) - 20, y: Math.min(...ys) - 20, w: Math.max(...xs) - Math.min(...xs) + 40, h: Math.max(...ys) - Math.min(...ys) + 40 };
    const panelL = document.querySelector('.panel.left'), panelR = document.querySelector('.panel.right');
    const mobile = window.innerWidth <= 900;
    const left = !mobile && panelL && !panelL.classList.contains('collapsed') ? 324 : 12, right = !mobile && panelR && !panelR.classList.contains('collapsed') ? 414 : 12;
    const top = mobile ? 70 : 64, bottom = mobile ? 70 : 100;
    const free = { x: left, y: top, w: Math.max(150, r.width - left - right), h: Math.max(150, r.height - top - bottom) };
    const k = Math.max(box.w / free.w, box.h / free.h);
    view.w = r.width * k; view.h = r.height * k;
    view.x = box.x - free.x * k - (free.w * k - box.w) / 2; view.y = box.y - free.y * k - (free.h * k - box.h) / 2;
    applyView();
  }
  // building styles per district: lot spacing, footprint and height ranges, how full the lots are, and extras
  const STYLE = {
    spires:       { sp: [34, 30], w: [14, 20], d: [14, 20], h: [26, 58], fill: .8, spire: .35 },
    saltquay:     { sp: [56, 30], w: [40, 50], d: [18, 22], h: [9, 14], fill: .85, crates: .3 },
    gildmoor:     { sp: [40, 36], w: [26, 32], d: [24, 30], h: [18, 26], fill: .85, dome: 1 },
    hollowmere:   { sp: [36, 32], w: [14, 22], d: [12, 18], h: [10, 18], fill: .55, spire: .12, graves: 1 },
    magistry:     { sp: [52, 44], w: [36, 44], d: [30, 36], h: [22, 30], fill: .8, plaza: 1 },
    rooksend:     { sp: [21, 19], w: [12, 16], d: [11, 14], h: [7, 13], fill: .92, crooked: 1 },
    lanternside:  { sp: [20, 26], w: [11, 14], d: [16, 20], h: [14, 22], fill: .85, lamps: 1 },
    gutterlights: { sp: [22, 20], w: [12, 17], d: [10, 15], h: [7, 16], fill: .88, stalls: 1, lamps: 1 },
    tallowrow:    { sp: [48, 36], w: [32, 40], d: [24, 28], h: [12, 16], fill: .85, chimney: .6 },
    cinderhill:   { sp: [50, 40], w: [34, 42], d: [26, 32], h: [13, 18], fill: .7, chimney: .8, slag: 1 },
    fenmarch:     { sp: [46, 40], w: [10, 14], d: [9, 12], h: [4, 7], fill: .35, reeds: 1 },
    gallowgate:   { sp: [24, 21], w: [13, 17], d: [11, 15], h: [7, 12], fill: .85, prison: 1 },
  };
  const f1 = n => n.toFixed(1);
  const P = pts => 'M' + pts.map(p => f1(p[0]) + ' ' + f1(p[1])).join('L') + 'Z';
  function cityLayer(k) {
    const I = GEO.info[k], cell = GEO.cells[k], st = STYLE[k], rnd = mulberry(k.length * 7919 + k.charCodeAt(0) * 131 + k.charCodeAt(1));
    const R = (a, b) => a + rnd() * (b - a);
    const a = (I.ang * Math.PI) / 180, u = [Math.cos(a), Math.sin(a)], v = [-Math.sin(a), Math.cos(a)];
    const pins = I.places, lbl = I.label;
    // keep lots clear of avenues, pins, the district name and the edge
    const avenues = I.avenues.map(d => { const r = (d * Math.PI) / 180; return [Math.cos(r), Math.sin(r)]; });
    const nearAvenue = (p, pad) => avenues.some(([dx, dy]) => Math.abs((p[0] - I.c[0]) * dy - (p[1] - I.c[1]) * dx) < 9 + pad);
    const edgeDist = p => { let m = 1e9; for (let i = 0; i < cell.length; i++) { const A = cell[i], B = cell[(i + 1) % cell.length], dx = B[0] - A[0], dy = B[1] - A[1], L = dx * dx + dy * dy, t = Math.max(0, Math.min(1, ((p[0] - A[0]) * dx + (p[1] - A[1]) * dy) / L)); m = Math.min(m, Math.hypot(p[0] - A[0] - t * dx, p[1] - A[1] - t * dy)); } return m; };
    const rp = GEO.riverPts;
    const riverDist = p => { let m = 1e9; for (let i = 0; i < rp.length - 1; i++) { const A = rp[i], B = rp[i + 1], dx = B[0] - A[0], dy = B[1] - A[1], L = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((p[0] - A[0]) * dx + (p[1] - A[1]) * dy) / L)); m = Math.min(m, Math.hypot(p[0] - A[0] - t * dx, p[1] - A[1] - t * dy)); } return m; };
    const dry = (p, pad) => inside(p, cell) && edgeDist(p) >= pad && riverDist(p) >= 42 + pad;
    // every corner of the footprint and the roof (and the tip of a spire) on dry land in this district
    const fits = b => { const F = corners(b), top = b.h + (b.spire ? Math.max(b.w, b.d) * 1.6 : 0) + (b.chimney ? 40 : 0); return F.every(p => dry(p, 5) && dry([p[0], p[1] - top], 5)); };
    const open = [];                               // open ground: plazas, gardens, fields, yards
    pins.forEach(p => open.push([p[0], p[1], 30]));
    open.push([lbl[0], lbl[1] - 8, 0, 120, 26]);   // a box around the district name
    const extras = [], blds = [];
    const sq = (c, r) => (Math.abs(c[0] - lbl[0]) < 120 && Math.abs(c[1] - lbl[1] + 8) < 30);
    const isOpen = c => sq(c) || open.some(o => o[2] && Math.hypot(c[0] - o[0], c[1] - o[1]) < o[2]);
    // landmark spaces first
    const spot = (dx, dy) => [I.c[0] + u[0] * dx + v[0] * dy, I.c[1] + u[1] * dx + v[1] * dy];
    const freeSpot = () => { for (let t = 0; t < 40; t++) { const p = spot(R(-150, 150), R(-110, 110)); if (dry(p, 50) && !isOpen(p) && !nearAvenue(p, 30)) return p; } return null; };
    if (st.plaza) { const p = freeSpot(); if (p) { open.push([p[0], p[1], 52]); extras.push('<circle class="plaza" cx="' + f1(p[0]) + '" cy="' + f1(p[1]) + '" r="46"/>' + prism(p, 6, 6, 46, 0, 'obelisk')); } }
    if (st.graves) { const p = freeSpot(); if (p) { open.push([p[0], p[1], 58]); let g = '<circle class="garden" cx="' + f1(p[0]) + '" cy="' + f1(p[1]) + '" r="52"/>'; for (let t = 0; t < 34; t++) { const q = [p[0] + R(-40, 40), p[1] + R(-40, 40)]; if (Math.hypot(q[0] - p[0], q[1] - p[1]) < 44) g += '<path class="grave" d="M' + f1(q[0]) + ' ' + f1(q[1] - 7) + 'v9M' + f1(q[0] - 3) + ' ' + f1(q[1] - 4) + 'h6"/>'; } extras.push(g); } }
    if (st.slag) for (let n = 0; n < 3; n++) { const p = freeSpot(); if (!p) break; open.push([p[0], p[1], 40]); extras.push('<path class="slag" d="M' + f1(p[0] - 36) + ' ' + f1(p[1] + 12) + ' Q' + f1(p[0]) + ' ' + f1(p[1] - 34) + ' ' + f1(p[0] + 36) + ' ' + f1(p[1] + 12) + 'Z"/>'); }
    if (st.prison) { const p = freeSpot(); if (p) { open.push([p[0], p[1], 64]); const c = [[-50, -40], [50, -40], [50, 40], [-50, 40]].map(([x, y]) => spot(0, 0) && [p[0] + u[0] * x + v[0] * y, p[1] + u[1] * x + v[1] * y]); extras.push('<path class="yard" d="' + P(c) + '"/>' + wall(c, 14)); blds.push({ c: [p[0], p[1] - 4], w: 30, d: 22, h: 20 }); extras.push(gallows([p[0] + u[0] * 70, p[1] + u[1] * 70 + 40])); } }
    if (st.dome) { const p = freeSpot(); if (p) { open.push([p[0], p[1], 44]); blds.push({ c: p, w: 46, d: 40, h: 22, dome: true }); } }
    // the lots
    const [sx, sy] = st.sp, N = 14;
    for (let i = -N; i <= N; i++) for (let j = -N; j <= N; j++) {
      if (rnd() > st.fill) continue;
      const c = spot(i * sx + R(-2, 2), j * sy + R(-2, 2));
      if (!inside(c, cell) || edgeDist(c) < 14 || isOpen(c) || nearAvenue(c, Math.max(st.w[1], st.d[1]) / 2)) continue;
      const b = { c, w: R(...st.w), d: R(...st.d), h: R(...st.h), rot: st.crooked ? R(-0.12, 0.12) : 0, spire: rnd() < (st.spire || 0), chimney: rnd() < (st.chimney || 0) };
      // too tall for the spot? try it lower and plainer before giving up
      if (!fits(b)) { b.spire = false; b.chimney = false; b.h = st.h[0]; if (!fits(b)) continue; }
      blds.push(b);
      if (st.crates && rnd() < st.crates) { const q = [c[0] + v[0] * (sy / 2), c[1] + v[1] * (sy / 2)]; const cr = { c: q, w: 6, d: 6, h: 5, crate: true }; if (!isOpen(q) && fits(cr)) blds.push(cr); }
    }
    if (st.reeds) for (let t = 0; t < 260; t++) { const p = spot(R(-260, 260), R(-200, 200)); if (dry(p, 8) && !isOpen(p)) extras.push('<path class="reed" d="M' + f1(p[0]) + ' ' + f1(p[1]) + 'l-2 -9M' + f1(p[0] + 3) + ' ' + f1(p[1]) + 'l1 -11M' + f1(p[0] + 6) + ' ' + f1(p[1]) + 'l3 -8"/>'); }
    if (st.reeds) for (let t = 0; t < 4; t++) { const p = freeSpot(); if (!p) break; const c = [[-40, -22], [40, -22], [40, 22], [-40, 22]].map(([x, y]) => [p[0] + u[0] * x + v[0] * y, p[1] + u[1] * x + v[1] * y]); let f = '<path class="field" d="' + P(c) + '"/>'; for (let r = -16; r <= 16; r += 8) { const A = [p[0] + u[0] * -38 + v[0] * r, p[1] + u[1] * -38 + v[1] * r], B = [p[0] + u[0] * 38 + v[0] * r, p[1] + u[1] * 38 + v[1] * r]; f += '<path class="furrow" d="M' + f1(A[0]) + ' ' + f1(A[1]) + 'L' + f1(B[0]) + ' ' + f1(B[1]) + '"/>'; } extras.unshift(f); }
    // draw back to front
    blds.sort((A, B) => A.c[1] - B.c[1]);
    let out = '', chunk = { w1: '', w2: '', roof: '', ridge: '', top: '' };
    const flush = () => { out += '<path class="wall2" d="' + chunk.w2 + '"/><path class="wall1" d="' + chunk.w1 + '"/><path class="roof" d="' + chunk.roof + '"/><path class="ridge" d="' + chunk.ridge + '"/>' + chunk.top; chunk = { w1: '', w2: '', roof: '', ridge: '', top: '' }; };
    blds.forEach((b, n) => { addPrism(chunk, b); if (n % 50 === 49) flush(); });
    flush();
    // lamps strung over the streets
    let lamps = '';
    if (st.lamps) for (let t = 0; t < 70; t++) { const p = spot(R(-260, 260), R(-200, 200)); if (dry(p, 10) && nearAvenue(p, 2)) lamps += '<circle class="lamp" cx="' + f1(p[0]) + '" cy="' + f1(p[1]) + '" r="2.6"/>'; }
    if (st.stalls) for (let t = 0; t < 26; t++) { const p = spot(R(-200, 200), R(-160, 160)); if (dry(p, 12) && nearAvenue(p, 0) && !isOpen(p)) out += prism(p, 7, 5, 4, 0, 'stall'); }
    return extras.join('') + out + lamps;

    function corners(b) {
      const r = b.rot || 0, cu = [u[0] * Math.cos(r) - v[0] * Math.sin(r), u[1] * Math.cos(r) - v[1] * Math.sin(r)], cv = [-cu[1], cu[0]];
      return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => [b.c[0] + cu[0] * x * b.w / 2 + cv[0] * y * b.d / 2, b.c[1] + cu[1] * x * b.w / 2 + cv[1] * y * b.d / 2]);
    }
    function addPrism(ch, b) {
      const F = corners(b), h = b.h, up = p => [p[0], p[1] - h];
      // the signed area tells us which way the corners wind; walls whose outward normal points down the screen are visible
      const s = Math.sign(polyArea(F)) || 1;
      for (let e = 0; e < 4; e++) {
        const A = F[e], B = F[(e + 1) % 4], nx = (B[1] - A[1]) * s, ny = -(B[0] - A[0]) * s;
        if (ny <= 0) continue;
        const quad = P([A, B, up(B), up(A)]);
        if (nx / Math.hypot(nx, ny) > 0.35) ch.w2 += quad; else ch.w1 += quad;
      }
      const T = F.map(up);
      ch.roof += P(T);
      if (b.crate) return;
      // a ridge along the long side, for pitched roofs
      if (!b.spire && !b.dome && b.w > b.d * 1.3) { const m1 = [(T[0][0] + T[3][0]) / 2, (T[0][1] + T[3][1]) / 2], m2 = [(T[1][0] + T[2][0]) / 2, (T[1][1] + T[2][1]) / 2]; ch.ridge += 'M' + f1(m1[0]) + ' ' + f1(m1[1]) + 'L' + f1(m2[0]) + ' ' + f1(m2[1]); }
      const top = [(T[0][0] + T[2][0]) / 2, (T[0][1] + T[2][1]) / 2];
      if (b.spire) { const ap = [top[0], top[1] - Math.max(b.w, b.d) * 1.6]; const lo = T.slice().sort((p, q) => q[1] - p[1])[0], lx = T.slice().sort((p, q) => p[0] - q[0])[0], rx = T.slice().sort((p, q) => q[0] - p[0])[0]; ch.top += '<path class="spireL" d="' + P([lx, lo, ap]) + '"/><path class="spireR" d="' + P([lo, rx, ap]) + '"/>'; }
      if (b.dome) { const r = Math.min(b.w, b.d) * 0.38; ch.top += '<path class="dome" d="M' + f1(top[0] - r) + ' ' + f1(top[1]) + ' A' + f1(r) + ' ' + f1(r * 1.05) + ' 0 0 1 ' + f1(top[0] + r) + ' ' + f1(top[1]) + 'Z"/><path class="domeline" d="M' + f1(top[0]) + ' ' + f1(top[1] - r * 1.05) + 'v-8"/>'; }
      if (b.chimney) { const q = [top[0] + b.w * 0.25 * u[0], top[1] + b.w * 0.25 * u[1]], ch2 = 26 + b.h * 0.6; ch.top += '<path class="wall1" d="' + P([[q[0] - 3, q[1]], [q[0] + 3, q[1]], [q[0] + 3, q[1] - ch2], [q[0] - 3, q[1] - ch2]]) + '"/><path class="roof" d="' + P([[q[0] - 3, q[1] - ch2], [q[0] + 3, q[1] - ch2], [q[0] + 4, q[1] - ch2 - 3], [q[0] - 2, q[1] - ch2 - 3]]) + '"/>' + '<circle class="smoke" cx="' + f1(q[0] + 5) + '" cy="' + f1(q[1] - ch2 - 12) + '" r="7"/><circle class="smoke" cx="' + f1(q[0] + 13) + '" cy="' + f1(q[1] - ch2 - 24) + '" r="10"/>'; }
    }
    function prism(c, w, d, h, rot, cls) { const ch = { w1: '', w2: '', roof: '', ridge: '', top: '' }; addPrism(ch, { c, w, d, h, rot, crate: true }); return '<g class="' + cls + '"><path class="wall2" d="' + ch.w2 + '"/><path class="wall1" d="' + ch.w1 + '"/><path class="roof" d="' + ch.roof + '"/></g>'; }
    function wall(c, h) { let s = ''; for (let e = 0; e < 4; e++) { const A = c[e], B = c[(e + 1) % 4]; s += '<path class="wall1" d="' + P([A, B, [B[0], B[1] - h], [A[0], A[1] - h]]) + '"/>'; } return s + '<path class="walltop" d="' + P(c.map(p => [p[0], p[1] - h])) + '"/>'; }
    function gallows(p) { return '<path class="gallows" d="M' + f1(p[0]) + ' ' + f1(p[1]) + 'v-34h18v8M' + f1(p[0]) + ' ' + f1(p[1] - 26) + 'l8 -8"/>'; }
  }
  function buildMap() {
    let defs = '<defs>';
    defs += '<pattern id="water" width="60" height="22" patternUnits="userSpaceOnUse"><path d="M4 11 q8 -4 16 0 t16 0" fill="none" stroke="#3a3a3a" stroke-width="1.2"/></pattern>';
    for (const [k, I] of Object.entries(GEO.info)) {
      const big = DIST[k].locs.some(l => l[1] === 'manor');
      defs += '<pattern id="blk-' + k + '" width="' + (big ? 34 : 24) + '" height="' + (big ? 24 : 16) + '" patternUnits="userSpaceOnUse" patternTransform="rotate(' + I.ang + ')">' +
        '<rect width="40" height="30" fill="#e6e3dc"/><rect x="2.5" y="2.5" width="' + (big ? 28 : 18) + '" height="' + (big ? 18 : 10.5) + '" fill="#bdb9af"/></pattern>' +
        '<clipPath id="clip-' + k + '"><polygon points="' + pts(GEO.cells[k]) + '"/></clipPath>';
    }
    Object.keys(FACTIONS).concat(['you']).forEach(f => (defs += '<marker id="arrow-' + f + '" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="4" markerHeight="4" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="' + fcolor(f) + '"/></marker>'));
    defs += '</defs>';
    let s = '<rect x="-2000" y="-2000" width="6000" height="6000" fill="#232323"/><rect x="-2000" y="-2000" width="6000" height="6000" fill="url(#water)"/>';
    s += '<polygon class="shore" points="' + pts(GEO.coast) + '"/>';
    s += GEO.islets.map(I => '<polygon class="shore islet" points="' + pts(I.p) + '"/>' + (I.light ? '<g class="lighthouse"><path class="lh-wall" d="M' + (I.c[0] - 7) + ' ' + I.c[1] + 'L' + (I.c[0] - 5) + ' ' + (I.c[1] - 46) + 'L' + (I.c[0] + 5) + ' ' + (I.c[1] - 46) + 'L' + (I.c[0] + 7) + ' ' + I.c[1] + 'Z"/><path class="lh-band" d="M' + (I.c[0] - 6.3) + ' ' + (I.c[1] - 16) + 'h12.6M' + (I.c[0] - 5.7) + ' ' + (I.c[1] - 31) + 'h11.4"/><path class="lh-top" d="M' + (I.c[0] - 7) + ' ' + (I.c[1] - 46) + 'h14l-7 -10z"/><circle class="lh-beam" cx="' + I.c[0] + '" cy="' + (I.c[1] - 50) + '" r="14"/></g>' : '<circle class="rock" cx="' + (I.c[0] + 8) + '" cy="' + (I.c[1] - 4) + '" r="6"/><circle class="rock" cx="' + (I.c[0] - 10) + '" cy="' + (I.c[1] + 5) + '" r="4"/>')).join('');
    s += GEO.waters.map(w => w.river ? '<polygon class="embank" points="' + pts(w.p) + '"/>' : '<polygon class="inwater" points="' + pts(w.p) + '"/><polygon class="ripples" points="' + pts(w.p) + '"/>').join('');
    for (const [k, I] of Object.entries(GEO.info)) {
      const cell = GEO.cells[k];
      s += '<g class="cell" data-dist="' + k + '"><polygon class="quay" points="' + pts(cell) + '"/>' +
        '<g clip-path="url(#clip-' + k + ')">' + I.avenues.map(a => {
          const r = (a * Math.PI) / 180, dx = Math.cos(r) * 900, dy = Math.sin(r) * 900;
          return '<line class="avenue" x1="' + (I.c[0] - dx) + '" y1="' + (I.c[1] - dy) + '" x2="' + (I.c[0] + dx) + '" y2="' + (I.c[1] + dy) + '"/>';
        }).join('') + '<g class="city">' + cityLayer(k) + '</g></g>' +
        '<title>' + esc(DIST[k].n + ': ' + FLAVOR[k][1]) + '</title>' +
        '<polygon class="edge" points="' + pts(cell) + '"/></g>';
    }
    if (GEO.course.length > 2) {
      const c = GEO.course;
      // Catmull-Rom through the course, as cubic Béziers
      let d = 'M' + c[0][0].toFixed(1) + ' ' + c[0][1].toFixed(1);
      for (let i = 0; i < c.length - 1; i++) {
        const p0 = c[Math.max(0, i - 1)], p1 = c[i], p2 = c[i + 1], p3 = c[Math.min(c.length - 1, i + 2)];
        d += ' C' + (p1[0] + (p2[0] - p0[0]) / 6).toFixed(1) + ' ' + (p1[1] + (p2[1] - p0[1]) / 6).toFixed(1) + ' ' + (p2[0] - (p3[0] - p1[0]) / 6).toFixed(1) + ' ' + (p2[1] - (p3[1] - p1[1]) / 6).toFixed(1) + ' ' + p2[0].toFixed(1) + ' ' + p2[1].toFixed(1);
      }
      s += '<path class="river-bank" d="' + d + '"/><path class="river-water" d="' + d + '"/><path class="river-current" d="' + d + '"/><path class="river-water inner" id="riverpath" d="' + d + '"/>' +
        ['24%', '68%'].map(o => '<text class="water-label river-label"><textPath href="#riverpath" startOffset="' + o + '" text-anchor="middle" dominant-baseline="central">T H E   G R E Y   R I V E R</textPath></text>').join('');
    }
    s += GEO.bridges.filter(b => b.ok).map(b => '<rect class="bridge" x="' + (b.m[0] - b.len / 2) + '" y="' + (b.m[1] - 7) + '" width="' + b.len + '" height="14" transform="rotate(' + b.ang + ' ' + b.m[0] + ' ' + b.m[1] + ')"/>').join('');
    const between = (a, b, label) => { const A = GEO.pos[a], B = GEO.pos[b], m = GEO.waterMid([a, b].sort().join('|')) || [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2]; let ang = (Math.atan2(B[1] - A[1], B[0] - A[0]) * 180) / Math.PI + 90; if (ang > 90) ang -= 180; if (ang < -90) ang += 180; return '<text class="water-label" text-anchor="middle" transform="translate(' + m[0] + ' ' + (m[1] + 9) + ') rotate(' + ang + ')">' + label + '</text>'; };
    s += between('saltquay', 'spires', 'T H E   L A G O O N') + between('cinderhill', 'gallowgate', 'G A L L O W   C U T');
    // boats on the river and in the lagoon
    const brng = mulberry(77);
    const boat = (x, y, ang) => { s += '<g class="boat" transform="translate(' + x.toFixed(1) + ' ' + y.toFixed(1) + ') rotate(' + (ang + (brng() * 20 - 10)).toFixed(1) + ')"><path d="M-16 0 Q-8 -6 14 -3 L18 0 L14 3 Q-8 6 -16 0Z"/><path class="wake" d="M-20 -2 q-10 -3 -22 -2 M-20 2 q-10 3 -22 2"/></g>'; };
    // on the river, along its course, alternating sides of the channel
    const rp = GEO.riverPts;
    [0.18, 0.37, 0.55, 0.74, 0.88].forEach((f, i) => {
      const k = Math.floor(rp.length * f), a = rp[k], b = rp[Math.min(rp.length - 1, k + 1)];
      if (!a || !b) return;
      const ang = (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI, d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, side = i % 2 ? 11 : -11;
      boat(a[0] - ((b[1] - a[1]) / d) * side, a[1] + ((b[0] - a[0]) / d) * side, ang + (i % 2 ? 180 : 0));
    });
    // in the lagoon
    [['saltquay', 'spires'], ['gildmoor', 'spires']].forEach(([a, b]) => {
      const m = GEO.waterMid([a, b].sort().join('|')); if (!m) return;
      const A = GEO.pos[a], B = GEO.pos[b], d = Math.hypot(B[0] - A[0], B[1] - A[1]);
      // off to one side, clear of the label
      boat(m[0] - ((B[1] - A[1]) / d) * 120, m[1] + ((B[0] - A[0]) / d) * 120, (Math.atan2(B[1] - A[1], B[0] - A[0]) * 180) / Math.PI + 90);
    });
    $('#map').innerHTML = '<svg id="mapsvg" preserveAspectRatio="xMidYMid meet">' + defs + '<g id="static">' + s + '</g><g id="dyn"></g></svg>';
    fitCity();
    window.addEventListener('resize', fitCity);
    // pan and zoom
    const svg = $('#mapsvg');
    let drag = null;
    const touches = new Map();
    let pinch = null;
    const zoomAt = (cx, cy, z) => {
      const r = svg.getBoundingClientRect(), k = Math.max(view.w / r.width, view.h / r.height);
      const ox = view.x + (view.w - r.width * k) / 2, oy = view.y + (view.h - r.height * k) / 2;
      const mx = ox + (cx - r.left) * k, my = oy + (cy - r.top) * k;
      const nw = Math.min(3200, Math.max(400, view.w * z)), f = nw / view.w;
      view.x = mx - (mx - view.x) * f; view.y = my - (my - view.y) * f; view.w = nw; view.h *= f;
      applyView();
    };
    svg.addEventListener('pointerdown', e => {
      if (e.pointerType === 'touch') {
        touches.set(e.pointerId, [e.clientX, e.clientY]);
        if (touches.size === 2) { const [a, b] = [...touches.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); drag = null; return; }
      }
      if (e.button !== 0) return;
      drag = { x: e.clientX, y: e.clientY, vx: view.x, vy: view.y, moved: false };
    });
    window.addEventListener('pointercancel', e => { touches.delete(e.pointerId); if (touches.size < 2) pinch = null; });
    window.addEventListener('pointerup', e => { touches.delete(e.pointerId); if (touches.size < 2) pinch = null; });
    window.addEventListener('pointermove', e => {
      if (touches.has(e.pointerId)) {
        touches.set(e.pointerId, [e.clientX, e.clientY]);
        if (pinch && touches.size === 2) {
          const [a, b] = [...touches.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
          zoomAt((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, pinch / d); pinch = d;
          svg.dataset.justDragged = '1'; setTimeout(() => delete svg.dataset.justDragged, 50);
          return;
        }
      }
      if (!drag) return;
      const r = svg.getBoundingClientRect(), k = Math.max(view.w / r.width, view.h / r.height);
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (Math.abs(dx) + Math.abs(dy) > 4) drag.moved = true;
      if (drag.moved) { view.x = drag.vx - dx * k; view.y = drag.vy - dy * k; applyView(); svg.classList.add('dragging'); }
    });
    window.addEventListener('pointerup', () => { if (drag && drag.moved) { svg.dataset.justDragged = '1'; setTimeout(() => delete svg.dataset.justDragged, 0); } drag = null; svg.classList.remove('dragging'); });
    svg.addEventListener('wheel', e => {
      e.preventDefault();
      zoomAt(e.clientX, e.clientY, Math.exp(e.deltaY * 0.0015));
    }, { passive: false });
  }
  function applyView() {
    const svg = $('#mapsvg'); if (!svg) return;
    svg.setAttribute('viewBox', view.x + ' ' + view.y + ' ' + view.w + ' ' + view.h);
    // how many map units per screen pixel: far out, hide place names and show the district names bigger
    const r = svg.getBoundingClientRect(), k = r.width ? Math.max(view.w / r.width, view.h / r.height) : 1;
    svg.classList.toggle('far', k > 1.6);
    svg.style.setProperty('--k', k.toFixed(3));
  }
  function zoomTo(k) { const svg = $('#mapsvg'), r = svg.getBoundingClientRect(), [x, y] = GEO.info[k].c; const W = window.innerWidth <= 900 ? 900 : 1300, k2 = W / r.width; view.w = W; view.h = r.height * k2; view.x = x - (r.width / 2 + (W === 900 ? 0 : 45)) * k2; view.y = y - (r.height / 2) * k2; applyView(); }
  $('#mapReset').onclick = fitCity;

  // grey (the Watch) is too faint to read as a fill
  const clockInk = col => (col === '#9b9891' ? '#5f5c56' : col);
  const pie = (n, max, color) => '<span class="pie"><svg viewBox="-18 -18 36 36" aria-hidden="true">' + svgClock(0, 0, n, max, color, '') + '</svg><b>' + n + '/' + max + '</b></span>';
  // a line with a clock first, then what it means
  const clockLine = (n, max, color, html, cls) => '<div class="cline' + (cls ? ' ' + cls : '') + '">' + pie(n, max, color) + '<span>' + html + '</span></div>';
  // a Blades-style clock: a circle cut into segments, n of them filled
  function svgClock(cx, cy, n, max, color, cls) {
    color = clockInk(color);
    const r = 15; let p = '<g class="mclock ' + (cls || '') + '">';
    for (let i = 0; i < max; i++) {
      const a0 = -Math.PI / 2 + (2 * Math.PI * i) / max, a1 = -Math.PI / 2 + (2 * Math.PI * (i + 1)) / max;
      p += '<path d="M' + cx + ' ' + cy + ' L' + (cx + r * Math.cos(a0)).toFixed(1) + ' ' + (cy + r * Math.sin(a0)).toFixed(1) + ' A' + r + ' ' + r + ' 0 0 1 ' + (cx + r * Math.cos(a1)).toFixed(1) + ' ' + (cy + r * Math.sin(a1)).toFixed(1) + ' Z" style="fill:' + (i < n ? color : '#fbfaf7') + '"/>';
    }
    return p + '<circle class="ring" cx="' + cx + '" cy="' + cy + '" r="' + (r + 1.5) + '"/></g>';
  }
  function renderMap() {
    if (!$('#mapsvg')) buildMap();
    let s = '';
    // the focused district
    s += '<polygon class="focus" points="' + pts(GEO.cells[focus]) + '"/>';
    // every move on the map is an arrow from the mover's nearest place to the target, with its clock riding on the arrow
    const moves = [];
    const nearestTo = (ids, B) => ids.map(placePos).sort((a, b) => Math.hypot(a[0] - B[0], a[1] - B[1]) - Math.hypot(b[0] - B[0], b[1] - B[1]))[0];
    players().forEach(f => { const g = S.fac[f].goal; if (g) moves.push({ who: f, to: g.target, n: g.clock, max: g.max, kind: g.victim === 'you' ? 'danger' : 'other', t: cap(fname(f)) + ' moving on ' + LOCS[g.target].n + ': ' + g.clock + '/' + g.max }); });
    Object.entries(claims()).forEach(([id, c]) => { if (owner(id) !== 'you') moves.push({ who: 'you', to: id, n: c.clock, max: c.max, kind: 'mine', t: 'You are taking ' + LOCS[id].n + ': ' + c.clock + '/' + c.max }); });
    if (S.siege) moves.push({ who: 'watch', to: S.siege.target, n: S.siege.clock, max: S.siege.max, kind: 'danger', t: 'The Watch besieges ' + LOCS[S.siege.target].n + ': ' + S.siege.clock + '/' + S.siege.max });
    const clockMarks = [], sideCount = {};
    // faint ones first so the ones about you sit on top
    moves.sort((a, b) => (a.kind === 'other') - (b.kind === 'other')).reverse().forEach(m => {
      const B = placePos(m.to);
      const from = nearestTo(m.who === 'you' ? holdings('you').filter(id => id !== m.to) : holdings(m.who), B);
      let cx, cy;
      if (from) {
        const dx = B[0] - from[0], dy = B[1] - from[1], d = Math.hypot(dx, dy), ux = dx / d, uy = dy / d;
        const sx = from[0] + ux * 18, sy = from[1] + uy * 18, ex = B[0] - ux * 24, ey = B[1] - uy * 24;
        const bend = Math.min(0.18, 40 / Math.max(d, 1)), qx = (sx + ex) / 2 - dy * bend, qy = (sy + ey) / 2 + dx * bend;
        const col = m.who === 'you' ? '#141414' : fcolor(m.who);
        const dPath = 'M' + sx.toFixed(1) + ' ' + sy.toFixed(1) + ' Q' + qx.toFixed(1) + ' ' + qy.toFixed(1) + ' ' + ex.toFixed(1) + ' ' + ey.toFixed(1);
        s += '<path class="move-case ' + m.kind + '" d="' + dPath + '"/><path class="move ' + m.kind + '" d="' + dPath + '" style="stroke:' + col + '" marker-end="url(#arrow-' + m.who + ')"/>';
        // the clock sits on the curve; on short arrows, just short of the target
        if (d > 120) { cx = 0.25 * sx + 0.5 * qx + 0.25 * ex; cy = 0.25 * sy + 0.5 * qy + 0.25 * ey; }
        else { const k = (sideCount[m.to] = (sideCount[m.to] || 0) + 1) - 1; cx = B[0] - 46 - k * 38; cy = B[1]; }
      } else { const k = (sideCount[m.to] = (sideCount[m.to] || 0) + 1) - 1; cx = B[0] - 46 - k * 38; cy = B[1]; }
      clockMarks.push({ x: cx, y: cy, m });
    });
    const threatened = {}; players().forEach(f => { const g = S.fac[f].goal; if (g) (threatened[g.target] = threatened[g.target] || []).push(f); });
    const offerAt = new Set(S.offers.map(o => o.target));
    for (const [k, I] of Object.entries(GEO.info)) {
      s += '<g class="dlabel" data-dist="' + k + '"><text class="dname" x="' + I.label[0] + '" y="' + I.label[1] + '">' + esc(DIST[k].n.toUpperCase()) + '</text>' +
        '<text class="dtag" x="' + I.label[0] + '" y="' + (I.label[1] + 22) + '">' + esc(FLAVOR[k][0]) + '</text>' +
        (S.dheat[k] ? '<text class="dheat" x="' + I.label[0] + '" y="' + (I.label[1] + 44) + '">' + '▲'.repeat(S.dheat[k]) + '</text>' : '') + '</g>';
      DIST[k].locs.forEach((_, i) => {
        const id = k + '.' + i, [x, y] = I.places[i], o = owner(id), L = LOCS[id], th = threatened[id];
        s += '<g class="pin' + (o === 'you' ? ' mine' : '') + (S.flash.includes(id) ? ' flash' : '') + '" data-loc="' + id + '">' +
          '<title>' + esc(L.n + ' — ' + KINDS[L.kind].n + ': ' + KINDS[L.kind].d + ' — held by ' + fname(o)) + '</title>' +
          '<circle class="phalo" r="21" cx="' + x + '" cy="' + y + '"/>' +
          (th ? '<circle class="threat" r="19" cx="' + x + '" cy="' + y + '" style="stroke:' + fcolor(th[0]) + '"/>' : '') +
          '<circle class="pdot" r="12" cx="' + x + '" cy="' + y + '" style="fill:' + fcolor(o) + '"/>' +
          (L.kind === 'lair' ? '<text class="pico" x="' + x + '" y="' + (y + 5) + '">⌂</text>' : L.kind === 'watchhouse' ? '<text class="pico" x="' + x + '" y="' + (y + 5) + '">✠</text>' : '') +
          '<text class="pname" x="' + (x + 20) + '" y="' + (y + 5) + '">' + esc(L.n) + (offerAt.has(id) ? ' <tspan class="poffer">◆</tspan>' : '') + '</text></g>';
      });
    }
    clockMarks.forEach(({ x, y, m }) => (s += '<g data-loc="' + m.to + '" class="onmove ' + m.kind + '"><title>' + esc(m.t) + '</title>' + svgClock(x, y, m.n, m.max, m.who === 'you' ? '#141414' : fcolor(m.who), m.kind === 'danger' ? 'danger' : m.kind === 'mine' ? 'mine' : '') + '</g>'));
    $('#dyn').innerHTML = s;
  }

  // ---------- right column: place / factions
  function renderSide() {
    if (tab === 'jobs' && S.phase !== 'jobs') tab = 'place';
    const tabs = (S.phase === 'jobs' && !S.over ? ['jobs'] : []).concat(['place', 'factions']);
    $('#tabs').innerHTML = tabs.map(t => '<button data-tab="' + t + '" class="' + (tab === t ? 'on' : '') + '">' + (t === 'jobs' ? 'Jobs ◆' + S.offers.length : t === 'place' ? DIST[focus].n : 'Factions') + '</button>').join('');
    $('#side').innerHTML = tab === 'jobs' ? jobsHTML() : tab === 'place' ? placeHTML() : factionsHTML();
  }
  function jobsHTML() {
    return clocksHTML() + (Object.keys(claims()).length || threats().length ? '<h2 style="margin-top:12px">Offers</h2>' : '') + '<div class="small" style="margin:6px 0">Factions will pay you to hit their enemies. Or click any place on the map to plan a job of your own.</div>' +
      S.offers.map(j => '<div class="card offer" data-goto="' + j.target + '">' +
        '<div class="row"><b>' + esc(j.name) + '</b><span class="small">tier ' + j.tier + '</span></div>' +
        '<div class="small">For ' + fmt(j.client) + ' · against ' + fmt(j.victim) + ' · ' + DIST[j.district].n + '</div>' +
        '<ul class="effects">' + jobEffects(j).split(' · ').concat(['+' + j.heat + ' heat']).map(e => '<li>' + esc(e) + '</li>').join('') + '</ul>' +
        '<div class="btns"><button data-offer="' + j.id + '" class="go">Take the job</button></div></div>').join('') +
      (S.offers.length ? '' : '<div class="small">No offers this cycle.</div>');
  }
  // every clock that involves you, in one place
  function clocksHTML() {
    const cl = Object.entries(claims()).filter(([id]) => owner(id) !== 'you');
    const th = threats();
    if (!cl.length && !th.length) return '';
    return '<h2 style="margin-top:4px">Clocks</h2>' +
      cl.map(([id, c]) => '<div class="card" data-goto="' + id + '">' + clockLine(c.clock, c.max, '#141414', '<b>Taking ' + esc(LOCS[id].n) + '</b><br><span class="small">from ' + fmt(owner(id)) + ' · they shore it up by 1 in any cycle you don\'t hit it</span>', 'mine') +
        (S.phase === 'jobs' && !S.over ? '<div class="btns"><button data-job="seize" data-target="' + id + '" class="go">Keep going</button></div>' : '') + '</div>').join('') +
      th.map(t => '<div class="card danger" data-goto="' + t.loc + '">' + clockLine(t.g.clock, t.g.max, fcolor(t.f), '<b>' + (t.f === 'watch' ? 'The Watch besieges ' : cap(fname(t.f)) + ' move on ') + esc(LOCS[t.loc].n) + '</b><br><span class="small">' + (t.f === 'watch' ? 'Lie low or bribe the Watch to cool things down, or defend it in downtime.' : 'Defend it in downtime, or sabotage them.') + '</span>', 'danger') + '</div>').join('');
  }
  function placeHTML() {
    const D = DIST[focus];
    let html = '<div class="flav">' + esc(FLAVOR[focus][1]) + '</div><div class="small">Local heat ' + clock(S.dheat[focus], 4) + (S.dheat[focus] >= 3 ? ' <span class="trauma">−1d engagement here</span>' : '') + ' · next to ' + near(focus).map(d => DIST[d].n).join(', ') + '</div>';
    D.locs.forEach((_, i) => {
      const id = focus + '.' + i, L = LOCS[id], o = owner(id), K = KINDS[L.kind];
      const threats = (S.siege && S.siege.target === id ? clockLine(S.siege.clock, S.siege.max, fcolor('watch'), '<b>The Watch</b> is besieging it', 'danger') : '') +
        players().filter(f => S.fac[f].goal && S.fac[f].goal.target === id).map(f => clockLine(S.fac[f].goal.clock, S.fac[f].goal.max, fcolor(f), fmt(f) + ' ' + (o === 'you' ? 'want it from you' : 'are moving on it'), o === 'you' ? 'danger' : '')).join('') +
        (claims()[id] ? clockLine(claims()[id].clock, claims()[id].max, '#141414', '<b>You</b> are taking it. They shore it up by 1 in any cycle you don\'t hit it.', 'mine') : '');
      const offers = S.offers.filter(j => j.target === id);
      let acts = '';
      if (S.phase === 'jobs' && o !== 'you' && o !== 'watch' && !S.over) {
        const thirds = players().filter(f => f !== o);
        acts = '<div class="btns">' + ['rob', 'sabotage', 'seize'].map(t => '<button data-job="' + t + '" data-target="' + id + '" title="' + esc(JOBS[t].d) + '">' + JOBS[t].n + '</button>').join('') +
          (thirds.length ? '<span class="frame"><button data-job="frame" data-target="' + id + '" title="' + esc(JOBS.frame.d) + '">Frame</button><select data-third="' + id + '">' + thirds.map(f => '<option value="' + f + '">' + esc(FACTIONS[f].short) + '</option>').join('') + '</select></span>' : '') + '</div>';
      }
      html += '<div class="card loccard' + (S.flash.includes(id) ? ' flashcard' : '') + '" style="border-left:4px solid ' + fcolor(o) + '">' +
        '<div class="row"><b>' + esc(L.n) + '</b><span class="small">' + fmt(o) + '</span></div>' +
        '<div class="small">' + K.n + ' — ' + K.d + '</div>' + threats +
        offers.map(j => '<div class="small offerline">◆ ' + fmt(j.client) + ' will pay you to ' + JOBS[j.type].n.toLowerCase() + ' it' + (j.third ? ' (and blame ' + FACTIONS[j.third].short + ')' : '') + ' <button data-offer="' + j.id + '">Take the job</button></div>').join('') +
        acts + '</div>';
    });
    return html;
  }
  function factionsHTML() {
    return Object.keys(FACTIONS).map(f => {
      const F = FACTIONS[f];
      if (f === 'watch') return '<div class="card fac" style="border-left:4px solid ' + F.color + '"><div class="row"><b>' + swatch(f) + esc(cap(F.n)) + '</b><span class="small">tier ' + F.tier + '</span></div><div class="small">' + F.d + ' Court them in downtime to lower heat.</div></div>';
      if (!alive(f)) return '<div class="card fac dead"><b>' + swatch(f) + esc(cap(F.n)) + '</b> <span class="small">— destroyed</span></div>';
      const g = S.fac[f].goal;
      const rels = players().filter(o => o !== f && rel(f, o) !== 0).sort((a, b) => rel(f, a) - rel(f, b))
        .map(o => '<span class="rel r' + rel(f, o) + '">' + RELW[rel(f, o)] + ' ' + fmt(o) + '</span>').join(' ');
      return '<div class="card fac" style="border-left:4px solid ' + F.color + '"><div class="row"><b>' + swatch(f) + esc(cap(F.n)) + '</b><span class="small">tier ' + F.tier + ' · ' + holdings(f).length + ' holdings</span></div>' +
        '<div class="small">' + F.d + '</div>' +
        '<div class="row"><span>Towards you</span>' + statusTag(f) + '</div>' +
        (g ? '<div class="small">' + clockLine(g.clock, g.max, F.color, 'Taking <b>' + esc(LOCS[g.target].n) + '</b> from ' + fmt(g.victim) + (S.fac[f].stalled ? ' <i>(sabotaged)</i>' : ''), g.victim === 'you' ? 'danger' : '') + '</div>' : '<div class="small">No current goal.</div>') +
        (rels ? '<div class="small rels">' + rels + '</div>' : '') + '</div>';
    }).join('');
  }

  // ---------- phase bar
  function renderPhase() {
    let html = '';
    if (S.over) html = '<b>The run is over.</b> <button id="showEnd">See how it ended</button>';
    else if (S.phase === 'jobs') {
      html = '<div class="row"><b>Cycle ' + S.cycle + ': choose a job</b><span class="small">Pick an offer from the Jobs tab, or click any place on the map.</span><span>' + (S.lastTurn && S.lastTurn.items.length ? '<button id="replayTurn" title="Watch the factions\' last moves again">Replay the city</button> ' : '') + '<button id="skipJob">Skip this cycle</button></span></div>';
    } else if (S.phase === 'cityturn') {
      html = '<div class="row"><b>Cycle ' + S.cycle + ': the city moves</b><span class="small">Each faction pushes its scheme.</span></div>';
    } else if (S.phase === 'downtime') {
      const set = Object.keys(S.dt).length, slots = S.crew.length + (spider() ? 1 : 0);
      html = '<div class="row"><b>Cycle ' + S.cycle + ': downtime</b><span>' + (S.candidates ? '<button id="pickRecruit">Choose a recruit</button> ' : '') + '<button id="lairBtn">The lair (' + Object.keys(S.ups || {}).length + '/' + Object.keys(UPGRADES).length + ')</button> <button id="endDT" class="go">End downtime (' + set + '/' + slots + ') → the city moves</button></span></div>' +
        '<div class="small">Pick an action on each crew card (you get two). Court factions to buy friends; gather info to make the next job easier.</div>' +
        (threats().length ? '<div class="threats"><b>Under threat:</b> ' + threats().map(x => {
          const on = Object.entries(S.dt).filter(([k, p]) => p && p.k === 'defend' && p.f === x.loc).map(([k]) => member(+String(k).replace('b', '')));
          return '<span class="threat">' + esc(LOCS[x.loc].n) + ' — ' + esc(x.f === 'watch' ? 'the Watch' : FACTIONS[x.f].short) + ' ' + x.g.clock + '/' + x.g.max + ' ' +
            (on.length ? '<i>' + esc(on.map(first).join(', ')) + ' defending</i>' : defender(x.loc) ? '<button data-defend="' + x.loc + '">Defend</button>' : '<i>nobody free to defend</i>') + '</span>';
        }).join('') + '</div>' : '');
    }
    $('#phase').innerHTML = html;
    const lb = $('#lairBtn'); if (lb) lb.onclick = openLair;
    const pr = $('#pickRecruit'); if (pr) pr.onclick = () => chooseRecruit();
    $('#phase').querySelectorAll('[data-defend]').forEach(b => (b.onclick = () => { const m = defender(b.dataset.defend); if (m) { S.dt[m.id] = { k: 'defend', f: b.dataset.defend }; save(); render(); } }));
    const rb = $('#replayTurn'); if (rb) rb.onclick = replayTurn;
  }
  function chooseRecruit(then) {
    const C = S.candidates || [];
    openModal('<h3>Someone new</h3><p class="small">Word got around. These are willing to throw in with you — pick one. The others go back to their own troubles.</p><div class="cands">' +
      C.map((c, i) => { const b = bio(c), top = ALL_ACTIONS.filter(a => c.actions[a] > 0).sort((a, z) => c.actions[z] - c.actions[a]).map(a => cap(a) + ' ' + dots(c.actions[a])).join(' · '), j = bark(c, 'join');
        return '<div class="cand">' + portrait(c, 96) + '<div><div class="mhead"><b>' + esc(c.name) + '</b><span class="pb">' + c.pb + '</span></div><div class="small">' + esc(PLAYBOOKS[c.pb].d) + '</div>' +
          '<div class="bio">' + esc(cap(b.past)) + ' from ' + esc(b.from) + '. ' + esc(cap(b.look)) + '; ' + esc(b.want) + '.</div>' + (j ? '<div class="small"><i>' + esc(j) + '</i></div>' : '') +
          '<div class="small">' + top + '</div><div class="small">Vice: ' + c.vice + (c.traits.length ? ' · ' + c.traits.map(t => '<span class="' + (isBad(t) ? 'trauma quirk' : 'trait') + '" title="' + esc(traitInfo(c, t)) + '">' + esc(t) + '</span>').join(', ') : '') + '</div><button data-pickc="' + i + '" class="go">Take ' + esc(first(c)) + '</button></div></div>'; }).join('') + '</div>');
    box.querySelectorAll('[data-pickc]').forEach(b => (b.onclick = () => { joinRecruit(+b.dataset.pickc); save(); closeModal(); render(); if (then) then(); }));
  }
  function openLair() {
    const draw = () => {
      openModal('<h3>The lair</h3><p class="small">Spend coin and rep to fit out ' + esc(LOCS[lairId()].n) + '. You hold ' + S.coin + '/' + purse() + ' coin and ' + S.rep + ' rep. Upkeep is ' + upkeep() + ' coin a cycle (1 per hand); coin over ' + purse() + ' is lost at the end of the cycle.</p>' +
        '<div class="ups">' + Object.entries(UPGRADES).map(([k, U]) => '<div class="up' + (hasUp(k) ? ' owned' : '') + '"><div><b>' + U.n + '</b><div class="small">' + U.d + '</div></div>' +
          (hasUp(k) ? '<span class="small">Built</span>' : '<button data-buy="' + k + '" ' + (S.coin >= U.coin && S.rep >= U.rep ? '' : 'disabled') + '>' + U.coin + ' coin · ' + U.rep + ' rep</button>') + '</div>').join('') + '</div>' +
        '<button id="cancel">Done</button>');
      box.querySelectorAll('[data-buy]').forEach(b => (b.onclick = () => { if (buyUpgrade(b.dataset.buy)) { save(); renderStats(); draw(); } }));
      $('#cancel').onclick = () => { closeModal(); render(); };
    };
    draw();
  }
  function defender(loc) {
    return hands().filter(m => dtOK(m, 'defend') && !(S.dt[m.id] && S.dt[m.id].k)).sort((a, b) => bestAction(b, DT.defend.a).d - bestAction(a, DT.defend.a).d)[0] || null;
  }
  function renderLog() { $('#log').innerHTML = S.log.slice(0, 40).map(l => '<div>' + esc(l) + '</div>').join(''); }
  function render() { renderStats(); renderCrew(); renderMap(); renderSide(); renderPhase(); }

  // ---------- input
  document.body.addEventListener('click', e => {
    const t = e.target.closest('[data-loc],[data-dist],[data-tab],[data-job],[data-offer],[data-goto],#skipJob,#endDT,#showEnd');
    if (!t || !modal.classList.contains('hidden')) return;
    if (e.target.closest('#mapsvg') && $('#mapsvg').dataset.justDragged) return;
    if (t.dataset.offer) { const j = S.offers.find(o => o.id === +t.dataset.offer); if (j) openPlan(j); return; }
    if (t.dataset.job) {
      const id = t.dataset.target, type = t.dataset.job;
      const third = type === 'frame' ? $('[data-third="' + id + '"]').value : null;
      openPlan(makeJob(type, id, null, third)); return;
    }
    if (t.dataset.loc) { focus = LOCS[t.dataset.loc].d; tab = 'place'; }
    else if (t.dataset.dist) { focus = t.dataset.dist; tab = 'place'; }
    else if (t.dataset.goto) { focus = LOCS[t.dataset.goto].d; tab = 'place'; zoomTo(focus); }
    else if (t.dataset.tab) { tab = t.dataset.tab; if (tab === 'factions') coach.on('factions'); }
    else if (t.id === 'skipJob') { S.phase = 'downtime'; showEntanglement('You keep your heads down this cycle.'); return; }
    else if (t.id === 'endDT') { endDowntime(); return; }
    else if (t.id === 'showEnd') { showEnd(); return; }
    render();
  });
  document.body.addEventListener('change', e => {
    const t = e.target;
    if (t.dataset.dt) { const id = t.dataset.dt; if (t.value) S.dt[id] = { k: t.value, f: t.value === 'court' ? ['watch'].concat(players()).find(f => !dtTaken('court', f, id)) : t.value === 'defend' ? (threats().find(x => !dtTaken('defend', x.loc, id)) || {}).loc : null }; else delete S.dt[id]; render(); }
    if (t.dataset.dtf) { S.dt[t.dataset.dtf].f = t.value; render(); }
  });
  document.querySelectorAll('.panel .tog').forEach(b => (b.onclick = () => { const p = b.closest('.panel'); p.classList.toggle('collapsed'); b.textContent = p.classList.contains('collapsed') ? '+' : '–'; }));
  $('#btnHelp').onclick = () => help();
  $('#btnFeedback').onclick = () => feedback();
  document.querySelectorAll('#mtabs [data-m]').forEach(b => (b.onclick = () => {
    document.body.dataset.m = b.dataset.m;
    document.querySelectorAll('#mtabs [data-m]').forEach(x => x.classList.toggle('on', x === b));
  }));
  document.body.dataset.m = 'map';

  function feedback() {
    const qs = ['Was it clear what to do in the first few minutes?', 'When (if ever) did you get bored or lost?', 'Did the factions feel alive? Any moment you remember?', 'Too easy, too hard, or about right?', 'What would make you play another run?'];
    openModal('<h3>Feedback</h3><p class="small">Thanks for playing. Answer whatever you like, then copy it and send it to whoever shared the game with you. Your run summary is included.</p>' +
      qs.map((q, i) => '<p><b>' + q + '</b><br><textarea data-q="' + i + '" rows="2"></textarea></p>').join('') +
      '<p><button id="copyFb" class="go">Copy feedback</button> <a id="ghFb" target="_blank" rel="noopener">or open a GitHub issue</a> <button id="close">Close</button></p><pre class="summary">' + esc(runSummary()) + '</pre>');
    const text = () => qs.map((q, i) => '**' + q + '**\n' + (box.querySelector('[data-q="' + i + '"]').value || '—')).join('\n\n') + '\n\n---\n' + runSummary();
    const gh = $('#ghFb');
    const upd = () => (gh.href = 'https://github.com/fluke/scoundrels/issues/new?title=' + encodeURIComponent('Playtest feedback') + '&body=' + encodeURIComponent(text()));
    box.querySelectorAll('textarea').forEach(t => (t.oninput = upd)); upd();
    $('#copyFb').onclick = async e => { try { await navigator.clipboard.writeText(text()); e.target.textContent = 'Copied ✓'; } catch (err) { const ta = document.createElement('textarea'); ta.value = text(); document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); e.target.textContent = 'Copied ✓'; } };
    $('#close').onclick = closeModal;
  }

  // ---- the guided first cycle
  const coach = (() => {
    const STEPS = [
      { id: 'you', sheet: 'crew', at: '.member.you', side: 'right', t: '<b>This is you: the Spider.</b> You run the crew from the shadows. You never go on jobs yourself; you choose them, send your people, and step in when things go wrong.', next: true },
      { id: 'city', sheet: 'map', at: '#mapsvg', side: 'center', t: '<b>This is the city.</b> Every coloured pin is a place, and every place belongs to a faction. Yours is the black one in Rook\'s End, ringed in red. Hold <b>' + TURF_WIN + '</b> places to win. The pie-shaped <b>clocks</b> beside a place show who is moving on it and how close they are, including your own clocks for places you\'re taking. Drag to move, scroll or pinch to zoom.', next: true },
      { id: 'factions', sheet: 'side', at: '[data-tab="factions"]', side: 'left', t: '<b>Open the Factions tab.</b> Each faction has a standing with you, a goal it\'s chasing, and friends and enemies. You win by playing them off each other.', wait: 'factions', next: true },
      { id: 'jobs', sheet: 'side', at: '[data-tab="jobs"]', side: 'left', t: '<b>Now pick a job.</b> Open the Jobs tab and press <i>Take the job</i>. A faction pays you to hit its enemy: the client will like you more, the victim less.', wait: 'plan' },
      { id: 'plan', at: '#modalBox .roles', side: 'top', t: '<b>Choose an approach, then fill its three roles.</b> Each obstacle needs one role, and whoever holds it rolls. An empty role means someone steps in at −1 die. Everyone you send can only rest next downtime. The engagement roll decides how well things start.', wait: 'heist' },
      { id: 'heist', at: '#hlog', side: 'top', t: '<b>The job plays out by itself.</b> 6 is a success, 4–5 a success with a cost, 1–3 trouble. When it goes wrong you\'ll be asked to step in: lean on someone, use a flashback, or take the fall yourself.', next: true, after: 'downtime' },
      { id: 'downtime', sheet: 'crew', at: '.member .dt', side: 'right', t: '<b>Downtime.</b> Give everyone something to do with the menu on their card. You get two actions. Each money-making activity can be done by only one person per cycle, and whoever just came back from the job can only rest. Then press <i>End downtime</i>.', wait: 'endDowntime' },
      { id: 'turn', sheet: 'map', at: '#caption', side: 'center', t: '<b>Now the city moves.</b> Each faction pushes its own scheme. Watch who goes after whom. That\'s who will pay you next.', wait: 'factionTurn', soft: true },
      { id: 'done', at: null, side: 'center', t: '<b>That\'s a cycle.</b> Keep going: take jobs, keep heat down, don\'t let anyone go to war with you before you\'re ready. Good luck, Spider.', next: true, last: true },
    ];
    let i = -1, waitingFor = null;
    const el = document.createElement('div'); el.id = 'coach'; el.className = 'hidden'; document.body.appendChild(el);
    const done = () => { try { return localStorage.getItem('scoundrels.tutorial') === 'done'; } catch (e) { return false; } };
    function show() {
      const s = STEPS[i]; if (!s) return end();
      waitingFor = s.wait || s.after || null;
      if (s.sheet && window.innerWidth <= 900) { const b = document.querySelector('#mtabs [data-m="' + s.sheet + '"]'); if (b) b.click(); }
      el.innerHTML = '<div>' + s.t + '</div><div class="row"><span class="small">' + (i + 1) + ' / ' + STEPS.length + '</span><span>' +
        (s.next ? '<button id="coachNext" class="go">' + (s.last ? 'Play' : 'Next') + '</button> ' : '') + '<button id="coachEnd">Skip tutorial</button></span></div>';
      el.classList.remove('hidden');
      place(s);
      $('#coachEnd').onclick = end;
      if (s.next) $('#coachNext').onclick = () => { if (s.after) { el.classList.add('hidden'); document.body.classList.remove('coach-docked'); return; } i++; show(); };
    }
    function place(s) {
      const t = s.at && document.querySelector(s.at);
      el.style.left = el.style.top = el.style.width = '';
      document.body.classList.remove('coach-docked');
      const vw = window.innerWidth, vh = window.innerHeight;
      document.querySelectorAll('.coach-target').forEach(x => x.classList.remove('coach-target'));
      if (t && t.id !== 'mapsvg') t.classList.add('coach-target');
      const modal = document.getElementById('modal'), box = document.getElementById('modalBox');
      if (modal && !modal.classList.contains('hidden') && box) {
        // a modal is open: sit beside it if there's room, otherwise dock along the bottom and shrink the modal
        const mb = box.getBoundingClientRect(), room = vw - mb.right - 20;
        if (room >= 230) {
          el.style.width = Math.min(360, room) + 'px';
          const tr = t ? t.getBoundingClientRect() : mb, H = el.offsetHeight;
          el.style.left = (mb.right + 10) + 'px';
          el.style.top = Math.min(vh - H - 8, Math.max(8, tr.top)) + 'px';
          return;
        }
        el.style.width = Math.min(vw - 16, 720) + 'px';
        document.body.classList.add('coach-docked');
        const H = el.offsetHeight;
        document.documentElement.style.setProperty('--coachH', H + 'px');
        el.style.left = Math.max(8, (vw - el.offsetWidth) / 2) + 'px';
        el.style.top = (vh - H - 8) + 'px';
        return;
      }
      const W = el.offsetWidth, Hh = el.offsetHeight;
      if (!t || s.side === 'center' || vw <= 900) { el.style.left = Math.max(8, (vw - W) / 2) + 'px'; el.style.top = (vw <= 900 ? 8 : Math.max(60, vh * 0.28 - Hh / 2)) + 'px'; return; }
      const r = t.getBoundingClientRect();
      let x = s.side === 'right' ? r.right + 14 : s.side === 'left' ? r.left - W - 14 : r.left + r.width / 2 - W / 2;
      let y = s.side === 'top' ? r.top - Hh - 14 : r.top;
      x = Math.min(vw - W - 8, Math.max(8, x)); y = Math.min(vh - Hh - 8, Math.max(56, y));
      el.style.left = x + 'px'; el.style.top = y + 'px';
    }
    // follow the modal opening, closing or changing size
    const replace = () => { if (i >= 0 && i < STEPS.length && !el.classList.contains('hidden')) place(STEPS[i]); };
    new MutationObserver(replace).observe(document.getElementById('modal'), { attributes: true, attributeFilter: ['class'] });
    new MutationObserver(replace).observe(document.getElementById('modalBox'), { childList: true });
    window.addEventListener('resize', replace);
    function end() { el.classList.add('hidden'); document.body.classList.remove('coach-docked'); i = STEPS.length; document.querySelectorAll('.coach-target').forEach(x => x.classList.remove('coach-target')); try { localStorage.setItem('scoundrels.tutorial', 'done'); } catch (e) {} }
    return {
      start() { i = 0; show(); },
      maybeStart() { if (!done()) this.start(); },
      on(ev) {
        if (i < 0 || i >= STEPS.length) return;
        const s = STEPS[i];
        if (ev === waitingFor) { i++; setTimeout(show, ev === 'heist' || ev === 'plan' ? 250 : 50); }
        else if (s.id === 'turn' && ev === 'factionTurn') { i++; setTimeout(show, 50); }
        else if (s.id === 'heist' && ev === 'downtime') { i++; setTimeout(show, 50); }
        else if (STEPS[i] && STEPS[i].at && document.querySelector(STEPS[i].at)) place(STEPS[i]);
      },
    };
  })();
  $('#btnNew').onclick = () => { if (S.over || confirm('Abandon this run and start a new one?')) openNewRun(); };
  $('#btnLegacy').onclick = () => openLegacy();
  // a face for someone on the wall
  const wallFace = (w, size) => portrait({ id: w.id, name: w.name, pb: w.pb, looks: w.looks, stress: 0, harm: 0 }, size);
  function openLegacy(back) {
    const l = loadLegacy();
    const draw = () => {
      const L2 = loadLegacy();
      openModal('<h3>Legacy</h3><p class="small">What outlives a crew. You have <b>' + L2.notoriety + ' notoriety</b> from ' + (L2.runs || 0) + ' run' + (L2.runs === 1 ? '' : 's') + '. Earn more by lasting, taking turf, doing jobs, winning, and playing with a run modifier.</p>' +
        (L2.veteran ? '<div class="vetline">' + portrait(L2.veteran, 48) + '<div><b>' + esc(L2.veteran.name) + '</b>, ' + L2.veteran.pb + ', is waiting for the next crew.<div class="small">Veteran: two best actions +1, no penalty for stepping in out of position.</div></div></div>' : '') +
        '<h2>Small advantages</h2><div class="ups">' + Object.entries(PERKS).map(([k, P]) => '<div class="up' + (L2.perks[k] ? ' owned' : '') + '"><div><b>' + P.n + '</b><div class="small">' + P.d + '</div></div>' +
          (L2.perks[k] ? '<span class="small">Yours</span>' : '<button data-perk="' + k + '" ' + (L2.notoriety >= P.cost ? '' : 'disabled') + '>' + P.cost + ' notoriety</button>') + '</div>').join('') + '</div>' +
        '<h2>The wall of the fallen</h2>' + (L2.wall.length ? '<div class="wall">' + L2.wall.map(w => '<div class="fallen' + (w.dead ? ' dead' : '') + '">' + wallFace(w, 64) + '<div><b>' + esc(w.name) + '</b> <span class="small">' + w.pb + '</span><div class="small">' + esc(w.why) + ' · run ' + w.run + ', cycle ' + w.cycle + ' · ' + (w.scores || 0) + ' jobs' + (w.traumas && w.traumas.length ? ' · ' + w.traumas.join(', ') : '') + '</div><div class="epitaph">' + esc(w.epitaph) + '</div></div></div>').join('') + '</div>' : '<p class="small">Nobody yet. Give it time.</p>') +
        '<p><button id="close">' + (back ? 'Back' : 'Close') + '</button></p>');
      box.querySelectorAll('[data-perk]').forEach(b => (b.onclick = () => { if (buyPerk(b.dataset.perk)) draw(); }));
      $('#close').onclick = () => { if (back) back(); else { closeModal(); render(); } };
    };
    draw();
  }
  // before a run: pick a modifier (or none); the legacy that comes with you
  let nrOffer = null, nrMod = null;
  function openNewRun() {
    const l = loadLegacy();
    if (!nrOffer) { nrOffer = shuffle(Object.keys(MODS)).slice(0, 3); nrMod = null; }
    const offer = nrOffer;
    const draw = () => {
      openModal('<h3>A new crew</h3><p class="small">The city is never quite the same: who holds what, and who hates whom, changes every run.</p>' +
        (l.veteran ? '<div class="vetline">' + portrait(l.veteran, 48) + '<div><b>' + esc(l.veteran.name) + '</b>, ' + l.veteran.pb + ', comes with you.</div></div>' : '') +
        (Object.keys(l.perks).length ? '<p class="small">Your advantages: ' + Object.keys(l.perks).map(k => PERKS[k].n).join(' · ') + '</p>' : '') +
        '<h2>Run modifier</h2><div class="mods">' + offer.map(k => '<button data-mod="' + k + '" class="' + (nrMod === k ? 'on' : '') + '"><b>' + MODS[k].n + '</b><span class="small">' + MODS[k].d + '</span><span class="small bonus">+' + MODS[k].bonus + ' notoriety</span></button>').join('') +
        '<button data-mod="" class="' + (!nrMod ? 'on' : '') + '"><b>No modifier</b><span class="small">The city as it usually is.</span></button></div>' +
        '<p><button id="start" class="go">Start the run</button> <button id="leg">Legacy (' + l.notoriety + ')</button> <button id="cancel">Not yet</button></p>');
      box.querySelectorAll('[data-mod]').forEach(b => (b.onclick = () => { nrMod = b.dataset.mod || null; draw(); }));
      $('#leg').onclick = () => openLegacy(() => openNewRun());
      $('#cancel').onclick = () => { closeModal(); if (S.over) showEnd(); else render(); };
      $('#start').onclick = () => { try { localStorage.removeItem(SAVE_KEY); } catch (e) {} newRun({ mod: nrMod }); nrOffer = null; focus = 'rooksend'; tab = 'jobs'; closeModal(); render(); renderLog(); };
    };
    draw();
  }

  function help() {
    openModal('<h3>How it works</h3>' +
      '<p><b>You are the Spider</b>, the mastermind of a small crew. You don\'t go on jobs. You choose them, send your people, and step in when it counts: a flashback to something you arranged earlier, or taking the fall for someone about to get hurt. Both cost <i>your</i> stress. Crack too often, or die, and the run is over.</p>' +
      '<p>Every place in the city belongs to someone. Five factions (and the Watch) hold the turf, and each one is always scheming to take more. You start with one cellar. <b>Hold ' + TURF_WIN + ' places</b> to rule the city.</p>' +
      '<p><b>Each cycle:</b> (1) choose a job — an offer from a faction, or one of your own against any place on the map; (2) the heist plays out and you step in at key moments; (3) the city pushes back; (4) downtime — one action for each of your people, two for you; (5) <b>the factions move</b>.</p>' +
      '<p><b>Play them off.</b> Factions hire you against their enemies. <i>Rob</i> pays coin; <i>Sabotage</i> stalls a faction\'s scheme; <i>Seize</i> ticks your clock on a place, and when it fills the place is yours (most places take 4 ticks, a great house\'s 6; a clean job adds 4); <i>Frame</i> pins a job on another faction so the two of them go to war. Every job raises your standing with the client and lowers it with the victim. Factions you\'ve angered come for your turf, and anyone you take a place from will try to take it back. Put people on <i>Defend</i> in downtime to slow them. Get any faction down to −2 and they\'ll come for your lair itself. Lose it and the run is over.</p>' +
      '<p><b>The map:</b> each district has three places, coloured by owner (black is yours). Arrows show which faction is moving on what, and the pie-shaped clocks beside a place show how far along they are (a red outline means it\'s yours under threat). ◆ marks a job offer. 🔥 is local heat.</p>' +
      '<p><b>Rolls</b> follow Blades rules: d6s equal to the action rating, keep the highest. 6 = success, 4–5 = success at a cost, 1–3 = trouble. <b>Stress</b> at 9 means trauma; four traumas and they retire. <b>Harm</b> 4 is death. <b>Heat</b> fills your wanted level. From wanted 3 the Watch raids one of your places each time it rises; at 4 it lays siege to your lair on a clock of its own. Lie low or bribe the Watch to bring it back down.</p>' +
      '<p><b>Your crew are people.</b> They pick up quirks (the bad ones are in red; hover any of them to see what it does), become partners or rivals, and bring you their problems between jobs. After ' + PROMO_AT + ' good scores someone becomes <b>Notorious</b> and picks a signature ability.</p>' +
      '<button id="close">Got it</button> <button id="tut">Replay the tutorial</button>');
    $('#close').onclick = closeModal;
    $('#tut').onclick = () => { closeModal(); coach.start(); };
  }

  function openPlan(j) {
    focus = j.district; zoomTo(focus);
    coach.on('plan');
    let plan = S.intel ? j.weak : 'stealth';
    let assign = autoAssign(plan, hands().map(m => m.id));
    const draw = () => {
      const roles = PLANS[plan].roles;
      const ed = engagementDice(j, plan);
      const filled = Object.values(assign).filter(Boolean).length;
      openModal('<h3>' + esc(j.name) + '</h3>' +
        '<div class="small">' + DIST[j.district].n + ' · ' + KINDS[LOCS[j.target].kind].n + ' held by ' + fmt(j.victim) + ' (' + STATUS[S.fac[j.victim].status] + ' towards you) · tier ' + j.tier + (j.client ? ' · for ' + fmt(j.client) : ' · on your own account') + '</div>' +
        '<p class="small"><i>Who do you send? You stay behind and run it.</i></p>' +
        '<p class="small">' + esc(JOBS[j.type].d) + '<br><b>If it works:</b> ' + esc(jobEffects(j)) + ' · +' + j.heat + ' heat. <b>If it fails:</b> ' + esc(fname(j.victim)) + ' −1' + (j.client ? ', ' + esc(fname(j.client)) + ' −1' : '') + '.</p>' +
        '<div class="plans">' + Object.entries(PLANS).map(([k, p]) => { const v = approachNet(j, k); return '<button data-p="' + k + '" class="' + (k === plan ? 'on' : '') + '" title="' + p.hint + '">' + p.n + (v ? ' <span class="pm ' + (v > 0 ? 'up' : 'down') + '">' + (v > 0 ? '+' : '−') + Math.abs(v) + '</span>' : '') + '</button>'; }).join('') + '</div>' +
        (DEFENCES[j.victim] ? '<div class="small defence"><b>' + esc(cap(fname(j.victim))) + ':</b> ' + esc(DEFENCES[j.victim].why) + '. Ready for ' + DEFENCES[j.victim].strong.map(p => PLANS[p].n).join(' and ') + ', soft against ' + PLANS[DEFENCES[j.victim].weak].n + '. ' + (approachNet(j, plan) > 0 ? '<b>This plan fits: +1d on every roll.</b>' : approachNet(j, plan) < 0 ? '<b>They\'re ready for this: −1d on every roll.</b>' : 'This plan is even: no bonus either way.') + ' Use the same plan on them again soon and they\'ll see it coming.</div>' : '') +
        '<div class="small">' + Math.min(4, 2 + j.tier) + ' obstacles, each needing one of these roles' + (S.intel ? ' · your intel says they\'re weak to ' + PLANS[j.weak].n : ' · gather intel in downtime to learn their weakness') + (PLANS[plan].extra ? ' · ' + PLANS[plan].extra : '') + '</div>' +
        '<div class="roles">' + roles.map((r, i) => {
          const cur = member(assign[i]);
          return '<div class="roleRow"><div><b>' + r.n + '</b><div class="small">' + r.a.map(cap).join(' / ') + '</div></div>' +
            '<select data-role="' + i + '"><option value="">— nobody (someone steps in at −1d) —</option>' +
            hands().map(m => { const b = bestAction(m, r.a); return '<option value="' + m.id + '" ' + (cur === m ? 'selected' : '') + ' ' + (m.harm >= 3 || m.away ? 'disabled' : '') + '>' + esc(m.name) + (m.away ? ' (away)' : '') + ' — ' + b.d + 'd ' + cap(b.a) + (m.stress ? ', stress ' + m.stress : '') + (m.harm ? ', ' + HARM[m.harm] : '') + '</option>'; }).join('') +
            '</select><span class="dice">' + (cur ? Math.max(0, bestAction(cur, r.a).d + Math.sign(approachNet(j, plan))) + 'd' : '—') + '</span></div>';
        }).join('') + '</div>' +
        '<p class="small">Whoever goes can only rest in the next downtime.</p>' +
        '<p>Engagement roll: <b>' + Math.max(0, ed.n) + 'd</b> <span class="small">(' + ed.parts.map(p => p[0] + ' ' + (p[1] > 0 ? '+' : '') + p[1]).join(', ') + ')</span> · Gear for flashbacks: ' + S.gear + '</p>' +
        '<button id="go" class="go" ' + (filled ? '' : 'disabled') + '>Launch the job</button> <button id="cancel">Not yet</button>');
      box.querySelectorAll('[data-p]').forEach(b => (b.onclick = () => { plan = b.dataset.p; assign = autoAssign(plan, hands().map(m => m.id)); draw(); }));
      box.querySelectorAll('[data-role]').forEach(s => (s.onchange = () => {
        const i = +s.dataset.role, id = s.value ? +s.value : null;
        // one person, one role: moving someone clears their old role
        Object.keys(assign).forEach(k => { if (id && assign[k] === id) assign[k] = null; });
        assign[i] = id; draw();
      }));
      $('#cancel').onclick = () => { closeModal(); render(); };
      $('#go').onclick = () => startHeist(j, plan, { ...assign });
    };
    draw();
  }

  // ---------- heist view
  let chooseResolve = null;
  ui.wait = () => new Promise(r => setTimeout(r, skip ? 0 : fast ? 150 : 850));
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
      (spider() ? '<h2>You</h2><div class="small"><b>' + first(spider()) + '</b> ' + pips(spider().stress, STRESS_MAX) + '</div>' : '') +
      '<h2>Crew</h2>' + H.crew.map(m => '<div class="small hcrew">' + portrait(m, 30) + '<b>' + first(m) + '</b> <i>' + PLANS[H.plan].roles.filter((r, i) => H.assign[i] === m.id).map(r => r.n).join(', ') + '</i> ' + pips(m.stress, STRESS_MAX) + ' <span class="harm' + Math.min(3, m.harm) + '">' + (HARM[m.harm] || '') + '</span>' + (m.out ? ' <span class="trauma">out</span>' : '') + '</div>').join('');
    const hl = $('#hlog'); hl.innerHTML = H.lines.map(l => { const w = l.who && member(l.who); return '<div class="' + (l.cls || '') + '">' + (w ? portrait(w, 30) + '<b>' + esc(first(w)) + ':</b> ' : '') + l.t + '</div>'; }).join(''); hl.scrollTop = hl.scrollHeight;
  };
  async function startHeist(j, plan, ids) {
    fast = false;
    openModal('<h3>' + esc(j.name) + '</h3><div class="heist"><div id="hside"></div><div><div id="hlog"></div><div id="prompt"></div>' +
      '<div class="row" style="margin-top:8px"><span><button id="abort">Call it off</button> <button id="fast">Faster</button> <button id="skip">Skip to the end</button></span><span class="small">You\'ll still be asked when it matters.</span></div></div></div>');
    $('#abort').onclick = () => { if (H) { H.aborted = true; if (chooseResolve) chooseResolve('accept'); } };
    $('#fast').onclick = e => { fast = !fast; e.target.classList.toggle('on', fast); };
    $('#skip').onclick = e => { skip = true; e.target.classList.add('on'); };
    skip = false;
    coach.on('heist');
    const sum = await runHeist(j, plan, ids);
    skip = false;
    ui.heistUpdate();
    $('#abort').disabled = true;
    S.phase = 'downtime';
    const head = '<div class="q">' + sum.text + '</div><div>+' + sum.coin + ' coin · +' + sum.rep + ' rep · +' + sum.heat + ' heat' +
      (sum.dead.length ? ' · <span class="trauma">Lost: ' + sum.dead.join(', ') + '</span>' : '') + '</div>' +
      (sum.effects.length ? '<div>' + sum.effects.join('<br>') + '</div>' : '') + (sum.ups.length ? '<div class="small">' + sum.ups.join('<br>') + '</div>' : '');
    H = null;
    if (S.over) { $('#prompt').innerHTML = head + '<button id="back">…</button>'; $('#back').onclick = showEnd; return; }
    $('#prompt').innerHTML = head + '<button id="back">The city pushes back…</button>';
    $('#back').onclick = () => showEntanglement();
  }
  function showEntanglement(pre) {
    const e = entanglement();
    const finish = extra => {
      if (extra) log(extra);
      log(e.t);
      save();
      if (S.over) return showEnd();
      openModal('<h3>Entanglements</h3>' + (pre ? '<p>' + pre + '</p>' : '') + '<p>' + e.t + '</p>' + (extra ? '<p>' + extra + '</p>' : '') + '<button id="close" class="go">On to downtime</button>');
      $('#close').onclick = afterEntanglement;
    };
    if (e.choice) {
      openModal('<h3>Entanglements</h3>' + (pre ? '<p>' + pre + '</p>' : '') + '<p>' + e.t + '</p>' + e.choice.map(c => '<button data-ch="' + c.k + '" ' + (c.k === 'pay' && S.coin < 2 ? 'disabled' : '') + '>' + c.t + '</button>').join(' '));
      box.querySelectorAll('[data-ch]').forEach(b => (b.onclick = () => finish(e.resolve(b.dataset.ch))));
    } else finish();
  }
  // after the city pushes back: someone may bring you a problem, and anyone who earned it gets their promotion
  function afterEntanglement() {
    const go = () => { closeModal(); render(); coach.on('downtime'); };
    const promos = () => { S.promos = (S.promos || []).filter(id => member(id)); if (S.promos.length) showPromotion(promos); else go(); };
    const e = S.over ? null : crewEvent();
    if (e) showCrewEvent(e, promos); else promos();
  }
  function showCrewEvent(e, then) {
    const faces = '<div class="cefaces">' + portrait(e.m, 84) + (e.other ? portrait(e.other, 84) : '') + '</div>';
    openModal('<h3>Crew business</h3><div class="cevent">' + faces + '<div><p>' + esc(e.t) + '</p><div class="cechoices">' + e.choice.map(c => '<button data-ce="' + c.k + '" ' + (c.dis ? 'disabled' : '') + '>' + esc(c.t) + '</button>').join('') + '</div></div></div>');
    box.querySelectorAll('[data-ce]').forEach(b => (b.onclick = () => {
      const t = resolveCrewEvent(e, b.dataset.ce); save(); render();
      if (S.over) return showEnd();
      openModal('<h3>Crew business</h3><div class="cevent">' + faces + '<div><p>' + esc(e.t) + '</p><p><b>' + esc(t) + '</b></p><button id="ceok" class="go">On to downtime</button></div></div>');
      $('#ceok').onclick = then;
    }));
  }
  function showPromotion(then) {
    const m = member(S.promos[0]), A = ABILITIES[m.pb];
    openModal('<h3>' + esc(m.name) + ' is Notorious</h3><div class="cevent">' + portrait(m, 96) + '<div><p>' + cap(['', 'one', 'two', 'three', 'four', 'five'][PROMO_AT]) + ' good scores, and the city knows the name. ' + esc(first(m)) + ' picks how they\'ll be known:</p><div class="cechoices">' +
      Object.entries(A).map(([k, v]) => '<button data-ab="' + esc(k) + '" class="go"><b>' + esc(k) + '</b> — ' + esc(v.d) + '</button>').join('') + '</div></div></div>');
    box.querySelectorAll('[data-ab]').forEach(b => (b.onclick = () => { promote(m.id, b.dataset.ab); save(); render(); then(); }));
  }
  function endDowntime() {
    coach.on('endDowntime');
    const lines = runDowntime();
    if (S.over) return showEnd();
    openModal('<h3>Downtime</h3><div class="small">' + (lines.join('<br>') || 'Nobody did much.') + '</div><p><button id="watch" class="go">Watch the city move</button></p>');
    $('#watch').onclick = () => { const go = () => { playFactionTurn(); coach.on('watch'); }; if (S.candidates) chooseRecruit(go); else go(); };
    render();
  }
  async function playFactionTurn() {
    closeModal();
    S.phase = 'cityturn';
    const R = factionTurn();
    R.forEach(r => log(r.t));
    await animateTurn(R);
    S.flash = R.filter(r => r.loc && (r.bad || /seize|take/.test(r.t))).map(r => r.loc);
    if (S.over) return showEnd();
    showTurnReport(R);
    coach.on('factionTurn');
  }
  function showTurnReport(R, replayed) {
    const live = S.phase === 'cityturn';
    openModal('<h3>The city moves' + (live ? '' : ' (cycle ' + S.lastTurn.cycle + ')') + '</h3>' + R.map(r => '<div class="rep' + (r.bad ? ' bad' : r.warn ? ' warn' : '') + '">' + swatch(r.f) + r.t + '</div>').join('') +
      '<p>' + (live ? '<button id="next" class="go">Begin cycle ' + (S.cycle + 1) + '</button> ' : '<button id="close">Close</button> ') + '<button id="replay">Replay on the map</button></p>');
    $('#replay').onclick = async () => { closeModal(); await animateTurn(R); showTurnReport(R, true); };
    if (live) $('#next').onclick = () => { newCycle(); tab = 'jobs'; closeModal(); render(); renderLog(); if (S.over) showEnd(); };
    else $('#close').onclick = () => { closeModal(); render(); };
    render();
  }
  // step through a turn on the map: each move gets its own arrow drawn in, a pulse on the target, and everything else fades
  function animateTurn(R) {
    return new Promise(done => {
      if (!R.length) return done();
      fitCity();
      const cap = $('#caption'), svg = $('#mapsvg');
      let k = 0, auto = true, timer = null;
      const dur = r => (r.loc ? 1700 : 1100);
      const draw = () => {
        const r = R[k];
        S.flash = r.loc ? [r.loc] : [];
        render();
        svg.classList.add('replaying');
        let h = '';
        if (r.loc) {
          const B = placePos(r.loc), col = clockInk(fcolor(r.f));
          if (r.from) {
            const A = placePos(r.from), dx = B[0] - A[0], dy = B[1] - A[1], d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d;
            const sx = A[0] + ux * 18, sy = A[1] + uy * 18, ex = B[0] - ux * 26, ey = B[1] - uy * 26, bend = Math.min(0.18, 40 / d);
            const p = 'M' + sx.toFixed(1) + ' ' + sy.toFixed(1) + ' Q' + ((sx + ex) / 2 - dy * bend).toFixed(1) + ' ' + ((sy + ey) / 2 + dx * bend).toFixed(1) + ' ' + ex.toFixed(1) + ' ' + ey.toFixed(1);
            h += '<circle class="hlsrc" cx="' + A[0] + '" cy="' + A[1] + '" r="20" style="stroke:' + col + '"/>';
            h += '<path class="hl-case" pathLength="1" d="' + p + '"/><path class="hl" pathLength="1" d="' + p + '" style="stroke:' + col + '" marker-end="url(#arrow-' + r.f + ')"/>';
          }
          h += '<circle class="hlring' + (r.bad ? ' bad' : '') + '" cx="' + B[0] + '" cy="' + B[1] + '" r="18" style="stroke:' + (r.bad || r.warn ? '#b8261b' : col) + '"/>';
        }
        if (r.pair) r.pair.forEach(f => holdings(f).forEach(id => { const [x, y] = placePos(id); h += '<circle class="hlpair" cx="' + x + '" cy="' + y + '" r="17" style="stroke:' + clockInk(fcolor(f)) + '"/>'; }));
        $('#dyn').insertAdjacentHTML('beforeend', h);
        cap.innerHTML = '<div class="cap' + (r.bad ? ' bad' : r.warn ? ' warn' : '') + '"><span class="ctr">' + (k + 1) + ' / ' + R.length + '</span><span class="ctext">' + swatch(r.f) + r.t + '</span>' +
          '<span class="cbtns"><button data-cc="prev" title="Previous" ' + (k ? '' : 'disabled') + '>◀</button><button data-cc="play" title="' + (auto ? 'Pause' : 'Play') + '">' + (auto ? '❚❚' : '▶') + '</button><button data-cc="next" title="Next">▶▶</button><button data-cc="done">Done</button></span></div>';
        cap.classList.remove('hidden');
      };
      const schedule = () => { clearTimeout(timer); if (auto) timer = setTimeout(() => (k < R.length - 1 ? (k++, draw(), schedule()) : finish()), dur(R[k])); };
      const finish = () => { clearTimeout(timer); cap.classList.add('hidden'); cap.onclick = null; svg.classList.remove('replaying'); S.flash = []; render(); done(); };
      cap.onclick = e => {
        const c = e.target.dataset && e.target.dataset.cc; if (!c) return;
        if (c === 'done') return finish();
        if (c === 'prev') { k = Math.max(0, k - 1); auto = false; }
        if (c === 'next') { if (k >= R.length - 1) return finish(); k++; auto = false; }
        if (c === 'play') { auto = !auto; if (auto && k >= R.length - 1) k = 0; }
        draw(); schedule();
      };
      draw(); schedule();
    });
  }
  function replayTurn() { if (S.lastTurn && S.lastTurn.items.length) animateTurn(S.lastTurn.items).then(() => showTurnReport(S.lastTurn.items, true)); }
  function showEnd() {
    const words = { spider: 'You are finished: dead, broken or gone. Without the Spider at its centre, the web comes apart.', win: '' + TURF_WIN + ' places answer to you. The factions that are left pay you tribute, and the Watch looks the other way.', crackdown: 'The Watch kicks in your door. The crew is scattered, hanged or hauled away.', nocrew: 'No one is left. The cellar is cold and the city forgets your names.', lair: 'Your lair falls. Without it, the crew scatters to the winds.' };
    const hist = loadHistory();
    openModal('<h3>' + (S.over === 'win' ? 'Victory' : 'The end of the crew') + '</h3><p>' + words[S.over] + '</p>' +
      '<p>' + S.cycle + ' cycles · ' + S.scoresDone + ' jobs · ' + turf() + ' places held · ' + S.rep + ' rep</p>' +
      '<p><b>+' + (S.earned || 0) + ' notoriety</b>' + (S.mod ? ' (including ' + MODS[S.mod].bonus + ' for ' + MODS[S.mod].n + ')' : '') + '. Spend it in <i>Legacy</i>.</p>' +
      (S.fallen.length ? '<p class="small">On the wall now: ' + S.fallen.map(f => esc(f.name) + ', ' + f.pb + ' (' + f.why + ')').join('; ') + '</p>' : '') +
      (() => { const alive = S.crew.filter(m => !m.isYou && m.harm < 4); const v = loadLegacy().veteran;
        return alive.length ? '<h2>Who carries on?</h2><p class="small">One survivor can join your next crew, tougher for it: their two best actions +1 and the Veteran trait.</p><div class="vets">' +
          alive.map(m => '<button data-vet="' + m.id + '" class="' + (v && v.name === m.name ? 'on' : '') + '">' + portrait(m, 56) + '<span><b>' + esc(m.name) + '</b><br><span class="small">' + m.pb + ' · ' + m.scores + ' jobs</span></span></button>').join('') + '</div>' : ''; })() +
      '<h2>Past runs</h2><div class="small">' + hist.map(h => h.why + ' — cycle ' + h.cycles + ', ' + (h.turf != null ? h.turf + ' places, ' : '') + h.scores + ' jobs').join('<br>') + '</div>' +
      '<p><button id="again" class="go">New run</button> <button id="close">Look at the map</button> <button id="fb">Send feedback</button></p>');
    $('#fb').onclick = feedback;
    $('#again').onclick = () => openNewRun();
    box.querySelectorAll('[data-vet]').forEach(b => (b.onclick = () => { keepVeteran(+b.dataset.vet); showEnd(); }));
    $('#close').onclick = () => { closeModal(); render(); };
  }
  onGameOver = () => {};
  window.showEnd = showEnd; window.openLegacy = openLegacy;

  const fresh = !load();
  if (!fresh && S.phase === 'cityturn') S.phase = 'downtime';
  if (fresh) newRun();
  render(); renderLog();
  coach.maybeStart();
}

if (typeof module !== 'undefined') module.exports = { PROMO_AT, checkDeaths, GOOD, BAD, ABILITIES, crewEvent, resolveCrewEvent, promote, gainQuirk, traitInfo, makeRivals, makePartners, diceFor, MODS, loadLegacy, saveLegacy, buyPerk, PERKS, keepVeteran, remember, LEGACY_KEY, portrait, looks, joinRecruit, freePlaybooks, VICE_INFO, BARKS, bark, gearMax, UPGRADES, buyUpgrade, purse, upkeep, hasUp, bio, approachNet, approachMods, DEFENCES, PLACE_MODS, get S() { return S; }, addHeat, applyJob, claimMax, lairId, owner, TURF_WIN, WANTED_MAX, HEAT_MAX, ONCE, claims, spider, hands, newRun, autoAssign, dtTaken, threats, runHeist, makeJob, genOffers, factionTurn, runDowntime, newCycle, entanglement, RECRUIT_MAX, dtOK, players, holdings, turf, rel, LOCS, DT, PLANS, JOBS, ui };
