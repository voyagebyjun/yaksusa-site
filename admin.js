/* 약수사 관리자 페이지: 로그인 후 공지사항·일정·법회 내용을 쓰고 고치고 지운다 */
const $ = (id) => document.getElementById(id);
const cfg = window.YAKSUSA_CONFIG || {};
const connected = !!(cfg.supabaseUrl && cfg.supabaseAnonKey);

/* 체험 모드: Supabase 대신 이 브라우저에만 저장하는 흉내 클라이언트 */
function demoClient() {
  const D = window.YaksusaDemo;
  const done = (v) => ({ then: (ok) => Promise.resolve(v).then(ok) });
  const table = (t) => ({
    select() {
      const sorts = []; let lim = Infinity;
      const q = {
        order(col, o) { sorts.push([col, o && o.ascending]); return q; },
        limit(n) { lim = n; return q; },
        then(ok) {
          if (t === 'admins') return Promise.resolve({ data: [{ email: '체험' }], error: null }).then(ok);
          const rows = D.load()[t].slice();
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
      const d = D.load(); d[t].push(Object.assign({ id: d.nextId++ }, row)); D.save(d);
      return done({ error: null });
    },
    update(row) {
      return { eq: (_, id) => { const d = D.load(); const r = d[t].find((x) => x.id === id); Object.assign(r, row); D.save(d); return done({ error: null }); } };
    },
    delete() {
      return { eq: (_, id) => { const d = D.load(); d[t] = d[t].filter((x) => x.id !== id); D.save(d); return done({ error: null }); } };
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
};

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
  $('tabHint').textContent = TABLES[name].hint;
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
  for (const fd of def.fields) {
    const val = row ? row[fd.key] : (fd.def ? fd.def() : '');
    const label = document.createElement('label');
    let input;
    if (fd.type === 'textarea') {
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
  for (const fd of TABLES[tab].fields) {
    const el = $('editor').elements[fd.key];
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
  $('save').disabled = true;
  const q = editingId
    ? sb.from(tab).update(data).eq('id', editingId)
    : sb.from(tab).insert(data);
  const { error } = await q;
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
  for (const [col, asc] of def.order) q = q.order(col, { ascending: asc });
  const { data, error } = await q;
  const ul = $('items');
  ul.replaceChildren();
  if (error) { ul.append(li('불러오지 못했습니다: ' + error.message)); return; }
  rows = data;
  if (!rows.length) { ul.append(li('아직 등록된 내용이 없습니다.')); return; }
  for (const r of rows) {
    const [title, sub] = def.show(r);
    const item = document.createElement('li');
    const main = document.createElement('div');
    main.className = 'main';
    const b = document.createElement('b'); b.textContent = title;
    const s = document.createElement('small'); s.textContent = sub;
    main.append(b, s);
    const acts = document.createElement('div');
    acts.className = 'acts';
    const edit = button('수정', () => { resetForm(r); $('editor').scrollIntoView({ behavior: 'smooth' }); });
    const del = button('삭제', async () => {
      if (!confirm(`"${r.title || r.name}" 을(를) 삭제할까요? 되돌릴 수 없습니다.`)) return;
      const { error } = await sb.from(tab).delete().eq('id', r.id);
      if (error) alert('삭제하지 못했습니다: ' + error.message);
      if (editingId === r.id) resetForm();
      load();
    });
    del.classList.add('danger');
    acts.append(edit, del);
    item.append(main, acts);
    ul.append(item);
  }
}
function li(text) { const l = document.createElement('li'); l.className = 'empty'; l.textContent = text; return l; }
function button(text, fn) { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn-small'; b.textContent = text; b.addEventListener('click', fn); return b; }

refreshSession();
