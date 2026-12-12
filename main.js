/* 약수사 홈페이지 공통 스크립트: 메뉴, 첫 화면 계절 슬라이드, 사진 크게 보기 */
(function () {
  'use strict';
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ── 모바일 메뉴 ── */
  var burger = document.getElementById('burger');
  var menu = document.getElementById('menu');
  if (burger && menu) {
    var setMenu = function (open) {
      menu.classList.toggle('open', open);
      burger.setAttribute('aria-expanded', open);
      burger.setAttribute('aria-label', open ? '메뉴 닫기' : '메뉴 열기');
      burger.textContent = open ? '×' : '☰';
    };
    burger.addEventListener('click', function () { setMenu(!menu.classList.contains('open')); });
    menu.addEventListener('click', function (e) { if (e.target.tagName === 'A') setMenu(false); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && menu.classList.contains('open')) { setMenu(false); burger.focus(); }
    });
    document.addEventListener('click', function (e) {
      if (menu.classList.contains('open') && !menu.contains(e.target) && !burger.contains(e.target)) setMenu(false);
    });
  }

  /* ── 첫 화면 계절 슬라이드 ── */
  var slides = document.querySelectorAll('.hero .slide');
  var dots = document.getElementById('dots');
  if (slides.length && dots) {
    var tag = document.getElementById('seasonTag');
    var line = document.getElementById('seasonLine');
    var cur = 0, timer = null;

    // 첫 장만 바로 받고, 나머지는 페이지가 다 열린 뒤에 받는다
    var loadSlide = function (s) {
      if (s.dataset.srcset) { s.srcset = s.dataset.srcset; s.removeAttribute('data-srcset'); }
      if (s.dataset.src) { s.src = s.dataset.src; s.removeAttribute('data-src'); }
    };
    window.addEventListener('load', function () { slides.forEach(loadSlide); });

    slides.forEach(function (s, i) {
      var b = document.createElement('button');
      b.type = 'button';
      b.textContent = s.dataset.season;
      b.setAttribute('aria-label', s.dataset.season + ' 사진 보기');
      b.setAttribute('aria-pressed', i === 0 ? 'true' : 'false');
      b.addEventListener('click', function () { go(i); start(); });
      dots.appendChild(b);
    });
    var go = function (i) {
      slides[cur].classList.remove('on');
      dots.children[cur].classList.remove('on');
      dots.children[cur].setAttribute('aria-pressed', 'false');
      cur = (i + slides.length) % slides.length;
      loadSlide(slides[cur]);
      slides[cur].classList.add('on');
      dots.children[cur].classList.add('on');
      dots.children[cur].setAttribute('aria-pressed', 'true');
      if (tag) tag.textContent = slides[cur].dataset.season;
      if (line) line.textContent = slides[cur].dataset.line;
    };
    var start = function () {
      clearInterval(timer);
      if (!reduceMotion) timer = setInterval(function () { go(cur + 1); }, 5000);
    };
    dots.children[0].classList.add('on');
    start();
  }

  /* ── 사진 크게 보기 (data-full 이 달린 버튼 전부) ── */
  var items = Array.prototype.slice.call(document.querySelectorAll('[data-full]'));
  if (!items.length) return;

  var lb = document.createElement('div');
  lb.className = 'lb';
  lb.setAttribute('role', 'dialog');
  lb.setAttribute('aria-modal', 'true');
  lb.setAttribute('aria-label', '사진 크게 보기');
  lb.innerHTML =
    '<button type="button" class="lb-btn x" aria-label="닫기">×</button>' +
    '<button type="button" class="lb-btn prev" aria-label="이전 사진">‹</button>' +
    '<figure><img alt=""><figcaption><span class="cap"></span><span class="count"></span></figcaption></figure>' +
    '<button type="button" class="lb-btn next" aria-label="다음 사진">›</button>';
  document.body.appendChild(lb);

  var img = lb.querySelector('img'), cap = lb.querySelector('.cap'), count = lb.querySelector('.count');
  var btnClose = lb.querySelector('.x'), idx = 0, opener = null;

  var show = function (i) {
    idx = (i + items.length) % items.length;
    var it = items[idx], thumb = it.querySelector('img');
    img.src = it.dataset.full;
    img.alt = thumb ? thumb.alt : '';
    cap.textContent = it.dataset.caption || (thumb ? thumb.alt : '');
    count.textContent = (idx + 1) + ' / ' + items.length;
    // 옆 사진 미리 받아 두기
    [idx + 1, idx - 1].forEach(function (j) {
      var n = items[(j + items.length) % items.length];
      (new Image()).src = n.dataset.full;
    });
  };
  var open = function (i, from) {
    opener = from || null;
    show(i);
    lb.classList.add('open');
    document.documentElement.classList.add('lb-lock');
    btnClose.focus();
  };
  var close = function () {
    lb.classList.remove('open');
    document.documentElement.classList.remove('lb-lock');
    img.removeAttribute('src');
    if (opener) opener.focus();
  };

  items.forEach(function (b, i) {
    b.addEventListener('click', function () { open(i, b); });
  });
  btnClose.addEventListener('click', close);
  lb.querySelector('.prev').addEventListener('click', function (e) { e.stopPropagation(); show(idx - 1); });
  lb.querySelector('.next').addEventListener('click', function (e) { e.stopPropagation(); show(idx + 1); });
  lb.addEventListener('click', function (e) { if (e.target === lb || e.target.tagName === 'FIGURE') close(); });

  document.addEventListener('keydown', function (e) {
    if (!lb.classList.contains('open')) return;
    if (e.key === 'Escape') close();
    else if (e.key === 'ArrowLeft') show(idx - 1);
    else if (e.key === 'ArrowRight') show(idx + 1);
    else if (e.key === 'Tab') {
      // 대화상자 안에서만 포커스가 돌도록
      var f = lb.querySelectorAll('button'), first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });

  // 휴대폰: 좌우로 밀어서 넘기기
  var sx = 0, sy = 0;
  lb.addEventListener('touchstart', function (e) { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
  lb.addEventListener('touchend', function (e) {
    var dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) show(idx + (dx < 0 ? 1 : -1));
  }, { passive: true });
})();
