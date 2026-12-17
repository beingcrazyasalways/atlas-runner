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
var DICT = {"en": {"meta.title": "The Trail Run · Atlas Runner — Workshop No. 10 | The Builder's Atlas", "meta.description": "Atlas Runner — a browser endless-runner game by Suryansh Thakur. Jump rocks, duck branches, leap gaps and collect stamps across the Builder's Atlas. Built with vanilla Canvas and JavaScript.", "meta.ogTitle": "The Trail Run · Atlas Runner", "meta.ogDescription": "A playable endless-runner across the Builder's Atlas: jump, duck, collect stamps, chase the high score. Vanilla Canvas + JavaScript.", "meta.twTitle": "The Trail Run · Atlas Runner", "meta.twDescription": "A playable endless-runner across the Builder's Atlas: jump, duck, collect stamps, chase the high score. Vanilla Canvas + JavaScript.", "meta.ogLocale": "en_US", "common.langEnAria": "Switch language to English", "common.langJaAria": "Switch language to Japanese", "common.language": "Language", "common.theme": "Theme", "common.themeToDark": "Switch to dark theme", "common.themeToLight": "Switch to light theme", "common.themeState": "Theme: {cur}. Activate to switch theme.", "skip": "Skip to main content", "strip.text": "Workshop No. 10 — a Suryansh Thakur build · Part of The Builder's Atlas", "strip.back": "← Back to the Atlas", "strip.brandAria": "Back to The Builder's Atlas portfolio", "brand.workshop": "The Trail Run · Workshop No. 10", "brand.sub": "Atlas Runner — endless-runner game", "demo.pill": "Playable game · browser only", "masthead.aria": "Workshop introduction", "masthead.eyebrow": "Workshop No. 10 · The Builder's Atlas · Game Development", "masthead.title": "The Trail Run", "masthead.sub": "Game development was my B.Tech interdisciplinary minor — this is that training, playable. Guide a little explorer across the Atlas: jump the rocks, duck the branches, leap the gaps and collect stamps as the trail speeds up. Every 500 metres you enter the next Atlas zone.", "masthead.honest": "Built with vanilla Canvas and JavaScript — a browser game demonstrating game-dev fundamentals: a fixed-timestep game loop, gravity physics, AABB collision, a state machine and procedural spawning. Runs entirely on your device; your best score is saved locally.", "stage.aria": "Atlas Runner game stage", "hud.score": "Score", "hud.distance": "Distance", "hud.stamps": "Stamps", "hud.lives": "Lives", "hud.level": "Level", "hud.best": "Best", "hud.zone": "Zone", "hud.meters": "{n} m", "overlay.startTitle": "Atlas Runner", "overlay.startBody": "Run the Atlas trail. Jump rocks and gaps, duck under branches, and collect stamps for bonus points. You have 3 hearts — the trail gets faster every level.", "overlay.how1": "Jump — Space, ↑, tap, or the Jump button", "overlay.how2": "Duck — ↓, swipe down, or the Duck button", "overlay.how3": "Pause — P or the Pause button", "overlay.startBtn": "▶ Start running", "overlay.paused": "Paused", "overlay.pausedBody": "The trail waits for you.", "overlay.resume": "▶ Resume", "overlay.overTitle": "Trail's end", "overlay.overBody": "The explorer rests. The Atlas remembers your run.", "overlay.finalScore": "Final score", "overlay.finalDistance": "Distance", "overlay.finalStamps": "Stamps collected", "overlay.newBest": "New best score!", "overlay.restart": "↻ Run again", "overlay.zoneBanner": "Now entering {zone}", "overlay.levelUp": "Level {n}", "btn.jump": "Jump", "btn.duck": "Duck", "btn.pause": "Pause", "btn.resume": "Resume", "btn.soundOn": "Sound: on", "btn.soundOff": "Sound: off", "btn.start": "Start", "btn.restart": "Restart", "canvas.aria": "Atlas Runner game canvas. Use Space or Arrow Up to jump, Arrow Down to duck, P to pause. On touch screens, tap to jump and swipe down to duck.", "ann.hit": "Ouch — obstacle hit. {n} hearts left.", "ann.fall": "Into the gap! {n} hearts left.", "ann.stamp": "Stamp collected. {n} stamps.", "ann.level": "Level {n}. Now entering {zone}.", "ann.over": "Game over. Final score {score}.", "ann.start": "Run started. Good luck, explorer.", "z1": "Basecamp", "z2": "Story Ridge", "z3": "The Workshops", "z4": "Route Log", "z5": "Trophy Shelf", "z6": "Toolbelt", "z7": "The Library", "z8": "Inspection Post", "howto.aria": "How to play", "howto.title": "How to play", "howto.body": "You run automatically — your job is timing. <strong>Rocks</strong> and <strong>gaps</strong> need a jump; <strong>low branches</strong> need a duck. <strong>Stamps</strong> are worth 50 points each and often float where a jump will reach them. Hitting an obstacle costs a heart and grants a moment of invulnerability; falling into a gap costs a heart and puts you back on the trail. Speed and obstacle density rise with every level (each 500 m), and the sky shifts as you cross the Atlas zones. Lose all 3 hearts and the run ends — your best score is kept on this device.", "tech.aria": "Game development fundamentals in this build", "tech.title": "Under the hood — game-dev fundamentals", "tech.b1": "<strong>Game loop:</strong> requestAnimationFrame with a fixed-timestep update (120 Hz logic, interpolated render), so physics feel identical on 60 Hz and 144 Hz screens.", "tech.b2": "<strong>Physics:</strong> gravity, jump velocity and ground collision integrated per tick; ducking shrinks the hitbox; gaps remove the ground beneath you.", "tech.b3": "<strong>Collision:</strong> axis-aligned bounding boxes (AABB) for obstacles and pickups, with a short invulnerability window after each hit.", "tech.b4": "<strong>State machine:</strong> ready → running → paused → game over, with level-ups driven by distance milestones.", "tech.b5": "<strong>Procedural spawning:</strong> obstacle patterns and stamp arcs are generated with fairness rules (minimum gaps scaled to speed), so every run is different but always survivable.", "tech.b6": "<strong>Rendering:</strong> layered parallax (sky, compass ring, mountain ridges, ink-line terrain) drawn each frame on Canvas; the explorer is a hand-coded blocky sprite with a run cycle.", "tech.note": "My degree minor covered game development with Unity, Blender and Maya; this workshop rebuilds those same fundamentals — loop, physics, collision, state, spawning — in plain browser JavaScript so anyone can play it instantly.", "credits.aria": "Credits and build notes", "credits.title": "Credits & build notes", "credits.body": "An honest note on how this game was made: <strong>Atlas Runner is built with HTML5 Canvas and JavaScript — not Unity, Blender or Maya.</strong> That is deliberate. A browser build runs instantly for anyone, with no downloads or installs, and it proves the same game-development fundamentals I trained in during my B.Tech Game Development minor (Unity, Blender, Maya): the game loop, physics, collision, state machines and procedural generation. The engine changed; the craft didn't.", "credits.cta": "Want a specialised game or app built in Unity? Just ask Suryansh.", "credits.ctaBtn": "Email Suryansh", "credits.line": "Design, code & art: Suryansh Thakur · Workshop No. 10 of The Builder's Atlas · No downloads, no trackers — your best score stays on your device.", "footer.main": "Built by Suryansh Thakur — a playable browser game, runs entirely on your device. Part of The Builder's Atlas.", "footer.portfolio": "Portfolio — The Builder's Atlas", "footer.github": "GitHub repository", "footer.paletteAria": "Palette: Ink Black #0B0C0E, Bone #EDE9E1, Dawn Coral #E8734A (dark) / #C4532A (light)", "pal.bg": "Ink Black #0B0C0E / Paper #FAF8F3", "pal.text": "Bone #EDE9E1 / Ink #17181A", "pal.accent": "Dawn Coral dark #E8734A", "pal.accentText": "Dawn Coral light #C4532A", "pal.note": "Dawn Coral · Midnight / Daylight Atlas"}, "ja": {"meta.title": "トレイルラン · アトラスランナー — ワークショップ No.10 | The Builder's Atlas", "meta.description": "アトラスランナー — スーリヤンシュ・タークル作のブラウザ向けエンドレスランナーゲーム。岩を跳び、枝をくぐり、溝を越えてスタンプを集めよう。Vanilla CanvasとJavaScriptで構築。", "meta.ogTitle": "トレイルラン · アトラスランナー", "meta.ogDescription": "The Builder's Atlasを駆け抜けるエンドレスランナー。ジャンプ、ダック、スタンプ収集、ハイスコアに挑戦。Vanilla Canvas + JavaScript。", "meta.twTitle": "トレイルラン · アトラスランナー", "meta.twDescription": "The Builder's Atlasを駆け抜けるエンドレスランナー。ジャンプ、ダック、スタンプ収集、ハイスコアに挑戦。Vanilla Canvas + JavaScript。", "meta.ogLocale": "ja_JP", "common.langEnAria": "言語を英語に切り替える", "common.langJaAria": "言語を日本語に切り替える", "common.language": "言語", "common.theme": "テーマ", "common.themeToDark": "ダークテーマに切り替える", "common.themeToLight": "ライトテーマに切り替える", "common.themeState": "テーマ：{cur}。テーマを切り替えるには実行してください。", "skip": "メインコンテンツへスキップ", "strip.text": "ワークショップ No.10 — スーリヤンシュ・タークルの作品 · The Builder's Atlasの一部", "strip.back": "← アトラスに戻る", "strip.brandAria": "The Builder's Atlasポートフォリオに戻る", "brand.workshop": "トレイルラン · ワークショップ No.10", "brand.sub": "アトラスランナー — エンドレスランナーゲーム", "demo.pill": "プレイ可能 · ブラウザのみ", "masthead.aria": "ワークショップ紹介", "masthead.eyebrow": "ワークショップ No.10 · The Builder's Atlas · ゲーム開発", "masthead.title": "トレイルラン", "masthead.sub": "ゲーム開発は私のB.Tech副専攻でした — その学びをプレイ可能な形にしたのがこの作品です。小さな探検家を操作し、岩を跳び、枝をくぐり、溝を越えてスタンプを集めましょう。500メートルごとに次のアトラスゾーンへ進みます。", "masthead.honest": "Vanilla CanvasとJavaScriptで構築したブラウザゲームです。ゲームループ、重力物理、AABB衝突判定、ステートマシン、手続き的スポーンといったゲーム開発の基礎を実演しています。すべてお使いのデバイス上で動作し、ベストスコアはローカルに保存されます。", "stage.aria": "アトラスランナーのゲーム画面", "hud.score": "スコア", "hud.distance": "距離", "hud.stamps": "スタンプ", "hud.lives": "ライフ", "hud.level": "レベル", "hud.best": "ベスト", "hud.zone": "ゾーン", "hud.meters": "{n} m", "overlay.startTitle": "アトラスランナー", "overlay.startBody": "アトラスのトレイルを駆け抜けよう。岩と溝はジャンプ、枝はダックで回避し、スタンプでボーナスを獲得。ハートは3つ — レベルごとに速くなります。", "overlay.how1": "ジャンプ — Space、↑、タップ、またはジャンプボタン", "overlay.how2": "ダック — ↓、下スワイプ、またはダックボタン", "overlay.how3": "ポーズ — Pキーまたはポーズボタン", "overlay.startBtn": "▶ スタート", "overlay.paused": "一時停止中", "overlay.pausedBody": "トレイルがあなたを待っています。", "overlay.resume": "▶ 再開", "overlay.overTitle": "トレイルの終わり", "overlay.overBody": "探検家は休息に入ります。アトラスはあなたの記録を覚えています。", "overlay.finalScore": "最終スコア", "overlay.finalDistance": "距離", "overlay.finalStamps": "集めたスタンプ", "overlay.newBest": "ベストスコア更新！", "overlay.restart": "↻ もう一度走る", "overlay.zoneBanner": "{zone}に到着", "overlay.levelUp": "レベル {n}", "btn.jump": "ジャンプ", "btn.duck": "ダック", "btn.pause": "ポーズ", "btn.resume": "再開", "btn.soundOn": "サウンド：オン", "btn.soundOff": "サウンド：オフ", "btn.start": "スタート", "btn.restart": "リスタート", "canvas.aria": "アトラスランナーのゲームキャンバス。Spaceまたは↑でジャンプ、↓でダック、Pでポーズ。タッチ画面ではタップでジャンプ、下スワイプでダック。", "ann.hit": "障害物に当たった。残りハート{n}つ。", "ann.fall": "溝に落ちた！残りハート{n}つ。", "ann.stamp": "スタンプ獲得。合計{n}個。", "ann.level": "レベル{n}。{zone}に到着。", "ann.over": "ゲームオーバー。最終スコア{score}。", "ann.start": "ラン開始。探検家、頑張って。", "z1": "ベースキャンプ", "z2": "ストーリーリッジ", "z3": "ワークショップ", "z4": "ルートログ", "z5": "トロフィーシェルフ", "z6": "ツールベルト", "z7": "ライブラリ", "z8": "インスペクションポスト", "howto.aria": "遊び方", "howto.title": "遊び方", "howto.body": "探検家は自動で走ります — あなたの仕事はタイミングです。<strong>岩</strong>と<strong>溝</strong>はジャンプ、<strong>低い枝</strong>はダックで回避。<strong>スタンプ</strong>は1個50点で、ジャンプで届く位置に浮かんでいることが多いです。障害物に当たるとハートを1つ失い、短い無敵時間が得られます。溝に落ちるとハートを失いトレイルに戻ります。レベル（500mごと）で速度と障害物の密度が上がり、ゾーンを進むにつれて空の色が変わります。ハート3つを失うとラン終了 — ベストスコアはこのデバイスに保存されます。", "tech.aria": "この作品のゲーム開発の基礎", "tech.title": "内部の仕組み — ゲーム開発の基礎", "tech.b1": "<strong>ゲームループ：</strong>requestAnimationFrameと固定タイムステップ更新（120Hzロジック、補間レンダリング）により、60Hzでも144Hzでも同じ物理感覚を実現。", "tech.b2": "<strong>物理：</strong>重力、ジャンプ速度、地面判定を毎ティック計算。ダックで当たり判定が縮み、溝では足場が消えます。", "tech.b3": "<strong>衝突判定：</strong>障害物とアイテムにAABB（軸平行境界ボックス）を使用。ヒット後は短い無敵時間があります。", "tech.b4": "<strong>ステートマシン：</strong>ready → running → paused → game over。レベルアップは距離の節目で発生します。", "tech.b5": "<strong>手続き的スポーン：</strong>障害物パターンとスタンプ配置は公平性ルール（速度に応じた最小間隔）で生成され、毎回違っても必ずクリア可能です。", "tech.b6": "<strong>レンダリング：</strong>空、コンパスリング、山並み、インクラインの地形をレイヤー化したパララックスをCanvasに毎フレーム描画。探検家は手書きコードのブロック状スプライトで、走行アニメーション付きです。", "tech.note": "大学の副専攻ではUnity、Blender、Mayaでゲーム開発を学びました。このワークショップでは、ループ・物理・衝突・状態・スポーンという同じ基礎を、誰でもすぐ遊べるブラウザJavaScriptで再構築しています。", "credits.aria": "クレジットと制作ノート", "credits.title": "クレジットと制作ノート", "credits.body": "このゲームの制作方法について、正直にお伝えします。<strong>アトラスランナーはUnity、Blender、Mayaではなく、HTML5 CanvasとJavaScriptで構築しています。</strong>それは意図的な選択です。ブラウザ版ならダウンロードもインストールも不要で誰でもすぐに遊べますし、B.Techのゲーム開発副専攻（Unity、Blender、Maya）で学んだ基礎 — ゲームループ、物理演算、衝突判定、ステートマシン、手続き的生成 — をそのまま証明できます。エンジンは変わっても、技術は同じです。", "credits.cta": "Unityで本格的なゲームやアプリを作りたいですか？スーリヤンシュにお気軽にご相談ください。", "credits.ctaBtn": "メールで相談する", "credits.line": "デザイン・コード・アート：スーリヤンシュ・タークル · The Builder's Atlas ワークショップ No.10 · ダウンロード不要、トラッカーなし — ベストスコアはあなたのデバイスに保存されます。", "footer.main": "スーリヤンシュ・タークル作 — プレイ可能なブラウザゲーム。すべてお使いのデバイス上で動作します。The Builder's Atlasの一部です。", "footer.portfolio": "ポートフォリオ — The Builder's Atlas", "footer.github": "GitHubリポジトリ", "footer.paletteAria": "パレット：インクブラック #0B0C0E、ボーン #EDE9E1、ドーンコーラル #E8734A（ダーク）/ #C4532A（ライト）", "pal.bg": "インクブラック #0B0C0E / ペーパー #FAF8F3", "pal.text": "ボーン #EDE9E1 / インク #17181A", "pal.accent": "ドーンコーラル ダーク #E8734A", "pal.accentText": "ドーンコーラル ライト #C4532A", "pal.note": "ドーンコーラル · ミッドナイト / デイライト アトラス"}};
var LD_JA = {"ld-app": {"@context": "https://schema.org", "@type": "VideoGame", "name": "アトラスランナー", "applicationCategory": "GameApplication", "operatingSystem": "Web", "inLanguage": "ja", "author": {"@type": "Person", "name": "Suryansh Thakur"}, "description": "The Builder's Atlasを駆け抜けるブラウザ向けエンドレスランナーゲーム。Vanilla CanvasとJavaScriptで構築。", "url": "https://beingcrazyasalways.github.io/atlas-runner/"}};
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
