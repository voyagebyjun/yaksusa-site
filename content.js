/* 관리자 페이지에서 입력한 내용(Supabase)을 홈페이지에 채운다.
   연결 정보가 없거나 불러오기에 실패하면 HTML에 적힌 기본 내용이 그대로 보인다.
   연결 전 체험 모드(demo-data.js)를 켠 브라우저에서는 체험 내용을 보여 준다. */
(function () {
  'use strict';
  var cfg = window.YAKSUSA_CONFIG || {};
  var connected = !!(cfg.supabaseUrl && cfg.supabaseAnonKey);
  var demo = !connected && window.YaksusaDemo && window.YaksusaDemo.active();
  if (!connected && !demo) return;

  var $ = function (id) { return document.getElementById(id); };
  if (!['serviceCards', 'dharmaList', 'prayerList', 'scheduleList', 'noticeList', 'historyList'].some($) && !document.querySelector('[data-photos]')) return;

  function rowsOf(table) {
    if (demo) return Promise.resolve(window.YaksusaDemo.load()[table].slice());
    return fetch(cfg.supabaseUrl.replace(/\/$/, '') + '/rest/v1/' + table + '?select=*', {
      headers: { apikey: cfg.supabaseAnonKey, Authorization: 'Bearer ' + cfg.supabaseAnonKey }
    }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); });
  }
  function by() {
    var keys = arguments;
    return function (a, b) {
      for (var i = 0; i < keys.length; i++) {
        var k = keys[i], desc = k[0] === '-', c = desc ? k.slice(1) : k;
        if (a[c] === b[c]) continue;
        return (a[c] > b[c] ? 1 : -1) * (desc ? -1 : 1);
      }
      return 0;
    };
  }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function clearDraft(node) {
    var sec = node.closest('section');
    var d = sec && sec.querySelector('h2 .draft');
    if (d) d.remove();
  }
  var today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10); // 한국 날짜
  var WEEK = ['일', '월', '화', '수', '목', '금', '토'];
  function md(d) {
    var p = d.split('-').map(Number), w = new Date(Date.UTC(p[0], p[1] - 1, p[2])).getUTCDay();
    return p[1] + '월 ' + p[2] + '일 (' + WEEK[w] + ')';
  }

  /* 법회·기도 */
  if ($('serviceCards') || $('dharmaList') || $('prayerList')) {
    rowsOf('services').then(function (rows) {
      rows.sort(by('sort', 'id'));
      var cards = $('serviceCards');
      if (cards) {
        var home = rows.filter(function (r) { return (r.kind || '법회') === '법회' && r.show_home; });
        if (home.length) {
          cards.replaceChildren();
          home.forEach(function (r) {
            var c = el('div', 'card');
            c.append(el('span', 'day', r.day_text), el('h3', null, r.name), el('p', null, r.time_text || '시간은 종무소로 문의'));
            cards.append(c);
          });
          clearDraft(cards);
          var sec = cards.closest('section');
          if (sec) sec.hidden = false;
        }
      }
      [['dharmaList', '법회'], ['prayerList', '기도']].forEach(function (pair) {
        var list = $(pair[0]);
        if (!list) return;
        var mine = rows.filter(function (r) { return (r.kind || '법회') === pair[1]; });
        if (!mine.length) return;
        list.replaceChildren();
        mine.forEach(function (r) {
          var li = el('li');
          li.append(el('span', null, r.name), el('span', 'meta', [r.day_text, r.time_text].filter(Boolean).join(' · ')));
          list.append(li);
        });
        clearDraft(list);
      });
    }).catch(function () {});
  }

  /* 일정: 오늘 이후 */
  if ($('scheduleList')) {
    rowsOf('events').then(function (rows) {
      rows = rows.filter(function (r) { return r.event_date >= today; }).sort(by('event_date', 'id')).slice(0, 30);
      var list = $('scheduleList');
      list.replaceChildren();
      clearDraft(list);
      if ($('scheduleTitle')) $('scheduleTitle').textContent = '다가오는 일정';
      if (!rows.length) { var li0 = el('li'); li0.append(el('span', 'meta', '등록된 일정이 없습니다.')); list.append(li0); }
      rows.forEach(function (r) {
        var li = el('li'), name = el('span', null, r.title);
        if (r.note) name.append(el('span', 'meta', ' · ' + r.note));
        var t = el('time', null, md(r.event_date));
        t.dateTime = r.event_date;
        li.append(name, t);
        list.append(li);
      });
    }).catch(function () {});
  }

  /* 공지사항 */
  if ($('noticeList')) {
    rowsOf('notices').then(function (rows) {
      rows.sort(by('-pinned', '-posted_on', '-id'));
      var box = $('noticeList');
      box.replaceChildren();
      clearDraft(box);
      if (!rows.length) { box.append(el('p', 'lead', '등록된 공지가 없습니다.')); return; }
      rows.slice(0, 50).forEach(function (r, i) {
        var d = el('details', 'notice'), s = el('summary'), title = el('span', null, r.title);
        if (r.pinned) title.prepend(el('em', 'pin', '중요'));
        var t = el('time', null, r.posted_on.replaceAll('-', '.'));
        t.dateTime = r.posted_on;
        s.append(title, t);
        var body = el('div', 'notice-body');
        (r.body || '').split(/\n+/).filter(function (x) { return x.trim(); }).forEach(function (p) { body.append(el('p', null, p)); });
        d.append(s, body);
        if (i === 0 && r.pinned) d.open = true;
        box.append(d);
      });
    }).catch(function () {});
  }

  /* 연혁 */
  if ($('historyList')) {
    rowsOf('history').then(function (rows) {
      if (!rows.length) return;
      rows.sort(by('sort', 'id'));
      var list = $('historyList');
      list.replaceChildren();
      rows.forEach(function (r) {
        var li = el('li');
        li.append(el('b', null, r.year_text), el('span', null, r.title));
        list.append(li);
      });
    }).catch(function () {});
  }

  /* 사진: 관리자 페이지 사진 탭에서 정한 대로 */
  var photoBoxes = document.querySelectorAll('[data-photos]');
  if (photoBoxes.length) {
    rowsOf('photos').then(function (rows) {
      if (!rows.length) return; // 아직 사진 목록이 없으면 HTML 그대로
      rows.sort(by('sort', 'id'));
      var of = function (sec) { return rows.filter(function (r) { return r.section === sec; }); };
      function ph(r) {
        var b = el('button', 'ph' + (r.wide ? ' wide' : ''));
        b.type = 'button';
        b.dataset.full = r.src;
        var im = el('img');
        im.src = r.thumb || r.src; im.alt = r.alt || ''; im.loading = 'lazy'; im.decoding = 'async';
        b.append(im);
        return b;
      }
      photoBoxes.forEach(function (box) {
        var sec = box.dataset.photos, list = of(sec);
        if (sec === 'hero') {
          if (!list.length) return; // 첫 화면은 비워 두지 않음
          box.replaceChildren();
          list.forEach(function (r, i) {
            var im = el('img', 'slide' + (i === 0 ? ' on' : ''));
            var set = r.thumb && r.thumb !== r.src ? r.thumb + ' 800w, ' + r.src + ' 1600w' : '';
            if (i === 0) { im.src = r.src; if (set) im.srcset = set; }
            else { im.dataset.src = r.src; if (set) im.dataset.srcset = set; }
            im.sizes = '100vw';
            im.alt = r.alt || '';
            im.dataset.season = r.sub || '';
            im.dataset.line = r.caption || '';
            box.append(im);
          });
          if (window.yaksusaInitHero) window.yaksusaInitHero();
          return;
        }
        box.replaceChildren();
        list.forEach(function (r) {
          var b = ph(r);
          if (sec === 'flowers') {
            var n = el('span', 'fname');
            n.append(el('b', null, r.caption), document.createTextNode(r.sub || ''));
            b.append(n);
            box.append(b);
          } else if (sec === 'events') {
            var f = el('figure'), c = el('figcaption');
            c.append(el('b', null, r.caption), el('span', null, r.sub || ''));
            f.append(b, c);
            box.append(f);
          } else {
            box.append(b);
          }
        });
      });
    }).catch(function () {});
  }
})();
