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

    function spawnRow(atDist) {
      var r = rng();
      var lanes = [0, 1, 2];
      for (var i = 2; i > 0; i--) { var j = Math.floor(rng() * (i + 1)); var tmp = lanes[i]; lanes[i] = lanes[j]; lanes[j] = tmp; }
      var row = [];
      if (r < 0.34) {
        row.push({ type: pickType(), lane: lanes[0] });
      } else if (r < 0.72) {
        row.push({ type: pickType(), lane: lanes[0] });
        row.push({ type: pickType(), lane: lanes[1] });
      } else if (r < 0.86) {
        var t = rng() < 0.5 ? 'rock' : 'barrier';
        row.push({ type: t, lane: 0 }); row.push({ type: t, lane: 1 }); row.push({ type: t, lane: 2 });
      }
      row.forEach(function (o) { g.obstacles.push({ type: o.type, lane: o.lane, z: -(atDist - g.distance), dist: atDist, hit: false }); });
      if (rng() < 0.62) {
        var sl = lanes[Math.floor(rng() * 3)];
        var arc = rng() < 0.5;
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
      if (g.grounded) { g.vy = JUMP_V; g.grounded = false; g.sliding = false; g.slideT = 0; g.events.push({ type: 'jump' }); }
    }
    function slide() {
      if (g.state !== 'running') return;
      if (!g.grounded) { g.vy = Math.min(g.vy, -14); }
      g.sliding = true; g.slideT = SLIDE_TIME; g.events.push({ type: 'slide' });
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
      g.distance += g.speed * dt;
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
      playerHeight: playerHeight, speedForLevel: speedForLevel, minRowGap: minRowGap
    };
  }

  var Core = {
    createGame: createGame, LANES: LANES, ZONES: ZONES,
    GRAVITY: GRAVITY, JUMP_V: JUMP_V, BASE_SPEED: BASE_SPEED, MAX_SPEED: MAX_SPEED,
    ROCK_CLEAR: ROCK_CLEAR, BARRIER_CLEAR: BARRIER_CLEAR, STAMP_POINTS: STAMP_POINTS,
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

  /* ---------- Three.js scene ---------- */
  var THREE = global.THREE || null;
  var renderer = null, scene = null, camera = null, runner = null, runnerParts = {};
  var trackSegs = [], scenery = [], obstaclePool = { rock: [], barrier: [], block: [] }, stampPool = [];
  var sunMesh = null, skyState = { cur: null, target: null };
  var SEG_LEN = 12, SEG_COUNT = 13;
  var SKIES = [
    { bg: 0x2A1E33, fog: 0x5C3049, sun: 0xE9A13B, ground: 0x3A3348 },
    { bg: 0x87B5D6, fog: 0xB8D4E8, sun: 0xFFF3C4, ground: 0x6B7A5E },
    { bg: 0x4A2A3D, fog: 0x8A4A3B, sun: 0xE8734A, ground: 0x4A3B3B },
    { bg: 0x0B0C1E, fog: 0x1B1E33, sun: 0xEDE9E1, ground: 0x23262E }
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
      box(0.2, 0.4, 0.24, jeans, 0, -0.18, 0, hip); box(0.22, 0.34, 0.26, jeansD, 0, -0.52, 0.01, hip);
      box(0.19, 0.1, 0.34, white, 0, -0.74, 0.05, hip);
      return hip;
    }
    runnerParts.legL = leg(-1); runnerParts.legR = leg(1);
    var torso = new THREE.Group(); torso.position.set(0, 0.8, 0); root.add(torso); runnerParts.torso = torso;
    box(0.58, 0.54, 0.32, olive, 0, 0.27, 0, torso);
    box(0.26, 0.5, 0.04, shirt, 0, 0.25, 0.17, torso);
    box(0.6, 0.07, 0.34, oliveD, 0, 0.02, 0, torso);
    var colL = box(0.13, 0.19, 0.03, oliveD, -0.15, 0.56, 0.15, torso); colL.rotation.z = 0.5;
    var colR = box(0.13, 0.19, 0.03, oliveD, 0.15, 0.56, 0.15, torso); colR.rotation.z = -0.5;
    [-0.19, 0.19].forEach(function (x) { box(0.14, 0.13, 0.03, oliveD, x, 0.4, 0.17, torso); });
    function arm(side) {
      var sh = new THREE.Group(); sh.position.set(0.33 * side, 0.5, 0); torso.add(sh);
      box(0.15, 0.4, 0.18, olive, 0, -0.18, 0, sh); box(0.12, 0.2, 0.15, oliveD, 0, -0.44, 0.01, sh);
      box(0.1, 0.1, 0.1, skin, 0, -0.56, 0.03, sh);
      return sh;
    }
    runnerParts.armL = arm(-1); runnerParts.armR = arm(1);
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

  function makeTrackSegment() {
    var seg = new THREE.Group();
    var groundM = mat(0x4A4458, 0.95);
    var ground = new THREE.Mesh(new THREE.PlaneGeometry(60, SEG_LEN), groundM);
    ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; seg.add(ground);
    var trailM = mat(0x8A7A63, 0.95);
    var trail = new THREE.Mesh(new THREE.PlaneGeometry(7.6, SEG_LEN), trailM);
    trail.rotation.x = -Math.PI / 2; trail.position.y = 0.02; trail.receiveShadow = true; seg.add(trail);
    var lineM = new THREE.MeshBasicMaterial({ color: 0xEDE9E1 });
    [-1.1, 1.1].forEach(function (x) {
      var line = new THREE.Mesh(new THREE.PlaneGeometry(0.09, SEG_LEN), lineM);
      line.rotation.x = -Math.PI / 2; line.position.set(x, 0.035, 0); seg.add(line);
    });
    var tieM = mat(0x5A4A38, 0.95);
    for (var i = 0; i < 4; i++) {
      var tie = new THREE.Mesh(new THREE.BoxGeometry(7.8, 0.05, 0.4), tieM);
      tie.position.set(0, 0.03, -SEG_LEN / 2 + 1.5 + i * 3); seg.add(tie);
    }
    seg.userData.groundM = groundM;
    return seg;
  }

  function makePine() {
    var grp = new THREE.Group();
    var trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 1.1, 7), mat(0x5A4230, 0.95));
    trunk.position.y = 0.55; grp.add(trunk);
    var green = mat(0x3E5C3A, 0.9);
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

  function initThree() {
    if (!THREE) return false;
    try {
      var canvas = $('gameCanvas');
      renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      scene = new THREE.Scene();
      scene.fog = new THREE.Fog(0x5C3049, 18, 95);
      camera = new THREE.PerspectiveCamera(62, 16 / 10, 0.1, 220);
      camera.position.set(0, 4.4, 7.6);
      scene.add(new THREE.HemisphereLight(0xFFF6E8, 0x2A2E33, 0.85));
      var key = new THREE.DirectionalLight(0xFFFFFF, 1.1);
      key.position.set(6, 12, 4); key.castShadow = true;
      key.shadow.mapSize.set(1024, 1024);
      key.shadow.camera.left = -14; key.shadow.camera.right = 14;
      key.shadow.camera.top = 18; key.shadow.camera.bottom = -6;
      key.shadow.camera.far = 40;
      scene.add(key); scene.add(key.target);
      runnerParts.keyLight = key;
      sunMesh = new THREE.Mesh(new THREE.CircleGeometry(4, 24), new THREE.MeshBasicMaterial({ color: 0xE9A13B, fog: false }));
      sunMesh.position.set(10, 13, -110); scene.add(sunMesh);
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

  function applySky(idx, instant) {
    var target = SKIES[idx % SKIES.length];
    if (!skyState.cur) skyState.cur = { bg: new THREE.Color(target.bg), fog: new THREE.Color(target.fog), sun: new THREE.Color(target.sun), ground: new THREE.Color(target.ground) };
    skyState.target = { bg: new THREE.Color(target.bg), fog: new THREE.Color(target.fog), sun: new THREE.Color(target.sun), ground: new THREE.Color(target.ground) };
    if (instant) { skyState.cur = skyState.target; }
    scene.background = skyState.cur.bg;
    scene.fog.color = skyState.cur.fog;
    sunMesh.material.color = skyState.cur.sun;
    trackSegs.forEach(function (s) { s.userData.groundM.color = skyState.cur.ground; });
  }
  function lerpSky(dt) {
    if (!skyState.target || !skyState.cur) return;
    var k = Math.min(1, dt * 0.6);
    ['bg', 'fog', 'sun', 'ground'].forEach(function (key) { skyState.cur[key].lerp(skyState.target[key], k); });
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

  var runPhase = 0, lastX = 0, shakeT = 0;
  function render(dt) {
    if (!renderer || !runner || !scene || !camera) return;
    runPhase += dt * (4 + g.speed * 0.55) * (g.state === 'running' ? 1 : 0.25);
    var lean = Math.max(-0.5, Math.min(0.5, (g.x - lastX) * -2.2));
    lastX = g.x;
    runner.position.set(g.x, g.y, 0);
    var slidePitch = g.sliding ? -0.95 : 0;
    runnerParts.torso.rotation.x = slidePitch + (g.grounded && !g.sliding ? 0.12 : 0);
    runnerParts.root.position.y = g.sliding ? -0.35 : Math.abs(Math.sin(runPhase)) * 0.09;
    runnerParts.root.rotation.z = lean * 0.5;
    runnerParts.root.rotation.y = lean * 0.6;
    if (!g.grounded) {
      runnerParts.legL.rotation.x = -0.7; runnerParts.legR.rotation.x = 0.45;
      runnerParts.armL.rotation.x = -2.4; runnerParts.armR.rotation.x = -2.0;
    } else if (g.sliding) {
      runnerParts.legL.rotation.x = -1.35; runnerParts.legR.rotation.x = -1.2;
      runnerParts.armL.rotation.x = 0.9; runnerParts.armR.rotation.x = 0.9;
    } else {
      var sw = Math.sin(runPhase) * 0.85;
      runnerParts.legL.rotation.x = sw; runnerParts.legR.rotation.x = -sw;
      runnerParts.armL.rotation.x = -sw * 0.8; runnerParts.armR.rotation.x = sw * 0.8;
    }
    runnerParts.head.rotation.y = lean * 0.4;
    runner.visible = !(g.invulnT > 0 && Math.floor(g.time * 14) % 2 === 0);
    runnerParts.shadowBlob.position.x = g.x;
    runnerParts.shadowBlob.scale.setScalar(Math.max(0.45, 1 - g.y * 0.22));
    var base = Math.floor(g.distance / SEG_LEN);
    trackSegs.forEach(function (seg, i) {
      var segDist = (base + i) * SEG_LEN;
      seg.position.z = -(segDist - g.distance) - SEG_LEN / 2 + 8;
    });
    scenery.forEach(function (obj, i) {
      var span = 26 * 9;
      var rel = ((i * 9 + 4 + g.distance) % span);
      obj.position.z = 8 - rel;
      if (obj.geometry && obj.geometry.type === 'TorusGeometry') obj.rotation.z += dt * 0.4;
    });
    var used = { rock: 0, barrier: 0, block: 0 };
    g.obstacles.forEach(function (o) {
      var pool = obstaclePool[o.type];
      var idx = used[o.type]++;
      if (idx >= pool.length) return;
      var m = pool[idx];
      m.visible = o.z > -110 && o.z < 10;
      m.position.set(LANES[o.lane], 0, o.z);
    });
    Object.keys(obstaclePool).forEach(function (type) {
      obstaclePool[type].forEach(function (m, i) { if (i >= used[type]) m.visible = false; });
    });
    stampPool.forEach(function (m, i) {
      var s = g.stampsArr[i];
      if (!s || s.taken || s.z < -110 || s.z > 10) { m.visible = false; return; }
      m.visible = true;
      m.position.set(LANES[s.lane], s.y + Math.sin(g.time * 3 + i) * 0.07, s.z);
      m.rotation.y += dt * 3.2;
    });
    var camX = g.x * 0.45;
    var shake = (!reduced && shakeT > 0) ? (Math.random() - 0.5) * 0.22 : 0;
    if (shakeT > 0) shakeT -= dt;
    camera.position.set(camX + shake, 4.4 + g.y * 0.25 + shake, 7.6);
    camera.lookAt(g.x * 0.6, 1.3, -9);
    camera.fov = 62 + Math.min(10, (g.speed - BASE_SPEED) * 0.55);
    camera.updateProjectionMatrix();
    runnerParts.keyLight.position.set(g.x + 6, 12, 4);
    runnerParts.keyLight.target.position.set(g.x, 0, -6);
    lerpSky(dt);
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
      else if (ev.type === 'hit') { sfx.hit(); shakeT = 0.35; announce(t('ann.hit', { n: ev.hearts })); }
      else if (ev.type === 'level') {
        sfx.level();
        showBanner(t('overlay.zoneBanner', { zone: t(ev.zone) }) + ' · ' + t('overlay.levelUp', { n: ev.level }));
        announce(t('ann.level', { n: ev.level, zone: t(ev.zone) }));
        applySky((ev.level - 1) % SKIES.length);
      } else if (ev.type === 'start') announce(t('ann.start'));
      else if (ev.type === 'gameover') {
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
    game.start();
    showOverlay(null);
    updateHUD();
    var c = $('gameCanvas'); if (c && c.focus) c.focus();
  }
  function togglePause() {
    if (g.state === 'running') { game.pause(); showOverlay('pause'); $('pauseBtn').textContent = t('btn.resume'); }
    else if (g.state === 'paused') { game.resume(); showOverlay(null); $('pauseBtn').textContent = t('btn.pause'); }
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
      if (soundOn) ensureAudio();
      syncSound();
    });
    syncSound();
    document.addEventListener('atlas:langchange', function () { syncSound(); updateHUD(); });
  }

  document.addEventListener('visibilitychange', function () {
    if (document.hidden && g.state === 'running') { game.pause(); showOverlay('pause'); }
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
