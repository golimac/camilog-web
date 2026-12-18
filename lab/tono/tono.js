/* Tono · página del laboratorio. Textos en content.json; colecciones en data/music.json; descarga en download.json. */
const BASE = '/lab/tono/';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad2 = (n) => String(n).padStart(2, '0');

let C = null;          // content.json
let MU = { collections: [] };
let DL = { href: null };
let lang = 'es';
const t = (n) => (n && typeof n === 'object' ? n[lang] ?? n.es ?? '' : n ?? '');

const store = {
  get(k, d) { try { const v = localStorage.getItem('tono.web.' + k); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('tono.web.' + k, JSON.stringify(v)); } catch { /* sin almacenamiento */ } },
};

const ICON = {
  play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>',
  pause: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg>',
  prev: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 5h2v14H6zM20 5v14L9.5 12z"/></svg>',
  next: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M16 5h2v14h-2zM4 5v14l10.5-7z"/></svg>',
  shuffle: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7h3.5c2 0 3.2 1 4.2 2.7l2.6 4.6c1 1.7 2.2 2.7 4.2 2.7H21M3 17h3.5c1.6 0 2.7-.6 3.6-1.8M13.6 8.3C14.6 7.4 15.6 7 17 7h4M18.5 4.5 21 7l-2.5 2.5M18.5 14.5 21 17l-2.5 2.5"/></svg>',
  repeat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 2l4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 0 1-3 3H3"/></svg>',
  repeatOne: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 2l4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 0 1-3 3H3"/><text x="12" y="15.5" font-size="8.5" font-weight="700" text-anchor="middle" fill="currentColor" stroke="none">1</text></svg>',
  vol: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor"/><path d="M16.5 9a4 4 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11"/></svg>',
  volMute: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor"/><path d="M17 9.5l5 5M22 9.5l-5 5"/></svg>',
  disc: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3.2"/><circle cx="12" cy="12" r=".6" fill="currentColor"/></svg>',
  empty: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1"><rect x="5" y="2.5" width="14" height="19" rx="2.5"/><circle cx="12" cy="14.5" r="4"/><circle cx="12" cy="14.5" r="1.4"/><circle cx="12" cy="7" r="1.1"/></svg>',
  down: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11M7 11l5 5 5-5M5 20h14"/></svg>',
};

/* ---------- arranque ---------- */
async function init() {
  const saved = localStorage.getItem('lang');
  lang = saved === 'en' || saved === 'es' ? saved : navigator.language?.toLowerCase().startsWith('en') ? 'en' : 'es';
  const get = (u) => fetch(u).then((r) => (r.ok ? r.json() : Promise.reject(new Error(u))));
  const [c, m, d] = await Promise.all([get(BASE + 'content.json'), get('/data/music.json').catch(() => ({ collections: [] })), get(BASE + 'download.json').catch(() => ({ href: null }))]);
  C = c; MU = m; DL = d;
  $('#langSwitch').addEventListener('click', (e) => {
    const b = e.target.closest('[data-lang]');
    if (b && b.dataset.lang !== lang) { lang = b.dataset.lang; localStorage.setItem('lang', lang); renderAll(); }
  });
  renderAll();
  if (location.hash) requestAnimationFrame(() => document.getElementById(location.hash.slice(1))?.scrollIntoView());
}

function renderAll() {
  document.documentElement.lang = lang;
  document.title = t(C.meta.title);
  $('meta[name="description"]').setAttribute('content', t(C.meta.desc));
  $('#skip').textContent = t(C.ui.skip);
  $('#backLink').textContent = '← ' + t(C.ui.back);
  $('#toTop').setAttribute('aria-label', t(C.ui.top)); $('#toTop').title = t(C.ui.top);
  $('#homeLink').textContent = '← ' + t(C.ui.home);
  {let r=null;try{r=sessionStorage.getItem('retSec')}catch{}
   if(r){for(const id of['homeLink','footHome'])$('#'+id).href='/#'+r;}}
  $('#footHome').textContent = t(C.ui.homeFoot);
  $('#langSwitch').setAttribute('aria-label', t(C.ui.langLabel));
  $$('#langSwitch button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lang === lang)));
  $('#toc').setAttribute('aria-label', t(C.ui.toc));
  renderHero();
  $('#toc').innerHTML = C.nav.map((n) => `<a href="#${n.id}">${esc(t(n.label))}</a>`).join('');
  ensurePlayer();
  renderSheet();
  renderDownload();
}

const secHead = (num, id, key) => `<div class="sec-head"><span class="sec-num">${num} /</span><h2 id="${id}">${esc(t(key))}</h2></div>`;

function renderHero() {
  const h = C.hero;
  $('#heroText').innerHTML = `
    <p class="eyebrow">${esc(t(h.eyebrow))}</p>
    <h1 id="hero-title">${esc(h.title)}</h1>
    <p class="lead">${esc(t(h.lead))}</p>
    <p class="listen">${esc(t(h.listen))}</p>
    <ul class="chips">${h.chips.map((c) => `<li>${esc(t(c))}</li>`).join('')}</ul>
    <div class="cta-row"><a class="btn" href="#descarga">${ICON.down}<span>${esc(t(h.ctaDownload))}</span></a><a class="btn ghost" href="#ficha"><span>${esc(t(h.ctaSheet))}</span></a></div>`;
  $('#playerNote').textContent = t(C.player.intro);
}

/* ================= Reproductor ================= */
const P = { mounted: false, col: null, list: [], idx: -1, shuffle: store.get('shuffle', false), loop: store.get('loop', 'off'), vol: store.get('vol', 0.8), muted: false, played: new Set(), audio: null, els: {}, toastTimer: 0 };
const LB = () => C.player.labels;
const fmt = (s) => { if (!isFinite(s) || s < 0) s = 0; s = Math.floor(s); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = String(s % 60).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${x}` : `${m}:${x}`; };
const extOf = (p) => ((String(p).match(/\.([a-z0-9]+)(?:\?.*)?$/i) || [])[1] || '').toUpperCase();
const srcUrl = (s) => (/^(https?:)?\/\//.test(s) || s.startsWith('/') ? s : '/' + s);
const loc = (v) => (v && typeof v === 'object' ? t(v) : v || '');
const colTracks = (c) => (c.tracks || []).filter((x) => x && x.src);

function ensurePlayer() {
  if (!P.mounted) {
    mountPlayer($('#tonoMount'));
    P.mounted = true;
  }
  paintPlayerText();
}

function mountPlayer(host) {
  host.innerHTML = `
  <div class="tono" id="tono" tabindex="0" role="region" aria-keyshortcuts="Space ArrowLeft ArrowRight ArrowUp ArrowDown M S L Control+ArrowLeft Control+ArrowRight">
    <div class="tn-title" aria-hidden="true">Tono</div>
    <header class="tn-now"><div class="tn-tech" id="tnTech"> </div><div class="tn-artist" id="tnArtist"></div><div class="tn-ttl" id="tnTitle"></div></header>
    <div class="tn-seek"><span class="tn-time" id="tnEl">0:00</span><input class="tn-bar" id="tnBar" type="range" min="0" max="1000" step="1" value="0"><span class="tn-time r" id="tnRem">-0:00</span></div>
    <div class="tn-ctl">
      <div class="tn-grp"><button class="ib" id="tnShuf" type="button">${ICON.shuffle}</button><button class="ib" id="tnLoop" type="button">${ICON.repeat}</button></div>
      <div class="tn-grp"><button class="ib" id="tnPrev" type="button">${ICON.prev}</button><button class="ib play" id="tnPlay" type="button">${ICON.play}</button><button class="ib" id="tnNext" type="button">${ICON.next}</button></div>
      <div class="tn-grp r"><button class="ib" id="tnMute" type="button">${ICON.vol}</button><input class="tn-vol" id="tnVol" type="range" min="0" max="100" step="1" value="80"></div>
    </div>
    <section class="tn-album"><div class="tn-cover">${ICON.disc}</div><div class="tn-ainfo"><div class="tn-aname" id="tnAName"></div><div class="tn-astats" id="tnAStats"></div></div></section>
    <div class="tn-qwrap"><ol class="tn-queue" id="tnQueue"></ol><div class="tn-empty" id="tnEmpty" hidden>${ICON.empty}<p id="tnEmptyText"></p></div></div>
    <footer class="tn-foot"><span class="mk" id="tnFoot">Tono</span></footer>
    <div class="tn-toast" id="tnToast" role="status" aria-live="polite"></div>
  </div>`;
  const q = (s) => $(s, host);
  P.els = { root: q('#tono'), tech: q('#tnTech'), artist: q('#tnArtist'), title: q('#tnTitle'), el: q('#tnEl'), rem: q('#tnRem'), bar: q('#tnBar'), shuf: q('#tnShuf'), loop: q('#tnLoop'), prev: q('#tnPrev'), play: q('#tnPlay'), next: q('#tnNext'), mute: q('#tnMute'), vol: q('#tnVol'), aname: q('#tnAName'), astats: q('#tnAStats'), queue: q('#tnQueue'), empty: q('#tnEmpty'), emptyText: q('#tnEmptyText'), toast: q('#tnToast') };
  const a = (P.audio = new Audio());
  a.preload = 'none';
  a.volume = Math.pow(P.vol, 2);
  P.els.vol.value = Math.round(P.vol * 100);
  paintRange(P.els.vol, P.els.vol); paintRange(P.els.bar, P.els.bar);

  const E = P.els;
  E.play.addEventListener('click', togglePlay);
  E.next.addEventListener('click', () => go(1));
  E.prev.addEventListener('click', () => go(-1));
  E.shuf.addEventListener('click', toggleShuffle);
  E.loop.addEventListener('click', cycleLoop);
  E.mute.addEventListener('click', toggleMute);
  E.vol.addEventListener('input', () => setVolume(E.vol.value / 100));
  E.bar.addEventListener('input', () => { if (isFinite(a.duration)) a.currentTime = (E.bar.value / 1000) * a.duration; paintRange(E.bar, E.bar); });
  E.queue.addEventListener('click', (e) => { const b = e.target.closest('[data-i]'); if (b) playIndex(+b.dataset.i); });
  a.addEventListener('timeupdate', tick);
  a.addEventListener('durationchange', () => { tick(); const tr = P.list[P.idx]; if (tr && isFinite(a.duration)) { tr.dur = a.duration; const d = $(`[data-i="${P.idx}"] .d`, E.queue); if (d) d.textContent = fmt(a.duration); } });
  a.addEventListener('play', () => setPlaying(true));
  a.addEventListener('pause', () => setPlaying(false));
  a.addEventListener('ended', onEnded);
  a.addEventListener('error', () => { const tr = P.list[P.idx]; if (!tr) return; tr.bad = true; $(`[data-i="${P.idx}"]`, E.queue)?.classList.add('bad'); setPlaying(false); toast(t(LB().error)); });
  E.root.addEventListener('keydown', onKey);
  renderLoop(); renderShuffle(); renderVolume();
}

function paintRange(inp, target) { const p = ((inp.value - inp.min) / (inp.max - inp.min)) * 100; target.style.setProperty('--p', p + '%'); }

function paintPlayerText() {
  if (!P.mounted) return;
  const L = LB(), E = P.els;
  $('#collLabel').textContent = t(C.player.collectionsLabel);
  $('#collSwitch').innerHTML = MU.collections.map((c, i) => { const n = colTracks(c).length; return `<button type="button" class="col" data-col="${esc(c.id)}" aria-pressed="${c.id === P.col}"><span class="cn">${String(i + 1).padStart(2, '0')}</span><span class="ct"><span class="cl">${esc(t(c.short || c.label))}</span>${c.desc ? `<span class="cd">${esc(t(c.desc))}</span>` : ''}</span><span class="cc">${n ? esc(t(n === 1 ? C.player.tracks1 : C.player.tracksN).replace('{n}', n)) : esc(t(C.player.soonShort))}</span><span class="pl${n ? '' : ' off'}" aria-hidden="true"><span class="i-play">${ICON.play}</span><span class="i-pause">${ICON.pause}</span><span class="bars"><i></i><i></i><i></i></span></span></button>`; }).join('');
  $('#collSwitch').classList.toggle('idle', !P.col);
  $$('#collSwitch button').forEach((b) => b.addEventListener('click', () => (b.dataset.col === P.col && P.list.length ? togglePlay() : selectCol(b.dataset.col, false, true))));
  E.root.setAttribute('aria-label', 'Tono');
  E.prev.setAttribute('aria-label', t(L.prev)); E.next.setAttribute('aria-label', t(L.next));
  E.shuf.setAttribute('aria-label', t(L.shuffle)); E.bar.setAttribute('aria-label', t(L.position)); E.vol.setAttribute('aria-label', t(L.volume));
  E.emptyText.textContent = t(P.col ? C.player.soon : C.player.pick);
  renderNow(); renderLoop(); renderShuffle(); renderVolume(); setPlaying(!P.audio.paused); renderAlbum(); renderQueue();
}

function selectCol(id, silent, autoplay) {
  const col = MU.collections.find((c) => c.id === id);
  if (!col) return;
  const a = P.audio;
  a.pause(); a.removeAttribute('src'); a.load();
  P.col = id; P.list = colTracks(col).map((x) => ({ ...x })); P.idx = -1; P.played.clear();
  $$('#collSwitch button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.col === id)));
  $('#collSwitch').classList.remove('idle');
  renderAlbum(); renderQueue(); renderNow(); setPlaying(false); tick();
  P.els.emptyText.textContent = t(C.player.soon);
  if (autoplay && P.list.length) { playIndex(0); P.els.root.focus({ preventScroll: true }); }
}

function renderAlbum() {
  const col = MU.collections.find((c) => c.id === P.col);
  const n = P.list.length;
  P.els.aname.textContent = col ? t(col.label) : t(C.player.queue);
  P.els.astats.textContent = t(n === 1 ? C.player.tracks1 : C.player.tracksN).replace('{n}', n);
}
function renderQueue() {
  const E = P.els;
  E.empty.hidden = P.list.length > 0;
  E.queue.innerHTML = P.list.map((tr, i) => `<li><button type="button" class="tn-row${i === P.idx ? ' cur' : ''}${tr.bad ? ' bad' : ''}" data-i="${i}">
      <span class="i">${i + 1}</span><span class="bars" aria-hidden="true"><i></i><i></i><i></i></span>
      <span class="info"><span class="t">${esc(tr.title || '')}</span>${tr.note ? `<span class="a" style="display:block">${esc(t(tr.note))}</span>` : ''}</span>
      <span class="d">${tr.dur ? fmt(tr.dur) : ''}</span></button></li>`).join('');
  const none = !P.list.length;
  [E.play, E.next, E.prev, E.shuf, E.loop].forEach((b) => (b.disabled = none));
  E.bar.disabled = none;
}
function renderCover() {
  const el = $('.tn-cover', P.els.root), tr = P.list[P.idx];
  if (!el) return;
  const src = tr && tr.cover ? srcUrl(tr.cover) : '';
  if (src) { el.innerHTML = ''; const im = new Image(); im.alt = ''; im.decoding = 'async'; im.src = src; el.appendChild(im); el.classList.add('has'); }
  else if (el.classList.contains('has')) { el.innerHTML = ICON.disc; el.classList.remove('has'); }
}
function renderNow() {
  const E = P.els, tr = P.list[P.idx];
  renderCover();
  if (!tr) { E.tech.textContent = ' '; E.artist.textContent = t(LB().idle); E.title.textContent = t(LB().idleSub); return; }
  E.tech.textContent = extOf(tr.src) || ' ';
  E.artist.textContent = loc(tr.artist);
  E.title.textContent = tr.title || '';
  E.title.title = tr.title || '';
}
function setPlaying(b) {
  const E = P.els;
  E.root.classList.toggle('playing', b);
  const cs = $('#collSwitch'); if (cs) cs.classList.toggle('playing', b);
  E.play.innerHTML = b ? ICON.pause : ICON.play;
  E.play.setAttribute('aria-label', t(b ? LB().pause : LB().play));
}
function tick() {
  const a = P.audio, E = P.els, d = a.duration;
  E.el.textContent = fmt(a.currentTime);
  E.rem.textContent = isFinite(d) ? '-' + fmt(d - a.currentTime) : '-0:00';
  if (!E.bar.matches(':active')) E.bar.value = isFinite(d) && d > 0 ? Math.round((a.currentTime / d) * 1000) : 0;
  paintRange(E.bar, E.bar);
}
function playIndex(i) {
  const tr = P.list[i];
  if (!tr) return;
  const a = P.audio;
  if (i === P.idx && a.src) { togglePlay(); return; }
  P.idx = i; P.played.add(i); tr.bad = false;
  a.src = srcUrl(tr.src);
  a.play().catch(() => {});
  $$('.tn-row', P.els.queue).forEach((r) => { r.classList.toggle('cur', +r.dataset.i === i); if (+r.dataset.i === i) r.classList.remove('bad'); });
  renderNow(); tick();
  if ('mediaSession' in navigator) {
    try { navigator.mediaSession.metadata = new MediaMetadata({ title: tr.title || '', artist: loc(tr.artist) || 'camilog', artwork: tr.cover ? [{ src: srcUrl(tr.cover), sizes: '600x600', type: 'image/jpeg' }] : [], album: t((MU.collections.find((c) => c.id === P.col) || {}).label) || 'Tono' }); } catch { /* sin soporte */ }
  }
}
function togglePlay() {
  if (!P.list.length) return;
  if (P.idx < 0) { playIndex(P.shuffle ? Math.floor(Math.random() * P.list.length) : 0); return; }
  const a = P.audio;
  if (a.paused) a.play().catch(() => {}); else a.pause();
}
function pick(dir) {
  const n = P.list.length;
  if (!n) return -1;
  if (P.shuffle && dir > 0) {
    let pool = P.list.map((_, i) => i).filter((i) => !P.played.has(i) && i !== P.idx);
    if (!pool.length) { if (P.loop !== 'all') return -1; P.played.clear(); if (P.idx >= 0) P.played.add(P.idx); pool = P.list.map((_, i) => i).filter((i) => i !== P.idx); if (!pool.length) pool = [P.idx]; }
    return pool[Math.floor(Math.random() * pool.length)];
  }
  const i = P.idx + dir;
  if (i >= 0 && i < n) return i;
  return P.loop === 'all' ? (i < 0 ? n - 1 : 0) : -1;
}
function go(dir) {
  const a = P.audio;
  if (dir < 0 && a.currentTime > 3) { a.currentTime = 0; return; }
  const i = P.idx < 0 ? 0 : pick(dir);
  if (i >= 0) { if (i === P.idx) { a.currentTime = 0; a.play().catch(() => {}); } else playIndex(i); }
}
function onEnded() {
  if (P.loop === 'one') { P.audio.currentTime = 0; P.audio.play().catch(() => {}); return; }
  const i = pick(1);
  if (i >= 0) playIndex(i); else setPlaying(false);
}
function toggleShuffle() { P.shuffle = !P.shuffle; store.set('shuffle', P.shuffle); P.played.clear(); if (P.idx >= 0) P.played.add(P.idx); renderShuffle(); }
function renderShuffle() { const b = P.els.shuf; b.classList.toggle('on', P.shuffle); b.setAttribute('aria-pressed', String(P.shuffle)); b.title = t(LB().shuffle) + ' (S)'; }
function cycleLoop() { P.loop = P.loop === 'off' ? 'all' : P.loop === 'all' ? 'one' : 'off'; store.set('loop', P.loop); renderLoop(); }
function renderLoop() {
  const b = P.els.loop, L = LB();
  b.innerHTML = P.loop === 'one' ? ICON.repeatOne : ICON.repeat;
  b.classList.toggle('on', P.loop !== 'off');
  const lab = P.loop === 'all' ? t(L.loopAll) : P.loop === 'one' ? t(L.loopOne) : t(L.loop);
  b.setAttribute('aria-label', lab); b.setAttribute('aria-pressed', String(P.loop !== 'off')); b.title = lab + ' (L)';
}
function setVolume(v) { P.vol = Math.min(1, Math.max(0, v)); if (P.vol > 0) P.muted = false; store.set('vol', P.vol); renderVolume(); }
function toggleMute() { P.muted = !P.muted; renderVolume(); }
function renderVolume() {
  const E = P.els, L = LB();
  P.audio.volume = P.muted ? 0 : Math.pow(P.vol, 2);
  E.vol.value = Math.round(P.vol * 100); paintRange(E.vol, E.vol);
  E.mute.innerHTML = P.muted || P.vol === 0 ? ICON.volMute : ICON.vol;
  const lab = t(P.muted ? L.unmute : L.mute);
  E.mute.setAttribute('aria-label', lab); E.mute.title = lab + ' (M)';
}
function toast(msg) { const el = P.els.toast; el.textContent = msg; el.classList.add('on'); clearTimeout(P.toastTimer); P.toastTimer = setTimeout(() => el.classList.remove('on'), 2400); }
function onKey(e) {
  if (e.target !== P.els.root || e.altKey || e.metaKey) return;
  const k = e.key, a = P.audio; let ok = true;
  if (k === ' ') togglePlay();
  else if (k === 'ArrowLeft' && e.ctrlKey) go(-1);
  else if (k === 'ArrowRight' && e.ctrlKey) go(1);
  else if (k === 'ArrowLeft') a.currentTime = Math.max(0, a.currentTime - (e.shiftKey ? 30 : 5));
  else if (k === 'ArrowRight') a.currentTime = a.currentTime + (e.shiftKey ? 30 : 5);
  else if (k === 'ArrowUp') setVolume(P.vol + 0.05);
  else if (k === 'ArrowDown') setVolume(P.vol - 0.05);
  else if (k === 'm' || k === 'M') toggleMute();
  else if (k === 's' || k === 'S') toggleShuffle();
  else if (k === 'l' || k === 'L') cycleLoop();
  else ok = false;
  if (ok) e.preventDefault();
}

/* ================= Ficha técnica ================= */
const dots = (arr, cls = '') => `<ul class="dots ${cls}">${arr.map((x) => `<li>${esc(t(x))}</li>`).join('')}</ul>`;
const sub = (id, num, title, body) => `<div class="sub" id="${id}"><div class="sub-head"><span class="mono">${num}</span><h3>${esc(t(title))}</h3></div>${body}</div>`;

function renderSheet() {
  const S = C.sheet;
  
  const specs = `<dl class="spec">${S.specs.rows.map(([k, v]) => `<div><dt>${esc(t(k))}</dt><dd>${esc(t(v))}</dd></div>`).join('')}</dl>`;
  const keys = `<div class="scroll-x"><table class="table"><tbody>${S.keys.rows.map(([es, en, d]) => `<tr><th scope="row"><span class="kbd">${esc(lang === 'en' ? en : es)}</span></th><td>${esc(t(d))}</td></tr>`).join('')}</tbody></table></div><p class="t">${esc(t(S.keys.media))}</p>`;
  const api = `<p class="t">${esc(t(S.api.text))}</p><div class="scroll-x"><table class="table"><tbody>${S.api.rows.map(([m, p, d]) => `<tr><th scope="row">${esc(m)}</th><td class="code">${esc(p)}</td><td>${esc(t(d))}</td></tr>`).join('')}</tbody></table></div>${dots(S.api.guards)}`;
  const dec = `<ol class="dec">${S.decisions.items.map((d, i) => `<li><span class="mono">${pad2(i + 1)}</span><h4>${esc(t(d.t))}</h4><p>${esc(t(d.x))}</p></li>`).join('')}</ol>`;
  $('#ficha').innerHTML = `
    ${secHead(S.num, 'sheet-title', S.title)}
    <p class="banner" role="note">${esc(t(S.banner))}</p>
    <p class="sec-intro">${esc(t(S.intro))}</p>
    ${sub(S.scope.id, `${S.num}.1`, S.scope.title, `<p class="t">${esc(t(S.scope.text))}</p><div class="two"><div><p class="list-title">${esc(t(S.scope.inTitle))}</p>${dots(S.scope.in)}</div><div><p class="list-title">${esc(t(S.scope.outTitle))}</p>${dots(S.scope.out, 'out')}</div></div>`)}
    ${sub(S.specs.id, `${S.num}.2`, S.specs.title, specs)}
    ${sub(S.arch.id, `${S.num}.3`, S.arch.title, `<p class="t">${esc(t(S.arch.text))}</p><figure class="fig" tabindex="0" role="group" aria-label="${esc(t(S.arch.cap))}">${svgArch()}<figcaption>${esc(t(S.arch.cap))}</figcaption></figure>`)}
    ${sub(S.audio.id, `${S.num}.4`, S.audio.title, `<p class="t">${esc(t(S.audio.text))}</p><figure class="fig" tabindex="0" role="group" aria-label="${esc(t(S.audio.cap))}">${svgAudio()}<figcaption>${esc(t(S.audio.cap))}</figcaption></figure>${dots(S.audio.bullets)}`)}
    ${sub(S.ui.id, `${S.num}.5`, S.ui.title, `<p class="t">${esc(t(S.ui.text))}</p><figure class="fig" tabindex="0" role="group" aria-label="${esc(t(S.ui.cap))}">${svgUi()}<figcaption>${esc(t(S.ui.cap))}</figcaption></figure>`)}
    ${sub(S.keys.id, `${S.num}.6`, S.keys.title, keys)}
    ${sub(S.api.id, `${S.num}.7`, S.api.title, api)}
    ${sub(S.win.id, `${S.num}.8`, S.win.title, `<p class="t">${esc(t(S.win.text))}</p><p class="t">${esc(t(S.win.note))}</p>`)}
    ${sub(S.decisions.id, `${S.num}.9`, S.decisions.title, dec)}
    <div class="sub"><p class="note-box">${esc(t(S.windowsNote))}</p></div>`;
}

/* ---------- diagramas SVG ---------- */
const MK = (id) => `<defs><marker id="${id}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#2a2620"/></marker></defs>`;
const tx = (x, y, s, o = '') => `<text x="${x}" y="${y}" ${o}>${esc(s)}</text>`;
const wrap = (s, n) => { const out = []; let cur = ''; for (const w of String(s).split(' ')) { if ((cur + ' ' + w).trim().length > n && cur) { out.push(cur); cur = w; } else cur = (cur + ' ' + w).trim(); } if (cur) out.push(cur); return out; };

/* Láminas: figuras al estilo de un libro técnico (papel, tinta y un acento naranja) */
const INK = '#2a2620';
const plateDefs = (id) => `<defs>
  <marker id="${id}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="${INK}"/></marker>
  <marker id="${id}o" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#d9540a"/></marker>
  <pattern id="${id}h" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V6" stroke="#8a806b" stroke-width=".8" opacity=".55"/></pattern>
</defs>`;
const figTag = (cap) => String(cap).split(' · ')[0];
const plateHead = (W, cap) => `${tx(36, 44, figTag(cap).toUpperCase(), 'class="mono acc" font-size="12" letter-spacing="2"')}${tx(W - 36, 44, 'TONO · 1.0.0', 'class="mono mute" font-size="11" letter-spacing="2" text-anchor="end"')}<path class="thin" d="M36 54H${W - 36}"/>`;
const num = (x, y, n, o = '') => `<circle class="fill ln" cx="${x}" cy="${y}" r="11"/>${tx(x, y + 4, n, 'class="mono" font-size="11" text-anchor="middle"')}`;

function svgArch() {
  const d = C.sheet.arch.d, T = (k) => t(d[k]), cap = t(C.sheet.arch.cap);
  const rows = (x, y0, keys, n0, step) => keys.map((k, i) => { const y = y0 + i * step; return `${num(x + 26, y, n0 + i)}${tx(x + 48, y + 5, T(k), 'font-size="15"')}${i < keys.length - 1 ? `<path class="thin" stroke-dasharray="1 4" d="M${x + 48} ${y + step / 2}H${x + 270}"/>` : ''}`; }).join('');
  const wave = (y, o) => `<path class="thin" d="M392 ${y}q12 -7 24 0t24 0t24 0t24 0t24 0t24 0t24 0t24 0" ${o || ''}/>`;
  return `<svg class="draw" viewBox="0 0 960 560" role="img" aria-label="${esc(cap)}">${plateDefs('p1')}
    ${plateHead(960, cap)}
    <rect class="fill ln" x="40" y="84" width="320" height="356"/><rect fill="url(#p1h)" x="40" y="84" width="14" height="356"/><path class="ln" d="M54 84V440"/>
    ${tx(76, 118, T('main'), 'font-size="21" font-style="italic" font-weight="700"')}${tx(76, 138, T('mainFile'), 'class="mono mute" font-size="11"')}
    ${rows(54, 180, ['m1', 'm2', 'm3', 'm4', 'm5', 'm6'], 1, 46)}
    <rect class="fill ln" x="600" y="84" width="320" height="272"/><rect fill="url(#p1h)" x="906" y="84" width="14" height="272"/><path class="ln" d="M906 84V356"/>
    ${tx(622, 118, T('rend'), 'font-size="21" font-style="italic" font-weight="700"')}${tx(622, 138, T('rendFile'), 'class="mono mute" font-size="11"')}
    ${rows(600, 180, ['r1', 'r2', 'r3', 'r4'], 7, 46)}
    <path class="ln" d="M404 318V236Q480 128 556 236V318"/><path class="thin" d="M420 318V244Q480 154 540 244V318"/>
    <rect class="solid ln" x="388" y="318" width="184" height="18"/><path class="ln" d="M404 318v-0M556 318v0"/>
    ${tx(480, 232, T('bridge'), 'text-anchor="middle" font-size="19" font-style="italic" font-weight="700"')}${tx(480, 250, T('bridgeFile'), 'text-anchor="middle" class="mono mute" font-size="11"')}
    <rect class="fill ln" x="438" y="262" width="84" height="24" rx="12"/>${tx(480, 278, T('bridgeApi'), 'text-anchor="middle" class="mono" font-size="12"')}
    <path class="ln" d="M362 292H386" marker-start="url(#p1)" marker-end="url(#p1)"/><path class="ln" d="M574 292H598" marker-start="url(#p1)" marker-end="url(#p1)"/>
    ${tx(374, 282, T('ipc'), 'text-anchor="middle" class="mono" font-size="11"')}${tx(586, 282, T('ipc'), 'text-anchor="middle" class="mono" font-size="11"')}
    ${wave(352)}${wave(364)}${wave(376)}
    <path class="fill" d="M698 392V432A62 12 0 0 0 822 432V392z"/><path class="ln" d="M698 392V432A62 12 0 0 0 822 432V392"/><path class="thin" d="M698 412A62 12 0 0 0 822 412"/><ellipse class="fill ln" cx="760" cy="392" rx="62" ry="12"/>
    ${tx(760, 466, T('disk'), 'text-anchor="middle" font-size="15" font-weight="700"')}
    <path class="dash" d="M362 412H690" marker-end="url(#p1o)"/>${tx(526, 430, T('diskArrow'), 'text-anchor="middle" class="mono" font-size="11" fill="#c24a05"')}
    <rect class="fill ln" x="40" y="486" width="320" height="52"/><rect class="ln fill" x="54" y="498" width="34" height="22"/><path class="ln" d="M64 526h14"/>
    ${tx(102, 509, T('client'), 'font-size="15" font-weight="700"')}${tx(102, 526, T('clientSub'), 'class="mono mute" font-size="11"')}
    <path class="ln" d="M200 486V442" marker-end="url(#p1)"/>${tx(214, 468, T('http'), 'class="mono" font-size="11"')}
  </svg>`;
}

function svgAudio() {
  const d = C.sheet.audio.d, T = (k) => t(d[k]), cap = t(C.sheet.audio.cap);
  const bands = [['60 Hz', 'shelf'], ['250 Hz', 'peaking'], ['1 kHz', 'peaking'], ['4 kHz', 'peaking'], ['12 kHz', 'shelf']];
  const fx = (i) => 452 + i * 56;
  const glyph = (i, cx, cy) => {
    const dd = bands[i][1] === 'peaking' ? `M${cx - 12} ${cy + 4}H${cx - 6}Q${cx} ${cy + 4} ${cx} ${cy - 4}T${cx + 6} ${cy + 4}H${cx + 12}`
      : i === 0 ? `M${cx - 12} ${cy - 4}H${cx - 3}Q${cx} ${cy - 4} ${cx + 2} ${cy}T${cx + 12} ${cy + 4}`
        : `M${cx - 12} ${cy + 4}Q${cx - 4} ${cy + 4} ${cx - 2} ${cy}T${cx + 3} ${cy - 4}H${cx + 12}`;
    return `<path class="ln" d="${dd}"/>`;
  };
  const reel = (cy, k) => `<circle class="fill ln" cx="74" cy="${cy}" r="34"/><circle class="thin" cx="74" cy="${cy}" r="22"/><circle class="solid" cx="74" cy="${cy}" r="6"/>
    ${tx(74, cy + 56, T(k), 'text-anchor="middle" font-size="15" font-weight="700"')}${tx(74, cy + 72, T('src'), 'text-anchor="middle" class="mono mute" font-size="10"')}`;
  return `<svg class="draw" viewBox="0 0 960 420" role="img" aria-label="${esc(cap)}">${plateDefs('p2')}
    ${plateHead(960, cap)}
    ${reel(130, 'a')}${reel(298, 'b')}
    <path class="ln" style="stroke-width:1.6" d="M114 130C170 130 170 130 214 130S250 214 270 214"/>
    <path style="stroke:#d9540a;stroke-width:1.6;fill:none" d="M114 298C170 298 170 298 214 298S250 214 270 214"/>
    <circle class="fill ln" cx="306" cy="214" r="36"/><path class="ln" d="M290 214H322M306 198V230"/>
    ${tx(306, 270, T('mix'), 'text-anchor="middle" font-size="15" font-weight="700"')}${tx(306, 286, T('mixSub'), 'text-anchor="middle" class="mono mute" font-size="10"')}
    <path class="ln" d="M344 214H414" marker-end="url(#p2)"/>
    <rect class="fill ln" x="420" y="84" width="304" height="262"/><rect fill="url(#p2h)" x="420" y="84" width="304" height="24"/><path class="ln" d="M420 108H724"/>
    ${tx(434, 101, T('eq'), 'class="mono" font-size="11" letter-spacing="1"')}
    <path class="dash" d="M456 224H690"/>${tx(430, 227, '0 dB', 'class="mono mute" font-size="9"')}
    ${tx(430, 146, '+12', 'class="mono mute" font-size="9"')}${tx(430, 312, '−12', 'class="mono mute" font-size="9"')}
    ${bands.map((b, i) => `<path class="ln" d="M${fx(i) + 22} 150V300"/>${[150, 187, 224, 262, 300].map((y) => `<path class="thin" d="M${fx(i) + 17} ${y}H${fx(i) + 27}"/>`).join('')}
      <rect class="solid ln" x="${fx(i) + 10}" y="217" width="24" height="14" rx="2"/><path class="inv ln" d="M${fx(i) + 14} 224H${fx(i) + 30}"/>
      ${glyph(i, fx(i) + 22, 130)}${tx(fx(i) + 22, 322, b[0], 'class="mono" text-anchor="middle" font-size="11" font-weight="600"')}${tx(fx(i) + 22, 336, b[1], 'text-anchor="middle" font-style="italic" class="mute" font-size="11"')}`).join('')}
    <path class="ln" d="M724 214H766" marker-end="url(#p2)"/>
    <circle class="fill ln" cx="816" cy="214" r="44"/><circle class="thin" cx="816" cy="214" r="34"/>
    <path style="stroke:#d9540a;stroke-width:5;fill:none;stroke-linecap:round" d="M796 240A34 34 0 1 1 836 240"/><path class="ln" style="stroke-width:2" d="M816 214L832 192"/><circle class="solid" cx="816" cy="214" r="4"/>
    ${tx(816, 282, T('master'), 'text-anchor="middle" font-size="15" font-weight="700"')}${tx(816, 298, T('masterSub'), 'text-anchor="middle" class="mono mute" font-size="10"')}
    <path class="ln" d="M862 214H890" marker-end="url(#p2)"/>
    <path class="fill ln" d="M896 202h10l14-12v48l-14-12h-10z"/><path class="ln" d="M928 202q8 12 0 24"/>
    ${tx(912, 262, T('out'), 'text-anchor="middle" font-size="15" font-weight="700"')}
  </svg>`;
}

function svgUi() {
  const d = C.sheet.ui.d, T = (k) => t(d[k]);
  const x0 = 90, w = 378, y0 = 100, r = x0 + w;
  const Z = [['title', 32, null], ['now', 70, 'nowSub'], ['seek', 30, 'seekSub'], ['ctl', 62, 'ctlSub'], ['album', 115, 'albumSub'], ['queue', 296, 'queueSub'], ['foot', 43, 'footSub']];
  let y = y0; const pos = {};
  Z.forEach(([k, h]) => { pos[k] = [y, h]; y += h; });
  const H = y - y0;
  const mid = (k) => pos[k][0] + pos[k][1] / 2;
  const callouts = [['title', mid('title')], ['now', mid('now')], ['seek', mid('seek')], ['ctl', mid('ctl') + 14], ['album', mid('album')], ['queue', mid('queue') - 30], ['panel', y0 + H - 110], ['foot', mid('foot')]];
  const lab = (k, cy, n) => {
    const subKey = k === 'panel' ? 'panelSub' : (Z.find((z) => z[0] === k) || [])[2];
    const lines = subKey ? wrap(T(subKey), 30) : [];
    const top = cy - (lines.length * 13 + 14) / 2 + 12;
    const edge = k === 'panel' ? r : r;
    return `<path class="thin" d="M${edge} ${cy}H${496}"/>${num(508, cy, n)}${tx(528, top, T(k), 'font-size="13" font-weight="700"')}${lines.map((l, i) => tx(528, top + 15 + i * 13, l, 'font-size="11" font-style="italic" class="mute"')).join('')}`;
  };
  const rows = [0, 1, 2, 3, 4].map((i) => { const ry = pos.queue[0] + 12 + i * 34; return `<path class="thin" d="M${x0 + 16} ${ry}H${x0 + 22}"/><path class="thin" d="M${x0 + 44} ${ry}H${x0 + 44 + 120 + (i % 3) * 30}"/><path class="thin" d="M${r - 44} ${ry}H${r - 16}"/><path class="thin" d="M${x0} ${ry + 17}H${r}"/>`; }).join('');
  const [ty] = pos.title, [ny] = pos.now, [sy] = pos.seek, [cy] = pos.ctl, [ay] = pos.album, [fy] = pos.foot;
  const ctl = `<circle class="ln" cx="${x0 + 189}" cy="${cy + 31}" r="20"/><path class="solid" d="M${x0 + 183} ${cy + 22}v18l15-9z"/><circle class="ln" cx="${x0 + 145}" cy="${cy + 31}" r="10"/><circle class="ln" cx="${x0 + 233}" cy="${cy + 31}" r="10"/><circle class="ln" cx="${x0 + 30}" cy="${cy + 31}" r="10"/><circle class="ln" cx="${x0 + 60}" cy="${cy + 31}" r="10"/><circle class="ln" cx="${x0 + 290}" cy="${cy + 31}" r="10"/><circle class="ln" cx="${x0 + 318}" cy="${cy + 31}" r="10"/><path class="ln" d="M${x0 + 334} ${cy + 31}H${x0 + 362}"/>`;
  return `<svg class="draw draw-ui" viewBox="0 0 760 ${y0 + H + 40}" role="img" aria-label="${esc(t(C.sheet.ui.cap))}">${plateDefs('p3')}${plateHead(760, t(C.sheet.ui.cap))}
    <rect class="ln" x="${x0}" y="${y0}" width="${w}" height="${H}"/>
    ${Z.slice(0, -1).map(([k]) => `<path class="thin" d="M${x0} ${pos[k][0] + pos[k][1]}H${r}"/>`).join('')}
    <path class="thin" d="M${x0} ${fy}H${r}"/>
    <path class="thin" d="M${x0 + 16} ${ny + 16}H${x0 + 90}"/><path class="thin" d="M${x0 + 16} ${ny + 38}H${x0 + 150}"/><path class="ln" d="M${x0 + 16} ${ny + 58}H${x0 + 250}" />
    <path class="ln" d="M${x0 + 48} ${sy + 15}H${r - 48}"/><circle class="solid" cx="${x0 + 120}" cy="${sy + 15}" r="3"/>${tx(x0 + 16, sy + 19, '0:00', 'font-size="9" class="mute"')}${tx(r - 16, sy + 19, '-0:00', 'font-size="9" text-anchor="end" class="mute"')}
    ${ctl}
    <rect class="fill ln" x="${x0 + 14}" y="${ay + 14}" width="86" height="86"/><path class="thin" d="M${x0 + 14} ${ay + 14}L${x0 + 100} ${ay + 100}M${x0 + 100} ${ay + 14}L${x0 + 14} ${ay + 100}"/>
    <path class="thin" d="M${x0 + 116} ${ay + 36}H${x0 + 250}"/><path class="thin" d="M${x0 + 116} ${ay + 56}H${x0 + 200}"/><path class="thin" d="M${x0 + 116} ${ay + 76}H${x0 + 170}"/>
    ${rows}
    <rect class="ln" x="${x0 + 12}" y="${fy + 10}" width="80" height="23"/><rect class="ln" x="${x0 + 100}" y="${fy + 10}" width="74" height="23"/><rect class="thin" x="${r - 72}" y="${fy + 10}" width="60" height="23"/>
    <rect class="dash" x="${x0 + 8}" y="${y0 + H - 168}" width="${w - 16}" height="160"/>
    ${tx(x0 + w / 2, ay + 70, T('cover'), 'font-size="0"')}${tx(x0 + 57, ay + 62, T('cover'), 'font-size="10" text-anchor="middle"')}
    ${callouts.map(([k, cyy], i) => lab(k, cyy, i + 1)).join('')}
    <path class="ln" d="M${x0} ${y0 - 22}H${r}M${x0} ${y0 - 28}V${y0 - 16}M${r} ${y0 - 28}V${y0 - 16}"/>${tx(x0 + w / 2, y0 - 30, T('w') + ' px', 'text-anchor="middle" font-size="11"')}
    <path class="ln" d="M${x0 - 44} ${y0}V${y0 + H}M${x0 - 50} ${y0}H${x0 - 38}M${x0 - 50} ${y0 + H}H${x0 - 38}"/>${tx(x0 - 54, y0 + H / 2, T('h') + ' px', `text-anchor="middle" font-size="11" transform="rotate(-90 ${x0 - 54} ${y0 + H / 2})"`)}
    <path class="ln" d="M${x0 - 16} ${y0}V${y0 + 32}M${x0 - 22} ${y0}H${x0 - 10}M${x0 - 22} ${y0 + 32}H${x0 - 10}"/>${tx(x0 - 20, y0 + 20, T('t'), 'text-anchor="end" font-size="10"')}
  </svg>`;
}

/* ================= Descarga ================= */
function renderDownload() {
  const D = C.download, ok = !!DL.href;
  $('#descarga').setAttribute('aria-labelledby', 'dl-title');
  const btn = ok ? `<a class="btn" href="${esc(DL.href)}" download>${ICON.down}<span>${esc(t(D.button))}</span></a>` : `<span class="btn" role="link" aria-disabled="true">${ICON.down}<span>${esc(t(D.soon))}</span></span>`;
  const meta = `<dl class="dl-meta"><div><dt>${esc(t(D.meta.file))}</dt><dd class="mono">${esc(DL.file || '')}</dd></div>${DL.size ? `<div><dt>${esc(t(D.meta.size))}</dt><dd>${esc(DL.size)}</dd></div>` : ''}<div><dt>${esc(t(D.meta.req))}</dt><dd>${esc(t(D.req))}</dd></div>${DL.sha256 ? `<div><dt>${esc(t(D.meta.hash))}</dt><dd class="mono">${esc(DL.sha256)}</dd></div>` : ''}</dl>`;
  $('#descarga').innerHTML = `
    ${secHead(D.num, 'dl-title', D.title)}
    <div class="dl-grid">
      <div class="dl-card"><p class="sec-intro">${esc(t(D.intro))}</p><div>${btn}</div>${meta}</div>
      <div>
        <h3 class="list-title">${esc(t(D.stepsTitle))}</h3>
        <ol class="steps">${D.steps.map((s) => `<li><span>${esc(t(s))}</span></li>`).join('')}</ol>
        <div class="dl-block"><h3>${esc(t(D.warnTitle))}</h3>${D.warn.map((p) => `<p>${esc(t(p))}</p>`).join('')}</div>
        <div class="dl-block"><h3>${esc(t(D.removeTitle))}</h3><p>${esc(t(D.remove))}</p></div>
      </div>
    </div>`;
}

(() => {
  const b = document.getElementById('toTop');
  if (!b) return;
  const on = () => { const show = scrollY > Math.max(600, innerHeight * 0.8); if (show) b.hidden = false; b.classList.toggle('on', show); b.tabIndex = show ? 0 : -1; };
  addEventListener('scroll', on, { passive: true }); on();
  b.addEventListener('click', () => { scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); if (location.hash) history.replaceState(null, '', location.pathname + location.search); });
})();
init().catch((err) => { console.error(err); $('#hero').innerHTML = '<p class="lead">Tono</p>'; });
