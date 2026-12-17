/* AtlasI18n runtime — canonical contract for The Builder's Atlas family.
   API: window.AtlasI18n = { lang, t(key, vars), setLang(lang), apply(root?), onChange(fn) }
   Event: document CustomEvent('atlas:langchange', {detail:{lang}})
   Static: data-i18n (textContent), data-i18n-html (trusted dict HTML),
           data-i18n-attr="aria-label:key;placeholder:key;title:key;alt:key",
           data-i18n-meta="key" on <title>/meta (title textContent, meta content).
   Switcher: .lang-switch > .lang-btn[data-lang="en"|"ja"], aria-pressed synced.
   Storage: localStorage 'atlas-lang'. Canonical IDs (severity/status/type) stay English. */
(function(){
"use strict";
var DICT = {"en": {"meta.title": "The Trail Run · Atlas Runner — Workshop No. 10 | The Builder's Atlas", "meta.description": "Atlas Runner — a 3D three-lane endless-runner game by Suryansh Thakur. Switch lanes, jump rocks, slide under barriers and collect stamps across the Builder's Atlas. Built with Three.js and JavaScript.", "meta.ogTitle": "The Trail Run · Atlas Runner", "meta.ogDescription": "A playable 3D endless-runner across the Builder's Atlas: switch lanes, jump, slide, collect stamps, chase the high score. Three.js + JavaScript.", "meta.twTitle": "The Trail Run · Atlas Runner", "meta.twDescription": "A playable 3D endless-runner across the Builder's Atlas: switch lanes, jump, slide, collect stamps, chase the high score. Three.js + JavaScript.", "meta.ogLocale": "en_US", "common.langEnAria": "Switch language to English", "common.langJaAria": "Switch language to Japanese", "common.language": "Language", "common.theme": "Theme", "common.themeToDark": "Switch to dark theme", "common.themeToLight": "Switch to light theme", "common.themeState": "Theme: {cur}. Activate to switch theme.", "skip": "Skip to main content", "strip.text": "Workshop No. 10 — a Suryansh Thakur build · Part of The Builder's Atlas", "strip.back": "← Back to the Atlas", "strip.brandAria": "Back to The Builder's Atlas portfolio", "brand.workshop": "The Trail Run · Workshop No. 10", "brand.sub": "Atlas Runner — 3D endless-runner game", "demo.pill": "Playable game · browser only", "masthead.aria": "Workshop introduction", "masthead.eyebrow": "Workshop No. 10 · The Builder's Atlas · Game Development", "masthead.title": "The Trail Run", "masthead.sub": "Game development was my B.Tech interdisciplinary minor — this is that training, playable. Guide Shiv, my 3D companion, across the Atlas in a three-lane endless runner: switch lanes, jump the rocks, slide under barriers and collect stamps as the trail speeds up. Every 500 metres you enter the next Atlas zone.", "masthead.honest": "Built with Three.js and JavaScript — a real-time 3D browser game demonstrating game-dev fundamentals: a fixed-timestep game loop, lane logic, gravity physics, AABB collision, a state machine, procedural track generation and object pooling. Runs entirely on your device; your best score is saved locally.", "stage.aria": "Atlas Runner game stage", "hud.score": "Score", "hud.distance": "Distance", "hud.stamps": "Stamps", "hud.lives": "Lives", "hud.level": "Level", "hud.best": "Best", "hud.zone": "Zone", "hud.meters": "{n} m", "overlay.startTitle": "Atlas Runner", "overlay.startBody": "Run the Atlas trail in 3D with Shiv. Switch lanes to dodge stone blocks, jump the rocks, slide under barriers, ride ramps onto raised platforms, and collect stamps for bonus points. You have 3 hearts — the trail gets faster every level.", "overlay.how1": "Jump — Space, ↑, swipe up, or the Jump button", "overlay.how2": "Slide — ↓, swipe down, or the Slide button", "overlay.how3": "Pause — P or the Pause button", "overlay.startBtn": "▶ Start running", "overlay.paused": "Paused", "overlay.pausedBody": "The trail waits for you.", "overlay.resume": "▶ Resume", "overlay.overTitle": "Trail's end", "overlay.overBody": "The explorer rests. The Atlas remembers your run.", "overlay.finalScore": "Final score", "overlay.finalDistance": "Distance", "overlay.finalStamps": "Stamps collected", "overlay.newBest": "New best score!", "overlay.restart": "↻ Run again", "overlay.zoneBanner": "Now entering {zone}", "overlay.levelUp": "Level {n}", "btn.jump": "Jump", "btn.duck": "Duck", "btn.pause": "Pause", "btn.resume": "Resume", "btn.soundOn": "Sound & music: on", "btn.soundOff": "Sound & music: off", "btn.start": "Start", "btn.restart": "Restart", "canvas.aria": "Atlas Runner 3D game canvas. Use Left and Right arrows to switch lanes, Space or Arrow Up to jump, Arrow Down to slide, P to pause. On touch screens, swipe to move, jump and slide.", "ann.hit": "Ouch — obstacle hit. {n} hearts left.", "ann.stamp": "Stamp collected. {n} stamps.", "ann.level": "Level {n}. Now entering {zone}.", "ann.over": "Game over. Final score {score}.", "ann.start": "Run started. Good luck, Shiv.", "z1": "Basecamp", "z2": "Story Ridge", "z3": "The Workshops", "z4": "Route Log", "z5": "Trophy Shelf", "z6": "Toolbelt", "z7": "The Library", "z8": "Inspection Post", "howto.aria": "How to play", "howto.title": "How to play", "howto.body": "Shiv runs automatically across three lanes — your job is steering and timing. <strong>Stone blocks</strong> fill a whole lane: switch lanes to dodge them. <strong>Rocks</strong> need a jump; <strong>overhead barriers</strong> need a slide (a high jump can clear them too). <strong>Ramps</strong> launch Shiv onto raised platform stretches with stamp arcs — the platform is always traversable and drops back to the trail. <strong>Stamps</strong> are worth 50 points each. Hitting an obstacle costs a heart, slows Shiv briefly and grants a moment of invulnerability. Speed and obstacle density rise with every level (each 500 m), the bright mountain sky cycles dawn → day → golden dusk → starry night, and a light generative adventure loop grows with your speed. Lose all 3 hearts and the run ends — your best score is kept on this device.", "tech.aria": "Game development fundamentals in this build", "tech.title": "Under the hood — game-dev fundamentals", "tech.b1": "<strong>Game loop:</strong> requestAnimationFrame with a fixed-timestep update (120 Hz logic, interpolated render), so physics feel identical on 60 Hz and 144 Hz screens.", "tech.b2": "<strong>Physics &amp; lanes:</strong> gravity and jump velocity integrated per tick; lane changes lerp smoothly with body lean; sliding lowers the hitbox and fast-falls from a jump.", "tech.b3": "<strong>Collision:</strong> AABB tests in lane/z space — rocks clear above a jump threshold, barriers clear while sliding, blocks never clear — with a short invulnerability window after each hit.", "tech.b4": "<strong>State machine:</strong> ready → running → paused → game over, with level-ups driven by distance milestones.", "tech.b5": "<strong>Procedural generation:</strong> obstacle rows and stamp arcs spawn with fairness rules (a passable lane always exists; row spacing scales with speed), so every run differs but is always survivable.", "tech.b6": "<strong>3D rendering:</strong> a Three.js scene with a gradient sky dome, layered foggy mountain ranges, clouds, recycled elevated track segments and pooled scenery; Shiv is a code-built 3D model running away from the camera with articulated run, jump, slide and stumble animation.", "tech.note": "My degree minor covered game development with Unity, Blender and Maya; this workshop rebuilds those same fundamentals — loop, physics, collision, state, spawning — in plain browser JavaScript so anyone can play it instantly.", "credits.aria": "Credits and build notes", "credits.title": "Credits & build notes", "credits.body": "An honest note on how this game was made: <strong>Atlas Runner is built with Three.js and JavaScript in the browser — not Unity, Blender or Maya.</strong> That is deliberate. A browser build runs instantly for anyone, with no downloads or installs, and it proves the same game-development fundamentals I trained in during my B.Tech Game Development minor (Unity, Blender, Maya): the game loop, 3D scene and camera work, physics, collision, state machines and procedural generation. The engine changed; the craft didn't.", "credits.cta": "Want a specialised game or app built in Unity? Just ask Suryansh.", "credits.ctaBtn": "Email Suryansh", "credits.line": "Design, code & art: Suryansh Thakur · Workshop No. 10 of The Builder's Atlas · No downloads, no trackers — your best score stays on your device.", "footer.main": "Built by Suryansh Thakur — a playable browser game, runs entirely on your device. Part of The Builder's Atlas.", "footer.portfolio": "Portfolio — The Builder's Atlas", "footer.github": "GitHub repository", "footer.paletteAria": "Palette: Ink Black #0B0C0E, Bone #EDE9E1, Dawn Coral #E8734A (dark) / #C4532A (light)", "pal.bg": "Ink Black #0B0C0E / Paper #FAF8F3", "pal.text": "Bone #EDE9E1 / Ink #17181A", "pal.accent": "Dawn Coral dark #E8734A", "pal.accentText": "Dawn Coral light #C4532A", "pal.note": "Dawn Coral · Midnight / Daylight Atlas", "overlay.how0": "Switch lanes — ← →, swipe, or the ◀ ▶ buttons", "btn.left": "◀ Left", "btn.right": "Right ▶", "btn.slide": "Slide", "webgl.failTitle": "3D unavailable", "webgl.failBody": "This game needs WebGL, which your browser could not provide. Try a recent version of Chrome, Edge, Firefox or Safari — or head back to the Atlas to explore the other workshops.", "overlay.how4": "Ramps launch Shiv onto raised platforms — follow the stamp arcs", "tech.b7": "<strong>Music & elevation:</strong> ramps raise the track into platform stretches using smooth elevation zones in the core logic, while a WebAudio generative loop (pentatonic plucks + soft pads) adds layers as speed rises and ducks when Shiv is hit."}, "ja": {"meta.title": "トレイルラン · アトラスランナー — ワークショップ No.10 | The Builder's Atlas", "meta.description": "アトラスランナー — スーリヤンシュ・タークル作の3D・3レーンエンドレスランナーゲーム。レーンを切り替え、岩を跳び、バリアをスライドでくぐり、スタンプを集めよう。Three.jsとJavaScriptで構築。", "meta.ogTitle": "トレイルラン · アトラスランナー", "meta.ogDescription": "The Builder's Atlasを駆け抜ける3Dエンドレスランナー。レーン切替、ジャンプ、スライド、スタンプ収集、ハイスコアに挑戦。Three.js + JavaScript。", "meta.twTitle": "トレイルラン · アトラスランナー", "meta.twDescription": "The Builder's Atlasを駆け抜ける3Dエンドレスランナー。レーン切替、ジャンプ、スライド、スタンプ収集、ハイスコアに挑戦。Three.js + JavaScript。", "meta.ogLocale": "ja_JP", "common.langEnAria": "言語を英語に切り替える", "common.langJaAria": "言語を日本語に切り替える", "common.language": "言語", "common.theme": "テーマ", "common.themeToDark": "ダークテーマに切り替える", "common.themeToLight": "ライトテーマに切り替える", "common.themeState": "テーマ：{cur}。テーマを切り替えるには実行してください。", "skip": "メインコンテンツへスキップ", "strip.text": "ワークショップ No.10 — スーリヤンシュ・タークルの作品 · The Builder's Atlasの一部", "strip.back": "← アトラスに戻る", "strip.brandAria": "The Builder's Atlasポートフォリオに戻る", "brand.workshop": "トレイルラン · ワークショップ No.10", "brand.sub": "アトラスランナー — 3Dエンドレスランナーゲーム", "demo.pill": "プレイ可能 · ブラウザのみ", "masthead.aria": "ワークショップ紹介", "masthead.eyebrow": "ワークショップ No.10 · The Builder's Atlas · ゲーム開発", "masthead.title": "トレイルラン", "masthead.sub": "ゲーム開発は私のB.Tech副専攻でした — その学びをプレイ可能な形にしたのがこの作品です。3Dコンパニオンのシヴを操作し、3レーンのトレイルでレーンを切り替え、岩を跳び、バリアをスライドでくぐり、スタンプを集めましょう。500メートルごとに次のアトラスゾーンへ進みます。", "masthead.honest": "Three.jsとJavaScriptで構築したリアルタイム3Dブラウザゲームです。固定タイムステップのゲームループ、レーンロジック、重力物理、AABB衝突判定、ステートマシン、手続き的トラック生成、オブジェクトプーリングといったゲーム開発の基礎を実演しています。すべてお使いのデバイス上で動作し、ベストスコアはローカルに保存されます。", "stage.aria": "アトラスランナーのゲーム画面", "hud.score": "スコア", "hud.distance": "距離", "hud.stamps": "スタンプ", "hud.lives": "ライフ", "hud.level": "レベル", "hud.best": "ベスト", "hud.zone": "ゾーン", "hud.meters": "{n} m", "overlay.startTitle": "アトラスランナー", "overlay.startBody": "シヴと一緒に3Dのアトラストレイルを駆け抜けよう。石ブロックはレーン切替で回避、岩はジャンプ、バリアはスライド、ランプで高台へ上がり、スタンプでボーナスを獲得。ハートは3つ — レベルごとに速くなります。", "overlay.how1": "ジャンプ — Space、↑、上スワイプ、またはジャンプボタン", "overlay.how2": "スライド — ↓、下スワイプ、またはスライドボタン", "overlay.how3": "ポーズ — Pキーまたはポーズボタン", "overlay.startBtn": "▶ スタート", "overlay.paused": "一時停止中", "overlay.pausedBody": "トレイルがあなたを待っています。", "overlay.resume": "▶ 再開", "overlay.overTitle": "トレイルの終わり", "overlay.overBody": "探検家は休息に入ります。アトラスはあなたの記録を覚えています。", "overlay.finalScore": "最終スコア", "overlay.finalDistance": "距離", "overlay.finalStamps": "集めたスタンプ", "overlay.newBest": "ベストスコア更新！", "overlay.restart": "↻ もう一度走る", "overlay.zoneBanner": "{zone}に到着", "overlay.levelUp": "レベル {n}", "btn.jump": "ジャンプ", "btn.duck": "ダック", "btn.pause": "ポーズ", "btn.resume": "再開", "btn.soundOn": "サウンド＆音楽：オン", "btn.soundOff": "サウンド＆音楽：オフ", "btn.start": "スタート", "btn.restart": "リスタート", "canvas.aria": "アトラスランナーの3Dゲームキャンバス。← →でレーン切替、Spaceまたは↑でジャンプ、↓でスライド、Pでポーズ。タッチ画面ではスワイプで移動・ジャンプ・スライド。", "ann.hit": "障害物に当たった。残りハート{n}つ。", "ann.stamp": "スタンプ獲得。合計{n}個。", "ann.level": "レベル{n}。{zone}に到着。", "ann.over": "ゲームオーバー。最終スコア{score}。", "ann.start": "ラン開始。シヴ、頑張って。", "z1": "ベースキャンプ", "z2": "ストーリーリッジ", "z3": "ワークショップ", "z4": "ルートログ", "z5": "トロフィーシェルフ", "z6": "ツールベルト", "z7": "ライブラリ", "z8": "インスペクションポスト", "howto.aria": "遊び方", "howto.title": "遊び方", "howto.body": "シヴは3レーンを自動で走ります — あなたの仕事は操作とタイミングです。<strong>石ブロック</strong>はレーン全体を塞ぐので、レーン切替で回避しましょう。<strong>岩</strong>はジャンプ、<strong>頭上のバリア</strong>はスライドでくぐります（高いジャンプでも越えられます）。<strong>ランプ</strong>はシヴをスタンプの弧がある高台へ打ち上げます。高台は必ず進め、最後はトレイルへ戻ります。<strong>スタンプ</strong>は1個50点です。障害物に当たるとハートを1つ失い、短い無敵時間が得られます。レベル（500mごと）で速度と障害物の密度が上がり、明るい山の空は夜明け→昼→黄金の夕暮れ→星空の夜へ移り変わります。軽やかな生成音楽も速度とともに厚みを増します。ハート3つを失うとラン終了 — ベストスコアはこのデバイスに保存されます。", "tech.aria": "この作品のゲーム開発の基礎", "tech.title": "内部の仕組み — ゲーム開発の基礎", "tech.b1": "<strong>ゲームループ：</strong>requestAnimationFrameと固定タイムステップ更新（120Hzロジック、補間レンダリング）により、60Hzでも144Hzでも同じ物理感覚を実現。", "tech.b2": "<strong>物理とレーン：</strong>重力とジャンプ速度を毎ティック計算。レーン切替は体の傾きを伴って滑らかに補間され、スライドで当たり判定が低くなり、ジャンプ中は急降下します。", "tech.b3": "<strong>衝突判定：</strong>レーン/z空間でのAABB判定 — 岩はジャンプの高さで回避、バリアはスライド中で回避、ブロックは回避不可。ヒット後は短い無敵時間があります。", "tech.b4": "<strong>ステートマシン：</strong>ready → running → paused → game over。レベルアップは距離の節目で発生します。", "tech.b5": "<strong>手続き的生成：</strong>障害物の列とスタンプ配置は公平性ルール（常に対処可能なレーンが存在し、列の間隔は速度に応じて拡大）で生成され、毎回違っても必ずクリア可能です。", "tech.b6": "<strong>3Dレンダリング：</strong>グラデーションの空、霧に包まれた層状の山々、雲、リサイクルされる高低差のあるトラック、プール化された景観を持つThree.jsシーン。シヴはカメラから背を向けて走る、関節アニメーション付きのコード生成3Dモデルです。", "tech.note": "大学の副専攻ではUnity、Blender、Mayaでゲーム開発を学びました。このワークショップでは、ループ・物理・衝突・状態・スポーンという同じ基礎を、誰でもすぐ遊べるブラウザJavaScriptで再構築しています。", "credits.aria": "クレジットと制作ノート", "credits.title": "クレジットと制作ノート", "credits.body": "このゲームの制作方法について、正直にお伝えします。<strong>アトラスランナーはUnity、Blender、Mayaではなく、ブラウザ上でThree.jsとJavaScriptで構築しています。</strong>それは意図的な選択です。ブラウザ版ならダウンロードもインストールも不要で誰でもすぐに遊べますし、B.Techのゲーム開発副専攻（Unity、Blender、Maya）で学んだ基礎 — ゲームループ、3Dシーンとカメラワーク、物理演算、衝突判定、ステートマシン、手続き的生成 — をそのまま証明できます。エンジンは変わっても、技術は同じです。", "credits.cta": "Unityで本格的なゲームやアプリを作りたいですか？スーリヤンシュにお気軽にご相談ください。", "credits.ctaBtn": "メールで相談する", "credits.line": "デザイン・コード・アート：スーリヤンシュ・タークル · The Builder's Atlas ワークショップ No.10 · ダウンロード不要、トラッカーなし — ベストスコアはあなたのデバイスに保存されます。", "footer.main": "スーリヤンシュ・タークル作 — プレイ可能なブラウザゲーム。すべてお使いのデバイス上で動作します。The Builder's Atlasの一部です。", "footer.portfolio": "ポートフォリオ — The Builder's Atlas", "footer.github": "GitHubリポジトリ", "footer.paletteAria": "パレット：インクブラック #0B0C0E、ボーン #EDE9E1、ドーンコーラル #E8734A（ダーク）/ #C4532A（ライト）", "pal.bg": "インクブラック #0B0C0E / ペーパー #FAF8F3", "pal.text": "ボーン #EDE9E1 / インク #17181A", "pal.accent": "ドーンコーラル ダーク #E8734A", "pal.accentText": "ドーンコーラル ライト #C4532A", "pal.note": "ドーンコーラル · ミッドナイト / デイライト アトラス", "overlay.how0": "レーン切替 — ← →、スワイプ、または◀ ▶ボタン", "btn.left": "◀ 左", "btn.right": "右 ▶", "btn.slide": "スライド", "webgl.failTitle": "3Dを利用できません", "webgl.failBody": "このゲームにはWebGLが必要ですが、お使いのブラウザでは利用できませんでした。最新版のChrome、Edge、Firefox、Safariでお試しください — またはアトラスに戻って他のワークショップをご覧ください。", "overlay.how4": "ランプで高台へジャンプ — スタンプの弧を追おう", "tech.b7": "<strong>音楽と高低差：</strong>ランプはコアロジックの滑らかな標高ゾーンでトラックを高台へ持ち上げ、WebAudioの生成ループ（五音階のプラック＋柔らかなパッド）は速度とともにレイヤーを増し、ヒット時には音量が下がります。"}};
var LD_JA = {"ld-app": {"@context": "https://schema.org", "@type": "VideoGame", "name": "アトラスランナー", "applicationCategory": "GameApplication", "operatingSystem": "Web", "inLanguage": "ja", "author": {"@type": "Person", "name": "Suryansh Thakur"}, "description": "The Builder's Atlasを駆け抜ける3D・3レーンエンドレスランナーゲーム。Three.jsとJavaScriptで構築。", "url": "https://beingcrazyasalways.github.io/atlas-runner/"}};
var listeners = [];
var ldEn = {};
function resolveLang(){
  try{
    var q = new URLSearchParams(location.search).get('lang');
    if(q==='ja'||q==='en'){ try{localStorage.setItem('atlas-lang',q);}catch(e){} return q; }
    var s = null; try{ s = localStorage.getItem('atlas-lang'); }catch(e){}
    if(s==='ja'||s==='en') return s;
    var nav = (navigator.language||'').toLowerCase();
    if(nav.indexOf('ja')===0) return 'ja';
  }catch(e){}
  return 'en';
}
var lang = document.documentElement.getAttribute('data-lang');
if(lang!=='ja'&&lang!=='en') lang = resolveLang();
function t(key, vars){
  var d = DICT[lang]||{};
  var s = (key in d) ? d[key] : (DICT.en[key]!==undefined ? DICT.en[key] : key);
  if(vars){ s = s.replace(/\{(\w+)\}/g, function(m,n){ return vars[n]!==undefined?String(vars[n]):m; }); }
  return s;
}
function applyAttrs(el){
  var spec = el.getAttribute('data-i18n-attr'); if(!spec) return;
  spec.split(';').forEach(function(pair){
    var i = pair.indexOf(':'); if(i<0) return;
    var attr = pair.slice(0,i).trim(), key = pair.slice(i+1).trim();
    if(attr&&key) el.setAttribute(attr, t(key));
  });
}
function applyMeta(root){
  root.querySelectorAll('[data-i18n-meta]').forEach(function(el){
    var key = el.getAttribute('data-i18n-meta');
    if(el.tagName==='TITLE'){ el.textContent = t(key); }
    else { el.setAttribute('content', t(key)); }
  });
}
function applyJsonLd(){
  Object.keys(LD_JA).forEach(function(id){
    var el = document.getElementById(id); if(!el) return;
    if(!(id in ldEn)) ldEn[id] = el.textContent;
    el.textContent = (lang==='ja') ? JSON.stringify(LD_JA[id]) : ldEn[id];
  });
}
function syncSwitcher(){
  document.querySelectorAll('.lang-btn').forEach(function(b){
    var bl = b.getAttribute('data-lang');
    b.setAttribute('aria-pressed', bl===lang ? 'true' : 'false');
    b.setAttribute('aria-label', t(bl==='ja' ? 'common.langJaAria' : 'common.langEnAria'));
  });
}
function apply(root){
  root = root || document;
  try{
    document.documentElement.setAttribute('lang', lang);
    document.documentElement.setAttribute('data-lang', lang);
    root.querySelectorAll('[data-i18n]').forEach(function(el){ el.textContent = t(el.getAttribute('data-i18n')); });
    root.querySelectorAll('[data-i18n-html]').forEach(function(el){ el.innerHTML = t(el.getAttribute('data-i18n-html')); });
    root.querySelectorAll('[data-i18n-attr]').forEach(applyAttrs);
    applyMeta(root);
    applyJsonLd();
    syncSwitcher();
  }catch(e){ /* never leave page broken: English static HTML remains */ }
}
function captureView(){
  var ae = document.activeElement; var focus = null;
  if(ae && ae !== document.body){
    focus = { id: ae.id || '', field: ae.getAttribute ? ae.getAttribute('data-field') : null,
      ticket: ae.getAttribute ? ae.getAttribute('data-ticket') : null,
      alertId: ae.getAttribute ? ae.getAttribute('data-id') : null,
      variant: ae.getAttribute ? ae.getAttribute('data-variant') : null, cardIndex: null };
    var card = ae.closest ? ae.closest('.channel-card') : null;
    if(card) focus.cardIndex = card.getAttribute('data-index');
    try{ focus.selStart = ae.selectionStart; focus.selEnd = ae.selectionEnd; }catch(e){}
  }
  return { x: window.scrollX || 0, y: window.scrollY || 0, focus: focus };
}
function restoreView(v){
  if(!v) return;
  var f = v.focus;
  if(f){
    var el = null;
    if(f.id) el = document.getElementById(f.id);
    if(!el && f.field && f.cardIndex !== null && f.cardIndex !== undefined){
      var card = document.querySelector('.channel-card[data-index="' + f.cardIndex + '"]');
      if(card) el = card.querySelector('[data-field="' + f.field + '"]');
    }
    if(!el && f.ticket) el = document.querySelector('[data-ticket="' + f.ticket + '"]');
    if(!el && f.alertId) el = document.querySelector('[data-id="' + f.alertId + '"]');
    if(!el && f.variant !== null && f.variant !== undefined) el = document.querySelector('[data-variant="' + f.variant + '"]');
    if(el && document.activeElement !== el){
      try{ el.focus({ preventScroll: true }); }catch(e){ try{ el.focus(); }catch(e2){} }
      try{ if(f.selStart !== undefined && el.setSelectionRange) el.setSelectionRange(f.selStart, f.selEnd); }catch(e){}
    }
  }
  try{ window.scrollTo(v.x, v.y); }catch(e){}
  if(window.requestAnimationFrame) requestAnimationFrame(function(){ try{ window.scrollTo(v.x, v.y); }catch(e){} });
}
function setLang(next){
  if(next!=='ja'&&next!=='en') return;
  var view = captureView();
  lang = next;
  try{ localStorage.setItem('atlas-lang', lang); }catch(e){}
  try{
    var u = new URL(location.href);
    u.searchParams.set('lang', lang);
    history.replaceState(null, '', u.toString());
  }catch(e){}
  apply(document);
  var ev; try{ ev = new CustomEvent('atlas:langchange', {detail:{lang:lang}}); }catch(e){ ev = document.createEvent('CustomEvent'); ev.initCustomEvent('atlas:langchange', true, false, {lang:lang}); }
  document.dispatchEvent(ev);
  var wev; try{ wev = new CustomEvent('atlas:langchange', {detail:{lang:lang}}); }catch(e){ wev = document.createEvent('CustomEvent'); wev.initCustomEvent('atlas:langchange', true, false, {lang:lang}); }
  window.dispatchEvent(wev);
  listeners.slice().forEach(function(fn){ try{ fn(lang); }catch(e){} });
  restoreView(view);
}
function onChange(fn){ if(typeof fn==='function') listeners.push(fn); }
document.addEventListener('click', function(e){
  var b = e.target && e.target.closest ? e.target.closest('.lang-btn') : null;
  if(b) setLang(b.getAttribute('data-lang'));
});
window.AtlasI18n = { get lang(){ return lang; }, t:t, setLang:setLang, apply:apply, onChange:onChange };
apply(document);
})();
