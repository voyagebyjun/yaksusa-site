/* 체험 모드: Supabase 연결 전, 이 브라우저(localStorage)에만 저장되는 가짜 데이터 */
(function () {
  'use strict';
  var KEY = 'yaksusa_demo2';
  try { localStorage.removeItem('yaksusa_demo'); } catch (e) {} // 예전 체험 데이터(예시 글·사진 설명)는 지움
  function photos() {
    return (window.YAKSUSA_PHOTO_SEED || []).map(function (p, i) { var o = {}; for (var k in p) o[k] = p[k]; o.id = 1000 + i; return o; });
  }
  function seed() {
    return {
      nextId: 100,
      services: [],
      notices: [],
      history: [],
      photos: photos(),
      events: []
    };
  }
  window.YaksusaDemo = {
    active: function () { return !!localStorage.getItem(KEY); },
    load: function () {
      try { var d = JSON.parse(localStorage.getItem(KEY)); if (d) { if (!d.photos) d.photos = photos(); if (!d.history) d.history = []; return d; } } catch (e) {}
      var s = seed(); localStorage.setItem(KEY, JSON.stringify(s)); return s;
    },
    save: function (d) { localStorage.setItem(KEY, JSON.stringify(d)); }, // 공간이 모자라면 오류를 던짐
    clear: function () { localStorage.removeItem(KEY); }
  };
})();
