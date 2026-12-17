/* Atlas Runner — Workshop No. 10 · The Trail Run
   Vanilla Canvas endless-runner. Core logic is DOM-free and unit-testable;
   rendering + input wiring live in the second half of this file.
   Game-dev fundamentals: fixed-timestep loop (120 Hz), gravity physics,
   AABB collision, state machine (ready/running/paused/gameover),
   procedural spawning with fairness rules. */
(function () {
  'use strict';

  var CONST = {
    W: 960, H: 360, GROUND_Y: 300,
    PLAYER_X: 120, PLAYER_W: 34, PLAYER_H: 52, DUCK_H: 30,
    GRAVITY: 2600, JUMP_VEL: -960,
    BASE_SPEED: 265, SPEED_PER_LEVEL: 46, MAX_SPEED: 640,
    PX_PER_METER: 50, LEVEL_METERS: 500,
    STAMP_POINTS: 50, START_LIVES: 3, INVULN_TIME: 1.2,
    TICK: 1 / 120
  };
  var ZONE_KEYS = ['z1', 'z2', 'z3', 'z4', 'z5', 'z6', 'z7', 'z8'];

  function aabb(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }
  function levelForDistance(m) { return Math.floor(m / CONST.LEVEL_METERS) + 1; }
  function zoneIndexForLevel(level) { return (level - 1) % ZONE_KEYS.length; }
  function speedForLevel(level) {
    return Math.min(CONST.MAX_SPEED, CONST.BASE_SPEED + (level - 1) * CONST.SPEED_PER_LEVEL);
  }
  function loadBest() {
    try { var v = parseInt(localStorage.getItem('atlas-runner-best') || '0', 10); return isNaN(v) ? 0 : v; }
    catch (e) { return 0; }
  }
  function saveBest(score) {
    try { localStorage.setItem('atlas-runner-best', String(score)); } catch (e) { /* private mode */ }
  }

  function createGame(opts) {
    opts = opts || {};
    var rng = opts.rng || Math.random;
    var onEvent = opts.onEvent || function () {};
    var g = {
      state: 'ready', /* ready | running | paused | gameover */
      time: 0, distancePx: 0, distance: 0, score: 0,
      stamps: 0, lives: CONST.START_LIVES, level: 1, zoneIndex: 0,
      speed: CONST.BASE_SPEED, invuln: 0, runPhase: 0,
      player: { x: CONST.PLAYER_X, y: CONST.GROUND_Y - CONST.PLAYER_H, w: CONST.PLAYER_W, h: CONST.PLAYER_H, vy: 0, grounded: true, ducking: false, falling: false },
      obstacles: [], pickups: [], nextSpawnIn: 420, lastType: null,
      best: (typeof opts.best === 'number') ? opts.best : loadBest(),
      newBest: false
    };

    function emit(type, data) { onEvent(type, data || {}); }
    function playerBox() {
      var h = g.player.ducking && g.player.grounded ? CONST.DUCK_H : CONST.PLAYER_H;
      return { x: g.player.x + 4, y: g.player.y + (CONST.PLAYER_H - h), w: CONST.PLAYER_W - 8, h: h };
    }
    function groundAt(x) {
      for (var i = 0; i < g.obstacles.length; i++) {
        var o = g.obstacles[i];
        if (o.type === 'gap' && x > o.x + 6 && x < o.x + o.w - 6) return false;
      }
      return true;
    }
    function spawnObstacle() {
      var level = g.level;
      var roll = rng();
      var type = roll < 0.42 ? 'rock' : (roll < 0.72 ? 'branch' : 'gap');
      if (g.lastType === 'gap' && type === 'branch') type = 'rock'; /* fairness: never branch right after a gap */
      var o = { type: type, x: CONST.W + 40, passed: false };
      if (type === 'rock') { o.w = 34 + Math.floor(rng() * 20); o.h = 30 + Math.floor(rng() * 16); o.y = CONST.GROUND_Y - o.h; }
      else if (type === 'branch') { o.w = 64 + Math.floor(rng() * 30); o.h = 48; o.y = CONST.GROUND_Y - 84; }
      else { o.w = 92 + Math.floor(rng() * 54); o.h = CONST.H - CONST.GROUND_Y; o.y = CONST.GROUND_Y; }
      g.obstacles.push(o);
      g.lastType = type;
      /* stamp arc: often over rocks/gaps (jump reward), sometimes a low line */
      if (rng() < 0.62) {
        var n = 3 + Math.floor(rng() * 3);
        var arc = type !== 'branch' && rng() < 0.7;
        for (var i = 0; i < n; i++) {
          var sx = o.x + (arc ? (i - (n - 1) / 2) * 34 : 30 + i * 36);
          var sy = arc ? (CONST.GROUND_Y - 118 + Math.abs(i - (n - 1) / 2) * 16) : (CONST.GROUND_Y - 34);
          g.pickups.push({ x: sx, y: sy, w: 22, h: 22, taken: false });
        }
      }
      var density = Math.min(0.42, 0.16 + (level - 1) * 0.035);
      var base = g.speed * (1.05 - density) + rng() * 220;
      if (type === 'gap') base += 190; /* landing room after a gap */
      g.nextSpawnIn = Math.max(300, base);
    }
    function hit(kind) {
      if (g.invuln > 0 || g.state !== 'running') return;
      g.lives -= 1;
      g.invuln = CONST.INVULN_TIME;
      emit(kind === 'fall' ? 'fall' : 'hit', { lives: g.lives });
      if (g.lives <= 0) { gameOver(); return; }
      if (kind === 'fall') {
        /* respawn just past the gap, on solid ground */
        var px = g.player.x;
        for (var i = 0; i < g.obstacles.length; i++) {
          var o = g.obstacles[i];
          if (o.type === 'gap' && px > o.x - 40 && px < o.x + o.w + 40) {
            var shift = (o.x + o.w + 26) - px;
            g.obstacles.forEach(function (ob) { ob.x -= shift; });
            g.pickups.forEach(function (p) { p.x -= shift; });
            break;
          }
        }
        g.player.y = CONST.GROUND_Y - CONST.PLAYER_H; g.player.vy = 0; g.player.grounded = true; g.player.falling = false;
      }
    }
    function gameOver() {
      g.state = 'gameover';
      g.score = Math.floor(g.distance) + g.stamps * CONST.STAMP_POINTS;
      if (g.score > g.best) { g.best = g.score; g.newBest = true; saveBest(g.best); }
      emit('gameover', { score: g.score, distance: Math.floor(g.distance), stamps: g.stamps, newBest: g.newBest });
    }
    function reset() {
      g.time = 0; g.distancePx = 0; g.distance = 0; g.score = 0; g.stamps = 0;
      g.lives = CONST.START_LIVES; g.level = 1; g.zoneIndex = 0; g.speed = CONST.BASE_SPEED;
      g.invuln = 0; g.runPhase = 0; g.obstacles = []; g.pickups = []; g.nextSpawnIn = 420; g.lastType = null;
      g.newBest = false;
      g.player = { x: CONST.PLAYER_X, y: CONST.GROUND_Y - CONST.PLAYER_H, w: CONST.PLAYER_W, h: CONST.PLAYER_H, vy: 0, grounded: true, ducking: false, falling: false };
    }

    g.start = function () {
      if (g.state === 'ready' || g.state === 'gameover') { reset(); g.state = 'running'; emit('start', {}); }
    };
    g.restart = function () { reset(); g.state = 'running'; emit('start', {}); };
    g.pause = function () { if (g.state === 'running') { g.state = 'paused'; emit('pause', {}); } };
    g.resume = function () { if (g.state === 'paused') { g.state = 'running'; emit('resume', {}); } };
    g.togglePause = function () { if (g.state === 'running') g.pause(); else if (g.state === 'paused') g.resume(); };
    g.jump = function () {
      if (g.state !== 'running') return;
      if (g.player.grounded && !g.player.falling) {
        g.player.vy = CONST.JUMP_VEL; g.player.grounded = false; g.player.ducking = false;
        emit('jump', {});
      }
    };
    g.setDuck = function (on) {
      g.player.ducking = !!on;
      if (on && !g.player.grounded) g.player.vy = Math.max(g.player.vy, 900); /* fast-fall */
    };
    g.playerBox = playerBox;

    g.step = function (dt) {
      if (g.state !== 'running') return;
      g.time += dt;
      var prevLevel = g.level;
      g.level = levelForDistance(g.distance);
      g.speed = speedForLevel(g.level);
      if (g.level !== prevLevel) {
        g.zoneIndex = zoneIndexForLevel(g.level);
        emit('level', { level: g.level, zoneIndex: g.zoneIndex, zoneKey: ZONE_KEYS[g.zoneIndex] });
      }
      var dx = g.speed * dt;
      g.distancePx += dx;
      g.distance = g.distancePx / CONST.PX_PER_METER;
      g.score = Math.floor(g.distance) + g.stamps * CONST.STAMP_POINTS;
      g.runPhase += dt * (g.speed / 46);
      if (g.invuln > 0) g.invuln = Math.max(0, g.invuln - dt);

      /* spawning */
      g.nextSpawnIn -= dx;
      if (g.nextSpawnIn <= 0) spawnObstacle();

      /* move world */
      var i, o;
      for (i = g.obstacles.length - 1; i >= 0; i--) { o = g.obstacles[i]; o.x -= dx; if (o.x + o.w < -60) g.obstacles.splice(i, 1); }
      for (i = g.pickups.length - 1; i >= 0; i--) { var p = g.pickups[i]; p.x -= dx; if (p.x < -40) g.pickups.splice(i, 1); }

      /* player physics */
      var pl = g.player;
      var centerX = pl.x + pl.w / 2;
      var hasGround = groundAt(centerX);
      if (!pl.grounded || !hasGround) {
        pl.vy += CONST.GRAVITY * dt;
        pl.y += pl.vy * dt;
        if (hasGround && pl.y >= CONST.GROUND_Y - CONST.PLAYER_H && pl.vy >= 0) {
          pl.y = CONST.GROUND_Y - CONST.PLAYER_H; pl.vy = 0;
          if (!pl.grounded) emit('land', {});
          pl.grounded = true; pl.falling = false;
        } else {
          pl.grounded = false;
          pl.falling = !hasGround && pl.y > CONST.GROUND_Y - CONST.PLAYER_H + 4;
        }
      }
      /* dropped into a gap: below trail level with no ground beneath */
      if ((!hasGround && pl.y > CONST.GROUND_Y - CONST.PLAYER_H + 40) || pl.y > CONST.H + 30) { hit('fall'); if (g.state !== 'running') return; }

      /* collisions */
      var box = playerBox();
      for (i = 0; i < g.obstacles.length; i++) {
        o = g.obstacles[i];
        if (o.type === 'gap') continue;
        if (aabb(box, o)) { hit('hit'); if (g.state !== 'running') return; box = playerBox(); }
      }
      for (i = 0; i < g.pickups.length; i++) {
        var pk = g.pickups[i];
        if (!pk.taken && aabb(box, pk)) {
          pk.taken = true; g.stamps += 1;
          g.score = Math.floor(g.distance) + g.stamps * CONST.STAMP_POINTS;
          emit('stamp', { stamps: g.stamps, x: pk.x, y: pk.y });
        }
      }
      g.pickups = g.pickups.filter(function (p2) { return !p2.taken; });
    };
    return g;
  }

  /* ================= Rendering ================= */
  var SKIES = [
    { top: '#2A1E33', mid: '#5C3049', low: '#C95F3B', sun: '#E9A13B', ridgeFar: 'rgba(237,233,225,.20)', ridgeNear: 'rgba(237,233,225,.34)', ink: '#EDE9E1' },
    { top: '#3D5A80', mid: '#7FA8C9', low: '#E8C9A0', sun: '#F4D58D', ridgeFar: 'rgba(23,24,26,.18)', ridgeNear: 'rgba(23,24,26,.30)', ink: '#17181A' },
    { top: '#241B3A', mid: '#6E3B5E', low: '#E8734A', sun: '#F0936B', ridgeFar: 'rgba(237,233,225,.18)', ridgeNear: 'rgba(237,233,225,.32)', ink: '#EDE9E1' },
    { top: '#0B0C0E', mid: '#141A2E', low: '#2E3A5C', sun: '#EDE9E1', ridgeFar: 'rgba(237,233,225,.16)', ridgeNear: 'rgba(237,233,225,.28)', ink: '#EDE9E1' }
  ];
  function lerp(a, b, t) { return a + (b - a) * t; }
  function hexRgb(h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }
  function mixHex(h1, h2, t) {
    var a = hexRgb(h1), b = hexRgb(h2);
    return 'rgb(' + Math.round(lerp(a[0], b[0], t)) + ',' + Math.round(lerp(a[1], b[1], t)) + ',' + Math.round(lerp(a[2], b[2], t)) + ')';
  }
  function skyFor(level, frac) {
    var i = (level - 1) % SKIES.length, j = level % SKIES.length;
    var a = SKIES[i], b = SKIES[j];
    return { top: mixHex(a.top, b.top, frac), mid: mixHex(a.mid, b.mid, frac), low: mixHex(a.low, b.low, frac), sun: mixHex(a.sun, b.sun, frac), ridgeFar: a.ridgeFar, ridgeNear: a.ridgeNear, ink: a.ink };
  }
  function ridge(ctx, offset, baseY, amp, color, seed) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(-10, CONST.H);
    var x;
    for (x = -10; x <= CONST.W + 10; x += 24) {
      var y = baseY - Math.abs(Math.sin((x + offset) * 0.008 + seed)) * amp - Math.sin((x + offset) * 0.021 + seed * 2) * amp * 0.3;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(CONST.W + 10, CONST.H);
    ctx.closePath(); ctx.fill();
  }
  function drawExplorer(ctx, g, ink) {
    var p = g.player;
    var duck = p.ducking && p.grounded;
    var h = duck ? CONST.DUCK_H : CONST.PLAYER_H;
    var top = p.y + (CONST.PLAYER_H - h);
    var x = p.x;
    if (g.invuln > 0 && Math.floor(g.time * 14) % 2 === 0) ctx.globalAlpha = 0.35;
    var legSwing = p.grounded && !duck ? Math.sin(g.runPhase * 6) * 7 : 0;
    /* legs (baggy jeans) */
    ctx.fillStyle = '#4A6FA5';
    if (duck) {
      ctx.fillRect(x + 3, top + h - 12, 12, 12); ctx.fillRect(x + 19, top + h - 12, 12, 12);
    } else if (!p.grounded) {
      ctx.fillRect(x + 4, top + h - 16, 11, 14); ctx.fillRect(x + 20, top + h - 11, 11, 9);
    } else {
      ctx.fillRect(x + 5 + legSwing * 0.4, top + h - 18, 11, 16);
      ctx.fillRect(x + 19 - legSwing * 0.4, top + h - 18, 11, 16);
    }
    /* sneakers */
    ctx.fillStyle = '#F4F1EA';
    ctx.fillRect(x + 3 + (p.grounded && !duck ? legSwing * 0.4 : 0), top + h - 4, 14, 4);
    ctx.fillRect(x + 18 - (p.grounded && !duck ? legSwing * 0.4 : 0), top + h - 4, 14, 4);
    /* olive jacket torso + white shirt */
    var torsoY = top + (duck ? 10 : 16), torsoH = duck ? 12 : 20;
    ctx.fillStyle = '#7A8B4F'; ctx.fillRect(x + 2, torsoY, 30, torsoH);
    ctx.fillStyle = '#F4F1EA'; ctx.fillRect(x + 13, torsoY + 2, 9, torsoH - 3);
    ctx.fillStyle = '#5F7038'; ctx.fillRect(x + 2, torsoY, 30, 4);
    /* backpack */
    ctx.fillStyle = '#C4532A'; ctx.fillRect(x - 4, torsoY + 2, 7, torsoH - 4);
    /* head: skin, wavy hair, beard */
    ctx.fillStyle = '#C98E5F'; ctx.fillRect(x + 8, top, 18, duck ? 12 : 16);
    ctx.fillStyle = '#3A2A20';
    ctx.fillRect(x + 6, top - 3, 22, 7); ctx.fillRect(x + 6, top + 3, 5, 5); ctx.fillRect(x + 23, top + 3, 5, 5);
    if (!duck) ctx.fillRect(x + 10, top + 12, 14, 4); /* beard */
    ctx.fillStyle = ink; ctx.fillRect(x + 20, top + 7, 3, 3); /* eye */
    ctx.globalAlpha = 1;
  }
  function draw(ctx, g, opts) {
    opts = opts || {};
    var reduced = !!opts.reduced;
    var frac = ((g.distance % CONST.LEVEL_METERS) / CONST.LEVEL_METERS);
    var sky = skyFor(g.level, reduced ? 0 : frac);
    var grad = ctx.createLinearGradient(0, 0, 0, CONST.H);
    grad.addColorStop(0, sky.top); grad.addColorStop(0.55, sky.mid); grad.addColorStop(1, sky.low);
    ctx.fillStyle = grad; ctx.fillRect(0, 0, CONST.W, CONST.H);
    /* ember sun + compass ring */
    ctx.fillStyle = sky.sun;
    ctx.beginPath(); ctx.arc(790, 74, 26, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = sky.ink; ctx.globalAlpha = 0.5; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(790, 74, 44, 0, Math.PI * 2); ctx.stroke();
    var rot = reduced ? 0.4 : g.time * 0.05;
    ctx.beginPath();
    ctx.moveTo(790 + Math.cos(rot) * 44, 74 + Math.sin(rot) * 44);
    ctx.lineTo(790 - Math.cos(rot) * 44, 74 - Math.sin(rot) * 44);
    ctx.moveTo(790 + Math.cos(rot + Math.PI / 2) * 44, 74 + Math.sin(rot + Math.PI / 2) * 44);
    ctx.lineTo(790 - Math.cos(rot + Math.PI / 2) * 44, 74 - Math.sin(rot + Math.PI / 2) * 44);
    ctx.stroke(); ctx.globalAlpha = 1;
    /* parallax ridges */
    var off = reduced ? 0 : g.distancePx;
    ridge(ctx, off * 0.18, 252, 62, sky.ridgeFar, 1.7);
    ridge(ctx, off * 0.42, 282, 44, sky.ridgeNear, 4.2);
    /* terrain: ink line with hatch, broken at gaps */
    var gaps = g.obstacles.filter(function (o) { return o.type === 'gap'; });
    ctx.strokeStyle = sky.ink; ctx.lineWidth = 2.4;
    var segments = [[0, CONST.W]];
    gaps.forEach(function (gp) {
      var next = [];
      segments.forEach(function (s) {
        if (gp.x > s[0]) next.push([s[0], Math.min(s[1], gp.x)]);
        if (gp.x + gp.w < s[1]) next.push([Math.max(s[0], gp.x + gp.w), s[1]]);
      });
      segments = next;
    });
    segments.forEach(function (s) {
      ctx.beginPath(); ctx.moveTo(s[0], CONST.GROUND_Y); ctx.lineTo(s[1], CONST.GROUND_Y); ctx.stroke();
      ctx.lineWidth = 1.2;
      var hx = s[0] + ((-(off % 46)) + 46) % 46;
      ctx.beginPath();
      for (var x = hx; x < s[1]; x += 46) { ctx.moveTo(x, CONST.GROUND_Y + 4); ctx.lineTo(x - 7, CONST.GROUND_Y + 13); }
      ctx.stroke(); ctx.lineWidth = 2.4;
    });
    /* gap cliffs */
    gaps.forEach(function (gp) {
      ctx.strokeStyle = sky.ink; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(gp.x, CONST.GROUND_Y); ctx.lineTo(gp.x - 4, CONST.GROUND_Y + 34); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(gp.x + gp.w, CONST.GROUND_Y); ctx.lineTo(gp.x + gp.w + 4, CONST.GROUND_Y + 34); ctx.stroke();
    });
    /* obstacles */
    g.obstacles.forEach(function (o) {
      if (o.type === 'rock') {
        ctx.fillStyle = sky.ink;
        ctx.beginPath();
        ctx.moveTo(o.x, CONST.GROUND_Y); ctx.lineTo(o.x + o.w * 0.25, o.y + 4); ctx.lineTo(o.x + o.w * 0.55, o.y); ctx.lineTo(o.x + o.w * 0.85, o.y + 8); ctx.lineTo(o.x + o.w, CONST.GROUND_Y);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#E8734A'; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(o.x + o.w * 0.3, o.y + 8); ctx.lineTo(o.x + o.w * 0.5, o.y + 16); ctx.stroke();
      } else if (o.type === 'branch') {
        ctx.strokeStyle = sky.ink; ctx.lineWidth = 5; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(o.x - 6, o.y + 6); ctx.quadraticCurveTo(o.x + o.w / 2, o.y + 20, o.x + o.w + 6, o.y + 4); ctx.stroke();
        ctx.fillStyle = '#7A8B4F';
        for (var i = 0; i < 5; i++) {
          var lx = o.x + 8 + i * (o.w - 12) / 4;
          ctx.beginPath(); ctx.ellipse(lx, o.y + 16 + (i % 2) * 7, 9, 5, 0.5, 0, Math.PI * 2); ctx.fill();
        }
        ctx.lineCap = 'butt';
      }
    });
    /* stamps */
    g.pickups.forEach(function (p) {
      var bob = reduced ? 0 : Math.sin(g.time * 4 + p.x * 0.02) * 2;
      ctx.fillStyle = '#E9A13B';
      ctx.beginPath(); ctx.arc(p.x + 11, p.y + 11 + bob, 10, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#C4532A'; ctx.lineWidth = 1.6; ctx.stroke();
      ctx.fillStyle = '#7A3A12';
      ctx.beginPath();
      var cx = p.x + 11, cy = p.y + 11 + bob;
      for (var i = 0; i < 5; i++) {
        var a = -Math.PI / 2 + i * (Math.PI * 2 / 5);
        var a2 = a + Math.PI / 5;
        ctx.lineTo(cx + Math.cos(a) * 6, cy + Math.sin(a) * 6);
        ctx.lineTo(cx + Math.cos(a2) * 2.6, cy + Math.sin(a2) * 2.6);
      }
      ctx.closePath(); ctx.fill();
    });
    drawExplorer(ctx, g, sky.ink);
  }

  window.AtlasRunner = { createGame: createGame, aabb: aabb, CONST: CONST, ZONE_KEYS: ZONE_KEYS, loadBest: loadBest, saveBest: saveBest, speedForLevel: speedForLevel, levelForDistance: levelForDistance, zoneIndexForLevel: zoneIndexForLevel, draw: draw };
})();

/* ================= UI wiring ================= */
(function () {
  'use strict';
  var canvas = document.getElementById('gameCanvas');
  if (!canvas || !window.AtlasRunner) return;
  var ctx = canvas.getContext('2d');
  var T = window.AtlasI18n ? window.AtlasI18n.t : function (k) { return k; };
  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var els = {
    score: document.getElementById('hudScore'), distance: document.getElementById('hudDistance'),
    stamps: document.getElementById('hudStamps'), lives: document.getElementById('hudLives'),
    level: document.getElementById('hudLevel'), zone: document.getElementById('hudZone'),
    best: document.getElementById('hudBest'), banner: document.getElementById('zoneBanner'),
    start: document.getElementById('overlayStart'), pause: document.getElementById('overlayPause'),
    over: document.getElementById('overlayOver'), finalScore: document.getElementById('finalScore'),
    finalDistance: document.getElementById('finalDistance'), finalStamps: document.getElementById('finalStamps'),
    newBest: document.getElementById('newBest'), live: document.getElementById('liveRegion'),
    sound: document.getElementById('soundToggle'), pauseBtn: document.getElementById('pauseBtn')
  };

  /* sound: tiny WebAudio blips, created on first user interaction */
  var soundOn = true;
  try { soundOn = localStorage.getItem('atlas-runner-sound') !== 'off'; } catch (e) {}
  var audioCtx = null;
  function ensureAudio() {
    if (!soundOn) return null;
    if (!audioCtx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      audioCtx = new AC();
    }
    if (audioCtx.state === 'suspended') audioCtx.resume();
    return audioCtx;
  }
  function blip(freqA, freqB, dur, type, gain) {
    var ac = ensureAudio(); if (!ac) return;
    var o = ac.createOscillator(), gn = ac.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freqA, ac.currentTime);
    o.frequency.exponentialRampToValueAtTime(Math.max(30, freqB), ac.currentTime + dur);
    gn.gain.setValueAtTime(gain || 0.08, ac.currentTime);
    gn.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
    o.connect(gn); gn.connect(ac.destination);
    o.start(); o.stop(ac.currentTime + dur + 0.02);
  }
  function syncSoundBtn() {
    if (!els.sound) return;
    els.sound.setAttribute('aria-pressed', soundOn ? 'true' : 'false');
    els.sound.textContent = T(soundOn ? 'btn.soundOn' : 'btn.soundOff');
  }
  if (els.sound) els.sound.addEventListener('click', function () {
    soundOn = !soundOn;
    try { localStorage.setItem('atlas-runner-sound', soundOn ? 'on' : 'off'); } catch (e) {}
    syncSoundBtn();
    if (soundOn) blip(660, 880, 0.12, 'sine', 0.06);
  });

  function announce(key, vars) { if (els.live) els.live.textContent = T(key, vars); }
  var bannerTimer = null;
  function showBanner(text) {
    if (!els.banner) return;
    els.banner.textContent = text;
    els.banner.hidden = false;
    if (bannerTimer) clearTimeout(bannerTimer);
    bannerTimer = setTimeout(function () { els.banner.hidden = true; }, 2200);
  }
  function zoneName() { return T(window.AtlasRunner.ZONE_KEYS[game.zoneIndex]); }
  function syncHUD() {
    els.score.textContent = String(game.score);
    els.distance.textContent = T('hud.meters', { n: Math.floor(game.distance) });
    els.stamps.textContent = String(game.stamps);
    els.lives.textContent = game.lives > 0 ? new Array(game.lives + 1).join('♥') : '—';
    els.level.textContent = String(game.level);
    els.zone.textContent = zoneName();
    els.best.textContent = String(Math.max(game.best, game.score));
  }
  function syncOverlays() {
    els.start.hidden = game.state !== 'ready';
    els.pause.hidden = game.state !== 'paused';
    els.over.hidden = game.state !== 'gameover';
    if (els.pauseBtn) els.pauseBtn.textContent = T(game.state === 'paused' ? 'btn.resume' : 'btn.pause');
  }

  var game = window.AtlasRunner.createGame({
    onEvent: function (type, data) {
      if (type === 'jump') blip(500, 780, 0.14, 'sine', 0.07);
      else if (type === 'stamp') { blip(880, 880, 0.08, 'sine', 0.07); setTimeout(function () { blip(1318, 1318, 0.12, 'sine', 0.06); }, 60); announce('ann.stamp', { n: data.stamps }); }
      else if (type === 'hit') { blip(180, 70, 0.22, 'sawtooth', 0.09); announce('ann.hit', { n: data.lives }); }
      else if (type === 'fall') { blip(320, 60, 0.3, 'triangle', 0.09); announce('ann.fall', { n: data.lives }); }
      else if (type === 'level') {
        blip(523, 523, 0.1, 'sine', 0.06); setTimeout(function () { blip(784, 784, 0.16, 'sine', 0.06); }, 90);
        showBanner(T('overlay.levelUp', { n: data.level }) + ' · ' + T('overlay.zoneBanner', { zone: zoneName() }));
        announce('ann.level', { n: data.level, zone: zoneName() });
      }
      else if (type === 'start') { announce('ann.start'); }
      else if (type === 'gameover') {
        blip(392, 196, 0.4, 'triangle', 0.08);
        els.finalScore.textContent = String(data.score);
        els.finalDistance.textContent = T('hud.meters', { n: data.distance });
        els.finalStamps.textContent = String(data.stamps);
        els.newBest.hidden = !data.newBest;
        announce('ann.over', { score: data.score });
      }
      syncHUD(); syncOverlays();
    }
  });

  /* fixed-timestep loop with render interpolation-free draw */
  var last = null, acc = 0, rafId = null;
  function frame(ts) {
    rafId = requestAnimationFrame(frame);
    if (last === null) last = ts;
    var dt = Math.min(0.1, (ts - last) / 1000);
    last = ts;
    if (game.state === 'running') {
      acc += dt;
      var tick = window.AtlasRunner.CONST.TICK;
      var guard = 0;
      while (acc >= tick && guard < 40) { game.step(tick); acc -= tick; guard++; }
      syncHUD();
    }
    window.AtlasRunner.draw(ctx, game, { reduced: reduced });
  }
  function sizeCanvas() {
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    var w = window.AtlasRunner.CONST.W, h = window.AtlasRunner.CONST.H;
    canvas.width = w * dpr; canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  sizeCanvas();
  window.addEventListener('resize', sizeCanvas);
  rafId = requestAnimationFrame(frame);
  document.addEventListener('visibilitychange', function () {
    if (document.hidden && game.state === 'running') { game.pause(); syncOverlays(); }
  });

  /* input */
  function pressJump() {
    ensureAudio();
    if (game.state === 'ready') { game.start(); }
    else if (game.state === 'gameover') { game.restart(); }
    else if (game.state === 'paused') { game.resume(); }
    else game.jump();
    syncHUD(); syncOverlays();
  }
  document.addEventListener('keydown', function (e) {
    var tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
    if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') { e.preventDefault(); if (!e.repeat) pressJump(); }
    else if (e.code === 'ArrowDown' || e.code === 'KeyS') { e.preventDefault(); game.setDuck(true); }
    else if (e.code === 'KeyP' || e.code === 'Escape') { game.togglePause(); syncOverlays(); }
    else if (e.code === 'Enter' && (game.state === 'ready' || game.state === 'gameover')) { pressJump(); }
  });
  document.addEventListener('keyup', function (e) {
    if (e.code === 'ArrowDown' || e.code === 'KeyS') game.setDuck(false);
  });
  var touchY = null;
  canvas.addEventListener('touchstart', function (e) { touchY = e.touches[0].clientY; }, { passive: true });
  canvas.addEventListener('touchmove', function (e) {
    if (touchY === null) return;
    var dy = e.touches[0].clientY - touchY;
    if (dy > 36) { game.setDuck(true); }
    e.preventDefault();
  }, { passive: false });
  canvas.addEventListener('touchend', function (e) {
    if (touchY === null) return;
    var dy = (e.changedTouches[0].clientY - touchY);
    touchY = null;
    if (dy > 36) { setTimeout(function () { game.setDuck(false); }, 320); }
    else pressJump();
  });
  canvas.addEventListener('mousedown', function () { pressJump(); });

  var jumpBtn = document.getElementById('jumpBtn'), duckBtn = document.getElementById('duckBtn');
  if (jumpBtn) jumpBtn.addEventListener('click', pressJump);
  if (duckBtn) {
    duckBtn.addEventListener('pointerdown', function (e) { e.preventDefault(); ensureAudio(); game.setDuck(true); });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (ev) { duckBtn.addEventListener(ev, function () { game.setDuck(false); }); });
  }
  if (els.pauseBtn) els.pauseBtn.addEventListener('click', function () { game.togglePause(); syncOverlays(); });
  var startBtn = document.getElementById('startBtn'), resumeBtn = document.getElementById('resumeBtn'), restartBtn = document.getElementById('restartBtn');
  if (startBtn) startBtn.addEventListener('click', pressJump);
  if (resumeBtn) resumeBtn.addEventListener('click', function () { game.resume(); syncOverlays(); });
  if (restartBtn) restartBtn.addEventListener('click', function () { game.restart(); syncHUD(); syncOverlays(); });

  document.addEventListener('atlas:langchange', function () { syncHUD(); syncOverlays(); syncSoundBtn(); });
  syncSoundBtn(); syncHUD(); syncOverlays();
  window.AtlasRunner.game = game; /* exposed for QA/tests */
})();
