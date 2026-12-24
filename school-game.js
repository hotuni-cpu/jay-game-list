/* 양지초등학교 게임 · 놀이 진행 */
(function () {
  'use strict';
  var T = window.THREE, W = window.World, P = window.People, $ = function (i) { return document.getElementById(i); };
  var DBG = window.SchoolDebug = {};
  function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function hash(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; }
  var R = Math.random, pick = function (a) { return a[Math.floor(R() * a.length)]; }, clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  function today() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }

  /* ---------- 저장 ---------- */
  var MAXCM = 160, STEP = 0.00183, PERDAY = 10;   // 하루 10문제 × 3년(1095일) ≈ 20cm
  var S = {}, synced = false;
  // 두 기록 합치기: 쌓인 것은 많은 쪽, 에너지·시간·종은 나중 것
  function merge(o) {
    if (!o || typeof o !== 'object') return; var up = Math.max(S.iq + S.dn, (+o.iq || 0) + (+o.dn || 0)); S.dn = Math.max(S.dn, +o.dn || 0); S.iq = up - S.dn; /* 얻은 점수·잃은 점수를 따로 합친다 */ S.pe = Math.max(S.pe || 0, +o.pe || 0); S.cm = clamp(Math.max(S.cm, +o.cm || 0), 140, MAXCM); S.ok = Math.max(S.ok, +o.ok || 0); S.box = Math.max(S.box, Math.min(12, +o.box || 0)); S.meals = Math.max(S.meals || 0, +o.meals || 0);
    var a = (S.cycle - 1) * 60 + S.next, b = ((+o.cycle || 1) - 1) * 60 + (+o.next || 0); if (b > a) { S.cycle = Math.floor(b / 60) + 1; S.next = b % 60; }
    if (String(o.day || '') > S.day) { S.day = String(o.day); S.grow = +o.grow || 0; } else if (o.day === S.day) S.grow = Math.max(S.grow, +o.grow || 0);
    if (Array.isArray(o.seen) && o.seen.length > S.seen.length) S.seen = o.seen.map(String); ['win', 'mus', 'sci'].forEach(function (m) { for (var k in (o[m] || {})) S[m][k] = Math.max(S[m][k] || 0, +o[m][k] || 0); });
    if ((+o.ts || 0) > S.ts) { S.ts = +o.ts; ['kn', 'fc', 'st', 'rp'].forEach(function (k) { if (o[k] && typeof o[k] === 'object') S[k] = JSON.parse(JSON.stringify(o[k])); }); if (Array.isArray(o.lg)) S.lg = o.lg.slice(); S.ai = o.ai || null; if (o.opt) for (var ok in S.opt) S.opt[ok] = clamp(Math.floor(+o.opt[ok] || 0), 0, 4); S.pt = +o.pt || 0; S.ev = +o.ev || 0; S.en = o.en == null ? 100 : clamp(+o.en, 0, 100); S.lunch = o.lunch ? 1 : 0; S.due = Array.isArray(o.due) ? o.due.filter(function (k) { return k === 'music' || k === 'science'; }) : []; }
  }
  var db = null, dbBusy = false, dbDirty = false;
  function push() { if (!db || !user || !synced || guest(user)) return; if (dbBusy) { dbDirty = true; return; } dbBusy = true; db.doc(uDoc(user)).set(JSON.parse(JSON.stringify(S))).then(done, done); function done() { dbBusy = false; if (dbDirty) { dbDirty = false; push(); } } }
  function saveLocal() { if (!user) return; S.ts = Date.now(); try { localStorage.setItem(uKey(user), JSON.stringify(S)); } catch (e) { } }
  function save() { saveLocal(); push(); }
  addEventListener('pagehide', function () { if (started) save(); }); document.addEventListener('visibilitychange', function () { if (document.hidden && started) save(); });
  try { if (window.claude && window.claude.use) window.claude.use('db').then(function (d) { if (!d) return; db = d; pull(); }, function () { }); } catch (e) { }
  function classOf(i) { return { g: Math.floor(i / 10) + 1, c: i % 10 + 1, id: (Math.floor(i / 10) + 1) + '-' + (i % 10 + 1) }; }
  function hud() { if (F && F.apply && S.opt) F.apply(S.opt); $('iq').textContent = (S.iq + hold).toLocaleString('ko-KR'); $('pe').textContent = (S.pe || 0).toLocaleString('ko-KR'); $('cm').textContent = S.cm.toFixed(1); $('en').style.width = S.en + '%'; $('en').className = S.en < 15 ? 'low' : ''; var t = goal().t; if ($('goal').textContent !== t) $('goal').textContent = $('goal2').textContent = t; }

  /* ---------- 소리 ---------- */
  var AC = null, master;
  function audio() { try { if (!AC) { AC = new (window.AudioContext || window.webkitAudioContext)(); master = AC.createGain(); master.gain.value = .5; master.connect(AC.destination); } if (AC.state === 'suspended') AC.resume(); } catch (e) { AC = null; } }
  function tone(f, t, d, v, ty, f2) { if (!AC) return; var o = AC.createOscillator(), g = AC.createGain(), n = AC.currentTime + t; o.type = ty || 'sine'; o.frequency.setValueAtTime(f, n); if (f2) o.frequency.exponentialRampToValueAtTime(f2, n + d); g.gain.setValueAtTime(0.0001, n); g.gain.linearRampToValueAtTime(v, n + .012); g.gain.exponentialRampToValueAtTime(.0001, n + d); o.connect(g); g.connect(master); o.start(n); o.stop(n + d + .05); }
  function hiss(t, d, v, f) { if (!AC) return; var n = Math.floor(AC.sampleRate * d), b = AC.createBuffer(1, n, AC.sampleRate), c = b.getChannelData(0), i; for (i = 0; i < n; i++) c[i] = (Math.random() * 2 - 1) * (1 - i / n); var s = AC.createBufferSource(), g = AC.createGain(), q = AC.createBiquadFilter(); s.buffer = b; q.type = 'bandpass'; q.frequency.value = f; g.gain.value = v; s.connect(q); q.connect(g); g.connect(master); s.start(AC.currentTime + t); }
  var snd = {
    ding: function () { [0, 1.1].forEach(function (t) { tone(1319, t, .22, .22, 'triangle'); tone(1047, t + .2, .22, .22, 'triangle'); tone(1568, t + .4, .6, .22, 'triangle'); }); }, lunch: function () { [784, 659, 784, 1047, 880, 1047, 784].forEach(function (f, i) { tone(f, i * .3, .5, .2, 'triangle'); tone(f / 2, i * .3, .4, .1); }); },
    bell: function () { [659, 523, 587, 392, 392, 587, 659, 523].forEach(function (f, i) { tone(f, i * .42 + (i > 3 ? .3 : 0), 1.1, .2); tone(f * 2, i * .42 + (i > 3 ? .3 : 0), .7, .05); }); },
    ok: function () { tone(784, 0, .16, .25, 'triangle'); tone(1047, .12, .35, .25, 'triangle'); }, no: function () { tone(330, 0, .16, .16, 'triangle'); tone(277, .14, .26, .16, 'triangle'); },
    kick: function () { tone(170, 0, .13, .5, 'sine', 60); hiss(0, .05, .25, 900); }, step: function () { hiss(0, .05, .05, 420); }, whistle: function () { tone(2300, 0, .18, .12, 'square'); tone(2350, .24, .5, .12, 'square'); },
    whistle1: function () { tone(2320, 0, .32, .11, 'square'); }, yay: function () { [523, 659, 784, 1047].forEach(function (f, i) { tone(f, i * .09, .3, .2, 'triangle'); }); hiss(0, 1.1, .16, 1500); }, bounce: function () { tone(130, 0, .1, .4, 'sine', 70); }, rim: function () { tone(520, 0, .16, .14, 'square', 380); }, net: function () { hiss(0, .22, .3, 3200); }, table: function () { tone(1150, 0, .05, .2, 'sine', 820); hiss(0, .018, .16, 3200); }, paddle: function () { tone(760, 0, .055, .22, 'triangle', 520); hiss(0, .022, .2, 2100); }, smash: function () { hiss(0, .1, .24, 1400); tone(240, 0, .1, .22, 'triangle', 90); }, cut: function () { hiss(0, .16, .16, 4200); tone(620, 0, .05, .14, 'triangle', 380); }, whiff: function () { hiss(0, .14, .1, 900); }, crowd: function () { hiss(0, .9, .09, 1300); hiss(.15, .8, .07, 2100); }, racket: function () { tone(900, 0, .06, .2, 'triangle', 500); hiss(0, .04, .2, 2600); }, jump: function () { tone(300, 0, .14, .1, 'sine', 520); }, tick: function () { tone(880, 0, .07, .15); }, giggle: function () { [900, 1050, 950, 1100].forEach(function (f, i) { tone(f, i * .1, .08, .1, 'triangle'); }); }, hi: function () { tone(660, 0, .1, .12, 'triangle'); tone(880, .09, .14, .12, 'triangle'); }
  };
  function speak(t) { try { var u = new SpeechSynthesisUtterance(t); u.lang = 'en-US'; u.rate = .85; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch (e) { } }

  /* ---------- 목소리 (미리 만든 한국어 음성, 엔진: Qwen3-TTS) ----------
   * SCHOOL_VOICE['목소리|대사'] = mp3(base64). 멀면 작게, 옆이면 그쪽 귀로. 크기를 키우지는 않는다 */
  var vBuf = {}, vNow = {}, vLoad = false;
  function loadVoice() { if (vLoad) return; vLoad = true; var s = document.createElement('script'); s.src = 'school-voice.js'; s.async = true; document.head.appendChild(s); var d = document.createElement('script'); d.src = 'school-drum.js'; d.async = true; document.head.appendChild(d); }
  function vClip(k) { var d = window.SCHOOL_VOICE && window.SCHOOL_VOICE[k]; if (!d || !AC) return Promise.resolve(null); if (!vBuf[k]) vBuf[k] = new Promise(function (ok) { try { var b = atob(d), u = new Uint8Array(b.length), i; for (i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); AC.decodeAudioData(u.buffer, ok, function () { ok(null); }); } catch (e) { ok(null); } }); return vBuf[k]; }
  function voiceOf(a) { if (a.boss) return 'boss'; if (!a.vo) { var h = hash(a.key || String(R())) % 2; a.vo = a.t ? (a.girl ? 'tf' : 'tm') + (h + 1) : (a.girl ? 'g' : 'b') + (h + 1); } return a.vo; }
  function hasVoice(v, t) { return window.SCHOOL_VOICE && window.SCHOOL_VOICE[v + '|' + t]; }
  function stopVoice(slot) { var n = vNow[slot]; if (n) { vNow[slot] = null; try { n.stop(); } catch (e) { } } }
  // slot: me(나) / you(상대). 한 자리에서는 한 사람만 말한다. done(초)
  function speakKo(slot, v, t, a, done, fix) {
    stopVoice(slot); var tok = vNow[slot + 'T'] = {}; vClip(v + '|' + t).then(function (b) { if (vNow[slot + 'T'] !== tok) return; if (!b) { done && done(0); return; } var s = AC.createBufferSource(), g = AC.createGain(), vol = fix || .9, pan = 0; s.buffer = b; if (v === 'me' && user && user.g) s.playbackRate.value = 1.13;
      if (a) { var dx = a.x - me.x, dz = a.z - me.z, d = Math.hypot(dx, dz); vol = .9 * Math.min(1, 3.2 / Math.max(3.2, d)); pan = clamp((dz * Math.sin(me.yaw) - dx * Math.cos(me.yaw)) / Math.max(1.5, d) * .6, -.6, .6); }
      g.gain.value = vol; s.connect(g); if (AC.createStereoPanner) { var p = AC.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(AC.destination); } else g.connect(AC.destination); s.start(); vNow[slot] = s; if (a) a.mouth = b.duration; done && done(b.duration); });
  }
  // 내가 먼저 말하고, 말이 끝나면 상대가 대답
  function meSay(t, then) { var ran = false, go = function (s) { if (ran) return; ran = true; setTimeout(then || function () { }, s * 1000 + 120); }; if (!AC || !hasVoice('me', t)) { tts(t, user && user.g ? 'g' : 'b'); go(t.length * .14 + .2); return; } speakKo('me', 'me', t, null, go); setTimeout(function () { go(0); }, 900); }

  /* ---------- 화면 ---------- */
  var cv = $('c'), rn, sc, cam, ratio = 1, me = { x: 70, y: 0, z: 59, vy: 0, yaw: -2.2, pit: -.02, on: true, bow: 0, bob: 0, spd: 0 };
  function size() { var w = innerWidth, h = innerHeight; rn.setPixelRatio(ratio); rn.setSize(w, h, false); cam.aspect = w / h; cam.fov = w > h ? 64 : 78; cam.updateProjectionMatrix(); }
  function skyTex() { var c = document.createElement('canvas'); c.width = 1024; c.height = 512; var g = c.getContext('2d'), l = g.createLinearGradient(0, 0, 0, 290); l.addColorStop(0, '#3f9fe0'); l.addColorStop(.7, '#9ed8f2'); l.addColorStop(1, '#e6f5f6'); g.fillStyle = l; g.fillRect(0, 0, 1024, 512); var r = mulberry(5); for (var i = 0; i < 15; i++) { var x = r() * 1024, y = 90 + r() * 120, s = 14 + r() * 20; for (var k = 0; k < 8; k++) { g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.ellipse(x + (k - 3.5) * s * .7, y + Math.sin(k * 2) * 5, s * (1 - Math.abs(k - 3.5) / 7), s * .5, 0, 0, 7); g.fill(); } } var t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; }
  var ball, bball, bball2, shut, ring, arrows, racket;
  function setup() {
    rn = new T.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' }); ratio = Math.min(window.devicePixelRatio || 1, 1.25);
    sc = new T.Scene(); sc.fog = new T.Fog(0xcfeaf4, 120, 330); cam = new T.PerspectiveCamera(64, 1, .08, 620); cam.rotation.order = 'YXZ'; sc.add(cam);
    var sky = new T.Mesh(new T.SphereGeometry(500, 20, 12), new T.MeshBasicMaterial({ map: skyTex(), side: T.BackSide, fog: false, depthWrite: false })); sky.renderOrder = -1; sc.add(sky); W.sky = sky;
    sc.add(new T.HemisphereLight(0xffffff, 0xf1e6d2, 2.35)); var d = new T.DirectionalLight(0xfff2d8, 1.5); d.position.set(60, 90, 70); sc.add(d);
    sc.add(W.build(T)); P.init(T, sc); if (window.SchoolFish) FI = window.SchoolFish(T, W, sc);
    var bt = function (a, b, dots) { var c = document.createElement('canvas'); c.width = 128; c.height = 64; var g = c.getContext('2d'); g.fillStyle = a; g.fillRect(0, 0, 128, 64); g.fillStyle = b; g.strokeStyle = b; g.lineWidth = 2.5; if (dots) for (var i = 0; i < 12; i++) { g.beginPath(); g.arc((i % 6) * 21 + (i > 5 ? 20 : 10), i > 5 ? 44 : 20, 6, 0, 7); g.fill(); } else { g.beginPath(); g.moveTo(0, 32); g.lineTo(128, 32); g.moveTo(32, 0); g.lineTo(32, 64); g.moveTo(96, 0); g.lineTo(96, 64); g.stroke(); } var t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return new T.MeshLambertMaterial({ map: t }); };
    ball = new T.Mesh(new T.SphereGeometry(.13, 14, 10), bt('#ffffff', '#1c2126', true)); bball = new T.Mesh(new T.SphereGeometry(.13, 14, 10), bt('#e8772e', '#4a2410')); bball2 = new T.Mesh(bball.geometry, bball.material); bball2.visible = false; sc.add(ball, bball, bball2);
    shut = new T.Mesh(new T.ConeGeometry(.055, .12, 8), new T.MeshLambertMaterial({ color: 0xffffff })); shut.visible = false; sc.add(shut);
    ring = new T.Mesh(new T.RingGeometry(.38, .52, 28), new T.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: .9, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.visible = false; sc.add(ring);
    var a = new T.BufferGeometry(); a.setAttribute('position', new T.Float32BufferAttribute([-.3, 0, -.12, 0, 0, .2, 0, 0, .42, -.3, 0, .1, .3, 0, -.12, .3, 0, .1], 3)); a.setIndex([0, 3, 1, 3, 2, 1, 1, 2, 4, 2, 5, 4]); arrows = new T.InstancedMesh(a, new T.MeshBasicMaterial({ color: 0xff8a3c, side: T.DoubleSide, transparent: true, opacity: .95 }), 22); arrows.frustumCulled = false; sc.add(arrows);
    racket = new T.Group(); var fr = new T.Mesh(new T.TorusGeometry(.11, .008, 6, 20), new T.MeshLambertMaterial({ color: 0xe4574c })), nt = new T.Mesh(new T.CircleGeometry(.108, 18), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .35, side: T.DoubleSide })), hd = new T.Mesh(new T.CylinderGeometry(.009, .012, .34, 6), new T.MeshLambertMaterial({ color: 0x23303a })); fr.scale.y = nt.scale.y = 1.25; fr.position.y = nt.position.y = .3; racket.add(fr, nt, hd); racket.position.set(.3, -.32, -.62); racket.rotation.z = -.35; racket.visible = false; cam.add(racket);
    size(); addEventListener('resize', size);
  }

  /* ---------- 조작 ---------- */
  var key = {}, stick = { id: null, x0: 0, y0: 0, x: 0, y: 0 }, look = { id: null, x: 0, y: 0, mv: 0 }, busy = true, aHold = 0, knob = $('stick').firstElementChild;
  function turn(dx, dy, k) { me.yaw -= dx * k; me.pit = clamp(me.pit - dy * k, -1.2, 1.2); }
  /* 마우스: 누른 채 움직이면 화면을 돌리고(그동안만 커서가 숨는다), 떼면 바로 커서로 돌아온다. 움직이지 않고 짧게 누르면 A 단추
   * 놀이 중(HOLD)에는 누르는 순간 바로 동작한다 */
  var HOLD = { basket: 1, swing: 1, find: 1, punch: 1, pong: 1 };
  function lockOn() { try { var q = cv.requestPointerLock(); if (q && q.catch) q.catch(function () { }); } catch (x) { } }
  function lockOff() { try { if (document.pointerLockElement) document.exitPointerLock(); } catch (x) { } }
  // 축구 1인칭은 누르지 않아도 늘 화면 조정. Esc 를 누르면 커서로, 경기장을 다시 클릭하면 화면 조정으로
  var esc1 = false, noLock = false, mouse1 = false; function fp() { return F.on && !F.view && !busy; }
  function viewed() { esc1 = false; if (fp() && mouse1) lockOn(); else if (!fp()) lockOff(); }
  addEventListener('pointermove', function (e) { if (e.pointerType === 'mouse') mouse1 = true; else mouse1 = false; });
  document.addEventListener('pointerlockerror', function () { noLock = true; });
  document.addEventListener('pointerlockchange', function () { if (document.pointerLockElement === cv) { noLock = false; if (fp()) esc1 = false; else if (look.id === null || look.touch) lockOff(); } else if (fp()) esc1 = true; });   // 켜지기 전에 이미 뗐으면 바로 푼다
  /* 축구할 때 마우스: 왼쪽 = 패스, 휠 누름 = 롱패스, 오른쪽 = 슛 (롱패스·슛은 누르는 동안 힘이 찬다)
   * 여러 단추를 겹쳐 눌러도 하나씩 알 수 있게 mousedown 을 쓴다. mGo: 이 누름이 축구 중에 진짜 마우스로 시작됐나(터치·경기 시작 누름은 빼기) */
  var mGo = false, MB = ['B', 'C', 'A'], SK = { KeyZ: 'B', Digit1: 'B', Numpad1: 'B', KeyX: 'C', Digit2: 'C', Numpad2: 'C', KeyC: 'A', Digit3: 'A', Numpad3: 'A' };
  cv.addEventListener('mousedown', function (e) { var one = !(e.buttons & (e.buttons - 1)), ok = one ? mGo : mHeld; mGo = false; if (one) mHeld = ok; if (e.button === 1) e.preventDefault(); if (!ok || busy || !F.on || !MB[e.button]) return; F.down(MB[e.button]); });
  addEventListener('mouseup', function (e) { if (F && F.on && !busy && e.button) F.up(MB[e.button]); }); var mHeld = false;
  cv.addEventListener('pointerdown', function (e) {
    audio(); if (busy) return; if (PP.on && e.pointerType === 'mouse') { aDown(); return; } if (e.pointerType === 'mouse') { var sOn = !F.on; look.act = false; if (!F.on && e.button === 0 && HOLD[mode]) { look.act = true; aDown(); } mGo = F.on && !sOn; if (fp() && document.pointerLockElement !== cv && !noLock) { mGo = false; esc1 = false; lockOn(); } look.btn = e.button; look.mvd = false; look.x0 = e.clientX; look.y0 = e.clientY; look.t0 = now; try { cv.setPointerCapture(e.pointerId); } catch (x) { } look.id = e.pointerId; look.touch = false; look.drag = true; look.x = e.clientX; look.y = e.clientY; return; }
    if (e.clientX < innerWidth * .3 && e.clientY > innerHeight * .42 && stick.id === null) { stick.id = e.pointerId; stick.x0 = e.clientX; stick.y0 = e.clientY; stick.t0 = now; } else if (look.id === null) { look.id = e.pointerId; look.x = look.x0 = e.clientX; look.y = look.y0 = e.clientY; look.touch = true; look.drag = false; look.t0 = now; } try { cv.setPointerCapture(e.pointerId); } catch (x) { }
  });
  addEventListener('pointermove', function (e) {
    if (document.pointerLockElement === cv) { if (!busy) turn(e.movementX, e.movementY, .0024); return; }
    if (e.pointerType === 'mouse' && e.pointerId === look.id && !look.mvd) { if (Math.hypot(e.clientX - look.x0, e.clientY - look.y0) < 5) return; look.mvd = true; look.x = e.clientX; look.y = e.clientY; if (!fp()) lockOn(); return; }
    if (e.pointerId === stick.id) { var dx = (e.clientX - stick.x0) / 48, dy = (e.clientY - stick.y0) / 48, l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; } stick.x = dx; stick.y = dy; knob.style.transform = 'translate(' + dx * 36 + 'px,' + dy * 36 + 'px)'; }
    else if (e.pointerId === look.id) { if (look.touch && !look.drag) { if (Math.hypot(e.clientX - look.x0, e.clientY - look.y0) < 14) return; if (now - look.t0 < .16) look.drag = true; } look.mv = now; turn(e.clientX - look.x, e.clientY - look.y, e.pointerType === 'mouse' ? .004 : .0062); look.x = e.clientX; look.y = e.clientY; }
  });
  function up(e) { var tp = e.pointerId === stick.id ? now - stick.t0 < .3 && Math.hypot(e.clientX - stick.x0, e.clientY - stick.y0) < 10 : e.pointerId === look.id && look.touch && !look.drag && now - look.t0 < .3 && Math.hypot(e.clientX - look.x0, e.clientY - look.y0) < 14; if (e.pointerId === stick.id) { stick.id = null; stick.x = stick.y = 0; knob.style.transform = ''; } var mine = e.pointerId === look.id; if (mine) look.id = null; if (e.pointerType === 'mouse') { if (!fp()) lockOff(); if (mine && !F.on) { if (look.act) aUp(); else if (e.type === 'pointerup' && look.btn === 0 && !look.mvd && now - look.t0 < .6) tapAt(e.clientX, e.clientY); } } else if (tp && e.type === 'pointerup' && !F.on) tapAt(e.clientX, e.clientY); }
  addEventListener('pointerup', up); addEventListener('pointercancel', up);
  // 자판 자리를 못 알려 주는 기기·한글 입력에서도 WASD 가 되게
  var KM = { w: 'KeyW', a: 'KeyA', s: 'KeyS', d: 'KeyD', 'ㅈ': 'KeyW', 'ㅉ': 'KeyW', 'ㅁ': 'KeyA', 'ㄴ': 'KeyS', 'ㅇ': 'KeyD' };
  var KN = { 87: 'KeyW', 65: 'KeyA', 83: 'KeyS', 68: 'KeyD' };
  function KC(e) { return e.code && e.code !== 'Unidentified' ? e.code : KM[String(e.key || '').toLowerCase()] || KN[e.keyCode] || e.key; }
  function focusMe() { try { if (!document.hasFocus()) window.focus(); var a = document.activeElement; if (!busy && a && a !== document.body && a.blur) a.blur(); } catch (x) { } }
  addEventListener('pointerdown', focusMe, true); addEventListener('pointerup', focusMe, true);
  addEventListener('keydown', function (e) { if (e.repeat) { if (!busy) key[KC(e)] = 1; return; } if (e.code === 'KeyP' && (paused || F.on || PP.on)) { pause(!paused); return; } key[KC(e)] = 1; if (fp() && mouse1 && !esc1 && !noLock && e.code !== 'Escape' && !document.pointerLockElement) lockOn(); if (busy) { if (e.code === 'Escape' && quiz && !(quiz.q && quiz.lock)) closeQuiz(); return; } if (e.code === 'KeyG') awStart(); if (e.code === 'KeyE' || e.code === 'Enter') aDown(); if (e.code === 'Space') { e.preventDefault(); if (PP.on) aDown(); else bPress(); } if (e.code === 'KeyM') openMap(); if (F.on && SK[e.code]) F.down(SK[e.code]); if (F.on && e.code === 'KeyK') F.down('C'); if (F.on && e.code === 'KeyJ') F.down('B'); if (F.on && e.code === 'KeyL') aDown(); if (F.on && e.code === 'KeyV') F.nextView(); });
  addEventListener('keyup', function (e) { key[KC(e)] = 0; if (e.code === 'KeyG') awStop(); if (e.code === 'KeyE' || e.code === 'Enter' || F.on && e.code === 'KeyL') aUp(); if (F.on && !busy && SK[e.code] && SK[e.code] !== 'B') F.up(SK[e.code]); if (F.on && e.code === 'KeyK') F.up('C'); if (e.code === 'Space') BX.guard = false; });
  addEventListener('blur', function () { key = {}; stick.id = look.id = null; stick.x = stick.y = 0; aHold = 0; BX.guard = false; });
  $('A').addEventListener('pointerdown', function (e) { e.preventDefault(); audio(); aDown(); }); $('A').addEventListener('pointerup', aUp); $('A').addEventListener('pointercancel', aUp); $('B').addEventListener('pointerdown', function (e) { e.preventDefault(); audio(); try { $('B').setPointerCapture(e.pointerId); } catch (x) { } bPress(); }); ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (n) { $('B').addEventListener(n, function () { BX.guard = false; }); });
  $('C').addEventListener('pointerdown', function (e) { e.preventDefault(); audio(); if (!busy && F.on) F.down('C'); }); ['pointerup', 'pointercancel'].forEach(function (n) { $('C').addEventListener(n, function () { if (F.on) F.up('C'); }); }); $('V').addEventListener('pointerdown', function (e) { e.preventDefault(); if (!busy && F.on) F.nextView(); });
  // 축구 일시정지: 경기·시간·사람이 모두 멈춘다
  var paused = false;
  // 축구 옵션 창 (여는 동안 일시정지). 사용자마다 저장
  var OPT = [['all', '조종', ['나 한 명', '모두']], ['lv', '난이도', ['비기너', '보통', '어려움']], ['fs', '친구들 속도', ['아주 느리게', '느리게', '보통', '빠르게', '아주 빠르게']], ['ms', '내 속도', ['느리게', '보통', '빠르게', '아주 빠르게']]];
  function optDraw() { var B = $('op'); B.innerHTML = ''; OPT.forEach(function (o) { var r = document.createElement('div'), n = document.createElement('span'); r.className = 'or'; n.textContent = o[1]; r.appendChild(n); o[2].forEach(function (t, i) { var b = document.createElement('button'); b.textContent = t; b.className = S.opt[o[0]] === i ? 'on' : ''; b.onclick = function () { S.opt[o[0]] = i; save(); F.apply(S.opt); optDraw(); }; r.appendChild(b); }); B.appendChild(r); }); var d = document.createElement('button'); d.className = 'od'; d.textContent = '계속하기'; d.onclick = function () { pause(false); }; B.appendChild(d); }
  $('O').addEventListener('pointerdown', function (e) { e.preventDefault(); audio(); if (paused && document.body.classList.contains('opt')) { pause(false); return; } if (!paused) pause(true); if (paused) { optDraw(); document.body.classList.add('opt'); } }); $('op').addEventListener('pointerdown', function (e) { e.stopPropagation(); });
  function pause(v) { if (!v) document.body.classList.remove('opt'); if (v === paused || v && (busy || !F.on && !PP.on)) return; freeze(v); paused = v; if (!v) viewed(); document.body.classList.toggle('paused', v); $('Z').textContent = v ? '계속하기' : '일시정지'; if (v) { stopVoice('crowd'); stopVoice('me'); try { JaeyTime.showHome(true); } catch (e) { } } }
  $('Z').addEventListener('pointerdown', function (e) { e.preventDefault(); audio(); pause(!paused); }); $('pz').addEventListener('pointerdown', function (e) { e.preventDefault(); pause(false); });
  document.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  function freeze(v) { busy = v; if (v) { if (F.ch) { F.ch = null; pow(null); } stopVoice('you'); talk = null; look.id = null; if (AW.on) awStop(); if (AK) endAsk(); } try { JaeyTime.showHome(!v); } catch (e) { } if (v) { key = {}; stick.id = null; stick.x = stick.y = 0; knob.style.transform = ''; aHold = 0; try { if (document.pointerLockElement) document.exitPointerLock(); } catch (e) { } } }

  /* ---------- 사람 움직임 ---------- */
  function walk(a, tx, tz, v, dt) { var dx = tx - a.x, dz = tz - a.z, d = Math.hypot(dx, dz); if (d < .06) { a.spd = 0; return true; } var s = Math.min(d, v * dt); a.x += dx / d * s; a.z += dz / d * s; face(a, Math.atan2(dx, dz), dt * 9); a.spd = v; a.ph += v * dt * 5.2 / (a.h / 1.35); return d <= v * dt + .02; }
  function face(a, r, k) { var d = r - a.ry; d = Math.atan2(Math.sin(d), Math.cos(d)); a.ry += d * Math.min(1, k); }
  var talk = null; function say(a, who, txt, sec) { var tk = talk = { a: a, t: sec || 2.6 }, v = voiceOf(a); if (!hasVoice(v, txt)) v = v.slice(0, -1) + '1'; if (hasVoice(v, txt)) speakKo('you', v, txt, a, function (d) { if (talk === tk) tk.t = Math.max(tk.t, d + .5); }); else { stopVoice('you'); tts(txt, v); tk.t = Math.max(tk.t, txt.length * .17 + .8); } $('say').innerHTML = ''; var i = document.createElement('i'); i.textContent = who; $('say').appendChild(i); $('say').appendChild(document.createTextNode(txt)); }
  var HELLO = ['그래, 안녕! 인사를 참 잘하는구나.', '안녕하세요! 오늘도 즐거운 하루!', '반가워요! 씩씩하게 인사하네요.', '안녕! 밥은 잘 먹었니?'], AGAIN = ['공부하다 모르면 언제든 물어보렴.', '물 자주 마시고 놀아라!', '복도에서는 뛰지 말아요.', '오늘도 최고예요!'];
  var office = [], walkers = [], crowd = {}, boss, nm = '김이박최정강조윤장임한오서신권황안송류홍'.split('');
  function mkTeacher(id, b) { var r = mulberry(hash(id)), a = P.teacher(r, b, /^t\d-/.test(id));   // 수업 녹음이 여자 목소리라 담임도 모두 여자 선생님
    a.t = 1; a.name = b ? '교장 선생님' : nm[r() * nm.length | 0] + ' 선생님'; a.key = id; return P.add(a); }
  function people() {
    liftInit(); gloveInit(); boss = mkTeacher('boss', true); boss.x = 66.6; boss.z = 57.2; boss.ry = .8;
    var o = W.byId['교무실']; o.seats.forEach(function (s, i) { if (i % 3 === 0) { var a = mkTeacher('of' + i); a.x = s.x; a.z = s.z; a.y = o.y; a.ry = s.ry; a.sit = 1; office.push(a); } });
    W.rooms.forEach(function (r) { if (r.type === 'office' || r.type === 'principal' || r.type === 'class') return; r.spot = r.teach || (r.seats && { x: r.seats[0].x, z: r.seats[0].z, ry: r.seats[0].ry, sit: 1 }); });
    for (var i = 0; i < 14; i++) { var a = i < 3 ? mkTeacher('walk' + i) : P.add(P.kid(R, 1.22 + R() * .3)); a.w = null; a.hide = true; a.v = .9 + R() * .5; walkers.push(a); }
  }
  // 복도·운동장을 걸어 다니는 사람들: 내 둘레 점에서 나타나 길을 따라 걷는다
  // 저마다 다니는 줄이 다르다: 벽 쪽·창가 쪽·가운데. 가끔 줄을 바꾸고, 가끔 멈춰서 구경한다
  function lane(a, fresh) {
    var w = a.w, n = w.n, i, x, z, p, k; w.tx = n.x; w.tz = n.z; if (fresh || w.ln == null || R() < .3) { w.ln = R() * 2 - 1; w.lx = R() * 2 - 1; } if (Math.abs(n.y - a.y) > .3 || w.p && Math.abs(w.p.y - n.y) > .3) return;
    for (i = 0; i < 7; i++) { k = 1 - i * .14; x = n.x + w.lx * 1.7 * k; z = n.z + w.ln * 1.9 * k; p = { x: x, y: n.y, z: z }; W.collide(p, .34); if (Math.hypot(p.x - x, p.z - z) < .03 && (fresh ? flat(n, p, n.y) : flat(a, p, n.y))) { w.tx = x; w.tz = z; return; } }
  }
  function stepWalkers(dt) {
    if (walkers.length > 14) { var far = walkers.filter(function (a) { return a.hide || dist(a) > 25; })[0]; if (far) { walkers.splice(walkers.indexOf(far), 1); P.remove(far); } }
    walkers.forEach(function (a, i) {
      if (!a.w || Math.hypot(a.x - me.x, a.z - me.z) > 46 || Math.abs(a.y - me.y) > 5) { if (R() > dt * 6 && a.w) return; var l = W.nodes.filter(function (n) { var d = Math.hypot(n.x - me.x, n.z - me.z); return n.e.length && n.k.indexOf('-') < 0 && d > 9 && d < 40 && Math.abs(n.y - me.y) < 1; }); if (!l.length) { a.hide = true; return; } var n = pick(l); a.x = n.x + (R() - .5); a.z = n.z + (R() - .5) * .8; a.y = n.y; if (!a.t) { var wh = W.where(n.x, n.y, n.z); a.h = wh && wh.b === 'S' && wh.lv === 0 ? 1.24 + R() * .12 : 1.22 + R() * .3; } a.w = { n: n, p: null }; a.v = .75 + R() * R() * 1.1; lane(a, 1); a.x = a.w.tx; a.z = a.w.tz; a.hide = false; }
      if (a.stop > 0) { a.stop -= dt; a.spd = 0; face(a, Math.atan2(me.x - a.x, me.z - a.z), dt * 6); return; }
      var w = a.w; if (w.tx == null) lane(a); if (w.rest > 0) { w.rest -= dt; a.spd = 0; face(a, w.rr, dt * 3); return; } var tx = w.tx, tz = w.tz;
      if (!(w.p && Math.abs(w.p.y - w.n.y) > .3)) for (var j = 0; j < i; j++) { var b = walkers[j]; if (b.hide || Math.abs(b.y - a.y) > 1) continue; var sx = a.x - b.x, sz = a.z - b.z, sd = Math.hypot(sx, sz); if (sd < .7 && sd > .01) { var sk = (.7 - sd) * dt * 1.6 / sd, sp = { x: a.x + (sx + sz * .6) * sk, y: a.y, z: a.z + (sz - sx * .6) * sk }; W.collide(sp, .3); a.x = sp.x; a.z = sp.z; } }
      var nearMe = Math.hypot(a.x - me.x, a.z - me.z) < .75 && Math.abs(a.y - me.y) < 1; if (nearMe) { a.spd = 0; a.x += (a.x - me.x) * dt * 1.5; a.z += (a.z - me.z) * dt * 1.5; return; }
      if (walk(a, tx, tz, a.v, dt)) { var e = w.n.e.map(function (k) { return W.nodes[k]; }).filter(function (m) { return m !== w.p && m.k.indexOf('-') < 0; }); var q = e.length ? pick(e) : w.p || W.nodes[w.n.e[0]]; w.p = w.n; w.n = q; lane(a); if (R() < .16 && Math.abs(w.p.y - q.y) < .3) { w.rest = 1.5 + R() * 3.5; w.rr = R() < .5 ? 0 : R() * 6.28; } }
      a.y = W.ground(a.x, a.z, a.y + .15);
    });
  }
  // 교실: 가까운 두 반만 채운다
  function fillRooms() {
    var l = W.rooms.filter(function (r) { return (r.type === 'class' || r.spot) && Math.abs(r.y - me.y) < 1.5; }).map(function (r) { return { r: r, d: Math.hypot(Math.max(r.x0 - me.x, 0, me.x - r.x1), Math.max(Math.min(r.zn, r.zf) - me.z, 0, me.z - Math.max(r.zn, r.zf))) }; }).filter(function (o) { return o.d < 11; }).sort(function (a, b) { return a.d - b.d; }).slice(0, 2), want = {};
    l.forEach(function (o) { want[o.r.id] = 1; if (!crowd[o.r.id]) crowd[o.r.id] = o.r.type === 'class' ? classroom(o.r) : special(o.r); });
    for (var k in crowd) if (!want[k]) { crowd[k].all.forEach(P.remove); delete crowd[k]; }
  }
  function special(r) { var a = mkTeacher('sp' + r.id), s = r.spot; a.x = s.x; a.z = s.z; a.y = r.y; a.ry = s.ry; a.sit = s.sit; a.ry0 = s.ry; a.place = r.name; var c = { r: r, all: [a], kids: [], teacher: a }, q = mulberry(hash(r.id)); (r.kidsAt || []).forEach(function (p) { var k = P.add(P.kid(q, 1.22 + q() * .25)); k.x = p.x; k.z = p.z; k.y = r.y + (p.dy || 0); k.y0 = k.y; k.ry = k.ry0 = p.ry; k.sit = p.sit; k.act = p.act; c.kids.push(k); c.all.push(k); }); return c; }
  function classroom(r) {
    var q = mulberry(hash(r.id)), t = mkTeacher('t' + r.id), c = { r: r, teacher: t, kids: [], all: [t] }, h0 = r.g === 1 ? 1.24 : 1.17 + r.g * .055,   // 1학년 평균 130cm(124~136)
       s, i; t.y = r.y; t.room = r; t.x = r.X(1.25); t.z = r.Z(r.D / 2 - 1.2); t.ry = Math.PI / 2; t.wp = 0;
    var seats = []; r.rows.forEach(function (u, a) { r.cols.forEach(function (d, b) { seats.push({ x: r.X(u + .46), z: r.Z(d), a: a, b: b }); }); }); for (i = seats.length - 1; i > 0; i--) { var j = Math.floor(q() * (i + 1)); s = seats[i]; seats[i] = seats[j]; seats[j] = s; }
    for (i = 0; i < 13; i++) { var k = P.add(P.kid(q, h0 + q() * .12)); k.y = r.y; k.seat = seats[i]; k.v = .8 + q() * .6; if (i < 6) sit(k); else { k.a = Math.floor(q() * 4); k.e = q() < .5 ? 0 : 1; k.x = ax(r, k)[0]; k.z = ax(r, k)[1]; k.w8 = q() * 3; } c.kids.push(k); c.all.push(k); } return c;
  }
  function sit(k) { k.x = k.seat.x; k.z = k.seat.z; k.ry = -Math.PI / 2; k.sit = 1; k.spd = 0; k.path = null; }
  function ax(r, k) { return [r.X(k.e ? r.w - .62 : 1.62), r.Z((r.cols[k.a] + r.cols[k.a + 1]) / 2)]; }
  function stepRooms(dt) {
    for (var id in crowd) { var c = crowd[id], r = c.r, t = c.teacher; if (r.type !== 'class') { if (dist(t) < 4 && !t.sit) face(t, Math.atan2(me.x - t.x, me.z - t.z), dt * 3); else if (!t.sit && t.ry0 != null) face(t, t.ry0, dt * 3);
        c.kids.forEach(function (k, i) { if (k.stop > 0) { k.stop -= dt; k.spd = 0; if (!k.sit) face(k, Math.atan2(me.x - k.x, me.z - k.z), dt * 7); return; } if (k.act === 'run') { k.spd = 2; k.ph += dt * 11; face(k, k.ry0, dt * 5); } else if (k.act === 'hop') { k.jump = Math.abs(Math.sin(now * 3)) * .55; k.cheer = 1; } else if (k.act === 'wave') k.wave = 1; }); continue; }
      if (dist(t) < 3) { t.spd = 0; face(t, Math.atan2(me.x - t.x, me.z - t.z), dt * 4); } else { t.w8 = (t.w8 || 2) - dt; if (t.w8 < 0) { if (walk(t, r.X(1.25), r.Z(r.D / 2 + (t.wp ? 1.6 : -1.4)), .8, dt)) { t.wp ^= 1; t.w8 = 2 + R() * 4; } } else { t.spd = 0; face(t, Math.PI / 2, dt * 3); t.point = 0; } }
      c.kids.forEach(function (k) {
        if (k.cheer) { k.cheer = Math.max(0, k.cheer - dt); if (k.cheer) k.jump = Math.abs(Math.sin(k.cheer * 9)) * .12; else k.jump = 0; } if (k.wave) k.wave = Math.max(0, k.wave - dt); if (k.sit) { if (!c.lesson && R() < dt * .02) { k.sit = 0; k.a = clamp(k.seat.b, 0, 3); k.e = 1; k.path = [[k.seat.x, ax(r, k)[1]], ax(r, k)]; k.z += 0; } return; }
        if (c.lesson && !k.home) { k.home = 1; k.a = clamp(k.seat.b, 0, 3); var z = ax(r, k)[1], e = [r.X(k.e ? r.w - .62 : 1.62)]; k.path = [[e[0], k.z], [e[0], z], [k.seat.x, z], [k.seat.x, k.seat.z]]; }
        if (k.stop > 0 && !c.lesson) { k.stop -= dt; k.spd = 0; face(k, Math.atan2(me.x - k.x, me.z - k.z), dt * 7); return; }
        if (k.path && k.path.length) { if (dist(k) < .55 && !c.lesson) { k.spd = 0; return; } if (walk(k, k.path[0][0], k.path[0][1], k.home ? 2 : k.v, dt)) k.path.shift(); if (!k.path.length && k.home) { k.home = 0; sit(k); } return; }
        k.spd = 0; k.w8 = (k.w8 || 0) - dt; if (k.w8 > 0) return; k.w8 = 1 + R() * 5; if (R() < .55) { k.e ^= 1; } else k.a = clamp(k.a + (R() < .5 ? 1 : -1), 0, 3); k.path = [ax(r, k)];
      }); }
  }
  function dist(a) { return Math.abs((a.y || 0) - me.y) > 1.6 ? 99 : Math.hypot(a.x - me.x, a.z - me.z); }
  var greeted = {};

  /* ---------- 놀이 1: 축구 (school-soccer.js) ---------- */
  var F = { on: false, view: 0, team: [], B: {} }, crowdAt = -9;
  function sticks() { if (busy) return { f: 0, r: 0 }; return { f: clamp((key.KeyW || key.ArrowUp ? 1 : 0) - (key.KeyS || key.ArrowDown ? 1 : 0) - stick.y, -1, 1), r: clamp((key.KeyD || key.ArrowRight ? 1 : 0) - (key.KeyA || key.ArrowLeft ? 1 : 0) + stick.x, -1, 1) }; }
  function crowdSay(t) { if (!AC || now - crowdAt < (t === '와아! 골이다!' ? .3 : 2.4)) return; var d = Math.hypot(me.x - W.pitch.cx, me.z - W.pitch.cz); if (!F || !F.on || quiz) return; crowdAt = now; speakKo('crowd', 'crowd', t, null, null, .5 * Math.min(1, 34 / Math.max(34, d))); }
  function socSnd() { var o = {}; Object.keys(snd).forEach(function (k) { o[k] = function () { if (F && F.on) snd[k](); }; }); return o; }   // 축구장을 떠나면 축구 소리는 나지 않는다
  function soccerInit() { F = window.Soccer({ T: T, W: W, P: P, me: me, S: S, snd: socSnd(), drumLoad: function () { dkLoad(); }, drum: function () { goalDrum(); }, viewed: function () { viewed(); }, hush: function () { stopVoice('crowd'); vNow.crowdT = null; }, scene: sc, cam: cam, ball: ball, save: save, hud: hud, popup: popup, pow: pow, stick: sticks, looking: function () { return look.id !== null && look.drag && now - look.mv < 1.2 || document.pointerLockElement === cv; }, crowd: crowdSay, say: say, meCall: function () { speakKo('me', 'me', '여기! 패스해!'); } }); F.init(); }

  /* ---------- 놀이 2: 농구 ---------- */
  var K = { on: false, t: 0, s: 0, ch: 0, fly: null }, bx = { x: 0, y: 0, z: 0 };
  function inBasket() { return me.y < .5 && me.y > -1 && me.x > -7.5 && me.x < 15.6 && me.z > -51.5 && me.z < -34; }
  function hoopD() { return Math.hypot(W.bas.x - me.x, W.bas.z - me.z); }
  function needP() { return clamp(.34 + hoopD() * .055, .4, .95); }
  function throwBall() {
    var p = K.ch, n = needP(), d = hoopD(), err = p - n, a1 = Math.atan2(W.bas.x - me.x, W.bas.z - me.z), df = Math.atan2(Math.sin(me.yaw - a1), Math.cos(me.yaw - a1)); if (Math.abs(df) < .45) df *= .12; if (!K.on) { K.vs = null; K.on = true; K.t = 60; K.s = 0; snd.whistle(); }
    var good = Math.abs(err) < .062 && Math.abs(df) < .05, L = good ? d : d * (1 + clamp(err * 1.4, -.5, .4)), y0 = me.y + S.cm / 100 * 1.02, t = .75 + d * .055, y1 = good ? W.bas.y : W.bas.y + .06; K.fly = { x: me.x + Math.sin(me.yaw) * .4, y: y0, z: me.z + Math.cos(me.yaw) * .4, t: 0, T: t, good: good, three: d > 6.6 }; var tx = me.x + Math.sin(a1 + df) * L, tz = me.z + Math.cos(a1 + df) * L, f = K.fly; f.vx = (tx - f.x) / t; f.vz = (tz - f.z) / t; f.vy = (y1 - y0) / t + 4.9 * t; snd.jump();
  }
  function stepBasket(dt) {
    var here = inBasket(), f = K.fly; bball.visible = here || Math.hypot(me.x - 4, me.z + 43) < 40; if (!here && K.on) endBasket(true); if (K.on) { K.t -= dt; if (K.t <= 0 && !f) endBasket(); }
    if (aHold && here && !f && mode === 'basket') { K.up = (K.up || 0) + dt; var c = K.up * .85 % 2; K.ch = c < 1 ? c : 2 - c; pow(K.ch, needP()); } else if (K.up && !aHold) { K.up = 0; pow(null); }
    if (f) { f.t += dt; f.vy -= 9.8 * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt; bball.rotation.x -= dt * 7;
      if (!f.hit && f.vy < 0 && f.y < W.bas.y + .05) { f.hit = 1; if (f.good) { K.s += f.three ? 3 : 2; f.x = W.bas.x; f.z = W.bas.z; f.vx = f.vz = 0; f.vy = -2; snd.net(); snd.ok(); popup(f.three ? '3점!' : '골인!'); } else { var q = Math.hypot(f.x - W.bas.x, f.z - W.bas.z); if (q < .75) { snd.rim(); f.vy = 2.4; f.vx = (R() - .7) * 3; f.vz = (R() - .5) * 4; } } }
      if (f.x > 14.05 && f.y > 2.5 && f.y < 3.8 && Math.abs(f.z - W.bas.z) < 1 && f.vx > 0) { f.vx *= -.45; snd.bounce(); } if (f.x > 15.6) f.vx = -Math.abs(f.vx) * .5; if (f.y < .13) { f.y = .13; f.vy = Math.abs(f.vy) * .55; f.n = (f.n || 0) + 1; snd.bounce(); if (f.n > 1) K.fly = null; } if (f.hit && f.t > f.T + .55) K.fly = null;
      bball.position.set(f.x, f.y, f.z);
    } else if (here) { var s = Math.sin(me.yaw), c2 = Math.cos(me.yaw), up2 = K.up ? 1 : 0; bball.position.set(me.x + s * .62 - c2 * .2, me.y + (up2 ? S.cm / 100 * .9 : .62 + Math.abs(Math.sin(now * 5)) * .32 * (me.spd > .3 ? 1 : .15)), me.z + c2 * .62 + s * .2); } else bball.position.set(5, .13, -46); stepVs(dt);
  }
  function endBasket(q) { K.on = false; if (!q) { snd.whistle(); snd.yay(); var vs = K.vs; if (vs ? K.s > K.fs : K.s >= 10) { S.win.basket++; save(); } if (vs) { var w = K.s > K.fs ? '내가 이겼다!' : K.s < K.fs ? '친구가 이겼어요!' : '비겼다!'; say(vs, '친구', K.s > K.fs ? '와, 너 농구 진짜 잘한다!' : K.s < K.fs ? '내가 이겼다! 다음에 또 하자!' : '똑같이 넣었네! 또 하자!', 3.4); popup(K.s + ' : ' + K.fs + ' ' + w, 3.4); } else popup(K.s + '점! ' + (K.s >= 20 ? '농구 스타!' : K.s >= 10 ? '참 잘했어요!' : '한 번 더 해 봐요!'), 3); window.JaeyTime && JaeyTime.stageEnd(); } }

  /* ---------- 놀이 3: 배드민턴 ---------- */
  var M = { on: false, s: [0, 0], rally: 0 }, rival;
  function inBad() { var b = W.bad; return me.y < .5 && me.x > b.x - 8.5 && me.x < b.x + 8 && Math.abs(me.z - b.z) < 4.6; }
  function badInit() { do rival = P.kid(R, 1.42); while (rival.girl); P.add(rival); rival.vo = 'b2'; rival.shirt = 0x8a63c9; rival.x = W.bad.x - 4; rival.z = W.bad.z; rival.ry = Math.PI / 2; rival.name = '배드민턴 친구'; }
  function shoot(from, tx, tz, t, y0) { M.f = { x0: from.x, z0: from.z, y0: y0, x1: tx, z1: tz, t: 0, T: t, toMe: from === rival }; ring.visible = M.f.toMe; ring.position.set(tx, .035, tz); shut.visible = true; snd.racket(); }
  function serve() { M.rally = 0; M.wait = 0; var b = W.bad; shoot(rival, b.x + 3 + R() * 2, b.z + (R() - .5) * 3, 1.9, 1.5); }
  function shY(f) { var k = f.t / f.T; return f.y0 * (1 - k) + 4 * (1.5 + f.T * .75) * k * (1 - k); }
  function stepBad(dt) {
    var b = W.bad, near = Math.hypot(me.x - b.x, me.z - b.z) < 45; rival.hide = !near || me.y > 2; if (racket.sw > 0) { racket.sw -= dt * 3.4; racket.rotation.x = -Math.sin(Math.max(0, racket.sw) * Math.PI) * 1.3; } racket.visible = M.on; if (!M.on) { shut.visible = ring.visible = false; if (near) { rival.spd = 0; face(rival, Math.atan2(me.x - rival.x, me.z - rival.z), dt * 2); } return; }
    if (!inBad()) { M.on = false; say(rival, rival.name, '다음에 또 치자!', 2); return; } if (me.x < b.x + .5) me.x = b.x + .5;
    if (M.wait > 0) { M.wait -= dt; rival.cheer = M.wait > .4 && M.lost ? 1 : 0; if (M.wait <= 0) { if (Math.max(M.s[0], M.s[1]) >= 5) { var w = M.s[0] > M.s[1]; M.on = false; rival.cheer = 0; if (w) { S.win.badminton++; save(); snd.yay(); } say(rival, rival.name, w ? '졌다! 너 정말 잘 친다!' : '내가 이겼다! 한 판 더?', 3.4); window.JaeyTime && JaeyTime.stageEnd(); } else serve(); } return; }
    var f = M.f; if (!f) return; f.t += dt; var k = f.t / f.T; shut.position.set(f.x0 + (f.x1 - f.x0) * k, Math.max(.05, shY(f)), f.z0 + (f.z1 - f.z0) * k); shut.rotation.z = (f.toMe ? -1 : 1) * (k < .5 ? 1.2 : 2.4);
    if (f.toMe) { ring.scale.setScalar(1.7 - k * .7); ring.material.color.setHex(k > .62 ? 0x58e07a : 0xffd166); walk(rival, b.x - 4, b.z, 2.4, dt); if (rival.spd === 0) face(rival, Math.PI / 2, dt * 5); if (k >= 1) point(1); }
    else { if (!f.miss || k < .6) walk(rival, f.x1 - .3, f.z1, 4.2, dt); if (k > .8 && !f.miss) { M.rally++; shoot(rival, b.x + 1.8 + R() * 4.2, b.z + (R() - .5) * 5, Math.max(1.15, 1.75 - M.rally * .05), 1.6); } else if (k >= 1) point(0); }
  }
  function swing() { racket.sw = 1; var f = M.f; if (!f || !f.toMe || M.wait > 0) return; var k = f.t / f.T, d = Math.hypot(f.x1 - me.x, f.z1 - me.z), y = shY(f); if (k > .55 && d < 1.9 && y < 3) { var b = W.bad, aim = clamp(Math.sin(me.yaw + Math.PI / 2) * -4, -2.6, 2.6), z = clamp(b.z + Math.cos(me.yaw) * 5 + (R() - .5) * 2, b.z - 2.7, b.z + 2.7); M.rally++; shoot(me, b.x - 1.6 - R() * 4.6, z, 1.5, 1.5); M.f.miss = R() < .13 + M.rally * .035 + (k > .75 && k < .92 ? .13 : 0); } }
  function point(w) { M.s[w]++; M.lost = w; M.wait = 1.4; ring.visible = false; M.f = null; shut.visible = false; w ? snd.no() : snd.ok(); popup(w ? '아깝다!' : '득점!'); }

  /* ---------- 놀이: 탁구 (school-pong.js) — 지하 탁구장에 들어가면 바로 시작 ---------- */
  var PP = { on: false, step: function () { } };
  function pongInit() { if (!window.SchoolPong || !W.pong) return; PP = window.SchoolPong({ T: T, W: W, P: P, S: S, me: me, scene: sc, cam: cam, cv: cv, stick: sticks, snd: snd, popup: popup, say: say, save: save, audio: audio, KC: KC, busy: function () { return busy; }, name: function () { return user ? user.n : '나'; }, girl: function () { return !!(user && user.g); }, hit: function (t) { pang(t, 50, 30); }, free: function () { return started && !RD.on && !playing(); }, joined: function () { awStop(); endAsk(); lockOff(); }, ended: function () { return !!(window.JaeyTime && JaeyTime.stageEnd()); } }); }

  /* ---------- 놀이 4: 숨바꼭질 ---------- */
  var H = { on: false, kids: [], t: 0, n: 0 };
  function inBack() { return me.y < .5 && me.y > -1 && me.x > -76 && me.x < 14 && me.z < -38 && me.z > -67 && !W.where(me.x, me.y, me.z); }
  function hideInit() { for (var i = 0; i < 5; i++) { var a = P.add(P.kid(R, 1.25 + R() * .2)); a.x = -52 + i * 1.3; a.z = -40.8 - (i % 2) * .8; a.ry = .5; a.hs = 1; H.kids.push(a); } }
  function hideStart() { freeze(true); $('count').classList.add('on'); H.c = 5; $('cn').textContent = 5; snd.tick(); H.iv = setInterval(function () { H.c--; if (H.c > 0) { $('cn').textContent = H.c; snd.tick(); return; } clearInterval(H.iv); $('count').classList.remove('on'); freeze(false); var l = W.hide.slice(); H.kids.forEach(function (a) { var s = l.splice(Math.floor(R() * l.length), 1)[0]; a.x = s.x; a.z = s.z; a.spd = 0; a.found = false; a.cheer = 0; a.ry = R() * 6; }); H.on = true; H.t = 90; H.n = 0; H.g = 6; snd.whistle(); popup('다 숨었다! 찾아 보세요', 2.4); }, 800); }
  function stepHide(dt) {
    var near = Math.hypot(me.x + 40, me.z + 50) < 90 && me.y < 2; H.kids.forEach(function (a, i) { a.hide = !near; if (H.on) { if (a.found) { a.cheer = Math.max(0, (a.cheer || 0) - dt); if (dist(a) > 2 + i * .5) walk(a, me.x, me.z, 3.6, dt); else a.spd = 0; } } else if (!a.stop || a.stop < 0) { a.w8 = (a.w8 || 0) - dt; if (a.w8 < 0) { a.w8 = 2 + R() * 4; a.tx = -55 + R() * 7; a.tz = -40 - R() * 2; } if (a.tx) walk(a, a.tx, a.tz, 1.3, dt); } else { a.stop -= dt; a.spd = 0; face(a, Math.atan2(me.x - a.x, me.z - a.z), dt * 6); } }); if (!H.on) return;
    H.t -= dt; H.g -= dt; if (H.g < 0) { H.g = 7; var q = H.kids.filter(function (a) { return !a.found; }).sort(function (a, b) { return dist(a) - dist(b); })[0]; if (q) { say(q, '어디선가', '킥킥킥!', 1.8); } }
    if (H.t <= 0 || H.n >= 5) { H.on = false; var w = H.n >= 5; if (w) { S.win.hide++; save(); snd.yay(); } else snd.no(); popup(w ? '모두 찾았다! 술래 만점!' : H.n + '명 찾았어요! 못 찾겠다 꾀꼬리~', 3.4); window.JaeyTime && JaeyTime.stageEnd(); }
  }

  /* ========== 사용자 ==========
   * 재이·해빈: 관리자 비밀번호를 한 번 넣은 기기에서만 열리고, 기록은 모든 기기가 같이 쓴다(이 기기 + 공유 저장소)
   * 게스트: 비밀번호 없이, 이 기기에만 저장되고 이 기기에만 보인다 */
  var UKEY = 'jaey-school-users', users = [{ n: '재이', g: 0 }, { n: '해빈', g: 1 }], user = null, started = false, FAM = { '재이': 1, '해빈': 1 }, AKEY = 'jaey-admin', PINH = 2232784504; function isAdmin() { try { return localStorage.getItem(AKEY) === String(PINH) || isAdmin.ok; } catch (e) { return isAdmin.ok; } } function guest(u) { return !FAM[u.n]; }
  function fresh() { return { opt: { all: 0, lv: 0, fs: 1, ms: 1 }, iq: 0, dn: 0, pe: 0, cm: 140, next: 0, cycle: 1, ok: 0, day: '', grow: 0, seen: [], win: { soccer: 0, basket: 0, badminton: 0, hide: 0, box: 0, rps: 0, fit: 0, pong: 0 }, en: 100, pt: 0, ev: 0, due: [], lunch: 0, box: 0, mus: {}, sci: {}, kn: {}, fc: {}, st: {}, lg: [], rp: {}, ai: null, ts: 0 }; }
  function uKey(u) { return 'jaey-school-u-' + u.n; } function uDoc(u) { return 'schoolgame/u-' + hash(u.n).toString(36); }
  function addUsers(l) { (l || []).forEach(function (u) { if (u && u.n && !users.some(function (v) { return v.n === String(u.n); })) users.push({ n: String(u.n).slice(0, 8), g: u.g ? 1 : 0, here: 1 }); }); }
  try { addUsers(JSON.parse(localStorage.getItem(UKEY) || '[]').filter(function (u) { return u && (u.here || localStorage.getItem('jaey-school-u-' + u.n)); })); } catch (e) { }
  function saveUsers() { try { localStorage.setItem(UKEY, JSON.stringify(users)); } catch (e) { } }
  function readLocal(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function setUser(u) {
    if (user && user !== u && started) save(); user = u; synced = false; var f = fresh(); for (var k in f) S[k] = f[k]; if (u.n === '재이') merge(readLocal('jaey-school-1')); merge(readLocal(uKey(u))); hud(); pull();
  }
  // 저장소에서 이 사용자의 기록을 받아 합친다(높은 쪽이 남는다)
  function pull() {
    if (!db || !user || guest(user)) return; var u = user, get = function (p) { return db.doc(p).get().then(function (x) { if (user === u && x && x.exists !== false && x.data) merge(x.data()); return true; }, function () { return false; }); };
    Promise.all([get(uDoc(u)), u.n === '재이' ? get('schoolgame/save') : true]).then(function (r) { if (user !== u) return; synced = !!r[0]; hud(); if (synced) save(); });
  }
  function peek(u) { var o = readLocal(uKey(u)) || (u.n === '재이' ? readLocal('jaey-school-1') : null); return o || {}; }
  function login() {
    var L = $('users'); L.innerHTML = ''; $('go').style.display = 'none'; L.style.display = 'flex'; $('newu').style.display = 'none'; $('pin').style.display = 'none'; $('lt').textContent = '누가 등교하나요?';
    users.forEach(function (u) { var o = peek(u), b = document.createElement('button'), n = ((+o.cycle || 1) - 1) * 60 + (+o.next || 0); b.className = 'ub ' + (u.g ? 'g' : 'b'); var i = document.createElement('b'); i.textContent = u.n; b.appendChild(i); b.appendChild(document.createTextNode(n || o.iq ? '통과 ' + n + '반 · 지능 ' + (o.iq || 0) : '처음 왔어요')); if (FAM[u.n] && !isAdmin()) { b.lastChild.textContent = '🔒 관리자'; b.onclick = function () { pin(function () { enter(u); }); }; } else b.onclick = function () { enter(u); }; if (guest(u)) b.lastChild.textContent = '게스트 · ' + b.lastChild.textContent; L.appendChild(b); });
    var p = document.createElement('button'); p.className = 'ub add'; p.textContent = '+ 새 게스트'; p.onclick = function () { L.style.display = 'none'; $('newu').style.display = 'flex'; $('un').value = ''; $('lt').textContent = '이름을 쓰고 남자·여자를 골라요'; $('un').focus(); }; L.appendChild(p); if (TC) { var q = document.createElement('button'); q.className = 'ub add'; q.textContent = '부모님 보고'; q.onclick = function () { if (isAdmin()) report(); else pin(report); }; L.appendChild(q); }
  }
  function addNew(g) { var n = $('un').value.trim().slice(0, 8); if (!n) { $('un').focus(); return; } var u = users.filter(function (v) { return v.n === n; })[0]; if (!u) { u = { n: n, g: g, here: 1 }; users.push(u); saveUsers(); } $('un').blur(); login(); }
  $('ub').onclick = function () { addNew(0); }; $('ug').onclick = function () { addNew(1); }; $('ux').onclick = login;
  // 관리자 비밀번호: 맞으면 이 기기가 기억한다
  function pin(then) {
    var v = '', P = $('pin'), d = $('pd'), k = $('pk'); $('users').style.display = 'none'; P.style.display = 'grid'; $('lt').textContent = '관리자 비밀번호를 눌러 주세요'; d.textContent = '○○○○'; k.innerHTML = ''; ['1', '2', '3', '4', '5', '6', '7', '8', '9', '돌아가기', '0', '⌫'].forEach(function (c) { var b = document.createElement('button'); b.textContent = c; b.onclick = function () {
      if (c === '돌아가기') { login(); return; } if (c === '⌫') v = v.slice(0, -1); else if (v.length < 4) v += c; d.textContent = '●●●●'.slice(0, v.length) + '○○○○'.slice(v.length); if (v.length < 4) return;
      if (hash('jaey:' + v) === PINH) { isAdmin.ok = 1; try { localStorage.setItem(AKEY, String(PINH)); } catch (e) { } login(); then && then(); } else { v = ''; $('lt').textContent = '비밀번호가 달라요. 다시 눌러 주세요'; d.textContent = '○○○○'; } }; k.appendChild(b); });
  }
  function enter(u) { if (FAM[u.n] && !isAdmin()) { pin(function () { enter(u); }); return; } audio(); setUser(u); snd.bell(); focusMe(); $('load').style.display = 'none'; me.x = 70; me.y = 0; me.z = 59; me.yaw = -2.2; me.pit = -.02; greeted = DBG.greeted = {}; dropPal(); inv = null; started = true; freeze(false); popup(u.n + ', 어서 와!', 2.6); setTimeout(function () { if (S.due.length) popup(PL[S.due[0]].bell, 4); }, 3000); }
  function logout() { save(); saveUsers(); closeMap(); freeze(true); started = false; login(); $('load').style.display = 'flex'; }

  /* ---------- 새 대사: 녹음이 없으면 기기의 한국어 목소리로 읽는다 ---------- */
  var koV = null; function tts(t, v) { try { var y = window.speechSynthesis; if (!y || !started) return; if (!koV) koV = y.getVoices().filter(function (o) { return /^ko/i.test(o.lang); })[0] || null; var u = new SpeechSynthesisUtterance(t); u.lang = 'ko-KR'; if (koV) u.voice = koV; v = v || ''; u.pitch = v === 'boss' ? .7 : v.slice(0, 2) === 'tm' ? .85 : v.slice(0, 2) === 'tf' ? 1.15 : v[0] === 'g' ? 1.7 : 1.45; u.rate = 1.05; u.volume = .9; y.cancel(); y.speak(u); } catch (e) { } }

  /* ========== 갈 곳(목표) ========== */
  var PL = {
    lunch: { r: '급식실', go: '급식실로', bell: '점심시간이에요! 지하 1층 급식실로 가요' }, music: { r: '음악실', go: '음악실로', bell: '음악 시간이에요! 7층 음악실로 가요' }, science: { r: '과학실', go: '과학실로', bell: '과학 시간이에요! 7층 과학실로 가요' },
    soccer: { p: [28, 0, -5], go: '운동장으로' }, basket: { p: [6, 0, -42.6], go: '농구장으로' }, bad: { p: [-11.4, 0, -42.6], go: '배드민턴장으로' }, hide: { p: [-51, 0, -44.5], go: '뒤뜰로' },
    box: { r: '복싱장', go: '복싱장으로' }, kids: { r: '키즈카페', go: '키즈카페로' }, play: { r: '놀이방', go: '놀이방으로' }, fit: { r: '헬스장', go: '헬스장으로' }, cafe: { r: '별다방 카페', go: '카페로' }
  };
  var inv = null, pal = null, trail = [];
  function goal() { var k = S.lunch ? 'lunch' : S.due.length ? S.due[0] : inv && inv.k; if (k && k !== 'class') { var p = PL[k]; return { k: k, r: p.r && W.byId[p.r], p: p.p, t: p.go }; } var n = classOf(S.next); return { k: 'class', r: W.byId[n.id], t: n.g + '학년 ' + n.c + '반으로' }; }
  // 가운데 점들을 따라 꺾지 않고, 곧게 갈 수 있는 가장 먼 곳까지 한 번에 간다
  function flat(a, b, y) { var L = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(L / .25), p = { x: 0, y: y, z: 0 }, i; for (i = 1; i <= n; i++) { var X = p.x = a.x + (b.x - a.x) * i / n, Z = p.z = a.z + (b.z - a.z) * i / n; if (Math.abs(W.ground(X, Z, y) - y) > .3) return false; W.collide(p, .3); if (Math.abs(p.x - X) + Math.abs(p.z - Z) > .04) return false; } return true; }
  function taut(q) {
    var o = [], c = { x: me.x, y: me.y, z: me.z }, P = [], i, j, k, n, sum = 0; for (i = 0; i < q.length; i++) { var a = i ? q[i - 1] : c, b = q[i], L = Math.hypot(b.x - a.x, b.z - a.z); if (sum < 45 && Math.abs(a.y - b.y) < .3 && b.lift == null && (!i || a.lift == null)) for (n = Math.floor(L / .6), k = 1; k <= n; k++) if (k * .6 < L - .2) P.push({ x: a.x + (b.x - a.x) * k * .6 / L, y: b.y, z: a.z + (b.z - a.z) * k * .6 / L, mid: 1 }); P.push(b); sum += L; }
    for (i = 0; i < P.length; i = j + 1) { for (j = i; j + 1 < P.length && P[j].lift == null && Math.abs(P[j + 1].y - c.y) < .3; j++); for (; j > i; j--) if (Math.abs(P[j].y - c.y) < .3 && flat(c, P[j], P[j].y) && !W.cross(c, P[j])) break; o.push(P[j]); c = P[j]; } return o;
  }
  function goalPath(g) { var a = curRoom && curRoom.nIn && curRoom !== g.r ? curRoom.nIn : me, T1 = g.r ? g.r.nIn : nearNode(g.p), q = W.path(a, T1) || []; q = q.slice(); if (a === me && q.length > 1) { var u = q[0], v = q[1]; if (Math.abs(u.y - v.y) < .3 && Math.abs(me.y - v.y) < .4 && Math.hypot(me.x - v.x, me.z - v.z) < Math.hypot(u.x - v.x, u.z - v.z) && !W.cross(me, v)) q.shift(); } if (g.p) q.push({ x: g.p[0], y: g.p[1], z: g.p[2], end: 1 }); return taut(q); }
  function nearNode(p) { var b = null, d = 1e9; W.nodes.forEach(function (n) { var q = Math.hypot(n.x - p[0], n.z - p[2]) + Math.abs(n.y - p[1]) * 12; if (n.e.length && q < d) { d = q; b = n; } }); return b; }
  // 그 방에서 설 자리: 선생님 바로 앞
  function frontOf(r) {
    var c = crowd[r.id], t = c && c.teacher, s = r.s; if (r.front) return { x: r.front.x, z: r.front.z, lx: t ? t.x : r.front.x + Math.sin(r.front.yaw), lz: t ? t.z : r.front.z + Math.cos(r.front.yaw) };
    if (r.type === 'class') { var tx = t ? t.x : r.X(1.25), tz = t ? t.z : r.Z(r.D / 2 - 1.2); return { x: r.X(1.45), z: tz - s * 1.15, lx: tx, lz: tz }; }
    var k = t || r.teach || r.spot; return k ? { x: k.x + Math.sin(k.ry0 != null ? k.ry0 : k.ry) * 1.2, z: k.z + Math.cos(k.ry0 != null ? k.ry0 : k.ry) * 1.2, lx: k.x, lz: k.z } : { x: r.nIn.x, z: r.nIn.z, lx: r.X(r.w / 2), lz: r.Z(4) };
  }

  /* ========== 목표 단추를 누르고 있으면 저절로 걷기 ========== */
  var AW = { on: false, q: [], i: 0 };
  function playing() { return F.on || M.on || H.on || K.on || BX.on || PP.on; }
  /* 화면을 짧게 누르면 그곳으로 걸어간다. 사람을 누르면 인사·이야기, 칠판이나 바로 앞 물건을 누르면 그 자리의 일(문제 풀기 등) */
  function sight(cx, cy) {
    var d = new T.Vector3(cx / innerWidth * 2 - 1, 1 - cy / innerHeight * 2, .5).unproject(cam).sub(cam.position).normalize(), o = cam.position, L = Math.hypot(d.x, d.z) || 1e-3, st = .1, x, y, z, k, t, h = { t: 40 / Math.max(L, .3), wall: 0, who: null }, ins = W.where(me.x, me.y, me.z);
    for (t = st; t * L < 40 && t < 60; t += st) { x = o.x + d.x * t; y = o.y + d.y * t; z = o.z + d.z * t; if (y <= W.ground(x, z, y + .1) + .02) { h.t = t; break; } if (ins && y > me.y + 2.75) { h.t = t; h.wall = 1; break; } var l = W.grid.get(Math.floor(x / 4) * 1000 + Math.floor(z / 4)); if (l) for (k = 0; k < l.length; k++) { var c = l[k]; if (x > c.x0 && x < c.x1 && z > c.z0 && z < c.z1 && y > c.y0 && y < c.y1) { h.wall = 1; break; } } if (h.wall) { h.t = t; break; } }
    teachers().concat(kidsAll()).forEach(function (a) { if (a.hide || dist(a) > 40) return; var ax = a.x - o.x, az = a.z - o.z, u = (ax * d.x + az * d.z) / (L * L), px = o.x + d.x * u - a.x, pz = o.z + d.z * u - a.z, py = o.y + d.y * u - (a.y || 0); if (u > 0 && u < h.t && Math.hypot(px, pz) < .32 && py > -.05 && py < (a.h || 1.3) * 1.12) { h.t = u; h.who = a; h.wall = 0; } });
    h.x = o.x + d.x * h.t; h.y = o.y + d.y * h.t; h.z = o.z + d.z * h.t; h.L = h.t * L; return h;
  }
  function tapAt(cx, cy) {
    if (busy || RD.on || !started) return; decide(); if (playing() || HOLD[mode]) { aDown(); aUp(); return; } var h = sight(cx, cy), e;
    if (h.who && h.L < 3.3) { aDown(); aUp(); return; }
    if (h.wall && mode !== 'hi' && mode !== 'talk' && mode !== 'bow' && (mode === 'quiz' ? Math.abs(h.x - curRoom.X(0)) < 1.4 : h.L < 3.5)) { aDown(); aUp(); return; }
    var k = Math.max(0, h.L - (h.who ? 1.3 : h.wall ? .35 : 0)) / (h.L || 1), q = null, m; for (m = 1; m > .2 && !q; m -= .2) { e = { x: me.x + (h.x - me.x) * k * m, y: me.y, z: me.z + (h.z - me.z) * k * m }; if (Math.hypot(e.x - me.x, e.z - me.z) < .3) break; if (Math.abs(h.y - me.y) > .5 && !h.wall && !h.who) { e.y = h.y; q = [e]; } else q = W.local(me, e, me.y); }
    if (!q || !q.length) return; awStop(); AW.on = true; AW.tap = 1; AW.q = q; AW.i = 0; AW.bd = 1e9; AW.st = 0; AW.last = 0; AW.fix = 0; AW.thru = 0;
  }
  function awStart() { if (F.on && !busy) { F.exit(); lockOff(); } if (PP.on && !busy) PP.exit(); if (busy || playing() || !started) return; AW.on = true; AW.tap = 0; $('goal').classList.add('on'); $('goal2').classList.add('on'); awPlan(); }
  function awStop() { AW.on = false; AW.tap = 0; AW.q = []; $('goal').classList.remove('on'); $('goal2').classList.remove('on'); }
  function awPlan() {
    var g = goal(); AW.g = g; AW.i = 0; AW.bd = 1e9; AW.st = 0; AW.last = 0; AW.thru = 0; curRoom = W.roomAt(me.x, me.y, me.z);
    if (g.r && curRoom === g.r) { var f = frontOf(g.r); AW.f = f; AW.last = 1; AW.q = Math.hypot(f.x - me.x, f.z - me.z) < .5 ? [] : round(W.local(me, f, g.r.y) || [f]); return; }
    var q = goalPath(g); if (q.length && Math.abs(q[0].y - me.y) < .4) { var l = Math.hypot(q[0].x - me.x, q[0].z - me.z) > .7 ? W.local(me, q[0], me.y) : null; if (l) q = l.concat(q.slice(1).length ? [q[0]].concat(q.slice(1)) : [q[0]]); }
    if (g.p && q.length > 1) { var e = q.pop(), b = q[q.length - 1], m = W.local(b, e, e.y); q = q.concat(m || [e]); } AW.q = round(doorWay(g, q));
  }
  // 교실로 들어갈 때: 문 바로 앞에서 꺾지 않게 복도 가운데를 거쳐 들어가고, 선생님 앞까지 한 길로 잇는다
  function doorWay(g, q) {
    var R0 = g.r, a = R0 && R0.nIn, o = R0 && R0.nOut, e = q[q.length - 1]; if (!a || !e || Math.hypot(e.x - a.x, e.z - a.z) > .1 || Math.abs(e.y - a.y) > .3) return q;
    if (o && Math.abs(o.y - a.y) < .3 && !(Math.abs(me.y - a.y) < .4 && Math.hypot(me.x - o.x, me.z - o.z) < 1)) { var k = q.length - 1; while (k > 0 && q[k - 1].lift == null && Math.abs(q[k - 1].y - o.y) < .3 && Math.hypot(q[k - 1].x - o.x, q[k - 1].z - o.z) < 2.4) k--; var b = k ? q[k - 1] : me; if (b.lift == null && Math.abs(b.y - o.y) < .4 && flat(b, o, o.y)) q = q.slice(0, k).concat([{ x: o.x, y: o.y, z: o.z }, e]); }
    var f = frontOf(R0), m = R0.type === 'class' && W.local(a, f, R0.y); if (m) { q = q.concat(m); AW.f = f; AW.thru = 1; } return q;
  }
  // 모퉁이를 둥글게: 꺾이는 점의 앞뒤를 곡선으로 잇는다. 벽이나 책상에 닿으면 곡선을 줄인다
  function round(q) {
    var o = [], i, j, d, c = me; for (i = 0; i < q.length; i++) {
      var p = q[i], n = q[i + 1], ok = false; if (n && p.lift == null && n.lift == null && Math.abs(c.y - p.y) < .4 && Math.abs(n.y - p.y) < .3) {
        var ax = c.x - p.x, az = c.z - p.z, bx = n.x - p.x, bz = n.z - p.z, A = Math.hypot(ax, az), B = Math.hypot(bx, bz), cs = A && B ? (ax * bx + az * bz) / A / B : -1;
        if (cs > -.97) for (d = Math.min(1.7, A * .9, B * .55); d > .25 && !ok; d *= .75) { var l = [], u = { x: p.x + ax / A * d, y: p.y, z: p.z + az / A * d }, w = u; l.push(u); ok = true; for (j = 1; j <= 7 && ok; j++) { var t = j / 7, s = 1 - t, v = { x: s * s * u.x + 2 * s * t * p.x + t * t * (p.x + bx / B * d), y: p.y, z: s * s * u.z + 2 * s * t * p.z + t * t * (p.z + bz / B * d) }; if (!flat(w, v, p.y) || !W.clear(v, 0, 0, .3)) ok = false; l.push(v); w = v; } }
      } if (ok) { o = o.concat(l); c = l[l.length - 1]; } else { o.push(p); c = p; }
    } return o;
  }
  // 조금 앞의 길을 보며 돈다
  function ahead(p, L) { var i = AW.i, q = AW.q; while (L < .7 && q[i + 1] && q[i + 1].lift == null && Math.abs(q[i + 1].y - p.y) < .3) { L += Math.hypot(q[i + 1].x - q[i].x, q[i + 1].z - q[i].z); i++; } return q[i]; }
  function turnTo(r, dt, sp) { var d = r - me.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); me.yaw += clamp(d, -sp * dt, sp * dt); return Math.abs(d); }
  function awStep(dt) {
    if (RD.on) return [0, 0, 0]; if (playing()) { awStop(); return [0, 0, 0]; } var g = AW.tap ? null : goal(); if (g && AW.thru && !AW.last && g.r === AW.g.r && curRoom === g.r) AW.last = 1; if (g && (g.k !== AW.g.k || g.r !== AW.g.r || (g.r && curRoom === g.r && !AW.last))) awPlan();
    if (!AW.tap || look.id === null) me.pit += (0 - me.pit) * Math.min(1, dt * 3); var p = AW.q[AW.i]; while (p && Math.hypot(p.x - me.x, p.z - me.z) < (AW.last ? .16 : .32) && Math.abs((p.y == null ? me.y : p.y) - me.y) < 1.2) { var nx = AW.q[AW.i + 1]; if (p.lift != null && nx && nx.lift != null) { var k = AW.i + 1; while (AW.q[k + 1] && AW.q[k + 1].lift != null) k++; ride(AW.q[k].lift); AW.i = k + 1; AW.bd = 1e9; return [0, 0, 0]; } AW.i++; AW.bd = 1e9; AW.st = 0; p = AW.q[AW.i]; }
    if (!p) { if (AW.tap) { awStop(); return [0, 0, 0]; } if (AW.last) { turnTo(Math.atan2(AW.f.lx - me.x, AW.f.lz - me.z), dt, 2.6); if (!AW.said) { AW.said = 1; snd.ok(); } var f = frontOf(AW.g.r); if (AW.g.r.type === 'class' && Math.hypot(f.x - me.x, f.z - me.z) > .9) awPlan(); } else if (AW.g.p) { } else awPlan(); return [0, 0, 0]; } AW.said = 0;
    var dx = p.x - me.x, dz = p.z - me.z, L = Math.hypot(dx, dz), hp = AW.tap ? p : ahead(p, L), a = AW.tap && look.id !== null ? 0 : turnTo(Math.atan2(hp.x - me.x, hp.z - me.z), dt, 2.6); if (L < AW.bd - .05) { AW.bd = L; AW.st = 0; } else if (a < .7 && (AW.st += dt) > .9) { AW.st = 0; AW.bd = 1e9; if (AW.tap && AW.fix > 2) { awStop(); return [0, 0, 0]; } var l = W.local(me, p, me.y); if (l && (AW.fix = (AW.fix || 0) + 1) % 3) AW.q = l.concat(AW.q.slice(AW.i)); else { AW.i++; } if (l) AW.i = 0; return [0, 0, 0]; }
    var v = a > 1 ? 0 : (AW.last ? 1.9 : AW.tap ? 3.7 : 2.9) * clamp(1.25 - a, .4, 1); return [dx / L * v, dz / L * v, Math.min(v, L / dt)];
  }
  ['goal', 'goal2'].forEach(function (id) { var b = $(id); b.addEventListener('pointerdown', function (e) { e.preventDefault(); audio(); try { b.setPointerCapture(e.pointerId); } catch (x) { } awStart(); }); ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (n) { b.addEventListener(n, awStop); }); }); addEventListener('blur', awStop);

  /* ========== 화면을 누르고 있으면 걷기(가운데=앞, 왼쪽·오른쪽=옆으로) ========== */
  function holdDir() { if (look.id === null || !look.touch || look.drag || now - look.t0 < .16) return 0; var u = look.x0 / innerWidth; return u < .38 ? -1 : u > .64 ? 1 : 2; }
  // 앞이 막히면 옆으로 조금 비켜 가기
  var side = 1; function steer(dx, dz, max) { var L = Math.hypot(dx, dz); if (!L) return [dx, dz]; var ux = dx / L * .6, uz = dz / L * .6; if (W.clear(me, ux, uz)) return [dx, dz]; for (var a = .35; a <= max; a += .35) for (var k = 0; k < 2; k++) { var t = a * (k ? -side : side), c = Math.cos(t), s = Math.sin(t); if (W.clear(me, ux * c - uz * s, ux * s + uz * c)) { if (k) side = -side; return [dx * c - dz * s, dx * s + dz * c]; } } return [dx, dz]; }
  // 하늘을 3초 넘게 보고 있으면 천천히 앞으로
  var skyT = 0; function skyBack(dt) { if (K.on || M.on || BX.on || (look.id !== null && look.drag && now - look.mv < .4)) { if (me.pit < .5) skyT = 0; } if (me.pit > .5) skyT += dt; else if (skyT < 3) skyT = 0; if (skyT >= 3 && !K.on && !M.on) { me.pit -= me.pit * Math.min(1, dt * 1.6); if (me.pit < .02) { me.pit = 0; skyT = 0; } } }

  /* ========== 엘리베이터 ========== */
  var RD = { on: false }, doorL, doorR;
  function liftInit() { var m = new T.MeshLambertMaterial({ color: 0xb4bec7 }), g = new T.BoxGeometry(.8, 2.3, .06); doorL = new T.Mesh(g, m); doorR = new T.Mesh(g, m); sc.add(doorL, doorR); doorL.visible = doorR.visible = false; }
  function ride(to) { var a = Math.round(me.y / W.H); if (to === a || RD.on) return; RD = { on: true, a: a, b: to, t: 0, T: 2.2 + Math.abs(to - a) * .45, sw: false }; tone(880, 0, .3, .15); }
  function stepRide(dt) {
    var r = RD; if (!r.on) { doorL.visible = doorR.visible = false; return; } r.t += dt * 2; me.x += (W.liftX - me.x) * Math.min(1, dt * 5); me.z += (W.liftZ - me.z) * Math.min(1, dt * 5); me.spd = 0; turnTo(Math.PI, dt, 3); me.pit *= 1 - Math.min(1, dt * 3);
    var c = clamp(Math.min(r.t / .7, (r.T - r.t) / .7), 0, 1), k = clamp((r.t - .8) / (r.T - 1.6), 0, 1), f = Math.round(r.a + (r.b - r.a) * k); popup((r.b > r.a ? '▲ ' : '▼ ') + W.floorName(f), .3); if (f !== r.f) { r.f = f; tone(520, 0, .06, .06); }
    if (!r.sw && r.t > .85) { r.sw = true; me.y = r.b * W.H; me.on = true; me.vy = 0; trail = []; if (pal) { pal.x = W.liftX + .75; pal.z = W.liftZ + .5; pal.y = me.y; } curRoom = W.roomAt(me.x, me.y, me.z); vis(); fillRooms(); }
    doorL.visible = doorR.visible = true; var y = Math.round(me.y / W.H) * W.H + 1.15; doorL.position.set(W.liftX - .4 - (1 - c) * .82, y, W.liftDoor); doorR.position.set(W.liftX + .4 + (1 - c) * .82, y, W.liftDoor); if (r.t >= r.T) { RD = { on: false }; tone(1047, 0, .2, .15); tone(1319, .16, .4, .15); popup(W.floorName(r.b), 1.6); }
  }
  function liftPanel() { var here = Math.round(me.y / W.H), T0 = { '-1': '급식실 · 카페 · 시청각실 · 탁구장', 0: '1학년 · 교장실 · 운동장', 1: '2학년 · 교무실', 2: '3학년 · 보건실', 3: '4학년 · 도서관', 4: '5학년 · 컴퓨터실', 5: '6학년 · 미술실', 6: '음악실 · 과학실 · 놀이방 · 헬스장 · 키즈카페 · 복싱장' }, b = panel('몇 층으로 갈까요?', 'lift'); for (var i = 6; i >= -1; i--) (function (i) { var e = el('button', '<b>' + (i < 0 ? 'B1' : i + 1) + '</b><span>' + T0[i] + '</span>', i === here ? 'here' : ''); e.onclick = function () { closePanel(); ride(i); }; b.appendChild(e); })(i); }

  /* ========== 창(급식·음악·과학·카페…) ========== */
  var PN = null; function panel(title, cls, close) { freeze(true); var p = $('lab'); p.className = 'full on ' + (cls || ''); $('lh').textContent = title; var b = $('lb'); b.innerHTML = ''; PN = { close: close, tick: null }; return b; }
  function closePanel() { if (!PN) return; var c = PN.close; PN = null; dkStop(); $('lab').className = 'full'; freeze(false); if (c) c(); }
  $('lx').onclick = function () { closePanel(); };
  function div(c, h) { return el('div', h == null ? '' : h, c); }
  function btn(t, f, c) { var b = el('button', t, c || ''); b.addEventListener('click', f); return b; }
  function told(t, v) { tts(t.replace(/<[^>]+>/g, ''), v || 'tf1'); return t; }

  /* ---------- 급식 ---------- */
  var MENU = [['현미밥', '미역국', '불고기', '배추김치', '귤'], ['김가루밥', '된장국', '돈가스', '깍두기', '사과'], ['카레밥', '달걀국', '닭강정', '오이무침', '바나나'], ['볶음밥', '콩나물국', '생선구이', '시금치나물', '딸기']];
  function lunch() {
    var m = MENU[new Date().getDate() % 4], n = 0, b = panel('오늘의 급식', 'eat'), msg = div('msg', '음식을 하나씩 눌러 맛있게 먹어요'), e0 = S.en; b.appendChild(msg);
    b.appendChild(SchoolFood.draw(m, function (i) { n++; [0, .22, .44].forEach(function (t, k) { hiss(t, .07, .25 - k * .04, 1300 - k * 80); }); S.en = Math.min(100, e0 + (100 - e0) * n / 5); hud(); msg.textContent = m[i] + ' 냠냠! 에너지가 올라가요'; if (n === 5) { S.en = 100; S.lunch = 0; S.meals = (S.meals || 0) + 1; save(); hud(); snd.yay(); msg.textContent = '깨끗이 비웠어요! 잘 먹었습니다! 에너지가 가득 찼어요'; tts('잘 먹었습니다!', user && user.g ? 'g' : 'b'); if (inv && inv.k === 'lunch') inv = null; dropPal(); setTimeout(function () { closePanel(); window.JaeyTime && JaeyTime.stageEnd(); }, 2800); } })); told('맛있게 먹고 힘내요!');
  }
  function cafe() { var b = panel('별다방 어린이 카페', 'eat'), t = div('tray'), msg = div('msg', '무엇을 주문할까요?'); b.appendChild(msg); b.appendChild(t);[['따뜻한 코코아', '#7a4a2c'], ['딸기우유', '#ff9bb3'], ['망고주스', '#ffb84d'], ['치즈케이크', '#ffe08a'], ['초코쿠키', '#8a5a34']].forEach(function (d) { t.appendChild(btn('<i style="background:' + d[1] + '"></i>' + d[0], function () { msg.textContent = d[0] + ' 나왔습니다! 맛있게 드세요'; told(d[0] + ' 나왔습니다. 맛있게 드세요!'); hiss(0, .5, .1, 2400); snd.ok(); })); }); }

  /* ---------- 상 ---------- */
  function done(kind, id, text) {
    var o = kind === 'music' ? S.mus : S.sci; o[id] = (o[id] || 0) + 1; S.iq += 10; var due = S.due.indexOf(kind) >= 0; S.due = S.due.filter(function (k) { return k !== kind; }); if (inv && inv.k === kind) inv = null; save(); hud(); snd.yay();
    var b = $('lb'); b.innerHTML = ''; b.appendChild(div('big', '미션 통과!')); b.appendChild(div('msg', text + '<br>지능 +10')); b.appendChild(btn('끝', function () { closePanel(); dropPal(); window.JaeyTime && JaeyTime.stageEnd(); }, 'next')); told('미션 통과! 참 잘했어요.'); void due;
  }
  function pickNew(list, o) { var m = Math.min.apply(null, list.map(function (x) { return o[x.id] || 0; })); return pick(list.filter(function (x) { return (o[x.id] || 0) === m; })); }

  /* ========== 음악 시간 ========== */
  var KEYS = ['도', '레', '미', '파', '솔', '라', '시', '도'], KF = [262, 294, 330, 349, 392, 440, 494, 523], KC8 = ['#ff7d6b', '#ff9f4a', '#ffd166', '#8fd46a', '#4fc3a1', '#5bb0f0', '#8f8bea', '#ff7d6b'];
  function pno(i, v) { var f = KF[i]; tone(f, 0, 1.1, .3 * (v || 1), 'triangle'); tone(f * 2, 0, .6, .07 * (v || 1)); tone(f * 3, 0, .3, .03 * (v || 1)); }
  // 녹음된 드럼. 피아노보다 크게, 키우거나 누르지 않고 그대로
  var DK = {}, dkBus = null;
  function dkLoad() { if (!AC || !window.SCHOOL_DRUM || DK.on) return; DK.on = 1; dkBus = AC.createGain(); dkBus.gain.value = .7; dkBus.connect(AC.destination); Object.keys(window.SCHOOL_DRUM).forEach(function (k) { try { var b = atob(window.SCHOOL_DRUM[k]), u = new Uint8Array(b.length), i; for (i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); AC.decodeAudioData(u.buffer, function (x) { DK[k] = x; }, function () { }); } catch (e) { } }); }
  function dk(n, t, v) { if (!AC || !DK[n]) return false; var s = AC.createBufferSource(), a = AC.createGain(); s.buffer = DK[n]; a.gain.value = v; s.connect(a); a.connect(dkBus); s.start(Math.max(t, AC.currentTime)); (DK.live = (DK.live || []).filter(function (o) { return o.t > AC.currentTime - 2; })).push({ s: s, t: t }); return true; }
  function dkStop() { (DK.live || []).forEach(function (o) { try { if (o.t > AC.currentTime) o.s.stop(); } catch (e) { } }); DK.live = []; }
  // 네 박자 드럼: h = 반 박 번호(음수는 시작 전 스틱 딱 딱 딱 딱)
  function groove(h, t) { var w = h % 2 === 0, b = ((h / 2) % 4 + 4) % 4; if (h < 0) { if (w && h >= -8) dk('stick', t, 1) || tone(1175, Math.max(0, t - AC.currentTime), .05, .14); return; } dk('hh', t, w ? .5 : .32); if (!w) return; if (b === 0 || b === 2) dk('kick', t, b ? .85 : 1); else dk('snare', t, .9); }
  // 축구 골 드럼: 녹음된 드럼 그대로, 서로 겹쳐도 깨지지 않게 작게 나눠 친다
  function goalDrum() { if (!AC || !DK.kick) return; var t = AC.currentTime + .12, b = .15; [[0, 'snare', .4], [1, 'snare', .45], [2, 'kick', .55], [3, 'snare', .5], [4, 'snare', .5], [5, 'kick', .55], [6, 'snare', .6], [7, 'snare', .65], [8, 'kick', .6], [8, 'crash', .4], [10, 'kick', .55], [11, 'kick', .55], [12, 'snare', .65], [14, 'kick', .6], [16, 'snare', .65], [16.02, 'crash', .35]].forEach(function (e) { dk(e[1], t + e[0] * b, e[2]); }); }
  function drum(i) { if (dk(['kick', 'snare', 'hh'][i], 0, [1, .95, .7][i])) return; if (i === 0) { tone(150, 0, .22, .6, 'sine', 48); hiss(0, .02, .2, 1800); } else if (i === 1) { hiss(0, .17, .5, 1900); tone(210, 0, .09, .25, 'triangle', 140); } else hiss(0, .05, .35, 7500); }
  function mel(s) { var t = 0, o = []; s.split(' ').forEach(function (x) { var d = x.indexOf('.') >= 0 ? .5 : 1, k = x.replace(/[^1-8]/g, ''); if (k) o.push([t, +k - 1]); t += d + (x.match(/-/g) || []).length; }); return { n: o, len: t }; }
  var SONGS = [
    { id: 'p1', t: '작은 별', s: '1 1 5 5 6 6 5- 4 4 3 3 2 2 1-', b: 88 }, { id: 'p2', t: '메리의 어린 양', s: '3 2 1 2 3 3 3- 2 2 2- 3 5 5-', b: 92 }, { id: 'p3', t: '종소리 울려라', s: '3 3 3- 3 3 3- 3 5 1 2 3---', b: 96 }, { id: 'p4', t: '환희의 송가', s: '3 3 4 5 5 4 3 2 1 1 2 3 3 2 2-', b: 92 }, { id: 'p5', t: '나비 노래', s: '5 3 3- 4 2 2- 1 2 3 4 5 5 5-', b: 92 }
  ], BEATS = [{ id: 'd1', t: '쿵 치 짝 치', s: '1 3 2 3 1 3 2 3 1 3 2 3 1 3 2 -', b: 92 }, { id: 'd2', t: '쿵쿵 짝!', s: '1. 1. 2 1. 1. 2 1. 1. 2 1. 1. 2', b: 84 }, { id: 'd3', t: '왈츠 쿵 짝 짝', s: '1 2 2 1 2 2 1 2 2 1 2 2', b: 100 }, { id: 'd4', t: '쿵 치 쿵쿵 짝', s: '1 3 1. 1. 2 1 3 1. 1. 2 1 3 1. 1. 2', b: 88 }];
  function musicTime() {
    var L = SONGS.map(function (x) { return { id: x.id, f: function () { rhythm(x, false); } }; }).concat(BEATS.map(function (x) { return { id: x.id, f: function () { rhythm(x, true); } }; }), [{ id: 'echo', f: echo }, { id: 'high', f: highLow }]), m = pickNew(L, S.mus); m.f();
  }
  // 내려오는 음표에 맞춰 치기: 선생님이 먼저 들려주고, 그다음 내가 친다
  function rhythm(o, isD) {
    var b = panel(isD ? '드럼: ' + o.t : '피아노: ' + o.t, 'music'), me1 = mel(o.s), N = isD ? 3 : 8, nm = isD ? ['쿵', '짝', '치'] : KEYS, cl = isD ? ['#ff7d6b', '#ffd166', '#5bb0f0'] : KC8, msg = div('msg'), cv2 = document.createElement('canvas'), pads = div('pads n' + N), bpm = o.b, fail = 0, ph = '', t0 = 0, notes, hit = 0, fl = [], g, gh = 0; dkLoad(); b.appendChild(msg); b.appendChild(cv2); b.appendChild(pads);
    var clock = function () { return AC ? AC.currentTime : performance.now() / 1000; }, spb = function () { return 60 / bpm; }, snd1 = function (i) { isD ? drum(i) : pno(i); };
    nm.forEach(function (n, i) { var k = el('button', n); k.style.background = cl[i]; k.addEventListener('pointerdown', function (e) { e.preventDefault(); press(i); }); pads.appendChild(k); });
    function begin(p) { ph = p; hit = 0; notes = me1.n.map(function (n) { return { t: n[0], l: n[1], s: 0 }; }); t0 = clock() + spb() * 4 + .45; gh = -8; dkStop(); msg.innerHTML = p === 'demo' ? (isD ? '드럼을 이렇게 쳐 주세요. 잘 들어 봐요!' : '이 곡을 연주해 주세요. 먼저 들어 봐요!') : '이제 네 차례! 음표가 줄에 닿을 때 눌러요'; told(msg.textContent); }
    function flash(i) { fl[i] = 1; }
    function press(i) { snd1(i); flash(i); if (ph !== 'play') return; var t = clock() - t0, best = null, bd = .3; notes.forEach(function (n) { if (!n.s && n.l === i) { var d = Math.abs(n.t * spb() - t); if (d < bd) { bd = d; best = n; } } }); if (best) { best.s = 1; hit++; best.g = bd < .13 ? '딱!' : '좋아'; msg.textContent = bd < .13 ? '딱 맞았어요!' : '좋아요!'; } }
    PN.press = press; PN.dbg = function () { return { ph: ph, t: clock() - t0, spb: spb(), notes: notes, hit: hit }; };
    PN.tick = function (dt) {
      // 드럼 박자를 조금 앞서 예약해 정확히 울린다 (드럼 미션은 시작 신호와 하이햇만)
      while (AC && ph && gh / 2 <= me1.len && t0 + gh / 2 * spb() < clock() + .16) { var gt = t0 + gh / 2 * spb(); if (gh / 2 >= me1.len) { if (!isD) { dk('kick', gt, 1); dk('crash', gt, .6); } } else if (!isD || gh < 0) groove(gh, gt); gh++; }
      if (!cv2.width || cv2.w0 !== cv2.clientWidth) { cv2.w0 = cv2.clientWidth; cv2.width = Math.max(200, cv2.clientWidth); cv2.height = Math.max(120, cv2.clientHeight); g = cv2.getContext('2d'); } var w = cv2.width, h = cv2.height, lw = w / N, y1 = h - 26, t = clock() - t0, i, sp = (h - 30) / 2.1; g.fillStyle = '#14363c'; g.fillRect(0, 0, w, h); for (i = 0; i < N; i++) { if (fl[i] > 0) { g.globalAlpha = fl[i] * .5; g.fillStyle = cl[i]; g.fillRect(i * lw, 0, lw, h); g.globalAlpha = 1; fl[i] -= dt * 4; } g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(i * lw, 0, 1.5, h); } g.fillStyle = '#fff'; g.fillRect(0, y1 - 2, w, 4);
      g.textAlign = 'center'; g.font = '700 ' + Math.min(22, lw * .4) + 'px Jua,sans-serif'; notes.forEach(function (n) { var nt = n.t * spb(), y = y1 - (nt - t) * sp; if (ph === 'demo' && !n.s && t >= nt) { n.s = 1; snd1(n.l); flash(n.l); } if (ph === 'play' && !n.s && t > nt + .3) n.s = 2; if (n.s === 1 || y < -30 || y > h + 30) return; g.globalAlpha = n.s === 2 ? .3 : 1; g.fillStyle = cl[n.l]; var ww = Math.min(lw * .82, 120), x = n.l * lw + (lw - ww) / 2; g.fillRect(x, y - 15, ww, 30); g.fillStyle = '#1b2a2c'; g.fillText(nm[n.l], n.l * lw + lw / 2, y + 7); g.globalAlpha = 1; });
      if (ph && t > me1.len * spb() + .9) { if (ph === 'demo') begin('play'); else { ph = ''; var r = hit / notes.length; if (r >= .7) done('music', o.id, (isD ? '드럼' : '피아노') + ' 음표 ' + notes.length + '개 가운데 ' + hit + '개를 맞혔어요'); else { fail++; bpm = Math.max(60, o.b * (1 - fail * .12)); msg.textContent = notes.length + '개 가운데 ' + hit + '개! 조금 천천히 한 번 더 해 봐요'; told(msg.textContent); PN.tm = setTimeout(function () { if (PN && msg.isConnected) begin('demo'); }, 3200); } } }
    }; begin('demo');
  }
  // 메아리 피아노: 듣고 똑같이 누르기
  function echo() {
    var b = panel('메아리 피아노', 'music'), msg = div('msg'), pads = div('pads tall n8'), ks = [], sq = [], n = 0, st = 0, lock = true, lens = [3, 4, 5], EB = .62, e0 = AC ? AC.currentTime + .2 : 0, eh = 0; dkLoad(); b.appendChild(msg); b.appendChild(pads); KEYS.forEach(function (k, i) { var e = el('button', k); e.style.background = KC8[i]; e.addEventListener('pointerdown', function (v) { v.preventDefault(); if (!lock) hit(i); }); pads.appendChild(e); ks.push(e); });
    function lit(i) { ks[i].classList.add('lit'); setTimeout(function () { ks[i].classList.remove('lit'); }, 330); }
    function play() { lock = true; n = 0; msg.textContent = (st + 1) + '단계: 잘 듣고 똑같이 눌러요'; told('잘 듣고 똑같이 눌러 보세요'); var at = 2100; if (AC) { var bt = Math.ceil((AC.currentTime + 1.9 - e0) / EB / 4) * 4; at = (e0 + bt * EB - AC.currentTime) * 1000; } sq.forEach(function (k, i) { setTimeout(function () { if (!ks[0].isConnected) return; pno(k); lit(k); if (i === sq.length - 1) setTimeout(function () { lock = false; msg.textContent = '이제 네 차례!'; }, 450); }, at + i * EB * 1000); }); }
    function make() { sq = [0]; var k = Math.floor(R() * 5); sq[0] = k; while (sq.length < lens[st]) { k = clamp(k + pick([-2, -1, 1, 2]), 0, 7); sq.push(k); } play(); }
    function hit(i) { pno(i); lit(i); if (i !== sq[n]) { snd.no(); msg.textContent = '아깝다! 다시 들어 봐요'; lock = true; setTimeout(function () { if (ks[0].isConnected) play(); }, 900); return; } n++; if (n === sq.length) { lock = true; st++; snd.ok(); if (st >= 3) setTimeout(function () { if (ks[0].isConnected) done('music', 'echo', '들은 소리를 모두 똑같이 따라 했어요'); }, 700); else setTimeout(function () { if (ks[0].isConnected) make(); }, 900); } }
    PN.tick = function () { while (AC && e0 + eh / 2 * EB < AC.currentTime + .16) { groove(eh, e0 + eh / 2 * EB); eh++; } };   // 듣고 따라 칠 때도 박자가 계속 흐른다
    PN.dbg = function () { return { sq: sq, lock: lock, hit: hit }; }; make();
  }
  function highLow() {
    var b = panel('어느 소리가 더 높을까?', 'music'), msg = div('msg'), row1 = div('two'), q = 0, a, c, lock = true; b.appendChild(msg); b.appendChild(row1); var B1 = btn('첫 번째', function () { ans(0); }), B2 = btn('두 번째', function () { ans(1); }); row1.appendChild(B1); row1.appendChild(B2); b.appendChild(btn('다시 듣기', function () { if (!lock) play(); }, 'next sub'));
    function play() { lock = true; B1.classList.remove('lit'); B2.classList.remove('lit'); setTimeout(function () { if (!B1.isConnected) return; pno(a); B1.classList.add('lit'); }, 400); setTimeout(function () { if (!B1.isConnected) return; B1.classList.remove('lit'); pno(c); B2.classList.add('lit'); }, 1500); setTimeout(function () { B2.classList.remove('lit'); lock = false; }, 2300); }
    function next() { a = Math.floor(R() * 8); do c = Math.floor(R() * 8); while (Math.abs(a - c) < (q < 2 ? 4 : 2)); msg.textContent = (q + 1) + '번: 두 소리를 듣고, 더 높은 소리를 골라요'; play(); }
    function ans(i) { if (lock) return; if ((i ? c > a : a > c)) { q++; snd.ok(); if (q >= 4) { done('music', 'high', '높은 소리와 낮은 소리를 잘 구별했어요'); return; } next(); } else { snd.no(); msg.textContent = '다시 잘 들어 봐요'; play(); } }
    PN.dbg = function () { return { a: a, c: c, lock: lock, ans: ans }; }; told('두 소리를 듣고, 더 높은 소리를 골라 보세요'); next();
  }

  /* ========== 과학 시간: 비커에 넣고 섞어 보기 ==========
   * it: [이름, 색, 비커에 넣었을 때 색], need: 꼭 넣을 것(이것만), ord: 순서도 맞아야 함 */
  var EXP = [
    { id: 'volcano', t: '화산 만들기', q: '부글부글 거품이 솟는 화산을 만들어요. 두 가지를 섞어 보세요', it: [['식초', '#f4e9b0'], ['베이킹소다', '#ffffff'], ['물', '#a9dcf5'], ['설탕', '#fff3e2']], need: ['식초', '베이킹소다'], fx: 'foam', c: '#ff8a5c', ok: '식초(산성)와 베이킹소다(염기성)가 만나면 이산화 탄소 기체가 생겨서 거품이 부글부글 솟아요!' },
    { id: 'green', t: '초록색 만들기', q: '물감 두 가지를 섞어서 초록색을 만들어 보세요', it: [['빨간 물감', '#e23b34'], ['노란 물감', '#ffd42a'], ['파란 물감', '#2a6fe0']], need: ['노란 물감', '파란 물감'], c: '#2fa84f', ok: '노란색과 파란색 물감을 섞으면 초록색이 돼요!' },
    { id: 'purple', t: '보라색 만들기', q: '물감 두 가지를 섞어서 보라색을 만들어 보세요', it: [['빨간 물감', '#e23b34'], ['노란 물감', '#ffd42a'], ['파란 물감', '#2a6fe0']], need: ['빨간 물감', '파란 물감'], c: '#7b3fb5', ok: '빨간색과 파란색 물감을 섞으면 보라색이 돼요!' },
    { id: 'cabbage', t: '색이 변하는 양배추 물', q: '보라색 양배추 물이 있어요. 무엇을 넣으면 분홍색으로 변할까요?', base: '#8a4fc0', it: [['식초', '#f4e9b0'], ['베이킹소다', '#ffffff'], ['물', '#a9dcf5']], need: ['식초'], c: '#ff5f8f', ok: '식초 같은 산성을 만나면 양배추 물이 분홍색으로 변해요. 베이킹소다를 넣으면 푸른색이 된답니다!', alt: { '베이킹소다': ['#3a8fd0', '푸른색이 되었어요! 베이킹소다는 염기성이에요. 분홍색은 산성이 만들어요'] } },
    { id: 'egg', t: '달걀 띄우기', q: '물속에 가라앉은 달걀이 있어요. 무엇을 많이 넣으면 떠오를까요?', base: '#a9dcf5', egg: 1, it: [['소금', '#ffffff'], ['식용유', '#ffd86b'], ['얼음', '#dff4ff']], need: ['소금'], fx: 'float', c: '#c4e6f5', ok: '소금물은 맹물보다 무거워서 달걀을 위로 밀어 올려요. 바닷물에서 몸이 잘 뜨는 것도 같은 까닭이에요!' },
    { id: 'layer', t: '무지개 층 쌓기', q: '세 가지를 무거운 것부터 차례로 부어 층을 만들어 보세요. 꿀이 가장 무겁고, 기름이 가장 가벼워요', it: [['식용유', '#ffd86b'], ['꿀', '#d98a1c'], ['파란 물', '#4aa8e8']], need: ['꿀', '파란 물', '식용유'], ord: 1, fx: 'layer', c: '#d98a1c', ok: '무거운 꿀은 아래로, 가벼운 기름은 위로! 액체마다 무게(밀도)가 달라서 층이 생겨요.' },
    { id: 'starch', t: '숨은 녹말 찾기', q: '밥을 으깬 하얀 물이에요. 무엇을 넣으면 녹말이 있는지 알 수 있을까요?', base: '#f5f2e6', it: [['아이오딘 용액', '#b5651d'], ['설탕', '#fff3e2'], ['식초', '#f4e9b0']], need: ['아이오딘 용액'], c: '#2b2f7a', ok: '아이오딘 용액이 녹말을 만나면 짙은 푸른빛 보라색으로 변해요. 밥에는 녹말이 들어 있어요!' }
  ];
  function ro(w) { var c = (w.charCodeAt(w.length - 1) - 44032) % 28; return c && c !== 8 ? '으로' : '로'; }
  function scienceTime() {
    var o = pickNew(EXP, S.sci), b = panel('과학: ' + o.t, 'sci'), msg = div('msg', o.q), lab1 = div('labrow'), bk = div('beaker'), sh = div('shelf'), row1 = div('two'), put = [], busy2 = false; b.appendChild(msg); bk.innerHTML = '<svg viewBox="0 0 200 220"><defs><clipPath id="bc"><path d="M44 40h112v150q0 14-14 14H58q-14 0-14-14z"/></clipPath></defs><g clip-path="url(#bc)"><rect id="bw" x="40" y="204" width="120" height="0"/><g id="bl"></g><g id="bf"></g></g><g id="bo"></g><path d="M36 34h8v156q0 14 14 14h84q14 0 14-14V34h8" fill="none" stroke="#e9f6fa" stroke-width="6" stroke-linecap="round"/><g stroke="#e9f6fa" stroke-width="3"><path d="M130 90h20M136 120h14M130 150h20"/></g></svg>'; lab1.appendChild(bk); lab1.appendChild(sh); b.appendChild(lab1); b.appendChild(row1);
    var lv = 0, w = bk.querySelector('#bw'), fx = bk.querySelector('#bf'), ol = bk.querySelector('#bl'), bo = bk.querySelector('#bo'); function level(n, c) { lv = n; w.setAttribute('y', 204 - n); w.setAttribute('height', n); if (c) w.setAttribute('fill', c); }
    function mix(a, c) { var p = function (x, i) { return parseInt(x.slice(1 + i * 2, 3 + i * 2), 16); }, r = '#'; for (var i = 0; i < 3; i++) r += ('0' + Math.round((p(a, i) + p(c, i)) / 2).toString(16)).slice(-2); return r; }
    function reset() { put = []; fx.innerHTML = ol.innerHTML = bo.innerHTML = ''; Array.prototype.forEach.call(sh.children, function (e) { e.disabled = false; }); level(o.base ? 80 : 0, o.base || '#ffffff'); if (o.egg) fx.innerHTML = '<ellipse class="egg" cx="100" cy="184" rx="15" ry="19" fill="#ffe6c8" stroke="#c99a6a" stroke-width="2"/>'; }
    o.it.forEach(function (m) { sh.appendChild(btn('<i style="background:' + m[1] + '"></i>' + m[0], function (e) { if (busy2 || put.length >= 3) return; e.currentTarget.disabled = true; put.push(m[0]); hiss(0, .35, .16, 900); tone(500, 0, .3, .05, 'sine', 900); if (o.ord) { var y = 204 - put.length * 38; ol.innerHTML += '<rect x="40" y="' + y + '" width="120" height="38" fill="' + m[1] + '"/>'; } else level(lv + 38, put.length === 1 && !o.base ? m[1] : mix(w.getAttribute('fill'), m[1])); msg.textContent = m[0] + ' 넣었어요. 다 넣었으면 섞어 봐요'; })); });
    var go2 = btn(o.ord ? '다 됐어요!' : '섞기', check, 'next'), re = btn('비우기', function () { if (!busy2) { reset(); msg.textContent = o.q; } }, 'next sub'); row1.appendChild(re); row1.appendChild(go2);
    function check() {
      if (busy2) return; if (!put.length) { msg.textContent = '먼저 재료를 눌러서 비커에 넣어 봐요'; return; } var ok = put.length === o.need.length && (o.ord ? put.join() === o.need.join() : o.need.every(function (n) { return put.indexOf(n) >= 0; })); busy2 = true; bk.classList.add('shake'); if (!o.ord) for (var i = 0; i < 5; i++) tone(1500 + (i % 2) * 300, i * .13, .06, .07);
      setTimeout(function () {
        bk.classList.remove('shake'); if (!bk.isConnected) return; if (!ok) { busy2 = false; snd.no(); var a = o.alt && put.length === 1 && o.alt[put[0]]; if (a) w.setAttribute('fill', a[0]); msg.textContent = a ? a[1] : (o.ord ? '섞여 버렸어요! 무거운 것부터 차례로 부어 봐요' : put.join(' + ') + ro(put[put.length - 1]) + '는 안 돼요. 비우고 다른 것을 넣어 봐요'); told(msg.textContent); return; }
        w.setAttribute('fill', o.c); if (o.fx === 'foam') { var s = ''; for (var k = 0; k < 26; k++) s += '<circle class="fo" style="animation-delay:' + (k % 9) * .12 + 's" cx="' + (52 + k * 37 % 98) + '" cy="' + (120 - k * 13 % 80) + '" r="' + (9 + k % 4 * 3) + '" fill="' + (k % 3 ? '#fff' : '#ffb59a') + '"/>'; bo.innerHTML = s; hiss(0, 1.6, .3, 1500); hiss(.3, 1.6, .2, 700); } else if (o.fx === 'float') { fx.firstChild.setAttribute('cy', 204 - lv + 12); tone(400, 0, .8, .12, 'sine', 900); } snd.ok(); msg.textContent = o.ok; told(o.ok); setTimeout(function () { if (bk.isConnected) { row1.innerHTML = ''; row1.appendChild(btn('알았어요!', function () { done('science', o.id, o.ok); }, 'next')); } }, 1500);
      }, 900);
    } PN.dbg = function () { return { o: o, sh: sh, go: go2 }; }; reset(); told(o.q);
  }

  /* ========== 놀이방 가위바위보, 헬스장 ========== */
  function rps() { var b = panel('가위바위보! 먼저 세 번 이기기', 'rps'), sc1 = [0, 0], msg = div('msg', '무엇을 낼까요?'), vs = div('vs', '<span>?</span><b>0 : 0</b><span>?</span>'), r1 = div('three'), E3 = ['✌️', '✊', '🖐️'], lock = 0; b.appendChild(msg); b.appendChild(vs); b.appendChild(r1); ['가위', '바위', '보'].forEach(function (n, i) { r1.appendChild(btn('<i>' + E3[i] + '</i>' + n, function () { if (lock) return; lock = 1; [0, 1, 2].forEach(function (k) { tone(500 + k * 80, k * .2, .1, .15); }); setTimeout(function () { if (!r1.isConnected) return; lock = 0; var y = Math.floor(R() * 3), w = (i - y + 3) % 3; if (w === 1) { sc1[0]++; snd.ok(); } else if (w === 2) { sc1[1]++; snd.no(); } msg.textContent = w === 1 ? '이겼다!' : w === 2 ? '친구가 이겼어요' : '비겼다! 한 번 더'; vs.innerHTML = '<span>나 ' + E3[i] + '</span><b>' + sc1[0] + ' : ' + sc1[1] + '</b><span>' + E3[y] + ' 친구</span>'; if (sc1[0] > 2 || sc1[1] > 2) { var win = sc1[0] > 2; if (win) { S.win.rps++; save(); snd.yay(); } r1.innerHTML = ''; msg.textContent = win ? '내가 이겼다! 최고!' : '졌지만 재미있었어요!'; r1.appendChild(btn('한 판 더', rps, 'next')); if (inv && inv.k === 'play') inv = null; } }, 620); })); }); }
  function fit() { var b = panel('아령 들기 10번', 'rps'), n = 0, msg = div('msg', '단추를 누르면 아령을 들어 올려요'), v = div('vs', '<b>0 / 10</b>'), up = 0, k = btn('영차!', function () { if (up || n >= 10) return; up = 1; k.classList.add('lit'); n++; tone(180, 0, .25, .3, 'triangle', 320); v.innerHTML = '<b>' + n + ' / 10</b>'; setTimeout(function () { up = 0; k.classList.remove('lit'); hiss(0, .05, .3, 300); }, 380); if (n === 10) { S.win.fit++; save(); snd.yay(); msg.textContent = '10번 성공! 힘이 세졌어요'; if (inv && inv.k === 'fit') inv = null; } }, 'next'); b.appendChild(msg); b.appendChild(v); b.appendChild(k); }

  /* ========== 복싱: 1학년 여자 → 1학년 남자 → 2학년 여자 → … 12단계 ========== */
  var BX = { on: false }, glv = [], hitE = $('hit');
  function gloveInit() { [-1, 1].forEach(function (q) { var g = new T.Group(), m = new T.MeshLambertMaterial({ color: 0xd6293a }), a = new T.Mesh(new T.SphereGeometry(.075, 12, 9), m), b = new T.Mesh(new T.CylinderGeometry(.045, .05, .09, 10), new T.MeshLambertMaterial({ color: 0xffffff })), c = new T.Mesh(new T.SphereGeometry(.032, 8, 6), m); a.scale.set(1, .95, 1.25); b.rotation.x = Math.PI / 2; b.position.z = .11; c.position.set(-q * .062, .03, .01); g.add(a, b, c); g.visible = false; g.q = q; g.p = 0; cam.add(g); glv.push(g); }); }
  function boxName(n) { return Math.floor(n / 2) + 1 + '학년 ' + (n % 2 ? '남자' : '여자') + ' 친구'; }
  function boxStart(n) {
    if (n == null) n = Math.min(S.box, 11); if (S.box >= 12 && n === 11 && !BX.again) n = 11; var g = Math.floor(n / 2) + 1, girl = n % 2 === 0, a, r = mulberry(hash('box' + n)); do a = P.kid(r, (g === 1 ? 1.3 : 1.22 + g * .055)); while (a.girl !== girl); a.box = 1; a.glove = 0x2f6fd0; a.shirt = [0xffd166, 0x57b6a6, 0xff9bb3, 0x8a63c9, 0xf08a4b, 0x7cc4ee][g - 1]; a.vo = girl ? 'g1' : 'b1'; a.name = boxName(n); P.add(a); var k = W.ring; a.x = k.x + 1.2; a.z = k.z; a.y = k.y + .07; a.ry = -Math.PI / 2;
    BX = { on: true, n: n, foe: a, hp: 100, fh: 100 + n * 28, fm: 100 + n * 28, st: 'idle', t: 2.6, cd: 0, side: 0, guard: false, combo: 0, over: 0 }; me.x = k.x - 1; me.z = k.z; me.y = k.y; me.yaw = Math.PI / 2; me.pit = 0; me.vy = 0; $('hp').style.visibility = 'visible'; $('hn').textContent = (n + 1) + '단계 · ' + a.name; bars(); tone(1100, 0, .9, .3, 'square', 1080); say(a, a.name, pick(['잘 부탁해! 재미있게 하자!', '좋아, 덤벼 봐!', '나 연습 많이 했어!']), 2.4); popup('준비… 시작!', 2.2); if (inv && inv.k === 'box') { inv = null; dropPal(); }
  }
  function bars() { $('h1').style.width = Math.max(0, BX.hp) + '%'; $('h2').style.width = Math.max(0, BX.fh / BX.fm * 100) + '%'; }
  function thump(p) { tone(130, 0, .17, .55 * p, 'sine', 42); hiss(0, .06, .5 * p, 520); hiss(0, .025, .35 * p, 2600); }
  function pang(t, x, y) { hitE.textContent = t; hitE.style.left = (x || 50) + '%'; hitE.style.top = (y || 40) + '%'; hitE.classList.remove('on'); void hitE.offsetWidth; hitE.classList.add('on'); }
  function punch() {
    if (!BX.on || BX.over || BX.cd > 0 || BX.guard || BX.t > 1.2 && BX.st === 'idle' && !BX.go) return; BX.cd = .27; BX.side ^= 1; var g = glv[BX.side]; g.p = 1; var a = BX.foe, d = Math.hypot(a.x - me.x, a.z - me.z), w = Math.atan2(a.x - me.x, a.z - me.z) - me.yaw; hiss(0, .07, .12, 1200); if (d > 1.85 || Math.abs(Math.atan2(Math.sin(w), Math.cos(w))) > .7) return;
    if (a.guard > 0) { thump(.45); BX.fh -= 1; pang('막힘', 50, 36); } else { var big = BX.st === 'wind' || BX.st === 'rest', dm = big ? 11 : 6.5; BX.fh -= dm; BX.combo++; BX.cT = 1; thump(big ? 1 : .8); BX.sh = big ? .9 : .5; a.hurt = 1; a.hs = BX.side ? 1 : -1; pang(big ? '팡!!' : pick(['팡!', '퍽!', '탁!']), 46 + R() * 8, 30 + R() * 10); if (BX.st === 'wind' && R() < .2) { BX.st = 'rest'; BX.t = .5; } } bars(); if (BX.fh <= 0) boxEnd(true);
  }
  function boxEnd(win) { BX.over = 1; BX.t = 4.2; var a = BX.foe; a.box = 0; tone(1100, 0, .5, .3, 'square', 1080); tone(1100, .35, .9, .3, 'square', 1080); if (win) { a.sit = 1; a.y = W.ring.y - .15; S.win.box++; if (BX.n === S.box) S.box++; S.iq += 5; save(); hud(); snd.yay(); say(a, a.name, '졌다! 너 진짜 세다!', 3.6); popup(BX.n >= 11 ? '복싱 챔피언!' : '이겼다! 다음은 ' + boxName(BX.n + 1), 4); } else { a.cheer = 1; snd.no(); say(a, a.name, '내가 이겼다! 다시 도전해!', 3.6); popup('아깝다! 막기를 누르면 주먹을 막아요', 4); } }
  function boxQuit() { if (!BX.on) return; var f = BX.foe; P.remove(f); BX = { on: false }; glv.forEach(function (g) { g.visible = false; }); $('hp').style.visibility = 'hidden'; if (W.ring) { me.x = W.ring.x - W.ring.hx - .8; me.z = W.ring.z; me.y = W.ring.y; } talk = null; stopVoice('you'); }
  $('hq').onclick = boxQuit;
  function stepBox(dt) {
    if (!BX.on) return; var a = BX.foe, k = W.ring, i, g; BX.t -= dt; BX.cd = Math.max(0, BX.cd - dt); BX.sh = Math.max(0, (BX.sh || 0) - dt * 3.2); BX.cT = Math.max(0, (BX.cT || 0) - dt); if (!BX.cT) BX.combo = 0; a.hurt = Math.max(0, (a.hurt || 0) - dt * 4); a.nod = a.hurt ? -.5 * a.hurt : 0; a.guard = Math.max(0, (a.guard || 0) - dt); a.punch = Math.max(0, (a.punch || 0) - dt * 3.4); a.lean = BX.st === 'wind' && !BX.over ? 1 : 0;
    for (i = 0; i < 2; i++) { g = glv[i]; g.visible = true; g.p = Math.max(0, g.p - dt * 4.2); var s = Math.sin(Math.min(1, g.p) * Math.PI), u = BX.guard ? 1 : 0; g.position.set(g.q * (.24 - s * .19 - u * .13), -.2 + s * .16 + u * .15 + Math.sin(now * 5 + i * 2) * .006, -.52 - s * .5 + u * .1); g.rotation.set(-.25, g.q * (.15 + s * .3), 0); }
    if (BX.over) { if (BX.t <= 0) { var win = BX.fh <= 0, n = BX.n, more = win && n < 11; boxQuit(); if (window.JaeyTime && JaeyTime.stageEnd()) return; void more; } return; }
    var dx = me.x - a.x, dz = me.z - a.z, d = Math.hypot(dx, dz) || .01, sp = 1 + BX.n * .09; face(a, Math.atan2(dx, dz), dt * 8); if (look.id === null || !look.drag) turnTo(Math.atan2(-dx, -dz), dt, 3); me.pit += (.0 - me.pit) * Math.min(1, dt * 3);
    var want = BX.st === 'punch' ? .95 : 1.3; a.spd = 0; if (a.hurt > .5) { a.x -= dx / d * dt * 1.1; a.z -= dz / d * dt * 1.1; } else if (Math.abs(d - want) > .12) { var v = (d > want ? 1 : -1) * Math.min(1.5 * sp, Math.abs(d - want) * 5); a.x += dx / d * v * dt; a.z += dz / d * v * dt; a.spd = 1; a.ph += dt * 7; } var c = Math.sin(now * .9) * .35 * dt; a.x += -dz / d * c; a.z += dx / d * c; a.x = clamp(a.x, k.x - k.hx + .4, k.x + k.hx - .4); a.z = clamp(a.z, k.z - k.hz + .4, k.z + k.hz - .4);
    if (BX.t <= 0) { BX.go = 1; if (BX.st === 'idle') { if (R() < .18 + BX.n * .025) { a.guard = .7 + R() * .5; BX.t = .8; } else { BX.st = 'wind'; BX.t = Math.max(.42, .85 - BX.n * .035); } } else if (BX.st === 'wind') { BX.st = 'punch'; a.punch = 1; a.pq = R() < .5 ? -1 : 1; BX.t = .12; } else if (BX.st === 'punch') { BX.st = 'rest'; BX.t = Math.max(.35, .8 - BX.n * .03); if (d < 1.75) { if (BX.guard) { thump(.4); pang('막았다!', 50, 55); } else { BX.hp -= 8 + BX.n * 1.2; thump(.8); BX.sh = 1; pang('으악!', 50, 60); } bars(); if (BX.hp <= 0) boxEnd(false); } } else { BX.st = 'idle'; BX.t = Math.max(.4, 1.6 - BX.n * .09) * (.6 + R() * .8); } }
  }

  /* ========== 친구와 이야기: 말한 것은 정말로 한다 ========== */
  var AK = null; function askMe(a, line, opts, sec) { AK = { a: a, t: sec || 14 }; a.stop = AK.t; var e = $('ask'); e.innerHTML = ''; opts.forEach(function (o, i) { e.appendChild(btn(o[0], function () { var f = o[1]; endAsk(); f && f(); }, i ? 'n' : '')); }); e.style.visibility = 'visible'; say(a, a.name && a !== pal ? a.name : a.kn || '친구', line, 6); }
  function endAsk() { if (!AK) return; AK.a.stop = .8; AK = null; $('ask').style.visibility = 'hidden'; $('ask').innerHTML = ''; }
  function reply(a, mine, theirs, then) { a.stop = 3; meSay(mine, function () { if (busy) return; say(a, a.kn || '친구', theirs, 2.8); then && then(); }); }
  function takePal(a) { if (pal === a) return; dropPal(); var i = walkers.indexOf(a), k, q; if (i >= 0) { walkers.splice(i, 1); } for (k in crowd) { q = crowd[k]; i = q.kids.indexOf(a); if (i >= 0) { q.kids.splice(i, 1); q.all.splice(q.all.indexOf(a), 1); } } pal = a; a.sit = 0; a.path = null; a.stop = 0; a.hide = false; a.spd = 0; trail = []; }
  function dropPal() { if (!pal) return; var a = pal; pal = null; a.w = null; a.v = 1.2; a.stop = 0; a.spd = 0; a.jump = 0; a.w = { n: nearNode([a.x, a.y, a.z]), p: null }; if (P.list.indexOf(a) >= 0) walkers.push(a); }
  function stepPal(dt) { var n = trail.length, l = trail[n - 1]; if (!l || Math.hypot(l.x - me.x, l.z - me.z) > .35) { trail.push({ x: me.x, y: me.y, z: me.z }); if (trail.length > 60) trail.shift(); } if (!pal || pal.hide) return; var a = pal, d = Math.hypot(a.x - me.x, a.z - me.z) + Math.abs(a.y - me.y) * 2; if (d > 14) { var b = trail[Math.max(0, trail.length - 6)]; a.x = b.x; a.z = b.z; a.y = b.y; } if (d < 1.5) { a.spd = 0; if (d < .85 && d > .01) { a.x += (a.x - me.x) / d * dt * 2.4; a.z += (a.z - me.z) / d * dt * 2.4; W.collide(a, .22); } face(a, Math.atan2(me.x - a.x, me.z - a.z), dt * 6); return; } var bi = 0, bd = 1e9; trail.forEach(function (p, i) { var q = Math.hypot(p.x - a.x, p.z - a.z) + Math.abs(p.y - a.y) * 2; if (q <= bd) { bd = q; bi = i; } }); var t = trail[Math.min(trail.length - 1, bi + 1)] || me; walk(a, t.x, t.z, Math.min(5.4, 2.6 + d * .5), dt); a.y += (W.ground(a.x, a.z, Math.max(a.y, t.y) + .1) - a.y) * Math.min(1, dt * 12); }
  function invite(a, k) { inv = { k: k }; if (a) takePal(a); hud(); }
  var YES = { soccer: '좋아! 운동장으로 같이 가자!', basket: '좋아! 체육관으로 가자. 누가 더 많이 넣나 해 보자!', bad: '좋아! 체육관 배드민턴장으로 가자!', hide: '좋아! 뒤뜰로 가자. 네가 술래야!', box: '좋아! 7층 복싱장으로 가자!', kids: '신난다! 7층 키즈카페로 가자!', play: '좋아! 7층 놀이방에서 하자!', fit: '좋아! 7층 헬스장으로 가자!', music: '그래, 7층 음악실로 같이 가자!', science: '그래, 7층 과학실로 같이 가자!', lunch: '좋아! 지하 1층 급식실로 가자!', 'class': '좋아, 내가 같이 가 줄게!' };
  var INV = { soccer: ['운동장 가서 축구하자!'], basket: ['야, 우리 농구하러 갈래?', '체육관에서 농구할래?'], bad: ['나랑 배드민턴 한 판 칠래?'], hide: ['뒤뜰에서 숨바꼭질하자!'], box: ['우리 복싱장 가 볼래? 한 판 붙어 보자!'], kids: ['키즈카페 방방 타러 갈래?'], play: ['놀이방에서 가위바위보 할래?'], fit: ['헬스장에서 아령 들어 볼래?'] };
  function soon() { var n = S.ev, t = Math.floor(n / 2) * 3600 + (n % 2 ? 2400 : 1200) - S.pt; return { k: n % 2 ? 'science' : 'music', t: t }; }
  function offer(a, k, line) { askMe(a, line, [['좋아, 가자!', function () { reply(a, '좋아, 가자!', YES[k], function () { invite(a, k); }); }], ['다음에 하자', function () { reply(a, '미안, 다음에 하자!', '알았어! 하고 싶을 때 말해 줘.'); }]]); }
  function chat(a) {
    var s = soon(), r = R(), n = classOf(S.next);
    if (a === pal) { askMe(a, '우리 ' + goal().t + ' 가고 있지?', [['응, 계속 가자!', function () { reply(a, '응, 계속 가자!', '좋아! 위쪽 단추를 누르고 있으면 길을 찾아가.'); }], ['그만할래', function () { inv = null; hud(); reply(a, '미안, 그만할래.', '괜찮아! 다음에 또 놀자.', dropPal); }]]); return; }
    if (S.lunch || S.en < 15) { offer(a, 'lunch', '배고프지? 급식 먹으러 같이 갈래?'); return; }
    if (S.due.length) { var d = S.due[0]; offer(a, d, d === 'music' ? '지금 음악 시간이야. 음악실로 같이 갈래?' : '지금 과학 시간이야. 과학실로 같이 갈래?'); return; }
    if (s.t < 300 && r < .6) { askMe(a, s.k === 'music' ? '야, 다음 시간에는 음악 시간이야. 미리 가 볼래?' : '야, 다음 시간에는 과학 시간이야. 미리 가 볼래?', [['좋아, 가자!', function () { reply(a, '좋아, 가자!', YES[s.k], function () { invite(a, s.k); }); }], ['종 치면 갈게', function () { reply(a, '종 치면 갈게!', '응! 띠리디 종이 울리면 7층으로 와.'); }]]); return; }
    if (r < .16) { offer(a, 'class', '다음은 ' + n.g + '학년 ' + n.c + '반이지? 내가 같이 가 줄까?'); return; }
    if (r < .34) { var x = 2 + Math.floor(R() * 8), y = 2 + Math.floor(R() * 8), z = x + y, w = z + pick([-2, -1, 1, 2]), o = [z, w]; if (R() < .5) o.reverse(); askMe(a, x + ' 더하기 ' + y + (('136780').indexOf(String(y).slice(-1)) >= 0 ? '은' : '는') + ' 얼마야?', o.map(function (v) { return [v + '', function () { if (v === z) { S.iq += 1; save(); hud(); snd.ok(); reply(a, z + '!', '맞았어! 너 정말 똑똑하다!'); } else { snd.no(); reply(a, v + '?', '아니야, 답은 ' + z + (('2459').indexOf(String(z).slice(-1)) >= 0 ? '야' : '이야') + '. 다음엔 맞혀 봐!'); } }]; })); return; }
    var ks = Object.keys(INV), k = pick(ks); if (a.hs === 1 || H.kids.indexOf(a) >= 0) k = 'hide'; else if (F.team.indexOf(a) >= 0) k = 'soccer'; else if (a === rival) k = 'bad'; offer(a, k, pick(INV[k]));
  }
  // 약속한 곳에 닿으면 바로 시작한다
  function arrive() {
    if (!inv || busy || playing() || RD.on) return; var k = inv.k, a = pal, look2 = function (b) { if (a && b) ['girl', 'skin', 'hairC', 'hair', 'vo', 'key'].forEach(function (p) { b[p] = a[p]; }); };
    if (k === 'basket' && inBasket() && me.x > -2) { inv = null; vsStart(a); } else if (k === 'bad' && inBad()) { inv = null; hidePal(); mode = 'bad'; badStart(); } else if (k === 'hide' && inBack() && me.x < -30) { inv = null; hidePal(); hideStart(); } else if (k === 'box' && curRoom && curRoom.id === '복싱장') { inv = null; hidePal(); boxStart(); } else if (k === 'soccer' && F.on) { inv = null; look2(F.team[4]); hidePal(); } else if (k === 'play' && curRoom && curRoom.id === '놀이방') { inv = null; dropPal(); rps(); } else if (k === 'fit' && curRoom && curRoom.id === '헬스장') { inv = null; dropPal(); fit(); }
    else if (k === 'kids' && curRoom && curRoom.id === '키즈카페') { inv = null; if (a) { say(a, '친구', '방방 위에서 점프 단추를 눌러 봐!', 4); dropPal(); } } else if ((k === 'class' && curRoom && curRoom.id === classOf(S.next).id)) { inv = null; if (a) { say(a, '친구', '다 왔다! 선생님께 먼저 인사하자. 문제 잘 풀어!', 4); dropPal(); } } else if ((k === 'music' || k === 'science' || k === 'lunch') && curRoom && curRoom.id === PL[k].r) { if (a && !inv.s) { inv.s = 1; say(a, '친구', k === 'lunch' ? '다 왔다! 맛있게 먹자!' : '다 왔다! 선생님께 인사하고 시작하자!', 3); } } hud();
  }
  function hidePal() { if (pal) { var a = pal; pal = null; P.remove(a); } }
  // 농구 겨루기: 친구도 던진다
  function vsStart(a) { K.vs = a || null; if (a) { pal = null; a.stop = 0; a.x = 7.5; a.z = -46.2; a.y = 0; a.spd = 0; a.ry = Math.atan2(W.bas.x - a.x, W.bas.z - a.z); } K.fs = 0; K.ft = 3.5; K.on = true; K.t = 60; K.s = 0; snd.whistle(); if (a) say(a, '친구', '60초 동안 누가 더 많이 넣나 해 보자! 시작!', 3); }
  function stepVs(dt) {
    var a = K.vs; if (!a) return; if (!K.on) { K.vs = null; K.fb = null; bball2.visible = false; a.cheer = 0; walkers.push(a); a.w = { n: nearNode([a.x, 0, a.z]), p: null }; a.v = 1.2; return; } bball2.visible = true; var f = K.fb; a.cheer = Math.max(0, (a.cheer || 0) - dt);
    if (f) { f.t += dt; f.vy -= 9.8 * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt; if (!f.h && f.t >= f.T) { f.h = 1; if (f.ok) { K.fs += 2; snd.net(); a.cheer = 1.2; f.vx = f.vz = 0; f.vy = -2; f.x = W.bas.x; f.z = W.bas.z; } else { snd.rim(); f.vy = 2; f.vx = -2; f.vz = (R() - .5) * 3; } } if (f.y < .13 && f.h) { snd.bounce(); K.fb = null; } bball2.position.set(f.x, Math.max(.13, f.y), f.z); return; }
    face(a, Math.atan2(W.bas.x - a.x, W.bas.z - a.z), dt * 6); bball2.position.set(a.x + Math.sin(a.ry) * .35, .75 + Math.sin(now * 8) * .1, a.z + Math.cos(a.ry) * .35); if (K.up) return; K.ft -= dt; if (K.ft < 0 && K.t > 1.5) { K.ft = 5 + R() * 3; var d = Math.hypot(W.bas.x - a.x, W.bas.z - a.z), T1 = .75 + d * .055, y0 = a.h; K.fb = { x: a.x, y: y0, z: a.z, t: 0, T: T1, ok: R() < .45, vx: (W.bas.x - a.x) / T1, vz: (W.bas.z - a.z) / T1, vy: (W.bas.y - y0) / T1 + 4.9 * T1 }; if (!K.fb.ok) K.fb.vz += .35; }
  }

  /* ========== 시간: 에너지 1시간, 20분마다 돌아가며 음악 → 과학 → 급식 ========== */
  var saveT = 0, pushT = 0, talkT = 45, lowT = 0;
  function clock2(dt) {
    if (!started) return; S.pt += dt; S.en = Math.max(0, S.en - dt * 100 / 3600); saveT += dt; pushT += dt; if (saveT > 12) { saveT = 0; hud(); saveLocal(); } if (pushT > 90) { pushT = 0; save(); }
    if (AK) { AK.t -= dt; if (AK.t <= 0 || dist(AK.a) > 6 || busy || playing()) endAsk(); }
    if (busy || playing() || RD.on || AK) return; var s = soon();
    if (!S.lunch && S.en <= 8) { S.lunch = 1; save(); hud(); snd.lunch(); popup(PL.lunch.bell, 6); setTimeout(function () { tts(PL.lunch.bell, 'tf1'); }, 3200); }
    else if (s.t <= 0) { S.ev++; if (S.due.indexOf(s.k) < 0) S.due.push(s.k); save(); hud(); snd.ding(); popup(PL[s.k].bell, 6); setTimeout(function () { tts(PL[s.k].bell, 'tf1'); }, 1900); }
    if (S.en <= 0) { lowT -= dt; if (lowT < 0) { lowT = 25; popup('배가 고파서 힘이 없어요. 급식실로 가요!', 4); } }
    // 가끔 친구가 먼저 말을 건다
    if (AW.on || pal || talk) return; talkT -= dt; if (talkT < 0) { talkT = 50 + R() * 40; var l = walkers.filter(function (a) { return !a.t && !a.hide && dist(a) < 6; }).sort(function (a, b) { return dist(a) - dist(b); }); if (l[0] && !(curRoom && curRoom.type === 'class')) { l[0].wave = 1; setTimeout(function (a) { a.wave = 0; }, 1500, l[0]); chat(l[0]); } else talkT = 5; }
  }

  /* ---------- 동작 단추: 자리는 그대로, 글자만 바뀜 ---------- */
  var mode = '', tgt = null, lab = '', socUi = false;
  function near(l, d) { var b = null; l.forEach(function (a) { if (a.hide) return; var q = dist(a); if (q < d) { d = q; b = a; } }); return b; }
  function teachers() { var l = office.concat([boss]).concat(walkers.filter(function (a) { return a.t; })); for (var k in crowd) l.push(crowd[k].teacher); return l; }
  var curRoom = null;
  function decide() {
    curRoom = W.roomAt(me.x, me.y, me.z); var t = near(teachers(), 3.4), a, big = 1, rt = curRoom ? curRoom.type : ''; tgt = t; mode = 'hi'; var L = '안녕!';
    var c = curRoom && curRoom.type === 'class' && crowd[curRoom.id]; if (c && !quiz && (curRoom.id === classOf(S.next).id || passed(curRoom))) prep(curRoom);
    var FL = F.on && F.labels(); if (BX.on) { mode = 'punch'; L = '펀치!'; } else if (PP.on) { mode = 'pong'; L = PP.label(); } else if (F.on) { mode = 'shot'; L = FL[0]; } else if (H.on) { a = near(H.kids.filter(function (k) { return !k.found; }), 3); mode = 'find'; tgt = a; L = a ? '찾았다!' : '찾는 중'; big = !!a; } else if (M.on) { mode = 'swing'; L = '치기'; }
    else if (t && !greeted[t.key]) { mode = 'bow'; L = '인사하기'; } else if (c && !greeted[c.teacher.key]) { mode = 'bow'; tgt = c.teacher; L = '인사하기'; } else if (c) { mode = 'quiz'; L = '문제 풀기'; } else if (rt === 'lift') { mode = 'lift'; L = '층 고르기'; }
    else if (rt === 'pong' && PP.join) { mode = 'pong0'; L = '탁구 하기'; } else if (rt === 'lunch' && (S.lunch || S.en < 97)) { mode = 'eat'; L = '급식 먹기'; } else if (rt === 'music') { mode = 'music'; L = '음악 시간'; } else if (rt === 'science') { mode = 'science'; L = '과학 실험'; } else if (rt === 'box') { mode = 'box'; L = '권투 하기'; } else if (rt === 'cafe') { mode = 'cafe'; L = '주문하기'; } else if (rt === 'fit') { mode = 'fit'; L = '아령 들기'; } else if (rt === 'play') { mode = 'rps'; L = '가위 바위보'; }
    else if (inBad()) { mode = 'bad'; L = '배드민턴 하기'; } else if (inBasket()) { mode = 'basket'; L = '꾹 눌러 던지기'; } else if (inBack()) { mode = 'hide'; L = '숨바꼭질 하기'; } else if (t) { mode = 'talk'; L = '이야기'; big = 0; } else { tgt = near(kidsAll(), 3); big = 0; }
    if (lab !== L) { lab = L; $('A').textContent = L; } $('A').classList.toggle('big', !!big); var b = BX.on ? '막기' : F.on ? FL[1] : PP.on ? '그만 하기' : '점프'; if ($('B').textContent !== b) $('B').textContent = b; if (F.on !== socUi) { socUi = F.on; document.body.classList.toggle('soc', F.on); } if (F.on) { if ($('C').textContent !== FL[2]) $('C').textContent = FL[2]; var vn = ['1인칭', '경기장', '관중석'][F.view] + ' 시점'; if ($('V').textContent !== vn) $('V').textContent = vn; } $('dot').style.visibility = PP.on || F.on && F.view ? 'hidden' : 'visible';
    var s = F.on ? '빨강 ' + F.s[0] + ' : ' + F.s[1] + ' 파랑 · ' + (F.half === 1 ? '전반 ' : '후반 ') + Math.floor(Math.ceil(F.t) / 60) + ':' + ('0' + Math.ceil(F.t) % 60).slice(-2) : K.on ? (K.vs ? '나 ' + K.s + ' : ' + K.fs + ' 친구 · ' : '농구 ' + K.s + '점 · ') + Math.max(0, Math.ceil(K.t)) + '초' : PP.on ? PP.score() : M.on ? '나 ' + M.s[0] + ' : ' + M.s[1] + ' 친구' : H.on ? '찾은 친구 ' + H.n + '/5 · ' + Math.ceil(H.t) + '초' : ''; if (pop > 0) s = popT; var e = $('score'); if (s && e.textContent !== s) e.textContent = s; e.style.visibility = s ? 'visible' : 'hidden';
  }
  function kidsAll() { var l = walkers.concat(H.kids, F.team, [rival], pal ? [pal] : []); for (var k in crowd) l = l.concat(crowd[k].kids); return l.filter(function (a) { return !a.t; }); }
  var pop = 0, popT = ''; function popup(t, s) { pop = s || 1.3; popT = t; }
  function pow(v, n, kind) { var e = $('pow'); if (v == null) { e.style.visibility = 'hidden'; return; } e.style.visibility = 'visible'; if (kind) { e.children[0].style.left = kind === 'shot' ? '35%' : '0'; e.children[0].style.width = kind === 'shot' ? '49%' : '100%'; e.children[1].style.left = 'calc(' + v * 100 + '% - 3px)'; return; } e.children[0].style.left = (n - .062) * 100 + '%'; e.children[0].style.width = '12.4%'; e.children[1].style.left = 'calc(' + v * 100 + '% - 3px)'; }
  function aDown() {
    if (busy || RD.on) return; decide(); if (mode === 'basket') { aHold = 1; K.up = 0; return; }
    if (mode === 'shot') F.down('A'); else if (mode === 'pong') PP.smash(); else if (mode === 'pong0') PP.join(); else if (mode === 'swing') swing(); else if (mode === 'find') { if (tgt) { tgt.found = true; tgt.cheer = 1.5; H.n++; snd.ok(); meSay('찾았다!', (function (a) { return function () { say(a, '친구', '우와, 나를 찾았네!', 1.8); }; })(tgt)); } }
    else if (mode === 'bow') { me.bow = 1; greeted[tgt.key] = 1; tgt.bowT = 1; tgt.stop = 3; var c = tgt.room, i = S.next, n = classOf(i); var T0 = tgt, ans = tgt.boss ? '허허, 인사를 참 잘하는구나! 오늘도 씩씩하게!' : c ? (c.id === n.id ? '어서 와요! 칠판 문제를 같이 풀어 볼까요?' : passed(c) ? '또 왔네요! 다시 풀어 봐도 좋아요.' : '반가워요! 주황색 화살표를 따라가 보세요!') : pick(HELLO); talk = null; stopVoice('you'); meSay(T0.boss ? '안녕하세요, 교장 선생님!' : c ? '안녕하세요, 선생님!' : '안녕하세요!', function () { if (!busy) say(T0, T0.name, ans, 3.6); }); }
    else if (mode === 'talk') { tgt.stop = 2.5; say(tgt, tgt.name, tgt.boss ? pick(['꿈을 크게 가지렴!', '책을 많이 읽으면 생각이 쑥쑥 자란단다.', '우리 학교가 자랑스럽지?']) : pick(AGAIN)); }
    else if (mode === 'punch') punch(); else if (mode === 'lift') liftPanel(); else if (mode === 'eat') lunch(); else if (mode === 'music') musicTime(); else if (mode === 'science') scienceTime(); else if (mode === 'box') boxStart(); else if (mode === 'cafe') cafe(); else if (mode === 'fit') fit(); else if (mode === 'rps') rps();
    else if (mode === 'quiz') startClass(); else if (mode === 'bad') badStart(); else if (mode === 'hide') hideStart();
    else if (AK) { } else { if (tgt) { tgt.stop = 4; tgt.wave = 1; setTimeout(function (a) { a.wave = 0; }, 1600, tgt); talk = null; stopVoice('you'); talkT = 60; meSay('안녕!', (function (a) { return function () { if (!busy && !playing()) chat(a); }; })(tgt)); } else meSay('안녕!'); }
    decide();
  }
  function badStart() { M.on = true; M.s = [0, 0]; me.x = W.bad.x + 4.6; me.z = W.bad.z; me.yaw = -Math.PI / 2; me.pit = .12; say(rival, rival.name, '노란 동그라미로 가서, 초록색이 되면 쳐!', 3.4); M.f = null; M.wait = 1.6; M.lost = 0; }
  function aUp() { if (F.on) { F.up('A'); return; } if (aHold && K.up > .06 && mode === 'basket' && !K.fly) throwBall(); aHold = 0; K.up = 0; pow(null); }
  function bPress() { if (busy || RD.on) return; if (BX.on) { BX.guard = true; return; } if (F.on) { F.down('B'); return; } if (PP.on) { PP.exit(); return; } if (me.on) { var tr = W.tramp, up2 = Math.abs(me.y - tr.y - .3) < .15 && Math.hypot(me.x - tr.x, me.z - tr.z) < tr.r; me.vy = up2 ? 6.2 : 3.6; me.on = false; snd.jump(); if (up2) tone(180, 0, .3, .3, 'sine', 420); } }

  /* ---------- 칠판 문제 ---------- */
  var quiz = null, Q = window.SchoolQ; function idx(r) { return (r.g - 1) * 10 + r.c - 1; } function passed(r) { return S.cycle > 1 || idx(r) < S.next; }
  var TC = window.SchoolTeach ? window.SchoolTeach({ S: S, db: function () { return db; }, ac: function () { return AC; }, mouth: function (v) { $('tc').classList.toggle('on', !!v); } }) : null, prepd = null;
  // 교실에 들어서면 다섯 문제를 미리 골라 목소리를 받아 둔다
  function prep(r) {
    if (!TC || prepd && prepd.id === r.id) return; var g = r.g, l = ['국어', '수학', '영어', '과학'], skip = [], it = l.map(function (s) { var o = TC.pick(g, s, skip); if (o) skip.push(o.id); return o; }), rv = TC.due(g, skip);
    if (!rv) { var s5 = Q.SUBJ[(r.c + S.cycle) % 4]; it.push(TC.pick(g, s5, skip)); l.push(s5); } else { it.push(rv); l.push(rv.s); } prepd = { id: r.id, it: it, l: l, rev: !!rv }; TC.load('t').then(function () { var i = 0; (function nx() { if (!prepd || i >= it.length) return; var o = it[i++]; if (o) TC.load(o.p).then(nx); else nx(); })(); });
  }
  // 문제풀이를 누르고 1초 동안은 칠판이 눌리지 않는다. 그 사이에 누르기 시작한 손가락을 나중에 떼도 눌리지 않는다
  var QG = 0, qgd = 0; $('quiz').addEventListener('pointerdown', function () { qgd = Date.now() < QG; }, true);
  $('quiz').addEventListener('click', function (e) { if (Date.now() < QG || qgd && e.detail) { e.stopPropagation(); e.preventDefault(); } qgd = 0; }, true);
  function startClass() {
    var r = curRoom, c = crowd[r.id], n = classOf(S.next); if (r.id !== n.id && !passed(r)) { say(c.teacher, c.teacher.name, '반가워요! 주황색 화살표를 따라가 보세요!', 3); snd.no(); return; }
    prep(r); c.lesson = true; sayPack('0'); quiz = { r: r, c: c, i: 0, ok: 0, first: 0, iq: 0, cm: 0, miss: [], ms: [], list: prepd ? prepd.l : ['국어', '수학', '영어', '과학', Q.SUBJ[(r.c + S.cycle) % 4]], it: prepd ? prepd.it : [], rev: prepd && prepd.rev }; prepd = null; talk = null; stopVoice('you'); freeze(true); QG = Date.now() + 1000; $('quiz').classList.add('on'); snd.bell(); ask(); TC && TC.stock(r.g).then(null, function () { });
  }
  function el(t, x, c) { var e = document.createElement(t); if (x != null) e.innerHTML = x; if (c) e.className = c; return e; }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(R() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function mode2(m) { hintOff(); var b = $('bd'); if (m && CH.side) chatClose(); $('qc').style.visibility = m || !TC ? 'hidden' : 'visible'; b.classList.toggle('lec', m === 'lec'); $('qe').textContent = ''; if (!m) $('qp').style.visibility = 'hidden'; $('qx').style.visibility = 'visible'; $('qh').style.visibility = 'hidden'; }
  function ask() {
    var z = quiz, o = z.it[z.i], q; if (o) { q = {}; for (var k in o) q[k] = o[k]; q.key = o.k || o.id; q.o0 = o; } else q = Q.make(z.r.g, z.list[z.i], S.seen); z.q = q; z.tries = 0; z.hs = null; z.t0 = Date.now(); S.seen.push(q.key); if (S.seen.length > 2600) S.seen.splice(0, 300); show(true);
  }
  // 문제를 칠판에 쓴다. first: 처음 낼 때
  function show(first) {
    var z = quiz, q = z.q; z.lock = false; z.key = null; mode2(''); if (!q.o0) sayPack(z.r.g + CODE[q.s]); if (TC) TC.stop(); $('qr').textContent = z.r.g + '학년 ' + z.r.c + '반' + (q.ai ? ' · AI가 낸 문제' : ''); $('qs').textContent = q.s; $('qs').style.background = { 국어: '#ffb3a7', 수학: '#ffd166', 영어: '#a9dcff', 과학: '#b5e8a5' }[q.s]; $('qd').innerHTML = z.list.map(function (_, k) { return '<i class="' + (z.miss[k] ? 'bad' : k < z.i ? 'ok' : k === z.i ? 'now' : '') + '"></i>'; }).join('');
    $('qv').innerHTML = q.v || ''; $('qq').innerHTML = q.n != null ? q.q.replace(/=\s*\?\s*$/, '=') : q.q; $('qi').textContent = ''; $('qh').style.visibility = 'visible'; $('qx').textContent = '나가기'; var A = $('qa'), box; A.innerHTML = '';
    if (q.a) { box = el('div', null, 'ch'); shuffle(q.a).forEach(function (o) { var b = el('button', o); b.dataset.t = o; b.rv = o; b.onclick = function () { if (z.lock || b.disabled) return; if (o === q.a[0]) { b.classList.add('yes'); right(); } else { b.classList.add('no'); if (z.q.o0) b.disabled = true; else Array.prototype.forEach.call(box.children, function (c) { if (c.rv === q.a[0]) c.classList.add('yes'); }); wrong(); } }; box.appendChild(b); }); }
    else if (q.n != null) { var v = '', nb = el('span', '&nbsp;', 'slot num'); $('qq').appendChild(el('span', ' ')); $('qq').appendChild(nb); box = el('div', null, 'pad');['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '⌫', '확인'].forEach(function (k) { var b = el('button', k, k === '확인' ? 'ok' : ''); b.onclick = function () { if (z.lock) return; if (k === '⌫') v = v.slice(0, -1); else if (k === '확인') { if (!v) return; if (+v === q.n) { nb.classList.add('yes'); right(); return; } nb.classList.add('no'); wrong(); return; } else if (v.length < 7) v += k; nb.textContent = v || '\u00a0'; }; box.appendChild(b); }); z.key = function (e) { var k = e.key === 'Backspace' ? '⌫' : e.key === 'Enter' ? '확인' : e.key; Array.prototype.forEach.call(box.children, function (b) { if (b.textContent === k) { e.preventDefault(); b.click(); } }); }; }
    else { var word = !!q.w, goal = word ? q.w.split('') : q.o, put = [], line = el('div'); goal.forEach(function (g) { line.appendChild(el('span', g === ' ' ? '' : '&nbsp;', 'slot')); }); $('qq').appendChild(line); box = el('div', null, 'tiles'); var ex = word && goal.length < 7 ? shuffle('aeioustrnlm'.split('').filter(function (x) { return goal.indexOf(x) < 0; })).slice(0, 2) : [], tl = shuffle(goal.concat(ex)); if (!word) for (var g2 = 0; g2 < 6 && tl.join(' ') === goal.join(' '); g2++) tl = shuffle(goal); tl.forEach(function (g) { var b = el('button'); b.textContent = g; b.onclick = function () { if (z.lock || b.classList.contains('used')) return; b.classList.add('used'); put.push([g, b]); fill(); if (put.length === goal.length) { if (put.every(function (p, i) { return p[0] === goal[i]; })) { Array.prototype.forEach.call(line.children, function (s) { s.classList.add('yes'); }); right(); } else wrong(); } }; box.appendChild(b); }); var bk = el('button', '⌫'); bk.onclick = function () { if (z.lock || !put.length) return; put.pop()[1].classList.remove('used'); fill(); }; box.appendChild(bk); var fill = function () { goal.forEach(function (_, i) { line.children[i].textContent = put[i] ? put[i][0] : '\u00a0'; }); }; }
    A.appendChild(box); read(first);
  }
  // 문제와 보기를 읽어 준다. 읽는 보기는 테두리가 켜진다
  function read(first) {
    var z = quiz, q = z.q, o = q.o0; if (!TC) return; stopQ(); TC.stop(); lit(null); if (!o) { readQ(z, q, first && !z.i ? 2600 : first ? 500 : 50); return; }
    TC.wait(first ? .45 : .1).then(function () { if (!first) return 1; var k = z.i === 0 ? 'qf' : z.i === z.list.length - 1 ? z.rev ? 'rev' : 'ql' : 'q' + { 국어: 'k', 수학: 'm', 영어: 'e', 과학: 's' }[q.s]; return TC.talk(k); }).then(function () { return TC.wait(first ? .3 : 0); }).then(function () { return TC.say(o.p, 'q:' + o.id, [o.sq || TC.strip(o.q)]); }).then(function () {
      if (!q.a || q.nr) { TC.wait(.35).then(function () { return TC.talk(q.a ? 'qc' : q.n != null ? 'qn' : 'qw'); }); return; } var b = Array.prototype.slice.call($('qa').querySelectorAll('button')), i = 0; (function nx() { if (i >= b.length) { lit(null); TC.wait(.3).then(function () { return TC.talk('qc'); }); return; } var e = b[i++]; if (e.disabled) { nx(); return; } lit(e); TC.say(o.p, 'c:' + e.dataset.t, [TC.strip(e.dataset.t)]).then(function () { return TC.wait(.18); }).then(nx); })();
    });
  }
  /* 5초 동안 아무것도 누르지 않으면 힌트. 또 5초가 지나면 다른 힌트. 같은 힌트는 다시 하지 않는다
   * 순서: 문제에 딸린 힌트 → 녹음된 설명 가운데 답을 말하지 않는 문장 → AI 가 이 문제를 보고 쓴 힌트(가끔 틀린 보기 하나 지우기) */
  var IDLE = 5, hq = 0, hAt = 0; function hintOff() { var e = $('hb'); if (e) e.className = ''; } function poke() { hq = 0; } addEventListener('pointerdown', poke, true); addEventListener('keydown', poke, true);
  setInterval(function () { var n = Date.now(), dt = Math.min(.5, (n - hAt) / 1000), z = quiz; hAt = n; if (!TC || !z || !z.q || z.lock || CH.on || paused || document.hidden || $('bd').classList.contains('lec') || TC.busy() || RQ && RQ.end && AC && AC.currentTime < RQ.end) { hq = 0; return; } hq += dt; if (hq >= IDLE) { hq = 0; hint(z); } }, 200);
  function hintMore(z) {
    var h = z.hs, o = z.q.o0 || z.q; if (h.wait || h.fail > 2 || h.calls >= 6 || !TC.ai()) return; h.wait = 1; h.calls++;
    TC.hints(o, h.said, h.no).then(function (l) { h.wait = 0; var n = 0; l.forEach(function (t) { var k = TC.norm(t); if (h.keys[k]) return; h.keys[k] = 1; h.ai.push(t); n++; }); if (n) h.fail = 0; else h.fail++; }, function () { h.wait = 0; h.fail++; });
  }
  function hint(z) {
    var q = z.q, o = q.o0 || q, h = z.hs, t, my, b; if (!h) { h = z.hs = { n: 0, said: [], keys: {}, ai: [], no: [], fail: 0, calls: 0, wait: 0, own: [] }; [].concat(o.h || []).forEach(function (t) { if (!/하나씩 지워 가며/.test(t) && !TC.leak(o, t)) h.own.push({ h: 1, t: TC.strip(t) }); }); TC.lines(o).forEach(function (x) { h.own.push(x); }); h.own.forEach(function (x) { h.keys[TC.norm(x.t)] = 1; h.said.push(x.t); }); }
    if (h.ai.length < 3) hintMore(z); var bs = q.a ? Array.prototype.filter.call($('qa').querySelectorAll('button'), function (x) { return !x.disabled; }) : [], cut = bs.length > 2 && (h.n % 4 === 3 || !h.own.length && !h.ai.length);
    var show = function (s) { var e = $('hb'); e.textContent = s; e.className = ''; void e.offsetWidth; e.className = 'on'; }, lead = function (k) { return TC.wait(.05).then(function () { return TC.talk(k); }); };
    if (cut) { b = pick(bs.filter(function (x) { return x.dataset.t !== q.a[0]; })); h.no.push(TC.strip(b.dataset.t)); h.n++; TC.stop(); show(h.no.length > 1 ? '이것도 아니에요. 하나 지워 줄게요.' : '이것은 답이 아니에요.'); lit(b); lead(h.no.length > 1 ? 'hx1' : 'hx0').then(function () { lit(null); b.disabled = true; b.classList.add('cut'); }); return; }
    var x = h.own.shift(); if (x) t = x.t; else if (h.ai.length) { t = h.ai.shift(); h.said.push(t); } else return;   // 새 힌트가 아직 없으면 같은 말을 되풀이하지 않고 기다린다
    h.n++; TC.stop(); my = h.n; show(t); lead(my === 1 ? 'hi0' : 'hi' + (1 + (my - 2) % 4)).then(function () { return TC.wait(.15); }).then(function () { if (!x) return TC.dev(t); return x.h ? o.id ? TC.say(o.p, 'h:' + o.id, [t]) : TC.dev(t) : TC.say(o.p, 'e:' + (o.ek || o.id), TC.ex(o), null, [x.i]); });
  }
  function lit(e) { Array.prototype.forEach.call($('qa').querySelectorAll('.lit'), function (b) { b.classList.remove('lit'); }); if (e) e.classList.add('lit'); }
  addEventListener('keydown', function (e) { if (e.target && e.target.tagName === 'INPUT') return; if (quiz && quiz.key && quiz.q && quiz.q.n != null && !quiz.lock) quiz.key(e); });
  function stamp(t) { var e = $('qt'); e.textContent = t; e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); }
  function right() {
    var z = quiz, p = UP, o = z.q.o0; stopQ(); z.lock = true; z.ok++; if (!z.tries) z.first++; S.iq += p; z.iq += p; S.ok++; if (S.day !== today()) { S.day = today(); S.grow = 0; } if (S.grow < PERDAY && S.cm < MAXCM) { S.grow++; var b = S.cm; S.cm = Math.min(MAXCM, S.cm + STEP); z.cm += S.cm - b; }
    if (TC && o && !z.tries) TC.record(o, true, (Date.now() - z.t0) / 1000); save(); hud(); snd.ok(); stamp(pick(['참 잘했어요', '정답!', '최고예요', '멋져요']) + ' +' + UP); if (TC) TC.stop(); lit(null);
    if (!o) { 0; } hintOff(); setTimeout(function () { if (quiz !== z) return; var go = function () { if (go.d || quiz !== z) return; go.d = 1; next(); }; setTimeout(go, 3500); if (TC) TC.talk('yes').then(function () { return TC.wait(.25); }).then(go); else setTimeout(go, 800); }, 450);
  }
  function next() { var z = quiz; if (!z) return; if (TC) TC.stop(); z.i++; if (z.i < z.list.length) ask(); else tutor(); }
  /* ---------- 틀렸을 때: 삑 · 엑스 · 정답 · 풀이(건너뛸 수 없음, 적어도 30초) · 지능 −2 ----------
   * 풀이 글은 school-explain.js, 목소리는 school-say-묶음.js (미리 만든 음성, 엔진: 한국어 Supertonic 2, 영어 Kokoro). 없으면 기기의 목소리로 읽는다 */
  var UP = 1, DOWN = 2, MINSEC = 30, SX = window.SchoolX, hold = 0, EX = null, SAYL = {}, CODE = { 국어: 'ko', 수학: 'ma', 영어: 'en', 과학: 'sc' };
  function sayPack(g) {
    if (!SAYL[g]) { SAYL[g] = new Promise(function (ok) { var s = document.createElement('script'); s.src = 'school-say-' + g + '.js'; s.async = true; s.onload = function () { ok(true); }; s.onerror = function () { delete SAYL[g]; ok(false); }; document.head.appendChild(s); }); }
    if (g !== '0') Object.keys(SAYL).forEach(function (k) { if (k !== '0' && k[0] !== g[0]) { delete SAYL[k]; if (window.SCHOOL_SAY) delete window.SCHOOL_SAY[k]; } });
    return SAYL[g];
  }
  function sayBuf(k, g, cache) {
    if (cache[k]) return cache[k]; var W0 = window.SCHOOL_SAY || {}, d = (W0[g] && W0[g][k]) || (W0['0'] && W0['0'][k]); if (!d || !AC) return Promise.resolve(null);
    return cache[k] = new Promise(function (ok) { try { var b = atob(d), u = new Uint8Array(b.length), i; for (i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); AC.decodeAudioData(u.buffer, ok, function () { ok(null); }); } catch (e) { ok(null); } });
  }
  function beep() { if (!AC) return; var n = AC.currentTime, g = AC.createGain(), o = AC.createOscillator(); o.type = 'square'; o.frequency.value = 1050; g.gain.setValueAtTime(0, n); g.gain.linearRampToValueAtTime(.165, n + .008); g.gain.setValueAtTime(.165, n + .75); g.gain.linearRampToValueAtTime(0, n + .78); o.connect(g); g.connect(AC.destination); o.start(n); o.stop(n + .8); }
  // 말조각을 차례로 읽는다. 새로 읽으면 앞의 것은 멈춘다
  var RQ = null;
  function stopQ() { var o = RQ; RQ = null; if (o) o.src.forEach(function (s) { try { s.stop(); } catch (e) { } }); try { speechSynthesis.cancel(); } catch (e) { } }
  function readU(us, g, wait) {
    stopQ(); var o = RQ = { src: [] }, t0 = Date.now(), cache = {}, go = function () {
      if (go.d || RQ !== o) return; go.d = 1; Promise.all(us.map(function (u) { return sayBuf(u.k, g, cache); })).then(function (b) {
        if (RQ !== o) return; setTimeout(function () { if (RQ !== o) return; if (AC && AC.state === 'running' && b.every(Boolean)) { var t = AC.currentTime + .05; b.forEach(function (x, i) { var s = AC.createBufferSource(), v = AC.createGain(); s.buffer = x; v.gain.value = .95; s.connect(v); v.connect(AC.destination); s.start(t); o.src.push(s); t += x.duration + us[i].p; }); o.end = t; } else tts(us.map(function (u) { return u.k.slice(2); }).join(' '), 'tf1'); }, Math.max(0, (wait || 0) - (Date.now() - t0)));
      }); };
    Promise.all([sayPack('0'), sayPack(g)]).then(go); setTimeout(go, 8000);
  }
  // 문제를 읽는다. 영어 낱말 문제는 낱말을 사전처럼 또박또박 세 번, 다른 영어 문제는 말을 한 번 더
  function readQ(z, q, wait) { var us = SX.title(q).u.slice(), n = q.voc ? 3 : q.say ? 1 : 0, i; for (i = 0; i < n; i++) us.push({ k: SX.en(q.voc ? q.voc[0] : q.say), p: .8 }); if (n) us[us.length - n - 1].p = .7; readU(us, z.r.g + CODE[q.s], wait); }
  function wrong0() {
    var z = quiz, q = z.q; if (z.lock) return; z.lock = true; z.key = null; z.miss[z.i] = 1; audio();
    S.iq -= DOWN; S.dn += DOWN; z.iq -= DOWN; hold = DOWN; save(); hud();       // 도중에 나가도 점수는 이미 내려가 있다. 화면 숫자는 풀이가 끝난 뒤 바뀐다
    stopQ(); beep(); $('qx').style.visibility = $('qh').style.visibility = 'hidden';
    $('xx').classList.add('on'); var g = z.r.g + CODE[q.s], t0 = Date.now(), go = function () { if (go.d || quiz !== z) return; go.d = 1; setTimeout(function () { if (quiz === z) explain(z, q, g); }, Math.max(0, 1700 - (Date.now() - t0))); };
    Promise.all([sayPack('0'), sayPack(g)]).then(go); setTimeout(go, 7000);
  }
  function explain(z, q, g) {
    $('xx').classList.remove('on'); var L = SX.lines(q), ti = SX.title(q), box = $('et'), cache = {}, row = function (l, tag, c) { var p = el(tag, l.h.map(function (h) { return '<s>' + h + '</s>'; }).join(''), c); l.el = p; l.s = p.children; l.n = 0; return p; };
    $('ev').innerHTML = q.v || ''; $('ev').style.display = q.v ? '' : 'none'; $('eq').innerHTML = ''; box.innerHTML = '';
    $('eq').appendChild(row(ti, 'span')); L.unshift(ti);
    L.forEach(function (l) { if (l !== ti) box.appendChild(row(l, 'p', l === L[1] ? 'a' : '')); });
    $('ex').classList.add('on'); box.scrollTop = 0; var lo = 16, hi = Math.min(34, Math.max(20, innerHeight * .055)); box.style.fontSize = hi + 'px'; while (box.scrollHeight > box.clientHeight && hi > lo) { hi -= 1; box.style.fontSize = hi + 'px'; }
    var e = EX = { z: z, i: -1, t: 0, sec: 0, cur: null, src: [], last: Date.now(), acT: 0, stall: 0 };
    function show(l, n) { n = Math.min(l.s.length, Math.floor(n)); while (l.n < n) l.s[l.n++].className = 'v'; }
    function next() {
      if (e.cur) show(e.cur, 1e4); e.cur = null; e.i++; if (e.i >= L.length) { e.done = true; return; }
      var l = L[e.i]; e.wait = true; if (L[e.i + 1]) L[e.i + 1].u.forEach(function (u) { sayBuf(u.k, g, cache); });
      Promise.all(l.u.map(function (u) { return sayBuf(u.k, g, cache); })).then(function (b) {
        if (EX !== e) return; e.wait = false; e.t = 0; e.stall = 0; var t = .06, from = 0, ok = AC && AC.state === 'running' && b.every(Boolean); l.tm = [];
        if (ok) { var n0 = AC.currentTime; e.acT = n0; e.src = []; b.forEach(function (x, k) { var s = AC.createBufferSource(), v = AC.createGain(); s.buffer = x; v.gain.value = .95; s.connect(v); v.connect(AC.destination); s.start(n0 + t); e.src.push(s); l.tm.push([t, t + x.duration, from, l.u[k].e]); from = l.u[k].e; t += x.duration + l.u[k].p; }); l.len = t; l.ac = true; }
        else { var say2 = l.u.map(function (u) { return u.k.slice(2); }).join(' '); tts(say2, 'tf1'); l.len = say2.length * .19 + .9; l.tm = [[.1, l.len - .5, 0, l.s.length]]; }
        e.cur = l; if (l.el.parentNode === box) box.scrollTop = Math.max(0, l.el.offsetTop + l.el.offsetHeight - box.clientHeight + 6);
      });
    }
    e.stop = function () { clearInterval(e.iv); e.src.forEach(function (s) { try { s.stop(); } catch (x) { } }); try { speechSynthesis.cancel(); } catch (x) { } if (EX === e) EX = null; };
    e.iv = setInterval(function () {
      var n = Date.now(), dt = Math.min(.25, (n - e.last) / 1000); e.last = n; if (quiz !== z) { e.stop(); return; } if (document.hidden) return; e.sec += dt; var l = e.cur;
      if (l) {
        if (l.ac) { var c = AC.currentTime, d = c - e.acT; e.acT = c; if (d > 0) { e.t += d; e.stall = 0; } else { e.stall += dt; if (e.stall > 1.5) e.t += dt; } } else e.t += dt;
        for (var k = 0; k < l.tm.length; k++) { var m = l.tm[k]; if (e.t >= m[1]) show(l, m[3]); else { if (e.t > m[0]) show(l, m[2] + Math.ceil((m[3] - m[2]) * (e.t - m[0]) / (m[1] - m[0]))); break; } }
        if (e.t >= l.len) next();
      }
      var r = Math.max(0, Math.ceil(MINSEC - e.sec)), tx = r ? String(r) : '끝까지', st = e.done ? '다시 천천히 읽어 보세요' : '선생님 설명을 잘 들어요'; if ($('ec').textContent !== tx) $('ec').textContent = tx; if ($('es').textContent !== st) $('es').textContent = st; $('eb').style.transform = 'scaleX(' + Math.min(1, e.sec / MINSEC).toFixed(3) + ')';
      if (e.done && e.sec >= MINSEC) { e.stop(); lose(z, cache, g); }
    }, 60);
    next();
  }
  document.addEventListener('visibilitychange', function () { if (EX && AC) { if (document.hidden) AC.suspend(); else AC.resume(); } });
  // 지능 −2 를 세로 셈으로: 처음 점수 → −2 → 줄 → 답(한 칸씩 떨어지며)
  function lose(z, cache, g) {
    var a = S.iq + DOWN, n = 0, N = $('ln'), f = function (v) { return String(v).replace('-', '−'); }, on = function (id) { $(id).classList.add('v'); }; ['la', 'lm', 'll', 'ln'].forEach(function (i) { $(i).className = ''; }); $('la').textContent = f(a); $('lm').firstChild.textContent = '−'; $('lm').lastChild.textContent = DOWN; N.textContent = f(a); $('ex').classList.remove('on'); $('lose').className = 'on'; on('la');
    var us = SX.parse('지능 점수가 내려갔습니다.' + (a >= DOWN ? ' [' + a + ']−[' + DOWN + ']=[' + (a - DOWN) + '].' : '')).u; readU(us, g, 0);
    setTimeout(function () { if (quiz === z) { on('lm'); tone(430, 0, .3, .4, 'triangle', 330); } }, 1900); setTimeout(function () { if (quiz === z) on('ll'); }, 2700);
    function step() { if (quiz !== z) return; if (!n) on('ln'); n++; N.textContent = f(a - n); N.className = 'v'; void N.offsetWidth; N.className = 'v dn'; tone(520 - n * 110, 0, .5, .5, 'triangle', 200 - n * 30); hold = DOWN - n; hud(); if (n < DOWN) setTimeout(step, 750); else { $('lose').classList.add('end'); [392, 330, 262, 196].forEach(function (f, i) { tone(f, .5 + i * .2, .32, .4, 'triangle'); }); setTimeout(function () { if (quiz !== z) return; $('lose').className = ''; if (z.q.o0) after(); else nextQ(z); }, 2800); } }
    setTimeout(step, 3500);
  }
  function nextQ(z) { z.i++; if (z.i < z.list.length) ask(); else finish(); }
  // 설명이 녹음된 문제: 삑 · 엑스 · 지능 −2(처음 틀렸을 때 한 번) → 선생님 설명 → 다시 풀기
  function wrong() {
    var z = quiz, o = z.q.o0; if (z.lock) return; if (!o) { mode2('lec'); mode2(''); $('qc').style.visibility = 'hidden'; TC.stop(); lit(null); wrong0(); return; } z.tries++; z.lock = true; z.key = null; TC.stop(); lit(null); beep(); $('xx').classList.add('on'); $('qx').style.visibility = $('qh').style.visibility = 'hidden';
    if (z.tries === 1) { z.miss[z.i] = 1; S.iq -= DOWN; S.dn += DOWN; z.iq -= DOWN; hold = DOWN; TC.record(o, false, (Date.now() - z.t0) / 1000); z.ms.push(o); save(); hud(); } setTimeout(function () { $('xx').classList.remove('on'); if (quiz === z) lecture(false); }, 1500);
  }
  /* 설명 시간. 맞으면: 왜 맞는지. 틀리면: 설명 → 따라 말하기 → (모자라면 한 번 더), 30초가 지나기 전에는 넘어갈 수 없다 */
  var MINLEC = 30;
  function sent(t) { $('qe').innerHTML = TC.html(t); $('qe').classList.remove('in'); void $('qe').offsetWidth; $('qe').classList.add('in'); }
  function lecture(ok) {
    var z = quiz, o = z.q.o0, e = TC.ex(o), eid = 'e:' + (o.ek || o.id), L = e.length - 1, t0 = Date.now(), A = $('qa'), two = z.tries > 1 ? TC.sib(o) : null; z.lock = true; z.key = null; TC.stop(); mode2('lec'); $('qv').innerHTML = o.x || o.v || ''; $('qi').textContent = ''; var sq = $('qq'); sq.innerHTML = o.q.replace(/=\s*\?\s*$/, '= ?'); A.innerHTML = '';
    function el2() { return (Date.now() - t0) / 1000; } function fin() { TC.heard(el2()); }
    if (ok) { var nb = el('button', '다음 문제', 'next'); nb.onclick = function () { fin(); next(); }; A.appendChild(nb); TC.talk('ok', sent).then(function () { return TC.say(o.p, eid, e, function (i) { sent(e[i]); }); }).then(function () { nb.classList.add('go'); }); return; }
    $('qx').style.visibility = 'hidden'; $('qp').style.visibility = 'visible'; var bar = $('qp').firstChild; A.innerHTML = '<div class="tch"><b>👂</b><span>선생님 설명 시간이에요. 잘 듣고 따라 해 보세요.</span></div>'; bar.style.width = '0';
    (function tk() { if (quiz !== z || !z.lock || !$('bd').classList.contains('lec')) return; bar.style.width = Math.min(100, el2() / MINLEC * 100) + '%'; if (el2() < MINLEC) setTimeout(tk, 250); })();
    TC.talk('no', sent).then(function () { if (!two) return; return TC.talk('sib', sent).then(function () { $('qv').innerHTML = two.x || two.v || ''; sq.innerHTML = two.q; return TC.load(two.p); }).then(function () { return TC.say(two.p, 'q:' + two.id, [TC.strip(two.q)], function () { sent(TC.strip(two.q)); }); }).then(function () { return TC.say(two.p, 'e:' + two.id, two.e, function (i) { sent(two.e[i]); }); }).then(function () { $('qv').innerHTML = o.x || o.v || ''; sq.innerHTML = o.q; return TC.wait(.6); }); })
      .then(function () { return TC.say(o.p, eid, e, function (i) { sent(e[i]); }); }).then(function () { return TC.talk('rep', sent); }).then(function () { return TC.say(o.p, eid, e, function (i) { sent(e[i]); }, [L]); }).then(function () { A.querySelector('.tch').innerHTML = '<b>🗣️</b><span>지금 따라 말해 보세요!</span>'; return TC.wait(Math.min(6, 1.6 + e[L].length * .16)); }).then(function () { return TC.say(o.p, eid, e, function () { }, [L]); })
      .then(function again() { if (el2() >= MINLEC) return; A.querySelector('.tch').innerHTML = '<b>👂</b><span>한 번 더 들어 봐요.</span>'; return TC.talk('more', sent).then(function () { return TC.say(o.p, eid, e, function (i) { sent(e[i]); }); }).then(again); })
      .then(function () { return TC.talk('again', sent); }).then(function () { fin(); save(); if (z.tries === 1) lose(z, {}, '0'); else after(); });
  }
  // 설명이 끝난 뒤: 다시 풀거나, 더 물어보거나
  function after() {
    var z = quiz, o = z.q.o0, A = $('qa'); $('qx').style.visibility = 'visible'; A.innerHTML = ''; var w = el('div', null, 'duo'), a = el('button', '다시 풀어 볼래요', 'next'), b = el('button', '아직 모르겠어요', 'next sub'); a.onclick = function () { show(); }; w.appendChild(a); if (TC.ai() || TC.sib(o)) { b.onclick = help; w.appendChild(b); } A.appendChild(w);
  }
  function help() {
    var z = quiz, o = z.q.o0, A = $('qa'); TC.stop(); if (!TC.ai()) { example(); return; } A.innerHTML = ''; var w = el('div', null, 'ch'); [['🐣 더 쉽게', 'easy'], ['🎨 그림으로', 'pic'], ['⚽ 다른 이야기로', 'other']].forEach(function (x) { var b = el('button', x[0]); b.onclick = function () { aiSay(x[1]); }; w.appendChild(b); });
    var m = el('button', TC.mic() ? '🎤 말로 물어보기' : '다시 풀어 볼래요'); m.onclick = function () { if (TC.mic()) speakAsk(m); else show(); }; w.appendChild(m); A.appendChild(w); TC.talk('ai1', sent);
  }
  function speakAsk(m) { TC.stop(); m.textContent = '🎤 듣고 있어요…'; m.classList.add('lit'); sent('무엇이 궁금한지 말해 보세요.'); TC.listen(function (t) { $('qe').textContent = t; }).then(function (t) { if (!quiz || !m.isConnected) return; if (!t) { help(); return; } aiSay('ask', t); }); }
  function example() { var z = quiz, o = z.q.o0, s = TC.sib(o); if (!s) { after(); return; } TC.stop(); $('qa').innerHTML = '<div class="tch"><b>👂</b><span>비슷한 문제로 같이 해 봐요.</span></div>'; TC.talk('sib', sent).then(function () { $('qv').innerHTML = s.x || s.v || ''; $('qq').innerHTML = s.q; return TC.say(s.p, 'q:' + s.id, [TC.strip(s.q)], function () { sent(TC.strip(s.q)); }); }).then(function () { return TC.say(s.p, 'e:' + s.id, s.e, function (i) { sent(s.e[i]); }); }).then(function () { $('qv').innerHTML = o.x || o.v || ''; $('qq').innerHTML = o.q; after(); }); }
  function aiSay(kind, said) {
    var z = quiz, o = z.q.o0; TC.stop(); $('qa').innerHTML = '<div class="tch think"><b>👂</b><span>선생님이 생각하고 있어요…</span></div>'; $('qx').style.visibility = 'visible'; TC.talk('ai0', sent); var my = z.ai = {};
    TC.help(o, kind, said).then(function (r) { if (quiz !== z || z.ai !== my) return; TC.stop(); $('qa').innerHTML = '<div class="tch"><b>👂</b><span>AI 선생님이 다시 설명해요.</span></div>'; if (r.pic) { var p = el('div', null, 'aip'); p.textContent = r.pic; $('qv').innerHTML = ''; $('qv').appendChild(p); } var i = 0; (function nx() { if (i >= r.lines.length) { after(); return; } var t = r.lines[i++]; $('qe').textContent = t; TC.dev(t).then(function () { return TC.wait(.35); }).then(nx); })(); }, function () { if (quiz !== z || z.ai !== my) return; if (TC.sib(o)) example(); else { TC.stop(); $('qa').innerHTML = ''; TC.say(o.p, 'e:' + (o.ek || o.id), TC.ex(o), function (i) { sent(TC.ex(o)[i]); }).then(after); } });
  }
  /* 꼬마 선생님: 오늘 틀렸던(없으면 오늘 푼) 수학 문제를 재이가 설명한다. 마이크가 되면 말로, 안 되면 순서대로 누르기 */
  function tutor() {
    var z = quiz, l = z.ms.concat(z.it).filter(function (o) { return o && TC.steps(o); }), o = l[0]; if (!TC || !o) { finish(); return; } z.q = { o0: o, s: o.s }; z.lock = true; mode2('lec'); $('qs').textContent = '꼬마 선생님'; $('qs').style.background = '#ffd166'; $('qv').innerHTML = o.v || ''; $('qq').innerHTML = o.q.replace(/=\s*\?\s*$/, '= ' + (o.n != null ? o.n : TC.ans(o))); $('qi').textContent = ''; $('qa').innerHTML = '';
    if (TC.mic()) { var w = el('div', null, 'duo'), a = el('button', '🎤 설명할래요', 'next'), b = el('button', '눌러서 할래요', 'next sub'); w.appendChild(a); w.appendChild(b); $('qa').appendChild(w); b.onclick = function () { TC.stop(); order(o); }; a.onclick = function () { TC.stop(); a.textContent = '🎤 듣고 있어요…'; a.classList.add('lit'); b.disabled = true; sent('어떻게 푸는지 말해 주세요.'); TC.listen(function (t) { $('qe').textContent = t; }).then(function (t) { if (quiz !== z) return; if (!t) { order(o); return; } $('qa').innerHTML = '<div class="tch think"><b>👂</b><span>선생님이 듣고 생각해요…</span></div>'; TC.judge(o, t).then(function (r) { if (quiz !== z) return; praise(r.good, r.lines); }, function () { if (quiz === z) order(o); }); }); }; TC.talk('ai2', sent); return; }
    TC.talk('ai2', sent).then(function () { sent('푸는 순서대로 눌러 보세요.'); }); order(o, 1);
  }
  function order(o, q) {
    var z = quiz, st = TC.steps(o), n = 0, w = el('div', null, 'steps'); if (!q) sent('푸는 순서대로 눌러 보세요.'); $('qa').innerHTML = ''; var sh = shuffle(st); if (sh[0] === st[0] && sh[1] === st[1]) sh.reverse(); sh.forEach(function (s) { var b = el('button', '<i></i><span>' + TC.html(s.t) + '</span>'); b.onclick = function () { if (b.classList.contains('yes')) return; if (s !== st[n]) { snd.no(); b.classList.add('sh'); setTimeout(function () { b.classList.remove('sh'); }, 450); return; } n++; b.classList.add('yes'); b.firstChild.textContent = n; TC.stop(); TC.say(o.p, 'e:' + o.id, o.e, null, [s.i]).then(function () { if (n >= st.length) praise(true); }); }; w.appendChild(b); }); $('qa').appendChild(w);
  }
  function praise(good, lines) { var z = quiz; TC.stop(); snd.yay(); S.iq += UP; z.iq += UP; save(); hud(); stamp(good ? '꼬마 선생님!' : '잘했어요'); $('qa').innerHTML = ''; var b = el('button', '끝!', 'next'); b.onclick = function () { TC.stop(); finish(); }; $('qa').appendChild(b); TC.talk(good ? 'ai3' : 'ai4', sent).then(function () { var i = 0; (function nx() { if (!lines || i >= lines.length) return; var t = lines[i++]; $('qe').textContent = t; TC.dev(t).then(nx); })(); }); }
  function finish() {
    var z = quiz, nx = idx(z.r) === S.next, wrap = false; z.q = null; z.key = null; mode2(''); $('qc').style.visibility = 'hidden'; $('qh').style.visibility = 'hidden'; if (nx) { S.next++; if (S.next >= 60) { S.next = 0; S.cycle++; wrap = true; } } save(); hud(); snd.yay(); $('qd').innerHTML = z.list.map(function (_, k) { return '<i class="' + (z.miss[k] ? 'bad' : 'ok') + '"></i>'; }).join(''); $('qv').innerHTML = ''; $('qi').textContent = S.grow >= PERDAY ? '오늘 키는 다 자랐어요. 지능은 계속 올라요!' : '';
    var n = classOf(S.next); $('qq').innerHTML = '<div class="res"><span>한 번에 맞힌 문제</span><b>' + z.first + ' / ' + z.list.length + '</b><span>지능</span><b>' + (z.iq > 0 ? '+' : '') + String(z.iq).replace('-', '−') + '</b><span>키</span><b>' + S.cm.toFixed(1) + ' cm</b></div>'; stamp(wrap ? '60반 모두 통과!' : z.r.g + '학년 ' + z.r.c + '반 통과!');
    var b = el('button', '다음은 ' + n.g + '학년 ' + n.c + '반!', 'next'); b.onclick = function () { if (window.JaeyTime && JaeyTime.stageEnd()) return; closeQuiz(); }; $('qa').innerHTML = ''; $('qa').appendChild(b); z.c.kids.forEach(function (k) { k.cheer = 3; }); $('qx').textContent = '닫기';
    // AI 담임 선생님: 약한 단원을 골라 다음 수업에 반영하고 부모님 보고를 쓴다. 기다리게 하지 않는다
    if (TC && TC.ai() && (z.ms.length || !S.rp[TC.day()] || Date.now() - ((S.ai || {}).t || 0) > 18e5)) TC.plan().then(function (r) { save(); if (quiz === z && r.kid) { $('qi').textContent = 'AI 선생님: ' + r.kid; TC.dev(r.kid); } }, function () { });
  }
  function closeQuiz() { if (!quiz) return; if (CH.side) chatClose(); var c = quiz.c; c.lesson = false; c.kids.forEach(function (k) { if (k.cheer) k.cheer = 2.5; k.home = 0; if (!k.sit) k.path = null; }); quiz = null; stopQ(); hold = 0; $('xx').className = $('ex').className = $('lose').className = ''; if (EX) EX.stop(); if (TC) { TC.stop(); TC.free(); } mode2(''); $('quiz').classList.remove('on'); freeze(false); }
  $('qx').onclick = function () { var done = quiz && !quiz.q; closeQuiz(); if (done && window.JaeyTime) JaeyTime.stageEnd(); }; $('qh').onclick = function () { if (quiz && quiz.q && !quiz.lock) read(); };
  /* AI 와 이야기하기: 누르거나, 말하거나, 글을 써서 */
  var CH = { id: 'claude', l: { claude: [], astra: [] }, on: false, busy: 0 }, STARTS = ['오늘 배운 것 물어봐 줘', '재미있는 과학 이야기 해 줘', '수수께끼 내 줘', '영어로 인사하는 법 알려 줘'];
  function chatOpen() { if (quiz && TC) { chatSide(); return; } if (!TC || playing() || RD.on || !started) return; endAsk(); talk = null; stopVoice('you'); CH.on = true; freeze(true); $('cht').classList.add('on'); chatDraw(); }
  // 문제를 풀 때는 칠판 옆에 연다. 설명을 듣는 동안에는 닫힌다
  function chatSide() { if (CH.on) { chatClose(); return; } CH.on = CH.side = true; document.body.classList.add('side'); $('cht').classList.add('on'); chatDraw(); }
  function chatClose() { if (CH.side) { CH.side = CH.on = false; CH.busy = 0; if (TC.hear) try { TC.hear.abort(); } catch (e) { } document.body.classList.remove('side'); $('cht').classList.remove('on'); try { speechSynthesis.cancel(); } catch (e) { } return; } CH.on = false; CH.busy = 0; TC.stop(); if (TC.hear) try { TC.hear.abort(); } catch (e) { } $('cht').classList.remove('on'); freeze(false); }
  function chatDraw() {
    var t = $('ctab'), b = TC.brains(), me2 = b.filter(function (x) { return x.id === CH.id; })[0], L = $('cl'), l = CH.l[CH.id]; t.innerHTML = ''; b.forEach(function (x) { var e = el('button', ''); e.textContent = x.name; e.className = x.id === CH.id ? 'on' : ''; e.onclick = function () { if (CH.busy) return; TC.stop(); CH.id = x.id; TC.pref = x.id; chatDraw(); if (x.id === 'astra' && !x.on && window.STUDY_ASTRA && STUDY_ASTRA.can()) { CH.find = 1; chatDraw(); STUDY_ASTRA.hello().then(function () { CH.find = 0; if (CH.on && CH.id === 'astra') chatDraw(); }); } }; t.appendChild(e); }); L.innerHTML = ''; function bub(c, s) { var e = el('div', null, 'bb ' + c); e.textContent = s; L.appendChild(e); return e; }
    if (!me2.on) bub('ai', CH.id === 'astra' ? CH.find ? '아스트라를 부르고 있어요…' : window.STUDY_ASTRA && STUDY_ASTRA.can() ? '아스트라가 대답하지 않아요. 집 컴퓨터에서 「아스트라 이음이」를 켜고 다시 눌러 주세요. 그동안 클로드와 이야기해 보세요!' : '아스트라는 이 화면에서는 대답할 수 없어요. 지금은 클로드와 이야기해 보세요!' : '클로드는 Claude 에서 열었을 때 이야기할 수 있어요.'); else if (!l.length) bub('ai', CH.side ? 'AI ' + me2.name + '예요. 문제를 풀다가 막히면 물어보세요. 답 말고 힌트를 줄게요!' : '안녕! 나는 AI ' + me2.name + '예요. 무엇이든 물어보세요!'); l.forEach(function (x) { bub(x.role === 'user' ? 'me' : 'ai', x.content); }); if (CH.busy) bub('ai th', '생각하고 있어요…'); L.scrollTop = 1e6;
    var q = $('cq'); q.innerHTML = ''; q.style.visibility = me2.on ? 'visible' : 'hidden'; (CH.side ? ['힌트 하나만 줘', '무슨 뜻이야?', '쉬운 말로 말해 줘'] : STARTS).forEach(function (s) { var e = el('button', ''); e.textContent = s; e.onclick = function () { chatSend(s); }; q.appendChild(e); }); $('cm').style.display = TC.micOn() ? '' : 'none'; $('cf').style.visibility = me2.on ? 'visible' : 'hidden';
  }
  function chatSend(t) { t = String(t || '').trim().slice(0, 300); if (!t || CH.busy) return; var id = CH.id, l = CH.l[id], my = CH.busy = Date.now(); TC.stop(); l.push({ role: 'user', content: t }); $('ci').value = ''; chatDraw(); TC.chat(id, l, CH.side && quiz && quiz.q && quiz.q.o0).then(function (r) { l.push({ role: 'assistant', content: r }); if (CH.busy !== my) return; CH.busy = 0; if (CH.on) { chatDraw(); if (TC.koVoice() && !(quiz && quiz.lock)) TC.dev(r); } }, function (er) { l.pop(); if (id === 'astra' && window.STUDY_ASTRA && !(er && er.say)) STUDY_ASTRA.ready = false; if (CH.busy !== my) return; CH.busy = 0; if (CH.on) { chatDraw(); var e = el('div', null, 'bb ai'); e.textContent = er && er.say || '지금은 대답을 못 했어요. 조금 뒤에 다시 눌러 주세요.'; $('cl').appendChild(e); $('cl').scrollTop = 1e6; } }); }
  if ($('cht')) { $('aiBtn').onclick = $('qc').onclick = chatOpen; $('cx').onclick = chatClose; $('cf').onsubmit = function (e) { e.preventDefault(); chatSend($('ci').value); }; $('cm').onclick = function () { var m = $('cm'); if (CH.busy || m.classList.contains('lit')) return; TC.stop(); m.classList.add('lit'); $('ci').value = ''; $('ci').placeholder = '듣고 있어요… 말해 보세요'; TC.listen(function (t) { $('ci').value = t; }).then(function (t) { m.classList.remove('lit'); $('ci').placeholder = '여기에 써도 돼요'; if (CH.on) { if (t) chatSend(t); else chatDraw(); } }); }; }
  /* 부모님 보고 */
  function report() {
    var e = $('rep'), tabs = $('rt'), bd = $('rb'); e.classList.add('on'); tabs.innerHTML = ''; users.filter(function (u) { return guest(u) || isAdmin(); }).forEach(function (u, i) { var b = el('button', ''); b.textContent = u.n; b.onclick = function () { Array.prototype.forEach.call(tabs.children, function (x) { x.classList.toggle('on', x === b); }); var o = peek(u); bd.innerHTML = TC.report(o); bd.scrollTop = 0; if (db && !guest(u)) db.doc(uDoc(u)).get().then(function (x) { var y = x && x.exists !== false && x.data && x.data(); if (y && (+y.ts || 0) > (+o.ts || 0) && b.classList.contains('on')) bd.innerHTML = TC.report(y); }, function () { }); }; tabs.appendChild(b); if (!i) b.click(); });
  }
  if ($('rx')) $('rx').onclick = function () { $('rep').classList.remove('on'); };

  /* ---------- 지도 ---------- */
  var SP;
  function spots() { var n = classOf(S.next), rm = function (id) { var r = W.byId[id]; return function () { go(r.nIn.x, r.y, r.nOut.z, r.s > 0 ? 0 : Math.PI); }; }; var o = [['다음 교실 ' + n.g + '학년 ' + n.c + '반', rm(n.id), 1], ['운동장 축구', function () { go(23, 0, -5, Math.PI / 2); }], ['체육관 농구', function () { go(4, 0, -42.6, Math.PI / 2); }], ['체육관 배드민턴', function () { go(-10.5, 0, -42.6, -Math.PI / 2); }], ['뒤뜰 숨바꼭질', function () { go(-51, 0, -46, .1); }], ['가운데 꽃뜰', function () { go(-22, 0, 1, -2); }], ['교문', function () { go(70, 0, 59, -2.2); }]];
    ['음악실', '과학실', '복싱장', '키즈카페', '놀이방', '헬스장', '급식실', '별다방 카페', '시청각실', '탁구장', '요리 실습실', '교장실', '교무실', '보건실', '도서관', '컴퓨터실', '미술실'].forEach(function (k) { o.push([W.floorName(W.byId[k].lv) + ' ' + k, rm(k), 0, k]); }); return o; }
  function go(x, y, z, yaw) { me.x = x; me.y = y; me.z = z; me.yaw = yaw; me.pit = 0; me.vy = 0; closeMap(); trail = []; if (pal) { pal.x = x; pal.y = y; pal.z = z; } curRoom = W.roomAt(x, y, z); vis(); fillRooms(); if (boss.gate) bossHome(); }
  function openMap() {
    if (busy) return; freeze(true); var s = '', rc = function (b, c, t, tx, tz) { return '<rect x="' + b[0] + '" y="' + b[1] + '" width="' + (b[2] - b[0]) + '" height="' + (b[3] - b[1]) + '" rx="1.5" fill="' + c + '" stroke="#17524c"/>' + (t || []).map(function (l, i) { return '<text x="' + tx + '" y="' + (tz + i * 6) + '" font-size="5.4" text-anchor="middle" fill="#fff" font-family="Jua,sans-serif">' + l + '</text>'; }).join(''); }, B = W.BB, p = W.pitch, gl = goal(), gx = gl.r ? (gl.r.x0 + gl.r.x1) / 2 : gl.p[0], gz = gl.r ? gl.r.Z(gl.r.D / 2) : gl.p[2];
    s += '<rect x="-88" y="-66" width="170" height="140" rx="6" fill="#d9c9ad"/><rect x="19.5" y="-46" width="55" height="82" rx="3" fill="#e9d5ae"/><rect x="' + p.x0 + '" y="' + p.z0 + '" width="44" height="66" fill="none" stroke="#fff"/><circle cx="47" cy="-5" r="6" fill="none" stroke="#fff"/><text x="47" y="12" font-size="6" text-anchor="middle" fill="#7a5a2c" font-family="Jua,sans-serif">운동장</text><circle cx="-45" cy="-52" r="6" fill="#74ad52" stroke="#fff"/><text x="-60" y="-56" font-size="5.4" text-anchor="middle" fill="#3f6b2c" font-family="Jua,sans-serif">뒤뜰</text>' + '<rect x="-8" y="-33" width="5" height="80" fill="#f2b28c"/><circle cx="-42" cy="-8" r="7" fill="#6cc3dd" stroke="#fff"/><text x="-42" y="8" font-size="5.4" text-anchor="middle" fill="#3f6b2c" font-family="Jua,sans-serif">꽃뜰</text>' + rc(B.S, '#2b8f86', ['본관 지하 1층 ~ 7층'], -11, 55) + rc(B.G, '#66727c', ['체육관'], -7, -41) + '<text x="76" y="64" font-size="5.4" text-anchor="middle" fill="#17524c" font-family="Jua,sans-serif">교문</text>';
    s += '<circle cx="' + gx + '" cy="' + gz + '" r="3.6" fill="#e8703a" stroke="#fff" stroke-width="1.2"/><g transform="translate(' + me.x + ' ' + me.z + ') rotate(' + (180 - me.yaw * 180 / Math.PI) + ')"><path d="M0-6 4 4 0 2-4 4z" fill="#d6293a" stroke="#fff"/></g>'; $('ms').innerHTML = s;
    var L = $('ml'); L.innerHTML = '<h2><span>어디로 갈까요?</span></h2>'; var x = el('button', '닫기', 'x'); x.onclick = closeMap; L.firstChild.appendChild(x); spots().forEach(function (o) { var b = el('button', o[0], o[2] ? 'hot' : ''); b.onclick = function () { if (o[3] === '교장실') bossHome(); o[1](); }; L.appendChild(b); }); var sum = function (q) { var t = 0; for (var k in q) t += q[k]; return t; }, cu = el('button', '사용자 바꾸기', 'x'); cu.onclick = logout; L.firstChild.insertBefore(cu, x);
    var pr = el('p'); pr.textContent = (user ? user.n + '의 기록 · ' : '') + (S.cycle > 1 ? S.cycle + '바퀴째 · ' : '') + '통과한 반 ' + S.next + '/60 · 복싱 ' + S.box + '/12단계 · 음악 미션 ' + sum(S.mus) + ' · 과학 실험 ' + sum(S.sci) + ' · 이긴 놀이: 축구 ' + S.win.soccer + ', 농구 ' + S.win.basket + ', 배드민턴 ' + S.win.badminton + ', 탁구 ' + (S.win.pong || 0) + ', 숨바꼭질 ' + S.win.hide + ', 가위바위보 ' + S.win.rps; L.insertBefore(pr, L.children[1] || null); $('map').classList.add('on');
  }
  function closeMap() { if ($('map').classList.contains('on')) { $('map').classList.remove('on'); freeze(false); } } $('mapBtn').onclick = function () { audio(); openMap(); };
  function bossHome() { var t = W.byId['교장실'].teach; boss.gate = 0; boss.x = t.x; boss.z = t.z; boss.y = W.byId['교장실'].y; boss.ry = t.ry; greeted.boss = 0; } 

  /* ---------- 길 안내 ---------- */
  var gp = [], gT = 0, mt = new T.Matrix4(), qz = new T.Quaternion(), eu = new T.Euler(), v3 = new T.Vector3(), one = new T.Vector3(1, 1, 1);
  function guide(dt) {
    gT -= dt; if (gT <= 0) { gT = .6; var gl = goal(); hud(); gp = (gl.r && curRoom === gl.r) || playing() || RD.on ? [] : goalPath(gl); if (gp.length && Math.abs(gp[0].y - me.y) < .4 && !flat(me, gp[0], me.y)) { var lc = W.local(me, gp[0], me.y); if (lc) gp = lc.concat(gp.slice(1)); } }
    var n = 0, px = me.x, py = me.y, pz = me.z, s = 1.6 - (now * 1.6 % 1.5) + 1.5, acc = 0; for (var i = 0; i < gp.length && n < 20; i++) { var g = gp[i], dx = g.x - px, dy = g.y - py, dz = g.z - pz, L = Math.hypot(dx, dz) || .001; if (g.lift != null && gp[i - 1] && gp[i - 1].lift != null) break; while (s <= acc + L && n < 20) { var k = (s - acc) / L, x = px + dx * k, z = pz + dz * k, y = py + dy * k; y = Math.abs(dy) > .5 ? y : W.ground(x, z, y + .3); eu.set(-Math.atan2(dy, L), Math.atan2(dx, dz), 0, 'YXZ'); qz.setFromEuler(eu); mt.compose(v3.set(x, y + (Math.abs(dy) > .5 ? .3 : .09), z), qz, one); arrows.setMatrixAt(n++, mt); s += 1.5; } acc += L; px = g.x; py = g.y; pz = g.z; } arrows.count = n; arrows.instanceMatrix.needsUpdate = true;
  }

  /* ---------- 보이는 층 고르기 ---------- */
  function vis() {   // S: 층마다 방·복도, T: 계단(위아래 층까지), G: 체육관
    var B = W.BB.S, d = Math.hypot(Math.max(B[0] - me.x, 0, me.x - B[2]), Math.max(B[1] - me.z, 0, me.z - B[3])), G = W.BB.G, dg = Math.hypot(Math.max(G[0] - me.x, 0, me.x - G[2]), Math.max(G[1] - me.z, 0, me.z - G[3])); for (var k in W.zones) { if (k === 'OUT') continue; var b = k[0], lv = +k.slice(1), dy = Math.abs(me.y - lv * W.H); W.zones[k].group.visible = b === 'G' ? dg < 22 && me.y < 3 && me.y > -1 : b === 'T' ? d < 14 && dy < 4 : dy < 2.9 && d < 24; }
  }

  /* ---------- 한 장면 ---------- */
  var now = 0, last = 0, stepD = 0, slow = 0, fps = [], visT = 0, wasIn = null;
  // 계속 걸으면 빨라진다: 5초 넘게 1.5배, 10초 넘게 2배. 멈추면 처음부터 (놀이·경기 중에는 그대로)
  var walkT = 0, stopT = 0;
  function haste(on, dt) { if (on) { walkT += dt; stopT = 0; } else if ((stopT += dt) > .25) walkT = 0; return walkT >= 10 ? 2 : walkT >= 5 ? 1.5 : 1; }
  function move(dt) {
    var f = (key.KeyW || key.ArrowUp ? 1 : 0) - (key.KeyS || key.ArrowDown ? 1 : 0) - stick.y, r = (key.KeyD || key.ArrowRight ? 1 : 0) - (key.KeyA || key.ArrowLeft ? 1 : 0) + stick.x, l = Math.hypot(f, r); if (busy || RD.on) l = f = r = 0; if (l > .15 && AW.on) awStop(); if (AW.tap && holdDir()) awStop(); var hd = busy || RD.on || BX.on || F.on && F.view ? 0 : holdDir(), sp3 = playing(); if (hd && l < .1) { f = hd === 2 ? 1 : .55; r = hd === 2 ? 0 : hd * .85; if (hd !== 2) me.yaw -= hd * .55 * dt; l = 1; if (!sp3 && hd === 2) { } } if (l > 1) { f /= l; r /= l; l = 1; }
    var cs = F.on && F.view ? F.camYaw : me.yaw; if (F.on && F.freeze) f = r = 0; if (F.on && F.view && l > .12) { var hy = Math.atan2(Math.sin(cs) * f - Math.cos(cs) * r, Math.cos(cs) * f + Math.sin(cs) * r); if (!F.freeze) me.yaw += Math.atan2(Math.sin(hy - me.yaw), Math.cos(hy - me.yaw)) * Math.min(1, dt * (F.own === F.ctl ? 9 : 13)); }
    var v = BX.on ? 1.8 : F.on ? (F.ctl && F.ctl.stun > 0 ? 1.5 : F.own === F.ctl ? 4.4 : 5.1) * F.mySpd : M.on ? 4.4 : S.en <= 0 ? 2.1 : W.where(me.x, me.y, me.z) ? 3.7 : 5.2, hs = haste(!sp3 && !busy && (AW.on || l > .3), dt), s = Math.sin(cs), c = Math.cos(cs), dx = (s * f - c * r) * v * dt, dz = (c * f + s * r) * v * dt, n, i, x0 = me.x, z0 = me.z; if (!sp3) { dx *= hs; dz *= hs; } if (AW.on && !busy) { var aw = awStep(dt); dx = aw[0] * dt * hs; dz = aw[1] * dt * hs; } else if (l > .3 && f > .3 && !sp3) { var st = steer(dx, dz, hd ? 1.4 : .75); dx = st[0]; dz = st[1]; } n = Math.ceil(Math.hypot(dx, dz) / .15) || 1; for (i = 0; i < n; i++) { me.x += dx / n; me.z += dz / n; W.collide(me, .24); }
    me.spd = Math.hypot(me.x - x0, me.z - z0) / dt; var g = W.ground(me.x, me.z, me.y); if (me.on) { if (me.y - g > .7) { me.on = false; me.vy = 0; } else me.y += (g - me.y) * Math.min(1, dt * 16); } if (!me.on) { me.vy -= 9.8 * dt; me.y += me.vy * dt; if (me.y <= g && me.vy <= 0) { me.y = g; me.on = true; me.vy = 0; } }
    if (me.on && me.spd > .5) { stepD += me.spd * dt; me.bob += me.spd * dt * 4.6; if (stepD > 1.35) { stepD = 0; snd.step(); } } if (me.bow > 0) me.bow = Math.max(0, me.bow - dt * 1.1);
  }
  var tv = new T.Vector3();
  var FI = null;
  function frame(dt) {
    if (paused) return;
    now += dt; if (!busy && !RD.on && !PP.on) move(dt); stepRide(dt); if (FI && !quiz) FI.step(dt, me); skyBack(dt); clock2(dt); if (PN && PN.tick) PN.tick(dt); if (!busy) { arrive(); stepPal(dt); stepBox(dt); } visT -= dt; if (visT < 0) { visT = .2; curRoom = W.roomAt(me.x, me.y, me.z); vis(); fillRooms(); office.forEach(function (a) { a.hide = Math.abs(a.y - me.y) > 3; }); } stepWalkers(dt); stepRooms(dt); F.step(dt); stepBasket(dt); stepBad(dt); PP.step(dt, busy); stepHide(dt); if (pop > 0) pop -= dt;
    if (!wasIn || wasIn !== curRoom) { wasIn = curRoom; if (curRoom && curRoom.type === 'class' && !busy && !(pal && inv)) { var c = crowd[curRoom.id]; if (c && !greeted[c.teacher.key]) say(c.teacher, c.teacher.name, '어서 와요! 먼저 인사할까요?', 2.8); } }
    if (boss.gate === undefined) boss.gate = 1; if (boss.gate) { if (dist(boss) < 7) face(boss, Math.atan2(me.x - boss.x, me.z - boss.z), dt * 3); if (dist(boss) > 48) bossHome(); } else if (dist(boss) < 5) face(boss, Math.atan2(me.x - boss.x, me.z - boss.z), dt * 3);
    P.list.forEach(function (a) { if (a.mouth > 0) { a.mouth -= dt; a.nod = Math.sin(now * 11) * .05; if (a.mouth <= 0) a.nod = 0; } });
    teachers().forEach(function (a) { if (a.bowT > 0) { a.bowT = Math.max(0, a.bowT - dt * .9); a.bow = Math.sin(a.bowT * Math.PI) * .55; } else a.bow = 0; });
    if (!busy) { decide(); guide(dt); } var eye = S.cm / 100 * .93, bo = Math.sin(me.bow * Math.PI); if (F.on && F.view) F.camera(cam, dt); else if (PP.on) PP.camera(); else { var fv = innerWidth > innerHeight ? 64 : 78; if (cam.fov !== fv) { cam.fov = fv; cam.updateProjectionMatrix(); } cam.position.set(me.x, me.y + eye - bo * .16 + Math.sin(me.bob) * .018 * Math.min(1, me.spd / 3), me.z); cam.rotation.set(me.pit - bo * .85, me.yaw + Math.PI, 0); } if (BX.sh > 0) { cam.position.x += Math.sin(now * 70) * .02 * BX.sh; cam.position.y += Math.sin(now * 91) * .02 * BX.sh; cam.rotation.z = Math.sin(now * 60) * .02 * BX.sh; } W.sky.position.copy(cam.position); W.sky.rotation.y = now * .002;
    cam.getWorldDirection(tv); P.draw(cam.position, now, tv.x, tv.y, tv.z); var e = $('say'); if (talk) { talk.t -= dt; var a = talk.a, vv = tv.set(a.x, a.y + a.h * (a.sit ? .85 : 1.03) + .12, a.z).project(cam), ok = talk.t > 0 && dist(a) < 26 && !quiz && !a.hide && P.list.indexOf(a) >= 0; if (!ok) { talk = null; e.style.visibility = 'hidden'; } else { var bw = e.offsetWidth / 2 + 6, bh = e.offsetHeight, X = clamp((vv.x + 1) / 2 * innerWidth, bw, innerWidth - bw), Y = clamp((1 - vv.y) / 2 * innerHeight - bh - 10, 100, innerHeight - 190); if (vv.z > 1) { X = innerWidth / 2; Y = 100; } e.style.transform = 'translate(' + (X - e.offsetWidth / 2) + 'px,' + Y + 'px)'; e.style.visibility = 'visible'; } }
  }
  function loop(t) {
    requestAnimationFrame(loop); var dt = (t - last) / 1000; last = t; if (dt > .5 || dt <= 0) return; fps.push(dt); if (fps.length >= 50) { var m = fps.reduce(function (a, b) { return a + b; }, 0) / 50; fps = []; if (m > .036 && ratio > .6) { slow++; if (slow > 1) { ratio = Math.max(.6, ratio * .82); size(); slow = 0; } } else slow = 0; }   // 느린 기기는 화면 해상도를 스스로 낮춤
    if (DBG.stop) return; dt = Math.min(dt, .1); if (dt > .05) { frame(dt / 2); frame(dt / 2); } else frame(dt); rn.render(sc, cam);
  }
  function boot() {
    var fonts = document.fonts && document.fonts.load ? Promise.race([Promise.all([document.fonts.load('40px Jua', '가각간같개건것게계고곡골과관교구국그극금급기길김까깝껏꼭꽃꿈나남낮내넣네년노놀농높누눌느는늘님다단닿더데도돕두드득든듣들등딩따딱때똑라래러럼렇레려례로롭르를름리린림마만맛맞먹먼메모몸무문미민바반방배번베별보복봐비사상색생서섞선세소속솔송순술숨스슨슬습시식신실싱씩아악안았야약양어었에엘여연예오와왈요우운울웃위육으은을음의이일있자작잘장저전점정제조종좋주줄즈지질짝째차참책천첫청체쳐초춤춰츠층치친카커컴코쿵키터턴특튼파판페표퓨프피하학한함해했행향험헬혔화환회희히힘0123456789ABCDEFGNOIRH·!←→↑↓▲▼,'), document.fonts.load('700 30px Gaegu', '문제')]), new Promise(function (r) { setTimeout(r, 3500); })]) : Promise.resolve();
    fonts.catch(function () { }).then(function () { return new Promise(function (r) { setTimeout(r, 40); }); }).then(function () {
      try { setup(); people(); soccerInit(); badInit(); pongInit(); hideInit(); } catch (e) { console.error(e); $('lt').textContent = '이 기기에서는 3D 화면을 열 수 없어요.'; return; }
      setUser(users[0]); vis(); fillRooms(); frame(.016); rn.render(sc, cam); login(); requestAnimationFrame(function (t) { last = t; loop(t + 1); }); DBG.ready = true; loadVoice();
    });
  }
  try { if (window.JaeyTime) { JaeyTime.initSync(); JaeyTime.homeButton(); JaeyTime.start(); } } catch (e) { }
  DBG.api = { TC: TC, get PP() { return PP; }, hint: function () { hint(quiz); }, walkers: walkers, gp: function () { return gp; }, get FI() { return FI; },  cam: function () { return cam; }, S: S, me: me, get F() { return F; }, get B() { return F.B; }, K: K, M: M, H: H, get team() { return F.team; }, crowd: crowd, greeted: greeted, frame: frame, render: function () { rn.render(sc, cam); }, info: function () { return rn.info.render; }, ask: ask, vNow: vNow, get talk() { return talk && $('say').textContent; }, get AC() { return AC; }, aDown: aDown, aUp: aUp, bPress: bPress, go: go, openMap: openMap, key: key, setKey: function (k, v) { key[k] = v; }, get quiz() { return quiz; }, get mode() { return mode; }, get busy() { return busy; }, get path() { return gp; }, walkers: walkers, get boss() { return boss; }, need: needP };
  DBG.x = { setUser: setUser, enter: enter, logout: logout, goal: goal, awStart: awStart, awStop: awStop, AW: AW, ride: ride, get RD() { return RD; }, get X() { return BX; }, boxStart: boxStart, punch: punch, get PN() { return PN; }, music: musicTime, science: scienceTime, goalPath: goalPath, sight: sight, rhythm: rhythm, SONGS: SONGS, BEATS: BEATS, echo: echo, highLow: highLow, EXP: EXP, lunch: lunch, chat: chat, get AK() { return AK; }, get pal() { return pal; }, get inv() { return inv; }, invite: invite, walkers: walkers, fresh: fresh, users: users, look: look, get now() { return now; }, soon: soon, INV: INV, closePanel: closePanel, rps: rps, fit: fit, liftPanel: liftPanel, stick: stick };
  boot();
})();
