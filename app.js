/* Atlas Runner 3D — "The Trail Run" · Workshop No. 10 of The Builder's Atlas.
   A Subway-Surfers-style 3-lane endless runner in Three.js, rebuilt from the
   2D Canvas version. Architecture:
     1. CORE (DOM-free, testable): lane logic, jump/slide physics, AABB
        collision in lane/z space, fair procedural spawning, state machine.
        Exposed as window.AtlasRunner3D (and module.exports under Node).
     2. RENDER: Three.js scene — recycled track segments + scenery pools,
        code-built mini-Shiv runner with run cycle, pooled obstacles/stamps.
     3. UI: HUD, overlays, keyboard/touch/button input, WebAudio blips.
   Honest scope: a browser 3D game demonstrating game-dev fundamentals
   (loop, physics, collision, state machines, procedural generation) from
   Suryansh's B.Tech Game Development minor (Unity/Blender/Maya training).
   No downloads, no trackers; best score + sound preference stay local. */
(function (global) {
  'use strict';

  /* ============================ CORE ============================ */
  var LANES = [-2.2, 0, 2.2];           /* x position of lanes 0,1,2 */
  var GRAVITY = -26;                    /* units/s^2 */
  var JUMP_V = 9.2;                     /* initial jump velocity */
  var BASE_SPEED = 9;                   /* units/s at level 1 */
  var MAX_SPEED = 22;
  var SPEED_PER_LEVEL = 0.9;
  var LEVEL_METRES = 500;
  var SLIDE_TIME = 0.62;                /* s */
  var INVULN_TIME = 1.2;                /* s after a hit */
  var STAMP_POINTS = 50;
  var RAMP_HEIGHT = 2.3;
  var ZONES = ['z1', 'z2', 'z3', 'z4', 'z5', 'z6', 'z7', 'z8'];
  var SPAWN_AHEAD = 120;                /* spawn horizon (units ahead) */
  var DESPAWN_BEHIND = -14;

  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* Obstacle geometry (lane/z AABB):
     rock    — low: cleared by jumping (playerY >= ROCK_CLEAR)
     barrier — overhead bar: cleared by sliding, or a high jump (playerY >= BARRIER_CLEAR)
     block   — tall: must change lane */
  var ROCK_CLEAR = 0.62;
  var BARRIER_CLEAR = 1.25;
  var HIT_Z = 0.85;                     /* |z| window for collision */
  var HIT_X = 0.78;                     /* |x - laneX| window for collision */

  function createGame(opts) {
    opts = opts || {};
    var rng = mulberry32(opts.seed == null ? (Date.now() % 2147483647) : opts.seed);
    var reduced = !!opts.reducedMotion;

    var g = {
      state: 'ready',                   /* ready | running | paused | gameover */
      lane: 1,                          /* target lane index 0..2 */
      x: 0,                             /* continuous x */
      y: 0, vy: 0, grounded: true,
      sliding: false, slideT: 0,
      distance: 0, stamps: 0, hearts: 3,
      groundY: 0, lastDistance: 0, slideAge: 0, jumpAge: 99,
      invulnT: 0, stumbleT: 0,
      level: 1, zoneIndex: 0,
      speed: BASE_SPEED,
      obstacles: [],                    /* {type,lane,z,hit} */
      stampsArr: [],                    /* {lane,z,y,taken} */
      nextSpawnZ: 26,                   /* distance marker of next spawn row */
      events: [],
      time: 0
    };

    function speedForLevel(lv) {
      var s = BASE_SPEED + (lv - 1) * SPEED_PER_LEVEL;
      if (reduced) s *= 0.72;
      return Math.min(s, MAX_SPEED);
    }
    /* Minimum row spacing: reaction distance grows with speed. */
    function minRowGap() { return 9 + g.speed * 0.55; }

    function pickType() {
      var r = rng();
      if (r < 0.42) return 'rock';
      if (r < 0.74) return 'barrier';
      return 'block';
    }

    function smoothstep(a, b, x) {
      var t = Math.max(0, Math.min(1, (x - a) / (b - a)));
      return t * t * (3 - 2 * t);
    }
    function elevationZoneAt(dist) {
      for (var n = 0; n < 10000; n++) {
        var start = 160 + n * 560 + ((n * 37) % 80);
        if (dist < start) return null;
        var upEnd = start + 10, plateauEnd = upEnd + 58, downEnd = plateauEnd + 12;
        if (dist <= downEnd) return { index: n, start: start, upEnd: upEnd, plateauEnd: plateauEnd, downEnd: downEnd, height: RAMP_HEIGHT };
      }
      return null;
    }
    function groundHeightAt(dist) {
      var z = elevationZoneAt(dist);
      if (!z) return 0;
      if (dist < z.upEnd) return z.height * smoothstep(z.start, z.upEnd, dist);
      if (dist < z.plateauEnd) return z.height;
      return z.height * (1 - smoothstep(z.plateauEnd, z.downEnd, dist));
    }

    function spawnRow(atDist) {
      var r = rng();
      var lanes = [0, 1, 2];
      for (var i = 2; i > 0; i--) { var j = Math.floor(rng() * (i + 1)); var tmp = lanes[i]; lanes[i] = lanes[j]; lanes[j] = tmp; }
      var zone = elevationZoneAt(atDist);
      var onSlope = zone && (atDist < zone.upEnd || atDist >= zone.plateauEnd);
      var onPlateau = zone && !onSlope;
      var row = [];
      if (!onSlope) {
        if (onPlateau) {
          if (r < 0.62) row.push({ type: rng() < 0.55 ? 'rock' : 'barrier', lane: lanes[0] });
        } else if (r < 0.34) {
          row.push({ type: pickType(), lane: lanes[0] });
        } else if (r < 0.72) {
          row.push({ type: pickType(), lane: lanes[0] });
          row.push({ type: pickType(), lane: lanes[1] });
        } else if (r < 0.86) {
          var t = rng() < 0.5 ? 'rock' : 'barrier';
          row.push({ type: t, lane: 0 }); row.push({ type: t, lane: 1 }); row.push({ type: t, lane: 2 });
        }
      }
      row.forEach(function (o) { g.obstacles.push({ type: o.type, lane: o.lane, z: -(atDist - g.distance), dist: atDist, hit: false }); });
      var stampChance = onPlateau ? 0.9 : 0.62;
      if (rng() < stampChance) {
        var sl = lanes[Math.floor(rng() * 3)];
        var arc = onPlateau || rng() < 0.5;
        var n = 3 + Math.floor(rng() * 3);
        for (var k = 0; k < n; k++) {
          var yy = arc ? (0.9 + Math.sin((k / (n - 1 || 1)) * Math.PI) * 1.1) : 0.9;
          g.stampsArr.push({ lane: sl, dist: atDist + 2.2 + k * 1.7, y: yy, taken: false, z: 0 });
        }
      }
      g.nextSpawnZ = atDist + minRowGap() + rng() * 7;
    }


    /* Survivability audit used by tests: for every spawn row (grouped by
       dist), at least one lane must be passable: free, rock-only (jumpable)
       or barrier-only (slidable). A row fails only if all 3 lanes hold a
       'block'. */
    function auditFairness() {
      var rows = {};
      g.obstacles.forEach(function (o) {
        var key = Math.round(o.dist * 10);
        rows[key] = rows[key] || {};
        rows[key][o.lane] = o.type;
      });
      var bad = [];
      Object.keys(rows).forEach(function (key) {
        var row = rows[key];
        var passable = [0, 1, 2].some(function (l) { return row[l] !== 'block'; });
        if (!passable) bad.push(key);
      });
      return { ok: bad.length === 0, badRows: bad };
    }

    function reset() {
      g.state = 'ready'; g.lane = 1; g.x = 0; g.y = 0; g.vy = 0; g.grounded = true;
      g.sliding = false; g.slideT = 0; g.distance = 0; g.stamps = 0; g.hearts = 3;
      g.groundY = 0; g.lastDistance = 0; g.slideAge = 0; g.jumpAge = 99;
      g.invulnT = 0; g.stumbleT = 0; g.level = 1; g.zoneIndex = 0;
      g.speed = speedForLevel(1);
      g.obstacles.length = 0; g.stampsArr.length = 0; g.events.length = 0;
      g.nextSpawnZ = 26; g.time = 0;
      while (g.nextSpawnZ < SPAWN_AHEAD) spawnRow(g.nextSpawnZ);
    }

    function start() {
      if (g.state === 'ready' || g.state === 'gameover') { reset(); g.state = 'running'; g.events.push({ type: 'start' }); }
      else if (g.state === 'paused') { g.state = 'running'; }
    }
    function pause() { if (g.state === 'running') g.state = 'paused'; }
    function resume() { if (g.state === 'paused') g.state = 'running'; }

    function moveLeft() { if (g.state === 'running' && g.lane > 0) { g.lane--; g.events.push({ type: 'lane', lane: g.lane }); } }
    function moveRight() { if (g.state === 'running' && g.lane < 2) { g.lane++; g.events.push({ type: 'lane', lane: g.lane }); } }
    function jump() {
      if (g.state !== 'running') return;
      if (g.grounded) { g.vy = JUMP_V; g.grounded = false; g.sliding = false; g.slideT = 0; g.slideAge = 0; g.jumpAge = 0; g.events.push({ type: 'jump' }); }
    }
    function slide() {
      if (g.state !== 'running') return;
      if (!g.grounded) { g.vy = Math.min(g.vy, -14); }
      g.sliding = true; g.slideT = SLIDE_TIME; g.slideAge = 0; g.events.push({ type: 'slide' });
    }

    function playerHeight() { return g.sliding ? 0.85 : 1.7; }

    function hitObstacle(o) {
      o.hit = true;
      if (g.invulnT > 0) return;
      g.hearts--; g.invulnT = INVULN_TIME; g.stumbleT = 0.45;
      g.events.push({ type: 'hit', hearts: g.hearts, obstacle: o.type });
      if (g.hearts <= 0) { g.state = 'gameover'; g.events.push({ type: 'gameover', score: score() }); }
    }

    function score() { return Math.floor(g.distance) + g.stamps * STAMP_POINTS; }

    function update(dt) {
      if (g.state !== 'running') return;
      g.time += dt;
      var lv = 1 + Math.floor(g.distance / LEVEL_METRES);
      if (lv !== g.level) {
        g.level = lv; g.zoneIndex = (lv - 1) % ZONES.length;
        g.events.push({ type: 'level', level: lv, zone: ZONES[g.zoneIndex] });
      }
      g.speed = speedForLevel(g.level) * (g.stumbleT > 0 ? 0.55 : 1);
      g.lastDistance = g.distance;
      g.distance += g.speed * dt;
      g.groundY = groundHeightAt(g.distance);
      var rampZone = elevationZoneAt(g.distance);
      if (rampZone && g.lastDistance < rampZone.upEnd && g.distance >= rampZone.upEnd && g.grounded) {
        g.vy = 5.8; g.grounded = false; g.jumpAge = 0;
        g.events.push({ type: 'ramp', zone: rampZone.index });
      }
      g.jumpAge += dt;
      if (g.sliding) g.slideAge += dt;
      var tx = LANES[g.lane];
      var dx = tx - g.x;
      var step = Math.max(-11 * dt, Math.min(11 * dt, dx * Math.min(1, dt * 10)));
      g.x += step;
      if (Math.abs(tx - g.x) < 0.01) g.x = tx;
      if (!g.grounded || g.y > 0) {
        g.vy += GRAVITY * dt; g.y += g.vy * dt;
        if (g.y <= 0) { g.y = 0; g.vy = 0; g.grounded = true; g.events.push({ type: 'land' }); }
      }
      if (g.sliding) { g.slideT -= dt; if (g.slideT <= 0) g.sliding = false; }
      if (g.invulnT > 0) g.invulnT -= dt;
      if (g.stumbleT > 0) g.stumbleT -= dt;
      while (g.nextSpawnZ < g.distance + SPAWN_AHEAD) spawnRow(g.nextSpawnZ);
      var i, o;
      for (i = g.obstacles.length - 1; i >= 0; i--) {
        o = g.obstacles[i];
        o.z = -(o.dist - g.distance);
        if (o.dist < g.distance + DESPAWN_BEHIND) { g.obstacles.splice(i, 1); continue; }
        if (!o.hit && Math.abs(o.z) < HIT_Z && Math.abs(g.x - LANES[o.lane]) < HIT_X) {
          var clear = false;
          if (o.type === 'rock') clear = g.y >= ROCK_CLEAR;
          else if (o.type === 'barrier') clear = g.sliding || g.y >= BARRIER_CLEAR;
          else if (o.type === 'block') clear = false;
          if (!clear) hitObstacle(o); else o.hit = true;
        }
      }
      for (i = g.stampsArr.length - 1; i >= 0; i--) {
        var s = g.stampsArr[i];
        s.z = -(s.dist - g.distance);
        if (s.dist < g.distance + DESPAWN_BEHIND) { g.stampsArr.splice(i, 1); continue; }
        if (!s.taken && Math.abs(s.z) < 0.9 && Math.abs(g.x - LANES[s.lane]) < 0.85 && Math.abs((g.y + 0.95) - s.y) < 1.05) {
          s.taken = true; g.stamps++; g.events.push({ type: 'stamp', stamps: g.stamps });
        }
      }
    }

    reset();
    return {
      g: g, start: start, pause: pause, resume: resume, reset: reset,
      moveLeft: moveLeft, moveRight: moveRight, jump: jump, slide: slide,
      update: update, score: score, auditFairness: auditFairness,
      playerHeight: playerHeight, speedForLevel: speedForLevel, minRowGap: minRowGap,
      groundHeightAt: groundHeightAt, elevationZoneAt: elevationZoneAt
    };
  }

  var Core = {
    createGame: createGame, LANES: LANES, ZONES: ZONES,
    GRAVITY: GRAVITY, JUMP_V: JUMP_V, BASE_SPEED: BASE_SPEED, MAX_SPEED: MAX_SPEED,
    ROCK_CLEAR: ROCK_CLEAR, BARRIER_CLEAR: BARRIER_CLEAR, STAMP_POINTS: STAMP_POINTS,
    RAMP_HEIGHT: RAMP_HEIGHT,
    LEVEL_METRES: LEVEL_METRES, mulberry32: mulberry32
  };
  global.AtlasRunner3D = Core;
  if (typeof module !== 'undefined' && module.exports) module.exports = Core;

  /* ============================ UI + RENDER ============================ */
  if (typeof document === 'undefined') return;

  function $(id) { return document.getElementById(id); }
  function t(key, vars) {
    if (global.AtlasI18n) return global.AtlasI18n.t(key, vars);
    return key;
  }

  var reduced = false;
  try { reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
  var game = createGame({ reducedMotion: reduced });
  var g = game.g;

  var best = 0, soundOn = true;
  try { best = parseInt(localStorage.getItem('atlas-runner-best') || '0', 10) || 0; } catch (e) {}
  try { soundOn = localStorage.getItem('atlas-runner-sound') !== 'off'; } catch (e) {}

  var hudScore = $('hudScore'), hudDistance = $('hudDistance'), hudStamps = $('hudStamps'),
      hudLives = $('hudLives'), hudLevel = $('hudLevel'), hudZone = $('hudZone'), hudBest = $('hudBest'),
      live = $('liveRegion'), banner = $('zoneBanner');
  var overlays = { start: $('overlayStart'), pause: $('overlayPause'), over: $('overlayOver'), fail: $('overlayFail') };

  function announce(msg) { if (live) live.textContent = msg; }
  function showOverlay(name) {
    Object.keys(overlays).forEach(function (k) { if (overlays[k]) overlays[k].hidden = (k !== name); });
  }
  function updateHUD() {
    if (hudScore) hudScore.textContent = String(game.score());
    if (hudDistance) hudDistance.textContent = t('hud.meters', { n: Math.floor(g.distance) });
    if (hudStamps) hudStamps.textContent = String(g.stamps);
    if (hudLives) hudLives.textContent = '♥♥♥'.slice(0, Math.max(0, g.hearts)) + '♡♡♡'.slice(0, Math.max(0, 3 - g.hearts));
    if (hudLevel) hudLevel.textContent = String(g.level);
    if (hudZone) hudZone.textContent = t(ZONES[g.zoneIndex]);
    if (hudBest) hudBest.textContent = String(Math.max(best, game.score()));
  }

  /* ---------- audio (WebAudio blips, created on first gesture) ---------- */
  var actx = null;
  function ensureAudio() {
    if (!soundOn) return null;
    try {
      if (!actx) { var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null; actx = new AC(); }
      if (actx.state === 'suspended') actx.resume();
      return actx;
    } catch (e) { return null; }
  }
  function blip(freq, dur, type, gain) {
    var ctx = ensureAudio(); if (!ctx) return;
    try {
      var o = ctx.createOscillator(), gn = ctx.createGain();
      o.type = type || 'sine'; o.frequency.value = freq;
      gn.gain.setValueAtTime(gain || 0.08, ctx.currentTime);
      gn.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
      o.connect(gn); gn.connect(ctx.destination);
      o.start(); o.stop(ctx.currentTime + dur);
    } catch (e) {}
  }
  var sfx = {
    jump: function () { blip(520, 0.12, 'sine', 0.07); },
    slide: function () { blip(220, 0.1, 'triangle', 0.05); },
    stamp: function () { blip(880, 0.09, 'sine', 0.07); setTimeout(function () { blip(1320, 0.12, 'sine', 0.06); }, 60); },
    hit: function () { blip(140, 0.22, 'sawtooth', 0.09); },
    level: function () { blip(660, 0.1, 'triangle', 0.07); setTimeout(function () { blip(990, 0.16, 'triangle', 0.07); }, 90); },
    over: function () { blip(330, 0.3, 'triangle', 0.08); }
  };

  /* ---------- generative adventure music (WebAudio, shared mute) ---------- */
  var music = {
    playing: false, timer: null, step: 0, nextTime: 0, master: null, duckUntil: 0, level: 1,
    intensityForLevel: function (lv) { return lv >= 8 ? 4 : lv >= 5 ? 3 : lv >= 3 ? 2 : 1; },
    ensureMaster: function () {
      var ctx = ensureAudio(); if (!ctx) return null;
      if (!music.master) {
        music.master = ctx.createGain();
        music.master.gain.value = 0.16;
        music.master.connect(ctx.destination);
      }
      return ctx;
    },
    note: function (freq, time, dur, type, vol, attack) {
      var ctx = actx; if (!ctx || !music.master) return;
      var o = ctx.createOscillator(), gn = ctx.createGain();
      o.type = type; o.frequency.value = freq;
      gn.gain.setValueAtTime(0.0001, time);
      gn.gain.exponentialRampToValueAtTime(vol, time + (attack || 0.02));
      gn.gain.exponentialRampToValueAtTime(0.0001, time + dur);
      o.connect(gn); gn.connect(music.master);
      o.start(time); o.stop(time + dur + 0.05);
    },
    scheduleStep: function (step, time) {
      var scale = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25];
      var chords = [[261.63, 329.63, 392.0], [220.0, 261.63, 329.63], [174.61, 220.0, 261.63], [196.0, 246.94, 293.66]];
      var bar = Math.floor(step / 16) % 4;
      var intensity = music.intensityForLevel(music.level);
      if (step % 16 === 0) {
        chords[bar].forEach(function (f) { music.note(f, time, 4.6, 'sine', 0.035, 0.7); });
      }
      if (step % 2 === 0 && Math.random() < 0.72) {
        var idx = Math.abs(Math.round(Math.sin(step * 0.7) * 2 + (step % 5))) % scale.length;
        music.note(scale[idx], time, 0.34, 'triangle', 0.055, 0.01);
      }
      if (intensity >= 2 && step % 4 === 0) music.note(chords[bar][0] / 2, time, 0.5, 'sine', 0.07, 0.02);
      if (intensity >= 3 && step % 2 === 1) music.note(scale[(step * 2 + bar) % scale.length] * 2, time, 0.18, 'sine', 0.022, 0.008);
      if (intensity >= 4 && step % 8 === 6) music.note(scale[(bar + 3) % scale.length] * 1.5, time, 0.42, 'triangle', 0.035, 0.015);
    },
    tick: function () {
      if (!music.playing || !actx) return;
      var eighth = 60 / 100 / 2;
      while (music.nextTime < actx.currentTime + 0.22) {
        music.scheduleStep(music.step, music.nextTime);
        music.step++;
        music.nextTime += eighth;
      }
      var target = actx.currentTime < music.duckUntil ? 0.055 : 0.16;
      music.master.gain.setTargetAtTime(target, actx.currentTime, 0.06);
    },
    start: function () {
      if (!soundOn || music.playing) return false;
      var ctx = music.ensureMaster(); if (!ctx) return false;
      music.playing = true;
      music.step = 0;
      music.nextTime = ctx.currentTime + 0.06;
      music.timer = setInterval(music.tick, 90);
      music.tick();
      return true;
    },
    stop: function () {
      music.playing = false;
      if (music.timer) { clearInterval(music.timer); music.timer = null; }
    },
    duck: function (seconds) {
      if (!actx) return;
      music.duckUntil = actx.currentTime + (seconds || 0.55);
    },
    jingle: function () {
      var ctx = music.ensureMaster(); if (!ctx) return;
      [392.0, 329.63, 261.63].forEach(function (f, i) { music.note(f, ctx.currentTime + i * 0.16, 0.42, 'triangle', 0.06, 0.015); });
    },
    getState: function () { return { playing: music.playing, step: music.step, level: music.level, intensity: music.intensityForLevel(music.level), duckUntil: music.duckUntil, hasTimer: !!music.timer }; }
  };
  global.AtlasRunnerMusic = music;

  /* ---------- Three.js scene ---------- */
  var THREE = global.THREE || null;
  var renderer = null, scene = null, camera = null, runner = null, runnerParts = {};
  var trackSegs = [], scenery = [], obstaclePool = { rock: [], barrier: [], block: [] }, stampPool = [];
  var sunMesh = null, sunGlow = null, skyDome = null, skyUniforms = null, starField = null;
  var mountainLayers = [], cloudGroups = [], dustPool = [];
  var skyState = { cur: null, target: null };
  var SEG_LEN = 12, SEG_COUNT = 13;
  var SKIES = [
    { top: 0x6FA8DC, horizon: 0xFFE3B3, bottom: 0xFFF3D6, fog: 0xF7D9B0, sun: 0xFFD98A, ground: 0x79A85B, far: 0xA8C3E0, mid: 0x7FA3C8, near: 0x5E8F6A, stars: 0, sunY: 11 },
    { top: 0x4FA3E8, horizon: 0xDFF4FF, bottom: 0xEFFBFF, fog: 0xD9EEF8, sun: 0xFFF3B0, ground: 0x6FAE4E, far: 0xB9D6EE, mid: 0x86B6D8, near: 0x5F9A62, stars: 0, sunY: 17 },
    { top: 0x8E7CC3, horizon: 0xFFC98A, bottom: 0xFFE7BD, fog: 0xF2B98A, sun: 0xFF9E5E, ground: 0x7A9A52, far: 0xC4A8C8, mid: 0x9A86B8, near: 0x6E8F5E, stars: 0.12, sunY: 8 },
    { top: 0x16264D, horizon: 0x3E5F8A, bottom: 0x27466B, fog: 0x2E4A6B, sun: 0xEAF2FF, ground: 0x3F6B4F, far: 0x35507A, mid: 0x2B4566, near: 0x2F5D4A, stars: 1, sunY: 15 }
  ];

  function mat(c, r) { return new THREE.MeshStandardMaterial({ color: c, roughness: r == null ? 0.85 : r, metalness: 0.04 }); }

  function buildRunner() {
    var grp = new THREE.Group();
    var skin = mat(0xD9A066, 0.65), hairM = mat(0x2A1B12, 0.92), olive = mat(0x4A5138, 0.88),
        oliveD = mat(0x3C4230, 0.9), shirt = mat(0xF4F1EA, 0.7), jeans = mat(0x3E5C82, 0.9),
        jeansD = mat(0x33506F, 0.92), white = mat(0xFAFAF7, 0.55), silver = mat(0xD8DCE2, 0.3), dark = mat(0x241A12, 0.8);
    function box(w, h, d, m, x, y, z, parent) { var ms = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); ms.position.set(x, y, z); (parent || grp).add(ms); return ms; }
    function sph(r, m, x, y, z, parent, sx, sy, sz) { var ms = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), m); ms.position.set(x, y, z); ms.scale.set(sx || 1, sy || 1, sz || 1); (parent || grp).add(ms); return ms; }
    var root = new THREE.Group(); grp.add(root); runnerParts.root = root;
    function leg(side) {
      var hip = new THREE.Group(); hip.position.set(0.13 * side, 0.78, 0); root.add(hip);
      box(0.21, 0.38, 0.25, jeans, 0, -0.17, 0, hip);
      var knee = new THREE.Group(); knee.position.set(0, -0.36, 0); hip.add(knee);
      box(0.22, 0.34, 0.26, jeansD, 0, -0.16, 0.005, knee);
      var foot = box(0.19, 0.1, 0.36, white, 0, -0.38, 0.06, knee);
      return { hip: hip, knee: knee, foot: foot };
    }
    var legL = leg(-1), legR = leg(1);
    runnerParts.legL = legL.hip; runnerParts.legR = legR.hip;
    runnerParts.kneeL = legL.knee; runnerParts.kneeR = legR.knee;
    runnerParts.footL = legL.foot; runnerParts.footR = legR.foot;
    var torso = new THREE.Group(); torso.position.set(0, 0.8, 0); root.add(torso); runnerParts.torso = torso;
    box(0.58, 0.54, 0.32, olive, 0, 0.27, 0, torso);
    box(0.26, 0.5, 0.04, shirt, 0, 0.25, 0.17, torso);
    box(0.6, 0.07, 0.34, oliveD, 0, 0.02, 0, torso);
    var colL = box(0.13, 0.19, 0.03, oliveD, -0.15, 0.56, 0.15, torso); colL.rotation.z = 0.5;
    var colR = box(0.13, 0.19, 0.03, oliveD, 0.15, 0.56, 0.15, torso); colR.rotation.z = -0.5;
    [-0.19, 0.19].forEach(function (x) { box(0.14, 0.13, 0.03, oliveD, x, 0.4, 0.17, torso); });
    box(0.5, 0.44, 0.035, oliveD, 0, 0.29, -0.175, torso);
    box(0.42, 0.34, 0.16, mat(0xC4532A, 0.82), 0, 0.28, -0.27, torso);
    box(0.3, 0.12, 0.04, mat(0xE9A13B, 0.65), 0, 0.42, -0.36, torso);
    box(0.07, 0.3, 0.03, oliveD, -0.17, 0.31, -0.365, torso);
    box(0.07, 0.3, 0.03, oliveD, 0.17, 0.31, -0.365, torso);
    box(0.15, 0.11, 0.025, jeansD, -0.14, -0.02, -0.18, torso);
    box(0.15, 0.11, 0.025, jeansD, 0.14, -0.02, -0.18, torso);
    function arm(side) {
      var sh = new THREE.Group(); sh.position.set(0.33 * side, 0.5, 0); torso.add(sh);
      box(0.15, 0.34, 0.18, olive, 0, -0.15, 0, sh);
      var elbow = new THREE.Group(); elbow.position.set(0, -0.32, 0); sh.add(elbow);
      box(0.12, 0.24, 0.15, oliveD, 0, -0.1, 0.01, elbow);
      box(0.1, 0.1, 0.1, skin, 0, -0.26, 0.03, elbow);
      return { shoulder: sh, elbow: elbow };
    }
    var armL = arm(-1), armR = arm(1);
    runnerParts.armL = armL.shoulder; runnerParts.armR = armR.shoulder;
    runnerParts.elbowL = armL.elbow; runnerParts.elbowR = armR.elbow;
    var head = new THREE.Group(); head.position.set(0, 0.6, 0); torso.add(head); runnerParts.head = head;
    box(0.42, 0.4, 0.38, skin, 0, 0.22, 0, head);
    var ear = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), silver); ear.position.set(0.24, 0.15, 0.01); head.add(ear);
    box(0.06, 0.09, 0.02, dark, -0.09, 0.26, 0.2, head); box(0.06, 0.09, 0.02, dark, 0.09, 0.26, 0.2, head);
    box(0.11, 0.03, 0.02, dark, -0.09, 0.34, 0.2, head); box(0.11, 0.03, 0.02, dark, 0.09, 0.34, 0.2, head);
    box(0.11, 0.03, 0.02, dark, 0, 0.11, 0.2, head);
    box(0.4, 0.13, 0.04, hairM, 0, 0.06, 0.18, head);
    box(0.04, 0.2, 0.34, hairM, -0.2, 0.1, 0, head); box(0.04, 0.2, 0.34, hairM, 0.2, 0.1, 0, head);
    box(0.2, 0.05, 0.02, hairM, 0, 0.145, 0.2, head);
    box(0.46, 0.15, 0.42, hairM, 0, 0.46, 0, head);
    var blobs = [[-0.15, 0.54, 0.09, 0.13], [0.03, 0.59, 0.07, 0.15], [0.17, 0.54, 0.08, 0.12], [-0.2, 0.47, -0.08, 0.12], [0.2, 0.48, -0.09, 0.12], [0, 0.55, -0.14, 0.14], [-0.08, 0.5, 0.17, 0.11], [0.12, 0.51, 0.16, 0.1], [0.01, 0.65, -0.01, 0.12]];
    blobs.forEach(function (b) { sph(b[3], hairM, b[0], b[1], b[2], head, 1.15, 0.85, 1.05); });
    grp.traverse(function (o) { if (o.isMesh) { o.castShadow = true; } });
    return grp;
  }

  function elevatedPlane(width, yOff, material) {
    var geo = new THREE.PlaneGeometry(width, SEG_LEN, 1, 12);
    geo.rotateX(-Math.PI / 2);
    var mesh = new THREE.Mesh(geo, material);
    mesh.position.y = yOff;
    mesh.receiveShadow = true;
    mesh.userData.basePos = geo.attributes.position.array.slice();
    mesh.userData.yOff = yOff;
    return mesh;
  }
  function makeTrackSegment() {
    var seg = new THREE.Group();
    var groundM = mat(0x79A85B, 0.95);
    var ground = elevatedPlane(70, 0, groundM); seg.add(ground);
    var trailM = mat(0xC9A877, 0.92);
    var trail = elevatedPlane(7.6, 0.02, trailM); seg.add(trail);
    var lineM = new THREE.MeshBasicMaterial({ color: 0xFFFDF4 });
    var lines = [];
    [-1.1, 1.1].forEach(function (x) {
      var line = elevatedPlane(0.09, 0.04, lineM);
      line.position.x = x; seg.add(line); lines.push(line);
    });
    var tieM = mat(0x8A6A4A, 0.95);
    var ties = [];
    for (var i = 0; i < 4; i++) {
      var tie = new THREE.Mesh(new THREE.BoxGeometry(7.8, 0.05, 0.4), tieM);
      tie.position.set(0, 0.03, -SEG_LEN / 2 + 1.5 + i * 3); seg.add(tie); ties.push(tie);
    }
    var sideM = mat(0xA87F52, 0.95);
    [-4.05, 4.05].forEach(function (x) {
      var side = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.5, SEG_LEN), sideM);
      side.position.set(x, -0.2, 0); seg.add(side); ties.push(side);
    });
    seg.userData = { groundM: groundM, trailM: trailM, surfaces: [ground, trail].concat(lines), ties: ties };
    return seg;
  }
  function updateSegmentElevation(seg) {
    seg.userData.surfaces.forEach(function (mesh) {
      var pos = mesh.geometry.attributes.position;
      var base = mesh.userData.basePos;
      for (var i = 0; i < pos.count; i++) {
        var localZ = base[i * 3 + 2];
        var worldZ = seg.position.z + localZ;
        pos.setY(i, game.groundHeightAt(g.distance - worldZ));
      }
      pos.needsUpdate = true;
      mesh.geometry.computeVertexNormals();
    });
    seg.userData.ties.forEach(function (tie) {
      var worldZ = seg.position.z + tie.position.z;
      var d = g.distance - worldZ;
      tie.position.y = game.groundHeightAt(d) + (tie.geometry.parameters && tie.geometry.parameters.height > 0.2 ? -0.22 : 0.045);
      tie.rotation.x = Math.atan2(game.groundHeightAt(d + 1) - game.groundHeightAt(d - 1), 2);
    });
  }

  function makePine() {
    var grp = new THREE.Group();
    var trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 1.1, 7), mat(0x5A4230, 0.95));
    trunk.position.y = 0.55; grp.add(trunk);
    var green = mat(0x4E8F52, 0.9);
    [[1.5, 1.6, 1.4], [1.1, 1.3, 2.3], [0.7, 1.0, 3.1]].forEach(function (c) {
      var cone = new THREE.Mesh(new THREE.ConeGeometry(c[0], c[1], 8), green);
      cone.position.y = c[2]; cone.castShadow = true; grp.add(cone);
    });
    return grp;
  }
  function makeRockMesh(big) {
    var m = new THREE.Mesh(new THREE.DodecahedronGeometry(big ? 1.6 : 0.75, 0), mat(0x7A756E, 0.95));
    m.castShadow = true; return m;
  }
  function makeSign() {
    var grp = new THREE.Group();
    var post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.5, 0.12), mat(0x5A4230, 0.95));
    post.position.y = 0.75; grp.add(post);
    var board = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.55, 0.08), mat(0xE8734A, 0.8));
    board.position.y = 1.5; board.castShadow = true; grp.add(board);
    return grp;
  }
  function makeRing() {
    var m = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.09, 8, 24), mat(0xE9A13B, 0.5));
    m.castShadow = true; return m;
  }

  function makeObstacleMesh(type) {
    var grp = new THREE.Group();
    if (type === 'rock') {
      var r = makeRockMesh(false); r.position.y = 0.42; r.scale.set(1.5, 0.85, 1.1); grp.add(r);
      var r2 = makeRockMesh(false); r2.position.set(0.45, 0.3, 0.2); r2.scale.set(0.9, 0.6, 0.8); grp.add(r2);
    } else if (type === 'barrier') {
      var postM = mat(0x5A4230, 0.95);
      [-1.05, 1.05].forEach(function (x) { var p = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.5, 0.16), postM); p.position.set(x, 0.75, 0); p.castShadow = true; grp.add(p); });
      var bar = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.5, 0.14), mat(0xC4532A, 0.75));
      bar.position.y = 1.05; bar.castShadow = true; grp.add(bar);
      var stripe = new THREE.Mesh(new THREE.BoxGeometry(2.32, 0.12, 0.15), new THREE.MeshBasicMaterial({ color: 0xEDE9E1 }));
      stripe.position.y = 1.05; grp.add(stripe);
    } else {
      var block = new THREE.Mesh(new THREE.BoxGeometry(2.0, 2.1, 0.7), mat(0x6B6259, 0.95));
      block.position.y = 1.05; block.castShadow = true; grp.add(block);
      var cap = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.22, 0.85), mat(0xE8734A, 0.8));
      cap.position.y = 2.2; grp.add(cap);
      var face = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.7, 0.06), mat(0x4A4238, 0.9));
      face.position.set(0, 1.2, 0.38); grp.add(face);
    }
    grp.visible = false;
    return grp;
  }

  function makeStampMesh() {
    var grp = new THREE.Group();
    var coin = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.09, 18), mat(0xE9A13B, 0.35));
    coin.rotation.x = Math.PI / 2; grp.add(coin);
    var inner = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.11, 6), mat(0xE8734A, 0.4));
    inner.rotation.x = Math.PI / 2; grp.add(inner);
    grp.visible = false;
    return grp;
  }

  function makeMountainLayer(colorHex, z, baseY, peakScale, seed) {
    var grp = new THREE.Group();
    var material = new THREE.MeshBasicMaterial({ color: colorHex, fog: true });
    var snowM = new THREE.MeshBasicMaterial({ color: 0xFFFFFF, fog: true });
    var rnd = mulberry32(seed);
    for (var i = 0; i < 14; i++) {
      var h = (7 + rnd() * 9) * peakScale;
      var w = 9 + rnd() * 10;
      var peak = new THREE.Mesh(new THREE.ConeGeometry(w, h, 5), material);
      peak.position.set(-78 + i * 12 + rnd() * 4, baseY + h / 2, z - rnd() * 8);
      peak.scale.z = 0.35;
      grp.add(peak);
      var cap = new THREE.Mesh(new THREE.ConeGeometry(w * 0.28, h * 0.24, 5), snowM);
      cap.position.set(peak.position.x, baseY + h - h * 0.12, peak.position.z + 0.05);
      cap.scale.z = 0.36;
      grp.add(cap);
    }
    grp.userData.material = material;
    grp.userData.baseZ = z;
    return grp;
  }
  function makeCloud(seed) {
    var grp = new THREE.Group();
    var m = new THREE.MeshBasicMaterial({ color: 0xFFFFFF, transparent: true, opacity: 0.82, fog: false });
    var rnd = mulberry32(seed);
    for (var i = 0; i < 5; i++) {
      var puff = new THREE.Mesh(new THREE.SphereGeometry(1.2 + rnd() * 1.5, 10, 8), m);
      puff.position.set(i * 1.5 - 3 + rnd(), rnd() * 0.5, rnd() * 0.8);
      puff.scale.set(1.5, 0.55, 0.8);
      grp.add(puff);
    }
    grp.userData.speed = 0.25 + rnd() * 0.35;
    return grp;
  }
  function makeDust() {
    var m = new THREE.Mesh(new THREE.CircleGeometry(0.16, 10), new THREE.MeshBasicMaterial({ color: 0xE8DCC8, transparent: true, opacity: 0, depthWrite: false }));
    m.rotation.x = -Math.PI / 2;
    m.visible = false;
    m.userData = { life: 0, maxLife: 0.45, vx: 0, vy: 0, vz: 0 };
    return m;
  }
  function spawnDust(x, y, z, spread) {
    for (var i = 0; i < dustPool.length; i++) {
      var d = dustPool[i];
      if (d.userData.life > 0) continue;
      d.position.set(x + (Math.random() - 0.5) * spread, y + 0.05, z + (Math.random() - 0.5) * spread);
      d.userData.life = d.userData.maxLife;
      d.userData.vx = (Math.random() - 0.5) * 0.7;
      d.userData.vy = 0.45 + Math.random() * 0.35;
      d.userData.vz = 0.8 + Math.random() * 0.7;
      d.scale.setScalar(0.7 + Math.random() * 0.6);
      d.visible = true;
      return;
    }
  }

  function initThree() {
    if (!THREE) return false;
    try {
      var canvas = $('gameCanvas');
      renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      scene = new THREE.Scene();
      scene.fog = new THREE.Fog(0xF7D9B0, 24, 118);
      camera = new THREE.PerspectiveCamera(62, 16 / 10, 0.1, 260);
      camera.position.set(0, 4.4, 7.6);
      skyUniforms = {
        topColor: { value: new THREE.Color(SKIES[0].top) },
        horizonColor: { value: new THREE.Color(SKIES[0].horizon) },
        bottomColor: { value: new THREE.Color(SKIES[0].bottom) }
      };
      skyDome = new THREE.Mesh(
        new THREE.SphereGeometry(190, 24, 14),
        new THREE.ShaderMaterial({
          uniforms: skyUniforms,
          side: THREE.BackSide,
          depthWrite: false,
          fog: false,
          vertexShader: 'varying vec3 vWorldPosition; void main(){ vec4 wp = modelMatrix * vec4(position,1.0); vWorldPosition = wp.xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
          fragmentShader: 'uniform vec3 topColor; uniform vec3 horizonColor; uniform vec3 bottomColor; varying vec3 vWorldPosition; void main(){ float h = normalize(vWorldPosition).y; vec3 c = h > 0.12 ? mix(horizonColor, topColor, smoothstep(0.12, 0.65, h)) : mix(bottomColor, horizonColor, smoothstep(-0.25, 0.12, h)); gl_FragColor = vec4(c, 1.0); }'
        })
      );
      skyDome.position.set(0, 8, -70);
      scene.add(skyDome);
      scene.add(new THREE.HemisphereLight(0xFFFFFF, 0x7A9A5E, 1.0));
      var key = new THREE.DirectionalLight(0xFFF2D8, 1.25);
      key.position.set(6, 12, 4); key.castShadow = true;
      key.shadow.mapSize.set(1024, 1024);
      key.shadow.camera.left = -14; key.shadow.camera.right = 14;
      key.shadow.camera.top = 18; key.shadow.camera.bottom = -6;
      key.shadow.camera.far = 40;
      scene.add(key); scene.add(key.target);
      runnerParts.keyLight = key;
      sunMesh = new THREE.Mesh(new THREE.CircleGeometry(4, 24), new THREE.MeshBasicMaterial({ color: 0xFFD98A, fog: false }));
      sunMesh.position.set(10, 11, -130); scene.add(sunMesh);
      sunGlow = new THREE.Mesh(new THREE.CircleGeometry(9, 24), new THREE.MeshBasicMaterial({ color: 0xFFD98A, transparent: true, opacity: 0.22, fog: false, depthWrite: false }));
      sunGlow.position.set(10, 11, -131); scene.add(sunGlow);
      var farLayer = makeMountainLayer(SKIES[0].far, -112, -1, 1.25, 101);
      var midLayer = makeMountainLayer(SKIES[0].mid, -88, -1.5, 1.0, 202);
      var nearLayer = makeMountainLayer(SKIES[0].near, -64, -2, 0.72, 303);
      mountainLayers = [farLayer, midLayer, nearLayer];
      mountainLayers.forEach(function (l) { scene.add(l); });
      for (var ci = 0; ci < 7; ci++) {
        var cloud = makeCloud(400 + ci * 17);
        cloud.position.set(-45 + ci * 15, 17 + (ci % 3) * 3, -95 - (ci % 2) * 18);
        scene.add(cloud); cloudGroups.push(cloud);
      }
      var starGeo = new THREE.BufferGeometry();
      var starPos = [];
      var starRnd = mulberry32(777);
      for (var si = 0; si < 180; si++) starPos.push(-90 + starRnd() * 180, 18 + starRnd() * 55, -125 - starRnd() * 25);
      starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
      starField = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xFFFFFF, size: 1.25, transparent: true, opacity: 0, fog: false }));
      scene.add(starField);
      for (var di = 0; di < 28; di++) { var dust = makeDust(); scene.add(dust); dustPool.push(dust); }
      runner = buildRunner(); scene.add(runner);
      var shadowBlob = new THREE.Mesh(new THREE.CircleGeometry(0.55, 20), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.3 }));
      shadowBlob.rotation.x = -Math.PI / 2; shadowBlob.position.y = 0.04; scene.add(shadowBlob);
      runnerParts.shadowBlob = shadowBlob;
      var i;
      for (i = 0; i < SEG_COUNT; i++) { var seg = makeTrackSegment(); scene.add(seg); trackSegs.push(seg); }
      var makers = [makePine, makePine, function () { var r = makeRockMesh(true); r.position.y = 0.8; return r; }, makeSign, makeRing, makePine];
      for (i = 0; i < 26; i++) {
        var obj = makers[i % makers.length]();
        var side = i % 2 === 0 ? -1 : 1;
        obj.position.set(side * (6.5 + (i % 5) * 2.4), 0, -i * 9 - 4);
        obj.rotation.y = i * 0.7;
        var s = 0.8 + (i % 4) * 0.25; obj.scale.set(s, s, s);
        scene.add(obj); scenery.push(obj);
      }
      ['rock', 'barrier', 'block'].forEach(function (type) {
        for (var k = 0; k < 10; k++) { var m = makeObstacleMesh(type); scene.add(m); obstaclePool[type].push(m); }
      });
      for (i = 0; i < 24; i++) { var st = makeStampMesh(); scene.add(st); stampPool.push(st); }
      applySky(0, true);
      resize();
      return true;
    } catch (e) { renderer = null; scene = null; camera = null; runner = null; return false; }
  }

  function skyColors(s) {
    return {
      top: new THREE.Color(s.top), horizon: new THREE.Color(s.horizon), bottom: new THREE.Color(s.bottom),
      fog: new THREE.Color(s.fog), sun: new THREE.Color(s.sun), ground: new THREE.Color(s.ground),
      far: new THREE.Color(s.far), mid: new THREE.Color(s.mid), near: new THREE.Color(s.near),
      stars: s.stars, sunY: s.sunY
    };
  }
  function applySky(idx, instant) {
    var target = SKIES[idx % SKIES.length];
    if (!skyState.cur) skyState.cur = skyColors(target);
    skyState.target = skyColors(target);
    if (instant) { skyState.cur = skyState.target; }
    scene.background = skyState.cur.horizon;
    scene.fog.color = skyState.cur.fog;
    if (skyUniforms) {
      skyUniforms.topColor.value = skyState.cur.top;
      skyUniforms.horizonColor.value = skyState.cur.horizon;
      skyUniforms.bottomColor.value = skyState.cur.bottom;
    }
    sunMesh.material.color = skyState.cur.sun;
    if (sunGlow) sunGlow.material.color = skyState.cur.sun;
    trackSegs.forEach(function (s) { s.userData.groundM.color = skyState.cur.ground; });
    if (mountainLayers[0]) mountainLayers[0].userData.material.color = skyState.cur.far;
    if (mountainLayers[1]) mountainLayers[1].userData.material.color = skyState.cur.mid;
    if (mountainLayers[2]) mountainLayers[2].userData.material.color = skyState.cur.near;
  }
  function lerpSky(dt) {
    if (!skyState.target || !skyState.cur) return;
    var k = Math.min(1, dt * 0.6);
    ['top', 'horizon', 'bottom', 'fog', 'sun', 'ground', 'far', 'mid', 'near'].forEach(function (key) { skyState.cur[key].lerp(skyState.target[key], k); });
    skyState.cur.stars += (skyState.target.stars - skyState.cur.stars) * k;
    skyState.cur.sunY += (skyState.target.sunY - skyState.cur.sunY) * k;
    if (sunMesh) sunMesh.position.y = skyState.cur.sunY;
    if (sunGlow) sunGlow.position.y = skyState.cur.sunY;
    if (starField) starField.material.opacity = skyState.cur.stars;
  }

  function resize() {
    if (!renderer) return;
    var stage = $('stage');
    var w = stage ? stage.clientWidth : 960;
    var h = stage ? stage.clientHeight : 600;
    if (w < 50 || h < 50) { w = 960; h = 600; }
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);

  var runPhase = 0, lastX = 0, shakeT = 0, runnerYaw = 0, landSquashT = 0, wasGrounded = true, lastFootSide = 0, slideDustT = 0;
  function render(dt) {
    if (!renderer || !runner || !scene || !camera) return;
    var running = g.state === 'running';
    var strideRate = (5.2 + g.speed * 0.62) * (running ? 1 : 0.22);
    runPhase += dt * strideRate;
    var dxFrame = g.x - lastX;
    var lean = Math.max(-0.55, Math.min(0.55, dxFrame * -2.4));
    var laneChanging = Math.abs(dxFrame) > 0.002 && running;
    lastX = g.x;
    if (g.grounded && !wasGrounded) {
      landSquashT = 0.16;
      spawnDust(g.x - 0.18, g.groundY, 0.25, 0.35);
      spawnDust(g.x + 0.18, g.groundY, 0.25, 0.35);
    }
    wasGrounded = g.grounded;
    if (landSquashT > 0) landSquashT -= dt;

    var targetYaw = (g.state === 'running' || g.state === 'paused') ? Math.PI : 0;
    var yawDiff = targetYaw - runnerYaw;
    while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
    while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
    runnerYaw += yawDiff * Math.min(1, dt * 7);
    runner.rotation.y = runnerYaw;
    runner.position.set(g.x, g.groundY + g.y, 0);

    var phase = runPhase;
    var sinP = Math.sin(phase), cosP = Math.cos(phase);
    var bob = running && g.grounded && !g.sliding ? Math.abs(Math.sin(phase)) * 0.11 : 0;
    var squash = landSquashT > 0 ? Math.sin((landSquashT / 0.16) * Math.PI) * 0.12 : 0;
    runnerParts.root.position.y = g.sliding ? -0.38 : bob - squash * 0.35;
    runnerParts.root.scale.set(1 + squash * 0.35, 1 - squash, 1 + squash * 0.25);
    runnerParts.root.rotation.z = lean * 0.55;
    runnerParts.root.rotation.y = lean * 0.45;
    var speedLean = running ? 0.1 + Math.min(0.16, (g.speed - BASE_SPEED) * 0.012) : 0.03;
    runnerParts.torso.rotation.x = g.sliding ? -0.98 : (g.grounded ? speedLean : -0.08);
    runnerParts.torso.rotation.y = running && g.grounded && !g.sliding ? sinP * 0.08 : 0;
    runnerParts.head.rotation.x = g.sliding ? 0.45 : -speedLean * 0.55 - bob * 0.25;
    runnerParts.head.rotation.y = lean * 0.35;
    runnerParts.head.rotation.z = -lean * 0.25;

    if (g.state === 'gameover') {
      runnerParts.legL.rotation.x = 0.08; runnerParts.legR.rotation.x = -0.08;
      runnerParts.kneeL.rotation.x = 0.12; runnerParts.kneeR.rotation.x = 0.12;
      runnerParts.armL.rotation.x = -2.7; runnerParts.armR.rotation.x = -2.7;
      runnerParts.elbowL.rotation.x = -0.25; runnerParts.elbowR.rotation.x = -0.25;
      runnerParts.root.position.y = Math.abs(Math.sin(g.time * 5)) * 0.08;
    } else if (!g.grounded) {
      var rise = g.vy > 0;
      runnerParts.legL.rotation.x = rise ? -0.85 : -0.35;
      runnerParts.legR.rotation.x = rise ? 0.35 : 0.55;
      runnerParts.kneeL.rotation.x = rise ? 1.15 : 0.55;
      runnerParts.kneeR.rotation.x = rise ? 0.35 : 0.25;
      runnerParts.footL.rotation.x = -0.25; runnerParts.footR.rotation.x = 0.18;
      runnerParts.armL.rotation.x = -2.35; runnerParts.armR.rotation.x = -1.85;
      runnerParts.elbowL.rotation.x = -0.35; runnerParts.elbowR.rotation.x = -0.65;
    } else if (g.sliding) {
      runnerParts.legL.rotation.x = -1.42; runnerParts.legR.rotation.x = -1.24;
      runnerParts.kneeL.rotation.x = 0.18; runnerParts.kneeR.rotation.x = 0.28;
      runnerParts.footL.rotation.x = 0.35; runnerParts.footR.rotation.x = 0.3;
      runnerParts.armL.rotation.x = 0.95; runnerParts.armR.rotation.x = 1.05;
      runnerParts.elbowL.rotation.x = -0.3; runnerParts.elbowR.rotation.x = -0.25;
      slideDustT -= dt;
      if (slideDustT <= 0) { spawnDust(g.x, g.groundY, 0.45, 0.5); slideDustT = 0.055; }
    } else if (running) {
      var thigh = sinP * 0.92;
      runnerParts.legL.rotation.x = thigh;
      runnerParts.legR.rotation.x = -thigh;
      runnerParts.kneeL.rotation.x = Math.max(0.08, -cosP * 0.75 + (sinP < 0 ? 0.45 : 0.08));
      runnerParts.kneeR.rotation.x = Math.max(0.08, cosP * 0.75 + (sinP > 0 ? 0.45 : 0.08));
      runnerParts.footL.rotation.x = -thigh * 0.35 + cosP * 0.18;
      runnerParts.footR.rotation.x = thigh * 0.35 - cosP * 0.18;
      runnerParts.legL.rotation.z = laneChanging ? lean * 0.35 : 0;
      runnerParts.legR.rotation.z = laneChanging ? lean * 0.35 : 0;
      runnerParts.armL.rotation.x = -thigh * 0.82;
      runnerParts.armR.rotation.x = thigh * 0.82;
      runnerParts.elbowL.rotation.x = -0.65 - Math.max(0, sinP) * 0.35;
      runnerParts.elbowR.rotation.x = -0.65 - Math.max(0, -sinP) * 0.35;
      var footSide = sinP >= 0 ? 1 : -1;
      if (footSide !== lastFootSide) {
        lastFootSide = footSide;
        spawnDust(g.x + footSide * 0.16, g.groundY, 0.28, 0.22);
      }
    } else {
      var idle = Math.sin(g.time * 2.2) * 0.05;
      runnerParts.legL.rotation.x = idle; runnerParts.legR.rotation.x = -idle;
      runnerParts.kneeL.rotation.x = 0.08; runnerParts.kneeR.rotation.x = 0.08;
      runnerParts.armL.rotation.x = -idle; runnerParts.armR.rotation.x = idle;
      runnerParts.elbowL.rotation.x = -0.18; runnerParts.elbowR.rotation.x = -0.18;
    }
    runner.visible = !(g.invulnT > 0 && Math.floor(g.time * 14) % 2 === 0);
    runnerParts.shadowBlob.position.set(g.x, g.groundY + 0.04, 0);
    runnerParts.shadowBlob.scale.setScalar(Math.max(0.45, 1 - g.y * 0.22));

    dustPool.forEach(function (d) {
      if (d.userData.life <= 0) { d.visible = false; return; }
      d.userData.life -= dt;
      d.position.x += d.userData.vx * dt;
      d.position.y += d.userData.vy * dt;
      d.position.z += d.userData.vz * dt + (running ? g.speed * dt * 0.35 : 0);
      d.scale.multiplyScalar(1 + dt * 1.8);
      d.material.opacity = Math.max(0, d.userData.life / d.userData.maxLife) * 0.42;
      d.visible = d.userData.life > 0;
    });

    var base = Math.floor(g.distance / SEG_LEN);
    trackSegs.forEach(function (seg, i) {
      var segDist = (base + i) * SEG_LEN;
      seg.position.z = -(segDist - g.distance) - SEG_LEN / 2 + 8;
      updateSegmentElevation(seg);
    });
    scenery.forEach(function (obj, i) {
      var span = 26 * 9;
      var rel = ((i * 9 + 4 + g.distance) % span);
      obj.position.z = 8 - rel;
      obj.position.y = game.groundHeightAt(g.distance - obj.position.z);
      if (obj.geometry && obj.geometry.type === 'TorusGeometry') obj.rotation.z += dt * 0.4;
    });
    mountainLayers.forEach(function (layer, i) {
      layer.position.x = -((g.distance * (0.012 + i * 0.01)) % 12);
    });
    cloudGroups.forEach(function (cloud) {
      cloud.position.x += cloud.userData.speed * dt;
      if (cloud.position.x > 70) cloud.position.x = -70;
    });
    var used = { rock: 0, barrier: 0, block: 0 };
    g.obstacles.forEach(function (o) {
      var pool = obstaclePool[o.type];
      var idx = used[o.type]++;
      if (idx >= pool.length) return;
      var m = pool[idx];
      m.visible = o.z > -110 && o.z < 10;
      m.position.set(LANES[o.lane], game.groundHeightAt(o.dist), o.z);
    });
    Object.keys(obstaclePool).forEach(function (type) {
      obstaclePool[type].forEach(function (m, i) { if (i >= used[type]) m.visible = false; });
    });
    stampPool.forEach(function (m, i) {
      var s = g.stampsArr[i];
      if (!s || s.taken || s.z < -110 || s.z > 10) { m.visible = false; return; }
      m.visible = true;
      m.position.set(LANES[s.lane], game.groundHeightAt(s.dist) + s.y + Math.sin(g.time * 3 + i) * 0.07, s.z);
      m.rotation.y += dt * 3.2;
    });
    var camX = g.x * 0.45;
    var shake = (!reduced && shakeT > 0) ? (Math.random() - 0.5) * 0.22 : 0;
    if (shakeT > 0) shakeT -= dt;
    camera.position.set(camX + shake, 4.4 + g.groundY * 0.62 + g.y * 0.25 + shake, 7.6);
    camera.lookAt(g.x * 0.6, 1.3 + g.groundY * 0.62, -9);
    camera.fov = 62 + Math.min(10, (g.speed - BASE_SPEED) * 0.55);
    camera.updateProjectionMatrix();
    runnerParts.keyLight.position.set(g.x + 6, 12 + g.groundY, 4);
    runnerParts.keyLight.target.position.set(g.x, g.groundY, -6);
    lerpSky(dt);
    global.AtlasRunnerRenderState = {
      runnerYaw: runnerYaw,
      fogColor: scene.fog.color.getHex(),
      skyTop: skyUniforms ? skyUniforms.topColor.value.getHex() : null,
      skyHorizon: skyUniforms ? skyUniforms.horizonColor.value.getHex() : null,
      groundY: g.groundY
    };
    renderer.render(scene, camera);
  }

  /* ---------- game flow ---------- */
  var bannerTimer = null;
  function showBanner(text) {
    if (!banner) return;
    banner.textContent = text; banner.hidden = false;
    if (bannerTimer) clearTimeout(bannerTimer);
    bannerTimer = setTimeout(function () { banner.hidden = true; }, 2200);
  }
  function handleEvents() {
    while (g.events.length) {
      var ev = g.events.shift();
      if (ev.type === 'jump') sfx.jump();
      else if (ev.type === 'slide') sfx.slide();
      else if (ev.type === 'stamp') { sfx.stamp(); }
      else if (ev.type === 'hit') { sfx.hit(); music.duck(0.55); shakeT = 0.35; announce(t('ann.hit', { n: ev.hearts })); }
      else if (ev.type === 'ramp') { sfx.jump(); }
      else if (ev.type === 'level') {
        music.level = ev.level;
        sfx.level();
        showBanner(t('overlay.zoneBanner', { zone: t(ev.zone) }) + ' · ' + t('overlay.levelUp', { n: ev.level }));
        announce(t('ann.level', { n: ev.level, zone: t(ev.zone) }));
        applySky((ev.level - 1) % SKIES.length);
      } else if (ev.type === 'start') announce(t('ann.start'));
      else if (ev.type === 'gameover') {
        music.stop(); music.jingle();
        sfx.over();
        var sc = game.score();
        var isBest = sc > best;
        if (isBest) { best = sc; try { localStorage.setItem('atlas-runner-best', String(best)); } catch (e) {} }
        $('finalScore').textContent = String(sc);
        $('finalDistance').textContent = t('hud.meters', { n: Math.floor(g.distance) });
        $('finalStamps').textContent = String(g.stamps);
        $('newBest').hidden = !isBest;
        announce(t('ann.over', { score: sc }));
        showOverlay('over');
      }
    }
  }

  function startGame() {
    ensureAudio();
    music.level = 1;
    game.start();
    runnerYaw = Math.PI;
    music.start();
    showOverlay(null);
    updateHUD();
    var c = $('gameCanvas'); if (c && c.focus) c.focus();
  }
  function togglePause() {
    if (g.state === 'running') { game.pause(); music.stop(); showOverlay('pause'); $('pauseBtn').textContent = t('btn.resume'); }
    else if (g.state === 'paused') { game.resume(); music.start(); showOverlay(null); $('pauseBtn').textContent = t('btn.pause'); }
  }

  /* ---------- input ---------- */
  function onKey(e) {
    var k = e.key;
    if (k === 'ArrowLeft' || k === 'a' || k === 'A') { game.moveLeft(); e.preventDefault(); }
    else if (k === 'ArrowRight' || k === 'd' || k === 'D') { game.moveRight(); e.preventDefault(); }
    else if (k === 'ArrowUp' || k === 'w' || k === 'W' || k === ' ') {
      if (g.state === 'ready' || g.state === 'gameover') startGame(); else game.jump();
      e.preventDefault();
    } else if (k === 'ArrowDown' || k === 's' || k === 'S') { game.slide(); e.preventDefault(); }
    else if (k === 'p' || k === 'P' || k === 'Escape') { togglePause(); }
    else if (k === 'Enter' && (g.state === 'ready' || g.state === 'gameover')) startGame();
  }
  document.addEventListener('keydown', onKey);

  var touchStart = null;
  function bindTouch() {
    var stage = $('stage'); if (!stage) return;
    stage.addEventListener('touchstart', function (e) {
      var t0 = e.changedTouches[0];
      touchStart = { x: t0.clientX, y: t0.clientY, time: Date.now() };
    }, { passive: true });
    stage.addEventListener('touchend', function (e) {
      if (!touchStart) return;
      var t0 = e.changedTouches[0];
      var dx = t0.clientX - touchStart.x, dy = t0.clientY - touchStart.y;
      var adx = Math.abs(dx), ady = Math.abs(dy);
      if (g.state === 'ready' || g.state === 'gameover') { touchStart = null; return; }
      if (Math.max(adx, ady) < 24) {
        var rect = stage.getBoundingClientRect();
        var rel = (t0.clientX - rect.left) / rect.width;
        if (rel < 0.33) game.moveLeft(); else if (rel > 0.67) game.moveRight(); else game.jump();
      } else if (adx > ady) { if (dx > 0) game.moveRight(); else game.moveLeft(); }
      else { if (dy < 0) game.jump(); else game.slide(); }
      touchStart = null;
    }, { passive: true });
  }

  function bindButtons() {
    var map = [
      ['startBtn', startGame], ['restartBtn', startGame],
      ['resumeBtn', togglePause], ['pauseBtn', togglePause],
      ['jumpBtn', function () { ensureAudio(); if (g.state === 'ready' || g.state === 'gameover') startGame(); else game.jump(); }],
      ['slideBtn', function () { ensureAudio(); game.slide(); }],
      ['leftBtn', function () { ensureAudio(); game.moveLeft(); }],
      ['rightBtn', function () { ensureAudio(); game.moveRight(); }]
    ];
    map.forEach(function (pair) { var b = $(pair[0]); if (b) b.addEventListener('click', pair[1]); });
    var sb = $('soundToggle');
    function syncSound() { if (sb) { sb.textContent = t(soundOn ? 'btn.soundOn' : 'btn.soundOff'); sb.setAttribute('aria-pressed', soundOn ? 'true' : 'false'); } }
    if (sb) sb.addEventListener('click', function () {
      soundOn = !soundOn;
      try { localStorage.setItem('atlas-runner-sound', soundOn ? 'on' : 'off'); } catch (e) {}
      if (soundOn) { ensureAudio(); if (g.state === 'running') music.start(); }
      else music.stop();
      syncSound();
    });
    syncSound();
    document.addEventListener('atlas:langchange', function () { syncSound(); updateHUD(); });
  }

  document.addEventListener('visibilitychange', function () {
    if (document.hidden && g.state === 'running') { game.pause(); music.stop(); showOverlay('pause'); }
  });

  /* ---------- main loop (fixed timestep 120 Hz logic) ---------- */
  var lastTs = 0, acc = 0, STEP = 1 / 120;
  function loop(ts) {
    requestAnimationFrame(loop);
    if (!lastTs) lastTs = ts;
    var dt = Math.min(0.1, (ts - lastTs) / 1000);
    lastTs = ts;
    if (g.state === 'running') {
      acc += dt;
      var guard = 0;
      while (acc >= STEP && guard++ < 24) { game.update(STEP); acc -= STEP; }
      handleEvents();
      updateHUD();
    }
    render(dt);
  }

  function init() {
    bindButtons(); bindTouch();
    var ok = initThree();
    if (!ok) { showOverlay('fail'); }
    else { showOverlay('start'); }
    updateHUD();
    requestAnimationFrame(loop);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})(typeof window !== 'undefined' ? window : this);
