/* 양지초등학교 게임 · 학교 짓기
 * 위성 사진(카카오맵)과 건물 외곽선(© OpenStreetMap contributors)을 1.15배로 키우고 축에 맞춰 폈습니다.
 *   x = 동쪽(+), z = 남쪽(+), y = 위. 한 층 3.6m
 *   S 본관: 지하 1층(급식실·카페) ~ 7층(음악실·과학실…). 2층은 2학년, 3층은 3학년… / G 체육관 / 동쪽 모래 운동장 / 북서쪽 뒤뜰
 *   T 는 계단만 모은 구역(위아래 층이 함께 보이도록 따로 켠다). lv: -1 지하 1층, 0 = 1층 … 6 = 7층
 * 밖에서 쓰는 것: World.build(THREE) → {scene group, rooms, nodes, ground(), collide(), zones, ...} */
(function () {
  'use strict';
  var H = 3.6, WH = 3.3, LOW = -1, TOP = 6;
  var W = window.World = { H: H, rooms: [], col: [], slabs: [], ramps: [], zones: {}, nodes: [], byId: {} };
  var THREE, mats = {}, seed = 7;
  function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
  W.rnd = rnd;

  /* ---------- 도형 모으기 ---------- */
  function Zone(name) { this.name = name; this.b = {}; this.group = new THREE.Group(); this.group.visible = false; }
  Zone.prototype.batch = function (m) { return this.b[m] || (this.b[m] = { p: [], n: [], u: [], c: [], i: [] }); };
  Zone.prototype.finish = function () {
    for (var k in this.b) {
      var b = this.b[k], g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(b.p), 3));
      g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(b.n), 3, true));
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(b.u), 2));
      g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(b.c), 3, true));
      g.setIndex(new THREE.BufferAttribute(new (b.p.length / 3 > 65535 ? Uint32Array : Uint16Array)(b.i), 1));
      g.computeBoundingSphere();
      var m = new THREE.Mesh(g, mats[k]); m.matrixAutoUpdate = false; if (k === 'glass') m.renderOrder = 2; this.group.add(m);
    }
    this.b = null;
  };
  var lin = []; for (var q = 0; q < 256; q++) lin[q] = Math.round(255 * Math.pow(q / 255, 2.2));
  function C(c) { return [lin[c >> 16 & 255], lin[c >> 8 & 255], lin[c & 255]]; }
  function quad(z, m, a, b, c, d, n, col, uv) {
    var t = z.batch(m), o = t.p.length / 3, k = C(col == null ? 0xffffff : col), i;
    t.p.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2], d[0], d[1], d[2]);
    for (i = 0; i < 4; i++) { t.n.push(n[0] * 127, n[1] * 127, n[2] * 127); t.c.push(k[0], k[1], k[2]); }
    uv = uv || [0, 0, 1, 0, 1, 1, 0, 1];
    for (i = 0; i < 8; i++) t.u.push(uv[i]);
    t.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  // 상자. skip: 안 그릴 면 글자(b=바닥 t=위 x=-x X=+x z=-z Z=+z)
  function box(z, m, x0, y0, z0, x1, y1, z1, col, skip, s) {
    var t; if (x0 > x1) { t = x0; x0 = x1; x1 = t; } if (z0 > z1) { t = z0; z0 = z1; z1 = t; }
    skip = skip == null ? 'b' : skip; s = s || 1;
    if (skip.indexOf('t') < 0) quad(z, m, [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0], col, [x0 / s, -z1 / s, x1 / s, -z1 / s, x1 / s, -z0 / s, x0 / s, -z0 / s]);
    if (skip.indexOf('b') < 0) quad(z, m, [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0], col, [x0 / s, z0 / s, x1 / s, z0 / s, x1 / s, z1 / s, x0 / s, z1 / s]);
    if (skip.indexOf('Z') < 0) quad(z, m, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], col, [x0 / s, y0 / s, x1 / s, y0 / s, x1 / s, y1 / s, x0 / s, y1 / s]);
    if (skip.indexOf('z') < 0) quad(z, m, [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], col, [x1 / s, y0 / s, x0 / s, y0 / s, x0 / s, y1 / s, x1 / s, y1 / s]);
    if (skip.indexOf('X') < 0) quad(z, m, [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], col, [z1 / s, y0 / s, z0 / s, y0 / s, z0 / s, y1 / s, z1 / s, y1 / s]);
    if (skip.indexOf('x') < 0) quad(z, m, [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], col, [z0 / s, y0 / s, z1 / s, y0 / s, z1 / s, y1 / s, z0 / s, y1 / s]);
  }
  function flat(z, m, x0, z0, x1, z1, y, col, s) { s = s || 1; quad(z, m, [x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], [0, 1, 0], col, [x0 / s, -z1 / s, x1 / s, -z1 / s, x1 / s, -z0 / s, x0 / s, -z0 / s]); }
  function ceil(z, x0, z0, x1, z1, y) { quad(z, 'flat', [x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], [0, -1, 0], 0xf4f5f2); }
  function prism(z, m, cx, cy, cz, r, h, n, col, r2) {      // 세운 기둥(뿔)
    r2 = r2 == null ? r : r2; for (var i = 0; i < n; i++) {
      var a = i / n * 6.2832, b = (i + 1) / n * 6.2832, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), mx = Math.cos((a + b) / 2), mz = Math.sin((a + b) / 2);
      quad(z, m, [cx + r * cb, cy, cz + r * sb], [cx + r * ca, cy, cz + r * sa], [cx + r2 * ca, cy + h, cz + r2 * sa], [cx + r2 * cb, cy + h, cz + r2 * sb], [mx * .95, .25, mz * .95], col);
      if (r2 > .02) quad(z, m, [cx, cy + h, cz], [cx + r2 * cb, cy + h, cz + r2 * sb], [cx + r2 * ca, cy + h, cz + r2 * sa], [cx, cy + h, cz], [0, 1, 0], col);
    }
  }
  function blob(z, cx, cy, cz, rx, ry, col) {               // 나뭇잎 덩어리(각진 공)
    var V = 4, U = 7, i, j; for (i = 0; i < V; i++) for (j = 0; j < U; j++) {
      var f = function (a, b) { var t = a / V * Math.PI, p = (b + (a % 2) * .5) / U * 6.2832; return [Math.sin(t) * Math.cos(p), Math.cos(t), Math.sin(t) * Math.sin(p)]; };
      var A = f(i, j), B = f(i + 1, j), D = f(i, j + 1), E2 = f(i + 1, j + 1), P = function (n) { return [cx + n[0] * rx, cy + n[1] * ry, cz + n[2] * rx]; };
      var n = [(A[0] + E2[0]) / 2, (A[1] + E2[1]) / 2, (A[2] + E2[2]) / 2];
      quad(z, 'flat', P(B), P(A), P(D), P(E2), n, col);
    }
  }
  function cyl(x, z, r, y0, y1) { W.col.push({ x0: x - r, x1: x + r, z0: z - r, z1: z + r, y0: y0, y1: y1 }); }
  function solid(x0, z0, x1, z1, y0, y1) { W.col.push({ x0: Math.min(x0, x1), x1: Math.max(x0, x1), z0: Math.min(z0, z1), z1: Math.max(z0, z1), y0: y0, y1: y1 }); }
  // 비스듬한 벽 충돌: 작은 상자로 나눔
  function solidSeg(ax, az, bx, bz, y0, y1, t) { var L = Math.hypot(bx - ax, bz - az), n = Math.ceil(L / .5), i; for (i = 0; i <= n; i++) cyl(ax + (bx - ax) * i / n, az + (bz - az) * i / n, t || .2, y0, y1); }

  /* ---------- 글씨·그림판 (한 장에 모음) ---------- */
  var AT = { w: 2048, h: 2560, x: 0, y: 0, rh: 0, map: {} };
  function cell(w, h) {
    if (AT.x + w + 4 > AT.w) { AT.x = 0; AT.y += AT.rh + 4; AT.rh = 0; }
    var o = { x: AT.x, y: AT.y, w: w, h: h }; AT.x += w + 4; AT.rh = Math.max(AT.rh, h); return o;
  }
  function pic(zone, key, pw, ph, draw, c, w, h, ry) {      // c=[x,y,z] 가운데, ry: 바라보는 쪽 0=+z 90=+x 180=-z 270=-x
    var o = AT.map[key];
    if (!o) { o = AT.map[key] = cell(pw, ph); if (AT.y + ph > AT.h) console.warn('그림판이 가득 참', key); AT.g.save(); AT.g.translate(o.x, o.y); AT.g.beginPath(); AT.g.rect(0, 0, pw, ph); AT.g.clip(); draw(AT.g, pw, ph); AT.g.restore(); }
    var a = ry * Math.PI / 180, dx = Math.cos(a) * w / 2, dz = -Math.sin(a) * w / 2, n = [Math.sin(a), 0, Math.cos(a)];
    var u0 = (o.x + .5) / AT.w, u1 = (o.x + pw - .5) / AT.w, v0 = 1 - (o.y + ph - .5) / AT.h, v1 = 1 - (o.y + .5) / AT.h;
    quad(zone, 'label', [c[0] - dx, c[1] - h / 2, c[2] - dz], [c[0] + dx, c[1] - h / 2, c[2] + dz], [c[0] + dx, c[1] + h / 2, c[2] + dz], [c[0] - dx, c[1] + h / 2, c[2] - dz], n, 0xffffff, [u0, v0, u1, v0, u1, v1, u0, v1]);
  }
  function label(zone, text, c, w, h, ry, bg, fg, px) {
    var ph = px || 48, pw = Math.min(1000, Math.round(ph * w / h));
    pic(zone, 'L' + text + bg + fg + pw, pw, ph, function (g) {
      g.fillStyle = bg || '#fff'; g.fillRect(0, 0, pw, ph); g.fillStyle = fg || '#123'; g.textAlign = 'center'; g.textBaseline = 'middle';
      var fs = ph * .66; do { g.font = '700 ' + fs + 'px "Jua","Noto Sans KR","Malgun Gothic",sans-serif'; fs -= 1; } while (g.measureText(text).width > pw * .92 && fs > 6);
      g.fillText(text, pw / 2, ph * .53);
    }, c, w, h, ry);
  }
  function taegeukgi(g, w, h) {
    g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); var cx = w / 2, cy = h / 2, r = h / 4, a = Math.atan2(2, 3);
    g.save(); g.translate(cx, cy); g.rotate(a);
    g.fillStyle = '#0047a0'; g.beginPath(); g.arc(0, 0, r, 0, 6.3); g.fill();
    g.fillStyle = '#cd2e3a'; g.beginPath(); g.arc(0, 0, r, Math.PI, 0); g.fill();
    g.beginPath(); g.arc(-r / 2, 0, r / 2, 0, 6.3); g.fill(); g.fillStyle = '#0047a0'; g.beginPath(); g.arc(r / 2, 0, r / 2, 0, 6.3); g.fill(); g.restore();
    // 네 괘: 건(왼위) 감(오른위) 이(왼아래) 곤(오른아래)
    [[-1, -1, [1, 1, 1]], [1, -1, [0, 1, 0]], [-1, 1, [1, 0, 1]], [1, 1, [0, 0, 0]]].forEach(function (k) {
      g.save(); g.translate(cx + k[0] * h * .4 * 1.03, cy + k[1] * h * .4 * .69); g.rotate(k[0] * k[1] > 0 ? Math.atan2(2, 3) + Math.PI / 2 : -Math.atan2(2, 3) + Math.PI / 2); g.fillStyle = '#111';
      k[2].forEach(function (full, i) { var y = (i - 1) * h * .062, L = h * .25, t = h * .042; if (full) g.fillRect(-L / 2, y - t / 2, L, t); else { g.fillRect(-L / 2, y - t / 2, L * .46, t); g.fillRect(L * .04, y - t / 2, L * .46, t); } });
      g.restore();
    });
  }
  function art(g, w, h, k) {                                // 아이들 그림
    var c = ['#ffe5a8', '#cfefff', '#ffd6e0', '#d9f5cf', '#e6dcff']; g.fillStyle = c[k % 5]; g.fillRect(0, 0, w, h);
    g.fillStyle = '#ff8a3c'; g.beginPath(); g.arc(w * .8, h * .22, h * .13, 0, 7); g.fill(); g.fillStyle = '#5cb85c'; g.fillRect(0, h * .75, w, h);
    if (k % 3 === 0) { g.fillStyle = '#e4574c'; g.fillRect(w * .2, h * .45, w * .35, h * .35); g.beginPath(); g.moveTo(w * .15, h * .46); g.lineTo(w * .375, h * .2); g.lineTo(w * .6, h * .46); g.fillStyle = '#3f7fd0'; g.fill(); }
    else if (k % 3 === 1) { g.fillStyle = '#8a5a33'; g.fillRect(w * .36, h * .45, w * .07, h * .35); g.fillStyle = '#2f9e52'; g.beginPath(); g.arc(w * .4, h * .38, h * .2, 0, 7); g.fill(); }
    else { g.fillStyle = '#f2b98a'; g.beginPath(); g.arc(w * .4, h * .35, h * .15, 0, 7); g.fill(); g.fillStyle = '#7b5cd6'; g.fillRect(w * .3, h * .5, w * .2, h * .3); }
    g.strokeStyle = '#fff'; g.lineWidth = 6; g.strokeRect(0, 0, w, h);
  }
  W.taegeukgi = taegeukgi;

  /* ---------- 천(재질) ---------- */
  function tex(w, h, draw, rep) {
    var c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    var t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; if (rep !== false) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
  }
  function noise(g, w, h, base, dots, n, r) { g.fillStyle = base; g.fillRect(0, 0, w, h); for (var i = 0; i < n; i++) { g.fillStyle = dots[i % dots.length]; g.globalAlpha = .25 + Math.random() * .4; g.fillRect(Math.random() * w, Math.random() * h, r * (1 + Math.random()), r * (1 + Math.random())); } g.globalAlpha = 1; }
  function facadeTex(kind) {
    return tex(256, 256, function (g) {
      g.fillStyle = '#f3ead6'; g.fillRect(0, 0, 256, 256); g.fillStyle = '#e6d9bd'; for (var i = 0; i < 160; i++) g.fillRect(Math.random() * 256, Math.random() * 256, 3, 2);
      g.fillStyle = '#d98f5c'; g.fillRect(0, 214, 256, 30); g.fillStyle = '#c97e4c'; for (i = 0; i < 8; i++) g.fillRect(i * 32, 214, 2, 30);
      g.fillStyle = '#2b8f86'; g.fillRect(0, 0, 256, 16); g.fillStyle = '#1f7a72'; g.fillRect(0, 14, 256, 4);
      var y = kind ? 40 : 52, h = kind ? 168 : 146; g.fillStyle = '#ffffff'; g.fillRect(20, y, 216, h);
      var s = g.createLinearGradient(0, y, 200, y + h); s.addColorStop(0, '#9fd0e6'); s.addColorStop(.45, '#5e9dbd'); s.addColorStop(.5, '#b7e0ef'); s.addColorStop(1, '#4b86a6'); g.fillStyle = s; g.fillRect(28, y + 8, 200, h - 16);
      g.fillStyle = '#fff'; g.fillRect(124, y, 8, h); g.fillRect(20, y + h * .62, 216, 6);
      g.fillStyle = 'rgba(255,246,214,.55)'; g.fillRect(28, y + 8, 40, h - 16);
      g.fillStyle = 'rgba(60,40,20,.18)'; g.fillRect(20, y + h, 216, 5);
    });
  }
  function makeMats() {
    var L = function (o) { o.vertexColors = true; return new THREE.MeshLambertMaterial(o); };
    mats.flat = L({});
    mats.sand = L({ map: tex(256, 256, function (g, w, h) { noise(g, w, h, '#e2cda6', ['#cdb58a', '#efdcb8', '#d6bf95'], 1800, 2); }) });
    mats.grass = L({ map: tex(256, 256, function (g, w, h) { noise(g, w, h, '#74ad52', ['#5f9a42', '#8bc266', '#69a34a', '#9acb74'], 2400, 3); }) });
    mats.turf = L({ map: tex(256, 256, function (g, w, h) { g.fillStyle = '#3f9a45'; g.fillRect(0, 0, w, h); var c = ['#4bab50', '#368a3d', '#57b45a', '#2f8037']; for (var i = 0; i < 5200; i++) { g.fillStyle = c[i % 4]; g.globalAlpha = .5; g.fillRect(Math.random() * w, Math.random() * h, 1.2, 3 + Math.random() * 3); } g.globalAlpha = 1; }) });
    mats.road = L({ map: tex(128, 128, function (g, w, h) { noise(g, w, h, '#7d8288', ['#6d7278', '#8f949a'], 700, 2); }) });
    mats.brick = L({ map: tex(128, 128, function (g) { g.fillStyle = '#c9a893'; g.fillRect(0, 0, 128, 128); for (var y = 0; y < 8; y++) for (var x = -1; x < 5; x++) { g.fillStyle = ['#b98f79', '#c79c84', '#ad8470', '#d0a88f'][(x * 7 + y * 3 + 9) % 4]; g.fillRect(x * 32 + (y % 2) * 16 + 1, y * 16 + 1, 30, 14); } }) });
    mats.wood = L({ map: tex(256, 256, function (g) { for (var i = 0; i < 8; i++) { g.fillStyle = ['#d8a566', '#cf9a5a', '#deae72', '#c99355'][i % 4]; g.fillRect(0, i * 32, 256, 32); g.fillStyle = 'rgba(90,50,10,.35)'; g.fillRect(0, i * 32, 256, 1.5); g.fillRect((i * 97) % 256, i * 32, 1.5, 32); g.fillStyle = 'rgba(120,70,20,.12)'; for (var k = 0; k < 7; k++) g.fillRect(Math.random() * 256, i * 32 + Math.random() * 30, 60, 1); } }) });
    mats.gym = L({ map: mats.wood.map, color: 0xfff0dd });
    mats.tile = L({ map: tex(128, 128, function (g, w, h) { noise(g, w, h, '#dfe5df', ['#c6d2ca', '#f2f5f0', '#b9c9c1'], 420, 2); g.strokeStyle = 'rgba(120,140,130,.45)'; g.lineWidth = 2; g.strokeRect(0, 0, 128, 128); }) });
    mats.bath = L({ map: tex(128, 128, function (g) { g.fillStyle = '#eef6f8'; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#b4ced6'; g.lineWidth = 2; for (var i = 0; i <= 128; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 128); g.moveTo(0, i); g.lineTo(128, i); g.stroke(); } }) });
    mats.roof = L({ map: tex(128, 128, function (g) { g.fillStyle = '#35a08f'; g.fillRect(0, 0, 128, 128); for (var i = 0; i < 128; i += 32) { g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(i, 0, 5, 128); g.fillStyle = 'rgba(0,40,40,.16)'; g.fillRect(i + 5, 0, 3, 128); } }) });
    mats.metal = L({ map: tex(128, 128, function (g) { g.fillStyle = '#b9c0c6'; g.fillRect(0, 0, 128, 128); for (var i = 0; i < 128; i += 16) { g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(i, 0, 4, 128); g.fillStyle = 'rgba(30,40,60,.14)'; g.fillRect(i + 9, 0, 4, 128); } }) });
    mats.fac = L({ map: facadeTex(0) }); mats.fac2 = L({ map: facadeTex(1) });
    mats.apt = L({ map: tex(128, 128, function (g) { g.fillStyle = '#fff'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#7f9bb0'; g.fillRect(12, 34, 44, 60); g.fillRect(72, 34, 44, 60); g.fillStyle = '#5f7b90'; g.fillRect(12, 64, 44, 30); g.fillRect(72, 64, 44, 30); g.fillStyle = 'rgba(0,0,0,.14)'; g.fillRect(0, 118, 128, 10); }) });
    mats.stripe = L({ map: tex(64, 64, function (g) { g.fillStyle = '#fff6ea'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#e88a5a'; g.fillRect(0, 0, 32, 64); }), side: THREE.DoubleSide });
    mats.glass = new THREE.MeshBasicMaterial({ color: 0xbfe6f5, transparent: true, opacity: .16, depthWrite: false, side: THREE.DoubleSide });
    // 복도 창가: 신발장(칸마다 신발 한 켤레)과 사물함(번호표·스티커). 폭 1.6m 가 그림 한 장
    mats.shoe = L({ map: tex(512, 288, function (g, w, h) {
      g.fillStyle = '#c99b62'; g.fillRect(0, 0, w, h); var C = ['#e4574c', '#3f7fd0', '#ffffff', '#ffb02e', '#ff8fb1', '#4bab6b', '#7b5cd6', '#2f3540'], x, y, n = 0; for (y = 0; y < 4; y++) for (x = 0; x < 8; x++, n++) {
        var X = x * 64 + 4, Y = y * 71 + 6, c = C[(n * 5 + y * 3) % 8], b = Y + 61; g.fillStyle = '#6e4d2c'; g.fillRect(X, Y, 56, 61); g.fillStyle = '#8a6339'; g.fillRect(X, b - 7, 56, 7); if (n % 11 === 7) continue;
        [0, 26].forEach(function (d) { var q = X + 5 + d; g.fillStyle = c; g.beginPath(); g.moveTo(q, b - 6); g.lineTo(q, b - 22); g.quadraticCurveTo(q + 10, b - 34, q + 20, b - 22); g.lineTo(q + 20, b - 6); g.fill(); g.fillStyle = '#20242c'; g.beginPath(); g.ellipse(q + 10, b - 23, 6.5, 4, 0, 0, 7); g.fill(); g.fillStyle = '#f4f4f0'; g.fillRect(q - 1, b - 8, 22, 4); g.strokeStyle = c === '#ffffff' ? '#9aa4ae' : '#fff'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(q + 5, b - 16); g.lineTo(q + 15, b - 16); g.moveTo(q + 5, b - 12); g.lineTo(q + 15, b - 12); g.stroke(); });
      } }) });
    mats.lock = L({ map: tex(512, 288, function (g, w, h) {
      var P = ['#8fd3c8', '#ffe08a', '#a9d4f5', '#ffc1a8', '#c9e79a', '#d7c5f2'], x, y, n = 0; g.fillStyle = '#e9e2d2'; g.fillRect(0, 0, w, h); for (y = 0; y < 2; y++) for (x = 0; x < 5; x++, n++) {
        var X = x * 102 + 4, Y = y * 143 + 5, c = P[(n * 5 + 1) % 6]; g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(X + 2, Y + 3, 94, 134); g.fillStyle = c; g.fillRect(X, Y, 94, 134); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(X, Y, 94, 5); g.fillStyle = 'rgba(0,0,0,.16)'; for (var v = 0; v < 3; v++) g.fillRect(X + 24, Y + 104 + v * 8, 46, 3);
        g.fillStyle = '#fff'; g.fillRect(X + 20, Y + 16, 54, 24); g.fillStyle = '#33403d'; g.font = '700 19px "Jua",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n + 1 + '번', X + 47, Y + 29); g.fillStyle = '#6d7880'; g.beginPath(); g.arc(X + 83, Y + 68, 5, 0, 7); g.fill();
        g.font = '27px sans-serif'; if (n % 3 === 1) g.fillText(['⭐', '🌈', '🐥'][n % 9 / 3 | 0], X + 44, Y + 72);
      } }) });
    var c = document.createElement('canvas'); c.width = AT.w; c.height = AT.h; AT.g = c.getContext('2d'); AT.x = AT.y = AT.rh = 0; AT.map = {};
    AT.t = new THREE.CanvasTexture(c); AT.t.colorSpace = THREE.SRGBColorSpace; AT.t.anisotropy = 4;
    mats.label = new THREE.MeshBasicMaterial({ map: AT.t, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    W.mats = mats;
  }

  /* ---------- 벽 ---------- */
  var FB = [0xf0d9b8, 0xffe2a3, 0xffc9c2, 0xcdeac9, 0xc4e2f7, 0xdccff2, 0xfad0e2, 0xffd9a8];   // 층마다 벽 색이 다르다(지하 1층부터)
  // ax: 'x' 이면 x 방향으로 뻗은 벽(z=k), 'z' 이면 z 방향. holes: [{a,b,lo,hi}] lo=0 문, lo>0 창문
  function wall(z, ax, a0, a1, k, y, holes, band, t, top) {
    t = (t || .16) / 2; top = top || WH; holes = (holes || []).slice().sort(function (p, q) { return p.a - q.a; });
    var B = function (m, a, b, lo, hi, c) { if (b - a < .01 || hi - lo < .01) return; if (ax === 'x') box(z, m, a, y + lo, k - t, b, y + hi, k + t, c, ''); else box(z, m, k - t, y + lo, a, k + t, y + hi, b, c, ''); };
    var S = function (a, b, lo, hi) { if (ax === 'x') solid(a, k - t, b, k + t, y + lo, y + hi); else solid(k - t, a, k + t, b, y + lo, y + hi); };
    var full = function (a, b) { B('flat', a, b, 0, 1.1, band); B('flat', a, b, 1.1, top, 0xfbf8ef); if (b - a > .02) S(a, b, 0, top); };
    var c = a0; holes.forEach(function (h) {
      full(c, h.a); c = h.b;
      if (h.lo > 0) { B('flat', h.a, h.b, 0, Math.min(1.1, h.lo), band); if (h.lo > 1.1) B('flat', h.a, h.b, 1.1, h.lo, 0xfbf8ef); S(h.a, h.b, 0, top); }
      B('flat', h.a, h.b, h.hi, top, 0xfbf8ef);
      if (h.lo > 0) {
        if (ax === 'x') quad(z, 'glass', [h.a, y + h.lo, k], [h.b, y + h.lo, k], [h.b, y + h.hi, k], [h.a, y + h.hi, k], [0, 0, 1]); else quad(z, 'glass', [k, y + h.lo, h.a], [k, y + h.lo, h.b], [k, y + h.hi, h.b], [k, y + h.hi, h.a], [1, 0, 0]);
        var n = Math.max(1, Math.round((h.b - h.a) / 1.4)), i; for (i = 0; i <= n; i++) { var p = h.a + (h.b - h.a) * i / n; B('flat', p - .03, p + .03, h.lo, h.hi, 0xffffff); } B('flat', h.a, h.b, h.lo, h.lo + .06, 0xffffff);
      } else { B('flat', h.a, h.a + .07, 0, h.hi, 0x8a5a34); B('flat', h.b - .07, h.b, 0, h.hi, 0x8a5a34); }
    });
    full(c, a1);
  }
  function slab(x0, z0, x1, z1, y) { W.slabs.push({ x0: x0, z0: z0, x1: x1, z1: z1, y: y }); }
  function node(x, y, z, k) { var n = { x: x, y: y, z: z, e: [], k: k || '', i: W.nodes.length }; W.nodes.push(n); return n; }
  function link(a, b, c) { a.e.push(b.i); b.e.push(a.i); if (c) { (a.ec = a.ec || {})[b.i] = c; (b.ec = b.ec || {})[a.i] = c; } }   // c: 더 붙는 걸음 값
  W.link = link; W.node = node;

  /* ---------- 방 줄 만들기 ----------
   * bl 건물, lv 층, x0 왼쪽 끝, zn 복도 쪽 z, zf 바깥 쪽 z, list 방들. cz 복도 가운데 z */
  var stairs = {}, lifts = {};
  function row(bl, lv, x0, zn, zf, cz, list) {
    var zz = zone(bl + lv), y = lv * H, s = zf > zn ? 1 : -1, D = Math.abs(zf - zn), x = x0, band = FB[lv + 1];
    list.forEach(function (o, idx) {
      var z = o.t === 'stair' ? zone('T' + lv) : zz;
      var r = { type: o.t, name: o.n || '', g: o.g, c: o.c, b: bl, lv: lv, y: y, x0: x, x1: x + o.w, zn: zn, zf: zf, s: s, D: D, w: o.w, zone: bl + lv, id: o.g ? o.g + '-' + o.c : o.n || o.t + lv + '_' + idx };
      r.X = function (u) { return r.x0 + u; }; r.Z = function (d) { return zn + s * d; };
      var x1 = r.x1, holes = [], out = [], doors = [];
      // 복도 벽: 문 + 높은 창
      if (o.t === 'stair') { holes = null; } else if (o.t === 'lift') { holes.push({ a: x + o.w / 2 - .8, b: x + o.w / 2 + .8, lo: 0, hi: 2.3 }); }
      else if (o.t === 'wc') { doors = [x + o.w * .25, x + o.w * .75]; doors.forEach(function (d) { holes.push({ a: d - .5, b: d + .5, lo: 0, hi: 2.2 }); }); }
      else { doors = [x + 1.15]; if (o.w > 5) doors.push(x1 - 1.0); doors.forEach(function (d) { holes.push({ a: d - .65, b: d + .65, lo: 0, hi: 2.3 }); }); if (o.w > 5) holes.push({ a: x + 2.3, b: x1 - 2.1, lo: 1.35, hi: 2.5 }); }
      if (holes) wall(z, 'x', x, x1, zn, y, holes, band);
      // 바깥 벽: 창문
      if (lv < 0 || o.t === 'lift') { } else if (o.t === 'wc' || o.t === 'stair') out.push({ a: x + o.w * .25, b: x + o.w * .75, lo: 1.7, hi: 2.6 });
      else out.push({ a: x + .5, b: x1 - .5, lo: .95, hi: 2.65 });
      wall(z, 'x', x, x1, zf, y, out, band, .2); if (o.t === 'stair') box(z, 'flat', x, y + WH, zf - .1, x1, y + H, zf + .1, 0xfbf8ef, '');
      if (idx === 0 || !o.open) wall(z, 'z', Math.min(zn, zf), Math.max(zn, zf), x, y, [], band, .14);
      if (idx === list.length - 1) wall(z, 'z', Math.min(zn, zf), Math.max(zn, zf), x1, y, [], band, .14);
      var fm = o.t === 'wc' ? 'bath' : (o.t === 'stair' || o.t === 'lift' || o.t === 'lunch' || o.t === 'cook') ? 'tile' : 'wood', za = Math.min(zn, zf), zb = Math.max(zn, zf);
      if (o.t === 'stair') { stair(r, z, bl, lv); }
      else { flat(z, o.t === 'kids' ? 'flat' : fm, x, za, x1, zb, y + .012, o.t === 'kids' ? 0xffe3ef : 0xffffff, fm === 'wood' ? 3 : 1); ceil(z, x, za, x1, zb, y + WH); slab(x, za, x1, zb, y); for (var lp = 0, ln = Math.max(1, Math.round(o.w / 7)); lp < ln; lp++) lamps(z, x + o.w * (lp + .5) / ln, (za + zb) / 2, y, o.w > 5 ? 2 : 1); }
      if (doors.length && o.t !== 'wc') {
        r.door = { x: doors[0], z: zn }; r.nIn = node(doors[0], y, zn + s * 1.3, r.id); r.nOut = node(doors[0], y, cz, 'c'); link(r.nIn, r.nOut);
        var nm = o.g ? o.g + '학년 ' + o.c + '반' : o.n; label(z, nm, [doors[0] + (o.g ? 1.35 : 1.6), y + 2.62, zn - s * .1], o.g ? 1.1 : Math.min(2.4, o.n.length * .32 + .3), .32, s > 0 ? 180 : 0, o.g ? ['#ffb84d', '#ff9b8f', '#8fd08a', '#7cc4ee', '#b79bea', '#f294b8'][o.g - 1] : '#2b8f86', o.g ? '#2a2016' : '#fff');
      } else if (o.t === 'lift') {
        var mx = x + o.w / 2; r.nIn = node(mx, y, zn + s * 1.4, 'lift-'); r.nIn.lift = lv; r.nOut = node(mx, y, cz, 'c'); link(r.nIn, r.nOut, 7); if (lifts[lv - 1]) link(lifts[lv - 1], r.nIn); lifts[lv] = r.nIn; W.liftX = mx; W.liftZ = zn + s * 1.4; W.liftDoor = zn;
        label(z, '엘리베이터', [mx, y + 2.6, zn - s * .1], 1.5, .32, s > 0 ? 180 : 0, '#3a4a5c', '#ffd166');
      } else if (o.t === 'wc') { r.nIn = null; r.nOut = node(x + o.w / 2, y, cz, 'c'); label(z, '남자 화장실', [doors[0], y + 2.42, zn - s * .1], .95, .26, s > 0 ? 180 : 0, '#2f74c0', '#fff'); label(z, '여자 화장실', [doors[1], y + 2.42, zn - s * .1], .95, .26, s > 0 ? 180 : 0, '#d9527a', '#fff'); }
      else r.nOut = r.nOut || node(x + o.w / 2, y, cz, 'c');
      if (o.t !== 'stair' && FURN[o.t]) FURN[o.t](r, z);
      W.rooms.push(r); W.byId[r.id] = r; x = x1;
    });
    return x;
  }
  function lamps(z, cx, cz, y, n) { for (var i = 0; i < n; i++) { var k = cz + (i - (n - 1) / 2) * 3.4; quad(z, 'flat', [cx - 1.1, y + WH - .03, k - .14], [cx + 1.1, y + WH - .03, k - .14], [cx + 1.1, y + WH - .03, k + .14], [cx - 1.1, y + WH - .03, k + .14], [0, -1, 0], 0xffffff); } }
  // 돌아 올라가는 계단: 서쪽 반칸으로 올라가 층계참에서 돌아 동쪽 반칸으로 위층에 닿음
  function stair(r, z, bl, lv) {
    var y = r.y, xm = (r.x0 + r.x1) / 2, top = lv === TOP, i, n = 11, st = 0x9fb7b0, a0 = Math.min(r.zn, r.zf), b0 = Math.max(r.zn, r.zf);
    if (!top) { [r.x0, r.x1].forEach(function (x) { box(z, 'flat', x - .07, y + WH, a0, x + .07, y + H, b0, 0xfbf8ef, ''); }); box(z, 'flat', r.x0, y + WH, r.zf - .1, r.x1, y + H, r.zf + .1, 0xfbf8ef, ''); box(z, 'flat', r.x0, y + WH - .02, r.zn - .06, r.x1, y + H, r.zn + .06, 0xfbf8ef, ''); }
    [[r.x0 + .075, 1], [r.x1 - .075, -1]].forEach(function (p) { [[0, 1.1, FB[lv + 1]], [1.1, H, 0xfbf8ef]].forEach(function (q) { var A = p[1] > 0 ? b0 : a0, B = p[1] > 0 ? a0 : b0; quad(z, 'flat', [p[0], y + q[0], A], [p[0], y + q[0], B], [p[0], y + q[1], B], [p[0], y + q[1], A], [p[1], 0, 0], q[2]); }); });
    slab(r.x0, Math.min(r.zn, r.Z(1)), r.x1, Math.max(r.zn, r.Z(1)), y); flat(z, 'tile', r.x0, Math.min(r.zn, r.Z(1)), r.x1, Math.max(r.zn, r.Z(1)), y + .012);
    if (!top) {
      for (i = 0; i < n; i++) {
        var d0 = 1 + 4 * i / n, d1 = 1 + 4 * (i + 1) / n, h = 1.8 / n;
        box(z, 'flat', r.x0, y + i * h, r.Z(d0), xm, y + (i + 1) * h, r.Z(d1), i % 2 ? st : 0xb4c9c2, '');
        box(z, 'flat', xm, y + 1.8 + (n - 1 - i) * h, r.Z(d0), r.x1, y + 1.8 + (n - i) * h, r.Z(d1), i % 2 ? st : 0xb4c9c2, '');
      }
      box(z, 'flat', r.x0, y + 1.6, r.Z(5), r.x1, y + 1.8, r.Z(r.D), 0xc9d8d2, '');
      W.ramps.push({ x0: r.x0, x1: xm, za: r.Z(1), zb: r.Z(5), ya: y, yb: y + 1.8 }, { x0: xm, x1: r.x1, za: r.Z(5), zb: r.Z(1), ya: y + 1.8, yb: y + H });
      slab(r.x0, Math.min(r.Z(5), r.Z(r.D)), r.x1, Math.max(r.Z(5), r.Z(r.D)), y + 1.8);
      label(z, '위층 ↑', [xm - .95, y + 2.5, r.Z(1.02)], 1.0, .3, r.s > 0 ? 180 : 0, '#2b8f86', '#fff');
    } else { ceil(z, r.x0, Math.min(r.zn, r.zf), r.x1, Math.max(r.zn, r.zf), y + WH); box(z, 'flat', r.x0, y, r.Z(.98), xm, y + 1.1, r.Z(1.08), 0x2b8f86, ''); solid(r.x0, r.Z(.95), xm, r.Z(1.1), y, y + 2); }
    if (lv === LOW) { flat(z, 'tile', r.x0, a0, r.x1, b0, y + .005); box(z, 'flat', xm, y, r.Z(.98), r.x1, y + WH, r.Z(1.08), 0xfbf8ef, ''); solid(xm, r.Z(.95), r.x1, r.Z(1.1), y, y + WH); label(z, '1층으로', [xm + .95, y + 1.8, r.Z(.96)], 1.5, .4, r.s > 0 ? 180 : 0, '#ffd166', '#333'); }
    else label(z, '아래층 ↓', [xm + .95, y + 2.5, r.Z(1.02)], 1.1, .3, r.s > 0 ? 180 : 0, '#c9603f', '#fff');
    box(z, 'flat', xm - .05, y, r.Z(1), xm + .05, y + (top ? 1.1 : H), r.Z(5), 0xf5f1e4, ''); solid(xm - .06, r.Z(1), xm + .06, r.Z(5), y, y + H);
    pic(z, 'floor' + lv, 96, 96, function (g) { g.fillStyle = '#2b8f86'; g.fillRect(0, 0, 96, 96); g.fillStyle = '#fff'; g.font = '700 58px "Jua",sans-serif'; g.textAlign = 'center'; g.fillText(lv < 0 ? 'B1' : (lv + 1) + '층', 48, 68); }, [r.x0 + .09, y + 1.7, r.Z(.5)], .6, .6, 90);
    // 길잡이 점: 복도 → 올라가기 → 참 → 위층
    r.nOut = node((r.x0 + r.x1) / 2, y, r.zn - r.s * 1.75, 'c');
    var key = bl + Math.round(r.x0), prev = stairs[key], a = node((r.x0 + xm) / 2, y, r.Z(.8)), b = node((r.x0 + xm) / 2, y + 1.8, r.Z(5.7)), c = node((xm + r.x1) / 2, y + 1.8, r.Z(5.7));
    var arr = node((xm + r.x1) / 2, y, r.Z(.8)); link(r.nOut, arr); link(r.nOut, a);
    if (prev) link(prev, arr); if (!top) { link(a, b); link(b, c); stairs[key] = c; }
  }

  /* ---------- 가구 ---------- */
  function desk(r, z, u, d, col) {                          // 학생 책상과 의자(서쪽 칠판을 봄)
    var x = r.X(u), k = r.Z(d), y = r.y;
    box(z, 'flat', x - .22, y + .62, k - .32, x + .22, y + .67, k + .32, col || 0xe9c893, ''); box(z, 'flat', x - .2, y + .5, k - .3, x + .16, y + .62, k + .3, 0x9fb4c4, 't');
    box(z, 'flat', x - .2, y, k - .3, x - .15, y + .5, k - .25, 0x8796a3, 'tb'); box(z, 'flat', x - .2, y, k + .25, x - .15, y + .5, k + .3, 0x8796a3, 'tb'); box(z, 'flat', x + .15, y, k - .3, x + .2, y + .62, k - .25, 0x8796a3, 'tb'); box(z, 'flat', x + .15, y, k + .25, x + .2, y + .62, k + .3, 0x8796a3, 'tb');
    box(z, 'flat', x + .3, y + .36, k - .19, x + .66, y + .4, k + .19, 0xf0b45e, ''); box(z, 'flat', x + .63, y + .4, k - .19, x + .67, y + .74, k + .19, 0xf0b45e, '');
    box(z, 'flat', x + .34, y, k - .03, x + .62, y + .36, k + .03, 0x8796a3, 'tb');
    solid(x - .2, k - .3, x + .55, k + .3, y, y + .7);
  }
  function tableBox(z, x0, z0, x1, z1, y, h, col, leg) { box(z, 'flat', x0, y + h - .06, z0, x1, y + h, z1, col, ''); var a = Math.min(x0, x1), b = Math.max(x0, x1), c = Math.min(z0, z1), d = Math.max(z0, z1);[[a, c], [b - .07, c], [a, d - .07], [b - .07, d - .07]].forEach(function (p) { box(z, 'flat', p[0], y, p[1], p[0] + .07, y + h - .06, p[1] + .07, leg || 0x7d8790, 'tb'); }); solid(x0, z0, x1, z1, y, y + h); }
  function chair(z, x, k, y, col, ry) { box(z, 'flat', x - .2, y + .4, k - .2, x + .2, y + .45, k + .2, col, ''); box(z, 'flat', x - .03, y, k - .03, x + .03, y + .4, k + .03, 0x666f78, 'tb'); var a = ry === 90 ? [-.2, -.2, -.15, .2] : ry === 270 ? [.15, -.2, .2, .2] : ry === 0 ? [-.2, -.2, .2, -.15] : [-.2, .15, .2, .2]; box(z, 'flat', x + a[0], y + .45, k + a[1], x + a[2], y + .85, k + a[3], col, ''); }
  function shelf(z, x0, z0, x1, z1, y, h, ax, books) {
    box(z, 'flat', x0, y, z0, x1, y + h, z1, 0xb98350, ''); solid(x0, z0, x1, z1, y, y + h);
    if (books) { var cs = [0xe4574c, 0x3f7fd0, 0xf2b632, 0x43a35f, 0x8a63c9, 0xf08a4b, 0xf4efe2], i, j, n = Math.floor((ax === 'x' ? x1 - x0 : z1 - z0) / .16); for (i = 0; i < n; i++) for (j = 0; j < Math.floor(h / .42); j++) { var c = cs[Math.floor(rnd() * 7)], hh = .24 + rnd() * .08, yy = y + .08 + j * .42; if (ax === 'x') box(z, 'flat', x0 + .03 + i * .16, yy, z0 - .02, x0 + .15 + i * .16, yy + hh, z1 + .02, c, 'bxX'); else box(z, 'flat', x0 - .02, yy, z0 + .03 + i * .16, x1 + .02, yy + hh, z0 + .15 + i * .16, c, 'bzZ'); } }
  }
  function plant(z, x, k, y, s) { s = s || 1; prism(z, 'flat', x, y, k, .16 * s, .3 * s, 7, 0xf2f2ee, .2 * s); blob(z, x, y + .62 * s, k, .3 * s, .42 * s, 0x3d9a55); cyl(x, k, .18 * s, y, y + 1); }
  function clock(z, c, ry) { pic(z, 'clock', 96, 96, function (g) { g.fillStyle = '#fbf8ef'; g.fillRect(0, 0, 96, 96); g.fillStyle = '#2b8f86'; g.beginPath(); g.arc(48, 48, 46, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(48, 48, 39, 0, 7); g.fill(); g.strokeStyle = '#222'; g.lineWidth = 5; g.beginPath(); g.moveTo(48, 48); g.lineTo(32, 34); g.stroke(); g.lineWidth = 3; g.beginPath(); g.moveTo(48, 48); g.lineTo(64, 22); g.stroke(); }, c, .5, .5, ry); }
  var FURN = {};
  function o6(r) { return r.w < 6; }          // 폭이 좁은 본관 교실
  FURN.class = function (r, z) {
    var y = r.y, m = r.D / 2, i, j, zc = r.Z(m), x = r.x0 + .09;
    box(z, 'flat', x, y + .85, zc - 2.2, x + .05, y + 2.3, zc + 2.2, 0xb98350, ''); box(z, 'flat', x + .05, y + .92, zc - 2.12, x + .07, y + 2.23, zc + 2.12, 0x1f5b46, 'bx'); box(z, 'flat', x + .05, y + .84, zc - 2.0, x + .17, y + .9, zc + 2.0, 0xb98350, '');
    r.board = { x: x + .08, y: y + 1.575, z: zc, w: 4.2, h: 1.28 };
    label(z, r.g + '학년 ' + r.c + '반', [x + .08, y + 1.57, zc], 2.4, .6, 90, '#1f5b46', '#f5f3d8');
    pic(z, 'tgg', 192, 128, taegeukgi, [x + .03, y + 2.72, zc], .75, .5, 90);
    label(z, ['꿈을 키우는 우리 반', '서로 돕는 우리 반', '웃음꽃 피는 우리 반', '생각이 자라는 우리 반', '약속을 지키는 우리 반'][(r.c + r.g) % 5], [x + .03, y + 2.72, zc + 1.5], 1.7, .34, 90, '#fff', '#2b6a63'); clock(z, [x + .03, y + 2.72, zc - 1.4], 90);
    box(z, 'flat', r.X(.5), y, r.Z(r.D - 1.9), r.X(1.15), y + .75, r.Z(r.D - .5), 0xc99355, ''); solid(r.X(.5), r.Z(r.D - 1.9), r.X(1.15), r.Z(r.D - .5), y, y + .8); box(z, 'flat', r.X(.68), y + .78, r.Z(r.D - 1.4), r.X(.72), y + 1.15, r.Z(r.D - .8), 0x2b3038, '');
    box(z, 'flat', r.X(.3), y, r.Z(m + 2.3), r.X(.7), y + 1.0, r.Z(m + 2.7), 0xa8703c, ''); solid(r.X(.3), r.Z(m + 2.3), r.X(.7), r.Z(m + 2.7), y, y + 1);
    r.rows = []; r.cols = []; for (i = 0; i < 3; i++) r.rows.push(o6(r) ? 2.05 + i : 2.35 + i * 1.12); for (j = 0; j < 5; j++) r.cols.push(1.75 + j * (r.D - 3.05) / 4);
    r.rows.forEach(function (u) { r.cols.forEach(function (d) { desk(r, z, u, d); }); });
    var cs = [0xf2b632, 0x57b6a6, 0xf08a4b, 0x7cc4ee]; for (i = 0; i < 8; i++) { var k = r.Z(1.9 + i * .72), k2 = r.Z(1.9 + i * .72 + .68); box(z, 'flat', r.x1 - .36, y, k, r.x1 - .07, y + .85, k2, cs[(i + r.c) % 4], ''); } solid(r.x1 - .36, r.Z(1.9), r.x1, r.Z(7.7), y, y + .9);
    for (i = 0; i < 6; i++) (function (k) { pic(z, 'art' + k, 96, 72, function (g, w, h) { art(g, w, h, k); }, [r.x1 - .09, y + 1.95, r.Z(2.2 + i * .92)], .8, .6, 270); })((i * 3 + r.g + r.c) % 10);
    plant(z, r.x1 - .3, r.Z(r.D - .5), y, .8);
    var cu = [0xffe9b8, 0xd4ecff, 0xffdbe2, 0xdcf3d2][r.c % 4];[[r.x0 + .1, r.x0 + .55], [r.x1 - .55, r.x1 - .1]].forEach(function (p) { box(z, 'flat', p[0], y + .8, r.Z(r.D - .22), p[1], y + 2.8, r.Z(r.D - .14), cu, ''); });
  };
  FURN.wc = function (r, z) {
    var y = r.y, xm = (r.x0 + r.x1) / 2, i;
    wall(z, 'z', Math.min(r.zn, r.zf), Math.max(r.zn, r.zf), xm, y, [], 0xbfe0ea, .1);
    [0, 1].forEach(function (g) {
      var a = g ? xm + .05 : r.x0 + .07, b = g ? r.x1 - .07 : xm - .05, w = b - a, wx = g ? b : a, dir = g ? -1 : 1, c = g ? 0xf6b5c8 : 0xa9cdee;
      for (i = 0; i < 3; i++) { var d = 4.2 + i * 1.35; if (d + 1.3 > r.D) break; box(z, 'flat', wx, y + .1, r.Z(d), wx + dir * Math.min(1.25, w - .8), y + 2, r.Z(d + .05), c, ''); box(z, 'flat', wx + dir * Math.min(1.25, w - .8) - .03, y + .1, r.Z(d + .5), wx + dir * Math.min(1.25, w - .8), y + 2, r.Z(d + 1.3), c, ''); box(z, 'flat', wx + dir * .1, y, r.Z(d + .45), wx + dir * .5, y + .42, r.Z(d + .85), 0xffffff, ''); box(z, 'flat', wx, y + .4, r.Z(d + .42), wx + dir * .16, y + .85, r.Z(d + .88), 0xffffff, ''); }
      solid(wx, r.Z(4.2), wx + dir * Math.min(1.25, w - .8), r.Z(r.D), y, y + 2);
      box(z, 'flat', wx, y + .6, r.Z(1.5), wx + dir * .42, y + .75, r.Z(3.7), 0xffffff, ''); box(z, 'flat', wx, y + 1.1, r.Z(1.6), wx + dir * .03, y + 2, r.Z(3.6), 0xcfeaf5, ''); solid(wx, r.Z(1.5), wx + dir * .42, r.Z(3.7), y, y + .8);
      for (i = 0; i < 3; i++) box(z, 'flat', wx + dir * .05, y + .75, r.Z(1.9 + i * .7), wx + dir * .22, y + .9, r.Z(1.95 + i * .7), 0xb0b8bf, '');
    });
  };
  FURN.principal = function (r, z) {
    var y = r.y, i, mid = r.D / 2, dark = 0x5b3420; r.board = null;
    flat(z, 'flat', r.X(2.6), Math.min(r.Z(1.7), r.Z(7.4)), r.X(7.2), Math.max(r.Z(1.7), r.Z(7.4)), y + .02, 0x8b2f3a); flat(z, 'flat', r.X(2.8), Math.min(r.Z(1.9), r.Z(7.2)), r.X(7.0), Math.max(r.Z(1.9), r.Z(7.2)), y + .026, 0xa8434e);
    box(z, 'flat', r.X(1.1), y, r.Z(mid - 1.15), r.X(2.05), y + .78, r.Z(mid + 1.15), dark, ''); box(z, 'flat', r.X(1.0), y + .78, r.Z(mid - 1.25), r.X(2.15), y + .84, r.Z(mid + 1.25), 0x7a4a2c, ''); solid(r.X(1), r.Z(mid - 1.25), r.X(2.15), r.Z(mid + 1.25), y, y + .9);
    label(z, '교장  김 양 지', [r.X(2.06), y + .95, r.Z(mid)], .95, .2, 90, '#111', '#f1d27a'); box(z, 'flat', r.X(1.98), y + .84, r.Z(mid - .5), r.X(2.05), y + 1.06, r.Z(mid + .5), 0x111111, '');
    box(z, 'flat', r.X(1.3), y + .95, r.Z(mid - 1.0), r.X(1.34), y + 1.35, r.Z(mid - .4), 0x23272e, ''); box(z, 'flat', r.X(1.35), y + .84, r.Z(mid + .5), r.X(1.65), y + .92, r.Z(mid + .95), 0xf7f7f7, '');[0x111111, 0x2255cc, 0xcc3333, 0x229944].forEach(function (c, k) { box(z, 'flat', r.X(1.75), y + .84, r.Z(mid + .5 + k * .06), r.X(1.9), y + .87, r.Z(mid + .53 + k * .06), c, ''); });
    box(z, 'flat', r.X(.45), y + .42, r.Z(mid - .35), r.X(.95), y + .52, r.Z(mid + .35), 0x1f1f24, ''); box(z, 'flat', r.X(.38), y + .5, r.Z(mid - .38), r.X(.5), y + 1.35, r.Z(mid + .38), 0x1f1f24, '');
    // 응접 소파와 낮은 탁자
    box(z, 'flat', r.X(3.9), y + .3, r.Z(mid - 1.3), r.X(5.9), y + .42, r.Z(mid + 1.3), 0x7a4a2c, ''); box(z, 'flat', r.X(4.1), y, r.Z(mid - 1.1), r.X(5.7), y + .3, r.Z(mid + 1.1), dark, ''); solid(r.X(3.9), r.Z(mid - 1.3), r.X(5.9), r.Z(mid + 1.3), y, y + .45); prism(z, 'flat', r.X(4.9), y + .42, r.Z(mid), .1, .12, 8, 0xffffff); blob(z, r.X(4.9), y + .68, r.Z(mid), .16, .18, 0xf4a3c0);
    [-1, 1].forEach(function (q) { var a = mid + q * 2.05, b = mid + q * 2.9; box(z, 'flat', r.X(3.7), y, r.Z(a), r.X(6.1), y + .42, r.Z(b), 0x3a2a26, ''); box(z, 'flat', r.X(3.7), y + .42, r.Z(b - q * .22), r.X(6.1), y + .9, r.Z(b), 0x4a352f, ''); solid(r.X(3.7), r.Z(a), r.X(6.1), r.Z(b), y, y + .9);[3.7, 5.95].forEach(function (u) { box(z, 'flat', r.X(u), y + .42, r.Z(a), r.X(u + .15), y + .62, r.Z(b), 0x3a2a26, ''); }); });
    // 국기와 학교기, 표창·연혁·역대 교장 사진, 트로피장, 책장, 난초
    [['tgg', taegeukgi, .9], ['flagS', function (g, w, h) { g.fillStyle = '#2b8f86'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffd166'; g.beginPath(); g.arc(w / 2, h / 2, h * .32, 0, 7); g.fill(); g.fillStyle = '#17524c'; g.font = '700 34px "Jua",sans-serif'; g.textAlign = 'center'; g.fillText('양지', w / 2, h / 2 + 12); }, r.D - .9]].forEach(function (f) { prism(z, 'flat', r.X(.4), y, r.Z(f[2]), .16, .06, 8, 0xc9a24a); prism(z, 'flat', r.X(.4), y, r.Z(f[2]), .025, 2.2, 6, 0xc9a24a); pic(z, f[0], 192, 128, f[1], [r.X(.5), y + 1.7, r.Z(f[2])], 1.0, .68, 90); });
    label(z, '바르고 슬기롭고 튼튼한 어린이', [r.X(.1), y + 2.55, r.Z(mid)], 3.4, .5, 90, '#fffdf2', '#23303a'); 
    for (i = 0; i < 6; i++) (function (i) { pic(z, 'boss' + i, 64, 80, function (g) { g.fillStyle = '#4a2f1d'; g.fillRect(0, 0, 64, 80); g.fillStyle = '#dfe6ea'; g.fillRect(6, 6, 52, 68); g.fillStyle = '#8793a0'; g.beginPath(); g.arc(32, 32, 12, 0, 7); g.fill(); g.beginPath(); g.ellipse(32, 72, 22, 24, 0, Math.PI, 0); g.fill(); }, [r.x1 - .09, y + 2.4, r.Z(1.7 + i * .72)], .5, .62, 270); })(i);
    shelf(z, r.x1 - .5, Math.min(r.Z(6.2), r.Z(8.6)), r.x1 - .08, Math.max(r.Z(6.2), r.Z(8.6)), y, 2.1, 'z', true);
    box(z, 'flat', r.x1 - .5, y, r.Z(2.2), r.x1 - .08, y + 1.5, r.Z(5.6), dark, ''); solid(r.x1 - .5, r.Z(2.2), r.x1, r.Z(5.6), y, y + 1.6); for (i = 0; i < 6; i++) { prism(z, 'flat', r.x1 - .3, y + 1.5, r.Z(2.6 + i * .52), .07, .05, 7, 0x333333); prism(z, 'flat', r.x1 - .3, y + 1.55, r.Z(2.6 + i * .52), .03, .28, 7, 0xf1c232, .1); }
    plant(z, r.X(7.9), r.Z(8.5), y, 1.1); plant(z, r.X(.6), r.Z(r.D - 2.2), y, .9); r.teach = { x: r.X(2.75), z: r.Z(mid + .2), ry: Math.PI / 2 };
  };
  FURN.office = function (r, z) {                          // 교무실: 선생님 자리들
    var y = r.y, i, j; r.seats = [];
    for (i = 0; i < Math.floor((r.w - 2) / 3.4); i++) for (j = 0; j < 4; j++) { var a = 2.6 + i * 3.2, d = 2 + Math.floor(j / 2) * 3.2 + (j % 2) * 1.1, x = r.X(a), k = r.Z(d); tableBox(z, x, k, x + 1.7, r.Z(d + .85), y, .74, 0xe7d9c0); box(z, 'flat', x + .6, y + .78, r.Z(d + (j % 2 ? .25 : .55)), x + 1.15, y + 1.12, r.Z(d + (j % 2 ? .29 : .59)), 0x23272e, ''); box(z, 'flat', x + .1, y + .74, r.Z(d + .2), x + .4, y + .74 + .1 + rnd() * .2, r.Z(d + .6), [0x7cc4ee, 0xffb84d, 0x8fd08a][(i + j) % 3], ''); var q = d + (j % 2 ? 1.35 : -.45); chair(z, x + .85, r.Z(q), y, 0x3f6f8f, (j % 2 ? 180 : 0)); r.seats.push({ x: x + .85, z: r.Z(q), ry: (r.s > 0) === (j % 2 === 0) ? 0 : Math.PI }); }
    label(z, '오늘의 학교 행사', [r.x0 + .09, y + 2.3, r.Z(4.4)], 2.4, .4, 90, '#2b8f86', '#fff'); pic(z, 'plan', 256, 128, function (g) { g.fillStyle = '#fff'; g.fillRect(0, 0, 256, 128); g.strokeStyle = '#9ab'; for (var i = 0; i < 7; i++) for (var j = 0; j < 4; j++) { g.strokeRect(4 + i * 35, 6 + j * 30, 35, 30); g.fillStyle = '#345'; g.font = '11px sans-serif'; g.fillText(i + j * 7 + 1, 8 + i * 35, 18 + j * 30); } g.fillStyle = '#ffb84d'; g.fillRect(76, 48, 30, 10); g.fillStyle = '#ff9bb3'; g.fillRect(146, 78, 30, 10); }, [r.x0 + .09, y + 1.6, r.Z(4.4)], 2.4, 1.1, 90);
    shelf(z, r.X(.3), Math.min(r.Z(r.D - .5), r.Z(r.D - .1)), r.X(2.1), Math.max(r.Z(r.D - .5), r.Z(r.D - .1)), y, .8, 'x', true); box(z, 'flat', r.x1 - .8, y, r.Z(3), r.x1 - .1, y + 1.1, r.Z(3.8), 0xdfe4e8, ''); solid(r.x1 - .8, r.Z(3), r.x1, r.Z(3.8), y, y + 1.1); plant(z, r.x1 - .4, r.Z(5), y, 1); clock(z, [r.x1 - .09, y + 2.6, r.Z(4)], 270);
  };
  FURN.admin = function (r, z) { var y = r.y, i; r.seats = []; for (i = 0; i < 3; i++) { var x = r.X(1.6 + i * 2); tableBox(z, x, r.Z(4), x + 1.5, r.Z(4.8), y, .74, 0xe7d9c0); box(z, 'flat', x + .5, y + .78, r.Z(4.5), x + 1, y + 1.12, r.Z(4.54), 0x23272e, ''); chair(z, x + .75, r.Z(5.3), y, 0x6b4f8f, 180); r.seats.push({ x: x + .75, z: r.Z(5.3), ry: r.s > 0 ? Math.PI : 0 }); } box(z, 'flat', r.X(1.2), y, r.Z(2.4), r.x1 - .6, y + 1.05, r.Z(2.8), 0xb98350, ''); solid(r.X(1.2 + 1), r.Z(2.4), r.x1 - 1.8, r.Z(2.8), y, y + 1.1); shelf(z, r.x1 - .45, Math.min(r.Z(4), r.Z(8)), r.x1 - .1, Math.max(r.Z(4), r.Z(8)), y, 1.8, 'z', true); };
  FURN.nurse = function (r, z) {
    var y = r.y, i; for (i = 0; i < 3; i++) { var d = 1.9 + i * 2; box(z, 'flat', r.x1 - 2.1, y + .3, r.Z(d), r.x1 - .15, y + .5, r.Z(d + .95), 0xffffff, ''); box(z, 'flat', r.x1 - 2.1, y + .5, r.Z(d + .05), r.x1 - .8, y + .56, r.Z(d + .9), 0x9fd3e8, ''); box(z, 'flat', r.x1 - .6, y + .5, r.Z(d + .2), r.x1 - .2, y + .62, r.Z(d + .75), 0xfff2f5, ''); solid(r.x1 - 2.1, r.Z(d), r.x1, r.Z(d + .95), y, y + .6); box(z, 'flat', r.x1 - 2.2, y + .3, r.Z(d + 1.35), r.x1 - .1, y + 2.1, r.Z(d + 1.38), 0xd9f1f4, ''); }
    tableBox(z, r.X(2.2), r.Z(5.2), r.X(3.7), r.Z(6), y, .74, 0xffffff); shelf(z, r.X(.15), Math.min(r.Z(3.5), r.Z(6.5)), r.X(.5), Math.max(r.Z(3.5), r.Z(6.5)), y, 1.7, 'z', false); pic(z, 'cross', 64, 64, function (g) { g.fillStyle = '#fff'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#e4574c'; g.fillRect(24, 10, 16, 44); g.fillRect(10, 24, 44, 16); }, [r.X(.52), y + 1.2, r.Z(5)], .7, .7, 90); r.teach = { x: r.X(3), z: r.Z(4.5), ry: r.s > 0 ? Math.PI : 0 };
  };
  FURN.radio = function (r, z) { var y = r.y; tableBox(z, r.X(.8), r.Z(4.5), r.x1 - .8, r.Z(5.4), y, .74, 0x55606b); box(z, 'flat', r.X(1), y + .74, r.Z(4.9), r.X(2.6), y + 1, r.Z(5.3), 0x23272e, ''); prism(z, 'flat', r.X(3.4), y + .74, r.Z(4.8), .02, .4, 6, 0x222222); blob(z, r.X(3.4), y + 1.2, r.Z(4.8), .07, .09, 0x333333); label(z, 'ON AIR 양지 방송국', [(r.x0 + r.x1) / 2, y + 2.7, r.Z(r.D - .12)], 2.4, .4, r.s > 0 ? 180 : 0, '#d33', '#fff'); chair(z, r.X(2.2), r.Z(3.9), y, 0xe4574c, r.s > 0 ? 0 : 180); r.teach = { x: r.X(2.2), z: r.Z(3.6), ry: r.s > 0 ? 0 : Math.PI }; };
  FURN.play = function (r, z) { var y = r.y, i, cs = [0xffb84d, 0x8fd08a, 0x7cc4ee, 0xff9bb3]; for (i = 0; i < 4; i++) flat(z, 'flat', r.X(1.6 + i * (r.w - 3) / 4), Math.min(r.Z(2.6), r.Z(6)), r.X(1.6 + (i + 1) * (r.w - 3) / 4), Math.max(r.Z(2.6), r.Z(6)), y + .02, cs[i]); for (i = 0; i < 7; i++) { var x = r.X(2 + i * (r.w - 4) / 6), k = r.Z(3.4 + (i * 1.7) % 2.2); box(z, 'flat', x, y, k, x + .4, y + .4, k + .4, cs[(i + 1) % 4], ''); } shelf(z, r.x1 - .45, Math.min(r.Z(2), r.Z(5.5)), r.x1 - .1, Math.max(r.Z(2), r.Z(5.5)), y, 1, 'z', true); r.teach = { x: r.X(1.4), z: r.Z(4), ry: Math.PI / 2 }; };
  FURN.science = function (r, z) {
    var y = r.y, i, j; for (i = 0; i < 3; i++) for (j = 0; j < 2; j++) { var x = r.X(3.4 + i * 3.4), k = r.Z(2 + j * 3.5); tableBox(z, x, k, x + 2.4, r.Z(3.2 + j * 3.5), y, .8, 0x2f4858, 0xcccccc); prism(z, 'flat', x + .5, y + .8, r.Z(2.6 + j * 3.5), .09, .22, 8, 0x5fd0e8, .03); prism(z, 'flat', x + 1.2, y + .8, r.Z(2.5 + j * 3.5), .05, .25, 8, 0xff7fa0); prism(z, 'flat', x + 1.8, y + .8, r.Z(2.7 + j * 3.5), .1, .14, 8, 0xa6e36b); [.5, 1.9].forEach(function (u) { box(z, 'flat', x + u - .16, y + .4, r.Z(1.55 + j * 3.5), x + u + .16, y + .45, r.Z(1.85 + j * 3.5), 0xf2b632, ''); }); }
    whiteboard(r, z, '실험은 안전하게!'); shelf(z, r.x1 - .45, Math.min(r.Z(2), r.Z(7)), r.x1 - .1, Math.max(r.Z(2), r.Z(7)), y, 2, 'z', false); for (i = 0; i < 8; i++) prism(z, 'flat', r.x1 - .5, y + .6 + (i % 2) * .7, r.Z(2.4 + i * .55), .09, .24, 7, [0x5fd0e8, 0xff7fa0, 0xa6e36b, 0xffd166][i % 4]);
  };
  function whiteboard(r, z, t) { var y = r.y, k = r.Z(r.D / 2); box(z, 'flat', r.x0 + .09, y + .9, k - 1.8, r.x0 + .14, y + 2.25, k + 1.8, 0x1f5b46, ''); label(z, t, [r.x0 + .15, y + 1.6, k], 2.8, .5, 90, '#1f5b46', '#f5f3d8'); r.teach = { x: r.X(1.2), z: r.Z(r.D / 2 - 1.4), ry: Math.PI / 2 }; }
  FURN.computer = function (r, z) { var y = r.y, i, j; for (i = 0; i < Math.floor((r.w - 3) / 2.8); i++) { var x = r.X(3.2 + i * 2.8); tableBox(z, x, r.Z(1.9), x + .75, r.Z(7.6), y, .72, 0xe8ecef); for (j = 0; j < 5; j++) { var k = r.Z(2.3 + j * 1.1); box(z, 'flat', x + .2, y + .8, r.Z(2.3 + j * 1.1), x + .24, y + 1.16, r.Z(2.3 + j * 1.1 + .6), 0x23272e, ''); box(z, 'flat', x + .24, y + .83, r.Z(2.34 + j * 1.1), x + .25, y + 1.13, r.Z(2.86 + j * 1.1), [0x6fc3ff, 0x8fe3a0, 0xffd166][(i + j) % 3], ''); chair(z, x + 1.2, r.Z(2.6 + j * 1.1), y, 0x3f7fd0, 270); } } whiteboard(r, z, '코딩으로 만드는 세상'); };
  FURN.english = function (r, z) { r.D && [0, 1, 2].forEach(function (i) { [2.2, 5].forEach(function (d) { tableBox(z, r.X(3.2 + i * 2.5), r.Z(d), r.X(4.8 + i * 2.5), r.Z(d + 1.2), r.y, .66, [0xffd166, 0x8fd08a, 0x7cc4ee][i]); }); }); whiteboard(r, z, 'Hello, English!'); label(z, 'A B C D E F G', [r.x1 - .09, r.y + 2.3, r.Z(4)], 3.2, .5, 270, '#fff4c9', '#d9527a'); };
  FURN.counsel = function (r, z) { tableBox(z, r.X(4), r.Z(3.2), r.X(6), r.Z(4.8), r.y, .6, 0xe7c79b); [3.4, 6.6].forEach(function (u) { box(z, 'flat', r.X(u - .4), r.y, r.Z(3.3), r.X(u + .4), r.y + .45, r.Z(4.7), 0x9fd3c7, ''); solid(r.X(u - .4), r.Z(3.3), r.X(u + .4), r.Z(4.7), r.y, r.y + .5); }); plant(z, r.X(.6), r.Z(7.2), r.y, 1); label(z, '무슨 일이든 이야기해요', [r.x0 + .09, r.y + 2, r.Z(4)], 2.6, .45, 90, '#e3f6ee', '#2b6a63'); r.teach = { x: r.X(2), z: r.Z(4), ry: Math.PI / 2 }; };
  FURN.music = function (r, z) {
    var y = r.y, x = r.X(2.2), k = r.Z(5.8), i; box(z, 'flat', x, y + .55, k, x + .7, y + 1.25, r.Z(7.4), 0x17171c, ''); box(z, 'flat', x + .7, y + .62, k, x + 1, y + .72, r.Z(7.4), 0x17171c, ''); box(z, 'flat', x + .74, y + .72, r.Z(5.85), x + .98, y + .74, r.Z(7.35), 0xffffff, ''); box(z, 'flat', x, y, k, x + .7, y + .55, r.Z(7.4), 0x17171c, ''); solid(x, k, x + 1, r.Z(7.4), y, y + 1.2); chair(z, x + 1.5, r.Z(6.6), y, 0x222222, 270);
    // 드럼 세트
    var dx = r.X(11.9), dz = r.Z(5), dr = function (a, b, h0, rr, h, c) { prism(z, 'flat', dx + a, y + h0, dz + b, rr, h, 12, c); prism(z, 'flat', dx + a, y + h0 + h, dz + b, rr * .96, .015, 12, 0xfafafa); }; dr(0, 0, 0, .32, .5, 0xc0282e); dr(-.32, -.02, .62, .19, .2, 0xc0282e); dr(.2, -.05, .62, .2, .2, 0xc0282e); dr(.62, .4, 0, .24, .42, 0xc0282e); dr(-.6, .42, .45, .2, .14, 0xd9d9de); [[-.75, 0, .85], [.75, -.1, 1.05], [-.4, -.4, 1.1]].forEach(function (c) { prism(z, 'flat', dx + c[0], y, dz + c[1], .015, c[2], 5, 0x999999); prism(z, 'flat', dx + c[0], y + c[2], dz + c[1], .24, .03, 12, 0xe0b23e, .03); }); solid(dx - .85, dz - .5, dx + .85, dz + .6, y, y + .9); flat(z, 'flat', dx - 1.2, dz - .9, dx + 1.2, dz + 1.1, y + .02, 0x3d4a5c);
    for (i = 0; i < 10; i++) chair(z, r.X(5 + (i % 5) * 1.2), r.Z(3 + Math.floor(i / 5) * 1.6), y, 0xffb84d, 270); whiteboard(r, z, '도 레 미 파 솔 라 시 도');
  };
  FURN.artroom = function (r, z) { var i, y = r.y; for (i = 0; i < 4; i++) { var x = r.X(3.4 + (i % 2) * 2.9), k = r.Z(2.2 + Math.floor(i / 2) * 3.2); tableBox(z, x, k, x + 1.8, r.Z(3.3 + Math.floor(i / 2) * 3.2), y, .7, 0xf5efe0); [0xe4574c, 0x3f7fd0, 0xffd166, 0x43a35f].forEach(function (c, n) { prism(z, 'flat', x + .3 + n * .35, y + .7, k + r.s * .4, .07, .14, 7, c); }); } for (i = 0; i < 8; i++) (function (k) { pic(z, 'art' + k, 96, 72, function (g, w, h) { art(g, w, h, k); }, [r.x1 - .09, y + 1.9, r.Z(1.4 + i * .92)], .85, .64, 270); })(i); whiteboard(r, z, '마음껏 그려 보아요'); };
  FURN.cook = function (r, z) { var i, y = r.y; for (i = 0; i < 3; i++) { var x = r.X(3 + i * 2.6); box(z, 'flat', x, y, r.Z(2.2), x + 1.4, y + .82, r.Z(5.8), 0xf2f4f5, ''); box(z, 'flat', x - .03, y + .82, r.Z(2.1), x + 1.43, y + .87, r.Z(5.9), 0x8a9aa5, ''); solid(x, r.Z(2.2), x + 1.4, r.Z(5.8), y, y + .9); prism(z, 'flat', x + .7, y + .87, r.Z(3), .2, .16, 10, 0xe4574c); prism(z, 'flat', x + .7, y + .87, r.Z(4.6), .2, .1, 10, 0xb0b8bf); } whiteboard(r, z, '맛있는 요리 시간'); };
  FURN.staff = function (r, z) { tableBox(z, r.X(1.6), r.Z(3.4), r.x1 - 1.6, r.Z(5), r.y, .74, 0xe7d9c0); shelf(z, r.x1 - .45, Math.min(r.Z(2), r.Z(7)), r.x1 - .1, Math.max(r.Z(2), r.Z(7)), r.y, 1.7, 'z', true); r.teach = { x: r.X(2.6), z: r.Z(2.6), ry: r.s > 0 ? Math.PI : 0 }; };
  // 엘리베이터 칸
  FURN.lift = function (r, z) {
    var y = r.y, a = r.x0 + .1, b = r.x1 - .1, k = r.Z(3), m = (r.x0 + r.x1) / 2, c = 0xc3ccd3; box(z, 'metal', a, y, k, b, y + WH, k + r.s * .1, 0xffffff, '', 1); solid(r.x0, k, r.x1, r.Z(r.D), y, y + WH); solid(r.x0, r.Z(.1), r.x0 + .22, k, y, y + WH); solid(r.x1 - .22, r.Z(.1), r.x1, k, y, y + WH);
    box(z, 'metal', a, y, r.Z(.1), a + .1, y + WH, k, 0xffffff, '', 1); box(z, 'metal', b - .1, y, r.Z(.1), b, y + WH, k, 0xffffff, '', 1); box(z, 'flat', a + .1, y + .95, k - r.s * .08, b - .1, y + 1.02, k - r.s * .03, 0x8a5a34, ''); flat(z, 'flat', a, Math.min(r.Z(.1), k), b, Math.max(r.Z(.1), k), y + .02, 0x54606c); box(z, 'flat', a, y + 2.55, Math.min(r.Z(.1), k), b, y + 2.62, Math.max(r.Z(.1), k), 0xf5f7f8, '');
    pic(z, 'liftbtn', 80, 176, function (g) { g.fillStyle = '#2b3440'; g.fillRect(0, 0, 80, 176); g.textAlign = 'center'; g.font = '700 20px "Jua",sans-serif'; ['7', '6', '5', '4', '3', '2', '1', 'B1'].forEach(function (t, i) { var x = i % 2 ? 58 : 22, q = 26 + Math.floor(i / 2) * 42; g.fillStyle = '#ffd166'; g.beginPath(); g.arc(x, q, 16, 0, 7); g.fill(); g.fillStyle = '#222'; g.fillText(t, x, q + 7); }); }, [a + .11, y + 1.35, r.Z(1.3)], .36, .8, 90); label(z, W.floorName(r.lv), [m, y + 2.1, k - r.s * .02], 1.1, .4, r.s > 0 ? 180 : 0, '#2b3440', '#ffd166'); void c;
  };
  FURN.lunch = function (r, z) {                           // 급식실
    var y = r.y, i, j, q, col = [0xffe2a3, 0xcfeec2, 0xcfe7f7, 0xffd9e2]; r.kidsAt = [];
    for (i = 0; i < 6; i++) for (j = 0; j < 2; j++) { var x = r.X(3.6 + i * 4.3), k = 1.9 + j * 2.5; tableBox(z, x, r.Z(k), x + 3.4, r.Z(k + .8), y, .68, col[(i + j) % 4]); for (q = 0; q < 4; q++) { chair(z, x + .45 + q * .84, r.Z(k - .42), y, 0xff9b6b, r.s > 0 ? 0 : 180); chair(z, x + .45 + q * .84, r.Z(k + 1.22), y, 0x57b6a6, r.s > 0 ? 180 : 0); if ((q + i + j) % 3 === 0) { r.kidsAt.push({ x: x + .45 + q * .84, z: r.Z(k - .42), ry: 0, sit: 1 }); box(z, 'flat', x + .22 + q * .84, y + .68, r.Z(k + .06), x + .68 + q * .84, y + .71, r.Z(k + .36), 0xdfe6ea, ''); } } }
    box(z, 'flat', r.X(4), y, r.Z(7), r.X(20), y + .95, r.Z(7.7), 0xd5dde2, ''); solid(r.X(4), r.Z(7), r.X(20), r.Z(7.7), y, y + 1); for (i = 0; i < 9; i++) { box(z, 'flat', r.X(4.4 + i * 1.7), y + .95, r.Z(7.12), r.X(5.7 + i * 1.7), y + 1.05, r.Z(7.58), 0xaab4bc, ''); box(z, 'flat', r.X(4.5 + i * 1.7), y + 1.05, r.Z(7.17), r.X(5.6 + i * 1.7), y + 1.09, r.Z(7.53), [0xfdfaf0, 0xb5682f, 0xd8412f, 0x6fae48, 0xf2c14e, 0xe98a3c, 0xf7e3b5, 0x9c5a2c, 0xff9bb3][i], ''); }
    label(z, '오늘의 급식', [r.X(12), y + 2.45, r.Z(r.D - .12)], 4, .7, r.s > 0 ? 180 : 0, '#e8703a', '#fff', 64); label(z, '맛있게 먹고 힘내요!', [r.x0 + .09, y + 2.2, r.Z(4.4)], 3.4, .5, 90, '#fff4c9', '#7a4a1c'); plant(z, r.X(22), r.Z(8.2), y, 1.2); plant(z, r.X(27), r.Z(8.2), y, 1.2);
    r.teach = { x: r.X(9), z: r.Z(8.2), ry: Math.PI }; r.front = { x: r.X(9), z: r.Z(6.4), yaw: 0 };
  };
  FURN.cafe = function (r, z) {                            // 별다방 카페(우리 학교만의 이름과 그림)
    var y = r.y, i; box(z, 'flat', r.X(2.6), y, r.Z(6.3), r.X(8.6), y + 1, r.Z(7), 0x4b3327, ''); box(z, 'wood', r.X(2.5), y + 1, r.Z(6.2), r.X(8.7), y + 1.06, r.Z(7.1), 0xffffff, '', 2); solid(r.X(2.5), r.Z(6.2), r.X(8.7), r.Z(7.1), y, y + 1.1);
    box(z, 'flat', r.X(6.6), y + 1.06, r.Z(6.5), r.X(7.6), y + 1.6, r.Z(6.95), 0xb9c0c6, ''); for (i = 0; i < 5; i++) prism(z, 'flat', r.X(3 + i * .3), y + 1.06, r.Z(6.6), .06, .16, 8, [0xffffff, 0xffb84d, 0x7cc4ee, 0xff9bb3, 0xffffff][i], .075);
    pic(z, 'byul', 256, 160, function (g, w, h) { g.fillStyle = '#26315c'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffd166'; g.beginPath(); for (var i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? 15 : 34; g.lineTo(64 + q * Math.cos(a), 62 + q * Math.sin(a)); } g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(34, 92); g.lineTo(94, 92); g.lineTo(86, 138); g.lineTo(42, 138); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 6; g.beginPath(); g.arc(96, 110, 13, -1.4, 1.6); g.stroke(); g.font = '700 40px "Jua",sans-serif'; g.fillText('별다방', 122, 74); g.font = '26px "Jua",sans-serif'; g.fillStyle = '#ffd166'; g.fillText('어린이 카페', 122, 112); }, [r.X(5.6), y + 2.35, r.Z(r.D - .12)], 2.6, 1.5, r.s > 0 ? 180 : 0);
    r.kidsAt = [];[[3.6, 2.4], [6.2, 2.4], [8.8, 2.4], [4.9, 4.3], [7.6, 4.3]].forEach(function (p, i) { prism(z, 'flat', r.X(p[0]), y, r.Z(p[1]), .05, .66, 6, 0x333333); prism(z, 'wood', r.X(p[0]), y + .66, r.Z(p[1]), .42, .05, 12, 0xffffff); cyl(r.X(p[0]), r.Z(p[1]), .34, y, y + .7); [-.72, .72].forEach(function (d, j) { chair(z, r.X(p[0] + d), r.Z(p[1]), y, 0x26315c, j ? 270 : 90); }); if (i % 2 === 0) r.kidsAt.push({ x: r.X(p[0] - .72), z: r.Z(p[1]), ry: Math.PI / 2, sit: 1 }); });
    r.teach = { x: r.X(4.6), z: r.Z(7.8), ry: Math.PI }; r.front = { x: r.X(4.6), z: r.Z(5.6), yaw: 0 };
  };
  FURN.aud = function (r, z) {                             // 시청각실
    var y = r.y, i, j; box(z, 'wood', r.x0 + .1, y, r.Z(2.6), r.X(2.6), y + .35, r.Z(8), 0xffffff, 'b', 3); W.slabs.push({ x0: r.x0, z0: Math.min(r.Z(2.6), r.Z(8)), x1: r.X(2.6), z1: Math.max(r.Z(2.6), r.Z(8)), y: y + .35 });
    pic(z, 'screen', 256, 144, function (g) { g.fillStyle = '#123a6b'; g.fillRect(0, 0, 256, 144); g.fillStyle = '#ffd166'; g.font = '700 34px "Jua",sans-serif'; g.textAlign = 'center'; g.fillText('양지 학예회', 128, 66); g.fillStyle = '#fff'; g.font = '20px sans-serif'; g.fillText('노래 · 춤 · 연극', 128, 104); }, [r.x0 + .1, y + 1.8, r.Z(5.2)], 4, 2.2, 90);
    for (i = 0; i < 5; i++) for (j = 0; j < 6; j++) chair(z, r.X(5 + i * 2), r.Z(2 + j * 1.05), y, 0xb1303c, 270); r.teach = { x: r.X(3.4), z: r.Z(4), ry: Math.PI / 2 };
  };
  FURN.pong = function (r, z) {                            // 탁구장: 실제 크기 탁구대(2.74 x 1.525m)
    var y = r.y, x = (r.x0 + r.x1) / 2, c = r.Z(4.7), h = .72, a = .7625, l = 1.37, t = y + h, W1 = 0xffffff; W.pong = { x: x, z: c, y: y, h: h, room: r };
    flat(z, 'flat', r.x0 + .25, Math.min(r.Z(1.75), r.Z(8.8)), r.x1 - .25, Math.max(r.Z(1.75), r.Z(8.8)), y + .02, 0xb5483a);
    box(z, 'flat', x - a, t - .03, c - l, x + a, t, c + l, 0x1f5fa8, ''); [-a, a - .02].forEach(function (d) { flat(z, 'flat', x + d, c - l, x + d + .02, c + l, t + .002, W1); }); [-l, l - .02].forEach(function (d) { flat(z, 'flat', x - a, c + d, x + a, c + d + .02, t + .002, W1); }); flat(z, 'flat', x - .003, c - l, x + .003, c + l, t + .002, W1);
    [-1, 1].forEach(function (i) { [-1, 1].forEach(function (j) { box(z, 'flat', x + i * .6 - .025, y, c + j * 1.05 - .025, x + i * .6 + .025, t - .03, c + j * 1.05 + .025, 0x3a4450, 'tb'); }); box(z, 'flat', x + i * .84 - .012, t - .05, c - .012, x + i * .84 + .012, t + .155, c + .012, 0x20262d, ''); });
    [0, 1, 2, 3].forEach(function (i) { box(z, 'flat', x - .84, t + .012 + i * .032, c - .002, x + .84, t + .02 + i * .032, c + .002, 0x2b3440, ''); }); for (var i = 0; i < 29; i++) box(z, 'flat', x - .84 + i * .06 - .002, t, c - .002, x - .84 + i * .06 + .002, t + .14, c + .002, 0x2b3440, 'tb'); box(z, 'flat', x - .84, t + .138, c - .004, x + .84, t + .1525, c + .004, W1, ''); solid(x - a, c - l, x + a, c + l, y, t);
    label(z, '양지 탁구장', [x, y + 2.35, r.Z(r.D - .12)], 3, .6, r.s > 0 ? 180 : 0, '#1f5fa8', '#fff');
  };
  FURN.library = function (r, z) {
    var y = r.y, i, q; for (i = 0; i < 2; i++) shelf(z, r.X(3.1 + i * 2.1), r.Z(5), r.X(3.5 + i * 2.1), r.Z(8.4), y, 1.75, 'z', true); shelf(z, r.x1 - .5, r.Z(2), r.x1 - .1, r.Z(8), y, 2, 'z', true);
    tableBox(z, r.X(3.2), r.Z(2.3), r.X(6.6), r.Z(3.3), y, .68, 0xf0c98a); r.kidsAt = []; for (q = 0; q < 4; q++) { chair(z, r.X(3.6 + q * .85), r.Z(1.85), y, 0x57b6a6, r.s > 0 ? 0 : 180); chair(z, r.X(3.6 + q * .85), r.Z(3.8), y, 0x57b6a6, r.s > 0 ? 180 : 0); if (q % 2) r.kidsAt.push({ x: r.X(3.6 + q * .85), z: r.Z(3.8), ry: Math.PI, sit: 1 }); }
    label(z, '책 속에 길이 있다', [r.x0 + .09, y + 2.4, r.Z(4.5)], 3.2, .5, 90, '#fff4c9', '#7a4a1c'); r.teach = { x: r.X(1.3), z: r.Z(5), ry: Math.PI / 2 };
  };
  FURN.fit = function (r, z) {                             // 헬스장
    var y = r.y, i; flat(z, 'flat', r.X(2.2), Math.min(r.Z(1.5), r.Z(8.7)), r.x1 - .2, Math.max(r.Z(1.5), r.Z(8.7)), y + .02, 0x4a5563); r.kidsAt = [];
    for (i = 0; i < 3; i++) { var x = r.X(3.4 + i * 1.9); box(z, 'flat', x, y, r.Z(6), x + .8, y + .18, r.Z(7.8), 0x22282f, ''); box(z, 'flat', x + .1, y + .18, r.Z(6.1), x + .7, y + .2, r.Z(7.5), 0x55606b, ''); box(z, 'flat', x, y + .18, r.Z(7.6), x + .06, y + 1.1, r.Z(7.7), 0xb9c0c6, ''); box(z, 'flat', x + .74, y + .18, r.Z(7.6), x + .8, y + 1.1, r.Z(7.7), 0xb9c0c6, ''); box(z, 'flat', x, y + 1.05, r.Z(7.45), x + .8, y + 1.2, r.Z(7.75), 0xe8703a, ''); solid(x, r.Z(6), x + .8, r.Z(7.8), y, y + 1.2); if (i < 2) r.kidsAt.push({ x: x + .4, z: r.Z(6.8), dy: .2, ry: 0, act: 'run' }); }
    for (i = 0; i < 5; i++) { var u = 3.2 + i * .75; box(z, 'flat', r.X(u), y + .5, r.Z(1.75), r.X(u + .42), y + .56, r.Z(1.81), 0xb9c0c6, ''); prism(z, 'flat', r.X(u + .04), y + .44, r.Z(1.78), .09, .16, 8, [0xe4574c, 0x3f7fd0, 0x43a35f, 0xf2b632, 0x8a63c9][i]); prism(z, 'flat', r.X(u + .4), y + .44, r.Z(1.78), .09, .16, 8, [0xe4574c, 0x3f7fd0, 0x43a35f, 0xf2b632, 0x8a63c9][i]); } box(z, 'flat', r.X(3), y, r.Z(1.55), r.X(6.8), y + .44, r.Z(2.0), 0x2b3440, ''); solid(r.X(3), r.Z(1.55), r.X(6.8), r.Z(2), y, y + .7);
    label(z, '튼튼한 몸, 씩씩한 마음', [r.x0 + .09, y + 2.3, r.Z(4.4)], 3.4, .5, 90, '#3a4a5c', '#ffd166'); r.teach = { x: r.X(2), z: r.Z(4.6), ry: Math.PI / 2 };
  };
  FURN.kids = function (r, z) {                            // 키즈카페: 방방, 미끄럼틀, 볼풀
    var y = r.y, i, a, t = { x: r.X(4.6), z: r.Z(4), r: 1.5, y: y }; W.tramp = t; prism(z, 'flat', t.x, y, t.z, 1.62, .3, 18, 0x3f7fd0); prism(z, 'flat', t.x, y + .3, t.z, 1.36, .012, 18, 0x23272e); W.slabs.push({ x0: t.x - 1.4, x1: t.x + 1.4, z0: t.z - 1.4, z1: t.z + 1.4, y: y + .3 }); for (i = 0; i < 6; i++) { a = i / 6 * 6.2832 + .5; prism(z, 'flat', t.x + 1.55 * Math.cos(a), y, t.z + 1.55 * Math.sin(a), .04, .6, 5, 0xffd166); }
    var bx = r.X(7), bk = r.Z(5.4), cs = [0xe4574c, 0x3f7fd0, 0xffd166, 0x43a35f, 0xff9bb3]; box(z, 'flat', bx, y, bk, r.x1 - .15, y + .42, r.Z(5.65), 0xff9bb3, ''); box(z, 'flat', bx, y, bk, bx + .25, y + .42, r.Z(8.7), 0xff9bb3, ''); for (i = 0; i < 70; i++) { var ux = bx + .4 + rnd() * (r.x1 - bx - .75), kk = r.Z(5.8 + rnd() * 2.8); blob(z, ux, y + .16 + rnd() * .1, kk, .12, .12, cs[i % 5]); }
    box(z, 'flat', r.X(3.2), y, r.Z(7.2), r.X(4.4), y + 1.3, r.Z(8.6), 0x8fd08a, ''); solid(r.X(3.2), r.Z(7.2), r.X(4.4), r.Z(8.6), y, y + 1.4); quad(z, 'flat', [r.X(6.4), y + .05, r.Z(8.4)], [r.X(6.4), y + .05, r.Z(7.4)], [r.X(4.4), y + 1.3, r.Z(7.4)], [r.X(4.4), y + 1.3, r.Z(8.4)], [.5, .85, 0], 0xffb84d); solid(r.X(4.4), r.Z(7.3), r.X(6.2), r.Z(8.5), y, y + 1);
    label(z, '방방에서 신나게 점프!', [r.x0 + .09, y + 2.2, r.Z(4.4)], 3.2, .5, 90, '#ff9bb3', '#5a1a30'); r.teach = { x: r.X(1.5), z: r.Z(5.6), ry: Math.PI / 2 }; r.kidsAt = [{ x: t.x + .6, z: t.z + .5, dy: .3, ry: 2, act: 'hop' }, { x: bx + 1.2, z: r.Z(7), ry: 4, act: 'wave' }, { x: r.X(7.6), z: r.Z(2.6), ry: 3 }]; r.front = { x: r.X(2.7), z: r.Z(4), yaw: Math.PI / 2 };
  };
  FURN.box = function (r, z) {                             // 복싱장
    var y = r.y, cx = r.X(7), cz = r.Z(4.75), hx = 3, hz = 2.8, i, j; W.ring = { x: cx, z: cz, hx: hx, hz: hz, y: y }; box(z, 'flat', cx - hx - .2, y, cz - hz - .2, cx + hx + .2, y + .06, cz + hz + .2, 0x2f5f9e, ''); flat(z, 'flat', cx - hx, cz - hz, cx + hx, cz + hz, y + .07, 0xdfe9f2); label(z, '양지 복싱', [r.x0 + .09, y + 2.3, r.Z(4.4)], 2.8, .6, 90, '#d6293a', '#fff');
    [[-1, -1, 0xd6293a], [1, 1, 0x2f6fd0], [-1, 1, 0xf5f5f5], [1, -1, 0xf5f5f5]].forEach(function (p) { box(z, 'flat', cx + p[0] * hx - .09, y, cz + p[1] * hz - .09, cx + p[0] * hx + .09, y + 1.35, cz + p[1] * hz + .09, p[2], ''); });
    for (j = 0; j < 3; j++) { var h = y + .5 + j * .35, c = [0xd6293a, 0xffffff, 0x2f6fd0][j]; [-hz, hz].forEach(function (k) { box(z, 'flat', cx - hx, h, cz + k - .02, cx + hx, h + .045, cz + k + .02, c, ''); }); [-hx, hx].forEach(function (k) { box(z, 'flat', cx + k - .02, h, cz - hz, cx + k + .02, h + .045, cz + hz, c, ''); }); }
    solid(cx - hx - .1, cz - hz - .1, cx + hx + .1, cz - hz + .1, y, y + 1.4); solid(cx - hx - .1, cz + hz - .1, cx + hx + .1, cz + hz + .1, y, y + 1.4); solid(cx - hx - .1, cz - hz, cx - hx + .1, cz + hz, y, y + 1.4); solid(cx + hx - .1, cz - hz, cx + hx + .1, cz + hz, y, y + 1.4);
    [7.6, 8.4].forEach(function (d, i) { prism(z, 'flat', r.X(1.3 + i * .95), y + .7, r.Z(d - .4), .2, 1.1, 10, i ? 0x2f6fd0 : 0xd6293a); prism(z, 'flat', r.X(1.3 + i * .95), y + 1.8, r.Z(d - .4), .02, 1.4, 5, 0x888888); cyl(r.X(1.3 + i * .95), r.Z(d - .4), .22, y, y + 1.8); }); r.teach = { x: r.X(2.1), z: r.Z(4.7), ry: Math.PI / 2 };
  };
  /* ---------- 복도 ---------- */
  function corridor(bl, lv, x0, x1, z0, z1, outer, holes, ends) {
    var z = zone(bl + lv), y = lv * H, i, n;
    flat(z, 'tile', x0, z0, x1, z1, y + .012, 0xffffff, 1); ceil(z, x0, z0, x1, z1, y + WH); slab(x0, z0, x1, z1, y);
    if (outer != null) { var h = holes.slice(), c = x0 + .8; n = Math.floor((x1 - x0) / 3.2); for (i = 0; i < n; i++) { var a = x0 + (x1 - x0) * i / n + .4, b = x0 + (x1 - x0) * (i + 1) / n - .4; if (lv >= 0 && holes.every(function (k) { return b < k.a - .1 || a > k.b + .1; })) h.push({ a: a, b: b, lo: .95, hi: 2.6 }); } wall(z, 'x', x0, x1, outer, y, h, FB[lv + 1], .2); }
    label(z, lv < 0 ? '지하 1층' : lv === TOP ? '7층 특별실' : (lv + 1) + '층 · ' + (lv + 1) + '학년', [x1 - 9, y + 2.75, outer + .12], 2.4, .5, 0, '#2b8f86', '#fff'); label(z, lv < 0 ? '지하 1층' : (lv + 1) + '층', [-19, y + 2.75, outer + .12], 1.5, .5, 0, '#2b8f86', '#fff');
    for (i = 0, n = Math.round((x1 - x0) / 7); i < n; i++) lamps(z, x0 + (i + .5) * (x1 - x0) / n, (z0 + z1) / 2, y, 1);
    (ends || []).forEach(function (e) { wall(z, 'z', z0, z1, e.x, y, e.door ? [{ a: (z0 + z1) / 2 - 1, b: (z0 + z1) / 2 + 1, lo: 0, hi: 2.5 }] : [], FB[lv + 1], .2); });
  }
  /* 복도 창가: 교실 문 맞은편 창 아래에 신발장·사물함, 그 위에 수족관·화분·발명품·그림 */
  W.tanks = []; var GOOD = ['우리들의 발명품', '발명 숙제 전시', '내가 만든 로봇', '바람 자동차', '화산 폭발!', '우유갑 마을', '실 전화기', '태양계 모형'];
  function decor(bl, lv, x0, x1, zw, holes) {
    var z = zone(bl + lv), y = lv * H, D = .44, T = .9, a = zw + .11, f = a + D, n = 0, xs = [], x = x0 + 1.2, r = lv * 7 + 3, rnd = function () { r = (r * 16807 + 11) % 2147483647; return r / 2147483647; };
    // 문을 뺀 구간마다 1.6m 짜리 장을 이어 놓는다
    var cut = holes.map(function (h) { return [h.a - .5, h.b + .5]; }).sort(function (p, q) { return p[0] - q[0]; }), seg = [], s0 = x; cut.forEach(function (c) { if (c[0] > s0) seg.push([s0, c[0]]); s0 = Math.max(s0, c[1]); }); if (s0 < x1 - 1.2) seg.push([s0, x1 - 1.2]);
    seg.forEach(function (s, si) {
      var m = Math.floor((s[1] - s[0]) / 1.6), b = si ? s[0] : s[1] - m * 1.6, i; if (!m) return; solid(b, a, b + m * 1.6, f, y, y + 1.35);
      for (i = 0; i < m; i++) { var p = b + i * 1.6, sh = Math.floor((i + si) / 2) % 2 === 0; quad(z, sh ? 'shoe' : 'lock', [p, y + .06, f], [p + 1.6, y + .06, f], [p + 1.6, y + T - .03, f], [p, y + T - .03, f], [0, 0, 1], 0xffffff); if (sh !== (Math.floor((i + si + 1) / 2) % 2 === 0)) box(z, 'flat', p + 1.585, y, f, p + 1.615, y + T - .03, f + .012, 0xa87c48, 'bz'); }
      box(z, 'flat', b, y, a, b + m * 1.6, y + .06, f - .03, 0x6b5136, 'bz'); box(z, 'flat', b - .015, y + T - .03, a, b + m * 1.6 + .015, y + T, f + .015, 0xd8ab70, 'z'); quad(z, 'flat', [b, y, a], [b, y, f], [b, y + T, f], [b, y + T, a], [-1, 0, 0], 0xc99b62); quad(z, 'flat', [b + m * 1.6, y, f], [b + m * 1.6, y, a], [b + m * 1.6, y + T, a], [b + m * 1.6, y + T, f], [1, 0, 0], 0xc99b62);
      for (i = 0; i < m; i++) xs.push({ x: b + i * 1.6 + .8, e: si && i === 0 || !si && holes.length && i === m - 1 });
    });
    var was = false; xs.forEach(function (o, i) { var cz = a + D / 2, t = y + T, tk = o.e || i % 7 === 3 && !was && !(xs[i + 1] && xs[i + 1].e); was = tk; if (tk) { tank(z, o.x, t, cz); return; } n++; [-.4, .4].forEach(function (dx, k) { thing(z, o.x + dx + (rnd() - .5) * .08, t, cz, (i * 2 + k + lv * 5) % 13, rnd); }); });
  }
  function tank(z, x, y, cz) {
    var w = 1.02, h = .46, d = .36, x0 = x - w / 2, x1 = x + w / 2, a = cz - d / 2, f = cz + d / 2, i; W.tanks.push({ x: x, y: y + .05, z: cz, w: w - .06, h: .33, d: d - .06, r: W.tanks.length });
    box(z, 'flat', x0 - .02, y, a - .02, x1 + .02, y + .035, f + .02, 0x2f3a44, 'b'); box(z, 'flat', x0 - .02, y + h - .03, a - .02, x1 + .02, y + h, f + .02, 0x2f3a44, ''); box(z, 'flat', x - .36, y + h, cz - .07, x + .36, y + h + .035, cz + .07, 0x20262d, 'b'); quad(z, 'flat', [x - .33, y + h - .032, cz - .05], [x + .33, y + h - .032, cz - .05], [x + .33, y + h - .032, cz + .05], [x - .33, y + h - .032, cz + .05], [0, -1, 0], 0xffffff);
    quad(z, 'flat', [x0, y + .035, a + .012], [x1, y + .035, a + .012], [x1, y + h - .03, a + .012], [x0, y + h - .03, a + .012], [0, 0, 1], 0x5fb9d8);                       // 파란 뒷벽
    [[x0, x0 + .018], [x1 - .018, x1]].forEach(function (e) { box(z, 'flat', e[0], y + .03, a, e[1], y + h - .03, a + .018, 0x2f3a44, 'bt'); box(z, 'flat', e[0], y + .03, f - .018, e[1], y + h - .03, f, 0x2f3a44, 'bt'); });
    box(z, 'flat', x0 + .01, y + .035, a + .015, x1 - .01, y + .068, f - .012, 0xe9cf9c, 'bz'); for (i = 0; i < 9; i++) box(z, 'flat', x0 + .06 + i * .105, y + .068, a + .05 + (i * 7 % 5) * .05, x0 + .09 + i * .105, y + .078 + (i % 3) * .006, a + .08 + (i * 7 % 5) * .05, [0xd98f5c, 0xffffff, 0x9fb7c4, 0xc7705a][i % 4], 'b');
    blob(z, x - .27, y + .075, cz - .07, .075, .05, 0x7d8790); blob(z, x - .19, y + .07, cz - .04, .05, .035, 0x949ea6);
    // 작은 성문
    [x + .2, x + .31].forEach(function (q) { box(z, 'flat', q - .022, y + .066, cz - .1, q + .022, y + .2, cz - .06, 0xd9b48a, 'b'); prism(z, 'flat', q, y + .2, cz - .08, .036, .045, 5, 0xc7564a, .001); }); box(z, 'flat', x + .22, y + .15, cz - .095, x + .29, y + .19, cz - .065, 0xe2c29a, '');
    quad(z, 'glass', [x0, y + .035, f], [x1, y + .035, f], [x1, y + h - .03, f], [x0, y + h - .03, f], [0, 0, 1], 0x9fe0ff); quad(z, 'glass', [x0, y + .035, a], [x0, y + .035, f], [x0, y + h - .03, f], [x0, y + h - .03, a], [-1, 0, 0]); quad(z, 'glass', [x1, y + .035, f], [x1, y + .035, a], [x1, y + h - .03, a], [x1, y + h - .03, f], [1, 0, 0]);
    quad(z, 'glass', [x0, y + .395, f], [x1, y + .395, f], [x1, y + .395, a], [x0, y + .395, a], [0, 1, 0], 0xe9fbff);
  }
  function thing(z, x, y, cz, k, rnd) {
    var B = function (x0, y0, z0, x1, y1, z1, c, s) { box(z, 'flat', x + x0, y + y0, cz + z0, x + x1, y + y1, cz + z1, c, s == null ? 'b' : s); }, i, P = function (dx, dy, dz, r, h, n, c, r2) { prism(z, 'flat', x + dx, y + dy, cz + dz, r, h, n, c, r2); }, sign = function (t, dx) { label(z, GOOD[t], [x + (dx || 0), y + .035, cz + .2], .34, .065, 0, '#fff8df', '#7a4a1e', 32); };
    if (k === 0 || k === 5 || k === 9) {        // 화분 셋
      var pc = [0xc96f4a, 0x5aa8c7, 0xf0c95a][k % 3]; P(0, 0, 0, .075, .13, 8, pc, .1); P(0, .125, 0, .088, .012, 8, 0x5a4030, .088);
      if (k === 0) { blob(z, x, y + .26, cz, .13, .12, 0x4da858); blob(z, x - .07, y + .22, cz + .05, .08, .07, 0x69bd63); blob(z, x + .07, y + .3, cz - .02, .07, .07, 0x3c9250); }
      else if (k === 5) { for (i = 0; i < 5; i++) { var q = i / 5 * 6.28, u = Math.cos(q) * .07, v = Math.sin(q) * .06; box(z, 'flat', x + u - .005, y + .13, cz + v - .005, x + u + .005, y + .28 + i % 2 * .05, cz + v + .005, 0x4a9a4e); blob(z, x + u, y + .31 + i % 2 * .05, cz + v, .034, .03, [0xff7fa5, 0xffd34d, 0xff9a5a, 0xffffff, 0xc58bea][i]); } }
      else { for (i = 0; i < 7; i++) { var w = i / 7 * 6.28; quad(z, 'flat', [x, y + .14, cz], [x + Math.cos(w - .25) * .09, y + .3, cz + Math.sin(w - .25) * .08], [x + Math.cos(w) * .15, y + .36 - i % 2 * .07, cz + Math.sin(w) * .13], [x + Math.cos(w + .25) * .09, y + .3, cz + Math.sin(w + .25) * .08], [0, 1, 0], i % 2 ? 0x57b05e : 0x3f9650); quad(z, 'flat', [x + Math.cos(w + .25) * .09, y + .3, cz + Math.sin(w + .25) * .08], [x + Math.cos(w) * .15, y + .36 - i % 2 * .07, cz + Math.sin(w) * .13], [x + Math.cos(w - .25) * .09, y + .3, cz + Math.sin(w - .25) * .08], [x, y + .14, cz], [0, .6, .5], i % 2 ? 0x57b05e : 0x3f9650); } }
    } else if (k === 1) {                         // 상자 로봇
      B(-.07, .06, -.05, .07, .21, .05, 0xb9c4cc); B(-.055, .215, -.045, .055, .31, .045, 0xd5dde3); B(-.035, .255, .045, -.012, .28, .05, 0x2f7fd0); B(.012, .255, .045, .035, .28, .05, 0x2f7fd0); B(-.03, .23, .045, .03, .238, .05, 0xe4574c); B(-.004, .31, -.004, .004, .36, .004, 0x555e66); blob(z, x, y + .37, cz, .014, .014, 0xff5a4a); B(-.1, .1, -.02, -.07, .2, .02, 0xffb02e); B(.07, .1, -.02, .1, .2, .02, 0xffb02e); B(-.055, 0, -.035, -.015, .06, .035, 0x6b7680); B(.015, 0, -.035, .055, .06, .035, 0x6b7680); [0, 1, 2].forEach(function (j) { B(-.04 + j * .03, .13, .05, -.02 + j * .03, .15, .054, [0xe4574c, 0xffd34d, 0x4bab6b][j]); }); sign(2);
    } else if (k === 2) {                         // 페트병 바람 자동차
      B(-.13, .045, -.045, .13, .06, .045, 0xe8d3a4, ''); B(-.09, .06, -.035, .06, .13, .035, 0x6cc3e8); B(.06, .07, -.02, .11, .115, .02, 0xffffff); [[-.09, -.055], [-.09, .045], [.09, -.055], [.09, .045]].forEach(function (q) { B(q[0] - .028, .008, q[1], q[0] + .028, .064, q[1] + .012, 0xd6453a, ''); }); B(-.004, .13, -.004, .004, .3, .004, 0x8a6a44); quad(z, 'flat', [x - .09, y + .15, cz], [x + .07, y + .15, cz], [x + .05, y + .29, cz], [x - .06, y + .29, cz], [0, 0, 1], 0xffe08a); quad(z, 'flat', [x + .07, y + .15, cz - .001], [x - .09, y + .15, cz - .001], [x - .06, y + .29, cz - .001], [x + .05, y + .29, cz - .001], [0, 0, -1], 0xffd35a); sign(3);
    } else if (k === 3) {                         // 화산
      B(-.15, 0, -.13, .15, .015, .13, 0x9a7a4e); P(0, .015, 0, .14, .2, 9, 0x8a5a3c, .035); P(0, .19, 0, .04, .03, 9, 0xff5a2a, .03); for (i = 0; i < 4; i++) { var g = i * 1.6 + .5; quad(z, 'flat', [x + Math.cos(g - .12) * .13, y + .035, cz + Math.sin(g - .12) * .13], [x + Math.cos(g + .12) * .13, y + .035, cz + Math.sin(g + .12) * .13], [x + Math.cos(g + .2) * .042, y + .215, cz + Math.sin(g + .2) * .042], [x + Math.cos(g - .2) * .042, y + .215, cz + Math.sin(g - .2) * .042], [Math.cos(g), .5, Math.sin(g)], 0xff7a2e); } sign(4);
    } else if (k === 4 || k === 10) {             // 이젤 그림
      B(-.15, 0, -.02, .15, .012, .03, 0xb98350); pic(z, 'hw' + Math.abs(k + Math.round(x)) % 8, 128, 96, function (g2, w2, h2) { art(g2, w2, h2, Math.abs(k + Math.round(x)) % 8); }, [x, y + .135, cz + .012], .31, .235, 0); B(-.163, .01, -.012, .163, .26, .01, 0xd9a866);
    } else if (k === 6) {                         // 우유갑 마을
      [[-.1, .15, 0xffffff, 0xe4574c], [0, .2, 0xffe9b0, 0x3f7fd0], [.1, .13, 0xdff2e2, 0x4bab6b]].forEach(function (q) { B(q[0] - .042, 0, -.04, q[0] + .042, q[1], .04, q[2]); P(q[0], q[1], 0, .062, .06, 4, q[3], .002); B(q[0] - .012, 0, .04, q[0] + .012, .05, .043, 0x7a4a2a); B(q[0] - .03, q[1] - .06, .04, q[0] - .008, q[1] - .035, .043, 0x9fd6f0); B(q[0] + .008, q[1] - .06, .04, q[0] + .03, q[1] - .035, .043, 0x9fd6f0); }); sign(5);
    } else if (k === 7) {                         // 로켓
      P(0, .05, 0, .045, .2, 10, 0xf6f6f2, .045); P(0, .25, 0, .045, .1, 10, 0xe4574c, .002); P(0, .02, 0, .03, .03, 8, 0x555e66, .04); [0, 1, 2].forEach(function (j) { var e = j * 2.094 + .5, c = Math.cos(e), s = Math.sin(e); quad(z, 'flat', [x + c * .04, y + .05, cz + s * .04], [x + c * .1, y, cz + s * .1], [x + c * .1, y + .06, cz + s * .1], [x + c * .04, y + .15, cz + s * .04], [-s, 0, c], 0x3f7fd0); quad(z, 'flat', [x + c * .04, y + .15, cz + s * .04], [x + c * .1, y + .06, cz + s * .1], [x + c * .1, y, cz + s * .1], [x + c * .04, y + .05, cz + s * .04], [s, 0, -c], 0x3f7fd0); }); blob(z, x, y + .18, cz + .036, .02, .02, 0x7cd0f2); sign(0);
    } else if (k === 8) {                         // 실 전화기
      P(-.1, 0, 0, .035, .09, 9, 0xff9bb3, .046); P(.1, 0, .03, .035, .09, 9, 0x8fd3c8, .046); for (i = 0; i < 8; i++) { var l = i / 8, l2 = (i + 1) / 8, sg = function (t) { return .09 - Math.sin(t * Math.PI) * .06; }; quad(z, 'flat', [x - .1 + l * .2, y + sg(l), cz + l * .03 + .003], [x - .1 + l2 * .2, y + sg(l2), cz + l2 * .03 + .003], [x - .1 + l2 * .2, y + sg(l2) + .005, cz + l2 * .03 + .003], [x - .1 + l * .2, y + sg(l) + .005, cz + l * .03 + .003], [0, .5, .8], 0xffffff); } sign(6);
    } else if (k === 11) {                        // 태양계
      B(-.17, 0, -.06, .17, .02, .06, 0x24324f); [[0, .05, 0xffb52e], [-.075, .018, 0xb9a18a], [.075, .024, 0x4f9fe0], [-.13, .02, 0xd9603c], [.14, .034, 0xe0b98a]].forEach(function (q) { B(q[0] - .003, .02, -.003, q[0] + .003, .1, .003, 0xcfd6dc); blob(z, x + q[0], y + .1 + q[1], cz, q[1], q[1], q[2]); }); sign(7);
    } else {                                      // 색종이 바람개비와 연필꽂이
      P(-.08, 0, 0, .045, .11, 8, 0x7b5cd6, .05); for (i = 0; i < 5; i++) B(-.1 + i * .01, .08, -.02 + i % 2 * .03, -.092 + i * .01, .19 + i % 3 * .02, -.012 + i % 2 * .03, [0xe4574c, 0xffd34d, 0x4bab6b, 0x3f7fd0, 0xff9bb3][i]); B(.077, 0, -.004, .083, .25, .004, 0xb98350); [0, 1, 2, 3].forEach(function (j) { var e = j * 1.571 + .4, c = Math.cos(e), s = Math.sin(e); quad(z, 'flat', [x + .08, y + .25, cz + .012], [x + .08 + c * .09, y + .25 + s * .09, cz + .012], [x + .08 + (c - s) * .07, y + .25 + (s + c) * .07, cz + .02], [x + .08 - s * .03, y + .25 + c * .03, cz + .014], [0, 0, 1], [0xe4574c, 0xffd34d, 0x4bab6b, 0x3f7fd0][j]); }); sign(1);
    }
  }
  function zone(k) { return W.zones[k] || (W.zones[k] = new Zone(k)); }
  // 바깥 껍데기: a→b 로 갈 때 오른쪽이 바깥. doors: [{a,b,h}] a→b 거리 기준
  function facade(z, ax, az, bx, bz, floors, bay, doors, mat) {
    var L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L, n = [-uz, 0, ux], hh = H, nb = Math.max(1, Math.round(L / (bay || 3))), m = mat || 'fac';
    var P = function (d, y) { return [ax + ux * d, y, az + uz * d]; };
    var Q = function (d0, d1, y0, y1) { if (d1 - d0 < .01 || y1 - y0 < .01) return; quad(z, m, P(d0, y0), P(d1, y0), P(d1, y1), P(d0, y1), n, 0xffffff, [d0 / L * nb, y0 / hh, d1 / L * nb, y0 / hh, d1 / L * nb, y1 / hh, d0 / L * nb, y1 / hh]); };
    if (floors > 1) Q(0, L, hh, floors * hh); var c = 0; (doors || []).forEach(function (d) { Q(c, d.a, 0, hh); Q(d.a, d.b, d.h || 2.6, hh); c = d.b; }); Q(c, L, 0, hh);
  }
  function roof(z, x0, z0, x1, z1, y, col) { box(z, 'roof', x0 - .5, y, z0 - .5, x1 + .5, y + .35, z1 + .5, col || 0xffffff, '', 4); box(z, 'flat', x0 - .6, y + .35, z0 - .6, x1 + .6, y + .75, z0 - .35, 0x1f7a72, ''); box(z, 'flat', x0 - .6, y + .35, z1 + .35, x1 + .6, y + .75, z1 + .6, 0x1f7a72, ''); box(z, 'flat', x0 - .6, y + .35, z0 - .6, x0 - .35, y + .75, z1 + .6, 0x1f7a72, ''); box(z, 'flat', x1 + .35, y + .35, z0 - .6, x1 + .6, y + .75, z1 + .6, 0x1f7a72, ''); }

  /* ---------- 체육관 ---------- */
  function gym() {
    var z = zone('G0'), x0 = -30, x1 = 16, z0 = -52, z1 = -33.2, T = 8, i;
    slab(x0, z0, x1, z1, 0); flat(z, 'gym', x0, z0, x1, z1, .012, 0xffffff, 3); quad(z, 'flat', [x0, T, z0], [x1, T, z0], [x1, T, z1], [x0, T, z1], [0, -1, 0], 0xdfe5ea);
    var hi = []; for (i = 0; i < 9; i++) hi.push([x0 + 2 + i * 5, x0 + 5.6 + i * 5]);
    [[z0, [{ a: -21, b: -18.6, lo: 0, hi: 2.8 }]], [z1, [{ a: -8, b: -4, lo: 0, hi: 2.8 }]]].forEach(function (w) { wall(z, 'x', x0, x1, w[0], 0, w[1], 0xd9b27c, .2, T); });
    wall(z, 'z', z0, z1, x0, 0, [], 0xd9b27c, .2, T); wall(z, 'z', z0, z1, x1, 0, [{ a: -44, b: -41, lo: 0, hi: 2.8 }], 0xd9b27c, .2, T);
    hi.forEach(function (h) { [[z0 + .12, 1], [z1 - .12, -1]].forEach(function (k) { quad(z, 'flat', k[1] > 0 ? [h[0], 5.4, k[0]] : [h[1], 5.4, k[0]], k[1] > 0 ? [h[1], 5.4, k[0]] : [h[0], 5.4, k[0]], k[1] > 0 ? [h[1], 7, k[0]] : [h[0], 7, k[0]], k[1] > 0 ? [h[0], 7, k[0]] : [h[1], 7, k[0]], [0, 0, k[1]], 0xcfeaf7); }); });
    for (i = 0; i < 8; i++) { box(z, 'flat', x0 + 3 + i * 5.7, T - .5, z0, x0 + 3.25 + i * 5.7, T - .1, z1, 0x7f8c97, 't'); lamps(z, x0 + 5.8 + i * 5.7, -42.6, T - WH - .55, 2); }
    // 무대
    box(z, 'wood', x0 + .1, 0, z0 + 2, x0 + 4.4, .9, z1 - 2, 0xffffff, 'b', 3); solid(x0, z0 + 2, x0 + 4.4, z1 - 2, 0, 1.2); box(z, 'flat', x0 + .15, .9, z0 + 2, x0 + .3, 6, z1 - 2, 0x8f2733, ''); [z0 + 2, z1 - 4.6].forEach(function (k) { box(z, 'flat', x0 + 4, .9, k, x0 + 4.3, 5.4, k + 2.6, 0xb1303c, ''); }); box(z, 'flat', x0 + 4, 5, z0 + 2, x0 + 4.35, 6.2, z1 - 2, 0xb1303c, ''); label(z, '꿈을 향해 힘차게! 양지 체육관', [x0 + .34, 4, -42.6], 7, .8, 90, '#8f2733', '#ffe9a8', 64);
    // 줄 긋기
    var ln = function (a, b, c, d, col) { flat(z, 'flat', Math.min(a, c), Math.min(b, d), Math.max(a, c), Math.max(b, d), .03, col); }, w = .06, fr = function (a, b, c, d, col) { ln(a, b, c, b + w, col); ln(a, d - w, c, d, col); ln(a, b, a + w, d, col); ln(c - w, b, c, d, col); };
    W.bad = { x: -16, z: -42.6, hx: 6.7, hz: 3.05 }; flat(z, 'flat', -22.9, -45.85, -9.1, -39.35, .02, 0x2f8f6b); fr(-22.7, -45.65, -9.3, -39.55, 0xffffff); ln(-18, -45.65, -18 + w, -39.55, 0xffffff); ln(-14, -45.65, -14 + w, -39.55, 0xffffff); ln(-22.7, -42.63, -18, -42.57, 0xffffff); ln(-14, -42.63, -9.3, -42.57, 0xffffff);
    [-46, -39.2].forEach(function (k) { prism(z, 'flat', -16, 0, k, .05, 1.55, 6, 0x333b45); cyl(-16, k, .15, 0, 1.6); }); quad(z, 'glass', [-16, .76, -45.9], [-16, .76, -39.3], [-16, 1.5, -39.3], [-16, 1.5, -45.9], [1, 0, 0]); box(z, 'flat', -16.02, 1.48, -45.95, -15.98, 1.55, -39.25, 0xffffff, ''); for (i = 0; i <= 44; i++) box(z, 'flat', -16.005, .76, -45.95 + i * .152, -15.995, 1.5, -45.94 + i * .152, 0xe6ecef, 'tbzZ'); for (i = 0; i < 6; i++) box(z, 'flat', -16.005, .76 + i * .13, -45.95, -15.995, .77 + i * .13, -39.25, 0xe6ecef, 'zZ'); solid(-16.05, -46, -15.95, -39.2, 0, 1.4);
    W.bas = { x: 13.7, z: -42.6, y: 2.75 }; fr(-6.6, -50.6, 15.4, -34.6, 0xffffff); flat(z, 'flat', 9.6, -45.05, 15.34, -40.15, .024, 0xd0673f); fr(9.6, -45.05, 15.4, -40.15, 0xffffff); for (i = 0; i < 20; i++) { var a = Math.PI / 2 + i / 20 * Math.PI, b2 = Math.PI / 2 + (i + 1) / 20 * Math.PI, R = 6.6, x = 13.7 + R * Math.cos((a + b2) / 2), k = -42.6 + R * Math.sin((a + b2) / 2); flat(z, 'flat', x - .28, k - .28 * Math.abs(Math.cos(a)) - .03, x + .28 * Math.abs(Math.sin(a)), k + .28 * Math.abs(Math.cos(a)) + .03, .03, 0xffffff); }
    prism(z, 'flat', 15.2, 0, -42.6, .12, 3.2, 8, 0x3a4652); cyl(15.2, -42.6, .25, 0, 3); box(z, 'flat', 14.3, 3.05, -42.66, 15.2, 3.17, -42.54, 0x3a4652, ''); box(z, 'flat', 14.18, 2.6, -43.5, 14.26, 3.7, -41.7, 0xffffff, ''); box(z, 'flat', 14.16, 2.8, -42.9, 14.18, 3.25, -42.3, 0xe4574c, 'X'); box(z, 'flat', 14.155, 2.86, -42.84, 14.17, 3.19, -42.36, 0xffffff, 'X');
    for (i = 0; i < 12; i++) { var t = i / 12 * 6.2832, u = (i + 1) / 12 * 6.2832, r = .26; quad(z, 'flat', [13.7 + r * Math.cos(t), 2.72, -42.6 + r * Math.sin(t)], [13.7 + r * Math.cos(u), 2.72, -42.6 + r * Math.sin(u)], [13.7 + r * Math.cos(u), 2.79, -42.6 + r * Math.sin(u)], [13.7 + r * Math.cos(t), 2.79, -42.6 + r * Math.sin(t)], [0, 1, 0], 0xf0642b); quad(z, 'flat', [13.7 + r * Math.cos(u), 2.72, -42.6 + r * Math.sin(u)], [13.7 + r * Math.cos(t), 2.72, -42.6 + r * Math.sin(t)], [13.7 + r * Math.cos(t), 2.79, -42.6 + r * Math.sin(t)], [13.7 + r * Math.cos(u), 2.79, -42.6 + r * Math.sin(u)], [0, 1, 0], 0xf0642b); if (i % 2 === 0) quad(z, 'flat', [13.7 + .15 * Math.cos(t), 2.32, -42.6 + .15 * Math.sin(t)], [13.7 + .15 * Math.cos(t) + .02, 2.32, -42.6 + .15 * Math.sin(t) + .02], [13.7 + r * Math.cos(t) + .02, 2.72, -42.6 + r * Math.sin(t) + .02], [13.7 + r * Math.cos(t), 2.72, -42.6 + r * Math.sin(t)], [0, 1, 0], 0xffffff); }
    label(z, '농구', [15.88, 5.0, -36], 2, .7, 270, '#f0642b', '#fff'); label(z, '배드민턴', [-16, 4.6, z0 + .13], 3, .7, 0, '#2f8f6b', '#fff');
    for (i = 0; i < 5; i++) { box(z, 'flat', -3 + i * 1.7, 0, z0 + .2, -1.5 + i * 1.7, .4, z0 + .7, 0x3f7fd0, ''); } for (i = 0; i < 4; i++) box(z, 'flat', 8 + i * .05, i * .22, z0 + .3, 11 - i * .05, i * .22 + .2, z0 + 1.8, [0x3f7fd0, 0xe4574c][i % 2], ''); solid(8, z0, 11, z0 + 1.8, 0, 1);
  }

  /* ---------- 바깥 ---------- */
  var flatG = flat;
  function outside() {
    var flat = function (z, m, a, b, c, d, y, col, s) { flatG(z, m, a, b, c, d, y - .075, col, s); };   // 땅은 실내 바닥보다 아래
    var z = zone('OUT'), i, j; z.group.visible = true;
    // 풀밭은 본관 자리를 비운다(지하로 내려가는 계단이 보이도록)
    var b0 = W.BB.S; flat(z, 'grass', -260, -260, 260, b0[1], -.06, 0xffffff, 6); flat(z, 'grass', -260, b0[3], 260, 260, -.06, 0xffffff, 6); flat(z, 'grass', -260, b0[1], b0[0], b0[3], -.06, 0xffffff, 6); flat(z, 'grass', b0[2], b0[1], 260, b0[3], -.06, 0xffffff, 6);
    flat(z, 'road', -260, 86, 260, 97, -.02, 0xffffff, 4); flat(z, 'road', 98, -260, 108, 260, -.02, 0xffffff, 4); for (i = -250; i < 250; i += 8) { flat(z, 'flat', i, 91.3, i + 4, 91.6, .0, 0xf5d76e); flat(z, 'flat', 102.8, i, 103.1, i + 4, .0, 0xf5d76e); }
    flat(z, 'road', -88, 60.5, 92, 86, .0, 0xe8e8ea, 4); flat(z, 'road', 36.2, 36, 92, 62, .02, 0xd8dade, 4); flat(z, 'road', 20, 36, 36.2, 46.3, .02, 0xd8dade, 4); flat(z, 'brick', -60, 59.1, 40, 66, .03, 0xffffff, 2); flat(z, 'brick', -88, 14, 20, 46.4, .02, 0xf2e6da, 2); flat(z, 'brick', -10, -33, -1, 14, .02, 0xf2e6da, 2); flat(z, 'brick', 4, -56, 19.5, 40, .01, 0xeadfd2, 2);
    flat(z, 'sand', 19.5, -46, 75, 36, .03, 0xffffff, 5); flat(z, 'grass', 75, -58, 86, 44, .015, 0xffffff, 6);
    // 축구장 줄과 골대
    W.pitch = { x0: 25, x1: 69, z0: -38, z1: 28, cx: 47, cz: -5, gw: 3 }; var P = W.pitch, ln = function (a, b, c, d) { flat(z, 'flat', a, b, c, d, .085, 0xffffff); }, t = .12;
    // 인조잔디: 6m 띠로 밝고 어두운 줄무늬
    for (i = 0; i < 12; i++) { var g0 = i === 0 ? P.z0 - 2.6 : P.z0 + i * 5.5, g1 = i === 11 ? P.z1 + 2.6 : P.z0 + (i + 1) * 5.5; flat(z, 'turf', P.x0 - 2.6, g0, P.x1 + 2.6, g1, .05, i % 2 ? 0xd6f2c8 : 0xffffff, 3); }
    var arc = function (cx, cz, r, a0, a1, n) { for (var q = 0; q < n; q++) { var a = a0 + (a1 - a0) * q / n, b = a0 + (a1 - a0) * (q + 1) / n, h = t / 2, y = .085 - .075, V = function (rr, an) { return [cx + rr * Math.cos(an), y, cz + rr * Math.sin(an)]; }; quad(z, 'flat', V(r - h, b), V(r + h, b), V(r + h, a), V(r - h, a), [0, 1, 0], 0xffffff); quad(z, 'flat', V(r - h, a), V(r + h, a), V(r + h, b), V(r - h, b), [0, 1, 0], 0xffffff); } };
    ln(P.x0, P.z0, P.x1, P.z0 + t); ln(P.x0, P.z1 - t, P.x1, P.z1); ln(P.x0, P.z0, P.x0 + t, P.z1); ln(P.x1 - t, P.z0, P.x1, P.z1); ln(P.x0, P.cz - t / 2, P.x1, P.cz + t / 2);
    [[P.z0, 1], [P.z1, -1]].forEach(function (g) { [[11, 10], [6, 4]].forEach(function (q) { var d = g[0] + g[1] * q[1], a = Math.min(g[0], d), b = Math.max(g[0], d); ln(P.cx - q[0], a, P.cx - q[0] + t, b); ln(P.cx + q[0] - t, a, P.cx + q[0], b); ln(P.cx - q[0], d - t / 2, P.cx + q[0], d + t / 2); }); var s = g[0] + g[1] * 8; ln(P.cx - .13, s - .13, P.cx + .13, s + .13); arc(P.cx, s, 5, g[1] > 0 ? .41 : -.41, g[1] > 0 ? Math.PI - .41 : -Math.PI + .41, 14); });
    arc(P.cx, P.cz, 6, 0, 6.2832, 32); ln(P.cx - .16, P.cz - .16, P.cx + .16, P.cz + .16);
    [[P.x0, P.z0, 0], [P.x1, P.z0, 1], [P.x1, P.z1, 2], [P.x0, P.z1, 3]].forEach(function (c) { arc(c[0], c[1], 1, c[2] * Math.PI / 2, (c[2] + 1) * Math.PI / 2, 5); prism(z, 'flat', c[0], 0, c[1], .025, 1.3, 5, 0xffffff); quad(z, 'flat', [c[0], 1, c[1]], [c[0] + .4, 1.14, c[1]], [c[0] + .4, 1.16, c[1]], [c[0], 1.3, c[1]], [0, 0, 1], 0xff8a3c); quad(z, 'flat', [c[0] + .4, 1.14, c[1]], [c[0], 1, c[1]], [c[0], 1.3, c[1]], [c[0] + .4, 1.16, c[1]], [0, 0, -1], 0xff8a3c); });
    // 응원 현수막
    label(z, '양지 파이팅!', [P.x1 + 5.4, 1.05, P.cz], 9, 1, 270, '#1f7a72', '#ffe98a', 72); label(z, '힘내라 빨강! 힘내라 파랑!', [P.x1 + 5.4, 1.05, P.cz - 16], 11, 1, 270, '#ffd166', '#7a2a1c', 72); label(z, '슛! 골! 우리는 하나', [P.x1 + 5.4, 1.05, P.cz + 16], 10, 1, 270, '#3f7fd0', '#ffffff', 72);
    [[P.z0, -1], [P.z1, 1]].forEach(function (g) { var k = g[0], s = g[1]; [-3, 3].forEach(function (u) { prism(z, 'flat', P.cx + u, 0, k, .07, 2.3, 8, 0xffffff); box(z, 'flat', P.cx + u - .03, 0, Math.min(k, k + s * 1.8), P.cx + u + .03, .05, Math.max(k, k + s * 1.8), 0xe8edf0, ''); }); box(z, 'flat', P.cx - 3, 0, k + s * 1.8 - .03, P.cx + 3, .05, k + s * 1.8 + .03, 0xe8edf0, '');   /* 그물은 school-soccer.js 가 만든다(출렁이게) */ box(z, 'flat', P.cx - 3.07, 2.23, k - .07, P.cx + 3.07, 2.37, k + .07, 0xffffff, ''); });
    // 서쪽 스탠드와 하얀 지붕, 가운데 구령대 (위성 사진의 흰 띠와 둥근 지붕)
    for (i = 0; i < 3; i++) box(z, 'flat', 15.6 + i * .8, 0, -31, 16.4 + i * .8, 1.1 - i * .35, 33, [0xd9cfc0, 0xe4dacb, 0xeee5d6][i], ''); 
    W.slabs.push({ x0: 15.6, z0: -31, x1: 16.4, z1: 33, y: 1.1 }, { x0: 16.4, z0: -31, x1: 17.2, z1: 33, y: .75 }, { x0: 17.2, z0: -31, x1: 18, z1: 33, y: .4 });
    for (i = -31; i < 33; i += 6) { if (i > -14 && i < 4) continue; prism(z, 'flat', 15.4, 0, i + .5, .08, 3.3, 6, 0xffffff); cyl(15.4, i + .5, .12, 0, 3); for (j = 0; j < 4; j++) { var u0 = 15.2 + j * .95, u1 = u0 + .95, f = function (u) { return 3.3 + Math.sin((u - 15.2) / 3.8 * Math.PI) * .55; }; quad(z, 'flat', [u0, f(u0), i + 6], [u1, f(u1), i + 6], [u1, f(u1), i], [u0, f(u0), i], [0, 1, 0], 0xffffff); quad(z, 'flat', [u0, f(u0) - .03, i], [u1, f(u1) - .03, i], [u1, f(u1) - .03, i + 6], [u0, f(u0) - .03, i + 6], [0, -1, 0], 0xe8edf2); } }
    box(z, 'flat', 13.4, 0, -11, 19.4, 1.1, 1, 0xd7c6ad, ''); W.slabs.push({ x0: 13.4, z0: -11, x1: 19.4, z1: 1, y: 1.1 }); W.ramps.push({ x0: 13.4, x1: 19.4, za: 3.2, zb: 1, ya: 0, yb: 1.1 }); for (i = 0; i < 5; i++) box(z, 'flat', 13.4, 0, 1 + i * .44, 19.4, 1.1 - i * .22, 1.44 + i * .44, 0xe4d6bf, ''); for (i = 0; i < 10; i++) { var a0 = i / 10 * Math.PI, a1 = (i + 1) / 10 * Math.PI, X = function (a) { return 16.4 - 3.4 * Math.cos(a); }, Y = function (a) { return 3 + 2.4 * Math.sin(a); }; quad(z, 'flat', [X(a0), Y(a0), 1], [X(a1), Y(a1), 1], [X(a1), Y(a1), -11], [X(a0), Y(a0), -11], [-Math.cos((a0 + a1) / 2), Math.sin((a0 + a1) / 2), 0], 0xffffff); quad(z, 'flat', [X(a0), Y(a0) - .04, -11], [X(a1), Y(a1) - .04, -11], [X(a1), Y(a1) - .04, 1], [X(a0), Y(a0) - .04, 1], [Math.cos((a0 + a1) / 2), -Math.sin((a0 + a1) / 2), 0], 0xdfe8ee); } [[13.1, -10.8], [13.1, .8], [19.7, -10.8], [19.7, .8]].forEach(function (p) { prism(z, 'flat', p[0], 0, p[1], .12, 3.1, 8, 0xffffff); cyl(p[0], p[1], .15, 0, 3); });
    [['tgg', taegeukgi, -13.5], ['flagS', null, -15]].forEach(function (f, i) { prism(z, 'flat', 14, 0, f[2] - .5 - i, .06, 7.5 - i, 6, 0xd9dde0); pic(z, f[0], 192, 128, f[1] || function () { }, [14 + .8, 6.7 - i, f[2] - .5 - i], 1.5, 1, 0); pic(z, f[0], 192, 128, f[1] || function () { }, [14 + .8, 6.7 - i, f[2] - .52 - i], 1.5, 1, 180); });
    // 본관(7층). 껍데기는 바깥에서만 보인다
    var x0 = b0[0] + .1, x9 = 36, F7 = TOP + 1; facade(z, x0, 59.12, x9, 59.12, F7, 3.2, []); facade(z, x9 + .12, 59, x9 + .12, 46.5, F7, 3.2, [{ a: 9.75, b: 11.75, h: 2.5 }]); facade(z, x9, 46.38, x0, 46.38, F7, 3.2, W.doorsS); facade(z, x0 - .12, 46.5, x0 - .12, 59, F7, 3.2, [{ a: .75, b: 2.75, h: 2.5 }]); roof(z, x0, 46.5, x9, 59, F7 * H); for (i = 0; i < 9; i++) box(z, 'flat', -50 + i * 9.4, F7 * H + .35, 52, -49 + i * 9.4, F7 * H + .9, 53, 0xcfe0dc, '');
    box(z, 'flat', -9, F7 * H + .35, 50, 1, F7 * H + 2.6, 57, 0xf3ead6, 'b'); label(z, '양지초등학교', [-4, F7 * H + 1.5, 57.04], 8, 1.5, 0, '#fffdf2', '#1f7a72', 72); label(z, '양지초등학교', [-4, F7 * H + 1.5, 49.96], 8, 1.5, 180, '#fffdf2', '#1f7a72', 72); label(z, '양지초등학교', [36.2, 6.35, 53.4], 7, 1.3, 90, '#fffdf2', '#1f7a72', 72);
    box(z, 'stripe', 36.2, 2.8, 46.6, 40, 2.95, 50, 0xffffff, '', 1.6); [[39.7, 46.9], [39.7, 49.7]].forEach(function (p) { prism(z, 'flat', p[0], 0, p[1], .1, 2.8, 8, 0xffffff); cyl(p[0], p[1], .13, 0, 3); }); label(z, '1학년 1반 →  정문', [40.03, 2.87, 48.3], 2.6, .42, 90, '#1f7a72', '#fff');
    box(z, 'stripe', -8.2, 2.85, 43.4, -2.8, 3, 46.3, 0xffffff, '', 1.6);
    // 가운데 꽃뜰: 연못, 꽃밭, 등나무 쉼터, 긴 의자 (예전 건물이 있던 자리)
    (function () { var px = -42, pz = -8, k, a, c4 = [0xff7fa0, 0xffd166, 0xb79bea, 0xffffff]; prism(z, 'flat', px, 0, pz, 7.4, .28, 24, 0xc9c2b4); prism(z, 'flat', px, .2, pz, 6.8, .1, 24, 0x6cc3dd); solid(px - 5.4, pz - 5.4, px + 5.4, pz + 5.4, 0, 1); solid(px - 7.2, pz - 2.6, px + 7.2, pz + 2.6, 0, 1); solid(px - 2.6, pz - 7.2, px + 2.6, pz + 7.2, 0, 1); for (k = 0; k < 9; k++) { a = k * 2.4; prism(z, 'flat', px + (2 + k * .45) * Math.cos(a), .3, pz + (2 + k * .45) * Math.sin(a), .45, .02, 8, 0x4a9c57); if (k % 3 === 0) blob(z, px + (2 + k * .45) * Math.cos(a), .42, pz + (2 + k * .45) * Math.sin(a), .2, .16, 0xff9bb3); }
      [[-62, 4], [-62, -20], [-24, 6], [-24, -22], [-20, -8]].forEach(function (p) { box(z, 'flat', p[0] - 3, 0, p[1] - 1.2, p[0] + 3, .35, p[1] + 1.2, 0xc7a184, ''); flat(z, 'flat', p[0] - 2.8, p[1] - 1, p[0] + 2.8, p[1] + 1, .45, 0x5b4636); solid(p[0] - 3, p[1] - 1.2, p[0] + 3, p[1] + 1.2, 0, 1); for (k = 0; k < 10; k++) blob(z, p[0] - 2.5 + k * .56, .55, p[1] + (k % 2 ? .4 : -.4), .32, .3, c4[k % 4]); });
      [[-30, -30], [-54, -30]].forEach(function (p) { for (k = 0; k < 4; k++) { prism(z, 'flat', p[0] - 3 + (k % 2) * 6, 0, p[1] - 1.6 + (k > 1 ? 3.2 : 0), .1, 2.6, 6, 0x8a5a34); cyl(p[0] - 3 + (k % 2) * 6, p[1] - 1.6 + (k > 1 ? 3.2 : 0), .15, 0, 2.6); } for (k = 0; k < 9; k++) box(z, 'flat', p[0] - 3.4 + k * .85, 2.6, p[1] - 2, p[0] - 3.25 + k * .85, 2.75, p[1] + 2, 0x8a5a34, ''); for (k = 0; k < 8; k++) blob(z, p[0] - 3 + k * .85, 2.72, p[1] + (k % 3 - 1) * 1.1, .6, .3, k % 2 ? 0x4a9c57 : 0xb79bea); box(z, 'flat', p[0] - 2, .38, p[1] - .3, p[0] + 2, .46, p[1] + .3, 0xc99355, ''); box(z, 'flat', p[0] - 1.8, 0, p[1] - .2, p[0] - 1.6, .38, p[1] + .2, 0x777777, ''); box(z, 'flat', p[0] + 1.6, 0, p[1] - .2, p[0] + 1.8, .38, p[1] + .2, 0x777777, ''); solid(p[0] - 2, p[1] - .3, p[0] + 2, p[1] + .3, 0, .9); });
      flat(z, 'brick', -74, 10, -10, 14, .02, 0xf2e6da, 2); flat(z, 'brick', -74, -26, -10, -22.5 - 1.2, .02, 0xf2e6da, 2); for (k = 0; k < 7; k++) tree(z, -70 + (k % 2) * 3, 8 - k * 6, 1.1 + (k % 3) * .15, k); })();
    // 체육관(회색 지붕)
    (function () { var m = 'flat', c = 0xe8dcc4, T = 8.4, Y = function (a, b, y0, y1, z0, s, col) { quad(z, m, s > 0 ? [a, y0, z0] : [b, y0, z0], s > 0 ? [b, y0, z0] : [a, y0, z0], s > 0 ? [b, y1, z0] : [a, y1, z0], s > 0 ? [a, y1, z0] : [b, y1, z0], [0, 0, s], col); };
      Y(-30.1, -21, 0, 5, -52.12, -1, c); Y(-18.6, 16.1, 0, 5, -52.12, -1, c); Y(-21, -18.6, 2.8, 5, -52.12, -1, c); Y(-30.1, 16.1, 5, T, -52.12, -1, 0x9fd0e6); Y(-30.1, 16.1, 4.6, 5.1, -52.14, -1, 0x2b8f86); Y(-30.1, -8, 0, 5, -33.08, 1, c); Y(-4, 16.1, 0, 5, -33.08, 1, c); Y(-8, -4, 2.8, 5, -33.08, 1, c); Y(-30.1, 16.1, 5, T, -33.08, 1, 0x9fd0e6); Y(-30.1, 16.1, 4.6, 5.1, -33.06, 1, 0x2b8f86); label(z, '체 육 관', [-6, 3.7, -33.02], 5, 1.1, 0, '#2b8f86', '#fff', 64);
      quad(z, m, [16.12, 0, -41], [16.12, 0, -33.1], [16.12, 5, -33.1], [16.12, 5, -41], [1, 0, 0], c); quad(z, m, [16.12, 0, -33.1], [16.12, 0, -41], [16.12, T, -41], [16.12, T, -33.1], [1, 0, 0], c); quad(z, m, [16.12, 0, -44], [16.12, 0, -52.1], [16.12, T, -52.1], [16.12, T, -44], [1, 0, 0], c); quad(z, m, [16.12, 2.8, -41], [16.12, 2.8, -44], [16.12, T, -44], [16.12, T, -41], [1, 0, 0], c); quad(z, m, [-30.12, 0, -52.1], [-30.12, 0, -33.1], [-30.12, T, -33.1], [-30.12, T, -52.1], [-1, 0, 0], c);
      quad(z, 'metal', [-30.8, T, -32.6], [16.8, T, -32.6], [16.8, T + 2.2, -42.6], [-30.8, T + 2.2, -42.6], [0, .97, .2], 0xffffff, [0, 0, 12, 0, 12, 3, 0, 3]); quad(z, 'metal', [16.8, T, -52.7], [-30.8, T, -52.7], [-30.8, T + 2.2, -42.6], [16.8, T + 2.2, -42.6], [0, .97, -.2], 0xffffff, [0, 0, 12, 0, 12, 3, 0, 3]); quad(z, m, [16.7, T, -32.6], [16.7, T, -52.7], [16.7, T + 2.2, -42.6], [16.7, T + 2.2, -42.6], [1, 0, 0], 0x2b8f86); quad(z, m, [-30.7, T, -52.7], [-30.7, T, -32.6], [-30.7, T + 2.2, -42.6], [-30.7, T + 2.2, -42.6], [-1, 0, 0], 0x2b8f86); label(z, '체 육 관', [16.16, 6.4, -42.5], 5, 1.2, 90, '#2b8f86', '#fff', 64); box(z, 'stripe', 16.2, 2.95, -45, 18.6, 3.1, -40, 0xffffff, '', 1.6); })();
    // 본관에서 체육관까지 줄무늬 지붕 길
    box(z, 'stripe', -8.2, 2.85, -32.9, -2.8, 3, 46.4, 0xffffff, '', 1.6); for (i = 0; i < 17; i++) [-7.9, -3.1].forEach(function (x) { prism(z, 'flat', x, 0, -30 + i * 4.6, .09, 2.85, 6, 0xffffff); cyl(x, -30 + i * 4.6, .12, 0, 2.8); }); flat(z, 'tile', -8, -33, -3, 46.4, .045, 0xffffff, 1);
    // 마당 자동차
    [[-80, 40, 0xffffff], [-76.5, 40, 0x3b4654], [-73, 40, 0xc9cdd2], [43, 57, 0xffffff], [49, 57.5, 0x55606b], [-69.5, 40, 0xffd166]].forEach(function (c) { car(z, c[0], c[1], c[2]); });
    // 놀이터: 운동장 동쪽 풀밭 앞
    (function () { var x = 79, k = -30; prism(z, 'flat', x, 0, k, .08, 3, 6, 0xe4574c); prism(z, 'flat', x, 0, k - 5, .08, 3, 6, 0xe4574c); box(z, 'flat', x - .06, 2.9, k - 5, x + .06, 3.05, k, 0xe4574c, ''); [k - 1.7, k - 3.4].forEach(function (q) { [-.22, .22].forEach(function (u) { box(z, 'flat', x - .015, .55, q + u - .015, x + .015, 2.95, q + u + .015, 0xaaaaaa, ''); }); box(z, 'flat', x - .15, .5, q - .28, x + .15, .56, q + .28, 0x3f7fd0, ''); }); cyl(x, k, .15, 0, 3); cyl(x, k - 5, .15, 0, 3); k = -14; box(z, 'flat', x - 1, 1.9, k - 1, x + 1, 2.05, k + 1, 0xffb84d, ''); [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (p) { prism(z, 'flat', x + p[0], 0, k + p[1], .07, 3.2, 6, 0x3f7fd0); }); prism(z, 'flat', x, 3.2, k, 1.7, 1, 4, 0xe4574c, .02); quad(z, 'flat', [x - .5, 0.15, k + 5], [x + .5, .15, k + 5], [x + .5, 2, k + 1], [x - .5, 2, k + 1], [0, .9, .4], 0x57b6a6); solid(x - 1, k - 1, x + 1, k + 4.6, 0, 2); for (i = 0; i < 4; i++) { var h = 1 + i * .3; prism(z, 'flat', x - 1.6, 0, 2 + i * 1.5, .05, h, 6, 0x3f7fd0); prism(z, 'flat', x - 1.6, 0, 3.5 + i * 1.5, .05, h, 6, 0x3f7fd0); box(z, 'flat', x - 1.63, h - .05, 2 + i * 1.5, x - 1.57, h, 3.5 + i * 1.5, 0xc0c7cd, ''); } })();
    // 뒤뜰: 둥근 꽃밭(위성 사진의 원), 창고, 덤불, 텃밭 — 숨바꼭질 자리
    W.hide = []; (function () { var cx = -45, cz = -52, i, a; flat(z, 'brick', -72, -66, -31, -38.5, .015, 0xf0e4d6, 2); for (i = 0; i < 20; i++) { a = i / 20 * 6.2832; box(z, 'flat', cx + 6 * Math.cos(a) - .5, 0, cz + 6 * Math.sin(a) - .5, cx + 6 * Math.cos(a) + .5, .4, cz + 6 * Math.sin(a) + .5, 0xc7a184, ''); } prism(z, 'grass', cx, .0, cz, 5.6, .3, 18, 0xffffff); solid(cx - 3.8, cz - 3.8, cx + 3.8, cz + 3.8, 0, 1); for (i = 0; i < 16; i++) { a = i / 16 * 6.2832; blob(z, cx + 4.2 * Math.cos(a), .5, cz + 4.2 * Math.sin(a), .5, .4, [0xff7fa0, 0xffd166, 0xb79bea, 0xffffff][i % 4]); } prism(z, 'flat', cx, .3, cz, .9, 1.6, 10, 0xd8d2c4, .5); prism(z, 'flat', cx, 1.9, cz, .4, 1.3, 10, 0xe9e5da, .3); blob(z, cx, 3.4, cz, .32, .36, 0xe9e5da);
      var hs = function (x, k, px, pz) { W.hide.push({ x: px, z: pz }); };
      [[-66, -45], [-66, -58], [-57, -63], [-36, -63], [-34, -45], [-55, -42.5], [-24, -61], [-10, -61], [4, -60], [-62, -51], [-26, -56], [-16, -56]].forEach(function (p, i) { if (i % 3 === 0) { box(z, 'flat', p[0] - 1.6, 0, p[1] - .9, p[0] + 1.6, 2, p[1] + .9, [0x5b8fb0, 0x8fae5c, 0xc98a4b][i / 3 % 3 | 0], ''); box(z, 'flat', p[0] - 1.8, 2, p[1] - 1.1, p[0] + 1.8, 2.15, p[1] + 1.1, 0x6b7580, ''); solid(p[0] - 1.6, p[1] - .9, p[0] + 1.6, p[1] + .9, 0, 2); hs(0, 0, p[0], p[1] - 1.7); } else if (i % 3 === 1) { for (var q = 0; q < 3; q++) blob(z, p[0] - 1 + q, .7, p[1], .85, .95, [0x3f8f4c, 0x4a9c57, 0x37854a][q]); solid(p[0] - 1.6, p[1] - .5, p[0] + 1.6, p[1] + .5, 0, 1.6); hs(0, 0, p[0] - .3, p[1] - 1.4); } else { tree(z, p[0], p[1], 1.35); hs(0, 0, p[0], p[1] - .9); } }); label(z, '숨바꼭질 놀이터', [-61.3, 2.2, -39.2], 3.2, .6, 180, '#ffb84d', '#3a2a10'); prism(z, 'flat', -62.6, 0, -39.1, .05, 2.4, 6, 0x8a5a34); prism(z, 'flat', -60, 0, -39.1, .05, 2.4, 6, 0x8a5a34); })();
    // 나무
    [[10, 30], [10, 38], [22, 40], [30, 41], [40, 41], [50, 41], [60, 40], [70, 40], [78, 20], [79, 32], [78, -45], [76, -52], [60, -52], [45, -53], [30, -53], [22, -52], [10, 20], [11, -20], [-56, 30], [-66, 26], [-76, 34], [-30, 28], [-22, 34], [-38, 22], [14, 26], [70, 72], [50, 72], [30, 69], [10, 68], [-20, 68], [-50, 66], [-80, 50], [-82, 20], [-78, -20], [-74, -50], [-70, -30], [-14, -64], [20, -60]].forEach(function (p, i) { tree(z, p[0], p[1], .9 + (i % 4) * .18, i); });
    for (i = 0; i < 14; i++) if (i !== 5 && i !== 6) { blob(z, -46 + i * 6, .45, 61.2, 1.6, .55, 0x4a9c57); }
    // 담장과 교문
    var F = [[-88, 61], [-80, -70], [14, -67], [86, -60], [82, 42], [93, 47], [81.5, 61.5]], g2 = [[73, 71.5], [64, 82], [0, 74], [-88, 61]]; [F, g2].forEach(function (f) { for (i = 0; i < f.length - 1; i++) fence(z, f[i], f[i + 1]); });
    [[81.5, 61.5], [73, 71.5]].forEach(function (p) { box(z, 'flat', p[0] - .7, 0, p[1] - .7, p[0] + .7, 2.8, p[1] + .7, 0xc98a63, ''); box(z, 'flat', p[0] - .85, 2.8, p[1] - .85, p[0] + .85, 3.05, p[1] + .85, 0x2b8f86, ''); solid(p[0] - .7, p[1] - .7, p[0] + .7, p[1] + .7, 0, 3); }); label(z, '양지초등학교', [80.78, 1.7, 61.5], 1.35, .5, 270, '#fffdf2', '#1f5b46'); label(z, '양지초등학교', [73, 1.7, 70.78], 1.35, .5, 180, '#fffdf2', '#1f5b46'); solidSeg(81.5, 61.5, 73, 71.5, 0, 3, .3); for (i = 1; i < 12; i++) { var q = i / 12; box(z, 'flat', 81.5 - 8.5 * q - .04, 0, 61.5 + 10 * q - .04, 81.5 - 8.5 * q + .04, 1.7, 61.5 + 10 * q + .04, 0x7fb8b0, ''); } 
    // 이웃: 아파트, 빌라, 뒷산
    [[-60, 118, 56, 12, 9], [0, 122, 60, 12, 9], [-40, 150, 80, 12, 12], [60, 126, 30, 14, 5], [130, 60, 24, 40, 6], [135, 0, 20, 50, 5], [130, -70, 24, 50, 8], [170, 20, 30, 80, 12]].forEach(function (b, i) { apt(z, b[0], b[1], b[2], b[3], b[4], [0xf3d9c4, 0xf5e6cf, 0xe9dcd2, 0xe3e8ec][i % 4]); });
    for (i = 0; i < 9; i++) for (j = 0; j < 2; j++) apt(z, -40 + i * 15, -84 - j * 17, 11, 11, 3 + (i * 3 + j) % 2, [0xe8b89a, 0xf0ddc0, 0xd9a58c, 0xe9e2d6][(i + j) % 4], true);
    [[-150, -60, 70, 46], [-180, 30, 80, 60], [-130, -140, 80, 52], [-60, -190, 90, 58], [40, -210, 90, 44], [160, -180, 80, 50], [-190, 130, 80, 48], [210, 130, 70, 40]].forEach(function (m, i) { prism(z, 'grass', m[0], -1, m[1], m[2], m[3] * .55, 11, [0x9dbb8a, 0x8fb07c, 0xa9c494][i % 3], m[2] * .5); prism(z, 'grass', m[0], m[3] * .55 - 1, m[1], m[2] * .5, m[3] * .45, 11, [0x9dbb8a, 0x8fb07c, 0xa9c494][i % 3], .05); });
  }
  function car(z, x, k, c) { box(z, 'flat', x - .9, .3, k - 2.1, x + .9, .95, k + 2.1, c, ''); box(z, 'flat', x - .78, .95, k - 1.1, x + .78, 1.45, k + 1.2, 0x33424f, ''); box(z, 'flat', x - .8, 1.42, k - .95, x + .8, 1.5, k + 1.05, c, ''); [[-.9, -1.3], [.9, -1.3], [-.9, 1.3], [.9, 1.3]].forEach(function (p) { box(z, 'flat', x + p[0] - .1, 0, k + p[1] - .32, x + p[0] + .1, .62, k + p[1] + .32, 0x222222, ''); }); solid(x - .9, k - 2.1, x + .9, k + 2.1, 0, 1.4); }
  function tree(z, x, k, s, i) { prism(z, 'flat', x, 0, k, .2 * s, 2 * s, 6, 0x8a623f, .13 * s); var c = [0x4a9c57, 0x57a862, 0x3f8f4c, 0x6fb35a][(i || 0) % 4]; blob(z, x, 3 * s, k, 1.7 * s, 1.5 * s, c); blob(z, x + .7 * s, 3.9 * s, k + .3 * s, 1.1 * s, 1 * s, c); cyl(x, k, .28 * s, 0, 3); }
  function fence(z, a, b) { var L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(L / 2.5), i, dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L, N = [-dz, 0, dx]; for (i = 0; i <= n; i++) { var x = a[0] + (b[0] - a[0]) * i / n, k = a[1] + (b[1] - a[1]) * i / n; box(z, 'flat', x - .06, 0, k - .06, x + .06, 1.6, k + .06, 0x2b8f86, 'b'); } [[0, .5, 0xd7c6ad], [.75, .83, 0x7fb8b0], [1.1, 1.18, 0x7fb8b0], [1.45, 1.53, 0x7fb8b0]].forEach(function (r) { quad(z, 'flat', [a[0], r[0], a[1]], [b[0], r[0], b[1]], [b[0], r[1], b[1]], [a[0], r[1], a[1]], N, r[2]); quad(z, 'flat', [b[0], r[0], b[1]], [a[0], r[0], a[1]], [a[0], r[1], a[1]], [b[0], r[1], b[1]], [-N[0], 0, -N[2]], r[2]); }); solidSeg(a[0], a[1], b[0], b[1], 0, 3, .3); }
  function apt(z, x, k, w, d, fl, col, villa) { var h = fl * 3, a = x - w / 2, b = x + w / 2, c = k - d / 2, e = k + d / 2, f = function (p, q, L, n) { quad(z, 'apt', [p[0], 0, p[1]], [q[0], 0, q[1]], [q[0], h, q[1]], [p[0], h, p[1]], n, col, [0, 0, Math.round(L / 4), 0, Math.round(L / 4), fl, 0, fl]); }; f([a, e], [b, e], w, [0, 0, 1]); f([b, c], [a, c], w, [0, 0, -1]); f([b, e], [b, c], d, [1, 0, 0]); f([a, c], [a, e], d, [-1, 0, 0]); box(z, 'flat', a - .3, h, c - .3, b + .3, h + .6, e + .3, villa ? [0x3f9a86, 0xb5563f, 0x8a9aa5][Math.abs(x | 0) % 3] : 0xb7c2ca, ''); }

  /* ---------- 다 짓기 ---------- */
  W.build = function (T3) {
    THREE = T3; makeMats(); var lv, g, i, R = [];
    W.floorName = function (lv) { return lv < 0 ? '지하 1층' : (lv + 1) + '층'; };
    var cls = function (g, a, b, w) { var o = []; for (var c = a; a <= b ? c <= b : c >= b; c += a <= b ? 1 : -1) o.push({ t: 'class', g: g, c: c, w: w }); return o; };
    W.doorsS = [{ a: 39.9, b: 43.1, h: 2.6 }]; W.holes.length = 0;
    function chain(list) { list = list.filter(Boolean).sort(function (a, b) { return a.x - b.x; }); for (var i = 1; i < list.length; i++) link(list[i - 1], list[i]); }
    var X0 = -57.8, ST = { t: 'stair', w: 3.8 }, WC = { t: 'wc', w: 6.4 }, LF = { t: 'lift', w: 3 };
    // 교장실 자리(5반과 6반 사이): 1층 교장실, 위층은 한 층에 하나씩 특별한 방
    var MID = [{ t: 'principal', n: '교장실', w: 9 }, { t: 'office', n: '교무실', w: 9 }, { t: 'nurse', n: '보건실', w: 9 }, { t: 'library', n: '도서관', w: 9 }, { t: 'computer', n: '컴퓨터실', w: 9 }, { t: 'artroom', n: '미술실', w: 9 }];
    for (lv = LOW; lv <= TOP; lv++) {
      // 서쪽 → 동쪽: 계단, 10~6반, 엘리베이터, 가운데 계단, 교장실 자리, 5~1반, 화장실, 계단(교문 쪽)
      var west = lv === LOW ? [{ t: 'cook', n: '요리 실습실', w: 12 }, { t: 'aud', n: '시청각실', w: 13.4 }, { t: 'pong', n: '탁구장', w: 6.6 }] : lv === TOP ? [{ t: 'box', n: '복싱장', w: 12 }, { t: 'kids', n: '키즈카페', w: 10 }, { t: 'fit', n: '헬스장', w: 10 }] : cls(lv + 1, 10, 6, 6.4);
      var east = lv === LOW ? [{ t: 'cafe', n: '별다방 카페', w: 11 }, { t: 'lunch', n: '급식실', w: 30 }] : lv === TOP ? [{ t: 'music', n: '음악실', w: 14 }, { t: 'science', n: '과학실', w: 14 }, { t: 'play', n: '놀이방', w: 13 }] : [MID[lv]].concat(cls(lv + 1, 5, 1, 6.4));
      row('S', lv, X0, 50, 59, 48.25, [ST].concat(west, [LF, ST], east, [WC, ST]));
      corridor('S', lv, X0, 36, 46.5, 50, 46.5, lv ? [] : [{ a: -7.1, b: -3.9, lo: 0, hi: 2.6 }], [{ x: X0, door: !lv }, { x: 36, door: !lv }]);
      if (lv >= 0) decor('S', lv, X0, 36, 46.5, lv ? [] : [{ a: -7.1, b: -3.9 }]);
    }
    W.rooms.forEach(function (r) { if (r.type === 'stair' && r.lv === 0) W.holes.push([r.x0, r.x1, r.Z(1), r.Z(r.D)]); });
    gym(); outside();

    /* 길잡이 */
    var N = {}; W.N = N;
    N.gate = node(72, 0, 58, '교문'); N.plaza = node(44, 0, 46); N.sE = node(38, 0, 48.25); N.sW = node(-60.5, 0, 48.25); N.sN = node(-5.5, 0, 42.3); N.walk = node(-5.5, 0, 30); N.y1 = node(-5.5, 0, 14); N.y2 = node(-5.5, 0, -8); N.gS = node(-6, 0, -31.8); N.gS2 = node(-6, 0, -35); N.eE = node(10, 0, 0); N.stand = node(12, 0, 36); N.fld = node(20.9, 0, 34); N.fld2 = node(20.9, 0, -5); N.eN = node(12, 0, -31.6); N.eN2 = node(18, 0, -31.6); N.gE = node(18, 0, -42.5); N.gIn = node(10, 0, -47); N.gy1 = node(-8, 0, -48.5); N.gym2 = node(-19.8, 0, -50); N.gN = node(-19.8, 0, -54.5); N.back = node(-63, 0, -40); N.w1 = node(-65, 0, 12); N.w2 = node(-65, 0, -28); N.c1 = node(-30, 0, 12); N.c2 = node(-30, 0, -24.8); N.swN = node(-60.5, 0, 42.3);
    [['gate', 'plaza'], ['plaza', 'sE'], ['plaza', 'stand'], ['plaza', 'sN'], ['stand', 'sN'], ['sN', 'walk'], ['walk', 'y1'], ['y1', 'y2'], ['y2', 'gS'], ['gS', 'gS2'], ['y1', 'eE'], ['stand', 'eE'], ['stand', 'fld'], ['gate', 'fld'], ['fld', 'fld2'], ['eE', 'eN'], ['eN', 'gS'], ['eN', 'eN2'], ['eN2', 'gE'], ['gE', 'gIn'], ['gIn', 'gS2'], ['gS2', 'gy1'], ['gy1', 'gym2'], ['gym2', 'gN'], ['gN', 'back'], ['back', 'w2'], ['w2', 'w1'], ['w1', 'swN'], ['swN', 'sN'], ['swN', 'sW'], ['w1', 'c1'], ['c1', 'y1'], ['w2', 'c2'], ['c2', 'y2']].forEach(function (e) { link(N[e[0]], N[e[1]]); });
    [[24, -39], [70, -39], [70, 29], [24, 29], [24, 34], [70, 34], [22, 44], [60, 50], [20.9, -39]].forEach(function (c, i) { N['p' + i] = node(c[0], 0, c[1]); }); for (var nk in N) N[nk].out = 1;
    for (lv = LOW; lv <= TOP; lv++) {
      var ex = []; if (!lv) { ex = [node(-5.5, 0, 48.25, 'c'), node(34.5, 0, 48.25, 'c'), node(-56.3, 0, 48.25, 'c')]; link(ex[0], N.sN); link(ex[1], N.sE); link(ex[2], N.sW); }
      chain(W.rooms.filter(function (r) { return r.lv === lv; }).map(function (r) { return r.nOut; }).concat(ex));
    }
    var root = new THREE.Group(); for (var k in W.zones) { W.zones[k].finish(); root.add(W.zones[k].group); } AT.t.needsUpdate = true; W.root = root;
    // 충돌 격자
    var G = W.grid = new Map(); W.col.forEach(function (c) { for (var a = Math.floor((c.x0 - .5) / 4); a <= Math.floor((c.x1 + .5) / 4); a++) for (var b = Math.floor((c.z0 - .5) / 4); b <= Math.floor((c.z1 + .5) / 4); b++) { var q = a * 1000 + b, l = G.get(q); if (!l) G.set(q, l = []); l.push(c); } });
    var S = W.sgrid = new Map(); W.slabs.concat(W.ramps).forEach(function (c) { var z0 = c.z0 != null ? c.z0 : Math.min(c.za, c.zb), z1 = c.z1 != null ? c.z1 : Math.max(c.za, c.zb); for (var a = Math.floor(c.x0 / 4); a <= Math.floor(c.x1 / 4); a++) for (var b = Math.floor(z0 / 4); b <= Math.floor(z1 / 4); b++) { var q = a * 1000 + b, l = S.get(q); if (!l) S.set(q, l = []); l.push(c); } });
    W.outLinks(); return root;
  };
  // 발밑 높이. 1층 계단 칸은 바닥이 뚫려 있어 지하까지 내려간다
  function inHole(x, z) { for (var i = 0; i < W.holes.length; i++) { var o = W.holes[i]; if (x > o[0] && x < o[1] && z > o[2] && z < o[3]) return true; } return false; }
  W.ground = function (x, z, y) {
    var l = W.sgrid.get(Math.floor(x / 4) * 1000 + Math.floor(z / 4)), b = BB.S, best = x > b[0] && x < b[2] && z > b[1] && z < b[3] && (y < -.4 || inHole(x, z)) ? LOW * H : 0, h, i, c; if (!l) return best;
    for (i = 0; i < l.length; i++) { c = l[i]; if (x < c.x0 || x > c.x1) continue; if (c.y != null) { if (z < c.z0 || z > c.z1) continue; h = c.y; } else { var t = (z - c.za) / (c.zb - c.za); if (t < 0 || t > 1) continue; h = c.ya + (c.yb - c.ya) * t; } if (h <= y + .62 && h > best) best = h; }
    return best;
  };
  // 벽 밀어내기: p={x,y,z}, r 반지름
  W.collide = function (p, r) {
    for (var n = 0; n < 2; n++) {
      var l = W.grid.get(Math.floor(p.x / 4) * 1000 + Math.floor(p.z / 4)); if (!l) return; for (var i = 0; i < l.length; i++) {
        var c = l[i]; if (c.y1 < p.y + .45 || c.y0 > p.y + 1.2) continue; var nx = Math.max(c.x0, Math.min(p.x, c.x1)), nz = Math.max(c.z0, Math.min(p.z, c.z1)), dx = p.x - nx, dz = p.z - nz, d = dx * dx + dz * dz; if (d >= r * r) continue;
        if (d > 1e-7) { d = Math.sqrt(d); p.x = nx + dx / d * r; p.z = nz + dz / d * r; } else { var a = p.x - c.x0, b = c.x1 - p.x, e = p.z - c.z0, f = c.z1 - p.z, m = Math.min(a, b, e, f); if (m === a) p.x = c.x0 - r; else if (m === b) p.x = c.x1 + r; else if (m === e) p.z = c.z0 - r; else p.z = c.z1 + r; }
      }
    }
  };
  // 지금 어느 건물 몇 층?
  var BB = { S: [-57.9, 46.4, 36.1, 59.1], G: [-30.1, -52.1, 16.1, -33.1] }; W.BB = BB; W.holes = []; W.LOW = LOW; W.TOP = TOP;
  W.where = function (x, y, z) { for (var k in BB) { var b = BB[k]; if (x >= b[0] && x <= b[2] && z >= b[1] && z <= b[3]) return { b: k[0], lv: Math.max(LOW, Math.min(TOP, Math.floor((y + .9) / H))) }; } return null; };
  W.roomAt = function (x, y, z) { for (var i = 0; i < W.rooms.length; i++) { var r = W.rooms[i]; if (Math.abs(r.y - y) < 1.2 && x >= r.x0 && x <= r.x1 && z >= Math.min(r.zn, r.zf) && z <= Math.max(r.zn, r.zf)) return r; } return null; };
  // 길 찾기
  // 바깥길: 곧게 보이는 길잡이끼리 모두 잇는다. 축구장은 가로지르지 않는다
  function cuts(a, b, m) { var P = W.pitch, x0 = P.x0 - m, x1 = P.x1 + m, z0 = P.z0 - m, z1 = P.z1 + m, t0 = 0, t1 = 1, d = b.x - a.x, e = b.z - a.z, q = [[-d, a.x - x0], [d, x1 - a.x], [-e, a.z - z0], [e, z1 - a.z]]; for (var i = 0; i < 4; i++) { var p = q[i][0], r = q[i][1]; if (!p) { if (r < 0) return false; } else { var t = r / p; if (p < 0) { if (t > t0) t0 = t; } else if (t < t1) t1 = t; if (t0 >= t1) return false; } } return t1 - t0 > 1e-6; }
  function inP(a) { var P = W.pitch; return a.x > P.x0 - .9 && a.x < P.x1 + .9 && a.z > P.z0 - .9 && a.z < P.z1 + .9; }
  function sees(a, b) { if (!inP(a) && cuts(a, b, .8)) return false; var L = Math.hypot(a.x - b.x, a.z - b.z), n = Math.ceil(L / .45), p = { x: 0, y: 0, z: 0 }; for (var i = 1; i < n; i++) { var X = p.x = a.x + (b.x - a.x) * i / n, Z = p.z = a.z + (b.z - a.z) * i / n; W.collide(p, .4); if (Math.abs(p.x - X) + Math.abs(p.z - Z) > .02 || Math.abs(W.ground(X, Z, 0)) > .25) return false; } return true; }
  W.cross = function (a, b) { return Math.abs(a.y) < .6 && !inP(a) && cuts(a, b, .5); };   // 이 두 점 사이가 축구장을 지나나
  W.sees = sees; W.outLinks = function () { var o = W.outN = W.nodes.filter(function (n) { return n.out; }), c = 0; for (var i = 0; i < o.length; i++) for (var j = i + 1; j < o.length; j++) if (o[i].e.indexOf(o[j].i) < 0 && sees(o[i], o[j])) { o[i].e.push(o[j].i); o[j].e.push(o[i].i); c++; } return c; };
  W.path = function (from, toId) {
    var D = W.nodes.map(function () { return 1e9; }), P = [], Q = [], i, best = -1, bd = 1e9, T = -1; W.nodes.forEach(function (n) { if (n === toId) T = n.i; var d = Math.hypot(n.x - from.x, n.z - from.z) + Math.abs(n.y - from.y) * 12; if (n.e.length && d < bd) { bd = d; best = n.i; } }); if (T < 0 || best < 0) return null;
    var ty = W.nodes[T].y, md = ((from.y % H) + H) % H, up = ty > H - 1 && ty > from.y + 1 && (md < .5 || md > H - .5), done = {}; var sd = {}; if (from.i == null && Math.abs(from.y) < .5 && !W.where(from.x, from.y, from.z)) W.outN.forEach(function (n) { if (sees(from, n)) { D[n.i] = Math.hypot(n.x - from.x, n.z - from.z); sd[n.i] = 1; Q.push(n.i); } }); if (!Q.length) { D[best] = 0; Q.push(best); sd[best] = 1; }   // 2층 이상으로 올라갈 때는 엘리베이터로(이미 계단을 오르는 중이면 그대로)
     while (Q.length) { var m = 0; for (i = 1; i < Q.length; i++) if (D[Q[i]] < D[Q[m]]) m = i; var u = Q.splice(m, 1)[0]; if (done[u]) continue; done[u] = 1; if (u === T) break; W.nodes[u].e.forEach(function (v) { var a = W.nodes[u], b = W.nodes[v], d = D[u] + Math.hypot(a.x - b.x, a.z - b.z) + Math.abs(a.y - b.y) + (a.ec && a.ec[v] || 0) + (up && b.y > a.y + .3 && (a.lift == null || b.lift == null) ? 500 : 0); if (d < D[v]) { D[v] = d; P[v] = u; Q.push(v); } }); } if (D[T] > 1e8) return null; var o = [], c = T; while (c != null) { o.unshift(W.nodes[c]); c = P[c]; } return o;
  };
  // 가까운 곳까지 걸림돌을 돌아가는 길(작은 칸으로 나눠 찾기). 못 찾으면 null
  W.local = function (a, b, y) {
    var st = .35, m = 5, x0 = Math.min(a.x, b.x) - m, z0 = Math.min(a.z, b.z) - m, nx = Math.ceil((Math.abs(a.x - b.x) + m * 2) / st) + 1, nz = Math.ceil((Math.abs(a.z - b.z) + m * 2) / st) + 1; if (nx * nz > 40000) return null;
    var fr = new Uint8Array(nx * nz), p = { x: 0, y: y, z: 0 }, free = function (i, j) { var k = j * nx + i; if (!fr[k]) { p.x = x0 + i * st; p.z = z0 + j * st; var X = p.x, Z = p.z; W.collide(p, .27); fr[k] = Math.abs(p.x - X) + Math.abs(p.z - Z) < .05 && Math.abs(W.ground(X, Z, y) - y) < .45 ? 1 : 2; } return fr[k] === 1; };
    var near = function (o) { var ci = Math.round((o.x - x0) / st), cj = Math.round((o.z - z0) / st), best = null, bd = 1e9; for (var j = cj - 4; j <= cj + 4; j++) for (var i = ci - 4; i <= ci + 4; i++) if (i >= 0 && j >= 0 && i < nx && j < nz && free(i, j)) { var d = Math.hypot(x0 + i * st - o.x, z0 + j * st - o.z); if (d < bd) { bd = d; best = [i, j]; } } return best; };
    var s = near(a), t = near(b); if (!s || !t) return null; var prev = new Int32Array(nx * nz).fill(-1), q = [s[1] * nx + s[0]], h = 0, goal = t[1] * nx + t[0]; prev[q[0]] = q[0];
    while (h < q.length) { var c = q[h++]; if (c === goal) break; var ci = c % nx, cj = (c - ci) / nx; for (var d = 0; d < 8; d++) { var di = [1, -1, 0, 0, 1, 1, -1, -1][d], dj = [0, 0, 1, -1, 1, -1, 1, -1][d], i = ci + di, j = cj + dj; if (i < 0 || j < 0 || i >= nx || j >= nz) continue; var k = j * nx + i; if (prev[k] >= 0 || !free(i, j) || d > 3 && !(free(ci, j) && free(i, cj))) continue; prev[k] = c; q.push(k); } }
    if (prev[goal] < 0) return null; var o = [], g = goal; while (g !== prev[g]) { o.unshift({ x: x0 + g % nx * st, y: y, z: z0 + Math.floor(g / nx) * st }); g = prev[g]; }
    // 곧게 갈 수 있는 곳은 줄인다
    var clear = function (u, v) { var L = Math.hypot(u.x - v.x, u.z - v.z), n = Math.ceil(L / .2); for (var i = 1; i < n; i++) { p.x = u.x + (v.x - u.x) * i / n; p.z = u.z + (v.z - u.z) * i / n; var X = p.x, Z = p.z; W.collide(p, .26); if (Math.abs(p.x - X) + Math.abs(p.z - Z) > .06 || Math.abs(W.ground(X, Z, y) - y) > .45) return false; } return true; };
    var r = [], cur = { x: a.x, z: a.z }, n = 0; while (n < o.length) { var f = n; for (var w = Math.min(o.length - 1, n + 40); w > n; w--) if (clear(cur, o[w])) { f = w; break; } r.push(o[f]); cur = o[f]; n = f + 1; } return r;
  };
  W.clear = function (a, dx, dz, r) { var p = { x: a.x + dx, y: a.y, z: a.z + dz }, X = p.x, Z = p.z; W.collide(p, r || .28); return Math.hypot(p.x - X, p.z - Z) < .1; };
})();
