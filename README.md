# 3D EVIL RESIDENCY

The upside-down D3. Everyone and everything is evil. *No sweatpants please.*

A browser multiplayer game: everyone logs in, picks their resident and plays live in the same 80s office.
Characters nobody picked are played by AI. You pretend to work, secretly do evil for the clients, and try to
**free Rocky Bro** before 5:00pm.

## How to play

- **Pick a character** in the lobby (each can only be taken by one person). The first person in the room is the **host**:
  only the host starts the day, picks the difficulty or wipes the week. Everyone can press **READY**; with the host's
  **AUTO-START** on, the day starts as soon as everyone who picked a character is ready.
- **The week**: Monday to Friday, 8 real minutes per day. The evil meter carries over (and is saved). Friday 4pm is FLAP.
  A failed week cuts the meter in half and Monday morning belongs to a client's onboarding.
- **Morning check-in** with your pod of 4 in the bottom-left room (Mondays: an hour of team building: sync clap + spaghetti tower). Then: look busy.
- **Evil tasks** (left panel, yellow `!` in the world and on the minimap): stand at the spot and press **E** to open
  that client's minigame. While it's open you glow and anyone looking can see it. `WASD`/`Esc` bails out and you look busy;
  your progress is saved unless a facilitator walks past that machine. Evil charges your **special** (`G`).
- **Facilitators** (God, White Girl Jesus, La Baddie) walk around with flashlight-eyes (the cone). If they see evil:
  `!`, they freak out and run at you. Escape by breaking line of sight for ~3s, or get to a chair and sit still
  (but if they *just* saw you, it won't fool them for 2.5s).
- **Tagged** = one-on-one in **THE FISHBOWL** (glass room) with White Girl Jesus. Answer her HR questions with the
  most HR answer to shorten it; wrong answers earn *applause* and add time. It ends on its own (right answers make it short).
- **Whisper `Q`**: "no sweatpants please". If a coworker whispers it back, they're secretly evil and will cover for
  you the next time you're chased (banana peel, they "bump" the facilitator's papers, or trap them in a 40-slide pitch deck).
  If they don't... they might snitch.
- **Dishes** are infinite (+tiny evil each). The pile grows. A big pile brings facilitators to the kitchen.
- **Seed Guy** drains the meter while he's at his "stations". Sabotage his grow tray to stop him.
  At 50% he releases the **caterpillar-dog**: dumb, bumps you, barks for a facilitator.
- **Mandatory workshops** pull everyone to the briefing room mid-task. A laptop scene: type evil mantras while La Baddie
  scribbles on the whiteboard; when she turns around, mash keys to fill your notes with corporate filler. Get caught = Fishbowl after.
- **Random one-on-ones**: "got a sec?" and you're in the quiet room for a quick check-in.
- **Evil meter full = finale**: all free players meet at Rocky Bro's cage and hit the same rune together. God goes GOD MODE
  (red circle = lightning incoming, move!). The caterpillar-dog is now a boss. Free the rock.

### Keys
`WASD`/arrows move · `E` evil minigame · `G` charged special · `F`/`G` powers (mouse aims) · `Q` whisper · `Enter` proximity text chat ·
`V` mic (proximity voice) · `M` music · `N` text-to-speech voices · `H` help

### Residents & powers
| | |
|---|---|
| Jackie Bleastern Chan | **F** BLEAST KICK: fire eyes, backflip kick (stun). **G** literally explodes (big stun, respawns at a desk) |
| BOLO | Calm swagger. Stand still = sees further (universe sense). **F** BOLO MODE: floats, glows, *"And I fish too"* fish attack |
| Doc | Educated: evil is 25% faster. **F** DIAGNOSIS: reveals which coworkers are allies/snitches, boosts nearby teammates |
| Papa | Never goes to the Fishbowl... but gets **shadowed** by a facilitator for 20s; anyone caught near Papa gets +15s; salutes draw attention. **F** SILENT AUTHORITY: everyone nearby salutes and freezes |
| D3 Mama | 5% *granddaughter twinkle* escape. **F** "MAMA NEEDS HER BELMONTS!": smoke cloud (blocks vision) + cigarette barrage |
| Jeffonica Joubert | Sings. That's it. Keeps singing in the Fishbowl |
| VA Du Grupitol | Laughs maniacally. Evil counts half. **F** BRAZEN EVIL: 10s of evil right in front of facilitators |
| The Wiggler | bro. *"she's an older"* |
| Rager Bannie | Twitches (blink and you miss it). **F** LEMON RAGER: lemon head, fire eyes, exploding headbutt |
| Sniper Gonzalez | **F** SNIPE (strongest attack, long range). **G** TACO EXPLOSION |
| Suster-Chan | Double agent; facilitators ignore her. **F** INTEL: reveals every facilitator. Whisper near the Fishbowl to free people. As AI, she tips off players when a facilitator is close |

AI-only: Batman (*Bat.*), Dead Wife (floats in her wedding dress, niche film facts), Potato, Sugar Bush Jeff (kitchen, coffee),
the coffee-pot girl, Seed Guy, the clients (Big Bald Capital, Dog Moms Inc., Paper Bros, Chicken Magazine, Theater Kids,
Womanhood Inc.) and startup staff.

## Run it locally
```bash
npm install
```
```bash
npm run dev
```
Open http://127.0.0.1:8787 in a few tabs. Rooms: `?room=anything` gives a separate office.
Rooms whose name starts with `dev` accept debug commands from the browser console, e.g.
`__send({t:'debug', cmd:'meter', v:99})`, `cmd:'jail'`, `cmd:'workshop'`, `cmd:'cat'`, `cmd:'tp', x:20, y:20`.

## Deploy (Cloudflare, no terminal needed)
Cloudflare dashboard → **Workers & Pages** → **Create** → **Import a repository** → pick this repo →
deploy command `npx wrangler deploy` → Deploy. Every push to `main` redeploys. You get a `*.workers.dev` link.

**Voice behind strict networks (optional):** voice uses STUN by default, which works for most home/office networks.
If someone can hear nobody, add Cloudflare Realtime TURN: dashboard → Realtime → TURN → create a key, then in the
Worker's Settings → Variables and Secrets add `TURN_KEY_ID` and `TURN_KEY_API_TOKEN` (as secrets).

## Code map
- `src/worker.js` routes `/ws` to a Durable Object per room, `/api/turn` for voice relays, everything else static.
- `src/room.js` the whole simulation: phases, tasks, detection cones, chases, Fishbowl, workshops, powers, AI for every character.
- `public/shared/game.js` rules + data shared by server and client (characters, lines, tasks, HR questions, collision, line of sight, A*).
- `public/js/main.js` client: rendering, fog of war, interpolation, HUD, lobby. `voice.js` WebRTC proximity voice. `audio.js` synth SFX/music/TTS.
- `tools/gen_map.py` the floor plan (edit + rerun). `tools/art/*.py` paint-then-pixelate art pipeline
  (`tiles.py` map, `chars.py` characters from photos in `tools/art/photos/` which is gitignored, `extras.py` Rocky/caterpillar/items).
