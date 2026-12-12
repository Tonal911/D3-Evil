// Shared rules + data for server (Durable Object) and client.
import { MAP_W, MAP_H, MAP_ROWS, AREAS, TABLE_LAYOUTS } from './mapdata.js';
export { MAP_W, MAP_H, MAP_ROWS, AREAS, TABLE_LAYOUTS };

export const TILE = 24;               // final pixels per tile in map.png
export const TICK_MS = 50;            // server sim step
export const SNAP_EVERY = 2;          // broadcast every N ticks (10 Hz)
export const DAY_SECONDS = 480;       // one workday (9:00 -> 17:00) in real seconds
export const WEEK_DAYS = 5;           // Mon..Fri; the evil meter carries over between days
export const DAY_NAMES = ['MON', 'TUE', 'WED', 'THU', 'FRI'];
export const DAY_LONG = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
// balance: a decent group fills the meter in ~4 days
export const DIFFICULTY = {
  easy:   { label: 'EASY',   blurb: '~3 days of evil to fill', gain: 1.33, cone: 5.5, chase: 1.0 },
  medium: { label: 'MEDIUM', blurb: '~4 days of evil to fill', gain: 1.0, cone: 6.5, chase: 1.08 },
  hard:   { label: 'HARD',   blurb: 'you need the whole week', gain: 0.8, cone: 7.5, chase: 1.15 },
};
export const FLAP_AT = 7 / 8;
export const ONBOARD_UNTIL = 0.5;       // after a lost week, Monday 9am-1pm is eaten by a client
export const ONBOARD_SPEED = 3;         // ...but the clock runs 3x so it's ~80 real seconds
// each failed week in a row escalates (max 3): faster, sharper facilitators, longer cooldowns
export const ESCALATE = (L) => ({ speed: 1 + 0.15 * L, cone: 0.9 * L, half: 0.12 * L, cd: 1 + 0.5 * L, react: L });           // Friday 4:00pm: everyone gets pulled into the FLAP
export const GAIN = { task: 0.12, dish: 0.12, dishAI: 0.05, workshop: 0.04, workshopAI: 0.012, note: 0.35, aiMult: 0.22, caughtPenalty: 1.5, seedDrain: 0.005, special: 2.5, power: 0.4, sabotage: 1.6 };
export const SPEED = 4.2;             // tiles / s
export const RADIUS = 0.3;            // collision radius (tiles)
export const LIGHT = 5.2;             // light radius (tiles)
export const HEAR_VOICE = 9;          // voice fades to 0 at this distance
export const CHAT_RANGE = 8;
export const WHISPER_RANGE = 2.6;
export const CONE_RANGE = 6.5, CONE_HALF = 0.75;   // facilitator vision
export const WITNESS_RANGE = 4.2;
export const CATCH_DIST = 0.75;
export const METER_GOAL = 100;

// ------------------------------------------------------------------ characters
// role: resident (evil team), facilitator, npc
export const CHARS = {
  jackie:   { name: 'Jackie Bleastern Chan', role: 'resident', playable: true, blurb: 'Bleastern European. Goes BLEAST MODE: fire eyes, backflip kick. Can also literally explode.', powers: { F: 'BLEAST KICK' } },
  bolo:     { name: 'BOLO', role: 'resident', playable: true, blurb: 'Man of few words. Depth knows no bounds. BOLO MODE: floats, summons the universe. And he fishes too.', powers: { F: 'FISH ATTACK' } },
  doc:      { name: 'Doctor Ligma Shygma, Ph.D.', role: 'resident', playable: true, blurb: 'Shy but sigma. Educated: faster evil. DIAGNOSIS reveals which coworkers are secretly evil.', powers: { F: 'DIAGNOSIS' } },
  papa:     { name: 'Papa', role: 'resident', playable: true, blurb: 'Says nothing. Everyone salutes. Never gets sent to HR... but gets SHADOWED, and saluting draws eyes.', powers: { F: 'SILENT AUTHORITY' } },
  mama:     { name: 'D3 Mama', role: 'resident', playable: true, blurb: 'Tired. Dumped. Granddaughter twinkle (5% escape). MAMA NEEDS HER BELMONTS: smoke + infinite cigarettes.', powers: { F: 'BELMONTS' } },
  jeffonica:{ name: 'Jeffonica Joubert', role: 'resident', playable: true, blurb: 'Sings. That is all. Jeffonica Joubeeeert.', powers: { F: 'SING' } },
  va:       { name: 'VA Du Grupitol', role: 'resident', playable: true, blurb: 'BEWARE. Most evil and devious. Evil counts half, but BRAZEN EVIL: do evil right in front of them.', powers: { F: 'BRAZEN EVIL' } },
  wiggler:  { name: 'Resident Evil (The Wiggler)', role: 'resident', playable: true, blurb: "She's an older. Bro.", powers: { F: 'BRO' } },
  rager:    { name: 'Rager Bannie', role: 'resident', playable: true, blurb: 'Probably raging right now. LEMON RAGER: lemon head, fire eyes, headbutt that explodes.', powers: { F: 'LEMON RAGER' } },
  sniper:   { name: 'Sniper Gonzalez', role: 'resident', playable: true, blurb: 'Snipes. Zalez. Strongest attack in the office. Also: TACO EXPLOSION.', powers: { F: 'TACO EXPLOSION' } },
  suster:   { name: 'SUSTER-CHAN', role: 'resident', playable: true, double: true, blurb: 'Facilitator. Double agent. They ignore her. INTEL reveals every facilitator. Frees people from the Fishbowl.', powers: { F: 'INTEL' } },
  batman:   { name: 'BATMAN', role: 'resident', playable: false, blurb: 'Bat.' },
  deadwife: { name: 'Dead Wife', role: 'npc', blurb: 'We miss her so much. So graceful.' },
  potato:   { name: 'Potato', role: 'npc' },
  god:      { name: 'God', role: 'facilitator' },
  wgj:      { name: 'White Girl Jesus', role: 'facilitator' },
  labaddie: { name: 'La Baddie', role: 'facilitator' },
  coffeegirl: { name: 'Coffee Pot Girl', role: 'npc' },
  sugarjeff:  { name: 'Sugar Bush Jeff', role: 'npc' },
  seedguy:    { name: 'Seed Guy', role: 'npc', company: 'Seed Guy' },
  baldcap:    { name: 'Big Bald Capital', role: 'npc', company: 'Big Bald Capital', client: true },
  dogmom:     { name: 'Dog Moms Inc.', role: 'npc', company: 'Dog Moms Inc.', client: true },
  paperbros:  { name: 'Paper Bros', role: 'npc', company: 'Paper Bros', client: true },
  chickenmag: { name: 'Chicken Magazine', role: 'npc', company: 'Chicken Magazine', client: true },
  assistant:  { name: "The CEO's Assistant", role: 'npc', company: 'Big Bald Capital' },
  plasticgirl:{ name: 'Plastic Girls', role: 'npc', company: 'Plastic Girls', client: true },
  back2work:  { name: 'Back2Work', role: 'npc', company: 'Back2Work', client: true },
  theater1:   { name: 'Theater Kid', role: 'npc', company: 'Theater Kids' },
  theater2:   { name: 'Theater Kid', role: 'npc', company: 'Theater Kids' },
  womanold:   { name: 'Womanhood Inc.', role: 'npc', company: 'Womanhood Inc.' },
  womanyoung: { name: 'Womanhood Inc.', role: 'npc', company: 'Womanhood Inc.' },
  staffA:     { name: 'Startup Staff', role: 'npc' },
  staffB:     { name: 'Startup Staff', role: 'npc' },
  staffC:     { name: 'Startup Staff', role: 'npc' },
  staffD:     { name: 'Startup Staff', role: 'npc' },
};
export const PLAYABLE = Object.keys(CHARS).filter((k) => CHARS[k].playable);
export const STARTUPS = ['Synergize.ai', 'Pivotly', 'Blockchain Bakery', 'Hustle Hub', 'Vibe Ventures', 'Disruptr', 'Mindful Metrics', 'Kombucha Cloud', 'Dog Moms Inc.', 'Paper Bros', 'Theater Kids', 'Womanhood Inc.', 'Chicken Magazine', 'Big Bald Capital'];

export const COOLDOWNS = { jackie: { F: 22 }, bolo: { F: 32 }, doc: { F: 38 }, papa: { F: 45 }, mama: { F: 38 }, jeffonica: { F: 6 }, va: { F: 55 }, wiggler: { F: 3 }, rager: { F: 28 }, sniper: { F: 32 }, suster: { F: 40 } };
export const EVIL_MULT = { va: 0.5, suster: 0.5, doc: 1.25 };

// ------------------------------------------------------------------ lines
export const LINES = {
  facilitator: ["Let's make space for each other.", 'You need to be a leader.', 'Have we set norms for this?', "Let's respect our boundaries.", "Remember: we're a horizontal hierarchy.", 'Lead quietly.', "Let's hold space for that.", 'How are we feeling, as a team?', 'Empathy first.', "Let's circle back in the debrief.", 'Team building is a verb.', 'Be a quiet leader.', 'Create boundaries, then respect them.', "I'm noticing a lot of energy in this corner."],
  spotted: ["Excuse me??", 'I am NOTICING something.', 'Is that... evil?', "That doesn't feel aligned with our norms!", 'HEY. Boundaries!', "We need to talk. Now."],
  giveup: ['Hm. I must have imagined it.', 'Oh you are WORKING. Love that.', "Okay. I'm making space for that.", 'Carry on, leaders.'],
  god: ['...', 'I see everything.', 'Let there be deliverables.', 'Who touched my stapler.'],
  godcatch: ['THOU SHALT NOT.', 'BEHOLD: CONSEQUENCES.', 'WRATH. (with empathy)'],
  wgj: ['*applause*', 'Love the energy. Not the evil.', "Let's unpack that."],
  labaddie: ['I own the whole.', 'The whole thing? Mine.', 'Own it. Like I own the whole.'],
  suster: ['Psst. Coast is clear.', 'I saw nothing. Go.', 'Heads up...'],
  mama: ['*sigh*', "I'm fine.", 'She took the good pan.', 'Mama needs her Belmonts.', "I'm a granddaughter, actually."],
  va: ['MWAHAHAHA', 'hehehe...', 'MWAHAHA', 'evil is a lifestyle', 'mwehehe'],
  wiggler: ['bro', 'bro.', 'bro', 'brooo', 'bro?'],
  wigglerOlder: ["she's an older"],
  jeffonica: ['♪ Jeffonica Joubeeeeert ♪', '♪ la la laaa ♪', '♪ Joubert, Joubeeert ♪', '♪ mmm-hmm-hmm ♪'],
  bolo: ['.', '...', '.'],  // Bolo only ever says a period. Or three.
  papa: ['...'],
  doc: ['Statistically, this is evil.', 'Peer-reviewed.', 'As a doctor...', 'Fascinating.'],
  rager: ['grr', '...', 'ugh.', 'I AM CALM.'],
  sniper: ['*adjusts scope*', 'zalez.', 'Snipes.'],
  jackie: ['hiyah.', '...', 'Bleast.'],
  batman: ['Bat.'],
  potato: ['...'],
  sugarjeff: ["In fact I'm in the sugar bush right now.", 'My name Jeff.'],
  coffeegirl: ['*slurp*', '♪ (tinny music) ♪', '*refills*', '*slurrrp*'],
  seedguy: ['Got seeds. Ask no questions.', 'Seeds are a long-term play.', "You didn't see me.", 'Organic. Allegedly.'],
  womanhood: ["It's plastic, but it's ECO.", 'Plastic is a renewable feeling.', 'Have you tried laminating it?', 'Biodegradable in, like, spirit.'],
  theater: ['Red leather, yellow leather!', 'Yes, AND.', 'This office is my stage.', "Unique New York!"],
  assistant: ['Sir, actually, the numbers-', 'If I could just-', 'Respectfully, sir-', '*types furiously*'],
  plastic: ['This chair used to be 400 bottles.', 'Plastic is forever. Like love.', 'Have you considered: more plastic?'],
  back2work: ['Have you considered a career in content?', 'We have funding until March. Probably.', 'Upskilling! Reskilling! Skilling!'],
  client: ['Is this the synergy?', 'Can I get an update on the deck?', 'Love the vibe here.', "Who's the point person?"],
  staff: ['*typing*', 'circling back...', 'per my last email', 'shipping it', "can you see my screen?"],
  ally: ['no sweatpants please'],
  snitch: ["I'm TELLING.", 'HR!!!', 'Um, excuse me, FACILITATOR?'],
  neutral: ['...what?', 'huh?', 'is that a startup?'],
  pitch: ['Wait! Can I show you our Figma?', 'Quick! Pitch deck! 40 slides!', "Have you seen our roadmap? It's 9 slides. Just the intro."],
  deadwife: [
    'The Wilhelm scream was first recorded for the 1951 film Distant Drums.',
    "Jaws' mechanical shark was nicknamed Bruce, after Spielberg's lawyer.",
    "The blood in Psycho's shower scene was Bosco chocolate syrup.",
    "The THX sound system is named partly after George Lucas's first feature, THX 1138.",
    'A best boy is the chief assistant to the gaffer or the key grip.',
    'Foley artists are named after Jack Foley, who started at Universal in the silent era.',
    'Standard 35mm film has four perforations per frame.',
    "The term B-roll comes from A/B roll editing on film.",
    "A clapperboard is also called a slate.",
    'The Jazz Singer (1927) was a part-talkie. Most of it is silent.',
    'Kodak announced the end of Kodachrome in 2009.',
    'CinemaScope squeezed the image horizontally by a factor of two.',
    'Moth bless. May moth be with you.',
  ],
};
export const BIBLE = ['DONT TALK TO ME BEFORE IVE HAD MY IDEATION', 'IM A RAINDROP IN A DROP OF RAIN', '"Ok, we can slap them" - Lily', 'Moth bless. May moth be with you.', 'She will be missed very moth.', 'RIZZLER BUSKER RIZZLING OUT', 'PROM: SAVE THE DATE: JULY 25', 'Twerk Race 3D', 'Awesome Rocky birth: our child Rocky Bro, born from Resident Evil.', 'We tried to repress and suppress each other, but we should\'ve reclaimed each other.', 'Mama needs her Belmonts.', 'no sweatpants please'];

export const FLAP_LESSONS = [
  'We learned that evil is a team sport, and the team did not play.',
  'Lesson: the dish pile is not a strategy.',
  'We acknowledge that the stapler is still on God\'s desk.',
  'Failure is just success that hasn\'t been ideated yet.',
  'We need to make more space for evil next week.',
  'Rocky Bro deserved better. We acknowledge that.',
  'Key learning: look busy LESS, be evil MORE.',
  'Progress is not linear. Neither is the caterpillar-dog.',
];
export const RAMBLES = {
  baldcap: ['So our thesis is basically: what if money, but MORE.', 'We only invest in founders who wake up at 4am.', 'I was bald before it was a strategy.', "We're pre-revenue but post-vibes.", "Our portfolio is mostly other portfolios.", 'Have you heard of compound interest? I invented it. Emotionally.'],
  dogmom: ["Every dog is a CEO if you believe in them.", 'We are launching dog LinkedIn.', 'My dog has a podcast. Twelve listeners. All dogs.', "We don't say leash, we say partnership cord.", 'Our dogs are on a four-day work week.'],
  paperbros: ['Paper is back. It never left. We never left.', 'We pivoted from paper to... thicker paper.', 'Have you SMELLED a fresh ream?', 'Our Q3 was mostly cardboard, honestly.', 'Digital is a phase.'],
  chickenmag: ['This month\'s cover: chickens, but in winter.', 'We had a scandal. A rooster. I can\'t talk about it.', 'Print is not dead, it is just very, very tired.', 'Our readers are mostly chickens? We think?', 'We are doing a chicken of the year. It is a chicken.'],
};
export const WORKSHOPS = ['Making Space 101', 'Setting Norms & Respecting Them', 'Creating Boundaries (Together)', 'Quiet Leadership Intensive', 'Thriving in a Horizontal Hierarchy', 'Empathy Mapping: Advanced', 'Team Building is a Verb', 'Holding Space for Holding Space'];

// one-on-one questions: [question, [answers...], correctIndex]
export const HR_QUESTIONS = [
  ['How have you been making space for your teammates?', ['I leave the room.', 'By intentionally holding space for their journeys.', 'I sit on two chairs.'], 1],
  ['Do you feel connected to your team?', ['Deeply. Like a group chat that never mutes.', 'We share a microwave.', 'Define team.'], 0],
  ['Are you listening to the team, or to your mandator?', ['The mandator. They pay.', 'Neither. Podcasts.', "I'm listening to the space BETWEEN them."], 2],
  ["How are your vision and the team's diverging re: deliverables?", ["They're converging in a non-linear way.", 'What deliverables?', 'Mine is better.'], 0],
  ['What does "making space" mean to you?', ['Clearing my desk.', 'Inviting quieter voices to co-create.', 'Personal space. Six feet.'], 1],
  ['Describe your leadership style.', ['Evil.', 'Quiet. Horizontal. Very horizontal.', 'I lead from behind (a desk).'], 1],
  ['How can we support you right now?', ['Give me the stapler.', 'By trusting the process together.', 'Unlock this room.'], 1],
  ['What norm did you break?', ['All of them.', "I'm co-creating NEW norms.", 'Norms are a social construct.'], 1],
  ['Rate your alignment from 1 to 10.', ['Chaotic evil.', 'I prefer not to quantify my journey.', '3'], 1],
  ['Why is there a dish pile?', ['The sink is a shared space and I honour it.', 'Rocky Bro told me to.', 'What dish pile.'], 0],
  ['How do you feel about feedback?', ['I receive it as a gift.', 'I fear it.', 'I give it. Anonymously. In the sink.'], 0],
  ['What is one boundary you set this week?', ['I stopped answering emails after 4am.', 'I fenced off my desk.', 'I set one with the printer.'], 0],
  ['Who on your team needs more empathy right now?', ['Everyone, including me, in different ways.', 'The printer.', 'Not Papa. Papa is fine.'], 0],
  ['How is your energy showing up today?', ['Grounded and generative.', 'Like a dropped call.', 'Caffeinated.'], 0],
  ['Are you wearing sweatpants?', ['No sweatpants please.', 'Define sweatpants.', 'Absolutely not. I respect the culture.'], 2],
  ['What would a quiet leader do here?', ['Nod meaningfully.', 'Leave quietly.', 'Scream, but quietly.'], 0],
  ['How do you show up for your pod?', ['Physically, sometimes.', 'With radical presence and snacks.', 'Via Slack.'], 1],
  ['Where do you see yourself in the horizontal hierarchy?', ['Next to everyone, equally.', 'At the top. Horizontally.', 'Under the table.'], 0],
  ["What is Rocky Bro to you?", ['A rock.', 'Who?', 'A colleague I deeply respect, no further questions.'], 2],
  ['How will you hold yourself accountable?', ['A sticky note on my monitor that says "accountability".', 'I will not.', 'By checking in with my pod, compassionately.'], 2],
];

// ------------------------------------------------------------------ tasks = minigames
// Every evil task is a short skill minigame (8-15s for a competent player, never >20s) played at a station.
// st = station type: d desk computer, R printer, C coffee, S sink, M microwave, F fridge, H whiteboard,
// V screen, G God's desk, e seed tray, w water cooler, B shelf.  min = server-side minimum seconds (anti-cheat).
export const MINIGAMES = {
  dogcpr:       { client: 'Dog Moms Inc.', title: 'Dog CPR Training', st: 'V', gain: 4, min: 6, how: 'Press SPACE exactly on the beat 15 times (watch the marker hit the dots). Then ENTER twice to boop the nose.' },
  dogsite:      { client: 'Dog Moms Inc.', title: 'Fix Her Website', st: 'd', gain: 4, min: 6, how: 'Drag the menu, logo, dog photo, paw and ADOPT button into their matching dashed boxes. Close pop-ups (click the X) when they get in the way.' },
  minime:       { client: 'Dog Moms Inc.', title: 'Mini-Me: The Dog Is My Baby', st: 'd', gain: 4, min: 6, how: 'Look at her item at the top. Click the dog-sized copy that matches it EXACTLY (colour, stripes, pattern).' },
  contactchain: { client: 'Paper Bros', title: 'The Contact Chain', st: 'd', gain: 5, min: 7, how: 'Find the CALL NEXT name in the rolodex and click their card (watch out for lookalike names). They get fired. Repeat, then press the button.' },
  paperclip:    { client: 'Paper Bros', title: 'Fix the Factory With a Paperclip', st: 'R', gain: 4, min: 5, how: 'Click the paperclip, then drag it along the conveyor to the gear without touching the walls.' },
  pitch:        { client: 'Big Bald Capital', title: 'The Pitch Meeting', st: 'V', gain: 5, min: 7, how: 'The CEO says something insane. Pick the MOST flattering reply before the timer runs out. 4 rounds.' },
  hockey:       { client: 'Big Bald Capital', title: 'Hockey Ticket Charity', st: 'd', gain: 4, min: 5, how: 'Cash in hand? Click the gold TAX WRITE-OFF safe as it slides by. Ticket in hand? Click a KID. Never click a charity stand.' },
  nameit:       { client: 'Big Bald Capital', title: 'Name It After Me', st: 'H', gain: 4, min: 5, how: 'Drag his name plaque onto each building as it slides past. Skip the hospital.' },
  seedhotline:  { client: 'Seed Guy', title: 'Regional Seed Regulator Hotline', st: 'd', gain: 4, min: 8, how: 'Seed Guy names a region: click it on the map. Then click the stamp he asks for. He will change his mind. 3 times.' },
  plantit:      { client: 'Seed Guy', title: 'Plant It (He Will Un-Plant It)', st: 'e', gain: 4, min: 6, how: 'Click the glowing spot to plant. Click his hand to slap it away before he un-plants one. Fill all 9.' },
  phonesnatch:  { client: 'Chicken Magazine', title: 'Phone Snatcher', st: 'B', gain: 4, min: 6, how: 'Click people looking at their PHONE before they look up. Leave the magazine readers alone. 8 swaps.' },
  coverlayout:  { client: 'Chicken Magazine', title: 'Cover Layout', st: 'R', gain: 4, min: 5, how: 'Move (arrows / drag) and resize (+ / - / wheel) the chicken to fit the yellow guide, then press ENTER. 3 covers.' },
  shellgame:    { client: 'Womanhood Inc.', title: 'Find Your Actual Job', st: 'H', gain: 4, min: 5, how: 'Watch which folder gets your job description. Follow it through the shuffle, then click it. 3 rounds.' },
  signit:       { client: 'Womanhood Inc.', title: 'Get It Signed', st: 'd', gain: 5, min: 6, how: 'Steer the proposal (arrows / mouse) to the boss. Dodge the committee ladies. Get 3 signatures.' },
  makead:       { client: 'Theater Kids', title: 'Make Us an Ad', st: 'V', gain: 4, min: 6, how: 'Look at the two vibe icons. Pick the image, slogan and font that fit one of them. Then click the sparkles fast.' },
  plasticsort:  { client: 'Plastic Girls', title: 'Plastic Sorter', st: 'w', gain: 4, min: 6, how: 'Each item shows a number 1-7. Press that number (or click the matching bin) before it falls off.' },
  buildchair:   { client: 'Plastic Girls', title: 'Build the Chair', st: 'd', gain: 4, min: 6, how: 'Click a plastic block, then click where it goes in the chair outline. R rotates. Fill the chair.' },
  zoomcall:     { client: '*', any: true, title: 'Stakeholder Interview', st: 'd', gain: 4, min: 8, how: 'Their attention drains FAST. Mash any keys to type a dumb question, ENTER to send it. Shake your mouse like crazy. Yell into your mic. If it hits zero they leave the call. Keep them 15s.' },
  reskill:      { client: 'Back2Work', title: 'Reskill the Workforce', st: 'd', gain: 4, min: 6, how: 'Send each person to a gig with NO skill icons in common with theirs. Click the gig or press 1-6.' },
  drumcircle:  { client: 'Womanhood Inc.', title: 'The Empowerment Drum Circle', st: 'V', gain: 4, min: 6, how: 'The circle drums 4 beats, then it is YOUR turn: echo them on the beat with the ARROWS and SPACE (gong). Grey = silence. 3 bars.' },
  brunchseats: { client: 'Womanhood Inc.', title: 'Networking Brunch Seating', st: 'H', gain: 4, min: 5, how: 'Drag each guest to a seat. Neighbours must share a name-tag icon, like dominoes. Start from the boss.' },
  shrinkwrap:  { client: 'Plastic Girls', title: 'Shrink-Wrap Everything', st: 'd', gain: 4, min: 6, how: 'Hold the mouse and draw a loop around things on the conveyor to shrink-wrap them before they fall off. Wrap 8.' },
  pinkpaint:   { client: 'Plastic Girls', title: 'Make It Pink', st: 'B', gain: 4, min: 6, how: 'Hold the mouse and roll pink paint over the furniture until it is 90% pink. Do not paint the cat or the intern.' },
  pupachino:   { client: 'Dog Moms Inc.', title: 'Pupachino Barista', st: 'd', gain: 4, min: 6, how: 'Read the dog\'s order bubble. Click the right cup, foam and bones, then ring the bell. 3 dogs.' },
  goldbars:    { client: 'Big Bald Capital', title: 'Golden Parachute', st: 'V', gain: 4, min: 6, how: 'Steer the CEO with the LEFT / RIGHT arrows. Grab 10 gold bars. Dodge the tax auditors\' paper planes.' },
  faxfrenzy:    { client: 'Paper Bros', title: 'Fax Frenzy', st: 'd', gain: 4, min: 6, how: 'Click the pages IN ORDER (or press 1-6) to feed the fax. Only when the light is GREEN, or it jams: then click the machine (or SPACE) to whack it.' },
  shredder:     { client: 'Paper Bros', title: 'Shred the Evidence', st: 'd', gain: 4, min: 6, how: 'The front document: evil (red stamp, money, DO NOT SHRED)? UP to shred. Boring (coffee, cat, menu)? DOWN to file. Or click the machine.' },
  seedsort:     { client: 'Seed Guy', title: 'Sort the Regulated Seeds', st: 'd', gain: 4, min: 6, how: 'Steer the falling seed into the bin of its colour with LEFT/RIGHT, DOWN to drop. Or click a bin. Grey ??? seeds are unregulated: they go to Seed Guy.' },
  seedsmuggle:  { client: 'Seed Guy', title: 'Smuggle Seeds Past Customs', st: 'V', gain: 4, min: 6, how: 'Press SPACE (or click) to drop a seed packet into the box below Seed Guy. Only while the customs officer looks AWAY. 5 packets.' },
  chickenshoot: { client: 'Chicken Magazine', title: 'Cover Shoot', st: 'V', gain: 4, min: 6, how: 'Aim the camera with the mouse. Click (or SPACE) the instant the chicken strikes a POSE. Not while it struts. 3 good shots.' },
  headline:     { client: 'Chicken Magazine', title: 'Write the Headline', st: 'd', gain: 4, min: 6, how: 'Watch what each chicken craves, then click the picture-words in the same order, left to right. Chickens can\'t read. They can feel.' },
  linkedin:   { client: 'Back2Work', title: 'Rewrite Their LinkedIn', st: 'd', gain: 4, min: 6, how: 'Their old job has a skill icon. Click the rebrand card with the SAME icon (or press 1-3) before the recruiter scrolls past. 4 workers.' },
  gigrush:    { client: 'Back2Work', title: 'Gig Rush', st: 'd', gain: 4, min: 6, how: 'Three gig apps at once. When a lane turns green, press its arrow (LEFT / DOWN / RIGHT) or click it. Not before: the food is still cooking. 9 gigs.' },
  titleslots: { client: 'Back2Work', title: 'Job Title Slot Machine', st: 'V', gain: 4, min: 6, how: 'Press SPACE to stop each reel on the picture the worker asked for. Wrong picture: that reel spins again. 3 titles.' },
  hitmark:    { client: 'Theater Kids', title: 'Hit Your Mark', st: 'H', gain: 4, min: 6, how: 'Click a kid, then click their matching coloured mark (or move them with the ARROWS, SPACE swaps kid). Both on their marks before the spotlight. 3 scenes.' },
  jazzhands:  { client: 'Theater Kids', title: 'Jazz Hands', st: 'V', gain: 4, min: 6, how: 'Arrows fall to the stage line. Press that ARROW key as it hits the line. Miss one and the bar starts over. 4 bars.' },
  costume:    { client: 'Theater Kids', title: 'Quick Costume Change', st: 'B', gain: 4, min: 6, how: "Dress the kid like the director's card: click the matching hat, cape and mask on the rack (or press 1-9) before the curtain rises. 3 shows." },
  sabotage:     { client: 'The Office', title: 'Office Sabotage', st: '*', gain: 0, min: 2, how: 'Anyone can do it. Punch in the arrow sequence FAST to wreck it. It adds evil, and the office reacts.' },
  stapler:      { client: 'God', title: "Steal God's Stapler", st: 'G', gain: 9, min: 6, how: "Reach toward the stapler. Only grab (SPACE) while God's hand is lifted. Pull back without touching anything." },
  // special-purpose
  dish:         { client: 'The Office', title: 'Leave a Dirty Dish', st: 'S', gain: 1, min: 1.5, infinite: true, how: 'Press LEFT, RIGHT, LEFT, RIGHT... to smear the dish. Then it goes on the pile.' },
  ritual:       { client: 'Rocky Bro', title: 'Free Rocky Bro', st: '*', gain: 0, min: 4, how: 'Everyone at the cage presses the SAME arrow together before the bar runs out. One miss knocks Rocky back.' },
  spaghetti:    { client: 'Monday Team Building', title: 'Spaghetti Tower', st: '*', gain: 0, min: 0, how: 'Press SPACE to drop each layer. Only the overlap stays. 10 layers + marshmallow.' },
  notes:        { client: 'Workshop', title: 'Workshop: Look Busy', st: '*', gain: 0, min: 0, how: 'Her back is turned: type the pink letters of the evil mantra. She turns around: mash any keys to look busy, or she notices.' },
};
// Each week: 3 teams of 4 (the 11 playable residents + Potato), each with one MANDATOR (a client) for the whole week.
// The team only gets that mandator's minigames (plus the Stakeholder Interview, which every mandator has).
export const MANDATORS = {
  baldcap:    { company: 'Big Bald Capital', line: "Big Bald Capital. We put the 'capital' in capitalism. And the 'bald'. Make me richer.", buzz: ['ROI', 'yacht', 'legacy', 'disrupt', 'gold', 'shareholder', 'synergy', 'empire'] },
  dogmom:     { company: 'Dog Moms Inc.', line: "Dog Moms Inc. Our dogs are our babies. Our babies need a brand. Woof.", buzz: ['fur baby', 'community', 'wellness', 'paw', 'adopt', 'love', 'organic', 'mom'] },
  paperbros:  { company: 'Paper Bros', line: "Paper Bros. Paper is back, bro. Paper never left. Find us a contact.", buzz: ['paper', 'network', 'contact', 'pipeline', 'B2B', 'scale', 'bro', 'tangible'] },
  chickenmag: { company: 'Chicken Magazine', line: "Chicken Magazine. The magazine for chickens. Our readers can't read. Grow our readership.", buzz: ['content', 'viral', 'engagement', 'chicken', 'print', 'audience', 'brand', 'feathers'] },
  plasticgirls: null,
  plasticgirl:{ company: 'Plastic Girls', line: "Plastic Girls. Plastic is a renewable feeling. Make it furniture.", buzz: ['sustainable', 'plastic', 'aesthetic', 'circular', 'vibe', 'pink', 'design', 'forever'] },
  seedguy:    { company: 'Seed Guy', line: "Seed Guy. Seeds. Regulated, unregulated, it's a spectrum. Plant my vision.", buzz: ['seed', 'growth', 'regulation', 'organic', 'scale', 'roots', 'harvest', 'regional'] },
  back2work:  { company: 'Back2Work', line: "Back2Work. Your decades of expertise are now... content. Reskill them. Keep them on the call.", buzz: ['reskill', 'gig', 'upskill', 'hustle', 'pivot', 'talent', 'remote', 'agile'] },
  theater1:   { company: 'Theater Kids', line: "Theater Kids. We're SO not a brand. We're a MOVEMENT. With merch.", buzz: ['authentic', 'movement', 'storytelling', 'drama', 'Gen Z', 'immersive', 'jazz hands', 'merch'] },
  womanold:   { company: 'Womanhood Inc.', line: "Womanhood Inc. We are women. We are incorporated. Sign here.", buzz: ['empower', 'community', 'leadership', 'women', 'signature', 'legacy', 'circle', 'authentic'] },
};
delete MANDATORS.plasticgirls;
export const TEAM_SIZE = 4;
export const TASK_POOL = Object.keys(MINIGAMES).filter((k) => !['dish', 'ritual', 'notes', 'spaghetti', 'sabotage', 'stapler'].includes(k));
// Office sabotage: any team, any time. Station type -> what you do (God's stapler is the one on his desk).
export const SABOTAGE = {
  C: { mg: 'sabotage', label: 'unplug the coffee machine' },
  R: { mg: 'sabotage', label: 'jam the copier' },
  M: { mg: 'sabotage', label: 'microwave a fish' },
  F: { mg: 'sabotage', label: 'swap the fridge labels' },
  w: { mg: 'sabotage', label: 'salt the water cooler' },
  G: { mg: 'stapler', label: "steal God's stapler", tx: 23 },
};
// server task defs (AI coworkers still 'hold' for dur seconds; humans play the minigame)
export const TASKS = TASK_POOL.map((id) => ({ id, mg: id, any: !!MINIGAMES[id].any, client: MINIGAMES[id].client, text: MINIGAMES[id].title, st: MINIGAMES[id].st, dur: MINIGAMES[id].min * 2, gain: MINIGAMES[id].gain, special: MINIGAMES[id].client === 'Seed Guy' ? 'seed' : undefined }));
export const DISH = { id: 'dish', mg: 'dish', client: 'The Office', text: 'Leave a dirty dish in the sink', st: 'S', dur: 1.6, gain: 1, infinite: true };
export const CHARGE = { task: 34, dish: 6, ally: 10, escape: 15 };
export const SPECIALS = {
  jackie: 'BLEAST', bolo: 'BOLO', doc: "DOCTOR'S NOTE", papa: 'ALL-HANDS SALUTE', mama: 'CHAIN SMOKE', jeffonica: 'POWER BALLAD',
  va: 'EVIL INCARNATE', wiggler: 'bro.', rager: 'LEMON HEADBUTT', sniper: 'EXECUTIVE SNIPE', suster: 'MASTER KEY',
};
// office stress: rises with specials + loud stuff, decays over time
export const STRESS_LEVELS = [
  { at: 0, name: 'CALM', speed: 1, cone: 0 },
  { at: 25, name: 'TENSE', speed: 1.1, cone: 0.6 },
  { at: 50, name: 'ON EDGE', speed: 1.25, cone: 1.2 },
  { at: 75, name: 'CODE RED', speed: 1.45, cone: 1.8 },
  { at: 100, name: 'MAX STRESS', speed: 1.7, cone: 2.2 },
];
export const stressLevel = (v) => { let L = 0; STRESS_LEVELS.forEach((l, i) => { if (v >= l.at) L = i; }); return L; };

// ------------------------------------------------------------------ map helpers
export const SOLID = new Set('#WLdKSCMFPBRGHVTewoQU '.split(''));
export const BLOCKS_SIGHT = new Set(['#', 'W', ' ']);
export function tileAt(x, y) {
  if (y < 0 || y >= MAP_H || x < 0 || x >= MAP_W) return ' ';
  return MAP_ROWS[y][x];
}
export function makeGrid(layoutIdx = 0) {
  // solid grid incl. briefing-room tables for the active layout
  const g = new Uint8Array(MAP_W * MAP_H);
  for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) g[y * MAP_W + x] = SOLID.has(MAP_ROWS[y][x]) ? 1 : 0;
  for (const [tx, ty, w, h] of TABLE_LAYOUTS[layoutIdx].tables) for (let y = ty; y < ty + h; y++) for (let x = tx; x < tx + w; x++) g[y * MAP_W + x] = 1;
  return g;
}
export function solidAt(grid, x, y) {
  if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) return true;
  return grid[(y | 0) * MAP_W + (x | 0)] === 1;
}
export function blocked(grid, x, y, r = RADIUS) {
  return solidAt(grid, x - r, y - r) || solidAt(grid, x + r, y - r) || solidAt(grid, x - r, y + r) || solidAt(grid, x + r, y + r);
}
export function moveWithCollision(grid, e, dx, dy) {
  let nx = e.x + dx;
  if (!blocked(grid, nx, e.y)) e.x = nx;
  let ny = e.y + dy;
  if (!blocked(grid, e.x, ny)) e.y = ny;
}
// line of sight: walls block, smoke clouds optional
export function los(x0, y0, x1, y1, smokes) {
  const dx = x1 - x0, dy = y1 - y0, d = Math.hypot(dx, dy);
  const n = Math.ceil(d * 4);
  for (let i = 1; i < n; i++) {
    const t = i / n, x = x0 + dx * t, y = y0 + dy * t;
    if (BLOCKS_SIGHT.has(tileAt(x | 0, y | 0))) return false;
    if (smokes) for (const s of smokes) if ((x - s.x) ** 2 + (y - s.y) ** 2 < s.r * s.r) return false;
  }
  return true;
}
export function inArea(a, x, y) { const r = AREAS[a]; return x >= r[0] && x <= r[2] + 1 && y >= r[1] && y <= r[3] + 1; }

// A* on the walkable grid (4-dir + diagonals), returns list of tile centers
export function astar(grid, sx, sy, tx, ty, maxNodes = 4000) {
  sx |= 0; sy |= 0; tx |= 0; ty |= 0;
  if (solidAt(grid, tx, ty)) return null;
  const W = MAP_W, key = (x, y) => y * W + x;
  const open = [[0, sx, sy]], g = new Map([[key(sx, sy), 0]]), came = new Map();
  let n = 0;
  const h = (x, y) => Math.hypot(tx - x, ty - y);
  while (open.length && n++ < maxNodes) {
    let bi = 0; for (let i = 1; i < open.length; i++) if (open[i][0] < open[bi][0]) bi = i;
    const [, x, y] = open.splice(bi, 1)[0];
    if (x === tx && y === ty) {
      const path = []; let k = key(x, y);
      while (k !== key(sx, sy)) { path.push({ x: (k % W) + 0.5, y: Math.floor(k / W) + 0.5 }); k = came.get(k); }
      return path.reverse();
    }
    for (const [ddx, ddy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const nx = x + ddx, ny = y + ddy;
      if (solidAt(grid, nx, ny)) continue;
      if (ddx && ddy && (solidAt(grid, x + ddx, y) || solidAt(grid, x, y + ddy))) continue;
      const ng = g.get(key(x, y)) + (ddx && ddy ? 1.414 : 1);
      const k = key(nx, ny);
      if (!g.has(k) || ng < g.get(k)) { g.set(k, ng); came.set(k, key(x, y)); open.push([ng + h(nx, ny), nx, ny]); }
    }
  }
  return null;
}

// stations: every interactable tile + where to stand
// hiding spots: call booths (Q), cupboards (U), plus cupboards under the kitchen counter and under side-room desks
export const HIDE_EXTRA = [[20, 27, 'counter'], [21, 31, 'counter'], [31, 31, 'desk'], [34, 38, 'desk']];
export const HIDE_NAMES = { booth: 'the call booth', cupboard: 'the cupboard', counter: 'the cupboard under the counter', desk: 'under the desk' };
export function findHides() {
  const out = []; const walk = (x, y) => !SOLID.has(tileAt(x, y));
  const add = (x, y, kind) => { for (const [dx, dy] of [[0, 1], [1, 0], [-1, 0], [0, -1]]) if (walk(x + dx, y + dy)) { out.push({ i: out.length, x: x + 0.5, y: y + 0.5, ax: x + dx + 0.5, ay: y + dy + 0.5, kind }); return; } };
  for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) { const c = MAP_ROWS[y][x]; if (c === 'Q') add(x, y, 'booth'); else if (c === 'U') add(x, y, 'cupboard'); }
  for (const [x, y, k] of HIDE_EXTRA) add(x, y, k);
  return out;
}
export function findStations() {
  const out = [];
  const walk = (x, y) => !SOLID.has(tileAt(x, y));
  for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) {
    const c = MAP_ROWS[y][x];
    if (!'dRCSMFHVGewB'.includes(c)) continue;
    let spot = null;
    for (const [dx, dy] of [[0, 1], [0, -1], [-1, 0], [1, 0]]) if (walk(x + dx, y + dy)) { spot = { x: x + dx + 0.5, y: y + dy + 0.5 }; break; }
    if (spot) out.push({ type: c, tx: x, ty: y, x: x + 0.5, y: y + 0.5, sx: spot.x, sy: spot.y });
  }
  return out;
}
export function chairs() {
  const out = [];
  for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) if (MAP_ROWS[y][x] === 'h') out.push({ x: x + 0.5, y: y + 0.5 });
  return out;
}
export function fmtClock(t) {
  const mins = Math.min(480, Math.floor((t / DAY_SECONDS) * 480));
  const h = 9 + Math.floor(mins / 60), m = mins % 60;
  const hh = ((h - 1) % 12) + 1;
  return `${hh}:${String(m).padStart(2, '0')}${h < 12 ? 'am' : 'pm'}`;
}
export const DIRS = { down: 0, left: 1, right: 2, up: 3 };
export function dirFrom(dx, dy, cur = 0) {
  if (Math.abs(dx) < 1e-3 && Math.abs(dy) < 1e-3) return cur;
  if (Math.abs(dx) > Math.abs(dy)) return dx < 0 ? 1 : 2;
  return dy < 0 ? 3 : 0;
}
export const DIR_VEC = [[0, 1], [-1, 0], [1, 0], [0, -1]];
