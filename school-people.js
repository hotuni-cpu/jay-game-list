/* 양지초등학교 게임 · 사람들 (한꺼번에 그리기: 몸 부위마다 InstancedMesh 하나) */
(function () {
  'use strict';
  var T, MAX = 124, parts = {}, M, U, A1, A2, col;
  var P = window.People = { list: [] };
  function merge(gs) {
    var p = [], n = [], u = [], c = [], ix = [], o = 0; gs.forEach(function (e) { var g = e[0], k = e[1] == null ? 1 : e[1], i; for (i = 0; i < g.attributes.position.count; i++) { p.push(g.attributes.position.getX(i), g.attributes.position.getY(i), g.attributes.position.getZ(i)); n.push(g.attributes.normal.getX(i), g.attributes.normal.getY(i), g.attributes.normal.getZ(i)); u.push(g.attributes.uv.getX(i), g.attributes.uv.getY(i)); c.push(k, k, k); } for (i = 0; i < g.index.count; i++) ix.push(g.index.getX(i) + o); o += g.attributes.position.count; });
    var r = new T.BufferGeometry(); r.setAttribute('position', new T.Float32BufferAttribute(p, 3)); r.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); r.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); r.setAttribute('color', new T.Float32BufferAttribute(c, 3)); r.setIndex(ix); return r;
  }
  function face(adult) {
    var c = document.createElement('canvas'); c.width = 512; c.height = 256; var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 512, 256); var x = 128, y = 132;
    [-1, 1].forEach(function (s) { var e = adult ? 25 : 27; g.fillStyle = '#fff'; g.beginPath(); g.ellipse(x + s * e, y, adult ? 9 : 12, adult ? 10 : 15, 0, 0, 7); g.fill(); g.fillStyle = '#2a1c14'; g.beginPath(); g.ellipse(x + s * e, y + 1, adult ? 7 : 9.5, adult ? 9 : 13, 0, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x + s * e + 3, y - 5, adult ? 2.6 : 4, 0, 7); g.fill(); g.strokeStyle = '#4a3322'; g.lineWidth = 4; g.beginPath(); g.moveTo(x + s * (e - 10), y - (adult ? 19 : 24)); g.quadraticCurveTo(x + s * e, y - (adult ? 24 : 29), x + s * (e + 11), y - (adult ? 18 : 22)); g.stroke(); g.fillStyle = 'rgba(255,120,110,.42)'; g.beginPath(); g.ellipse(x + s * 41, y + 21, 11, 7, 0, 0, 7); g.fill(); });
    g.strokeStyle = '#a8463c'; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); g.arc(x, y + 20, 13, .35, Math.PI - .35); g.stroke(); g.fillStyle = 'rgba(190,110,80,.5)'; g.beginPath(); g.ellipse(x, y + 13, 4, 3, 0, 0, 7); g.fill();
    var t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
  }
  P.init = function (three, scene) {
    T = three; M = new T.Matrix4(); U = new T.Matrix4(); A1 = new T.Matrix4(); A2 = new T.Matrix4(); col = new T.Color();
    var cyl = function (a, b, h, y, n) { var g = new T.CylinderGeometry(a, b, h, n || 9); g.translate(0, y, 0); return g; }, sph = function (r, x, y, z, sx, sy, sz, a, b) { var g = new T.SphereGeometry(r, a || 12, b || 9); g.scale(sx || 1, sy || 1, sz || 1); g.translate(x || 0, y || 0, z || 0); return g; };
    var tor = new T.LatheGeometry([[0, .425], [.098, .425], [.103, .5], [.094, .62], [.09, .69], [.055, .75], [.034, .77], [0, .77]].map(function (p) { return new T.Vector2(p[0], p[1]); }), 12); tor.scale(1, 1, .76);
    var vest = new T.LatheGeometry([[.1, .435], [.117, .47], [.116, .52], [.108, .62], [.106, .68], [.078, .735], [.05, .752]].map(function (p) { return new T.Vector2(p[0], p[1]); }), 14); vest.scale(1, 1, .8);
    var shoe = new T.BoxGeometry(.078, .05, .13); shoe.translate(0, -.405, .022);
    var hair = function () { var g = new T.SphereGeometry(.127, 14, 9, 0, 6.2832, 0, 1.72); g.rotateX(-.5); g.translate(0, .012, -.008); return g; };
    var lash = function () { var g = new T.CylinderGeometry(.119, .122, .05, 12, 1, true, -1.05, 2.1); g.translate(0, .066, 0); return g; };
    var back = new T.CylinderGeometry(.118, .125, .2, 12, 1, false, Math.PI / 2, Math.PI); back.translate(0, -.075, -.012);
    var geo = {
      torso: [tor], legL: [[cyl(.045, .037, .4, -.2)], [shoe, .28]], arm: [cyl(.034, .03, .13, -.06, 7)], hand: [[cyl(.025, .021, .15, -.19, 7)], [sph(.029, 0, -.28, 0, 1, 1, 1, 7, 6)]],
      head: [sph(.118, 0, 0, 0, 1, 1.02, .97, 18, 13)], ear: [[sph(.026, -.117, -.005, 0, .6, 1, 1, 6, 5)], [sph(.026, .117, -.005, 0, .6, 1, 1, 6, 5)]],
      h0: [[hair()], [lash()]], h1: [[hair()], [lash()], [back]], h2: [[hair()], [lash()], [sph(.05, 0, .05, -.15)], [sph(.045, 0, -.03, -.17, .8, 1.7, .8)]], h3: [[hair()], [lash()], [sph(.055, 0, .125, -.05)]],
      glove: [[sph(.062, 0, -.27, 0, 1, 1.15, 1, 9, 7)]],
      vest: [vest], suit: [[new T.BoxGeometry(.05, .16, .012)]], tie: [[new T.BoxGeometry(.02, .15, .012)]],
      skirt: [cyl(.09, .155, .17, .375, 12)],
      glass: [[new T.TorusGeometry(.03, .005, 5, 12)], [new T.TorusGeometry(.03, .005, 5, 12)], [new T.BoxGeometry(.03, .006, .006)]]
    };
    geo.suit[0][0].rotateX(-.12); geo.suit[0][0].translate(0, .655, .068); geo.tie[0][0].rotateX(-.12); geo.tie[0][0].translate(0, .645, .074);
    geo.glass[0][0].translate(-.04, .002, .114); geo.glass[1][0].translate(.04, .002, .114); geo.glass[2][0].translate(0, .004, .118);
    var L = new T.MeshLambertMaterial({ vertexColors: true }), F0 = new T.MeshLambertMaterial({ map: face(0) }), F1 = new T.MeshLambertMaterial({ map: face(1) });
    var add = function (k, g, m, mx) { var o = new T.InstancedMesh(g, m, mx || (k.slice(0, 3) === 'leg' || k === 'arm' || k === 'hand' || k === 'glove' ? MAX * 2 : MAX)); o.frustumCulled = false; o.count = 0; o.instanceMatrix.setUsage(T.DynamicDrawUsage); o.setColorAt(0, col); scene.add(o); parts[k] = { m: o, n: 0 }; };
    for (var k in geo) { var g = merge(geo[k].map(function (e) { return Array.isArray(e) ? e : [e]; })); if (k === 'head') { add('head', g, F0); add('headA', g.clone(), F1); } else add(k, g, L); }
    var sh = new T.CircleGeometry(.24, 14); sh.rotateX(-Math.PI / 2); P.kit = { put: put, add: function (k, gs, n) { add(k, merge(gs), L, n); } }; add('shadow', sh, new T.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: .22, depthWrite: false }));
  };
  function put(k, m, c) { var p = parts[k]; if (p.n >= p.m.instanceMatrix.count) return; p.m.setMatrixAt(p.n, m); if (c != null) { col.setHex(c); p.m.setColorAt(p.n, col); } p.n++; }
  function rx(m, a, x, y, z) { var c = Math.cos(a), s = Math.sin(a); return m.set(1, 0, 0, x, 0, c, -s, y, 0, s, c, z, 0, 0, 0, 1); }
  function rxz(m, a, b, x, y, z) { var ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b); return m.set(cb, -sb, 0, x, ca * sb, ca * cb, -sa, y, sa * sb, sa * cb, ca, z, 0, 0, 0, 1); }
  P.draw = function (cam, t, fx, fy, fz) {
    var k, i; fx = fx || 0; fy = fy || 0; fz = fz || 0; for (k in parts) parts[k].n = 0;
    var LS = P.only || P.list; for (i = 0; i < LS.length; i++) {
      var a = LS[i]; if (a.hide) continue; var dx = a.x - cam.x, dz = a.z - cam.z; if (dx * fx + dz * fz + (a.y - cam.y) * fy < -2.5 || dx * dx + dz * dz > 9000 || Math.abs(a.y - cam.y) > (cam.y > 8 && a.y < 2 && fy < -.15 ? 30 : 7) && dx * dx + dz * dz > 100) continue;
      var h = a.h, c = Math.cos(a.ry), s = Math.sin(a.ry), y = a.y + (a.jump || 0), sit = a.sit ? .19 * h : 0, w = a.wide || 1;
      M.set(c * h * w, 0, s * h * w, a.x, 0, h, 0, y - sit + .0, -s * h * w, 0, c * h * w, a.z, 0, 0, 0, 1);
      A1.makeTranslation(a.x, a.y + .03, a.z); put('shadow', A1);
      if (a.mo && P.moDraw && P.moDraw(a, M, t)) continue;   // 축구 선수 몸동작 (school-soccer.js)
      if (a.roll) { A1.makeTranslation(0, .06, 0); M.multiply(A1); A1.makeRotationZ(a.roll); M.multiply(A1); } if (a.slide) { A1.makeRotationX(-1.12 * a.slide); M.multiply(A1); }
      var sp = a.spd || 0, sw = Math.min(1, sp / 2.2) * .75, ph = a.ph, l = Math.sin(ph) * sw, lx = a.sit ? -1.5 : 0;
      for (var q = -1; q <= 1; q += 2) { rx(A1, a.sit ? lx : q * l + (a.kick && q > 0 ? -Math.sin(a.kick * 3.1416) * 1.6 : 0) + (a.slide && q > 0 ? -.35 : 0), q * .05, .435, 0); A2.multiplyMatrices(M, A1); put('legL', A2, a.pants); }
      var bow = (a.bow || (a.box ? (a.lean ? -.16 : (a.punch || 0) * .3) : 0)) + (a.run ? Math.min(.24, sp * .045) : 0); rx(A1, bow, 0, 0, 0); if (bow) { A2.makeTranslation(0, .43, 0); U.multiplyMatrices(M, A2).multiply(A1); A2.makeTranslation(0, -.43, 0); U.multiply(A2); } else U.copy(M);
      put('torso', U, a.shirt); if (a.vest) put('vest', U, a.vest); if (a.skirt) put('skirt', U, a.skirt); if (a.boss) { put('suit', U, 0xffffff); put('tie', U, 0xb1303c); }
      for (q = -1; q <= 1; q += 2) { var ar = -q * l * .9 - bow * .4, sp2 = q * .13; if (a.run) ar *= 1.25; if (a.sit) ar = -.7; if (a.reach) { ar = -2.7; sp2 = q * .12; } if (a.grip) { ar = -1.2; sp2 = -q * .1; } if (a.clap) { ar = -1.25; sp2 = -q * (.25 + Math.sin(t * 13 + i) * .2); } if (a.wave && q > 0) { ar = -2.75; sp2 = .25 + Math.sin(t * 9) * .3; } if (a.cheer) { ar = -2.8; sp2 = q * (.3 + Math.sin(t * 10 + i) * .2); } if (a.point && q > 0) { ar = -1.35 + Math.sin(t * 2) * .12; sp2 = .5; } if (a.box) { var pn = a.pq === q ? a.punch || 0 : 0; ar = a.guard > 0 ? -2.15 : a.lean && a.pq !== q ? -.7 : -1.75 + pn * .22; sp2 = a.guard > 0 ? -q * .42 : -q * (.3 - pn * .2); } rxz(A1, ar, sp2, q * .112, .712, a.box ? .03 + (a.pq === q ? a.punch || 0 : 0) * .16 : 0); A2.multiplyMatrices(U, A1); put('arm', A2, a.shirt); put('hand', A2, a.skin); if (a.glove && (a.box || a.gk)) put('glove', A2, a.glove); }
      var hs = a.adult ? .84 : 1.06, nod = (a.nod || 0) + Math.sin(t * 1.3 + i) * .03; rx(A1, nod, 0, a.adult ? .855 : .872, .004); U.multiply(A1); A1.makeScale(hs / w, hs, hs / w); U.multiply(A1);
      put(a.adult ? 'headA' : 'head', U, a.skin); put('ear', U, a.skin); put('h' + a.hair, U, a.hairC); if (a.glasses) put('glass', U, 0x222222);
    }
    for (k in parts) { var o = parts[k]; o.m.count = o.n; o.m.instanceMatrix.needsUpdate = true; if (o.m.instanceColor) o.m.instanceColor.needsUpdate = true; }
  };
  var SK = [0xf6cfa9, 0xf1c39a, 0xfad8b8, 0xe9b88c], HC = [0x241a15, 0x2e211a, 0x3b2a1f, 0x1b1614], KC = [0xe4574c, 0x3f7fd0, 0xffd166, 0x57b6a6, 0xff9bb3, 0x8a63c9, 0xf08a4b, 0xf5f5f0, 0x7cc4ee, 0x9ad06a], PC = [0x3a4a6b, 0x55606b, 0x2f3b4a, 0x7a6a55, 0x4a6fa5];
  P.kid = function (r, h) { var g = r() < .5, o = { x: 0, y: 0, z: 0, ry: r() * 6.28, h: h || 1.35, ph: r() * 6, spd: 0, girl: g, skin: SK[r() * 4 | 0], shirt: KC[r() * 10 | 0], pants: PC[r() * 5 | 0], hairC: HC[r() * 4 | 0], hair: g ? 1 + (r() * 2 | 0) : 0, id: 'k' }; if (g && r() < .45) { o.skirt = KC[r() * 10 | 0]; o.pants = 0xf3e6da; } return o; };
  // 선생님: 남자 180cm, 여자 170cm
  P.teacher = function (r, boss, girl) { var f = !boss && (r() < .5 || !!girl), o = { x: 0, y: 0, z: 0, ry: 0, h: f ? 1.70 : 1.80, ph: 0, spd: 0, adult: 1, girl: f, skin: SK[r() * 4 | 0], shirt: f ? [0xf4efe2, 0xe9a7b5, 0x9fc6d8, 0xc7b3e2, 0xf0c98a][r() * 5 | 0] : [0xdfe9f4, 0x3f5c86, 0x5a7a6a, 0x8a5a4a, 0x4a4f5a][r() * 5 | 0], pants: f ? [0x3a3f4a, 0x5b4a63, 0x2f4858][r() * 3 | 0] : 0x2f3742, hairC: HC[r() * 4 | 0], hair: f ? 1 + (r() * 3 | 0) : 0, glasses: r() < .4 }; if (f && r() < .5) { o.skirt = o.pants; o.pants = 0xe9cdb5; } if (boss) { o.shirt = 0x26334d; o.pants = 0x26334d; o.hairC = 0xb9bcc0; o.glasses = true; o.wide = 1.08; o.boss = true; } return o; };
  P.add = function (a) { P.list.push(a); return a; };
  P.remove = function (a) { var i = P.list.indexOf(a); if (i >= 0) P.list.splice(i, 1); };
})();
