# Atlas Runner — The Trail Run (Workshop No. 10)

A playable browser endless-runner game by **Suryansh Thakur**, part of [The Builder's Atlas](https://beingcrazyasalways.github.io/Suryansh-Portfolio/#projects) portfolio.

Guide a little explorer across the Atlas: jump rocks and gaps, duck under low branches, and collect stamps as the trail speeds up. Every 500 metres you enter the next Atlas zone (Basecamp → Story Ridge → The Workshops → …) and the sky shifts with you. Three hearts; when they're gone, the run ends and your best score is kept on your device.

**Play it:** https://beingcrazyasalways.github.io/atlas-runner/

## Why this exists

Game development was my B.Tech interdisciplinary minor (Unity, Blender, Maya). This workshop rebuilds those same fundamentals in plain browser JavaScript so anyone can play instantly — no install, no engine download.

## Controls

| Action | Keyboard | Touch | Buttons |
|---|---|---|---|
| Jump | Space / ↑ / W | Tap | Jump |
| Duck | ↓ / S (hold) | Swipe down | Duck (hold) |
| Pause | P / Esc | — | Pause |

Ducking in mid-air fast-falls. Hitting an obstacle costs a heart and grants brief invulnerability; falling into a gap costs a heart and puts you back on the trail. Stamps are worth 50 points.

## Tech

- **Vanilla Canvas + JavaScript** — no libraries, no build step.
- **Fixed-timestep game loop** (120 Hz logic via `requestAnimationFrame` accumulator), so physics feel identical on 60 Hz and 144 Hz displays.
- **Physics:** gravity, jump velocity, ground/gap detection integrated per tick.
- **Collision:** AABB tests for obstacles and pickups, with an invulnerability window after each hit.
- **State machine:** `ready → running → paused → gameover`, level-ups on 500 m milestones.
- **Procedural spawning** with fairness rules (speed-scaled minimum spacing, landing room after gaps, never a branch immediately after a gap) — every run differs, every run is survivable.
- **Rendering:** layered parallax (sky gradient that cycles dawn → day → dusk → night by level, ember sun + compass ring, two mountain ridges, ink-line terrain with hatch marks), hand-coded blocky explorer sprite with run cycle.
- **Sound:** tiny WebAudio blips (jump / stamp / hit / level-up), created on first interaction, mutable, persisted.
- **Atlas family:** Midnight/Daylight themes, EN/日本語 toggle, workshop visit registration, strict CSP, zero trackers. Best score stored locally (`atlas-runner-best`).

## Honest scope

This is a front-end browser game demonstrating game-dev fundamentals — loop, physics, collision, state, spawning, rendering. It is not a Unity build and makes no claim to one; the Unity/Blender/Maya training is the degree minor behind it, and this is that training re-expressed for the web.

## Credits & build notes

An honest note on how this game was made: **Atlas Runner is built with HTML5 Canvas and JavaScript — not Unity, Blender or Maya.** That is deliberate. A browser build runs instantly for anyone, with no downloads or installs, and it proves the same game-development fundamentals from my B.Tech Game Development minor (Unity, Blender, Maya): the game loop, physics, collision, state machines and procedural generation. The engine changed; the craft didn't.

**Want a specialised game or app built in Unity? Just ask Suryansh** — suryanshthakurwk@gmail.com

Design, code & art: Suryansh Thakur · Workshop No. 10 of The Builder's Atlas · No downloads, no trackers — your best score stays on your device.

## Files

- `index.html` — page, Atlas strip/footer, HUD, overlays
- `style.css` — "The Trail Run" art direction (Dawn Coral on the Atlas Midnight/Daylight base)
- `app.js` — game core (DOM-free, unit-testable) + Canvas rendering + input wiring
- `i18n.js` — EN/JA dictionary + AtlasI18n runtime
- `theme-init.js` — early theme/language + Atlas visit registration

← Back to the Atlas: https://beingcrazyasalways.github.io/Suryansh-Portfolio/#projects
