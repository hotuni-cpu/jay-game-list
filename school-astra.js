/* 아스트라 이음줄: 컴퓨터의 「아스트라 이음이」 창에게 묻는다.
 * 길: 수호의 공유 서버(sooho-sound)의 신호 통로. 합주 앱은 모르는 종류(t:'edu')를 그냥 지나친다. 글은 잠가서 보낸다. */
(function () {
  'use strict';
  var A = window.STUDY_ASTRA = { ready: false, state: '' }, key = null, mcp = null, E = new TextEncoder(), D = new TextDecoder(), C = window.crypto && crypto.subtle;
  function b64(u) { var s = ''; for (var i = 0; i < u.length; i++) s += String.fromCharCode(u[i]); return btoa(s); }
  function un64(s) { s = atob(s); var u = new Uint8Array(s.length); for (var i = 0; i < u.length; i++) u[i] = s.charCodeAt(i); return u; }
  function join(a, b) { var u = new Uint8Array(a.length + b.length); u.set(a); u.set(b, a.length); return u; }
  function mk(raw) { return C.importKey('raw', raw, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']); }
  async function mac(k, d) { return new Uint8Array(await C.sign('HMAC', k, d)); }
  A._key = async function (hex) { var r = new Uint8Array(hex.match(/../g).map(function (x) { return parseInt(x, 16); })), k = await mk(r); key = { e: await mk(await mac(k, E.encode('enc'))), m: await mk(await mac(k, E.encode('mac'))) }; };
  async function xor(n, d) { var o = new Uint8Array(d.length), i, j; for (i = 0; i * 32 < d.length; i++) { var c = new Uint8Array(4); new DataView(c.buffer).setUint32(0, i); var s = await mac(key.e, join(n, c)); for (j = 0; j < 32 && i * 32 + j < d.length; j++) o[i * 32 + j] = d[i * 32 + j] ^ s[j]; } return o; }
  A._seal = async function (o) { var n = crypto.getRandomValues(new Uint8Array(16)), c = join(n, await xor(n, E.encode(JSON.stringify(o)))); return b64(join(c, (await mac(key.m, c)).slice(0, 16))); };
  A._open = async function (s) { try { var u = un64(s), c = u.slice(0, -16), t = (await mac(key.m, c)).slice(0, 16), z = 0; if (u.length < 33) return null; for (var i = 0; i < 16; i++) z |= t[i] ^ u[u.length - 16 + i]; return z ? null : JSON.parse(D.decode(await xor(c.slice(0, 16), c.slice(16)))); } catch (e) { return null; } };
  function id() { return b64(crypto.getRandomValues(new Uint8Array(9))).replace(/[+/]/g, '0'); }
  A._net = async function (m, p, body) {
    var a = { method: m, path: p }; if (body) { a.body = b64(E.encode(body)); a.contentType = 'text/plain'; }
    var r = await mcp.callTool('sooho-sound', 'request', a, { cache: false }), v = r && r.payload != null ? r.payload : r; if (typeof v === 'string') v = JSON.parse(v);
    if (v && v.body != null) { v = typeof v.body === 'string' ? v.body : JSON.stringify(v.body); try { v = JSON.parse(v); } catch (e) { v = JSON.parse(D.decode(un64(v))); } } return v;
  };
  async function trip(o, ms, signal) {
    var re = id(), t = JSON.stringify(o), P = [], i, end = Date.now() + ms, since = '', got = {}; for (i = 0; i < t.length || !i; i += 700) P.push(t.slice(i, i + 700));
    for (i = 0; i < P.length; i++) { var s = await A._net('POST', '/band/send', JSON.stringify({ t: 'edu', id: 'e' + id(), to: 'pc', c: await A._seal({ re: re, i: i, n: P.length, p: P[i], at: Date.now() }) })); if (!since && s && s.id) since = s.id; }
    while (Date.now() < end) {
      if (signal && signal.aborted) throw new Error('stop'); var r = await Promise.race([A._net('GET', '/band/wait?since=' + encodeURIComponent(since)), new Promise(function (x) { setTimeout(x, Math.max(1, end - Date.now()), null); })]); if (!r) break; if (r.last) since = r.last;
      for (i = 0; i < (r.msgs || []).length; i++) { var d = r.msgs[i]; if (!d || d.t !== 'edu' || d.to !== 'web') continue; var m = await A._open(d.c); if (!m || m.re !== re) continue; got[m.i] = m.p; if (Object.keys(got).length === m.n) { var z = ''; for (var j = 0; j < m.n; j++) z += got[j]; return JSON.parse(z); } }
      if (!(r.msgs || []).length) await new Promise(function (x) { setTimeout(x, 300); });
    } throw new Error('late');
  }
  A._trip = trip;
  /* 아스트라를 고를 때만 부른다(처음에 연결 허락을 물을 수 있어서 아이가 게임을 열 때는 묻지 않는다) */
  A.hello = async function () { if (!key || !mcp) { A.ready = false; A.state = 'none'; return false; } try { var r = await trip({ k: 'hi' }, 9000); A.ready = !!r.ok; A.state = A.ready ? 'on' : 'off'; } catch (e) { A.ready = false; A.state = e.message === 'late' ? 'off' : 'net'; } return A.ready; };
  A.chat = async function (l, o) { var t = l.map(function (x, i) { return i ? (x.role === 'user' ? '아이: ' : '너: ') + x.content : x.content; }).join('\n\n') + '\n\n위 이야기에 이어서 너의 대답만 써라.'; var r = await trip({ k: 'ask', text: t }, 85000, o && o.signal); if (r.err) { var e = new Error('said'); e.say = r.err; throw e; } return r.text; };
  A.can = function () { return !!(key && mcp); };
  try { if (window.claude && claude.use && C) { claude.use('mcp').then(function (m) { mcp = m; }, function () { }); claude.use('db').then(function (d) { if (d) return d.doc('schoolgame/astra').get().then(function (s) { var v = s && s.data ? (typeof s.data === 'function' ? s.data() : s.data) : null; if (v && /^[0-9a-f]{64}$/.test(v.k)) return A._key(v.k); }); }).catch(function () { }); } } catch (e) { }
  A._mcp = function (m) { mcp = m; };
})();
