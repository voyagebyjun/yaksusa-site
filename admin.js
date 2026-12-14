/* 약수사 관리자 페이지: 로그인 후 공지사항·일정·법회 내용을 쓰고 고치고 지운다 */
const $ = (id) => document.getElementById(id);
const cfg = window.YAKSUSA_CONFIG || {};
const connected = !!(cfg.supabaseUrl && cfg.supabaseAnonKey);

/* 체험 모드: Supabase 대신 이 브라우저에만 저장하는 흉내 클라이언트 */
function demoClient() {
  const D = window.YaksusaDemo;
  const done = (v) => ({ then: (ok) => Promise.resolve(v).then(ok) });
  const FULL = { error: { message: '체험 모드는 브라우저 저장 공간이 작아서 사진을 많이 올릴 수 없어요. 몇 장 지우고 다시 해 보세요. (실제 연결 후에는 괜찮아요)' } };
  const write = (fn) => { const d = D.load(); fn(d); try { D.save(d); return done({ error: null }); } catch (e) { return done(FULL); } };
  const table = (t) => ({
    select() {
      const sorts = [], filters = []; let lim = Infinity;
      const q = {
        eq(col, v) { filters.push([col, v]); return q; },
        order(col, o) { sorts.push([col, o && o.ascending]); return q; },
        limit(n) { lim = n; return q; },
        then(ok) {
          if (t === 'admins') return Promise.resolve({ data: [{ email: '체험' }], error: null }).then(ok);
          const rows = (D.load()[t] || []).filter((r) => filters.every(([c, v]) => r[c] === v));
          rows.sort((a, b) => {
            for (const [c, asc] of sorts) {
              const x = a[c], y = b[c];
              if (x === y) continue;
              return (x > y ? 1 : -1) * (asc ? 1 : -1);
            }
            return 0;
          });
          return Promise.resolve({ data: rows.slice(0, lim), error: null }).then(ok);
        },
      };
      return q;
    },
    insert(row) {
      return write((d) => { d[t] = d[t] || []; d[t].push(Object.assign({ id: d.nextId++ }, row)); });
    },
    update(row) {
      return { eq: (_, id) => write((d) => { Object.assign(d[t].find((x) => x.id === id), row); }) };
    },
    delete() {
      return { eq: (_, id) => write((d) => { d[t] = d[t].filter((x) => x.id !== id); }) };
    },
  });
  return {
    from: table,
    auth: {
      getSession: async () => ({ data: { session: D.active() ? { user: { email: '체험 모드' } } : null } }),
      signOut: async () => {},
      signInWithPassword: async () => ({ error: { message: 'demo' } }),
    },
  };
}

let sb;
if (connected) {
  const { createClient } = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm');
  sb = createClient(cfg.supabaseUrl, cfg.supabaseAnonKey);
} else {
  sb = demoClient();
  $('setupMsg').hidden = false;
  $('demoBox').hidden = false;
  $('demoStartBtn').addEventListener('click', () => { window.YaksusaDemo.load(); refreshSession(); });
  $('demoReset').addEventListener('click', () => {
    if (!confirm('체험하면서 쓴 내용을 모두 지우고 처음 상태로 돌릴까요?')) return;
    window.YaksusaDemo.clear(); window.YaksusaDemo.load(); openTab(tab);
  });
}

const today = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10); // 한국 날짜

/* 항목별 입력칸 정의 */
const TABLES = {
  notices: {
    hint: '소식 → 공지사항에 보입니다. 고정한 글은 맨 위에 나옵니다.',
    order: [['pinned', false], ['posted_on', false], ['id', false]],
    fields: [
      { key: 'title', label: '제목', type: 'text', required: true },
      { key: 'posted_on', label: '날짜', type: 'date', required: true, def: today },
      { key: 'body', label: '내용 (줄을 바꾸면 문단이 나뉩니다)', type: 'textarea' },
      { key: 'pinned', label: '맨 위에 고정', type: 'check' },
    ],
    show: (r) => [(r.pinned ? '<고정> ' : '') + r.title, r.posted_on.replaceAll('-', '.')],
  },
  events: {
    hint: '소식 → 이달의 일정에 오늘 이후 일정이 날짜순으로 보입니다.',
    order: [['event_date', false]],
    fields: [
      { key: 'event_date', label: '날짜', type: 'date', required: true, def: today },
      { key: 'title', label: '일정 이름 (예: 동지 법회)', type: 'text', required: true },
      { key: 'note', label: '시간·메모 (선택, 예: 오전 10시)', type: 'text' },
    ],
    show: (r) => [r.title, r.event_date.replaceAll('-', '.') + (r.note ? ' · ' + r.note : '')],
  },
  services: {
    hint: '법회·기도 페이지에 보입니다. "첫 화면 카드"를 켜면 첫 페이지 정기 법회 칸에도 나옵니다. 순서는 작은 숫자가 먼저입니다.',
    order: [['kind', false], ['sort', true]],
    fields: [
      { key: 'kind', label: '구분', type: 'select', options: ['법회', '기도'], def: () => '법회' },
      { key: 'name', label: '이름 (예: 초하루 법회)', type: 'text', required: true },
      { key: 'day_text', label: '날짜 (예: 매월 음력 1일)', type: 'text' },
      { key: 'time_text', label: '시간·안내 (예: 오전 10시)', type: 'text' },
      { key: 'sort', label: '순서', type: 'number', def: () => 0 },
      { key: 'show_home', label: '첫 화면 카드에 표시', type: 'check' },
    ],
    show: (r) => [`[${r.kind}] ${r.name}`, [r.day_text, r.time_text].filter(Boolean).join(' · ') + (r.show_home ? ' · 첫 화면' : '')],
  },
  history: {
    hint: '소개 → 약수사가 걸어온 길에 위에서부터 차례대로 보입니다. ↑ ↓ 로 순서를 바꿀 수 있습니다.',
    order: [['sort', true], ['id', true]],
    fields: [
      { key: 'year_text', label: '연도 (예: 1965년)', type: 'text', required: true },
      { key: 'title', label: '내용 (예: 대웅전 중창)', type: 'text', required: true },
    ],
    show: (r) => [r.year_text + ' · ' + r.title, ''],
    reorder: true,
  },
  photos: {
    hint: '어느 곳의 사진인지 고른 뒤, 새 사진을 올리거나 목록에서 순서를 바꾸고 고칠 수 있습니다. 사진은 자동으로 알맞은 크기로 줄여서 올라갑니다.',
    order: [['sort', true], ['id', true]],
    filter: {
      key: 'section', label: '어느 곳의 사진',
      options: [
        ['hero', '첫 화면 계절 슬라이드'], ['spring', '사계절 · 봄'], ['summer', '사계절 · 여름'], ['autumn', '사계절 · 가을'],
        ['winter', '사계절 · 겨울'], ['flowers', '경내의 꽃'], ['tour', '소개 · 경내 풍경'], ['events', '법회·기도 · 행사 사진'],
      ],
    },
    fields: (section) => [
      { key: 'file', label: '사진 파일', type: 'file' },
      { key: 'alt', label: '사진 설명 (크게 볼 때 아래에 나옵니다. 예: 눈 덮인 돌계단)', type: 'text', required: true },
      ...({
        hero: [
          { key: 'sub', label: '계절 이름 (버튼에 나옵니다. 예: 봄)', type: 'text', required: true },
          { key: 'caption', label: '한 줄 문구 (예: 소나무 아래 진달래 피는 언덕)', type: 'text' },
        ],
        flowers: [
          { key: 'caption', label: '꽃 이름', type: 'text', required: true },
          { key: 'sub', label: '피는 때 (예: 초여름)', type: 'text' },
        ],
        events: [
          { key: 'caption', label: '제목 (예: 부처님오신날)', type: 'text', required: true },
          { key: 'sub', label: '짧은 설명', type: 'text' },
        ],
      }[section] || []),
      ...(['spring', 'summer', 'autumn', 'winter'].includes(section) ? [{ key: 'wide', label: '가로로 넓게 (두 칸 차지)', type: 'check' }] : []),
    ],
    show: (r) => [r.caption ? `${r.sub ? r.sub + ' · ' : ''}${r.caption}` : r.alt, [r.caption ? r.alt : '', r.wide ? '넓게' : ''].filter(Boolean).join(' · ')],
    thumb: (r) => r.thumb || r.src,
    reorder: true,
  },
};
let filterVal = {};
const fieldsOf = (def) => (typeof def.fields === 'function' ? def.fields(filterVal[tab]) : def.fields);

/* ── 사진 줄이기·올리기 ── */
async function resize(file, max, quality) {
  let bmp;
  try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }); }
  catch (e) { throw new Error('이 사진 형식은 열 수 없어요. JPG나 PNG로 올려 주세요.'); }
  const s = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise((ok) => c.toBlob(ok, 'image/jpeg', quality));
}
const blobToDataUrl = (b) => new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(b); });
const STORE = '/storage/v1/object/public/photos/';
async function uploadImage(file, section) {
  if (!connected) { // 체험 모드: 브라우저에 작게 저장
    const url = await blobToDataUrl(await resize(file, 900, 0.65));
    return { src: url, thumb: '' }; // 작은 사진은 따로 저장하지 않음
  }
  const name = `${section}/${Date.now()}-${Math.random().toString(36).slice(2, 7)}.jpg`;
  const [full, small] = await Promise.all([resize(file, 1600, 0.8), resize(file, 800, 0.75)]);
  for (const [path, blob] of [[name, full], ['thumb/' + name, small]]) {
    const { error } = await sb.storage.from('photos').upload(path, blob, { contentType: 'image/jpeg' });
    if (error) throw new Error('사진을 올리지 못했어요: ' + error.message);
  }
  const url = (p) => sb.storage.from('photos').getPublicUrl(p).data.publicUrl;
  return { src: url(name), thumb: url('thumb/' + name) };
}
async function removeImage(r) {
  if (!connected) return;
  const paths = [r.src, r.thumb].filter((u) => u && u.includes(STORE)).map((u) => decodeURIComponent(u.split(STORE)[1]));
  if (paths.length) await sb.storage.from('photos').remove(paths);
}

let tab = 'notices';
let editingId = null;
let rows = [];

/* ── 로그인 ── */
async function refreshSession() {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) {
    if (!connected) { $('app').hidden = true; $('who').hidden = true; $('demoStart').hidden = false; $('demoOn').hidden = true; $('setupMsg').hidden = false; return; }
    $('login').hidden = false; $('app').hidden = true; $('who').hidden = true;
    return;
  }
  const email = session.user.email;
  const { data: me } = await sb.from('admins').select('email').limit(1);
  if (!me || !me.length) {
    await sb.auth.signOut();
    $('loginErr').textContent = `${email} 은(는) 관리자로 등록되지 않은 계정입니다.`;
    $('login').hidden = false; $('app').hidden = true; $('who').hidden = true;
    return;
  }
  if (!connected) { $('demoStart').hidden = true; $('demoOn').hidden = false; $('setupMsg').hidden = true; $('logout').textContent = '체험 끝내기'; }
  $('whoEmail').textContent = email;
  $('who').hidden = false; $('login').hidden = true; $('app').hidden = false;
  openTab(tab);
}

$('login').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = new FormData(e.target);
  $('loginErr').textContent = '';
  const { error } = await sb.auth.signInWithPassword({ email: f.get('email'), password: f.get('password') });
  if (error) { $('loginErr').textContent = '이메일 또는 비밀번호가 맞지 않습니다.'; return; }
  e.target.reset();
  refreshSession();
});
$('logout').addEventListener('click', async () => {
  if (!connected) {
    if (!confirm('체험을 끝낼까요? 체험하면서 쓴 내용은 지워지고 홈페이지도 원래대로 돌아갑니다.')) return;
    window.YaksusaDemo.clear();
  }
  await sb.auth.signOut(); refreshSession();
});

/* ── 탭 ── */
document.querySelectorAll('.tabs button').forEach((b) => b.addEventListener('click', () => openTab(b.dataset.tab)));

function openTab(name) {
  tab = name;
  document.querySelectorAll('.tabs button').forEach((b) => b.setAttribute('aria-selected', b.dataset.tab === name));
  const def = TABLES[name];
  $('tabHint').textContent = def.hint;
  const fb = $('filterBox');
  fb.replaceChildren();
  fb.hidden = !def.filter;
  if (def.filter) {
    if (!filterVal[name]) filterVal[name] = def.filter.options[0][0];
    const label = document.createElement('label');
    const sel = document.createElement('select');
    for (const [v, t] of def.filter.options) sel.add(new Option(t, v, false, v === filterVal[name]));
    sel.addEventListener('change', () => { filterVal[name] = sel.value; resetForm(); load(); });
    label.append(def.filter.label, sel);
    fb.append(label);
  }
  resetForm();
  load();
}

/* ── 입력 폼 ── */
function resetForm(row) {
  const def = TABLES[tab];
  editingId = row ? row.id : null;
  $('editor').classList.toggle('editing', !!row);
  $('editorTitle').textContent = row ? '고치기' : '새로 쓰기';
  $('cancel').hidden = !row;
  $('saveMsg').textContent = '';
  const box = $('fields');
  box.replaceChildren();
  for (const fd of fieldsOf(def)) {
    const val = row ? row[fd.key] : (fd.def ? fd.def() : '');
    const label = document.createElement('label');
    let input;
    if (fd.type === 'file') {
      input = document.createElement('input');
      input.type = 'file';
      input.accept = 'image/*';
      input.name = 'file';
      if (!row) input.required = true;
      const prev = document.createElement('img');
      prev.className = 'preview';
      if (row) prev.src = row.thumb || row.src; else prev.hidden = true;
      input.addEventListener('change', () => {
        if (input.files[0]) { prev.src = URL.createObjectURL(input.files[0]); prev.hidden = false; }
      });
      label.append(row ? '사진 바꾸기 (바꿀 때만 고르세요)' : fd.label, input, prev);
      box.append(label);
      continue;
    } else if (fd.type === 'textarea') {
      input = document.createElement('textarea');
      input.value = val ?? '';
    } else if (fd.type === 'select') {
      input = document.createElement('select');
      for (const o of fd.options) input.add(new Option(o, o, false, o === val));
    } else if (fd.type === 'check') {
      label.className = 'check';
      input = document.createElement('input');
      input.type = 'checkbox';
      input.checked = !!val;
    } else {
      input = document.createElement('input');
      input.type = fd.type;
      input.value = val ?? '';
    }
    input.name = fd.key;
    if (fd.required) input.required = true;
    if (fd.type === 'check') label.append(input, fd.label);
    else label.append(fd.label, input);
    box.append(label);
  }
}

function readForm() {
  const out = {};
  for (const fd of fieldsOf(TABLES[tab])) {
    const el = $('editor').elements[fd.key];
    if (fd.type === 'file') continue;
    if (fd.type === 'check') out[fd.key] = el.checked;
    else if (fd.type === 'number') out[fd.key] = Number(el.value) || 0;
    else out[fd.key] = el.value.trim();
  }
  return out;
}

$('cancel').addEventListener('click', () => resetForm());

$('editor').addEventListener('submit', async (e) => {
  e.preventDefault();
  const data = readForm();
  const def = TABLES[tab];
  const fileEl = $('editor').elements.file;
  const old = editingId ? rows.find((r) => r.id === editingId) : null;
  $('save').disabled = true;
  let error;
  try {
    if (def.filter) data[def.filter.key] = filterVal[tab];
    if (fileEl && fileEl.files[0]) {
      $('saveMsg').textContent = '사진을 올리는 중…';
      Object.assign(data, await uploadImage(fileEl.files[0], filterVal[tab]));
    }
    if (def.thumb && !editingId && !data.src) throw new Error('사진 파일을 골라 주세요.');
    if (def.reorder && !editingId) data.sort = rows.reduce((m, r) => Math.max(m, r.sort || 0), 0) + 1;
    ({ error } = await (editingId
      ? sb.from(tab).update(data).eq('id', editingId)
      : sb.from(tab).insert(data)));
    if (!error && old && data.src && data.src !== old.src) await removeImage(old);
  } catch (err) {
    error = err;
  }
  $('save').disabled = false;
  if (error) { $('saveMsg').textContent = '저장하지 못했습니다: ' + error.message; return; }
  resetForm();
  $('saveMsg').textContent = '저장했습니다. 홈페이지에 바로 반영됩니다.';
  load();
});

/* ── 목록 ── */
async function load() {
  const def = TABLES[tab];
  let q = sb.from(tab).select('*');
  if (def.filter) q = q.eq(def.filter.key, filterVal[tab]);
  for (const [col, asc] of def.order) q = q.order(col, { ascending: asc });
  const { data, error } = await q;
  const ul = $('items');
  ul.replaceChildren();
  if (error) { ul.append(li('불러오지 못했습니다: ' + error.message)); return; }
  rows = data;
  if (!rows.length) { ul.append(li('아직 등록된 내용이 없습니다.')); return; }
  rows.forEach((r, i) => {
    const [title, sub] = def.show(r);
    const item = document.createElement('li');
    if (def.thumb) {
      const im = document.createElement('img');
      im.className = 'thumb'; im.src = def.thumb(r); im.alt = ''; im.loading = 'lazy';
      item.append(im);
    }
    const main = document.createElement('div');
    main.className = 'main';
    const b = document.createElement('b'); b.textContent = title;
    const s = document.createElement('small'); s.textContent = sub;
    main.append(b, s);
    const acts = document.createElement('div');
    acts.className = 'acts';
    const edit = button('수정', () => { resetForm(r); $('editor').scrollIntoView({ behavior: 'smooth' }); });
    const del = button('삭제', async () => {
      if (!confirm(`"${r.title || r.name || r.caption || r.alt}" 을(를) 삭제할까요? 되돌릴 수 없습니다.`)) return;
      const { error } = await sb.from(tab).delete().eq('id', r.id);
      if (error) alert('삭제하지 못했습니다: ' + error.message);
      else if (def.thumb) await removeImage(r);
      if (editingId === r.id) resetForm();
      load();
    });
    del.classList.add('danger');
    if (def.reorder) {
      const up = button('↑', () => move(i, -1)); up.setAttribute('aria-label', '앞으로'); up.disabled = i === 0;
      const down = button('↓', () => move(i, 1)); down.setAttribute('aria-label', '뒤로'); down.disabled = i === rows.length - 1;
      acts.append(up, down);
    }
    acts.append(edit, del);
    item.append(main, acts);
    ul.append(item);
  });
}
/* 순서 바꾸기: 옮긴 뒤 1, 2, 3… 으로 다시 번호를 매김 */
async function move(i, d) {
  const list = rows.slice();
  const [it] = list.splice(i, 1);
  list.splice(i + d, 0, it);
  const changes = list.map((r, k) => [r, k + 1]).filter(([r, n]) => r.sort !== n);
  for (const [r, n] of changes) {
    const { error } = await sb.from(tab).update({ sort: n }).eq('id', r.id);
    if (error) { alert('순서를 바꾸지 못했습니다: ' + error.message); break; }
  }
  load();
}
function li(text) { const l = document.createElement('li'); l.className = 'empty'; l.textContent = text; return l; }
function button(text, fn) { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn-small'; b.textContent = text; b.addEventListener('click', fn); return b; }

refreshSession();
