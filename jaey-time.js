/* 재이의 게임 리스트 - 공용 시간 관리 스크립트
 * 모든 게임 HTML의 <head> 안에 이 한 줄을 넣어주세요:
 *   <script src="jaey-time.js"></script>
 *
 * 게임 안에서 해야 할 일은 딱 하나입니다:
 *   스테이지가 끝날 때(클리어/실패 모두) JaeyTime.stageEnd(); 를 호출
 *
 * - 게임을 열면 자동으로 시간이 누적됩니다 (화면이 보일 때만).
 * - 하루 한도(1시간)가 지나면 게임이 바로 꺼지지 않고,
 *   "이번 스테이지가 끝나면 종료돼요" 안내 후 stageEnd() 시점에 종료합니다.
 * - 한도가 이미 찼으면 게임을 열자마자 목록으로 돌려보냅니다.
 */
/* ---------- 화면 색: 일반 모드(흰 바탕) / 다크 모드 (2026-12-01) ----------
 * 목록에서 고른 모드를 모든 게임이 따라요(이 기기에 기억). 처음엔 일반 모드.
 * 삼성 인터넷 등은 휴대폰이 어두운 모드면 페이지 색을 강제로 어둡게 바꿔요. 일반 모드인데 그런 브라우저면
 * 바뀐 색을 한 번 더 뒤집어 흰 바탕으로 되돌려요(색 되돌리기). 자동으로 판단하고, 목록의 작은 버튼으로 직접 켜고 끌 수도 있어요. */
(function () {
  var MKEY = 'jaey_theme', FKEY = 'jaey_theme_fix', d = document, root = d.documentElement;
  function get(k, v) { try { return localStorage.getItem(k) || v; } catch (e) { return v; } }
  function set(k, v) { try { localStorage.setItem(k, v); } catch (e) { } }
  var css = d.createElement('style');
  css.textContent = 'html.jaey-unforce{filter:invert(1) hue-rotate(180deg)!important;background:#fff}' +
    'html.jaey-unforce img,html.jaey-unforce video,html.jaey-unforce canvas,html.jaey-unforce picture,html.jaey-unforce .emoji,html.jaey-unforce [data-keep-color]{filter:invert(1) hue-rotate(180deg)!important}';
  (d.head || root).appendChild(css);
  function forcedDark() {
    var dark = false; try { dark = window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches; } catch (e) { }
    return dark && /SamsungBrowser/i.test(navigator.userAgent || '');
  }
  function meta(v) {
    var m = d.querySelector('meta[name="color-scheme"]');
    if (!m) { m = d.createElement('meta'); m.name = 'color-scheme'; (d.head || root).appendChild(m); }
    m.content = v;
  }
  function apply() {
    var mode = get(MKEY, 'light'), fix = get(FKEY, 'auto');
    root.setAttribute('data-jaey-mode', mode);
    root.style.colorScheme = mode === 'dark' ? 'dark' : 'only light';
    meta(mode === 'dark' ? 'dark' : 'only light');
    var un = mode !== 'dark' && (fix === 'on' || (fix === 'auto' && forcedDark()));
    root.classList.toggle('jaey-unforce', un);
    return { mode: mode, fix: fix, unforce: un, forced: forcedDark() };
  }
  window.JaeyTheme = {
    apply: apply,
    get: function () { return apply(); },
    setMode: function (m) { set(MKEY, m === 'dark' ? 'dark' : 'light'); return apply(); },
    toggleMode: function () { return this.setMode(get(MKEY, 'light') === 'dark' ? 'light' : 'dark'); },
    // 색 되돌리기: 자동 → (지금 켜져 있으면 끄기, 꺼져 있으면 켜기)
    toggleFix: function () { var cur = apply().unforce; set(FKEY, cur ? 'off' : 'on'); return apply(); }
  };
  apply();
  try { matchMedia('(prefers-color-scheme: dark)').addEventListener('change', apply); } catch (e) { }
  window.addEventListener('storage', function (e) { if (e.key === MKEY || e.key === FKEY) apply(); });
})();

(function () {
  var BASE_LIMIT = 60 * 60;       // 기본 하루 한도(초) = 1시간 (매일 이 값으로 시작)
  var KEY = 'jaey_play_';         // 날짜별 누적 저장 키
  var LKEY = 'jaey_limit_';       // 날짜별 "특별 한도" 저장 키 (공유 저장소의 limit 문서에서 채움)
  var HOME = 'index.html';        // 목록 페이지
  // 시간 제한 끄기: GitHub 버전은 true, 클라우드(claude.ai) 버전은 false
  var NO_LIMIT = true;
  // 이 게임만 시간 제한 없음: 게임 HTML에서 jaey-time.js 앞에 <script>window.JAEY_FREE = true;</script>
  //   (이 게임을 하는 시간은 하루 시간에 더하지 않아요. 예: 별빛 피아노)
  var FREE = !!window.JAEY_FREE;

  function today() {
    var d = new Date();
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  }
  // 오늘의 한도(초): 그날 특별 한도가 있으면 그 값, 없으면 기본 1시간
  // 개발 중 열어 두기: 공유 저장소의 open 문서에 적힌 시각(until)까지는 시간 제한 없이 놀 수 있어요
  var UKEY = 'jaey_open_until';
  function openUntil() { try { return parseFloat(localStorage.getItem(UKEY)) || 0; } catch (e) { return 0; } }
  function isOpen() { return Date.now() < openUntil(); }
  function limit() {
    if (isOpen()) return 1e9;
    try {
      var v = parseFloat(localStorage.getItem(LKEY + today()));
      return v > 0 ? v : BASE_LIMIT;
    } catch (e) { return BASE_LIMIT; }
  }
  var OTHER = 'jaey_other_';      // 날짜별 "다른 기기에서 논 시간" 저장 키 (목록 화면이 동기화해서 채움)

  // 이 기기를 구분하는 이름표 (기기·브라우저마다 하나)
  var DEV = (function () {
    try {
      var d = localStorage.getItem('jaey_dev');
      if (!d) { d = Math.random().toString(36).slice(2, 10); localStorage.setItem('jaey_dev', d); }
      return d;
    } catch (e) { return 'x' + Math.random().toString(36).slice(2, 8); }
  })();

  // 이 기기에서 오늘 논 시간(초)
  function localSec() {
    try { return parseFloat(localStorage.getItem(KEY + today())) || 0; } catch (e) { return 0; }
  }
  // 다른 기기에서 오늘 논 시간(초) - 동기화가 켜져 있을 때만 값이 생겨요
  function otherSec() {
    try { return parseFloat(localStorage.getItem(OTHER + today())) || 0; } catch (e) { return 0; }
  }
  // 오늘 총 게임 시간 = 이 기기 + 다른 기기
  function get() { return localSec() + otherSec(); }
  function set(v) {
    try { localStorage.setItem(KEY + today(), String(v)); } catch (e) {}
  }

  var last = null, timer = null, warned = false, ended = false, ticks = 0;

  /* ---------- 기기 간 동기화 (Claude 공유 저장소) ----------
   * 기기마다 "내 기기에서 논 시간"을 공유 저장소의 문서 하나(날짜_기기)에 올리고,
   * 다른 기기들의 합계를 받아 와서 총 시간에 더합니다.
   * 저장소를 쓸 수 없으면(로그아웃 등) 이 기기 기록만으로 계속 동작해요. */
  var dbRef = null, syncStarted = false, syncState = 'local', lastPushed = -1, pushing = false, listeners = [];

  function setState(s) {
    if (syncState === s) return;
    syncState = s;
    notify();
  }
  function notify() {
    for (var i = 0; i < listeners.length; i++) { try { listeners[i](); } catch (e) {} }
  }
  function push(force) {
    if (!dbRef || pushing) return;
    var sec = Math.floor(localSec());
    if (!force && sec === lastPushed) return;
    pushing = true;
    var day = today();
    dbRef.doc('jaeytime/' + day + '_' + DEV).set({ date: day, dev: DEV, sec: sec, ts: Date.now() })
      .then(function () { lastPushed = sec; pushing = false; setState('synced'); })
      .catch(function () { pushing = false; setState('local'); });
  }
  function initSync() {
    if (syncStarted) return;
    syncStarted = true;
    var cl = null;
    try { cl = window.claude; } catch (e) {}
    if (!cl || !cl.use) { setState('local'); return; }
    setState('syncing');
    cl.use('db').then(function (db) {
      if (!db) { setState('local'); return; }
      dbRef = db;
      var day = today();
      try {
        db.collection('jaeytime').where('date', '==', day).onSnapshot(function (snap) {
          var others = 0, special = 0, until = 0;
          snap.docs.forEach(function (d) {
            var x = d.data() || {};
            if (Number(x.until) > until) until = Number(x.until);
            if (x.dev !== DEV) others += Number(x.sec) || 0;
            if (Number(x.limit) > special) special = Number(x.limit);   // 그날 특별 한도(초)
          });
          try {
            localStorage.setItem(OTHER + day, String(others));
            if (until > Date.now()) localStorage.setItem(UKEY, String(until)); else localStorage.removeItem(UKEY);
            if (special > 0) localStorage.setItem(LKEY + day, String(special));
            else localStorage.removeItem(LKEY + day);
          } catch (e) {}
          setState('synced');
          notify();
        }, function () { setState('local'); });
      } catch (e) { setState('local'); }
      push(true);
    }).catch(function () { setState('local'); });
  }

  function banner(text) {
    var b = document.createElement('div');
    b.textContent = text;
    b.style.cssText = 'position:fixed;left:50%;top:12px;transform:translateX(-50%);z-index:99999;' +
      'background:#ff6b6b;color:#fff;padding:10px 18px;border-radius:999px;font:700 16px sans-serif;' +
      'box-shadow:0 4px 12px rgba(0,0,0,.25);';
    document.body.appendChild(b);
    setTimeout(function () { b.remove(); }, 6000);
  }

  function endOverlay() {
    if (ended) return;   // 종료 화면은 한 번만 띄움
    ended = true;
    stop();
    var o = document.createElement('div');
    o.style.cssText = 'position:fixed;inset:0;z-index:100000;background:rgba(20,20,50,.92);color:#fff;' +
      'display:flex;flex-direction:column;align-items:center;justify-content:center;gap:20px;' +
      'font:700 26px sans-serif;text-align:center;padding:24px;';
    o.innerHTML = '<div style="font-size:64px">🌙</div>' +
      '<div>오늘 게임 시간이 끝났어요!<br>내일 또 만나요 😊</div>';
    var btn = document.createElement('button');
    btn.textContent = '목록으로 가기';
    btn.style.cssText = 'font:700 20px sans-serif;padding:14px 28px;border:0;border-radius:16px;' +
      'background:#ffd166;color:#333;';
    btn.onclick = function () { location.href = HOME; };
    o.appendChild(btn);
    document.body.appendChild(o);
  }

  function tick() {
    var now = Date.now();
    if (last !== null && document.visibilityState === 'visible') {
      var dt = Math.min((now - last) / 1000, 2); // 비정상적으로 큰 간격은 2초로 제한
      set(localSec() + dt);
      if (++ticks % 15 === 0) push(false);       // 15초마다 공유 저장소에 올림
    }
    last = now;
    if (get() >= limit() && !warned) {
      warned = true;
      banner('⏰ 오늘 시간이 다 됐어요! 이번 스테이지가 끝나면 종료돼요');
    }
  }

  function start() {
    if (timer) return;
    last = Date.now();
    timer = setInterval(tick, 1000);
  }
  function stop() {
    if (timer) { clearInterval(timer); timer = null; }
  }

  // "목록으로 돌아갈까요?" 확인 창 (실수로 눌러도 게임이 끝나지 않게)
  function confirmHome(onOpen) {
    if (document.getElementById('jaey-confirm')) return;
    if (onOpen) { try { onOpen(); } catch (e) {} }
    var o = document.createElement('div');
    o.id = 'jaey-confirm';
    o.style.cssText = 'position:fixed;inset:0;z-index:100001;background:rgba(20,20,50,.78);color:#fff;' +
      'display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;' +
      'font:700 24px sans-serif;text-align:center;padding:24px;';
    o.innerHTML = '<div style="font-size:52px">🏠</div><div>게임 목록으로 돌아갈까요?</div>';
    var row = document.createElement('div');
    row.style.cssText = 'display:flex;gap:12px;flex-wrap:wrap;justify-content:center;';
    function mk(text, bg, fn) {
      var b = document.createElement('button');
      b.textContent = text;
      b.style.cssText = 'font:700 20px sans-serif;padding:14px 26px;border:0;border-radius:16px;' +
        'background:' + bg + ';color:#333;min-width:130px;';
      b.onclick = fn;
      row.appendChild(b);
    }
    mk('계속 놀기', '#e9ecef', function () { o.remove(); });
    mk('목록으로', '#ffd166', function () { location.href = HOME; });
    o.appendChild(row);
    document.body.appendChild(o);
  }

  function goHome() { location.href = HOME; }

  // 화면 왼쪽 위에 "🏠 집으로" 버튼을 띄움 (직접 만든 버튼이 없는 게임용)
  //   opts.confirm === false 이면 확인 없이 바로 목록으로, 아니면 확인 창을 먼저 띄움
  var homeBtnEl = null, homeVisible = true;
  function homeButton(opts) {
    opts = opts || {};
    if (document.getElementById('jaey-home')) return;
    function add() {
      var b = document.createElement('button');
      b.id = 'jaey-home';
      b.setAttribute('aria-label', '집으로 (게임 목록)');
      b.textContent = '🏠 집으로';
      b.style.cssText = 'position:fixed;z-index:99998;left:10px;height:40px;padding:0 14px;' +
        'top:calc(env(safe-area-inset-top,0px) + 6px);border-radius:999px;border:2px solid rgba(255,255,255,.7);' +
        'background:rgba(255,255,255,.24);color:#fff;font:700 15px sans-serif;line-height:1;white-space:nowrap;' +
        'display:' + (homeVisible ? 'block' : 'none') + ';';
      b.onclick = function () { if (opts.confirm === false) goHome(); else confirmHome(opts.onOpen); };
      document.body.appendChild(b);
      homeBtnEl = b;
    }
    if (document.body) add(); else document.addEventListener('DOMContentLoaded', add);
  }
  // 게임 화면에 따라 버튼을 보이거나 숨김 (바뀔 때만 DOM을 건드림)
  function showHome(v) {
    v = !!v;
    if (v === homeVisible) return;
    homeVisible = v;
    if (homeBtnEl) homeBtnEl.style.display = v ? 'block' : 'none';
  }

  window.JaeyTime = {
    confirmHome: confirmHome,
    goHome: goHome,
    homeButton: homeButton,
    showHome: showHome,
    get LIMIT() { return limit(); },   // 오늘의 한도(초)
    isOpen: isOpen,                  // 개발 중이라 제한 없이 열려 있는지
    openUntil: openUntil,            // 열려 있는 마지막 시각(ms)
    used: get,                       // 오늘 총 시간(초): 이 기기 + 다른 기기
    localUsed: localSec,             // 이 기기에서만
    initSync: initSync,
    pushNow: function () { push(true); },
    syncState: function () { return syncState; },   // 'syncing' | 'synced' | 'local'
    onChange: function (fn) { listeners.push(fn); },
    remaining: function () { return Math.max(0, limit() - get()); },
    isOver: function () { return !NO_LIMIT && get() >= limit(); },
    noLimit: NO_LIMIT,               // GitHub 버전이면 true (시간 제한 없음)
    free: FREE,                      // 이 페이지만 시간 제한 없음
    // 스테이지 종료 시점에 호출: 시간이 다 됐으면 종료 화면을 띄움. 종료되면 true 반환
    stageEnd: function () {
      if (!NO_LIMIT && !FREE && get() >= limit()) { endOverlay(); return true; }
      return false;
    },
    start: start,
    stop: stop,
    toggleFullscreen: toggleFs
  };


  /* ---------- 전체화면 버튼 (모든 게임 공통) ----------
   * 화면 왼쪽 가운데에 작은 ⛶ 탭이 붙어요. 누르면 전체화면 ↔ 작은 화면 */
  function fsEl() { return document.fullscreenElement || document.webkitFullscreenElement; }
  function toggleFs() {
    try {
      var d = document, el = d.documentElement;
      if (fsEl()) { (d.exitFullscreen || d.webkitExitFullscreen).call(d); }
      else {
        var req = el.requestFullscreen || el.webkitRequestFullscreen;
        if (req) { var p = req.call(el, { navigationUI: 'hide' }); if (p && p.catch) p.catch(function () {}); }
      }
    } catch (e) {}
  }
  function fsButton() {
    if (document.getElementById('jaey-fs')) return;
    if (!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen)) return;
    var b = document.createElement('button');
    b.id = 'jaey-fs';
    b.style.cssText = 'position:fixed;z-index:99997;left:0;top:50%;transform:translateY(-50%);width:34px;height:46px;' +
      'padding:0;border:2px solid rgba(255,255,255,.75);border-left:0;border-radius:0 14px 14px 0;' +
      'background:rgba(20,30,60,.45);color:#fff;font:700 20px sans-serif;line-height:1;opacity:.8;' +
      'touch-action:manipulation;-webkit-tap-highlight-color:transparent;';
    function upd() {
      var on = !!fsEl();
      b.textContent = on ? '⤡' : '⛶';
      b.setAttribute('aria-label', on ? '작은 화면으로' : '전체화면');
    }
    b.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
    b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); toggleFs(); });
    document.addEventListener('fullscreenchange', upd);
    document.addEventListener('webkitfullscreenchange', upd);
    upd();
    document.body.appendChild(b);
  }
  if (document.body) fsButton(); else document.addEventListener('DOMContentLoaded', fsButton);

  // 목록 화면(index.html이 window.JAEY_IS_LIST = true 로 표시)은 시간을 세지도, 돌려보내지도 않음
  if (window.JAEY_IS_LIST) return;

  // 시간 제한이 없는 버전/게임은 시간을 세지도, 돌려보내지도 않음
  if (NO_LIMIT || FREE) return;

  // 이미 한도를 넘긴 상태로 게임을 열면 바로 목록으로
  if (get() >= limit()) {
    location.replace(HOME);
    return;
  }
  start();
  initSync();   // 게임 화면에서도 공유 저장소를 쓸 수 있으면 바로 연결 (안 되면 이 기기 기록만)
})();
