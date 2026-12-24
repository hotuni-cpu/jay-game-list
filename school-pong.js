/* 양지초등학교 게임 · 놀이: 탁구 (지하 1층 탁구장)
 * 탁구장에 들어가면 바로 시작한다. 경기 중에는 학교 대신 넓은 탁구 경기장을 그린다.
 * 조작은 누르고 떼기 하나뿐: 공이 오는 쪽(왼쪽·가운데·오른쪽)을 공이 올 때 맞춰 뗀다. 몸은 저절로 따라간다.
 *   짧게 톡 = 받아치기 · 길게 눌렀다 떼기 = 강타 · 톡톡 = 커트 · 톡톡톡 = 강력 커트 · 톡 하고 꾹 = 수비수 커트. 누르지 않으면 치지 않는다.
 *   공이 내 탁구대에 튀는 순간 떼면 팔을 쭉 뻗어 바로 친다(따닥).
 *   타이밍과 방향은 언제나 "마지막에 뗀" 순간과 자리로 본다.
 * 좌표: u = 내 오른쪽, v = 상대 쪽, y = 바닥에서 높이 (탁구대 가운데가 0). 공은 중력·공기 저항·회전으로 난다.
 * (공 규칙은 Octo Pong, MIT, softchris 를 참고) */
(function () {
  'use strict';
  window.SchoolPong = function (X) {
    var T = X.T, W = X.W, S = X.S, me = X.me, R = Math.random, tb = W.pong, G = { on: false, out: false, s: [0, 0] };
    var HL = 1.37, HW = .7625, TH = .72, NET = .1525, BR = .02, GR = 9.8, MP = -1.58, OP = 1.58, WIN = 7, H = 1 / 240, PI = Math.PI;
    function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
    function lerp(a, b, k) { return a + (b - a) * k; }
    function wx(u) { return tb.x - u; } function wz(v) { return tb.z + v; }

    /* ================= 공 ================= */
    var B = { u: 0, v: 0, y: 1, a: 0, b: 0, c: 0, sp: 0, top: 0 };
    function cp(o) { return { u: o.u, v: o.v, y: o.y, a: o.a, b: o.b, c: o.c, sp: o.sp, top: o.top }; }
    function fly(o) { var s = Math.sqrt(o.a * o.a + o.b * o.b + o.c * o.c), k = .1 * s * H; o.a -= o.a * k; o.b -= o.b * k; o.c -= o.c * k; o.a += o.sp * Math.abs(o.b) * H; o.c -= (GR + o.top * Math.abs(o.b)) * H; o.u += o.a * H; o.v += o.b * H; o.y += o.c * H; }
    function onTable(o) { return Math.abs(o.u) <= HW + .01 && Math.abs(o.v) <= HL + .01; }
    function hop(o) { var d = o.b > 0 ? 1 : -1; o.y = TH + BR; o.c = -o.c * .88; o.a = o.a * .94 + o.sp * .3; o.b = d * Math.max(.9, Math.abs(o.b) * .94 + o.top * (o.top < 0 ? .55 : .1)); o.sp *= .5; o.top *= .4; }
    function aim(o, tu, tv, time) {
      var t = time, i, j, q, y0 = null;
      for (j = 0; j < 14; j++) {
        o.a = (tu - o.u) / t; o.b = (tv - o.v) / t; o.c = (TH + BR - o.y) / t + GR * t / 2;
        for (i = 0; i < 5; i++) { q = cp(o); y0 = null; var n = 0, pv; while (n++ < 700) { pv = q.v; fly(q); if ((pv < 0) !== (q.v < 0)) y0 = q.y; if (q.c < 0 && q.y <= TH + BR) break; } var s = n * H; o.a += (tu - q.u) / s; o.b += (tv - q.v) / s; o.c += (TH + BR - q.y) / s; }
        if (y0 == null || y0 >= TH + NET + .05) return; t *= 1.09;
      }
    }
    // 서브: 내 탁구대에 먼저 한 번, 그물을 넘어 상대 탁구대에 한 번
    function serveAim(o, tu, tv) {
      var d = tv > 0 ? 1 : -1, best = null, bd = 9, i, j; for (i = 0; i < 12; i++) for (j = 0; j < 12; j++) {
        var q = cp(o); q.b = d * (2.2 + i * .32); q.c = -3.6 + j * .28; q.a = 0; var st = cp(q), n = 0, k = 0, net = null, pv, f1 = 0; while (n++ < 700) { pv = q.v; fly(q); if ((pv < 0) !== (q.v < 0)) net = q.y; if (q.c < 0 && q.y <= TH + BR) { if (Math.abs(q.v) > HL - .05 || k === 0 && q.v * d > -.2) break; if (k++) break; f1 = q.v; hop(q); } if (q.y < TH - .1) break; }
        if (k < 2 || net == null || net < TH + NET + .05) continue; var e = Math.abs(q.v - tv) + Math.abs(f1 + d * .85) * .6 + Math.max(0, net - TH - .42); if (e < bd) { bd = e; best = st; best.a = (tu - o.u) / (n * H) * 1.03; } }
      if (!best) return false; o.a = best.a; o.b = best.b; o.c = best.c; return true;
    }
    function look(o, plane) {      // 공이 plane 에 닿는 때와 자리
      var q = cp(o), d = plane > 0 ? 1 : -1, n = 0, r = { u: q.u, v: q.v, y: q.y, t: 9, bt: 9, n: 0, bu: null, bv: null }; if (q.b * d <= 0) return r;
      while (n++ < 1200) { fly(q); if (q.c < 0 && q.y <= TH + BR && q.y > TH - .05 && onTable(q)) { if (q.v * d > 0) { if (r.n) break; r.n = 1; r.bt = n * H; r.bu = q.u; r.bv = q.v; } hop(q); } if (q.v * d >= Math.abs(plane) || q.y < .1) break; } r.u = q.u; r.v = q.v; r.y = q.y; r.t = n * H; return r;
    }

    /* ================= 경기장 ================= */
    var grp = new T.Group(); grp.visible = false; grp.position.set(tb.x, tb.y, tb.z); X.scene.add(grp);   // 안에서는 x = -u, z = v
    function canvas(w, h, f) { var c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); var t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; }
    var JUA = '"Jua","Noto Sans KR","Malgun Gothic",sans-serif', built = false, board = null, crowd = null, FN = 88, fans = [];
    // 한 덩어리로 모으는 상자들(색은 면마다 미리 밝기를 준다)
    function Bag() { this.p = []; this.c = []; this.i = []; }
    var tc3 = new T.Color();
    Bag.prototype.quad = function (a, b, c, d, col, k, k2) { var n = this.p.length / 3, j; [a, b, c, d].forEach(function (q) { this.p.push(q[0], q[1], q[2]); }, this); for (j = 0; j < 4; j++) { tc3.setHex(col).multiplyScalar(j < 2 ? k : k2 == null ? k : k2); this.c.push(tc3.r, tc3.g, tc3.b); } this.i.push(n, n + 1, n + 2, n, n + 2, n + 3); };
    Bag.prototype.box = function (x0, y0, z0, x1, y1, z1, col, k) { k = k || 1; this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], col, k); this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], col, k * .5, k * .72); this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], col, k * .5, k * .72); this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], col, k * .42, k * .6); this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], col, k * .42, k * .6); };
    Bag.prototype.mesh = function (m) { var g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3)); g.setIndex(this.i); return new T.Mesh(g, m || new T.MeshBasicMaterial({ vertexColors: true, fog: false })); };
    function plane(w, h, tex, x, y, z, ry, op) { var m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: tex, fog: false, transparent: !!op, depthWrite: !op })); m.position.set(x, y, z); m.rotation.y = ry || 0; grp.add(m); return m; }
    function glow(g, x, y, r, c, a) { var l = g.createRadialGradient(x, y, 0, x, y, r); l.addColorStop(0, 'rgba(' + c + ',' + a + ')'); l.addColorStop(1, 'rgba(' + c + ',0)'); g.fillStyle = l; g.fillRect(x - r, y - r, r * 2, r * 2); }
    function build() {
      if (built) return; built = true; var i, j, k, b = new Bag();
      // 바닥: 나무 마루 + 붉은 경기 바닥 + 조명과 탁구대 그림자를 미리 그려 둔다 (18 x 20m)
      var fl = new T.Mesh(new T.PlaneGeometry(18, 20), new T.MeshBasicMaterial({ fog: false, map: canvas(1024, 1138, function (g, w, h) {
        var s = w / 18, y, x; for (y = 0; y < h; y += 10) for (x = -(y * 37 % 160); x < w; x += 160) { var q = 150 + (x * 7 + y * 13) % 26; g.fillStyle = 'rgb(' + (q + 32) + ',' + (q - 18) + ',' + (q - 74) + ')'; g.fillRect(x, y, 160, 10); g.fillStyle = 'rgba(60,30,10,.25)'; g.fillRect(x, y, 160, 1); g.fillRect(x, y, 1, 10); }
        var X0 = w / 2 - 3.7 * s, Y0 = h / 2 - 5.1 * s, WW = 7.4 * s, HH = 10.2 * s; g.fillStyle = '#b23a34'; g.fillRect(X0, Y0, WW, HH); for (i = 0; i < 5200; i++) { g.fillStyle = i % 2 ? 'rgba(255,190,170,.07)' : 'rgba(40,0,0,.08)'; g.fillRect(X0 + R() * WW, Y0 + R() * HH, 2, 2); } g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 4; g.strokeRect(X0 + 10, Y0 + 10, WW - 20, HH - 20);
        glow(g, w / 2, h / 2 - 2.6 * s, 4.6 * s, '255,214,170', .38); glow(g, w / 2, h / 2 + 3 * s, 4.6 * s, '255,214,170', .34); g.save(); g.translate(w / 2, h / 2); g.scale(1, 1.55); glow(g, 0, 0, 1.45 * s, '35,0,5', .85); g.restore(); g.fillStyle = 'rgba(30,0,5,.38)'; g.fillRect(w / 2 - .74 * s, h / 2 - 1.34 * s, 1.48 * s, 2.68 * s);
        var v = g.createRadialGradient(w / 2, h / 2, 4 * s, w / 2, h / 2, 11.5 * s); v.addColorStop(0, 'rgba(8,10,30,0)'); v.addColorStop(1, 'rgba(8,10,30,.86)'); g.fillStyle = v; g.fillRect(0, 0, w, h); }) })); fl.rotation.x = -PI / 2; grp.add(fl);
      // 울타리: 광고판 대신 학교 응원판
      var fx = 3.95, fz = 5.15, tx = canvas(1024, 128, function (g) { [['양지초등학교', '#1b58c4', '#fff'], ['탁구왕 선발전', '#ffce3a', '#17306b'], ['파이팅!', '#e84b3f', '#fff'], ['톡! 톡! 탁!', '#1c9a72', '#fff']].forEach(function (o, i) { var x = i * 256, l = g.createLinearGradient(0, 0, 0, 128); g.fillStyle = o[1]; g.fillRect(x, 0, 256, 128); l.addColorStop(0, 'rgba(255,255,255,.22)'); l.addColorStop(.5, 'rgba(255,255,255,0)'); l.addColorStop(1, 'rgba(0,0,0,.38)'); g.fillStyle = l; g.fillRect(x, 0, 256, 128); g.fillStyle = 'rgba(255,255,255,.9)'; g.fillRect(x + 6, 6, 244, 5); g.fillStyle = o[2]; g.font = '400 46px ' + JUA; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(o[0], x + 128, 70, 226); g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(x, 0, 3, 128); }); });
      function wallOf(len, x, z, ry, sh) { var n = Math.round(len / 1.98), t = tx.clone(); t.wrapS = T.RepeatWrapping; t.repeat.set(n / 4, 1); t.offset.x = sh; t.needsUpdate = true; plane(len, .84, t, x, .45, z, ry); }
      wallOf(fx * 2, 0, fz, PI, 0); wallOf(fz * 2, fx, 0, -PI / 2, .25); wallOf(fz * 2, -fx, 0, PI / 2, .5); b.box(-fx, .86, fz, fx, .91, fz + .06, 0xe9eef5, .9); b.box(fx, .86, -fz, fx + .06, .91, fz, 0xe9eef5, .8); b.box(-fx - .06, .86, -fz, -fx, .91, fz, 0xe9eef5, .8);
      // 관중석
      for (i = 0; i < 5; i++) { var y1 = .5 + i * .42, d0 = 5.7 + i * .8, s0 = 4.6 + i * .8, kk = .86 - i * .1; b.box(-9, 0, d0, 9, y1, d0 + .82, 0x31406f, kk); b.box(-9, y1, d0 + .3, 9, y1 + .06, d0 + .62, 0x4f7be0, kk); b.box(s0, 0, -6, s0 + .82, y1, 6.6, 0x31406f, kk * .9); b.box(s0 + .3, y1, -6, s0 + .62, y1 + .06, 5.6, 0x4f7be0, kk * .9); b.box(-s0 - .82, 0, -6, -s0, y1, 6.6, 0x31406f, kk * .9); b.box(-s0 - .62, y1, -6, -s0 - .3, y1 + .06, 5.6, 0x4f7be0, kk * .9); }
      // 벽과 천장
      var wt = canvas(1024, 384, function (g, w, h) { var l = g.createLinearGradient(0, 0, 0, h); l.addColorStop(0, '#0d1433'); l.addColorStop(.6, '#22367c'); l.addColorStop(1, '#1a2756'); g.fillStyle = l; g.fillRect(0, 0, w, h); for (i = 0; i < 16; i++) { g.fillStyle = 'rgba(120,160,255,' + (i % 2 ? .05 : .11) + ')'; g.beginPath(); g.moveTo(i * 70 - 30, h); g.lineTo(i * 70 + 26, h); g.lineTo(i * 70 + 126, 0); g.lineTo(i * 70 + 70, 0); g.fill(); } for (i = 0; i < 6; i++) glow(g, 90 + i * 168, 20, 150, '190,215,255', .4); });
      plane(18, 6.8, wt, 0, 3.4, 9.75, PI); plane(20, 6.8, wt, 8.9, 3.4, 0, -PI / 2); plane(20, 6.8, wt, -8.9, 3.4, 0, PI / 2); b.quad([-9, 6.7, 10], [9, 6.7, 10], [9, 6.7, -10], [-9, 6.7, -10], 0x101732, 1); for (i = -2; i < 3; i++) { b.box(-9, 6.1, i * 3 - .06, 9, 6.24, i * 3 + .06, 0x54628c, .7); for (j = -1; j < 2; j++) b.quad([j * 3.4 - .9, 6.02, i * 3 + .2], [j * 3.4 + .9, 6.02, i * 3 + .2], [j * 3.4 + .9, 6.02, i * 3 - .2], [j * 3.4 - .9, 6.02, i * 3 - .2], 0xffffff, 1.2); }
      [[-5.6, 0xe84b3f], [-4.4, 0xffce3a], [4.4, 0x1c9a72], [5.6, 0x1b58c4]].forEach(function (o) { b.quad([o[0] + .42, 3.1, 9.6], [o[0] - .42, 3.1, 9.6], [o[0] - .42, 5.4, 9.6], [o[0] + .42, 5.4, 9.6], o[1], .7, 1); });
      // 큰 점수판
      var bc = document.createElement('canvas'); bc.width = 512; bc.height = 224; var bt = new T.CanvasTexture(bc); bt.colorSpace = T.SRGBColorSpace; board = { g: bc.getContext('2d'), t: bt, k: '' }; b.box(-2.35, 3.0, 9.55, 2.35, 5.2, 9.72, 0x8fa3d8, .8); plane(4.5, 1.98, bt, 0, 4.1, 9.5, PI);
      // 탁구대
      b.box(-HW, TH - .035, -HL, HW, TH - .002, HL, 0x174a94, .95); b.box(-HW + .05, TH - .11, -HL + .06, HW - .05, TH - .035, HL - .06, 0x1c2433, .9); [-1, 1].forEach(function (q) { [-1, 1].forEach(function (p) { b.box(q * .6 - .03, .1, p * .98 - .03, q * .6 + .03, TH - .1, p * .98 + .03, 0x39465c, 1); b.box(q * .6 - .045, 0, p * .98 - .05, q * .6 + .045, .1, p * .98 + .05, 0x14181f, 1); }); b.box(-.6, .22, q * .98 - .02, .6, .27, q * .98 + .02, 0x39465c, 1); b.box(q * .87 - .015, TH - .08, -.02, q * .87 + .015, TH + NET + .012, .02, 0x20283a, 1.2); });
      var top = new T.Mesh(new T.PlaneGeometry(HW * 2, HL * 2), new T.MeshBasicMaterial({ fog: false, map: canvas(512, 920, function (g, w, h) { var l = g.createLinearGradient(0, 0, w, h); l.addColorStop(0, '#2f86e6'); l.addColorStop(.5, '#1f68c8'); l.addColorStop(1, '#2a7bdd'); g.fillStyle = l; g.fillRect(0, 0, w, h); g.save(); g.translate(w / 2, h * .28); g.scale(1, .6); glow(g, 0, 0, 260, '210,235,255', .42); g.restore(); g.save(); g.translate(w / 2, h * .8); g.scale(1, .5); glow(g, 0, 0, 250, '210,235,255', .26); g.restore(); g.fillStyle = '#fff'; g.fillRect(0, 0, w, 8); g.fillRect(0, h - 8, w, 8); g.fillRect(0, 0, 8, h); g.fillRect(w - 8, 0, 8, h); g.fillRect(w / 2 - 1.5, 0, 3, h); }) })); top.rotation.x = -PI / 2; top.position.y = TH; grp.add(top);
      var nt = plane(1.72, NET, canvas(512, 48, function (g, w, h) { g.clearRect(0, 0, w, h); g.strokeStyle = 'rgba(20,28,44,.85)'; g.lineWidth = 1; for (i = 0; i < w; i += 6) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, h); g.stroke(); } for (i = 0; i < h; i += 6) { g.beginPath(); g.moveTo(0, i); g.lineTo(w, i); g.stroke(); } g.fillStyle = '#fff'; g.fillRect(0, 0, w, 7); }), 0, TH + NET / 2, 0, PI, 1); nt.material.side = T.DoubleSide; nt.renderOrder = 1; grp.add(b.mesh());
      // 관중: 한 번에 그린다
      var geo = function (l) { var p = [], n = [], c = [], ix = []; l.forEach(function (e) { var g = e[0], o = p.length / 3, a = g.attributes, i; tc3.setHex(e[1]); for (i = 0; i < a.position.count; i++) { p.push(a.position.getX(i), a.position.getY(i), a.position.getZ(i)); n.push(a.normal.getX(i), a.normal.getY(i), a.normal.getZ(i)); c.push(tc3.r, tc3.g, tc3.b); } for (i = 0; i < g.index.count; i++) ix.push(g.index.getX(i) + o); }); var r = new T.BufferGeometry(); r.setAttribute('position', new T.Float32BufferAttribute(p, 3)); r.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); r.setAttribute('color', new T.Float32BufferAttribute(c, 3)); r.setIndex(ix); return r; };
      var sp = function (r, x, y, z, sx, sy, sz) { var g = new T.SphereGeometry(r, r < .04 ? 5 : 8, r < .04 ? 4 : 6); g.scale(sx || 1, sy || 1, sz || 1); g.translate(x, y, z); return g; }, cy2 = function (r1, r2, h, x, y, z, rx, rz) { var g = new T.CylinderGeometry(r1, r2, h, 6, 1, true); if (rx) g.rotateX(rx); if (rz) g.rotateZ(rz); g.translate(x, y, z); return g; };
      var body = geo([[cy2(.1, .13, .34, 0, .2, 0), 0xffffff], [sp(.115, 0, .34, 0, 1.1, .6, .9), 0xffffff], [cy2(.035, .03, .26, -.15, .24, .07, -.7, -.15), 0xf2f2f2], [cy2(.035, .03, .26, .15, .24, .07, -.7, .15), 0xf2f2f2]]), legs = geo([[cy2(.05, .045, .3, -.07, .05, .15, PI / 2), 0xffffff], [cy2(.05, .045, .3, .07, .05, .15, PI / 2), 0xffffff], [cy2(.043, .036, .3, -.07, -.12, .3), 0xffffff], [cy2(.043, .036, .3, .07, -.12, .3), 0xffffff], [sp(.05, -.07, -.27, .34, .9, .7, 1.5), 0x333333], [sp(.05, .07, -.27, .34, .9, .7, 1.5), 0x333333]]), head = geo([[sp(.125, 0, .52, 0), 0xffffff], [sp(.032, -.11, .15, .19), 0xffffff], [sp(.032, .11, .15, .19), 0xffffff], [sp(.017, -.045, .53, .115, 1, 1.4, .6), 0x2a1c14], [sp(.017, .045, .53, .115, 1, 1.4, .6), 0x2a1c14]]), hair = geo([[sp(.135, 0, .555, -.025, 1, .95, 1), 0xffffff]]);
      crowd = [body, legs, head, hair].map(function (g) { var m = new T.InstancedMesh(g, new T.MeshLambertMaterial({ vertexColors: true, fog: false }), FN); m.frustumCulled = false; grp.add(m); return m; });
      var C1 = [0xe4574c, 0x3f7fd0, 0xffd166, 0x57b6a6, 0xff9bb3, 0x8a63c9, 0xf08a4b, 0xf5f5f0, 0x7cc4ee, 0x9ad06a], C2 = [0x33415f, 0x4a5568, 0x7a6a55, 0x3f5fa0], C3 = [0xf6cfa9, 0xf1c39a, 0xfad8b8, 0xe9b88c], C4 = [0x241a15, 0x3b2a1f, 0x1b1614, 0x4a2f1e], n = 0; function seat(x, y, z, ry, f) { if (n >= FN) return; fans.push({ x: x, y: y, z: z, r: ry, p: R() * 6, h: .92 + R() * .16 }); [C1, C2, C3, C4].forEach(function (c, i) { crowd[i].setColorAt(n, tc3.setHex(c[R() * c.length | 0]).multiplyScalar(f)); }); n++; }
      for (i = 0; i < 4; i++) for (j = -5; j <= 5; j++) if (R() < .86) seat(j * .74 + (i % 2) * .3 + R() * .1, .56 + i * .42, 6.12 + i * .8, PI, .92 - i * .09); for (i = 0; i < 3; i++) for (j = 0; j < 9; j++) [-1, 1].forEach(function (q) { if (R() < .84) seat(q * (5.02 + i * .8), .56 + i * .42, -1.6 + j * .82 + (i % 2) * .3, q > 0 ? -PI / 2 : PI / 2, .86 - i * .09); });
      crowd.forEach(function (m) { m.count = n; }); wave(0, 0); paint();
    }
    var M4 = new T.Matrix4(), qt = new T.Quaternion(), v1 = new T.Vector3(), v2 = new T.Vector3(), UP = new T.Vector3(0, 1, 0), DN = new T.Vector3(0, -1, 0), happy = 0, wt0 = 0;
    function wave(t, k) { for (var i = 0; i < fans.length; i++) { var f = fans[i]; qt.setFromAxisAngle(UP, f.r); v1.set(f.x, f.y + Math.abs(Math.sin(t * 7 + f.p)) * .16 * k, f.z); v2.setScalar(f.h); M4.compose(v1, qt, v2); for (var j = 0; j < 4; j++) crowd[j].setMatrixAt(i, M4); } for (i = 0; i < 4; i++) crowd[i].instanceMatrix.needsUpdate = true; }
    function paint() { var k = G.s.join() + G.lv() + X.name(); if (!board || board.k === k) return; board.k = k; var g = board.g; g.fillStyle = '#0a1024'; g.fillRect(0, 0, 512, 224); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '400 34px ' + JUA; g.fillStyle = '#ff8f7d'; g.fillText(X.name(), 128, 34, 220); g.fillStyle = '#7fb8ff'; g.fillText('탁구 친구', 384, 34); g.font = '400 140px ' + JUA; g.fillStyle = '#fff'; g.fillText(G.s[0], 128, 128); g.fillText(G.s[1], 384, 128); g.fillStyle = '#ffd166'; g.font = '400 30px ' + JUA; g.fillText((G.lv() + 1) + '단계', 256, 204); g.fillRect(250, 96, 12, 12); g.fillRect(250, 132, 12, 12); board.t.needsUpdate = true; }

    /* ================= 선수: 관절을 자리로 잡아 움직인다 ================= */
    function limb(L, a, b) { var p = [], i; for (i = 0; i <= 5; i++) { var q = i / 5 * PI / 2; p.push(new T.Vector2(Math.max(.0001, b * Math.sin(q)), -L - b * Math.cos(q))); } for (i = 0; i <= 5; i++) { q = i / 5 * PI / 2; p.push(new T.Vector2(Math.max(.0001, a * Math.cos(q)), a * Math.sin(q))); } return new T.LatheGeometry(p, 12); }
    function blob(r) { return new T.Mesh(new T.PlaneGeometry(r * 2, r * 2), new T.MeshBasicMaterial({ transparent: true, depthWrite: false, fog: false, map: canvas(64, 64, function (g) { glow(g, 32, 32, 32, '20,0,8', .75); }) })); }
    function athlete(o) {
      var g = new T.Group(), A = { g: g, o: o, x: 0, z: 0, tx: 0, ph: 0, spd: 0, hand: new T.Vector3(-.3, .8, .32), bd: new T.Vector3(-.5, .8, .2), sw: 9, kind: 0, lean: 0, twist: YAW, joy: 0, nx: .8, reach: 0 }, L = function (c) { return new T.MeshLambertMaterial({ color: c, fog: false }); }, mk = function (geo, m) { var q = new T.Mesh(geo, m); g.add(q); return q; }, skin = L(o.skin), pant = L(o.pant), shoe = L(0xf4f6f8), sole = L(o.shirtHex), hr = L(o.hair);
      var shirt = new T.MeshLambertMaterial({ fog: false, map: canvas(512, 256, function (c) { var l = c.createLinearGradient(0, 0, 0, 256); l.addColorStop(0, o.c1); l.addColorStop(1, o.c2); c.fillStyle = l; c.fillRect(0, 0, 512, 256); c.fillStyle = 'rgba(255,255,255,.92)'; [112, 392].forEach(function (x) { c.fillRect(x, 0, 9, 256); }); c.fillRect(0, 238, 512, 7); c.textAlign = 'center'; c.fillStyle = '#fff'; c.font = '400 44px ' + JUA; c.fillText(o.name, 256, 100, 130); c.font = '400 92px ' + JUA; c.fillText(o.num, 256, 192); c.font = '400 40px ' + JUA; c.fillText('양지', 32, 120, 60); }) });
      var tp = [[0, -.045], [.075, -.045], [.122, -.01], [.124, .05], [.112, .14], [.122, .25], [.132, .32], [.112, .375], [.055, .41], [.0001, .415]].map(function (p) { return new T.Vector2(p[0], p[1]); }), tg = new T.LatheGeometry(tp, 20); tg.scale(1.08, 1, .78); A.torso = mk(tg, shirt); var hg = new T.SphereGeometry(.118, 14, 10); hg.scale(1.1, .72, .86); A.hip = mk(hg, pant); A.neck = mk(limb(.06, .042, .045), skin);
      var face = canvas(512, 256, function (c) { c.fillStyle = '#' + ('00000' + o.skin.toString(16)).slice(-6); c.fillRect(0, 0, 512, 256); var x = 128, y = 134; [-1, 1].forEach(function (s) { c.fillStyle = '#fff'; c.beginPath(); c.ellipse(x + s * 25, y, 13, 15, 0, 0, 7); c.fill(); c.fillStyle = '#3a2418'; c.beginPath(); c.ellipse(x + s * 24, y + 1, 9.5, 12.5, 0, 0, 7); c.fill(); c.fillStyle = '#120a06'; c.beginPath(); c.arc(x + s * 24, y + 2, 5.5, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(x + s * 24 + 4, y - 5, 3.8, 0, 7); c.fill(); c.strokeStyle = '#2b1a10'; c.lineCap = 'round'; c.lineWidth = 5; c.beginPath(); c.moveTo(x + s * 14, y - 24); c.quadraticCurveTo(x + s * 26, y - 31, x + s * 38, y - 23); c.stroke(); glow(c, x + s * 42, y + 24, 14, '255,110,100', .5); }); c.strokeStyle = '#8f3a30'; c.lineWidth = 4.5; c.fillStyle = '#b5483c'; c.beginPath(); c.arc(x, y + 21, 13, .1, PI - .1); c.closePath(); c.fill(); c.stroke(); c.fillStyle = 'rgba(170,95,70,.45)'; c.beginPath(); c.ellipse(x, y + 13, 5, 3.5, 0, 0, 7); c.fill(); });
      A.head = new T.Group(); g.add(A.head); var hm = new T.SphereGeometry(.148, 22, 16); hm.scale(1, 1.03, .96); A.head.add(new T.Mesh(hm, new T.MeshLambertMaterial({ map: face, fog: false }))); [-1, 1].forEach(function (s) { var e = new T.Mesh(new T.SphereGeometry(.032, 8, 6), skin); e.position.set(s * .147, -.01, 0); e.scale.set(.6, 1, .9); A.head.add(e); });
      var cap = new T.SphereGeometry(.16, 20, 12, 0, 6.2832, 0, 1.75); cap.rotateX(-.55); cap.translate(0, .012, -.01); A.head.add(new T.Mesh(cap, hr)); var tuft = function (r, x, y, z, a, b, c) { var m = new T.Mesh(new T.SphereGeometry(r, 9, 7), hr); m.position.set(x, y, z); m.scale.set(a, b, c); A.head.add(m); }; tuft(.05, -.05, .125, .1, 1.5, .55, .8); tuft(.05, .045, .13, .095, 1.4, .5, .8); if (o.girl) { tuft(.07, 0, .06, -.2, .8, .8, .8); tuft(.06, 0, -.07, -.22, .7, 2, .7); } else tuft(.035, 0, .175, -.03, .8, 1.1, .8); var band = new T.Mesh(new T.TorusGeometry(.152, .014, 6, 26), sole); band.rotation.x = PI / 2 - .12; band.position.y = .075; A.head.add(band);
      A.ua = [0, 1].map(function () { return mk(limb(.19, .05, .042), shirt); }); A.fa = [0, 1].map(function () { return mk(limb(.18, .037, .03), skin); }); A.hd = [0, 1].map(function () { return mk(new T.SphereGeometry(.044, 10, 8), skin); }); A.th = [0, 1].map(function () { return mk(limb(.25, .072, .058), pant); }); A.sh = [0, 1].map(function () { return mk(limb(.24, .054, .042), i2(o)); }); function i2() { return pant; } var sg = new T.SphereGeometry(.062, 10, 8); sg.scale(.86, .68, 1.6); sg.translate(0, 0, .03); A.ft = [0, 1].map(function () { return mk(sg, shoe); });
      var pd = A.pad = new T.Group(); g.add(pd); var rb = new T.CylinderGeometry(.088, .088, .009, 26), front = new T.Mesh(rb, new T.MeshLambertMaterial({ color: 0xe02f35, fog: false })), backr = new T.Mesh(rb, L(0x22262e)), wood = new T.Mesh(new T.CylinderGeometry(.091, .091, .009, 26), L(0xe0b070)), hdl = new T.Mesh(limb(.1, .014, .017), L(0xb9793f)); [front, backr, wood].forEach(function (m) { m.rotation.x = PI / 2; m.position.y = .135; }); front.position.z = .008; backr.position.z = -.008; hdl.position.y = .055; pd.add(front, backr, wood, hdl); pd.scale.setScalar(1.2); A.rub = front.material;
      A.shd = blob(.42); A.shd.rotation.x = -PI / 2; A.shd.position.y = .012; g.add(A.shd); g.rotation.y = o.back ? PI : 0; grp.add(g); return A;
    }
    var YAW = -.72;   // 오른손잡이 준비 자세: 오른쪽 대각선을 보고 왼발이 앞
    function seg(m, a, b) { m.position.copy(a); v1.subVectors(b, a).normalize(); m.quaternion.setFromUnitVectors(DN, v1); }
    var a1 = new T.Vector3(), a2 = new T.Vector3(), a3 = new T.Vector3(), a4 = new T.Vector3(), a5 = new T.Vector3(), Y3 = new T.Vector3(), X3 = new T.Vector3(), Z3 = new T.Vector3();
    function ik(a, t, l1, l2, hx, hy, hz, out) { v1.subVectors(t, a); var d = v1.length(), m = l1 + l2 - .004; if (d > m) { t.copy(a).addScaledVector(v1, m / d); d = m; v1.subVectors(t, a); } v1.normalize(); var c = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - c * c)); v2.set(hx, hy, hz); v2.addScaledVector(v1, -v2.dot(v1)).normalize(); out.copy(a).addScaledVector(v1, c).addScaledVector(v2, h); }
    function pose(A, dt, t) {      // A.hand: 오른손 자리(선수 기준), A.bd: 라켓 날이 향하는 쪽
      A.ph += A.spd * dt * 7; var mv = Math.min(1, A.spd / 1.2), bob = Math.sin(t * 4.2 + (A.o.back ? 1 : 0)) * .008, jy = A.joy ? Math.abs(Math.sin(t * 8)) * .14 : 0, py = .49 + bob + jy - (A.sw < .3 ? .02 : 0), ln = A.joy ? 0 : .2 + A.lean, i, q; A.g.position.set(A.x, 0, A.z);
      A.hip.position.set(0, py, 0); A.torso.position.set(0, py + .05, 0); A.hip.rotation.y = A.twist * .8; ln += A.reach * .55; A.torso.rotation.set(ln, A.joy ? 0 : A.twist, 0, 'YXZ'); a5.set(0, .4, 0).applyEuler(A.torso.rotation).add(A.torso.position); a4.set(a5.x, a5.y + .06, a5.z + .01); seg(A.neck, a4, a5); A.head.position.set(a5.x, a5.y + .19, a5.z + .03); A.head.rotation.set(A.joy ? -.15 : .1, clamp(-.22 + (A.gaze || 0), -.7, .5), 0);
      for (i = 0; i < 2; i++) { q = i ? 1 : -1; a1.set(q * .15, .325, 0).applyEuler(A.torso.rotation).add(A.torso.position); if (A.joy) { a3.set(q * .3, a1.y + .33, .06); } else if (i === 0) a3.copy(A.hand); else a3.set(.24, py + .3, .34); A.fa[i].scale.y = A.ua[i].scale.y = 1; var sc = 1; if (i === 0 && A.reach > .05) { sc = clamp(v1.subVectors(a3, a1).length() / .365, 1, 1.45); A.fa[0].scale.y = A.ua[0].scale.y = sc; } ik(a1, a3, .19 * sc, .18 * sc, q * .7, -.7, -.35, a2); seg(A.ua[i], a1, a2); seg(A.fa[i], a2, a3); A.hd[i].position.copy(a3); if (i === 0) { A.pad.position.copy(a3); Y3.copy(A.joy ? UP : A.bd).normalize(); Z3.set(A.joy ? 0 : A.nx, A.joy ? 0 : A.face || 0, 1).normalize(); X3.crossVectors(Y3, Z3).normalize(); Z3.crossVectors(X3, Y3); M4.makeBasis(X3, Y3, Z3); A.pad.quaternion.setFromRotationMatrix(M4); }
        var w = Math.sin(A.ph + (i ? PI : 0)), up2 = Math.max(0, w) * .09 * mv; var fy = A.joy ? 0 : YAW * .85, fc = Math.cos(fy), fs = Math.sin(fy), fw = q * (A.joy ? .125 : .21), hw = q * .068; a1.set(hw * fc, py - .03, -hw * fs); a3.set(fw * fc + w * .05 * mv, .075 + up2 + jy, -fw * fs + (i ? A.reach * .16 : -.02));  ik(a1, a3, .25, .24, q * .25 - .35, 0, 1, a2); seg(A.th[i], a1, a2); seg(A.sh[i], a2, a3); A.ft[i].position.set(a3.x, a3.y - .03, a3.z); A.ft[i].rotation.set(up2 * 3, (A.joy ? 0 : YAW * .7) + q * .2, 0); }
      A.shd.position.x = 0;
    }
    var P1 = null, P2 = null;
    /* 휘두르기. c: 공을 맞히는 자리(선수 기준). kind 0 톡 1 강타 2 커트 */
    function armOf(A, dt, c, pre, load) {
      var back = c.x > .1, bx = back ? .85 : c.x > -.2 ? -.45 : -.85, k = 1 - Math.exp(-dt * 26), h = a1, d = a2, e = A.sw; d.set(bx, back ? .5 : .62, .12);
      h.set(c.x, c.y, c.z).addScaledVector(d.normalize(), -.16);
      if (e < .34) { var s = Math.min(1, e / .2), f = Math.sin(s * PI / 2); if (A.kind === 2 || A.kind === 4) { var dp = A.kind === 4 ? 1.5 : 1; h.y += -.36 * f * dp; h.z += .16 * f; A.face = .85; A.nx = lerp(A.nx, .25, k); } else { h.x += (back ? -.3 : .34) * f * (A.kind ? 1.3 : 1); h.y += (A.kind ? .1 : .2) * f; h.z += .2 * f; A.face = -.35; A.nx = lerp(A.nx, back ? -.35 : .35, k); } A.lean = lerp(A.lean, A.kind === 1 ? .22 : .08, k); A.twist = lerp(A.twist, back ? -.35 - .35 * f : lerp(-.6, .15, f), k); if (e < .05) { A.hand.copy(h); A.bd.copy(d); return; } }
      else if (pre) { if (load >= 2) { h.y += .24 + (load - 2) * .2; h.z -= .1 + (load - 2) * .1; h.x += back ? .05 : -.08; A.face = .6; } else { h.x += back ? .1 : -.1; h.y -= .1 + load * .04; h.z -= .3 + load * .14; A.face = -.25; } A.nx = lerp(A.nx, back ? -.5 : .6, k); A.lean = lerp(A.lean, .06, k); A.twist = lerp(A.twist, back ? .1 : -.9 - Math.min(1, load) * .25, k); }
      else { h.set(-.27, .74, .3); d.set(-.5, .62, .5).normalize(); A.face = -.5; A.nx = lerp(A.nx, .95, k); A.lean = lerp(A.lean, .05, k); A.twist = lerp(A.twist, YAW, k); }
      A.hand.lerp(h, k); A.bd.lerp(d, k);
    }

    /* ================= 공·표시 ================= */
    var bm = new T.Mesh(new T.SphereGeometry(BR * 1.45, 14, 10), new T.MeshBasicMaterial({ color: 0xffa21a, fog: false })), bs = blob(.075); bs.rotation.x = -PI / 2; var tn = 12, tl = new T.InstancedMesh(new T.SphereGeometry(BR * 1.3, 8, 6), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .42, depthWrite: false, fog: false }), tn), tp = []; tl.frustumCulled = false; for (var ti = 0; ti < tn; ti++) tp.push(new T.Vector3());
    var rg = new T.Mesh(new T.RingGeometry(.1, .135, 32), new T.MeshBasicMaterial({ color: 0xffe14a, transparent: true, opacity: .95, depthWrite: false, fog: false })); rg.rotation.x = -PI / 2; var cue = new T.Mesh(new T.RingGeometry(.86, 1, 36), new T.MeshBasicMaterial({ color: 0xffe14a, transparent: true, opacity: .9, depthTest: false, depthWrite: false, side: T.DoubleSide, fog: false })), pop = new T.Mesh(new T.RingGeometry(.7, 1, 24), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthTest: false, depthWrite: false, side: T.DoubleSide, fog: false })); cue.renderOrder = pop.renderOrder = 5; grp.add(bm, bs, tl, rg, cue, pop); var popT = 9, popR = .2;
    var dial = document.createElement('div'); dial.id = 'pgd'; document.body.appendChild(dial); var tip = document.createElement('div'); tip.id = 'pgt'; tip.innerHTML = '<b>공이 오는 쪽</b>을 눌러요 · 톡 <b>받아치기</b> · 꾹 눌렀다 떼면 <b>강타</b> · 톡톡 <b>커트</b> · 톡톡톡 <b>강력 커트</b> · 톡 하고 꾹 <b>수비수 커트</b> · 튀자마자 톡 <b>따닥</b>'; document.body.appendChild(tip);

    /* ================= 누르고 떼기 ================= */
    var clock = 0, hold = null, taps = [], pend = null, LONG = .3;   // hold {id,t,x} · pend {n,dur,lane,dt} 마지막에 뗀 기록
    function laneAt(x) { var f = x / innerWidth, m = G.lv() < 3 ? .07 : .03; return { k: f < 1 / 3 ? -1 : f > 2 / 3 ? 1 : 0, ok: function (l) { return l < 0 ? f < 1 / 3 + m : l > 0 ? f > 2 / 3 - m : f > 1 / 3 - m && f < 2 / 3 + m; } }; }
    function press(id, x, y) { var n = 0, t = clock, t0 = !up1 || last === 0 && clock - up1.t < .3 ? -9 : up1.t + .3; for (var i = taps.length - 1; i >= 0 && t - taps[i] < .5 && taps[i] > t0; i--) { n++; t = taps[i]; } hold = { id: id, t: clock, x: x, n: n }; pend = null; dial.style.setProperty('--c', n ? '#a45cff' : '#ff6a2a'); dial.style.setProperty('--p', 0); dial.style.left = x + 'px'; dial.style.top = y + 'px'; dial.className = 'on'; }
    function release(id, x) {
      if (!hold || hold.id !== id) return; var dur = clock - hold.t, n = hold.n + 1; hold = null; dial.className = ''; var ln = laneAt(x);
      if (st === 'serve') { if (srv === 0 && wt <= 0 && toss < 0) toss = 0; return; } if (st !== 'play') return; if (dur < LONG) taps.push(clock); if (taps.length > 6) taps.shift(); if (last === 0 && bn === 0 && up1 && n > up1.n && n > 1 && dur < LONG && clock - up1.t < .3 && B.v < -.1) { P1.sw = 0; P1.kind = 2; cutBall(n > 2, up1.q, 1); up1.n = n; return; } if (last !== 1 || !pm) return;
      var db = (pm.bt - (pm.t - tc)) / ts(), near = Math.abs(db) <= .13; pend = { n: n, dur: dur, lane: ln, dt: tc / ts(), db: db, near: near, at: clock }; if (!near && pend.dt <= .03) strike();
    }
    function mineEv(e) { return G.on && !X.busy() && e.target === X.cv; }
    addEventListener('pointerdown', function (e) { if (!mineEv(e)) return; e.stopPropagation(); e.preventDefault(); X.audio(); if (e.button > 0) return; press(e.pointerId, e.clientX, e.clientY); }, true);
    addEventListener('pointerup', function (e) { if (G.on && hold && hold.id === e.pointerId) { e.stopPropagation(); release(e.pointerId, e.clientX); } }, true);
    addEventListener('pointercancel', function (e) { if (hold && hold.id === e.pointerId) { hold = null; dial.className = ''; } }, true);
    ['pointermove', 'mousedown'].forEach(function (n) { addEventListener(n, function (e) { if (mineEv(e)) e.stopPropagation(); }, true); });
    var KL = { ArrowLeft: 1 / 6, KeyA: 1 / 6, ArrowDown: .5, ArrowUp: .5, KeyS: .5, KeyW: .5, Space: .5, ' ': .5, ArrowRight: 5 / 6, KeyD: 5 / 6 };
    addEventListener('keydown', function (e) { var c = X.KC(e); if (!G.on || X.busy() || KL[c] == null) return; e.stopPropagation(); e.preventDefault(); if (!e.repeat) { X.audio(); press(c, KL[c] * innerWidth, innerHeight * .72); } }, true);
    addEventListener('keyup', function (e) { var c = X.KC(e); if (G.on && hold && (hold.id === c || typeof hold.id === 'string' && KL[c] == null)) { e.stopPropagation(); release(hold.id, hold.x); } }, true); addEventListener('blur', function () { hold = null; dial.className = ''; });

    /* ================= 경기 ================= */
    var toss = -1, foeNear = false, to = 9, rl = 0, fl = 0, ou = .3, ot = 0, oz = 0, whiff = false, st = '', wt = 0, srv = 1, last = 0, bn = 0, serving = false, rally = 0, pm = null, po = null, tc = 9, lane = 0, acc = 0, kind = 0, shake = 0, seen = 0, contact = { x: -.42, y: .9, z: .36 }, con2 = { x: -.4, y: .9, z: .36 };
    G.lv = function () { return Math.min(10, S.win.pong || 0); };
    function ts() { return Math.min(1.16, .86 + G.lv() * .03); }
    function late() { return .19 - G.lv() * .006; }
    G.inRoom = function () { var r = tb.room; return Math.abs(me.y - tb.y) < 1 && me.x > r.x0 + .1 && me.x < r.x1 - .1 && me.z > Math.min(r.zn, r.zf) + .35 && me.z < Math.max(r.zn, r.zf); };
    function dress() { var g = X.girl(), n = X.name(); if (P1 && P1.o.name === n) return; if (P1) grp.remove(P1.g); P1 = athlete({ name: n, num: '1', girl: g, skin: 0xf7cfa8, pant: 0x20304f, hair: 0x2a1b13, c1: '#f0483e', c2: '#c22a2c', shirtHex: 0xf0483e }); if (!P2) P2 = athlete({ name: '친구', num: '7', girl: false, back: 1, skin: 0xf3c49a, pant: 0x1d2433, hair: 0x18110d, c1: '#2f7fe0', c2: '#1c54ac', shirtHex: 0x2f7fe0 }); }
    function toServe(t) { st = 'serve'; wt = t; toss = -1; foeNear = false; fl = 0; bn = 0; rally = 0; pm = po = null; pend = null; taps = []; hold = null; dial.className = ''; kind = 0; ot = 0; whiff = false; B.a = B.b = B.c = B.sp = B.top = 0; }
    function begin() { G.s = [0, 0]; srv = 1; toServe(1.6); paint(); }
    G.join = function () { G.on = true; G.out = false; build(); dress(); grp.visible = true; W.root.visible = false; W.sky.visible = false; X.P.only = []; document.body.classList.add('pong'); P1.x = P2.x = 0; P1.z = MP - .36; P2.z = OP + .36; if (X.joined) X.joined(); begin(); X.popup('탁구 시작! 먼저 ' + WIN + '점!', 2.2); };
    G.leave = function () { G.on = false; st = ''; hold = null; dial.className = ''; grp.visible = false; W.root.visible = true; W.sky.visible = true; X.P.only = null; document.body.classList.remove('pong'); };
    G.exit = function () { if (!G.on) return; G.leave(); G.out = true; var r = tb.room; me.x = r.nIn.x; me.z = r.nIn.z; me.y = tb.y; me.yaw = r.s > 0 ? PI : 0; me.pit = 0; };
    G.smash = function () { };
    function flash(r, c) { popT = 0; popR = r; pop.material.color.setHex(c); pop.position.set(-B.u, B.y, B.v); }
    function incoming() { pm = look(B, MP); tc = pm.t; lane = pm.u < -.24 ? -1 : pm.u > .24 ? 1 : 0; pend = null; }
    // 랠리가 이어지게: 상대는 웬만하면 받아 준다. 길어질수록, 아주 정확한 강타·강력 커트일수록 가끔 놓친다
    function plan(p) { po = look(B, OP); to = po.t; whiff = R() < p * (1 - G.lv() * .05) + Math.min(.12, Math.max(0, rally - 8) * .008); foeNear = !whiff && G.lv() > 0 && kind === 0 && R() < .14; ot = clamp(foeNear ? po.bu == null ? po.u : po.bu : po.u, -1.2, 1.2) + (whiff ? (po.u > ou ? -1 : 1) * (.5 + R() * .15) : 0); }
    function doServe() {
      B.y = TH + .3; if (srv === 0) { B.u = -P1.x + .3; B.v = MP + .1; } else { B.u = ou - .3; B.v = OP - .1; } last = srv; bn = 0; rally = 0; kind = 0; fl = 0; taps = []; var tu = srv ? (Math.floor(R() * 3) - 1) * .34 : (R() - .5) * .5; serving = serveAim(B, tu, srv ? -.8 : .85); st = 'play'; toss = -1; X.snd.paddle(); trail(); if (srv === 0) { P1.sw = 0; P1.kind = 0; contact.x = -.3; contact.y = TH + .3; contact.z = .4; plan(0); } else { P2.sw = 0; P2.kind = 0; con2.x = -.3; con2.y = TH + .3; con2.z = .4; incoming(); }
    }
    // 내 라켓에 맞는 순간. 1번 누르고 채운 게이지 = 강타, 톡 하고 2번째에 채운 게이지 = 수비수 커트
    var up1 = null;      // 첫 톡에 이미 맞았어도 곧바로 이어서 톡 하면 커트로 바뀐다
    function cutBall(big, q, quick) { kind = fl = big ? 3 : 2; B.top = big ? -1.4 : -.8; B.sp = big ? (R() < .5 ? -1 : 1) * .5 * q : 0; B.y = Math.max(B.y, TH + .07); aim(B, clamp((R() - .5) * 1, -.5, .5), big ? .66 : .78, big ? .64 : .58 * quick); X.snd.cut(); X.hit(big ? '강력 커트!!' : '커트!'); flash(big ? .5 : .3, big ? 0xc77bff : 0x7fe0ff); plan(big ? .06 + .16 * q : .03); }
    function strike() {
      var p = pend; pend = null; if (st !== 'play' || last !== 1 || bn !== 1) return; var e = p.near ? Math.abs(p.db) * .8 : Math.abs(p.dt - .02), long = p.dur >= LONG, k = long ? p.n > 1 ? 4 : 1 : p.n > 2 ? 3 : p.n > 1 ? 2 : 0; P1.kind = k === 3 ? 2 : k; P1.sw = 0;
      if (!p.near && p.db > .13) { miss('빨라요!'); return; } if (!p.lane.ok(lane)) { miss(lane < 0 ? '왼쪽!' : lane > 0 ? '오른쪽!' : '가운데!', p.lane.k); return; }
      var q = e < .11 ? 1 : e < .22 ? .6 : .3, pw = clamp((p.dur - LONG) / .5, 0, 1), tu; setCon(p.near); B.y = Math.max(B.y, TH + (p.near ? .07 : .1)); last = 0; bn = 0; serving = false; rally++; kind = fl = k; up1 = { t: clock, n: p.n, q: q };
      tu = clamp((p.near ? (R() - .5) * .9 : p.dt > .06 ? -lane * .4 : p.dt < -.04 ? lane * .4 : (R() - .5) * .9) + (R() - .5) * .2, -.54, .54); B.sp = 0; B.top = 0; var quick = p.near ? .84 : 1;
      if (k === 1) { B.top = .5; aim(B, tu, .95, lerp(.42, .3, pw * q) * (p.near ? 1.05 : 1)); X.snd.smash(); X.snd.paddle(); X.hit(p.near ? '따닥 강타!!' : q === 1 && pw > .5 ? '강력 스매싱!!' : '강타!'); shake = .3 + pw * .5 * q; flash(.5, 0xff5a2a); plan(.06 + .24 * pw * q); }
      else if (k === 4) { B.top = lerp(-1, -1.7, pw * q); aim(B, tu, .95, lerp(.66, .78, pw)); X.snd.cut(); X.hit(pw > .5 && q > .3 ? '수비수 커트!!' : '깎아치기!'); flash(.5, 0xa45cff); shake = .15; plan(.04 + .12 * pw * q); }
      else if (k >= 2) cutBall(k === 3, q, quick);
      else { B.top = .15; aim(B, tu, .75 + R() * .25, (q > .3 ? .54 : .62) * quick); X.snd.paddle(); if (p.near) X.hit('따닥!'); else if (q === 1) X.hit('딱!'); flash(.24, p.near ? 0x7fe0ff : q === 1 ? 0x7dff9a : 0xffffff); plan(p.near ? .02 : .005); }
      pm = null;
    }
    function setCon(nr) { contact.x = -B.u - P1.x; contact.y = clamp(B.y, .72, 1.25); contact.z = clamp(B.v - P1.z, .1, nr ? 1.1 : .5); }
    function miss(t, k) { X.hit(t); X.snd.whiff(); contact.y = .92; contact.z = .36; if (k != null) contact.x = k < 0 ? .3 : k > 0 ? -.46 : -.2; if (P1.kind === 1) P1.kind = 0; missed = 1; } var missed = 0;
    function hitFoe() {
      var l = G.lv(), got = kind, r = R(), tl2 = Math.floor(R() * 3) - 1, out = R() < .012, nr = foeNear; foeNear = false; fl = got !== 1 && l > 1 && r < .05 + l * .012 ? 1 : r > .8 ? 2 : 0; P2.sw = 0; P2.kind = fl; con2.x = B.u - ou; con2.y = clamp(B.y, .72, 1.2); con2.z = clamp(P2.z - B.v, .1, 1.1); last = 1; bn = 0; serving = false; rally++; kind = 0; B.y = Math.max(B.y, TH + .08); B.sp = 0; B.top = fl === 2 ? -.6 : fl ? .4 : .12;
      var t = Math.max(.42, .62 - l * .018) * (got >= 2 ? 1.08 : 1) * (fl === 2 ? 1.1 : fl === 1 ? .8 : 1) * (nr ? .88 : 1); aim(B, tl2 * .4 + (R() - .5) * .08, out ? -1.62 : -(.72 + R() * .2), t); if (!out) { for (var i = 0; i < 3; i++) { var p = look(B, MP), g = tl2 * .47 - p.u; if (Math.abs(g) < .05) break; B.a += g / Math.max(.3, p.t); } } if (fl === 2) X.snd.cut(); else X.snd.paddle(); incoming();
    }
    function point(w) {
      if (st !== 'play') return; if (w === 1 && last === 1 && bn === 1 && !missed) X.hit(pend || hold ? '늦었어요!' : '톡 눌러요!'); missed = 0; G.s[w]++; st = 'dead'; wt = 1.5; pm = null; pend = null; var n = G.s[0] + G.s[1]; if (n % 2 === 0) srv ^= 1; if (w === 0) { X.snd.ok(); X.snd.crowd(); happy = 1.4; P1.joy = 1; } else { X.snd.no(); P2.joy = 1; } paint(); X.popup(w === 0 ? (rally > 7 ? rally + '번 주고받고 득점!' : '득점!') : '아깝다!', 1.3);
      if (G.s[w] < WIN) return; st = 'end'; wt = 4.6; if (w === 0) { var up = (S.win.pong || 0) < 10; S.win.pong = (S.win.pong || 0) + 1; X.save(); X.snd.yay(); happy = 4.4; X.popup(up ? '이겼다! 친구가 조금 더 세져요!' : '이겼다! 탁구 챔피언!', 4.2); } else X.popup('아깝다! 한 판 더!', 4.2);
    }
    function tick() {
      var pv = B.v; fly(B); if (last === 1) tc -= H; else to -= H;
      if ((pv < 0) !== (B.v < 0) && B.y < TH + NET && B.y > TH - .02 && Math.abs(B.u) < HW + .12) { B.v = pv < 0 ? -.03 : .03; B.b *= -.12; B.a *= .3; B.c *= .3; X.snd.net(); }
      if (B.c < 0 && B.y <= TH + BR && B.y > TH - .06 && onTable(B)) { var side = B.v < 0 ? 0 : 1; hop(B); X.snd.table(); if (st !== 'play') return; if (side === last) { if (serving && bn === 0) serving = false; else point(1 - last); } else if (++bn > 1) point(last); }
      if (st === 'play') {
        if (last === 1 && bn === 1) { var d = tc / ts(); if (pend && !hold && (pend.near ? pend.dur >= LONG || clock - pend.at >= .07 : d <= .03)) strike(); else if (d < -late() && st === 'play' && last === 1) point(1); }
        else if (last === 0 && bn === 1 && B.b > 0 && (foeNear && B.y > TH + .06 || B.v >= OP || to <= .05)) { if (!whiff) hitFoe(); else { if (P2.sw > .4) { P2.sw = 0; P2.kind = 0; con2.x = B.u - ou > 0 ? .3 : -.45; con2.y = .9; con2.z = .36; } if (B.v > OP + .25) point(0); } }
        if (st === 'play' && (B.y < .05 || Math.abs(B.v) > 3.4 || Math.abs(B.u) > 2.6)) point(bn ? last : 1 - last);
      }
      if (B.y < BR) { B.y = BR; B.c = Math.abs(B.c) * .7; B.a *= .8; B.b *= .8; } if (Math.abs(B.v) > 5) { B.b *= -.4; B.v = clamp(B.v, -5, 5); } if (Math.abs(B.u) > 3.8) { B.a *= -.4; B.u = clamp(B.u, -3.8, 3.8); }
    }
    function trail() { for (var i = 0; i < tn; i++) tp[i].set(-B.u, B.y, B.v); }

    var cam = X.cam; G.camera = function () {
      var a = cam.aspect, wide = clamp((a - .55) / .9, 0, 1), f = lerp(56, 43, wide), v = lerp(-6.1, -5.05, wide), y = lerp(3.05, 2.62, wide), sx = shake > 0 ? Math.sin(clock * 75) * .035 * shake : 0; if (Math.abs(cam.fov - f) > .01) { cam.fov = f; cam.updateProjectionMatrix(); }
      cam.position.set(tb.x + P1.x * .22 + sx, tb.y + y + sx * .7, tb.z + v); cam.rotation.set(-Math.atan2(y - lerp(.92, .7, wide), .35 - v), PI - P1.x * .03, 0); };

    G.step = function (dt, busy) {
      var near = Math.abs(me.y - tb.y) < 1.5 && Math.abs(me.x - tb.x) < 22; if (!near && !G.on) { G.out = false; return; }
      var ins = G.inRoom(); if (G.out && !ins) G.out = false; if (!G.on) { if (ins && !G.out && !busy && X.free()) G.join(); return; } if (!ins) { G.leave(); return; } if (busy) { hold = null; dial.className = ''; return; }
      clock += dt; shake = Math.max(0, shake - dt * 2.2); if (hold) { var hp = clamp((clock - hold.t - LONG * .5) / (LONG * .5 + .55), 0, 1); dial.style.setProperty('--p', hp); } P1.sw += dt; P2.sw += dt;
      if (st === 'serve') { wt -= dt; P1.joy = P2.joy = 0; if (srv === 1 && wt <= 0 && toss < 0) toss = 0; if (toss >= 0) { toss += dt; if (toss >= .46) doServe(); } else if (srv === 0 && wt <= 0 && !seen) { seen = 1; X.popup('서브! 화면을 톡!', 2.5); } }
      else if (st !== 'play') { wt -= dt; if (wt <= 0) { P1.joy = P2.joy = 0; if (st === 'end') { seen = 0; if (X.ended()) { G.exit(); return; } begin(); } else toServe(srv ? 1 : .5); } }
      if (st !== 'serve') { acc += dt * ts(); while (acc >= H) { acc -= H; tick(); if (st === 'serve') break; } }
      // 몸은 저절로 공을 따라간다
      var want = .32, fz = MP - .36, spd = 2.9 + G.lv() * .12, nr = st === 'play' && last === 1 && pend && pend.near || P1.sw < .22 && contact.z > .55; P1.reach = lerp(P1.reach, nr ? 1 : 0, Math.min(1, dt * (nr ? 34 : 9))); if (st === 'play' && last === 1 && pm) want = lane < 0 ? -(pm.u + .17) : -(pm.u - .42); var d = clamp(want - P1.x, -spd * dt, spd * dt); P1.x += d; P1.spd = lerp(P1.spd, Math.abs(d) / dt, Math.min(1, dt * 14)); P1.z = fz + P1.reach * .3; P1.gaze = clamp(-B.u - P1.x, -1, 1) * .5;
      var g = st === 'play' && last === 0 && po ? ot + .36 : .32, os = Math.max(2 + G.lv() * .1, last === 0 && st === 'play' && !whiff ? Math.abs(g - ou) / Math.max(.05, to / ts() - .12) : 0), n2 = st === 'play' && last === 0 && po && (foeNear && B.v > -.2 || po.v < OP - .35) || P2.sw < .22 && con2.z > .55; P2.reach = lerp(P2.reach, n2 ? 1 : 0, Math.min(1, dt * 14)); d = clamp(g - ou, -os * dt, os * dt); ou += d; P2.x = -ou; P2.spd = lerp(P2.spd, Math.abs(d) / dt, Math.min(1, dt * 14)); P2.gaze = clamp(B.u - ou, -1, 1) * .5; oz = lerp(oz, st === 'play' && last === 0 && po && po.v < OP - .1 ? po.v - OP : 0, Math.min(1, dt * 5)); P2.z = OP + .36 + Math.max(-.16, oz) - P2.reach * .22;
      if (P1.sw > .36 && pm) { contact.x = -pm.u - P1.x; contact.y = clamp(pm.y, .78, 1.15); contact.z = .36; if (pend && pend.near) { contact.x = -B.u - P1.x; contact.y = .86; contact.z = clamp(pm.bv - P1.z, .3, 1.1); } } if (P2.sw > .36 && po) { con2.x = po.u - ou; con2.y = clamp(po.y, .78, 1.15); con2.z = .36; }
      var ld = hold ? clamp((clock - hold.t) / .8, 0, 1) : 0; armOf(P1, dt, contact, !!hold || !!pend || st === 'play' && last === 1 && tc < .35, hold && hold.n || pend && pend.n > 1 ? 2 + ld : ld); armOf(P2, dt, con2, st === 'play' && last === 0 && B.v > 0, 0); 
      P1.rub.emissive.setHex(hold && hold.n ? 0x9a3cff : 0xff6a00); P1.rub.emissiveIntensity = hold ? ld * 1.1 : 0; pose(P1, dt, clock); pose(P2, dt, clock + 2);
      if (st === 'serve') { var up = toss < 0 ? 0 : Math.sin(Math.min(1, toss / .52) * PI) * .42; B.y = TH + .16 + up; if (srv === 0) { B.u = -P1.x + (toss < 0 ? -.2 : .1); B.v = P1.z + .4; } else { B.u = ou - (toss < 0 ? -.2 : .1); B.v = P2.z - .4; } trail(); }
      // 공과 표시
      bm.position.set(-B.u, B.y, B.v); var ot2 = onTable(B) && B.y > TH; bs.position.set(-B.u, ot2 ? TH + .004 : .014, B.v); bs.scale.setScalar(clamp(1.5 - (B.y - (ot2 ? TH : 0)) * .9, .55, 1.5)); for (var i = tn - 1; i > 0; i--) tp[i].lerp(tp[i - 1], .62); tp[0].set(-B.u, B.y, B.v); qt.identity(); var fat = fl ? 1.7 : 1; for (i = 0; i < tn; i++) { v2.setScalar(st === 'play' ? fat * (1 - i / tn) : .001); M4.compose(tp[i], qt, v2); tl.setMatrixAt(i, M4); } tl.instanceMatrix.needsUpdate = true; tl.material.color.setHex([0xffffff, 0xff6a2a, 0x7fe0ff, 0xc77bff, 0xa45cff][fl]);
      var show = st === 'play' && last === 1 && pm && pm.n > 0, dr = tc / ts(); rg.visible = !!(show && bn === 0 && G.lv() < 8); if (rg.visible) { rg.position.set(-pm.bu, TH + .007, pm.bv); var rb = (pm.bt - (pm.t - tc)) / ts(); rg.scale.setScalar(1 + clamp(rb, 0, .6) * .9); rg.material.color.setHex(rb < .13 ? 0x7fe0ff : 0xffe14a); } cue.visible = !!(show && G.lv() < 7 && dr > -.12 && dr < 1.1); if (cue.visible) { cue.position.set(-pm.u, pm.y, MP); cue.quaternion.copy(cam.quaternion); cue.scale.setScalar(.075 + Math.max(0, dr) * .42); var gn = Math.abs(dr - .02) < .12; cue.material.color.setHex(gn ? 0x4dff7a : 0xffe14a); cue.material.opacity = gn ? 1 : .75; }
      popT += dt; pop.visible = popT < .28; if (pop.visible) { pop.quaternion.copy(cam.quaternion); pop.scale.setScalar(.04 + popR * popT / .28); pop.material.opacity = 1 - popT / .28; }
      happy = Math.max(0, happy - dt); wt0 += dt; if (wt0 > .05 && (happy > 0 || wt0 < 9 && G.w1)) { wt0 = 0; wave(clock, Math.min(1, happy)); G.w1 = happy > 0; }
      me.x = tb.x; me.z = wz(-2.3); me.y = tb.y; me.yaw = 0; me.pit = 0; me.spd = 0;
    };
    G.label = function () { return '치기'; }; G.score = function () { return '나 ' + G.s[0] + ' : ' + G.s[1] + ' 친구 · 랠리 ' + rally; };
    G.dbg = { B: B, press: press, release: release, get st() { return st; }, get db() { return pm ? (pm.bt - (pm.t - tc)) / ts() : 9; }, P1: function () { return P1; }, get srv() { return srv; }, get wt() { return wt; }, get last() { return last; }, get lane() { return lane; }, get dt() { return tc / ts(); }, get rally() { return rally; }, get kind() { return kind; }, get hold() { return hold; }, get pm() { return pm; }, get bn() { return bn; } };
    return G;
  };
})();
