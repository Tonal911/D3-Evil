# Minigames

Every evil task is a minigame module: `public/js/mg/<id>.js` (ids + client/title live in `public/shared/game.js` `MINIGAMES`).

## Rules of thumb
- 8-15 s for a competent player, never more than 20 s. Mistakes cost time, never the whole task.
- Skill, not clicking: timing, precision, memory, sorting, reaction.
- Funny: the client's absurd mumbo jumbo shows via `api.say()`.
- Resumable: call `api.progress(p, state)` whenever meaningful progress happens; `state` is small JSON. When reopened,
  `api.saved` holds the last state: resume from it (it's fine to restart the current sub-step, keep completed ones).
- Controls: mouse and/or arrow keys / Space / Enter / letters. **Never W, A, S, D or Escape**: the host uses those to bail out.
- Draw into `root` (a 640x400 px element, position: relative). Canvas with `imageSmoothingEnabled = false` or DOM, both fine.
  Look: chunky pixel style. Fonts: `'Press Start 2P'` (titles, small sizes), `'VT323'` (body). Palette: #1c1828 ink,
  #f4ecd8 cream, #fbf6ea paper, #f45f8c pink, #9fe8e0 teal, #40b8b4 dark teal, #ffd84a yellow, #7cf29b green, #ff6b6b red, #6e9ef0 blue.

## Module shape
```js
export default {
  id: 'dogcpr',
  mount(root, api) {
    // api.saved        -> last saved state or null
    // api.progress(p, state)   p in 0..1
    // api.done()       -> call once when finished
    // api.mistake(msg?)-> small shake + buzzer (optional msg flashes)
    // api.say(text)    -> the client's line in the header
    // api.sfx.{pop,done,bonk,clap,alert,dish,twinkle,step}()
    // api.onKey((e, down) => {})  -> keyboard (W/A/S/D/Esc are filtered out)
    // api.ext          -> extra context for special games (ritual/notes)
    return { destroy() { /* remove listeners, cancel rAF/timers */ } };
  },
};
```
Test any game standalone: `public/mg.html?id=<id>` (needs any static server over `public/`).
