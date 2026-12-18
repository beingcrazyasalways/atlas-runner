# Atlas Runner 3D — The Trail Run

[![Live demo](https://img.shields.io/badge/Live%20demo-Open%20now-E9A13B?style=flat-square)](https://beingcrazyasalways.github.io/atlas-runner/) [![License: MIT](https://img.shields.io/badge/License-MIT-blue?style=flat-square)](LICENSE) ![Last commit](https://img.shields.io/github/last-commit/beingcrazyasalways/atlas-runner?style=flat-square)

**▶ Try it live:** https://beingcrazyasalways.github.io/atlas-runner/ — no install, runs in your browser.

![Atlas Runner screenshot](docs/screenshot.webp)


**Workshop No. 10 of The Builder's Atlas** · A 3D three-lane endless runner by Suryansh Thakur.
Play it live: https://beingcrazyasalways.github.io/atlas-runner/

Guide **Shiv**, Suryansh's 3D companion character, down a bright mountain trail across the Builder's Atlas. Shiv runs away from the camera, Subway-Surfers style. Switch lanes to dodge stone blocks, jump the rocks, slide under overhead barriers, ride ramps onto raised platforms, and collect stamps as the trail speeds up. Every 500 m you enter the next Atlas zone and the sky cycles dawn → day → golden dusk → starry night.

## Controls

| Action | Keyboard | Touch | Buttons |
|---|---|---|---|
| Switch lane | ← / → or A / D | Swipe left/right, or tap left/right third | ◀ Left / Right ▶ |
| Jump | Space / ↑ / W | Swipe up, or tap centre | Jump |
| Slide | ↓ / S | Swipe down | Slide |
| Pause | P / Esc | — | Pause |

- **Stone blocks** fill a whole lane — switch lanes.
- **Rocks** — jump them.
- **Overhead barriers** — slide under them (a high jump also clears).
- **Ramps** launch Shiv onto raised platform stretches with stamp arcs, then drop back to the trail.
- **Stamps** are worth 50 points each.
- You have **3 hearts**. A hit costs a heart, slows Shiv briefly, and grants a short invulnerability window (he blinks).
- Score = distance (m) + stamps × 50. Your best score is stored locally on your device.

## Tech

- **Three.js (r128)** real-time 3D: perspective camera with speed FOV kick, gradient sky dome, layered foggy mountain ranges, drifting clouds, sun glow/stars, soft shadows, recycled elevated track segments and pooled scenery (pines, rocks, signs, compass rings).
- **Code-built 3D runner**: a compact version of the portfolio's Shiv model (wavy hair, beard, olive trucker jacket, backpack, white shirt, jeans, sneakers) viewed from behind, with articulated two-segment run cycle, foot-plant dust, lane-lean/cross-step, jump tuck, landing squash, slide dust and stumble animation. He turns to face the camera on the game-over screen.
- **Ramps & platforms**: smooth elevation zones in the core logic raise the track, launch Shiv at the ramp lip, carry stamp arcs across the platform, and drop back down — always traversable, with lighter obstacles on platforms and none on slopes.
- **Testable core** (`window.AtlasRunner3D`): DOM-free game logic — lane state, gravity physics, elevation, AABB collision in lane/z space, fair procedural spawning (a passable lane always exists; row spacing scales with speed), and a ready → running → paused → game-over state machine — running on a fixed 120 Hz timestep.
- **Performance**: object pooling for obstacles/stamps/scenery/dust, pixel ratio capped at 2, auto-pause when the tab is hidden, reduced-motion support (slower speed, no camera shake).
- **Audio**: WebAudio blips (jump / slide / collect / hit / level-up) plus a generative adventure music loop (pentatonic plucks + soft pads at ~100 BPM) that adds layers with speed level, ducks on hits, stops on pause/game over with a short jingle, and shares the persisted mute toggle.
- **Bilingual**: full English / Japanese UI via the Atlas i18n runtime (`?lang=ja`), plus Midnight/Daylight themes.
- **Privacy**: no trackers, no network calls beyond fonts/Three.js CDN; best score and sound preference stay in `localStorage`. If WebGL is unavailable, the page explains and links back to the Atlas.

## Honest scope

Atlas Runner is built with **Three.js and JavaScript in the browser — not Unity, Blender or Maya**. That is deliberate: a browser build runs instantly for anyone, with no downloads or installs, and it proves the same game-development fundamentals Suryansh trained in during his B.Tech Game Development minor (Unity, Blender, Maya): the game loop, 3D scene and camera work, physics, collision, state machines and procedural generation. The engine changed; the craft didn't.

Want a specialised game or app built in Unity? Email Suryansh: suryanshthakurwk@gmail.com

## Files

- `index.html` — page, HUD, overlays (start / pause / game over / WebGL-fail), credits
- `app.js` — game core + Three.js rendering + input/audio wiring
- `i18n.js` — EN/JA dictionary + AtlasI18n runtime
- `theme-init.js` — pre-paint theme/language + Atlas visit registration
- `style.css` — Dawn Coral art direction, Midnight/Daylight themes

## Engineering notes

- Tracks are generated from a seeded RNG (`mulberry32`), so runs are reproducible and bugs can be replayed from a seed.
- Every generated obstacle row passes a fairness audit (`auditFairness`) that guarantees a survivable path before the row spawns.
- The update loop is delta-time based with explicit gravity/jump/slide physics, keeping speed consistent across refresh rates.
- Terrain elevation uses smoothstep-blended zones (`elevationZoneAt`, `groundHeightAt`) so climbs feel gradual rather than stepped.

## Licence

MIT — see [LICENSE](LICENSE). Built by [Suryansh Thakur](https://github.com/beingcrazyasalways) as part of [The Builder's Atlas](https://beingcrazyasalways.github.io/Suryansh-Portfolio/).
