/* 수호의 프로그램 앱 안에서 열렸을 때만 움직인다(크롬·클로드 버전에서는 아무 일도 하지 않음).
 * 1) 학교 게임의 기록을 휴대폰의 내장 저장공간/Download/Jay games 에 저장하고, 열 때 거기서 불러온다
 * 2) 앱 안 화면에는 없는 글 읽기(speechSynthesis)를 기기의 글 읽기로 이어 준다
 * 짝: sooho-program-list 저장소 android/…/GamesActivity.java */
(function () {
  'use strict';
  if (!/ JayGames\//.test(navigator.userAgent)) return;
  function ask(o) { try { return window.prompt('jay-games', JSON.stringify(o)); } catch (e) { return null; } }
  if (!/^ok/.test(ask({ c: 'hi' }) || '')) return;
  var UK = 'jaey-school-users', RK = 'jaey-school-u-', PRE = '양지초등학교 ', LIST = PRE + '사용자 목록.json', wait = {}, last = {}, tm = 0, A = window.JayApp = {};
  function hash(t) { var h = 2166136261; for (var i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); }
  function fileOf(k) { if (k === UK) return LIST; if (k.indexOf(RK) !== 0) return null; var n = k.slice(RK.length), s = n.replace(/[^가-힣A-Za-z0-9]/g, ''); return PRE + '기록 ' + (s === n && s ? s : (s || 'x') + '-' + hash(n)) + '.json'; }
  function parse(t) { try { return JSON.parse(t); } catch (e) { return null; } }
  // 열 때: 폴더의 기록이 더 새것이면 가져온다
  try {
    var set0 = Storage.prototype.setItem, L = parse(ask({ c: 'list' })) || [];
    L.filter(function (n) { return n.indexOf(PRE + '사용자 목록') === 0 && !/ new\.json$/.test(n); }).forEach(function (n) { var f = parse(ask({ c: 'read', n: n })), h = parse(localStorage.getItem(UK)) || []; if (f && Array.isArray(f.users)) { f.users.forEach(function (u) { if (u && u.n && !h.some(function (v) { return v && v.n === u.n; })) h.push({ n: String(u.n).slice(0, 8), g: u.g ? 1 : 0, here: 1 }); }); if (h.length) set0.call(localStorage, UK, JSON.stringify(h)); } });
    L.forEach(function (n) { if (n.indexOf(PRE + '기록 ') !== 0 || / new\.json$/.test(n)) return; var d = parse(ask({ c: 'read', n: n })), r = d && d.record; if (!r || typeof d.name !== 'string') return; var k = RK + d.name, m = parse(localStorage.getItem(k)); if (!m || (+r.ts || 0) > (+m.ts || 0)) set0.call(localStorage, k, JSON.stringify(r)); });
    // 저장할 때: 게임이 기기 안에 적는 것을 그대로 폴더에도 적는다(3초에 한 번으로 모아서)
    Storage.prototype.setItem = function (k, v) { set0.apply(this, arguments); if (this === localStorage && fileOf(String(k))) { wait[k] = 1; if (!tm) tm = setTimeout(A.flush, 3000); } };
    for (var i = 0; i < localStorage.length; i++) { var k0 = localStorage.key(i); if (fileOf(k0)) wait[k0] = 1; } tm = setTimeout(function () { A.flush(); }, 1500);
  } catch (e) { }
  A.flush = function () { clearTimeout(tm); tm = 0; Object.keys(wait).forEach(function (k) { delete wait[k]; var v = parse(localStorage.getItem(k)); if (!v) return; var t = JSON.stringify(k === UK ? { users: v } : { name: k.slice(RK.length), record: v }); if (last[k] === t) return; if (ask({ c: 'write', n: fileOf(k), t: t }) === 'ok') last[k] = t; }); };
  document.addEventListener('visibilitychange', function () { if (document.hidden) A.flush(); }); addEventListener('pagehide', function () { A.flush(); });
  // 글 읽기
  if (!('speechSynthesis' in window) || !window.SpeechSynthesisUtterance) {
    var on = {}, id = 0, VO = null, at = 0;
    window.SpeechSynthesisUtterance = function (t) { this.text = String(t == null ? '' : t); this.lang = ''; this.rate = 1; this.voice = null; };
    var SS = { get speaking() { return Object.keys(on).length > 0; }, pending: false, paused: false, addEventListener: function () { }, removeEventListener: function () { }, pause: function () { }, resume: function () { },
      getVoices: function () { if ((!VO || !VO.length) && Date.now() - at > 700) { at = Date.now(); VO = String(ask({ c: 'voice' }) || '').split(' ').filter(Boolean).map(function (l) { return { lang: l === 'ko' ? 'ko-KR' : 'en-US', name: l === 'ko' ? '기기 한국어' : '기기 영어', localService: true, default: l === 'ko' }; }); } return VO || []; },
      speak: function (u) { var i = ++id; on[i] = u; if (ask({ c: 'say', t: u.text, l: u.lang || (u.voice && u.voice.lang) || 'ko-KR', r: u.rate || 1, i: i }) !== 'ok') setTimeout(function () { A.said(i, false); }, 0); },
      cancel: function () { if (Object.keys(on).length) { on = {}; ask({ c: 'hush' }); } } };
    try { Object.defineProperty(window, 'speechSynthesis', { value: SS, configurable: true }); } catch (e) { window.speechSynthesis = SS; }
    A.said = function (i, ok) { var u = on[i]; if (!u) return; delete on[i]; var f = ok ? u.onend : u.onerror; if (f) f.call(u, { type: ok ? 'end' : 'error' }); };
  } else A.said = function () { };
})();
