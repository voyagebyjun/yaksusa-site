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

  /* ── 첫 화면 계절 슬라이드 (관리자 사진으로 바뀌면 content.js가 다시 부름) ── */
  var heroTimer = null;
  var loaded = document.readyState === 'complete';
  window.addEventListener('load', function () { loaded = true; document.querySelectorAll('.hero .slide').forEach(loadSlide); });
  function loadSlide(s) {
    if (s.dataset.srcset) { s.srcset = s.dataset.srcset; s.removeAttribute('data-srcset'); }
    if (s.dataset.src) { s.src = s.dataset.src; s.removeAttribute('data-src'); }
  }
  function initHero() {
    var slides = document.querySelectorAll('.hero .slide');
    var dots = document.getElementById('dots');
    if (!slides.length || !dots) return;
    var tag = document.getElementById('seasonTag');
    var line = document.getElementById('seasonLine');
    var cur = 0;
    clearInterval(heroTimer);
    dots.replaceChildren();
    if (loaded) slides.forEach(loadSlide); // 첫 장 말고는 페이지가 다 열린 뒤에 받는다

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
      clearInterval(heroTimer);
      if (!reduceMotion && slides.length > 1) heroTimer = setInterval(function () { go(cur + 1); }, 5000);
    };
    slides.forEach(function (s, i) {
      s.classList.toggle('on', i === 0);
      var b = document.createElement('button');
      b.type = 'button';
      b.textContent = s.dataset.season;
      b.setAttribute('aria-label', s.dataset.season + ' 사진 보기');
      b.setAttribute('aria-pressed', i === 0 ? 'true' : 'false');
      b.addEventListener('click', function () { go(i); start(); });
      dots.appendChild(b);
    });
    dots.children[0].classList.add('on');
    if (tag) tag.textContent = slides[0].dataset.season;
    if (line) line.textContent = slides[0].dataset.line;
    start();
  }
  window.yaksusaInitHero = initHero;
  initHero();

  /* ── 사진 크게 보기 (data-full 이 달린 버튼 전부, 나중에 바뀐 사진도) ── */
  var lb = null, img, cap, count, btnClose, idx = 0, opener = null, items = [];

  function build() {
    lb = document.createElement('div');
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
    img = lb.querySelector('img'); cap = lb.querySelector('.cap'); count = lb.querySelector('.count');
    btnClose = lb.querySelector('.x');
    btnClose.addEventListener('click', close);
    lb.querySelector('.prev').addEventListener('click', function (e) { e.stopPropagation(); show(idx - 1); });
    lb.querySelector('.next').addEventListener('click', function (e) { e.stopPropagation(); show(idx + 1); });
    lb.addEventListener('click', function (e) { if (e.target === lb || e.target.tagName === 'FIGURE') close(); });
    var sx = 0, sy = 0; // 휴대폰: 좌우로 밀어서 넘기기
    lb.addEventListener('touchstart', function (e) { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
    lb.addEventListener('touchend', function (e) {
      var dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) show(idx + (dx < 0 ? 1 : -1));
    }, { passive: true });
  }
  function show(i) {
    idx = (i + items.length) % items.length;
    var it = items[idx], thumb = it.querySelector('img');
    img.src = it.dataset.full;
    img.alt = thumb ? thumb.alt : '';
    cap.textContent = it.dataset.caption || (thumb ? thumb.alt : '');
    count.textContent = (idx + 1) + ' / ' + items.length;
    [idx + 1, idx - 1].forEach(function (j) { (new Image()).src = items[(j + items.length) % items.length].dataset.full; });
  }
  function open(b) {
    if (!lb) build();
    items = Array.prototype.slice.call(document.querySelectorAll('[data-full]'));
    opener = b;
    show(items.indexOf(b));
    lb.classList.add('open');
    document.documentElement.classList.add('lb-lock');
    btnClose.focus();
  }
  function close() {
    lb.classList.remove('open');
    document.documentElement.classList.remove('lb-lock');
    img.removeAttribute('src');
    if (opener && document.contains(opener)) opener.focus();
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-full]');
    if (b) open(b);
  });
  document.addEventListener('keydown', function (e) {
    if (!lb || !lb.classList.contains('open')) return;
    if (e.key === 'Escape') close();
    else if (e.key === 'ArrowLeft') show(idx - 1);
    else if (e.key === 'ArrowRight') show(idx + 1);
    else if (e.key === 'Tab') { // 대화상자 안에서만 포커스가 돌도록
      var f = lb.querySelectorAll('button'), first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });
})();
