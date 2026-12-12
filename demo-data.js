/* 체험 모드: Supabase 연결 전, 이 브라우저(localStorage)에만 저장되는 가짜 데이터 */
(function () {
  'use strict';
  var KEY = 'yaksusa_demo';
  var today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
  function plusDays(n) { return new Date(Date.now() + 9 * 3600e3 + n * 864e5).toISOString().slice(0, 10); }
  function photos() {
    return (window.YAKSUSA_PHOTO_SEED || []).map(function (p, i) { var o = {}; for (var k in p) o[k] = p[k]; o.id = 1000 + i; return o; });
  }
  function seed() {
    var id = 0, svc = function (kind, name, day, time, home, sort) {
      return { id: ++id, kind: kind, name: name, day_text: day, time_text: time, show_home: home, sort: sort };
    };
    return {
      nextId: 100,
      services: [
        svc('법회', '초하루 법회', '매월 음력 1일', '', true, 1),
        svc('법회', '보름 법회', '매월 음력 15일', '', true, 2),
        svc('법회', '지장재일', '매월 음력 18일', '', true, 3),
        svc('법회', '관음재일', '매월 음력 24일', '', false, 4),
        svc('법회', '부처님오신날', '음력 4월 8일', '연등 접수는 종무소로 문의', true, 5),
        svc('기도', '상시 기도', '언제든 접수', '', false, 1),
        svc('기도', '백일 기도', '입재일 확인', '', false, 2),
        svc('기도', '입시 기도', '입재일 확인', '', false, 3),
        svc('기도', '천도재', '종무소 상담', '', false, 4)
      ],
      notices: [{ id: 50, title: '홈페이지를 새로 열었습니다', body: '약수사 소식과 법회 일정을 이곳에서 알려드립니다.', posted_on: today, pinned: false }],
      photos: photos(),
      events: [{ id: 60, event_date: plusDays(7), title: '예시 일정 (지워도 됩니다)', note: '오전 10시' }]
    };
  }
  window.YaksusaDemo = {
    active: function () { return !!localStorage.getItem(KEY); },
    load: function () {
      try { var d = JSON.parse(localStorage.getItem(KEY)); if (d) { if (!d.photos) d.photos = photos(); return d; } } catch (e) {}
      var s = seed(); localStorage.setItem(KEY, JSON.stringify(s)); return s;
    },
    save: function (d) { localStorage.setItem(KEY, JSON.stringify(d)); }, // 공간이 모자라면 오류를 던짐
    clear: function () { localStorage.removeItem(KEY); }
  };
})();
