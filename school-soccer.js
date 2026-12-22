/* 양지초등학교 게임 · 축구 (8대 8, 전·후반 5분씩)
 * 빨간 조끼 = 우리 팀(북쪽 z- 로 공격), 파란 조끼 = 상대, 노란 조끼 = 골키퍼 두 명
 * 시점: 0 1인칭 / 1 경기장(3인칭 중계) / 2 관중석(3인칭)
 * 조작: 슛(꾹 누르면 세게) · 숏패스 · 롱패스(꾹 누르면 멀리) / 수비할 때 태클 · 압박 · 선수 바꾸기
 * 인공지능: 비기너 — 느린 판단, 넉넉한 거리, 큰 패스·슛 오차 (아래 LV 에서 조절) */
(function () {
  'use strict';
  window.Soccer = function (X) {
    var T = X.T, W = X.W, P = X.P, me = X.me, snd = X.snd, R = Math.random, p, LEN, G = 9.8, ROLL = 2.1, HALF = 300;
    var SLOW = .78;      // 나를 뺀 아이들의 빠르기 (1 = 나와 비슷)
    var LV = { spd: .95, think: .45, passErr: .06, shotErr: .05, steal: 1.15, cut: .3, react: .25, save: .9, wait: 1.1, pack: 0, gk: 2.7, dive: 4.8, arm: 1.15, grab: 5, mate: { spd: .97, think: .5, passErr: .045, shotErr: .05 } };
    // 난이도: 상대 팀의 판단·정확도·골키퍼 (빠르기는 따로 조절)
    var LEVEL = [{}, { spd: 1.13, think: .3, passErr: .042, shotErr: .036, steal: 2.2, cut: .5, react: .17, save: .95, wait: .4, pack: 1, gk: 3.4, dive: 6, arm: 1.35, grab: 10 }, { spd: 1.3, think: .18, passErr: .024, shotErr: .024, steal: 3.6, cut: .75, react: .08, save: .985, wait: 0, pack: 2, gk: 4.2, dive: 7.2, arm: 1.55, grab: 20 }], FS = [.62, .78, .9, 1, 1.12], MS = [.85, 1, 1.15, 1.3];
    for (var q0 in LEVEL[1]) LEVEL[0][q0] = LV[q0];
    var F = { all: 0, mySpd: 1, on: false, view: 0, s: [0, 0], half: 1, t: HALF, st: 'kick', w: 1, own: null, last: null, ch: null, chg: 0, buf: null, press: 0, call: 0, camYaw: 0, freeze: false, sp: null, shots: 0 };
    var B = { x: 47, y: .11, z: -5, vx: 0, vy: 0, vz: 0, cv: 0, to: null }, team = [], fans = [], ctl = null, camP = new T.Vector3(), camL = new T.Vector3(), camInit = false, tmp = new T.Vector3();
    var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; }, hyp = Math.hypot, gs = function () { return (R() + R() + R() - 1.5) * .8; };
    var dirOf = function (t) { return t ? 1 : -1; }, ownZ = function (t) { return t ? p.z0 : p.z1; }, goalZ = function (t) { return t ? p.z1 : p.z0; };
    var SLOT = [[0, .02], [-10, .2], [0, .16], [10, .2], [-13, .44], [0, .4], [13, .44], [0, .64]];
    function angd(a, b) { return Math.atan2(Math.sin(a - b), Math.cos(a - b)); }
    function near(d) { return hyp(me.x - B.x, me.z - B.z) < (d || 40) || F.view; }

    /* ---------- 만들기 ---------- */
    var cone, tcone, bsh, radar, rg, foot;
    F.init = function () {
      p = W.pitch; LEN = p.z1 - p.z0; var i, a;
      for (i = 0; i < 16; i++) { a = P.add(P.kid(R, 1.34 + R() * .16)); a.team = i < 8 ? 0 : 1; a.no = i % 8; a.gk = a.no === 0; a.skirt = 0; if (a.gk) a.glove = a.team ? 0xf6f6f6 : 0xff8a3c; a.vest = a.gk ? 0xffd21f : a.team ? 0x1f5fe0 : 0xe02a2a; a.shirt = a.gk ? 0x2f3b4a : 0xf2f3f0; a.pants = a.gk ? 0x2f3b4a : a.team ? 0x1b2c58 : 0x3a3f4a; a.run = 1; a.v0 = (4.55 + R() * .5) / .92; a.v = a.v0 * (a.team ? LV.spd : LV.mate.spd) * SLOW; a.vx = a.vz = 0; a.th = R(); a.nt = 0; a.stun = 0; team.push(a); }
      // 응원하는 아이들: 서쪽 스탠드 세 줄 + 동쪽 줄 + 골대 뒤
      var put = function (x, y, z, ry, sit, side) { var k = P.add(P.kid(R, 1.24 + R() * .26)); k.x = x; k.y = y; k.z = z; k.ry = ry; k.sit = sit; k.fan = 1; k.side = side; k.ry0 = ry; k.sit0 = sit; k.ft = R() * 6; if (R() < .55) k.shirt = side ? 0x3f7fd0 : 0xe4574c; fans.push(k); };
      for (i = 0; i < 18; i++) { var row = i % 3, zz = i < 9 ? 5.5 + i * 2.9 + R() : -29 + (i - 9) * 1.75 + R() * .6; put(16.05 + row * .8, [1.1, .75, .4][row], zz, Math.PI / 2, R() < .5 ? 1 : 0, i < 9 ? 1 : 0); }
      for (i = 0; i < 9; i++) put(p.x1 + 3.6 + R() * .8, 0, p.cz - 24 + i * 6 + R() * 1.5, -Math.PI / 2, 0, i < 5 ? 0 : 1);
      for (i = 0; i < 6; i++) put(p.cx + (i % 3 - 1) * 5.5 + 2 * R() + (i % 3 === 1 ? 0 : (i % 3 - 1) * 2), 0, i < 3 ? p.z0 - 4.6 : p.z1 + 4.4, i < 3 ? 0 : Math.PI, 0, i < 3 ? 0 : 1);
      var mk = function (c) { var m = new T.Mesh(new T.ConeGeometry(.2, .34, 4), new T.MeshBasicMaterial({ color: c })); m.rotation.x = Math.PI; m.visible = false; X.scene.add(m); return m; }; cone = mk(0xffe14d); tcone = mk(0x7fe3ff); tcone.scale.setScalar(.75);
      bsh = new T.Mesh(new T.CircleGeometry(.15, 14), new T.MeshBasicMaterial({ color: 0, transparent: true, opacity: .35, depthWrite: false })); bsh.rotation.x = -Math.PI / 2; X.scene.add(bsh);
      foot = new T.Group(); var shoe = new T.Mesh(new T.BoxGeometry(.11, .09, .27), new T.MeshLambertMaterial({ color: 0x20242c })), sock = new T.Mesh(new T.CylinderGeometry(.05, .06, .42, 8), new T.MeshLambertMaterial({ color: 0xe8e8e8 })); shoe.position.set(0, -.72, -.07); sock.position.y = -.48; foot.add(shoe, sock); foot.visible = false; X.cam.add(foot);
      radar = document.getElementById('radar'); rg = radar.getContext('2d'); netInit(); reset(0);
    };
    // 게임 옵션 적용 {all: 모두 조종, lv: 난이도, fs: 친구들 속도, ms: 내 속도}
    F.apply = function (o) { var l = LEVEL[o.lv] || LEVEL[0]; for (var k in l) LV[k] = l[k]; SLOW = FS[o.fs] || FS[1]; F.mySpd = MS[o.ms] || 1; team.forEach(function (a) { a.v = a.v0 * (a.team ? LV.spd : LV.mate.spd) * SLOW; }); var was = F.all; F.all = o.all ? 1 : 0; if (was && !F.all && ctl && ctl !== team[7] && !(F.sp && F.sp.taker === ctl)) setCtl(team[7]); };
    function sw() { return F.view > 0 && F.all; }      // 공을 따라 선수를 바꾸는가
    /* ---------- 골대 그물: 위는 짧고 아래는 길게 비스듬한 상자 모양. 공이 닿으면 그 자리부터 출렁인다 ---------- */
    var nets = [], NT = .95, NB = 1.8;      // 그물 깊이: 위 / 아래
    function depth(y) { return NT + (NB - NT) * Math.pow(1 - clamp(y / 2.3, 0, 1), 1.5); }
    function netInit() {
      var c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = 64; g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = 5; g.beginPath(); g.moveTo(16, 0); g.lineTo(48, 0); g.lineTo(64, 32); g.lineTo(48, 64); g.lineTo(16, 64); g.lineTo(0, 32); g.closePath(); g.moveTo(0, 32); g.lineTo(-8, 32); g.stroke();
      var t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; var mat = new T.MeshBasicMaterial({ map: t, transparent: true, opacity: .8, side: T.DoubleSide, depthWrite: false });
      [[p.z0, -1], [p.z1, 1]].forEach(function (e) {
        var P0 = [], UV = [], IX = [], N = [], C = 7.5, face = function (nu, nv, f, n, lu, lv) { var o = P0.length / 3, u, v; for (v = 0; v <= nv; v++) for (u = 0; u <= nu; u++) { var q = f(u / nu, v / nv); P0.push(q[0], q[1], q[2]); UV.push(u / nu * lu * C, v / nv * lv * C); N.push(n[0], n[1], n[2], (u === 0 || u === nu || v === 0 || v === nv) ? 0 : 1); } for (v = 0; v < nv; v++) for (u = 0; u < nu; u++) { var k = o + v * (nu + 1) + u; IX.push(k, k + 1, k + nu + 1, k + 1, k + nu + 2, k + nu + 1); } };
        var sag = function (u) { return Math.sin(u * Math.PI); };
        face(18, 9, function (u, v) { var y = v * 2.26; return [p.cx - 3 + u * 6, y, e[0] + e[1] * depth(y)]; }, [0, 0, e[1]], 6, 2.4);
        face(18, 4, function (u, v) { return [p.cx - 3 + u * 6, 2.3 - sag(u) * sag(v) * .07 - v * .04, e[0] + e[1] * v * NT]; }, [0, 1, 0], 6, 1);
        [-3, 3].forEach(function (x) { face(6, 9, function (u, v) { var y = v * 2.28; return [p.cx + x + Math.sign(x) * sag(u) * sag(v) * .05, y, e[0] + e[1] * u * depth(y)]; }, [Math.sign(x), 0, 0], 1.6, 2.4); });
        var G2 = new T.BufferGeometry(), at = new T.Float32BufferAttribute(P0.slice(), 3); at.setUsage(T.DynamicDrawUsage); G2.setAttribute('position', at); G2.setAttribute('uv', new T.Float32BufferAttribute(UV, 2)); G2.setIndex(IX); var m = new T.Mesh(G2, mat); m.frustumCulled = false; X.scene.add(m); nets.push({ m: m, p: P0, n: N, at: at, t: 9, x: 0, y: 1, z: 0, f: 0 });
      });
    }
    function netHit(i, v) { var n = nets[i]; if (!n || v < 1.2 || n.t < .12) return; n.t = 0; n.x = B.x; n.y = B.y; n.z = B.z; n.f = Math.min(.62, .07 + v * .028); if (F.on) snd.net(); }
    function stepNet(dt) { nets.forEach(function (n) { if (n.t > 2.2) return; n.t += dt; var end = n.t > 2.2, a = n.at.array, w = end ? 0 : n.f * Math.exp(-n.t * 2.3), i, k; for (i = 0, k = 0; i < n.p.length; i += 3, k += 4) { if (!n.n[k + 3]) continue; var dx = n.p[i] - n.x, dy = n.p[i + 1] - n.y, dz = n.p[i + 2] - n.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz), s = w * Math.exp(-d * d * .55) * Math.cos(Math.max(0, n.t * 11 - d * 2.2)) + w * .18 * Math.sin(n.t * 13 - d * 3); a[i] = n.p[i] + n.n[k] * s; a[i + 1] = n.p[i + 1] + n.n[k + 1] * s; a[i + 2] = n.p[i + 2] + n.n[k + 2] * s; } n.at.needsUpdate = true; }); }
    /* ---------- 진형과 다시 시작 ---------- */
    function home(a) { var s = SLOT[a.no], d = dirOf(a.team), u = clamp((B.z - ownZ(a.team)) * d / LEN, 0, 1), poss = F.own ? F.own.team === a.team : F.last && F.last.team === a.team, dep = clamp(s[1] * .72 + u * .46 - .1 + (poss ? .08 : -.02), .07, .92), lat = s[0] * (poss ? 1.12 : .78) + (B.x - p.cx) * (poss ? .22 : .4); return [clamp(p.cx + lat, p.x0 + 1.5, p.x1 - 1.5), ownZ(a.team) + d * dep * LEN]; }
    function place(a, x, z, ry) { a.x = x; a.z = z; a.y = 0; a.vx = a.vz = 0; a.spd = 0; a.ry = ry; a.roll = a.slide = a.reach = 0; a.stun = 0; a.dive = null; a.cheer = 0; a.jump = 0; if (a === ctl) { me.x = x; me.z = z; me.yaw = ry; me.y = 0; } }
    function reset(t) {
      F.kt = t; F.st = 'kick'; F.w = 1.3; F.sp = null; F.own = null; F.last = null; F.freeze = true; stopCharge(); B.x = p.cx; B.z = p.cz; B.y = .11; B.vx = B.vy = B.vz = B.cv = 0; B.to = null;
      team.forEach(function (a) { var s = SLOT[a.no], d = dirOf(a.team); place(a, p.cx + s[0], ownZ(a.team) + d * clamp(s[1] * .78, .02, .44) * LEN, d > 0 ? 0 : Math.PI); });
      var k = team[t * 8 + 7]; if (F.on && t === 0) { setCtl(k); } place(k, p.cx, p.cz - dirOf(t) * .7, dirOf(t) > 0 ? 0 : Math.PI);
    }
    function setCtl(b) { if (ctl === b) return; if (ctl) { ctl.hide = false; ctl.vx = ctl.vz = 0; } ctl = b; if (b) { me.x = b.x; me.z = b.z; me.yaw = b.ry; me.y = 0; me.on = true; } }
    function nearest(t, x, z, no) { var b = null, d = 1e9; team.forEach(function (a) { if (a.team !== t || a.gk || a === no) return; var q = hyp(a.x - x, a.z - z); if (q < d) { d = q; b = a; } }); return b; }

    /* ---------- 차기 ---------- */
    function launch(a, vx, vy, vz, snap) { B.vx = vx; B.vy = vy; B.vz = vz; B.cv = 0; F.own = null; F.last = a; a.nt = .42; a.kick = 1; B.to = null; B.shot = false; if (near(45)) (snap || snd.kick)(); if (a === ctl) footT = 1; }
    var footT = 0;
    function passTo(a, to, long, err) {
      if (!long) { shortTo(a, to, err); return; }
      var dx = to.x - B.x, dz = to.z - B.z, d = hyp(dx, dz) || 1, tm = long ? .62 + d * .031 : d / 9; dx += (to.vx || 0) * tm * .65; dz += (to.vz || 0) * tm * .65; d = hyp(dx, dz) || 1; var an = Math.atan2(dx, dz) + gs() * err, v;
      if (long) { tm = .62 + d * .031; v = d / tm * 1.05; launch(a, Math.sin(an) * v, G * tm / 2, Math.cos(an) * v); }
      sent(a, to);
    }
    // 숏패스: 공이 닿을 때(발밑에 약 6m/초로) 받는 사람이 있을 자리를 되풀이해 구하고, 그 둘레에서 상대와 가장 먼 길을 고른다
    var VE = 6;
    function shortTo(a, to, err) {
      var kind = a.team === 0, best = null, bs = -99, px = to.x - B.x, pz = to.z - B.z, pl = hyp(px, pz) || 1; px /= pl; pz /= pl; [[0, 0], [1.4, 0], [-1.4, 0], [2.6, 0], [-2.6, 0], [0, 1.8], [1.6, 1.4], [-1.6, 1.4]].forEach(function (o, i) {
        if (i && !kind) return; var ox = -pz * o[0] + px * o[1], oz = px * o[0] + pz * o[1], x = to.x, z = to.z, k, d, v, t = 0; for (k = 0; k < 4; k++) { d = hyp(x - B.x, z - B.z); v = Math.sqrt(VE * VE + 2 * ROLL * d); t = (v - VE) / ROLL; x = clamp(to.x + (to.vx || 0) * t * .8 + ox, p.x0 + 1, p.x1 - 1); z = clamp(to.z + (to.vz || 0) * t * .8 + oz, p.z0 + 1, p.z1 - 1); }
        var g = { x: x, z: z }, s = Math.min(3, lane(B, g, 1 - a.team)) * 1.1 - hyp(ox, oz) * .22, op = nearest(1 - a.team, x, z); if (op) s += Math.min(3, hyp(op.x - x, op.z - z)) * .35; if (s > bs) { bs = s; best = { x: x, z: z, v: v }; }
      });
      var an = Math.atan2(best.x - B.x, best.z - B.z) + gs() * err, v2 = clamp(best.v, 7, 18) * (1 + gs() * err); launch(a, Math.sin(an) * v2, .2, Math.cos(an) * v2); sent(a, to);
    }
    function sent(a, to) {
      B.to = to; if (a.team === 0 && F.on && sw() && !to.gk) setCtl(to); if (F.on && a === ctl && R() < .3) X.say(nearest(0, B.x, B.z, ctl) || a, '우리 편', '나이스 패스!', 1.4);
    }
    // ax: 골대에서 노리는 x, c: 세기 0~1
    function shoot(a, ax, c, err, cv) {
      var gz = goalZ(a.team), dz = gz - B.z, d = hyp(ax - B.x, dz), v = 14.5 + 9.5 * c, h = c < .84 ? .25 + c * 2.05 : 2 + (c - .84) * 7, t = d / v; ax += gs() * err * d; h = Math.max(.12, h + gs() * err * d * .55); var dx = ax - B.x; d = hyp(dx, dz); t = d / v * 1.03;
      launch(a, dx / t, (h - B.y) / t + G * t / 2, dz / t); B.shot = true; if (cv) { B.cv = cv * 5; B.vx -= .5 * B.cv * t; } F.shots = (F.shots || 0) + 1; F.lastShot = [a.team, Math.round(d)]; crowdT = Math.min(crowdT, 99);
    }
    /* ---------- 내가 누르는 단추 ---------- */
    function aimDir() { if (F.view) { var s = X.stick(); if (hyp(s.f, s.r) > .25) { var c = Math.cos(F.camYaw), n = Math.sin(F.camYaw), x = n * s.f - c * s.r, z = c * s.f + n * s.r, l = hyp(x, z); return [x / l, z / l]; } } return [Math.sin(me.yaw), Math.cos(me.yaw)]; }
    function mateIn(d, want) { var b = null, bs = -9; team.forEach(function (a) { if (a.team || a === ctl || a.gk) return; var dx = a.x - me.x, dz = a.z - me.z, l = hyp(dx, dz); if (l < 2.5) return; var c = (dx * d[0] + dz * d[1]) / l; if (c < .45) return; var s = c * 2.6 - (want == null ? Math.abs(l - 11) / 26 : Math.abs(l - want) / 16) + Math.min(3, lane(B, a, 1)) * .3; if (s > bs) { bs = s; b = a; } }); return b; }
    function lane(o, to, t) { var m = 4, dx = to.x - o.x, dz = to.z - o.z, L = dx * dx + dz * dz || 1; team.forEach(function (q) { if (q.team !== t) return; var k = clamp(((q.x - o.x) * dx + (q.z - o.z) * dz) / L, 0, 1), d = hyp(o.x + dx * k - q.x, o.z + dz * k - q.z); if (k > .08 && d < m) m = d; }); return m; }
    function act(k, c) {
      var d = aimDir(), to; if (F.sp && F.sp.taker === ctl) { if (F.sp.ready) takeSp(k, c, d); return; } if (F.own !== ctl) { F.buf = { k: k, c: c, t: 1.1 }; return; }
      if (k === 'shot') { /* 슛은 어디를 보고 있어도 언제나 상대 골대로. 보는 쪽(미는 쪽)으로 골대 안의 왼쪽·오른쪽만 고른다 */ var gz = p.z0, dz = gz - B.z, m = p.gw - .45, sd = d[1] < -.12 ? B.x + d[0] / d[1] * dz : p.cx + d[0] * m, ax = clamp(sd, p.cx - m, p.cx + m), s = X.stick(); shoot(ctl, ax, c, .022 + c * .03, F.view ? 0 : -s.r * .8); }
      else if (k === 'short') { to = mateIn(d); if (to) passTo(ctl, to, false, .012); else launch(ctl, d[0] * 10, .3, d[1] * 10); }
      else { var w = 15 + c * 27; to = mateIn(d, w); if (to && Math.abs(hyp(to.x - me.x, to.z - me.z) - w) < 14) passTo(ctl, to, true, .018); else { var tm = .62 + w * .031; launch(ctl, d[0] * w / tm, G * tm / 2, d[1] * w / tm); } }
    }
    function mine() { return F.own === ctl || (F.sp && F.sp.taker === ctl); }
    function theirs() { return F.own && F.own.team === 1; }
    F.labels = function () { if (theirs()) return ['태클', '압박', sw() ? '선수 바꾸기' : '롱패스']; if (F.own && F.own !== ctl && !sw()) return ['슛!', '패스 줘!', '길게 줘!']; return ['슛!', '숏패스', '롱패스']; };
    F.down = function (b) {
      if (!ctl || F.st === 'end' || F.st === 'half') return;
      if (theirs()) { if (b === 'A') tackle(); else if (b === 'B') { F.press = 2.6; } else if (sw()) { var n = nearest(0, B.x, B.z, ctl); if (n) setCtl(n); } return; }
      if (F.own && F.own !== ctl && !sw() && b !== 'A') { F.call = b === 'B' ? 1 : 2; if (X.meCall) X.meCall(); return; }
      if (b === 'B') { act('short', .4); return; } F.ch = b === 'A' ? 'shot' : 'long'; F.chg = 0;
    };
    F.up = function (b) { if (!ctl) return; var k = b === 'A' ? 'shot' : 'long'; if (F.ch !== k) return; var c = F.chg; stopCharge(); act(k, clamp(c, .12, 1)); };
    function stopCharge() { F.ch = null; F.chg = 0; X.pow(null); }
    function tackle() { if (F.lg > 0 || F.lgc > 0) return; F.lg = .2; F.lgc = 1.7; F.hit = false; ctl.slide = .01; snd.jump(); }
    F.nextView = function () { F.view = (F.view + 1) % 3; if (X.viewed) X.viewed(); camInit = false; F.camYaw = F.view === 1 ? -Math.PI / 2 : Math.PI / 2; me.pit = -.12; if (ctl) ctl.hide = F.view === 0; if (sw() && F.own && F.own.team === 0 && !F.own.gk) setCtl(F.own); };

    /* ---------- 세트 플레이 ---------- */
    function dead(type, t, x, z) {
      F.own = null; F.st = 'dead'; B.to = null; stopCharge(); F.buf = null; var k = type === 'goal' ? team[t * 8] : nearest(t, x, z), human = false;
      if (F.on && t === 0 && type !== 'goal') { if (sw()) { setCtl(k); human = true; } else if (hyp(me.x - x, me.z - z) < 13) { k = ctl; human = true; } else if (k === ctl) human = true; }
      F.sp = { type: type, team: t, x: x, z: z, t: 0, taker: k, human: human, ready: false }; if (near(50)) snd.whistle1(); if (type === 'corner') cheer(t);
    }
    function takeSp(k, c, d) {
      var s = F.sp, a = s.taker, to; F.sp = null; F.st = 'play'; F.freeze = false; B.y = s.type === 'throw' ? 1.5 : .11; a.reach = 0; a.nt = .8;
      if (s.type === 'throw') { to = s.human && d ? mateIn(d, k === 'long' ? 16 : 7) : null; if (!to) { var bs = -9; team.forEach(function (q) { if (q.team !== s.team || q === a || q.gk) return; var l = hyp(q.x - s.x, q.z - s.z); if (l < 2 || l > 17) return; var v = lane(B, q, 1 - s.team) - Math.abs(l - 8) * .15; if (v > bs) { bs = v; to = q; } }); } if (!to) to = nearest(s.team, s.x, s.z, a); var dx = to.x - B.x, dz = to.z - B.z, l = Math.min(17, hyp(dx, dz)), t = .5 + l * .035, an = Math.atan2(dx, dz); launch(a, Math.sin(an) * l / t, -1.2 / t + G * t / 2, Math.cos(an) * l / t, function () { }); a.kick = 0; B.to = to; if (F.on && sw() && s.team === 0) setCtl(to); }
      else if (s.type === 'corner') { if (s.human && k === 'short') { to = mateIn(d) || nearest(0, s.x, s.z, a); passTo(a, to, false, .02); } else { var gz = goalZ(s.team), tx = p.cx + (s.x < p.cx ? -1 : 1) * (1.5 - (s.human ? c || .5 : R()) * 7), tz = gz - dirOf(s.team) * (4.5 + R() * 3), dd = hyp(tx - B.x, tz - B.z), tt = .75 + dd * .03; launch(a, (tx - B.x) / tt, G * tt / 2 + .3, (tz - B.z) / tt); if (F.on && sw() && s.team === 0) { var n = nearest(0, tx, tz, a); if (n) setCtl(n); } } }
      else gkKick(a);
    }
    function gkKick(a) { var far = team.filter(function (q) { return q.team === a.team && !q.gk && q !== ctl; }), sh = far.filter(function (q) { return lane(B, q, 1 - a.team) > 2.6 && hyp(q.x - B.x, q.z - B.z) < 20; }); a.held = 0; if (sh.length && R() < .6) passTo(a, sh[Math.floor(R() * sh.length)], false, .03); else passTo(a, far[3 + Math.floor(R() * (far.length - 3))] || far[0], true, .07); }

    /* ---------- 인공지능 ---------- */
    function go(a, x, z, v) { var dx = x - a.x, dz = z - a.z, d = hyp(dx, dz); if (d < .12) { a.wx = a.wz = 0; return d; } v *= Math.min(1, d / .9 + .15); a.wx = dx / d * v; a.wz = dz / d * v; return d; }
    // 구르는 공을 어디서 만날까
    function meet(a) { var sp = hyp(B.vx, B.vz), i; if (sp < .6) return [B.x, B.z]; for (i = 1; i < 14; i++) { var t = i * .15, s = B.y > .4 ? sp * t : Math.max(0, sp * t - ROLL * t * t / 2), x = B.x + B.vx / sp * s, z = B.z + B.vz / sp * s; if (hyp(x - a.x, z - a.z) < a.v * t + .5) return [x, z]; } return [B.x + B.vx * 1.6, B.z + B.vz * 1.6]; }
    function brain(a, dt, chaser) {
      var t = a.team, d = dirOf(t), L = t ? LV : LV.mate, gz = goalZ(t), h, v = a.v; a.wx = a.wz = 0; if (a.stun > 0) { a.stun -= dt; return; } if (a.gk) { keeper(a, dt); return; }
      if (F.sp) { h = F.sp.type === 'corner' && a.no > 3 ? [p.cx + SLOT[a.no][0] * .45 + (a.no === 5 ? 2 : 0), goalZ(F.sp.team) - dirOf(F.sp.team) * (F.sp.team === t ? 5.5 + a.no % 3 * 1.6 : 4 + a.no % 3 * 1.5)] : home(a); if (F.sp.team !== t) { var q = hyp(h[0] - F.sp.x, h[1] - F.sp.z); if (q < 4.5) { h[0] += (p.cx - F.sp.x) * .15; h[1] -= d * 3; } } go(a, h[0], h[1], v); return; }
      if (F.own === a) { a.th -= dt; a.hold = (a.hold || 0) + dt; carry(a, dt, L, gz, d); return; } a.hold = 0;
      if (chaser) { if (F.own) { var o = F.own, near1 = hyp(a.x - B.x, a.z - B.z) < 2.6 && F.ownT > (t ? LV.wait : .8), wait = .7, ox = o.x + (p.cx - o.x) * .06, oz = o.z - d * wait; if (near1) { ox = B.x; oz = B.z; } go(a, ox, oz, v * (F.press > 0 && t === 0 ? 1.12 : 1)); } else { h = meet(a); go(a, h[0], h[1], v * 1.05); } return; }
      if (B.to === a && !F.own) { h = meet(a); go(a, h[0], h[1], v * (t ? 1.08 : 1.3)); return; }
      h = home(a); var poss = F.own && F.own.team === t;
      if (poss) { a.rt = (a.rt || 0) - dt; if (a.rt < 0) { a.rt = 1.5 + R() * 2.5; a.ro = (R() - .5) * 7; a.rd = a.no > 3 && R() < .5 ? 5 : 0; } h[0] += a.ro || 0; h[1] += d * (a.rd || 0); if (lane(F.own, a, 1 - t) < (t ? 1.2 : 2)) { if (t) h[0] += (a.x < p.cx ? -1 : 1) * 3; else { var e1 = lane(F.own, { x: a.x - 3.5, z: a.z }, 1), e2 = lane(F.own, { x: a.x + 3.5, z: a.z }, 1); h[0] = a.x + (e1 > e2 ? -3.5 : 3.5); } } var fs = t ? null : front(a, dt); if (fs) h = fs; }
      else { var m = null, md = 7; team.forEach(function (q) { if (q.team === t || q.gk) return; var g = hyp(q.x - h[0], q.z - h[1]); if (g < md) { md = g; m = q; } }); if (m) { var k = t ? .3 : .45; h[0] += (m.x - h[0]) * k; h[1] += (m.z - d * 2.2 - h[1]) * k; } }
      go(a, clamp(h[0], p.x0 + 1, p.x1 - 1), clamp(h[1], p.z0 + 2, p.z1 - 2), v * (hyp(h[0] - a.x, h[1] - a.z) > 5 ? .92 : .62));
    }
    // 우리 편이 공을 가지면 공격수 셋이 골대 앞에서 자리를 잡는다: 가까운 골대, 먼 골대, 골 지역 바깥. 수비가 비는 쪽으로 조금씩 옮긴다
    function front(a, dt) {
      var o = F.own, r = -1, i, k = 0, q; if (o.gk || B.z > p.cz + 14) return null; for (i = 7; i > 3 && k < 3; i--) { q = team[i]; if (q === o || q === ctl) continue; if (q === a) r = k; k++; } if (r < 0) return null;
      a.ft = (a.ft || 0) - dt; if (!a.fs || a.ft < 0 || a.fr !== r) {
        a.ft = .7 + R() * .6; a.fr = r; var sd = B.x < p.cx ? -1 : 1, cx = p.cx + [sd * 2.6, -sd * 3.4, sd * .5][r], cz = p.z0 + [5.6, 6.4, 11.5][r], bs = -9; for (i = 0; i < 7; i++) { var x = cx + (R() - .5) * 5, z = cz + (R() - .5) * 3, e = nearest(1, x, z), s = Math.min(3, hyp(e.x - x, e.z - z)) + Math.min(2.5, lane(B, { x: x, z: z }, 1)) * .6 - hyp(x - cx, z - cz) * .25; if (s > bs) { bs = s; a.fs = [x, z]; } }
      }
      return [a.fs[0], a.fs[1]];
    }
    function carry(a, dt, L, gz, d) {
      var opp = null, od = 99; team.forEach(function (q) { if (q.team === a.team) return; var l = hyp(q.x - a.x, q.z - a.z), f = (q.z - a.z) * d; if (f > -1 && l < od) { od = l; opp = q; } });
      var dg = hyp(gz - a.z, p.cx - a.x), tx = p.cx + (a.x - p.cx) * (dg < 20 ? .35 : .85), tz = gz, v = a.v * (od > 4 ? 1 : .9);
      if (opp && od < 3.6) { var s = a.x - opp.x || (R() - .5); tx = a.x + (s > 0 ? 1 : -1) * 4; if (Math.abs(tx - p.cx) > 19) tx = a.x - (s > 0 ? 1 : -1) * 3; tz = a.z + d * 3.4; }
      var dx = tx - a.x, dz = tz - a.z, l = hyp(dx, dz) || 1; a.wx = dx / l * v; a.wz = dz / l * v;
      if (F.call && a.team === 0 && F.on && !sw() && a.hold > .25) { var lg = F.call === 2; F.call = 0; passTo(a, ctl, lg || hyp(me.x - a.x, me.z - a.z) > 20, .03); return; }
      if (a.th > 0) return; a.th = L.think * (.7 + R() * .7);
      if (dg < (a.team ? 21 : 17) && Math.abs(a.x - p.cx) < 14 && (dg < 11 || R() < .6)) { shoot(a, p.cx + (R() < .5 ? -1 : 1) * R() * (p.gw - .3), .25 + R() * .5, L.shotErr); return; }
      if (Math.abs(a.z - ownZ(a.team)) < 15 && od < 2.6 && R() < .4) { var ca = Math.atan2((a.x < p.cx ? -1 : 1) * (4 + R() * 14), d * 15), cv = 13 + R() * 5; launch(a, Math.sin(ca) * cv, 5 + R() * 2, Math.cos(ca) * cv); return; }
      if (a.hold < .5) return; var pr = od < 2.4 ? .75 : od < 5 ? .3 : .12; if (R() > pr && a.hold < 4) return;
      var b = null, bs = -99; team.forEach(function (q) { if (q.team !== a.team || q === a || q.gk) return; var l2 = hyp(q.x - a.x, q.z - a.z); if (l2 < 4 || l2 > 30) return; var s2 = Math.min(lane(B, q, 1 - a.team), 4) * 1.1 + (q.z - a.z) * d * .14 - Math.abs(l2 - 12) * .09 + (q === ctl && F.on ? (sw() ? .9 : 1.7) : 0) + gs() * (a.team ? 2.4 : 1.2); if (s2 > bs) { bs = s2; b = q; } });
      if (b) passTo(a, b, hyp(b.x - a.x, b.z - a.z) > 19 || lane(B, b, 1 - a.team) < .9 && hyp(b.x - a.x, b.z - a.z) > 10, L.passErr);
    }
    function keeper(a, dt) {
      var d = dirOf(a.team), gz = ownZ(a.team), L = a.team ? LV.react : LV.react * .85; if (a.dive) { var q = a.dive; q.t += dt; if (q.t < .42) { a.x += q.s * q.v * dt; a.roll = -q.s * d * Math.sin(Math.min(1, q.t / .3) * 1.57) * 1.35; a.reach = 1; a.jump = Math.sin(Math.min(1, q.t / .42) * 3.14) * q.h * .6; q.r = a.roll; } else { a.jump = 0; if (q.t > .8) { a.roll = q.r * Math.max(0, 1 - (q.t - .8) / .35); a.reach = F.own === a ? 0 : a.reach; } if (q.t > 1.15) { a.roll = 0; a.reach = 0; a.dive = null; } } a.grip = F.own === a && q.t > .8 ? 1 : 0; return; }
      a.grip = 0; if (F.own === a) { a.held = (a.held || 0) + dt; a.grip = a.held < 1.52 ? 1 : 0; a.reach = 0; a.jump = 0; a.wx = 0; a.wz = a.held > .8 && a.held < 1.4 ? d * 2 : 0; if (a.held > 1.7) gkKick(a); return; }
      var vz = -B.vz * d, tt = vz > 3 ? (B.z - gz) * d / vz : 9;
      if (!F.own && B.shot && F.last && tt < 1.5 && tt > 0) { a.rx = (a.rx || 0) + dt; if (a.rx > L) { var x = B.x + B.vx * tt + .5 * B.cv * tt * tt, y = B.y + B.vy * tt - G * tt * tt / 2, e = x - a.x; if (Math.abs(x - p.cx) < p.gw + .8 && y < 3) { if (Math.abs(e) < .75) { go(a, x, a.z, a.team ? LV.gk : 2.7); a.reach = y > 1.1 ? 1 : 0; a.jump = y > 1.7 ? .25 : 0; } else if (tt < .6) { a.dive = { t: 0, s: e > 0 ? 1 : -1, v: clamp(Math.abs(e) / .42, 2, a.team ? LV.dive : 4.8), h: clamp(y / 1.8, .1, 1) }; } else go(a, x, a.z, a.team ? LV.gk : 2.7); return; } } } else a.rx = 0; a.reach = 0; a.jump = 0;
      var db = hyp(B.x - p.cx, B.z - gz); if (!F.own && !B.shot && db < 11 && Math.abs(B.x - p.cx) < 11) { var o = nearest(1 - a.team, B.x, B.z), dn = hyp(B.x - a.x, B.z - a.z); if (dn < hyp(o.x - B.x, o.z - B.z) + .6) { go(a, B.x, B.z, 4.4 * SLOW); return; } }
      if (F.own && F.own.team !== a.team && db < 9.5) { go(a, B.x, B.z + d * -.3, 4.5 * SLOW * (a.team ? LV.spd : 1)); return; }
      var out = clamp(db * .1, .8, 3.4), k = out / Math.max(1, db); go(a, p.cx + (B.x - p.cx) * k * 1.15, gz + d * out, 3.2);
    }

    /* ---------- 공 ---------- */
    function goal(t) { F.s[t]++; F.st = 'goal'; F.w = 4; F.own = null; F.scT = t; B.shot = false; stopCharge(); if (near(70)) { snd.whistle(); snd.yay(); } if (F.on) { X.popup(t ? '파랑 팀 골!' : '골~~~!', 2.6); X.say(team[t * 8 + 4 + Math.floor(R() * 3)], t ? '파란 팀' : '우리 편', t ? '우리가 한 골 넣었어!' : '들어갔다! 나이스!', 2.2); } team.forEach(function (a) { a.cheer = a.team === t && !a.gk ? 1 : 0; }); cheer(t, true); X.crowd('와아! 골이다!'); }
    function stepBall(dt) {
      var sp = hyp(B.vx, B.vy, B.vz), n = Math.max(1, Math.ceil(sp * dt / .22)), h = dt / n, i; for (i = 0; i < n; i++) {
        if (F.own) return; var s = hyp(B.vx, B.vz), dr = .006 * hyp(s, B.vy); B.vx += (B.cv - B.vx * dr) * h; B.vz -= B.vz * dr * h; B.vy -= (G + B.vy * dr) * h; var z0 = B.z; B.x += B.vx * h; B.y += B.vy * h; B.z += B.vz * h;
        if (B.y < .11) { B.y = .11; if (B.vy < -1.1) { if (B.vy < -3 && near(30)) snd.bounce(); B.vy *= -.56; B.vx *= .84; B.vz *= .84; B.cv *= .4; } else { B.vy = 0; B.cv = 0; if (s > .01) { var k = Math.max(0, s - ROLL * h) / s; B.vx *= k; B.vz *= k; } } }
        [p.z0, p.z1].forEach(function (g, gi) {
          var o = gi ? 1 : -1, inn = Math.abs(B.x - p.cx); if (Math.abs(B.z - g) < .5 && B.y < 2.45) { [-3, 3].forEach(function (u) { var dx = B.x - (p.cx + u), dz = B.z - g, d = hyp(dx, dz); if (d < .19 && B.y < 2.35) { dx /= d; dz /= d; var vn = B.vx * dx + B.vz * dz; if (vn < 0) { B.vx -= 1.65 * vn * dx; B.vz -= 1.65 * vn * dz; if (near(60)) snd.rim(); X.crowd('아, 아깝다!'); } } }); if (inn < 3 && Math.abs(B.z - g) < .2 && Math.abs(B.y - 2.3) < .19) { var dy = B.y - 2.3 >= 0 ? 1 : -1; B.vy = dy * Math.abs(B.vy) * .6 + dy * 1.5; B.vz *= -.45; if (near(60)) snd.rim(); X.crowd('아, 아깝다!'); } }
          // 그물
          if ((B.z - g) * o > .1 && inn < 3.1 && B.y < 2.3 && (z0 - g) * o > 0) { var dp = depth(B.y) - .1; if ((B.z - g) * o > dp) { netHit(gi, Math.abs(B.vz)); B.z = g + o * dp; B.vz *= -.1; B.vx *= .4; B.vy *= .5; } if (inn > 2.87) { netHit(gi, Math.abs(B.vx)); B.x = p.cx + Math.sign(B.x - p.cx) * 2.87; B.vx *= -.12; } if (B.y > 2.16 && B.vy > 0) { netHit(gi, B.vy); B.y = 2.16; B.vy *= -.1; } }
        });
        if (F.st === 'play') { if (B.x < p.x0 - .1 || B.x > p.x1 + .1) { dead('throw', F.last ? 1 - F.last.team : 0, B.x < p.cx ? p.x0 : p.x1, clamp(B.z, p.z0 + 1, p.z1 - 1)); return; } var e = B.z < p.z0 - .12 ? 0 : B.z > p.z1 + .12 ? 1 : -1; if (e >= 0) { if (Math.abs(B.x - p.cx) < p.gw - .02 && B.y < 2.28) { goal(e); return; } var def = e ? 0 : 1, lt = F.last ? F.last.team : def; if (B.shot && Math.abs(B.x - p.cx) < 7) X.crowd('아, 아깝다!'); if (lt === def) dead('corner', 1 - def, B.x < p.cx ? p.x0 + .3 : p.x1 - .3, e ? p.z1 - .3 : p.z0 + .3); else dead('goal', def, p.cx + (B.x < p.cx ? -3 : 3), ownZ(def) + dirOf(def) * 3.8); return; } }
        if (F.st === 'play') touch(h); }
    }
    function gain(a) { var was = F.own, o = F.last; F.own = a; F.last = a; B.shot = false; B.to = null; B.cv = 0; a.hold = 0; a.held = 0; a.th = .25 + R() * .4; if (a === ctl) { if (F.buf) { var b = F.buf; F.buf = null; act(b.k, b.c); } } else if (F.on && sw() && !a.gk) { if (a.team === 0) setCtl(a); else if (o && o.team === 0) { var n = nearest(0, B.x, B.z); if (n && hyp(me.x - B.x, me.z - B.z) > 7) setCtl(n); } } if (a.team !== 0) stopCharge(); }
    function touch(h) {
      var i, a, b = null, bd = 9; for (i = 0; i < 16; i++) { a = team[i]; if (a.nt > 0 || a.stun > 0) continue; var dx = B.x - a.x, dz = B.z - a.z, d = hyp(dx, dz), v = hyp(B.vx, B.vz);
        if (a.gk && Math.abs(a.x - p.cx) < 11.5 && Math.abs(a.z - ownZ(a.team)) < 11 && F.last !== a) { var rx = a.dive ? (a.team ? LV.arm : 1.15) : .8, sd = a.dive ? dx * a.dive.s : Math.abs(dx); if (Math.abs(dz) < .55 && sd > -.4 && sd < rx && B.y < (a.dive ? 1.75 : 2.05)) { if (B.shot && a.tst === B) { } if (a.chk === F.shots && B.shot) continue; a.chk = F.shots; if (!B.shot || R() < (v < 13 ? .97 : LV.save - (v - 13) * .012)) { F.saves = (F.saves || 0) + 1; if (v < 17.5 || R() < .35) { gain(a); if (F.on && B.shot === false && v > 12) X.crowd('아, 아깝다!'); } else { F.last = a; a.nt = .5; B.vx = (dx >= 0 ? 1 : -1) * (4 + R() * 5); B.vz *= -.22; B.vy = 2 + R() * 2; B.shot = false; snd.bounce(); X.crowd('아, 아깝다!'); } return; } } continue; }
        var rc = B.to === a && !a.team ? 1.2 : a === ctl ? (F.view ? .85 : 1.15) : .62, top = a === ctl ? 1.35 : 1.15; if (d < rc && B.y < top && d < bd) { bd = d; b = a; } else if (d < .6 && B.y >= top && B.y < 1.75 && a.nt <= 0) { head(a); return; } }
      if (!b) return; var sp = hyp(B.vx, B.vz); if (b.team && B.to && !B.to.team && sp > 4 && R() > LV.cut) { b.nt = .5; return; } if (B.to !== b && b !== ctl && sp > 11 && R() < .55) { b.nt = .4; if (bd < .42) { B.vx *= -.2 + R() * .5; B.vz *= -.25; B.vy = 1.5 * R(); F.last = b; B.shot = false; snd.bounce(); } return; } gain(b);
    }
    function head(a) { var gz = goalZ(a.team), dg = hyp(gz - a.z, p.cx - a.x); a.jump = .22; a.hj = .4; a.nt = .5; var buf = a === ctl && F.buf; if (a === ctl && !buf && hyp(B.vx, B.vz) < 9) { B.vx *= .2; B.vz *= .2; B.vy = .5; F.last = a; return; } if (dg < 11 && (a !== ctl || buf)) { F.buf = null; shoot(a, p.cx + (R() - .5) * 5, .2, a === ctl ? .05 : .1); B.vx *= .72; B.vz *= .72; } else { var an = Math.atan2((R() - .5) * 14, dirOf(a.team) * 8); launch(a, Math.sin(an) * 7, 2.6, Math.cos(an) * 7); B.shot = false; } a.kick = 0; }

    /* ---------- 응원 ---------- */
    var crowdT = 5, chant = 0;
    function cheer(t, all) { fans.forEach(function (k) { if (k.side === t || all && R() < .3) { k.ct = 2.5 + R() * 2; } }); }
    function stepFans(dt) {
      var show = !F.hideFans; fans.forEach(function (k) { k.hide = !show; if (!show) return; k.ft -= dt; if (k.ct > 0) { k.ct -= dt; k.sit = 0; k.clap = 0; k.cheer = 1; k.jump = Math.abs(Math.sin(k.ct * 8 + k.x)) * .16; if (k.ct <= 0) { k.cheer = 0; k.jump = 0; k.sit = k.sit0; } } else if (k.ft < 0) { k.ft = 1.5 + R() * 5; var q = R(); k.clap = q < .5 ? 1 : 0; k.wave = !k.clap && q < .7 ? 1 : 0; } var r = Math.atan2(B.x - k.x, B.z - k.z); k.ry = k.ry0 + clamp(angd(r, k.ry0), -.7, .7); }); if (!show) return;
      if (F.st === 'play') { crowdT -= dt; if (crowdT < 0) { crowdT = 7 + R() * 6; chant++; var c = ['빨강 팀 이겨라!', '파이팅!', '파랑 팀 이겨라!', '잘한다, 잘한다!'][chant % 4]; X.crowd(c); fans.forEach(function (k) { if (R() < .6) { k.clap = 1; k.wave = 0; k.ft = 2.6; } }); } }
    }

    /* ---------- 한 걸음 ---------- */
    F.inPitch = function (m) { return me.x > p.x0 - m && me.x < p.x1 + m && me.z > p.z0 - m && me.z < p.z1 + m && me.y < 1; };
    F.join = function () { F.on = true; F.quit = false; if (F.vw) { F.view = F.vw; F.camYaw = F.view === 1 ? -Math.PI / 2 : Math.PI / 2; } if (X.viewed) X.viewed(); if (F.lt != null && F.time - F.lt < 25 && F.st !== 'end' && F.st !== 'half') { var q = team[7]; if (F.own === q) F.own = null; q.x = me.x; q.z = me.z; q.ry = me.yaw; ctl = null; setCtl(q); q.hide = F.view === 0; camInit = false; return; }   // 잠깐 나갔다 오면 하던 경기를 이어서
      F.s = [0, 0]; F.half = 1; F.t = HALF; F.call = 0; F.buf = null; F.lg = F.lgc = 0; me.pit = -.14; ctl = null; setCtl(team[7]); reset(0); ctl.hide = F.view === 0; F.camYaw = F.view === 1 ? -Math.PI / 2 : Math.PI / 2; camInit = false; snd.whistle(); X.say(team[4], '우리 편', '빨간 팀으로 같이 뛰자!', 2.6); };
    F.exit = function () { F.leave(); F.out = true; };   // 단추로 그만두기: 경기장 밖으로 나갈 때까지 다시 시작하지 않는다
    F.leave = function () { F.on = false; F.quit = true; F.vw = F.view; if (X.hush) X.hush(); if (X.viewed) X.viewed(); F.view = 0; F.lt = F.time; if (ctl) { ctl.hide = false; ctl.slide = 0; if (F.own === ctl) F.own = null; } if (F.sp && F.sp.human) F.sp.human = false; ctl = null; stopCharge(); foot.visible = cone.visible = tcone.visible = false; X.say(team[4], '우리 편', '재미있었어! 또 하자!', 2.6); };
    F.step = function (dt) {
      var far = hyp(me.x - p.cx, me.z - p.cz) > 88 || me.y > 1.5; if (far && !F.on) { if (!F.far) { F.far = true; team.concat(fans).forEach(function (a) { a.hide = true; }); X.ball.visible = bsh.visible = false; } return; } if (F.far) { F.far = false; team.forEach(function (a) { a.hide = false; }); X.ball.visible = bsh.visible = true; }
      if (F.out && !F.inPitch(.5)) F.out = false; if (!F.on && !F.out && F.inPitch(-.5)) F.join(); else if (F.on && !F.inPitch(2.4)) F.leave();
      if (!F.on && F.quit) { F.time = (F.time || 0) + dt; if (F.time - F.lt < 25) { team.forEach(function (a) { a.wx = a.wz = 0; a.jump = 0; a.slide = 0; if (a.gk && !a.dive) a.reach = 0; move(a, dt); }); stepNet(dt); stepFans(dt); return; } F.quit = false; F.s = [0, 0]; F.half = 1; F.t = HALF; reset(0); }   // 나가면 경기를 멈춰 두고, 25초 안에 돌아오면 이어서
      F.hideFans = hyp(me.x - p.cx, me.z - p.cz) > 70;
      var i, a; if (F.st === 'play') { F.t -= dt; if (F.t <= 0 && !(B.shot && !F.own)) { F.t = 0; F.own = null; B.vx = B.vz = 0; stopCharge(); if (F.half === 1) { F.st = 'half'; F.w = 3.4; if (F.on) { snd.whistle(); X.popup('전반 끝! 잠깐 쉬고 후반전', 3); } } else finish(); } } else if (F.st !== 'dead') { F.w -= dt; if (F.w <= 0) next(); }
      if (F.press > 0) F.press -= dt; if (F.buf && (F.buf.t -= dt) < 0) F.buf = null; if (F.call && (F.ct2 = (F.ct2 || 0) + dt) > 2.5) { F.call = 0; F.ct2 = 0; } if (!F.call) F.ct2 = 0;
      if (F.ch && F.on) { F.chg = Math.min(1, F.chg + dt / .95); X.pow(F.chg, F.ch === 'shot' ? .5 : .5, F.ch); }
      F.freeze = F.st === 'kick' || F.st === 'half' || F.st === 'end' || !!(F.sp && F.sp.taker === ctl && F.sp.t > .7) || F.lg > 0 || !!(ctl && ctl.slide > .15);
      // 나 → 내 선수
      if (ctl) { assist(dt); ctl.x = me.x; ctl.z = me.z; ctl.y = me.on ? 0 : me.y; ctl.spd = me.spd; ctl.ph += me.spd * dt * 4.4; ctl.ry = me.yaw; ctl.vx = Math.sin(me.yaw) * me.spd; ctl.vz = Math.cos(me.yaw) * me.spd; ctl.hide = F.view === 0; }
      setPiece(dt);
      // 누가 공을 쫓나 (팀마다 한 명, 압박이면 두 명)
      var ch = [null, null, null], live = F.st === 'play'; if (live) for (var t = 0; t < 2; t++) { if (F.own && F.own.team === t) continue; var b = null, bd = 1e9, b2 = null, bd2 = 1e9; team.forEach(function (q) { if (q.team !== t || q.gk || q === ctl || q.stun > 0) return; var d = hyp(q.x - B.x, q.z - B.z); if (d < bd) { b2 = b; bd2 = bd; bd = d; b = q; } else if (d < bd2) { bd2 = d; b2 = q; } }); var md = t === 0 && ctl ? hyp(me.x - B.x, me.z - B.z) : 99; if (md > 3 || bd < md * .7 || F.press > 0 && t === 0) ch[t] = b; if (t === 0 && F.press > 0 || t === 1 && F.own && Math.abs(B.z - p.z0) < 20 + LV.pack * 24) ch[2] = b2; }
      for (i = 0; i < 16; i++) { a = team[i]; a.nt = Math.max(0, a.nt - dt); a.kick = Math.max(0, (a.kick || 0) - dt * 3.6); if (a.hj > 0) { a.hj -= dt; if (a.hj <= 0) a.jump = 0; } if (a.cheer && F.st === 'goal') { a.jump = Math.abs(Math.sin(F.w * 8 + i)) * .16; a.spd = 0; continue; } if (a === ctl) { a.stun = Math.max(0, a.stun - dt); continue; } if (F.st === 'goal' || F.st === 'half' || F.st === 'end') { a.spd *= .9; a.wx = a.wz = 0; } else if (F.st === 'kick') { a.wx = a.wz = 0; } else brain(a, dt, a === ch[0] || a === ch[1] || a === ch[2]); if (F.sp && F.sp.taker === a) { a.wx = a.wz = 0; } move(a, dt); }
      F.ownT = F.own && F.own === F.ownP ? (F.ownT || 0) + dt : 0; F.ownP = F.own;
      // 드리블
      var o = F.own; if (o) { var fp = o === ctl && !F.view, dd = o.gk ? .3 : fp ? 1.45 + .3 * Math.abs(Math.sin(o.ph * .5)) * Math.min(1, o.spd / 3) : .5 + .28 * Math.abs(Math.sin(o.ph * .5)) * Math.min(1, o.spd / 3), k = Math.min(1, dt * (o === ctl ? 13 : 11)), bx = B.x, bz = B.z; B.x += (o.x + Math.sin(o.ry) * dd - B.x) * k; B.z += (o.z + Math.cos(o.ry) * dd - B.z) * k; B.y = .11; if (o.gk) hands(o, dt); B.vx = (B.x - bx) / dt; B.vz = (B.z - bz) / dt; B.vy = 0; if (!o.gk && F.st === 'play') { steal(dt, o); if (F.own === o && (B.x < p.x0 - .15 || B.x > p.x1 + .15 || B.z < p.z0 - .15 || B.z > p.z1 + .15)) { F.own = null; } } }
      if (!F.own && F.st !== 'dead' && F.st !== 'kick') stepBall(dt); lunge(dt);
      var mesh = X.ball, sp = hyp(B.vx, B.vz); mesh.position.set(B.x, B.y, B.z); if (sp > .1) { tmp.set(B.vz / sp, 0, -B.vx / sp); mesh.rotateOnWorldAxis(tmp, sp * dt / .13); } bsh.position.set(B.x, .035, B.z); bsh.scale.setScalar(1 + B.y * .12); stepNet(dt); stepFans(dt); marks(dt);
    };
    // 골키퍼가 잡은 공은 두 손 사이에: 서 있을 때는 가슴 앞, 몸을 날렸을 때는 뻗은 손끝. 차기 직전에는 발 앞으로 떨어뜨린다
    function hands(o, dt) {
      var c = Math.cos(o.ry), s = Math.sin(o.ry), lx = 0, ly, lz, h = o.h; if (o.dive && o.reach) { var L = h * .99; lx = -Math.sin(o.roll) * L; ly = (o.jump || 0) + .06 + Math.cos(o.roll) * L; lz = h * .12; } else { var up = clamp(((o.held || 0) - 1.52) / .18, 0, 1), lean = Math.min(.24, o.spd * .045); ly = h * .612 * (1 - up) + .16 * up; lz = h * .285 + .05 + lean * .3 + up * .1; if (o.roll) { var y0 = ly; lx = -Math.sin(o.roll) * y0; ly = .06 + Math.cos(o.roll) * y0; } }
      ly = Math.max(.12, ly); B.x = o.x + c * lx + s * lz; B.z = o.z - s * lx + c * lz; B.y = ly;
    }
    function next() { if (F.st === 'goal') { team.forEach(function (a) { a.cheer = 0; a.jump = 0; }); reset(1 - F.scT); } else if (F.st === 'half') { F.half = 2; F.t = HALF; reset(1); } else if (F.st === 'end') { F.s = [0, 0]; F.half = 1; F.t = HALF; reset(0); } else if (F.st === 'kick') { F.st = 'play'; F.freeze = false; var k = team[F.kt * 8 + 7]; gain(k); k.th = .5; team.forEach(function (a) { if (a.team !== F.kt) a.stun = .8; }); if (near(60)) snd.whistle1(); } }
    function finish() { F.st = 'end'; F.w = 6; if (!F.on) return; snd.whistle(); var w = F.s[0] - F.s[1]; var pe = w > 0 ? 10 : w ? 0 : 2; X.S.pe = (X.S.pe || 0) + pe; if (w > 0) { X.S.win.soccer++; snd.yay(); } X.save(); X.hud();   // 체육 점수: 이기면 10, 비기면 2
      team.forEach(function (a) { a.cheer = 0; }); cheer(w >= 0 ? 0 : 1); X.popup(F.s[0] + ' : ' + F.s[1] + (w > 0 ? ' 승리!' : w < 0 ? ' 아쉬워요! 한 판 더!' : ' 무승부!') + (pe ? ' 체육 +' + pe : ''), 5); if (w) X.say(team[4], '심판', w > 0 ? '우리 빨간 팀 승리! 최고야!' : '파란 팀 승리! 다음엔 꼭 이기자!', 4); if (window.JaeyTime) window.JaeyTime.stageEnd(); }
    function move(a, dt) {
      var ax = a.wx - a.vx, az = a.wz - a.vz, l = hyp(ax, az), m = 11 * dt; if (l > m) { ax *= m / l; az *= m / l; } a.vx += ax; a.vz += az; for (var i = 0; i < 16; i++) { var q = team[i]; if (q === a) continue; var dx = a.x - q.x, dz = a.z - q.z, d = hyp(dx, dz), r = q === ctl && !F.view ? .95 : .6; if (d < r && d > .001) { a.x += dx / d * (r - d) * .5; a.z += dz / d * (r - d) * .5; } }
      a.x += a.vx * dt; a.z += a.vz * dt; a.spd = hyp(a.vx, a.vz); a.ph += a.spd * dt * 4.4; var r2 = a.spd > .8 && !(a.gk && a.spd < 3.6) ? Math.atan2(a.vx, a.vz) : Math.atan2(B.x - a.x, B.z - a.z); if (a.gk && (a.dive || F.own === a)) r2 = dirOf(a.team) > 0 ? 0 : Math.PI; a.ry += angd(r2, a.ry) * Math.min(1, dt * 9);
    }
    function assist(dt) {       // 초보 도움: 나에게 오는 공은 가만히 있어도 마중 나가고, 1인칭은 공 쪽을 봐 준다
      var s = X.stick(), idle = hyp(s.f, s.r) < .15; if (F.freeze) return; if (!F.own && B.to === ctl) { var h = meet(ctl), dx = h[0] - me.x, dz = h[1] - me.z, d = hyp(dx, dz); if (d > .2) { var v = Math.min(idle ? 5.4 : 5, d * 4) * dt; me.x += dx / d * v; me.z += dz / d * v; if (idle) me.spd = v / dt; if (F.view && idle) me.yaw += angd(Math.atan2(dx, dz), me.yaw) * Math.min(1, dt * 9); } }
      if (!F.view && !X.looking()) { if (F.own === ctl) { me.yaw -= s.r * dt * 1.5; me.pit += (-.3 - me.pit) * Math.min(1, dt * 2.5); } else { var a = angd(Math.atan2(B.x - me.x, B.z - me.z), me.yaw); me.yaw += clamp(a, -1, 1) * Math.min(1, dt * 3.2); me.pit += ((hyp(B.x - me.x, B.z - me.z) < 3 ? -.34 : -.1) - me.pit) * Math.min(1, dt * 2.5); } }
      if (F.view && F.own !== ctl && idle && me.spd < .4) me.yaw += angd(Math.atan2(B.x - me.x, B.z - me.z), me.yaw) * Math.min(1, dt * 6);
    }
    function steal(dt, o) {
      for (var i = 0; i < 16; i++) { var a = team[i]; if (a.team === o.team || a.nt > 0 || a.stun > 0 || a.gk && hyp(a.x - B.x, a.z - B.z) > 1.5) continue; var d = Math.min(hyp(a.x - B.x, a.z - B.z), hyp(a.x - o.x, a.z - o.z) - .1), rate = a === ctl ? .5 : a.gk ? (a.team ? LV.grab : 6) : a.team ? LV.steal : .5; if (d > (a === ctl ? .95 : a.gk ? 1.35 : .8)) continue; if (R() < rate * dt) { win(a, o, a.gk || R() < .6); return; } }
    }
    function win(a, o, clean) { o.stun = o === ctl ? .35 : .7; o.nt = .6; snd.kick(); if (clean) gain(a); else { F.own = null; F.last = a; var an = R() * 6.28; B.vx = Math.sin(an) * 4; B.vz = Math.cos(an) * 4; B.vy = 1; } stopCharge(); }
    function lunge(dt) {
      if (F.lgc > 0) F.lgc -= dt; if (!ctl) return; if (F.lg > 0) { F.lg -= dt; ctl.slide = Math.min(1, ctl.slide + dt * 9); var v = 6.5 * dt; me.x += Math.sin(me.yaw) * v; me.z += Math.cos(me.yaw) * v; var o = F.own; if (o && o.team === 1 && !F.hit && (hyp(B.x - me.x, B.z - me.z) < 1.15 || hyp(o.x - me.x, o.z - me.z) < .85)) { F.hit = true; if (R() < (Math.abs(angd(me.yaw, o.ry)) < 1 ? .28 : .5)) { win(ctl, o, R() < .7); X.crowd('잘한다, 잘한다!'); } } } else if (ctl.slide > 0) { if (ctl.slide >= .99 && F.own !== ctl) ctl.stun = .55; ctl.slide = Math.max(0, ctl.slide - dt * 3.5); }
    }
    function setPiece(dt) {
      var s = F.sp; if (!s) return; s.t += dt; var a = s.taker; if (s.t < .7) { B.x += B.vx * dt * .5; B.z += B.vz * dt * .5; return; } B.vx = B.vy = B.vz = 0; B.x = s.x; B.z = s.z; B.y = s.type === 'throw' ? 1.62 : .11; var inx = s.x + (s.type === 'throw' ? (s.x < p.cx ? -.25 : .25) : s.type === 'corner' ? (s.x < p.cx ? -.5 : .5) : 0), inz = s.z + (s.type === 'corner' ? (s.z < p.cz ? -.5 : .5) : s.type === 'goal' ? -dirOf(s.team) * .9 : 0), ry = Math.atan2(p.cx - inx, (s.type === 'throw' ? s.z : s.type === 'corner' ? goalZ(s.team) - dirOf(s.team) * 6 : 0) - inz);
      if (!s.set) { s.set = 1; a.x = inx; a.z = inz; a.vx = a.vz = 0; a.ry = ry; if (a === ctl) { me.x = inx; me.z = inz; me.yaw = ry; me.spd = 0; } } if (a !== ctl) a.ry = ry; else { me.x = inx; me.z = inz; if (F.view) { var d = aimDir(); if (hyp(X.stick().f, X.stick().r) > .25) me.yaw = Math.atan2(d[0], d[1]); } } a.reach = s.type === 'throw' ? 1 : 0; if (s.type === 'throw') { B.x = inx + Math.sin(a.ry) * .16; B.z = inz + Math.cos(a.ry) * .16; if (a === ctl && !F.view) { B.x = me.x + Math.sin(me.yaw) * .5; B.z = me.z + Math.cos(me.yaw) * .5; B.y = 1.5; } } s.ready = s.t > 1.3; if (s.ready && (a !== ctl && s.t > 2.1 || s.t > 8)) takeSp('long', .4, null);
    }
    /* ---------- 표시·카메라·작은 지도 ---------- */
    var rt = 0;
    function marks(dt) {
      var v = F.on && F.view, tt = F.time = (F.time || 0) + dt; cone.visible = !!(v && ctl && tt * 2.4 % 1 < .62); if (cone.visible) { cone.position.set(me.x, me.y + ctl.h + .42 + Math.sin(tt * 5) * .05, me.z); cone.rotation.y = tt * 2; } var m = F.on && mine() ? mateIn(aimDir()) : null; tcone.visible = !!m; if (m) { tcone.position.set(m.x, m.h + .4, m.z); tcone.rotation.y = tt * 2; }
      footT = Math.max(0, footT - dt * 3.2); foot.visible = F.on && !F.view && footT > 0; if (foot.visible) { var k = Math.sin(footT * Math.PI); foot.position.set(.13, .05 + k * .12, -.55 - k * .25); foot.rotation.x = .5 + k * .75; }
      if (!F.on) return; rt -= dt; if (rt > 0) return; rt = .09; var w = radar.width, h = radar.height, U = function (z) { return (p.z1 - z) / LEN * (w - 8) + 4; }, V = function (x) { return (F.view === 2 ? (p.x1 - x) : (x - p.x0)) / 44 * (h - 8) + 4; }; if (F.view === 2) U = function (z) { return (z - p.z0) / LEN * (w - 8) + 4; }; rg.clearRect(0, 0, w, h); rg.fillStyle = 'rgba(24,92,40,.78)'; rg.fillRect(0, 0, w, h); rg.strokeStyle = 'rgba(255,255,255,.7)'; rg.lineWidth = 2; rg.strokeRect(4, 4, w - 8, h - 8); rg.beginPath(); rg.moveTo(w / 2, 4); rg.lineTo(w / 2, h - 4); rg.stroke();
      team.forEach(function (a) { rg.fillStyle = a.gk ? '#ffd21f' : a.team ? '#5b9bff' : '#ff5a4d'; rg.beginPath(); rg.arc(U(a.z), V(a.x), a === ctl ? 7 : 5, 0, 7); rg.fill(); if (a === ctl) { rg.strokeStyle = '#fff'; rg.stroke(); } }); rg.fillStyle = '#fff'; rg.beginPath(); rg.arc(U(B.z), V(B.x), 4, 0, 7); rg.fill();
    }
    // 3인칭 화면 한가운데 = 내 선수와 공의 중간. 둘이 멀어지면 둘 다 보이게 조금 물러난다
    F.camera = function (cam, dt) {
      var pt = cam.aspect < 1, k = camInit ? Math.min(1, dt * 3.2) : 1, a = ctl ? me : B, mx = (a.x + B.x) / 2, mz = (a.z + B.z) / 2, sp = hyp(a.x - B.x, a.z - B.z), fov; camInit = true;
      if (F.view === 1) { tmp.set(p.cx + 25 + Math.max(0, mx - p.cx) * .5, 11.5, p.cz + (mz - p.cz) * .95); fov = (pt ? 58 : 33) + clamp((sp - (pt ? 8 : 20)) * (pt ? 1.1 : .7), 0, pt ? 38 : 20); } else { tmp.set(20.4, 4.6, p.cz + (mz - p.cz) * .86); fov = (pt ? 64 : 42) - clamp((mx - p.x0) * .32, 0, 13) + clamp((sp - (pt ? 6 : 14)) * 1.1, 0, pt ? 36 : 26); }
      if (k === 1) camP.copy(tmp); else camP.lerp(tmp, k); tmp.set(mx, .7, mz); if (k === 1) camL.copy(tmp); else camL.lerp(tmp, Math.min(1, dt * 4.5));
      cam.position.copy(camP); cam.lookAt(camL); if (Math.abs(cam.fov - fov) > .05) { cam.fov += (fov - cam.fov) * (k === 1 ? 1 : Math.min(1, dt * 2.5)); cam.updateProjectionMatrix(); }
    };
    F.team = team; F.fans = fans; F.B = B; F.LV = LV; Object.defineProperty(F, 'ctl', { get: function () { return ctl; } }); F.setCtl = setCtl; F.act = act; F.dead = dead; F.mateIn = mateIn;
    return F;
  };
})();
