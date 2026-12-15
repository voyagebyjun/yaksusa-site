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
      history: [
        { id: 11, year_text: '1974년', title: '경북고등학교 졸업', sort: 1 },
        { id: 12, year_text: '1978년', title: '동국대학교 불교대학 졸업', sort: 2 },
        { id: 13, year_text: '1980년', title: '고려대학교 교육대학원 상담심리 졸업 (교육학 석사)', sort: 3 },
        { id: 14, year_text: '', title: '조계종 국제포교사 · 중앙포교사 역임', sort: 4 },
        { id: 15, year_text: '', title: '인천 능인사 주지 역임', sort: 5 },
        { id: 16, year_text: '1989년~', title: '약수사 주지 (현)', sort: 6 }
      ],
      photos: photos(),
      events: []
    };
  }
  window.YaksusaDemo = {
    active: function () { return !!localStorage.getItem(KEY); },
    load: function () {
      try { var d = JSON.parse(localStorage.getItem(KEY)); if (d) { if (!d.photos) d.photos = photos(); if (!d.history) d.history = seed().history; return d; } } catch (e) {}
      var s = seed(); localStorage.setItem(KEY, JSON.stringify(s)); return s;
    },
    save: function (d) { localStorage.setItem(KEY, JSON.stringify(d)); }, // 공간이 모자라면 오류를 던짐
    clear: function () { localStorage.removeItem(KEY); }
  };
})();
