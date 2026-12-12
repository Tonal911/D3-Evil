# Next steps

## Lobby / loading screen
- Character cards: show the drawn **sprite** (no photos). On hover, play the walk animation (GIF-like loop);
  after **5 s of hovering**, play that character's **charge / transformation** animation.
- Loading screen polish.

## Minigames (review notes)
- Contact Chain: one generic profile silhouette, recoloured per contact; when fired -> red X, then grey/blue blank profile.
- Pitch Meeting: show the assistant's sprite bottom-right, above the answers.
- Seed Regulator Hotline: redesign (currently unclear; pulled from rotation).
- Reskill / Make Us an Ad / Contact Chain: fewer words, more pictures (like the reworked Hockey Ticket Charity).
- Plant It and Fix Her Website may be too short (6-8 s; target 8-15 s).

## Playtesting / balance (needs real players)
- Evil gain per task, office stress, catch rate, Fishbowl times, week length (8 min/day).
- Team ritual with several players; proximity voice across networks (add Cloudflare TURN if needed, see README).

## Privacy
- Done: text-to-speech off by default; photo-based portraits and character sheets removed from the site.
- Old photo-based art still exists in the git history; if the repo is public, consider making it private.

## From the first live playtest (priority order)
1. **Papa death loop (game-breaking).** A shadowing facilitator keeps re-spotting/re-tagging Papa (high-stress "walking is suspicious" rule),
   re-starting the shadow every second, adding stress and spamming "Papa is being SHADOWED" toasts; others pile on.
   Fix: while shadowed Papa can't be spotted/tagged; only one facilitator shadows; Papa tags add no stress; toast once.
2. **Stress maxes almost instantly.** Mostly the Papa loop; also Code Red's "walking = suspicious" rule causes constant chases.
   Fix: remove that rule (or Max Stress only), smaller stress per catch, faster decay.
3. **Character keeps walking by itself after a minigame / getting caught.** Minigame/HR overlays swallow keyup, so keys stay "held"
   (switching WASD <-> arrows "fixed" it). Fix: clear held keys whenever an overlay opens/closes or the player is teleported.
4. **UI clutter / nothing pinned.**
   - Toasts: collapse repeats ("x3"), max 3 on screen.
   - Big moments (workshop, check-in, BOLO, Fishbowl): a card in the CENTRE of the screen explaining what's happening,
     visible ~3-5 s so everyone reads it, then it fades out. First time it demands attention; later times just a small note at the top.
     Nothing stays pinned, and the box disappears when the event ends.
   - Remove the persistent dialog box that sits underneath what's happening (confusing).
5. **Sync clap timing.** Countdown should be 3-2-1-CLAP with CLAP on the beat; show everyone's clap bubbles at that instant and
   the result right after (currently results arrive ~2 s late, feels asynchronous).
6. **Workshop minigame (notes).** Use the real La Baddie sprite (currently looks like an old lady): La Baddie with her back turned,
   drawing on a whiteboard; black/red/blue scribbles and little drawings appear. When she turns around the board gets erased; when
   she turns back she starts scribbling again. Pass notes only while she draws. Add the explainer card.
7. **Text-to-speech**: off by default now; old clients need a hard refresh (Cmd+Shift+R).
8. **Proximity voice in Zen/Firefox** likely broken (Chrome-specific audio routing). Show "Chrome recommended" in the lobby; Firefox fallback later.
9. **Tutorial** for first-time players (once per browser): move, find an outlined task + E, bail with WASD when a cone approaches,
   Q whisper, G special.
10. **Coffee-pot girl**: colourful music notes floating around her head (like Minecraft note blocks).
11. **Music**: try a purely rhythmic version: light, high-end percussion (hats/shakers/rim), no deep kicks, few melodic notes, so it
   doesn't fight conversation. Current music adds stress that tips into confusion.
12. **Fog of war**: less dark, more of a deep brown, softer edge contrast. Still can't see through it, but easier to orient.
13. **Lobby flow / starting days.**
   - The first person in the room is the **host** (shown in the lobby; passes to the next person if they leave).
     Everyone picks a character while waiting; only the host sees **Start the week** and decides when the lobby is full.
     (Today anyone can click Start, even before picking a character.)
   - After a day ends, don't drop back to a "Start Tuesday" screen:
     - **Ready-up:** a "Ready for tomorrow" button bottom-right for every player; the next day starts when everyone has clicked it
       (or the host forces it).
     - **Auto-roll toggle** in the lobby/main menu (host setting): if on, the next day starts automatically after the end-of-day recap.
14. **One-on-ones / the Fishbowl.**
   - Bug: when the one-on-one is over it never ends by itself; it always waits for Suster-Chan. Make it end automatically when the
     timer runs out (Suster-Chan can still free you EARLY).
   - (Superseded: no robot.) KEEP the current quiz 1:1 with White Girl Jesus, and White Girl Jesus STAYS in the Fishbowl
     (stops patrolling) so there's one less facilitator on the floor; tasks were becoming impossible.
   - Expand the quiz to ~20 questions (mix in the personal/corporate ones: "How have you been making space for your teammates?",
     "Are you listening to the team or to your mandator?", "How are your vision and the team's diverging re: deliverables?").
   - Answering everything right cuts the stint drastically: from the ~30 s minimum down to ~5 s (being stopped mid-task is already the punishment).
15. **Dog CPR:** one input method throughout. If compressions are Space, the nose boops are Space too (no switching to Enter).
16. **Hockey Ticket Charity, round 2.**
   - Kids standing on top of charity stands is confusing. Each slot is EITHER a charity OR a kid, clearly different at a glance.
   - Charities: small symbol + a few readable words ("Save the Kids", "Clean Water", "Food Bank"...).
   - Move the tax write-off into the rows as a moving target (instead of a fixed safe in the corner).
   - Use real sprites (kids/booths in the cast's sprite style) instead of the rough pixel drawings.
17. **Steal God's Stapler:** the game only starts when you click a START button placed just to the LEFT of where your pointer is
   (so you begin from a fixed, deliberate position).
18. **Workshop notes game, rebuilt as a scene** (replaces the red-light/green-light version; user will send a sketch):
   - First-person-ish scene: everyone in rolling chairs in the workshop room, a laptop on your lap, La Baddie up front explaining things.
   - Laptop screen shows a note-taking / Figma / FigJam-style app (draw sprites for it).
   - Paper notes slide in from the LEFT, next to your laptop, and slide out to the RIGHT (passed along); you scribble on them as they pass.
   - When La Baddie is LOOKING: pretend to work, i.e. mash random keys so the laptop "types" in the work app.
   - When she TURNS AROUND: the screen goes black with "DO EVIL", and you type the shown **evil mantra** exactly; each finished mantra
     adds a small amount to the evil meter.
   - Getting caught = typing a mantra (or the screen still black) when she turns back.
19. **Sound effects** need a dedicated pass (separate challenge).
20. **Hover info on characters:** hovering anyone shows their name and role, coloured by type (playable resident vs. AI-only vs. facilitator
   vs. client/staff NPC). Maybe: click to see how much evil they've created this week.
