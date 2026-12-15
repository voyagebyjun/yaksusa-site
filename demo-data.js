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
      services: [
        { id: 1, kind: '법회', name: '신중기도 법회', day_text: '매월 음력 초하루', time_text: '오전 11시', show_home: true, sort: 1 },
        { id: 2, kind: '법회', name: '화요 관음기도', day_text: '매주 화요일', time_text: '오전 11시', show_home: true, sort: 2 }
      ],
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
