/* camilog · aplicación de una sola página. Sin dependencias.
   Los textos viven en data/*.json; aquí solo hay comportamiento. */

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad2 = (n) => String(n).padStart(2, '0');

const params = new URLSearchParams(location.search);
const mqDesktop = matchMedia('(min-width:900px)');
const mqHover = matchMedia('(hover:hover)');
const mqReduce = matchMedia('(prefers-reduced-motion:reduce)');

let CFG, C, PR, LAB, MU;
let lang = 'es';
let SECTIONS = [];

/* ---------- datos y utilidades de texto ---------- */
async function loadJSON(path) {
  const r = await fetch(path, { cache: 'no-cache' });
  if (!r.ok) throw new Error(path + ' ' + r.status);
  return r.json();
}
const pick = (node) => (node && typeof node === 'object' ? node[lang] ?? node.es ?? '' : node ?? '');
const get = (path, root = C) => path.split('.').reduce((o, k) => (o == null ? o : o[k]), root);
const T = (path) => pick(get(path));

const ICON = {
  se: '<svg class="ar" viewBox="0 0 12 12" width="0.8em" height="0.8em" aria-hidden="true"><path d="M2 2l8 8M10 3.5V10H3.5" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>',
  ne: '<svg class="ar" viewBox="0 0 12 12" width="0.8em" height="0.8em" aria-hidden="true"><path d="M2 10l8-8M3.5 2H10v6.5" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>'
};

/* nombre de un caso: la nota opcional (nameNote) sale en tamaño menor */
const fullName = (c) => pick(c.name) + (c.nameNote ? ' ' + c.nameNote : '');
const nameHTML = (c) => esc(pick(c.name)) + (c.nameNote ? ` <small class="name-note">${esc(c.nameNote)}</small>` : '');

/* material visual de un caso: images (antiguo) y media se unen; cada pieza es image, video o embed */
const caseMedia = (c) => [...(c.images || []).map((m) => ({ type: 'image', ...m })), ...(c.media || [])];
const firstImage = (c) => caseMedia(c).find((m) => m.type === 'image' || m.poster);
const mediaSrc = (m) => m.small || (m.type === 'image' ? m.src : m.poster); /* versión liviana para miniaturas */

/* ---------- inicio ---------- */
/* Posición de regreso: el navegador restaura el scroll antes de que el contenido exista (se pinta con JS),
   así que la restauración se hace a mano, después de renderizar. */
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
let retSec = null;
const goSection = (id) => { const el = id && document.getElementById(id); if (el && !el.hidden) el.scrollIntoView({ behavior: 'instant', block: 'start' }); };
addEventListener('pagehide', () => { try { sessionStorage.setItem('home:y', String(scrollY)); } catch {} });
function restorePosition() {
  const nav = performance.getEntriesByType?.('navigation')?.[0]?.type;
  let y = null; try { y = sessionStorage.getItem('home:y'); } catch {}
  const apply = () => {
    if (nav === 'back_forward' && y !== null) window.scrollTo({ top: +y, behavior: 'instant' });
    else if (location.hash.length > 1) goSection(location.hash.slice(1).split('/')[0]);
  };
  apply();
  addEventListener('load', apply, { once: true });
}
async function init() {
  [CFG, C, PR, LAB, MU] = await Promise.all([
    loadJSON('data/config.json'), loadJSON('data/content.json'), loadJSON('data/projects.json'),
    loadJSON('data/lab.json'), loadJSON('data/music.json')
  ]);
  PR.all = PR.cases; PR.cases = PR.all.filter((c) => !c.hidden); /* casos con hidden:true solo se abren desde Trayectoria */
  const saved = localStorage.getItem('lang');
  lang = saved === 'en' || saved === 'es' ? saved : navigator.language?.toLowerCase().startsWith('en') ? 'en' : CFG.site.defaultLang || 'es';

  const labOn = LAB.pieces.length >= CFG.lab.minPieces || params.get('lab') === '1';
  SECTIONS = [
    { id: 'inicio', key: 'home' }, { id: 'proyectos', key: 'projects' },
    labOn && { id: 'laboratorio', key: 'lab' },
    { id: 'que-hago', key: 'what' }, { id: 'trayectoria', key: 'path' },
    { id: 'musica', key: 'music' }, { id: 'contacto', key: 'contact' }
  ].filter(Boolean);

  const motion = mqDesktop.matches && mqHover.matches && !mqReduce.matches;
  document.documentElement.classList.toggle('motion', motion);

  renderAll();
  bindGlobal();
  requestAnimationFrame(() => requestAnimationFrame(() => document.documentElement.classList.add('loaded')));
  routeFromHash();
  if (overlay().hidden) restorePosition();
}

function renderAll() {
  document.documentElement.lang = lang;
  document.title = T('meta.title');
  $('meta[name="description"]').content = T('meta.description');
  $('meta[property="og:title"]').content = T('meta.title');
  $('meta[property="og:description"]').content = T('meta.description');
  $$('[data-i18n]').forEach((el) => (el.textContent = T(el.dataset.i18n)));
  $('#deskNav').setAttribute('aria-label', T('ui.mainNav'));
  $('#langSwitch').setAttribute('aria-label', T('ui.langLabel'));
  $$('#langSwitch button, #menuFoot [data-lang]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lang === lang)));
  $('#tabbar').setAttribute('aria-label', T('ui.mobileNav'));
  $('#menuClose').setAttribute('aria-label', T('ui.close'));
  $('#toTop').setAttribute('aria-label', T('ui.top')); $('#toTop').title = T('ui.top');
  $('#menuScreen').setAttribute('aria-label', T('ui.menu'));

  renderHeader();
  renderHero();
  renderProjects();
  renderLab();
  renderWhat();
  renderPath();
  renderMusic();
  renderContact();
  renderFooter();
  renderTabbar();
  renderMenu();
  $('#laboratorio').hidden = !SECTIONS.some((s) => s.id === 'laboratorio');
  observeReveal();
  observeSections();
  // bindProjectHover(); (imagen flotante retirada)
  if (!$('#caseOverlay').hidden && currentCase) renderCase(currentCase);
  renderMini();
}

const num = (id) => pad2(SECTIONS.findIndex((s) => s.id === id) + 1);
const total = () => pad2(SECTIONS.length);
const head = (id, titleId, key) => `
  <div class="sec-head reveal"><span class="mono">${num(id)} /${total()}</span></div>
  <h2 class="title reveal" id="${titleId}">${esc(T('nav.' + key))}</h2>`;

/* ---------- encabezado ---------- */
function renderHeader() {
  $('#deskNav').innerHTML = SECTIONS.filter((s) => s.id !== 'inicio')
    .map((s) => `<a href="#${s.id}" data-sec="${s.id}">${esc(T('nav.' + s.key))}</a>`).join('');
  const cv = $('#cvHeader');
  const url = CFG.cv[lang];
  cv.innerHTML = `${esc(T('ui.cv'))} ${ICON.se}`;
  if (url) { cv.href = url; cv.setAttribute('download', ''); cv.removeAttribute('title'); }
  else { cv.href = '#contacto'; cv.removeAttribute('download'); cv.title = T('ui.soon'); }
}

/* ---------- inicio ---------- */
function renderHero() {
  const lines = get('hero.roleLines')[lang] || get('hero.roleLines').es;
  const tileCases = PR.cases.filter((c) => !c.noTile); /* noTile: aparece en Proyectos pero no en los cuadros del inicio */
  const tiles = tileCases.map((c, i) => {
    const img = c.thumb ? { type: "image", src: c.thumb } : firstImage(c);
    return `<a class="tile${img ? ' has-img' : ''}" href="#proyectos/${c.id}" data-case="${c.id}" aria-label="${esc(fullName(c))}">
      <span class="mono">${pad2(i + 1)}</span>
      ${img ? `<img class="tile-img" src="${esc(mediaSrc(img))}" alt="" loading="lazy">` : ''}
      <span class="tile-name">${nameHTML(c)}</span></a>`;
  }).join('');
  $('#inicio').innerHTML = `
    <h1 class="hero-title" id="hero-title">${lines.map((l) => `<span class="line"><span>${esc(l)}</span></span>`).join('')}</h1>
    <div class="hero-side">
      <p class="hero-name">${esc(T('hero.name'))}</p>
      <p class="hero-value">${esc(T('hero.value'))}</p>
      <div class="hero-cta">
        <a class="btn btn-solid" href="#contacto">${esc(T('ui.talk'))} ${ICON.se}</a>
        <a class="btn" href="#proyectos">${esc(T('hero.projects'))} ${ICON.se}</a>
      </div>
    </div>
    <div class="hero-sel">
      <div class="sel-label mono"><span>${esc(T('hero.selection'))}</span><span>/${pad2(tileCases.length)}</span></div>
      <div class="sel-grid">${tiles}</div>
    </div>`;
}

/* ---------- proyectos ---------- */
function renderProjects() {
  $('#proyectos').innerHTML = head('proyectos', 'projects-title', 'projects') + `
    <div class="proj-list">${PR.cases.map((c, i) => `
      <a class="proj-row reveal" href="#proyectos/${c.id}" data-case="${c.id}" data-i="${i}">
        <span class="mono">${pad2(i + 1)}</span>
        <span class="proj-name">${nameHTML(c)}</span>
        <span class="proj-role">${esc(pick(c.role))}</span>
        <span class="proj-year">${esc(c.years)}</span>
      </a>`).join('')}</div>`;
}

function bindProjectHover() {
  const thumb = $('#hoverThumb');
  if (!(mqDesktop.matches && mqHover.matches)) return;
  let tx = 0, ty = 0, cx = 0, cy = 0, raf = 0;
  const loop = () => {
    cx += (tx - cx) * 0.16; cy += (ty - cy) * 0.16;
    thumb.style.transform = `translate3d(${cx}px,${cy}px,0) scale(${thumb.classList.contains('on') ? 1 : 0.92})`;
    raf = Math.abs(tx - cx) + Math.abs(ty - cy) > 0.5 || thumb.classList.contains('on') ? requestAnimationFrame(loop) : 0;
  };
  $$('.proj-row').forEach((row) => {
    const c = PR.cases[+row.dataset.i];
    row.addEventListener('mouseenter', (e) => {
      const img = firstImage(c);
      if (!img) return; /* sin imagen del caso no hay miniatura: nunca se muestra una tarjeta vacía */
      thumb.innerHTML = `<img src="${esc(mediaSrc(img))}" alt="">`;
      tx = cx = e.clientX + 24; ty = cy = e.clientY - 120;
      thumb.classList.add('on');
      if (!raf) raf = requestAnimationFrame(loop);
    });
    row.addEventListener('mousemove', (e) => { tx = e.clientX + 24; ty = e.clientY - 120; });
    row.addEventListener('mouseleave', () => thumb.classList.remove('on'));
  });
}

const external = (u) => /^https?:/.test(u);

/* ---------- laboratorio ---------- */
function renderLab() {
  if (!SECTIONS.some((s) => s.id === 'laboratorio')) { $('#laboratorio').innerHTML = ''; return; }
  const pieces = LAB.pieces.map((p) => `
    <a class="lab-piece reveal" href="${esc(p.url || '#')}" ${external(p.url || '') ? 'target="_blank" rel="noopener"' : ''}>
      ${p.image ? `<span class="lab-img"><img src="${esc(lang === 'en' && p.imageEn ? p.imageEn : p.image)}" ${p.imageSmall ? `srcset="${esc(lang === 'en' && p.imageSmallEn ? p.imageSmallEn : p.imageSmall)} 700w, ${esc(lang === 'en' && p.imageEn ? p.imageEn : p.image)} 1400w" sizes="(min-width:900px) 60vw, 100vw"` : ''} alt="${esc(pick(p.alt) || '')}" loading="lazy"></span>` : ''}
      <span class="lab-body">
        <span class="mono">${pad2(LAB.pieces.indexOf(p) + 1)}</span>
        <h3>${esc(pick(p.title))}</h3>
        <span class="lab-text">${esc(pick(p.text))}</span>
        ${p.url ? `<span class="arrow-link">${esc(pick(p.cta) || pick(p.title))} ${external(p.url) ? ICON.ne : ICON.se}</span>` : ''}
      </span>
    </a>`).join('');
  $('#laboratorio').innerHTML = head('laboratorio', 'lab-title', 'lab') +
    `<p class="lead lab-intro reveal">${esc(T('lab.intro'))}</p>` +
    (pieces ? `<div class="lab-grid${LAB.pieces.length === 1 ? ' solo' : LAB.pieces.length === 3 ? ' tres' : ''}">${pieces}</div>` : `<p class="lab-empty mono">${esc(T('lab.empty'))}</p>`);
}

/* ---------- qué hago ---------- */
function renderWhat() {
  const items = get('what.items');
  $('#que-hago').innerHTML = head('que-hago', 'what-title', 'what') + `
    <p class="lead what-open reveal">${esc(T('what.opening'))}</p>
    <div class="what-grid">${items.map((it, i) => `
      <article class="what-item reveal" style="--d:${i * 0.08}s">
        <span class="mono">${pad2(i + 1)}</span>
        <h3>${esc(pick(it.title))}</h3>
        <p>${esc(pick(it.text))}</p>
      </article>`).join('')}</div>
    <p class="lead what-close reveal">${esc(T('what.closing'))}</p>`;
}

/* ---------- trayectoria ---------- */
function renderPath() {
  const rows = get('path.rows');
  const url = CFG.cv[lang];
  $('#trayectoria').innerHTML = head('trayectoria', 'path-title', 'path') + `
    <div class="path-list">${rows.map((r) => {
      const inner = `<span class="period">${esc(pick(r.period))}</span><h3>${esc(pick(r.org))}</h3><p>${esc(pick(r.text))}</p>${r.case ? `<span class="go">${ICON.se}</span>` : ''}`;
      return r.case
        ? `<a class="path-row reveal" href="#proyectos/${r.case}" data-case="${r.case}">${inner}</a>`
        : `<div class="path-row reveal">${inner}</div>`;
    }).join('')}</div>
    <p class="path-free reveal">${esc(T('path.freelance'))}</p>
    <p class="path-cv reveal"><a class="arrow-link" href="${url ? esc(url) : '#contacto'}" ${url ? 'download' : ''}>${esc(T('path.cvLink'))} ${ICON.se}</a></p>`;
}

/* ---------- música y reproductor ---------- */
const player = { audio: new Audio(), col: null, idx: 0, started: false, roots: [] };
player.audio.preload = 'none';
const activeCols = () => MU.collections.filter((c) => c.tracks?.length);
const curTrack = () => {
  const col = MU.collections.find((c) => c.id === player.col);
  return col ? { col, t: col.tracks[player.idx] } : null;
};
const fmt = (s) => (isFinite(s) ? `${Math.floor(s / 60)}:${pad2(Math.floor(s % 60))}` : '0:00');

/* bloque destacado de Música: caso con featuredIn:'music', se abre en la vista ampliada */
function musicFeature() {
  const c = PR.all.find((x) => x.featuredIn === 'music');
  const band = c ? `<a class="proj-row reveal" href="#proyectos/${c.id}" data-case="${c.id}">
      <span class="mono"></span>
      <span class="proj-name">${esc(pick(c.name))}</span>
      <span class="proj-role">${esc(pick(c.role))}</span>
      <span class="proj-year">${esc(pick(c.yearsLabel))}</span>
    </a>` : '';
  const prod = `<a class="proj-row reveal" href="lab/tono/">
      <span class="mono"></span>
      <span class="proj-name">${esc(T('music.prodTitle'))}</span>
      <span class="proj-year">${esc(T('music.prodCta'))} ${ICON.se}</span>
    </a>`;
  return `<div class="proj-list music-feature">${band}${prod}</div>`;
}

function renderMusic() {
  const dl = MU.download;
  $('#musica').innerHTML = head('musica', 'music-title', 'music') + `
    <p class="lead music-intro reveal">${esc(T('music.intro'))}</p>
    ${musicFeature()}
    ${dl ? `<div class="p-dl reveal"><a class="btn" href="${esc(dl.href)}" download>${esc(T('music.download'))} ${ICON.se}</a><small>${esc(T('music.downloadNote'))}</small></div>` : ''}`;
  player.roots = [];
}

function mountPlayer(el) {
  const cols = activeCols();
  el.innerHTML = `
    <div class="p-tabs" role="tablist" aria-label="${esc(T('music.collections'))}">${cols.map((c) => `
      <button class="p-tab" role="tab" type="button" data-col="${c.id}" aria-selected="${c.id === player.col}">${esc(pick(c.label))}</button>`).join('')}</div>
    <div class="p-now">
      <div><p class="mono mute" data-f="col"></p><p class="p-title" data-f="title" aria-live="polite"></p></div>
      <div>
        <div class="p-ctl">
          <button class="p-btn" type="button" data-a="prev" aria-label="${esc(T('music.prevTrack'))}">⏮</button>
          <button class="p-btn main" type="button" data-a="toggle" aria-label="${esc(T('music.play'))}">▶</button>
          <button class="p-btn" type="button" data-a="next" aria-label="${esc(T('music.nextTrack'))}">⏭</button>
        </div>
        <div class="p-bar mono"><span data-f="cur">0:00</span><input type="range" min="0" max="100" step="0.1" value="0" data-f="seek" aria-label="${esc(T('music.seek'))}"><span data-f="dur">0:00</span></div>
      </div>
    </div>
    <ul class="p-list" data-f="list"></ul>`;
  el.addEventListener('click', onPlayerClick);
  el.querySelector('[data-f="seek"]').addEventListener('input', (e) => {
    if (isFinite(player.audio.duration)) player.audio.currentTime = (e.target.value / 100) * player.audio.duration;
  });
  player.roots.push(el);
  syncPlayer();
}

function onPlayerClick(e) {
  const tab = e.target.closest('[data-col]'); const act = e.target.closest('[data-a]'); const tr = e.target.closest('[data-i]');
  if (tab) { player.col = tab.dataset.col; player.idx = 0; syncPlayer(); }
  else if (tr) loadTrack(player.col, +tr.dataset.i, true);
  else if (act) {
    const a = act.dataset.a;
    if (a === 'toggle') (player.started ? (player.audio.paused ? player.audio.play() : player.audio.pause()) : loadTrack(player.col, player.idx, true));
    if (a === 'next') step(1);
    if (a === 'prev') step(-1);
  }
}
function step(d) {
  const col = MU.collections.find((c) => c.id === player.col); if (!col) return;
  loadTrack(col.id, (player.idx + d + col.tracks.length) % col.tracks.length, true);
}
function loadTrack(colId, idx, play) {
  player.col = colId; player.idx = idx; player.started = true;
  const x = curTrack(); if (!x) return;
  player.audio.src = x.t.src;
  if (play) player.audio.play().catch(() => {});
  syncPlayer(); renderMini();
}
['play', 'pause', 'timeupdate', 'loadedmetadata', 'ended'].forEach((ev) => player.audio.addEventListener(ev, () => {
  if (ev === 'ended') step(1);
  syncPlayer();
}));

function syncPlayer() {
  const x = curTrack(); const playing = player.started && !player.audio.paused;
  const pct = isFinite(player.audio.duration) && player.audio.duration ? (player.audio.currentTime / player.audio.duration) * 100 : 0;
  player.roots.forEach((el) => {
    if (!el.isConnected) return;
    $$('.p-tab', el).forEach((b) => b.setAttribute('aria-selected', String(b.dataset.col === player.col)));
    if (x) {
      $('[data-f="col"]', el).textContent = pick(x.col.label);
      $('[data-f="title"]', el).textContent = x.t.title;
      $('[data-f="list"]', el).innerHTML = x.col.tracks.map((t, i) => `
        <li><button type="button" data-i="${i}" ${i === player.idx && player.started ? 'aria-current="true"' : ''}><span class="mono">${pad2(i + 1)}</span><span>${esc(t.title)}</span></button></li>`).join('');
    }
    const tg = $('[data-a="toggle"]', el);
    tg.textContent = playing ? '❚❚' : '▶'; tg.setAttribute('aria-label', T(playing ? 'music.pause' : 'music.play'));
    $('[data-f="cur"]', el).textContent = fmt(player.audio.currentTime);
    $('[data-f="dur"]', el).textContent = fmt(player.audio.duration);
    $('[data-f="seek"]', el).value = pct;
  });
  const mp = $('#miniPlayer .p-btn');
  if (mp) { mp.textContent = playing ? '❚❚' : '▶'; mp.setAttribute('aria-label', T(playing ? 'music.pause' : 'music.play')); }
}

function renderMini() {
  const box = $('#miniPlayer'); const x = curTrack();
  if (!player.started || !x) { box.hidden = true; box.innerHTML = ''; return; }
  box.hidden = false;
  box.innerHTML = `<button class="mp-open" type="button" aria-label="${esc(T('music.expand'))}"><span class="t">${esc(x.t.title)}</span><span class="mono">${esc(pick(x.col.label))}</span></button>
    <button class="p-btn" type="button" aria-label="${esc(T('music.play'))}">▶</button>`;
  $('.mp-open', box).onclick = openPlayerSheet;
  $('.p-btn', box).onclick = () => (player.audio.paused ? player.audio.play() : player.audio.pause());
  syncPlayer();
}
function openPlayerSheet() {
  const sh = $('#playerSheet'); const inner = $('#playerSheetInner');
  sh.hidden = false; mountPlayer(inner);
  inner.insertAdjacentHTML('afterbegin', `<div class="case-top"><button class="case-close" type="button" id="psClose">${esc(T('ui.close'))}</button></div>`);
  requestAnimationFrame(() => sh.classList.add('open'));
  setInert(true); document.body.classList.add('locked');
  const close = () => { sh.classList.remove('open'); setTimeout(() => { sh.hidden = true; player.roots = player.roots.filter((r) => r !== inner); }, 380); setInert(false); document.body.classList.remove('locked'); };
  $('#psClose').onclick = close;
  sh.onkeydown = (e) => e.key === 'Escape' && close();
  $('#psClose').focus();
}

/* ---------- contacto ---------- */
function renderContact() {
  const em = CFG.contact.email;
  const cvRow = (k, label) => {
    const u = CFG.cv[k];
    return `<div class="contact-row reveal"><span class="mono">${esc(T('ui.cv'))}</span>
      <span class="val">${esc(T(label))}</span>
      ${u ? `<a class="btn" href="${esc(u)}" download>PDF ${ICON.se}</a>` : `<span class="btn" aria-disabled="true">${esc(T('ui.soon'))}</span>`}</div>`;
  };
  $('#contacto').innerHTML = head('contacto', 'contact-title', 'contact') + `
    <p class="contact-lead reveal">${esc(T('contact.lead'))}</p>
    <div class="contact-list">
      <div class="contact-row reveal"><span class="mono">${esc(T('contact.email'))}</span>
        <a class="val" href="mailto:${esc(em)}">${esc(em)}</a>
        <button class="btn copy-btn" type="button" id="copyBtn" aria-label="${esc(T('contact.copyLabel'))}">${esc(T('contact.copy'))}</button></div>
      <div class="contact-row reveal"><span class="mono">${esc(T('contact.linkedin'))}</span>
        <a class="val" href="${esc(CFG.contact.linkedin)}" target="_blank" rel="noopener">${esc(CFG.contact.linkedinLabel)}</a>
        <a class="btn" href="${esc(CFG.contact.linkedin)}" target="_blank" rel="noopener" aria-label="LinkedIn">${ICON.ne}</a></div>
      ${cvRow('es', 'contact.cvEs')}${cvRow('en', 'contact.cvEn')}
    </div>
    <p class="sr-only" id="copyLive" role="status" aria-live="polite" style="position:absolute;left:-9999px"></p>`;
  $('#copyBtn').addEventListener('click', async () => {
    const b = $('#copyBtn');
    try { await navigator.clipboard.writeText(em); }
    catch { const t = document.createElement('textarea'); t.value = em; document.body.append(t); t.select(); document.execCommand('copy'); t.remove(); }
    b.textContent = T('contact.copied'); $('#copyLive').textContent = T('contact.copied');
    setTimeout(() => { b.textContent = T('contact.copy'); }, 2000);
  });
}

function renderFooter() {
  $('#footer').innerHTML = `<span>© ${new Date().getFullYear()} camilog · ${esc(T('hero.name'))}</span><span>${esc(T('footer.rights'))}</span>`;
}

/* ---------- barra inferior y menú en arco (móvil) ---------- */
/* íconos de línea fina para la barra inferior móvil (sin texto visible) */
const TAB_ICON = {
  home: '<path d="M4 11.2 12 4.5l8 6.7"/><path d="M6.2 9.6V19.5h11.6V9.6"/><path d="M10 19.5v-5h4v5"/>',
  projects: '<path d="M3.8 7.2a1 1 0 0 1 1-1h4.6l2 2.3h7.8a1 1 0 0 1 1 1V18a1 1 0 0 1-1 1H4.8a1 1 0 0 1-1-1z"/>',
  music: '<path d="M9.2 17V6.2l9.6-2v10.6"/><circle cx="7" cy="17.2" r="2.2"/><circle cx="16.6" cy="15" r="2.2"/><path d="M9.2 9.4l9.6-2"/>',
  contact: '<rect x="3.5" y="5.5" width="17" height="13" rx="1.6"/><path d="m4.2 7.2 7.8 5.8 7.8-5.8"/>',
  menu: '<path d="M4.5 8.5h15"/><path d="M9.5 15.5h10"/>'
};
function renderTabbar() {
  const tabs = [
    { id: 'inicio', key: 'home' }, { id: 'proyectos', key: 'projects' },
    { id: 'musica', key: 'music' }, { id: 'contacto', key: 'contact' }
  ];
  const svg = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true">${TAB_ICON[k]}</svg>`;
  $('#tabbar').innerHTML = tabs.map((t) => `<a class="tab" href="#${t.id}" data-sec="${t.id}" aria-label="${esc(T('nav.' + t.key))}" title="${esc(T('nav.' + t.key))}">${svg(t.key)}</a>`).join('') +
    `<button class="tab" type="button" id="tabMenu" aria-haspopup="dialog" aria-label="${esc(T('ui.menu'))}" title="${esc(T('ui.menu'))}">${svg('menu')}</button>`;
  $('#tabMenu').addEventListener('click', openMenu);
}

function renderMenu() {
  $('#arc').innerHTML = `<svg aria-hidden="true"><path id="arcPath"/></svg>` + SECTIONS.map((s, i) =>
    `<a class="arc-item" href="#${s.id}" data-sec="${s.id}"><span class="n">${pad2(i + 1)}</span><span class="t">${esc(T('nav.' + s.key))}</span></a>`).join('');
  $('#menuFoot').innerHTML = `<div class="lang" role="group" aria-label="${esc(T('ui.langLabel'))}">
      <button type="button" data-lang="es" aria-pressed="${lang === 'es'}">ES</button><span aria-hidden="true">/</span>
      <button type="button" data-lang="en" aria-pressed="${lang === 'en'}">EN</button></div>
    <a class="btn" href="#contacto">${esc(T('ui.talk'))} ${ICON.se}</a>`;
  $$('#arc .arc-item, #menuFoot .btn').forEach((a) => a.addEventListener('click', () => closeMenu(false)));
}

function layoutArc() {
  const arc = $('#arc'); const W = arc.clientWidth, H = arc.clientHeight; if (!W || !H) return;
  const items = $$('.arc-item', arc); const n = items.length;
  const thm = 44 * Math.PI / 180; const topPad = 64, botPad = 24;
  const R = (H - topPad - botPad) / 2 / Math.sin(thm);
  const cy = topPad + (H - topPad - botPad) / 2; const x0 = Math.max(24, W * 0.09); const cx = x0 + R + 16;
  items.forEach((it, i) => {
    const th = n === 1 ? 0 : -thm + (2 * thm * i) / (n - 1);
    const x = cx - R * Math.cos(th), y = cy + R * Math.sin(th);
    const k = Math.abs(th) / thm;
    it.style.left = x + 'px'; it.style.top = y + 'px';
    it.style.setProperty('--fs', (32 - 12 * k).toFixed(1) + 'px');
    it.style.maxWidth = (W - x - 16) + 'px';
  });
  const a = thm + 0.12; const px = (t) => cx - R * Math.cos(t) - 14, py = (t) => cy + R * Math.sin(t);
  $('#arcPath').setAttribute('d', `M ${px(-a)} ${py(-a)} A ${R} ${R} 0 0 0 ${px(a)} ${py(a)}`);
}
function openMenu() {
  const m = $('#menuScreen'); m.hidden = false; layoutArc();
  requestAnimationFrame(() => m.classList.add('open'));
  setInert(true, m); document.body.classList.add('locked');
  $('#tabMenu')?.setAttribute('aria-expanded', 'true');
  $('.arc-item[aria-current="true"], .arc-item', m).focus();
}
function closeMenu(restore = true) {
  const m = $('#menuScreen'); m.classList.remove('open');
  setTimeout(() => { m.hidden = true; }, 250);
  setInert(false); document.body.classList.remove('locked');
  $('#tabMenu')?.setAttribute('aria-expanded', 'false');
  if (restore) $('#tabMenu')?.focus();
}

/* ---------- vista expandida de un caso ---------- */
let currentCase = null, lastFocus = null;
const overlay = () => $('#caseOverlay');

function setInert(on, except) {
  ['main', '.site-header', '#footer', '#tabbar', '#miniPlayer', '#toTop'].forEach((sel) => {
    const el = $(sel); if (el) el.inert = on;
  });
  if (!on) ['#menuScreen', '#caseOverlay', '#playerSheet'].forEach((s) => { const e = $(s); if (e) e.inert = false; });
}

let caseAudios = [];
function bindTracks(root) {
  $$('.trk', root).forEach((li) => {
    const a = $('audio', li), btn = $('.trk-btn', li), bar = $('input', li), time = $('.trk-time', li), ic = $('span', btn);
    caseAudios.push(a);
    const sync = () => {
      ic.textContent = a.paused ? '▶' : '❚❚'; li.classList.toggle('on', !a.paused);
      time.textContent = a.duration ? `${fmt(a.currentTime)} / ${fmt(a.duration)}` : fmt(a.currentTime);
      if (a.duration && document.activeElement !== bar) bar.value = (a.currentTime / a.duration) * 100;
    };
    btn.addEventListener('click', () => {
      if (a.paused) { caseAudios.forEach((o) => o !== a && o.pause()); player.audio.pause(); a.play().catch(() => {}); } else a.pause();
    });
    bar.addEventListener('input', () => { if (a.duration) a.currentTime = (bar.value / 100) * a.duration; sync(); });
    ['play', 'pause', 'timeupdate', 'loadedmetadata', 'ended'].forEach((ev) => a.addEventListener(ev, sync));
  });
}
function renderCase(id) {
  const c = PR.all.find((x) => x.id === id); if (!c) return;
  const i = PR.cases.indexOf(c); const L = (k) => T('projects.labels.' + k);
  const prev = PR.cases[(i - 1 + PR.cases.length) % PR.cases.length], next = PR.cases[(i + 1) % PR.cases.length];
  const fields = c.fields.map((f) => {
    let body = '';
    if (f.text) body = `<p>${esc(pick(f.text)).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")}</p>`;
    if (f.groups) body = f.groups.map((g) => `<p class="names-group"><span class="names-label">${esc(pick(g.label))}</span></p><p class="names">${g.names.map((n) => `<span>${esc(n)}</span>`).join('')}</p>`).join('');
    if (f.names) body = `<p class="names">${f.names.map((n) => `<span>${esc(typeof n === 'object' ? pick(n) : n)}</span>`).join('')}</p>`;
    if (f.work) body = `<ul>${f.work.map((x, k) => `<li data-n="${pad2(k + 1)}"><span><strong>${esc(pick(x.area))}.</strong> ${esc(pick(x.text)).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")}</span></li>`).join('')}</ul>`;
    if (f.list) body = `<ul>${f.list.map((x, k) => `<li data-n="${pad2(k + 1)}">${esc(pick(x))}</li>`).join('')}</ul>`;
    return `<div class="field"><span class="mono">${esc(L(f.key))}</span><div>${body}</div></div>`;
  }).join('');
  const links = c.links?.length ? `<div class="field"><span class="mono">${esc(L('links'))}</span><div class="links">${c.links.map((l) =>
    external(l.href) ? `<a class="arrow-link" href="${esc(l.href)}" target="_blank" rel="noopener">${esc(pick(l.label))} ${ICON.ne}</a>` : `<a class="arrow-link" href="${esc(l.href)}">${esc(pick(l.label))} ${ICON.se}</a>`).join('')}</div></div>` : '';
  const media = caseMedia(c).filter((m) => m.type !== 'audio' && m.type !== 'heading');
  const audios = caseMedia(c).filter((m) => m.type === 'audio');
  const audioHead = caseMedia(c).find((m) => m.type === 'heading');
  caseAudios.forEach((a) => a.pause()); caseAudios = [];
  const tracks = audios.length ? `<div class="field case-audio"><span class="mono">${esc(pick(audioHead?.caption) || '')}</span><ul class="tracks">${audios.map((m, k) => `
      <li class="trk" data-k="${k}">
        <button type="button" class="trk-btn" aria-label="${esc(T('music.play'))}: ${esc(pick(m.caption))}"><span aria-hidden="true">▶</span></button>
        <div class="trk-body"><span class="trk-title">${esc(pick(m.caption))}</span>
          <div class="trk-bar mono"><input type="range" min="0" max="100" step="0.1" value="0" aria-label="${esc(T('music.seek'))}: ${esc(pick(m.caption))}"><span class="trk-time">0:00</span></div></div>
        <audio preload="none" src="${esc(m.src)}"></audio>
      </li>`).join('')}</ul></div>` : '';
  const fig = (m) => {
    const alt = esc(pick(m.alt)); const cap = m.caption ? `<figcaption class="mono">${esc(pick(m.caption))}</figcaption>` : '';
    if (m.type === 'heading') return `<h3 class="media-heading mono">${esc(pick(m.caption))}</h3>`;
    if (m.type === 'audio') return `<figure class="media audio${m.size === 'half' ? ' half' : ''}"><audio controls preload="none" src="${esc(m.src)}" aria-label="${alt}"></audio><figcaption class="mono">${esc(pick(m.caption))}</figcaption></figure>`;
    if (m.type === 'youtube') return `<figure class="media yt${m.size === 'third' ? ' third' : m.size === 'half' ? ' half' : ''}"><button type="button" class="yt-btn" data-yt="${esc(m.id)}" aria-label="${esc(T('music.play'))}: ${esc(pick(m.caption))}"><img src="https://i.ytimg.com/vi/${esc(m.id)}/hqdefault.jpg" alt="" loading="lazy" decoding="async" onerror="this.remove()"><span class="yt-play" aria-hidden="true">▶</span></button><figcaption class="mono">${esc(pick(m.caption))}</figcaption></figure>`;
    if (m.type === 'note') return `<p class="media-note mono">${esc(pick(m.caption))}</p>`;
    let el = '';
    if (m.type === 'video') el = `<video controls playsinline preload="metadata" ${m.poster ? `poster="${esc(m.poster)}"` : ''} ${m.alt ? `aria-label="${alt}"` : ''}><source src="${esc(m.src)}"></video>`;
    else if (m.type === 'embed') el = `<iframe src="${esc(m.src)}" title="${alt}" loading="lazy" allow="fullscreen; picture-in-picture" allowfullscreen></iframe>`;
    else el = `<img src="${esc(m.src)}" ${m.small ? `srcset="${esc(m.small)} ${m.size === 'quarter' || m.size === 'fifth' ? 480 : 640}w, ${esc(m.src)} ${m.size === 'quarter' ? 1000 : m.size === 'fifth' ? 900 : 1600}w" sizes="${m.size === 'quarter' || m.size === 'fifth' ? '(min-width:900px) 18vw, 48vw' : '(min-width:900px) 45vw, 100vw'}"` : ''} alt="${alt}" ${m.w ? `width="${m.w}" height="${m.h}"` : ''} loading="lazy">`;
    return `<figure class="media ${m.type}${m.size === 'half' ? ' half' : m.size === 'quarter' ? ' quarter' : m.size === 'fifth' ? ' fifth' : m.size === 'third' ? ' third' : m.size === 'q4' ? ' q4' : ''}">${el}${cap}${m.spotify ? `<iframe class="sp-embed" src="https://open.spotify.com/embed/album/${esc(m.spotify)}?utm_source=generator&theme=0" title="Spotify: ${alt}" width="100%" height="352" frameborder="0" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" loading="lazy"></iframe>` : ''}</figure>`;
  };
  const gallery = media.length ? `<div class="case-gallery">${media.map(fig).join('')}</div>` : '';
  $('#caseInner').innerHTML = `
    <div class="case-top">
      <button class="case-close" type="button" id="caseClose">← ${esc(T('projects.title'))}</button>
      <span class="case-meta mono">${c.hidden ? '' : `<span>${pad2(i + 1)} /${pad2(PR.cases.length)}</span>`}<span>${esc(c.years)}</span></span>
    </div>
    <div class="case-head"><h2 class="case-name" id="caseTitle">${nameHTML(c)}</h2>${c.tagline ? `<p class="case-tagline">${esc(pick(c.tagline))}</p>` : ''}${c.tagline ? '' : `<p class="case-role">${esc(pick(c.role))}</p>`}</div>
    <div class="case-fields">${fields}${links}</div>
    ${gallery}
    ${tracks}
    ${c.hidden ? '' : `<div class="case-pager">
      <button type="button" data-go="${prev.id}"><span class="mono">← ${esc(T('ui.prev'))}</span><span>${esc(fullName(prev))}</span></button>
      <button type="button" class="next" data-go="${next.id}"><span class="mono">${esc(T('ui.next'))} →</span><span>${esc(fullName(next))}</span></button>
    </div>`}`;
  bindTracks($('#caseInner'));
  $$('.yt-btn', $('#caseInner')).forEach((b) => b.addEventListener('click', () => {
    const f = document.createElement('iframe');
    f.src = `https://www.youtube-nocookie.com/embed/${b.dataset.yt}?autoplay=1&rel=0`;
    f.title = b.getAttribute('aria-label'); f.allow = 'autoplay; fullscreen; picture-in-picture'; f.allowFullscreen = true;
    b.replaceWith(f);
    f.focus();
  }));
  $('#caseClose').onclick = () => closeCase();
  $$('[data-go]', $('#caseInner')).forEach((b) => (b.onclick = () => {
    history.replaceState({ case: b.dataset.go }, '', '#proyectos/' + b.dataset.go);
    currentCase = b.dataset.go; renderCase(currentCase); $('#caseSheet').scrollTo({ top: 0, behavior: 'instant' });
  }));
  $('#caseSheet').setAttribute('aria-label', fullName(c));
  document.title = `${fullName(c)} · ${T('meta.title')}`;
}

function openCase(id, push = true, trigger) {
  if (!PR.all.some((c) => c.id === id)) return;
  lastFocus = trigger || document.activeElement;
  currentCase = id; renderCase(id);
  if (trigger) retSec = trigger.closest?.('section')?.id || 'proyectos'; else if (!retSec) retSec = 'proyectos';
  const ov = overlay(); ov.hidden = false; ov.inert = false;
  void ov.offsetWidth; ov.classList.add('open');
  setInert(true); document.body.classList.add('locked');
  if (push) history.pushState({ case: id }, '', '#proyectos/' + id);
  $('#caseSheet').scrollTop = 0; $('#caseSheet').focus({ preventScroll: true });
}
function doCloseCase() {
  const ov = overlay(); if (ov.hidden) return;
  ov.classList.remove('open'); currentCase = null; caseAudios.forEach((a) => a.pause());
  const sheet = $('#caseSheet'); sheet.style.transform = '';
  setTimeout(() => { if (!ov.classList.contains('open')) ov.hidden = true; }, mqDesktop.matches ? 650 : 400);
  setInert(false); document.body.classList.remove('locked');
  document.title = T('meta.title');
  lastFocus?.focus?.({ preventScroll: true });
  goSection(retSec || 'proyectos'); /* siempre al inicio de la sección desde la que se abrió */
}
function closeCase() {
  if (history.state?.case) history.back(); else { history.replaceState(null, '', '#proyectos'); doCloseCase(); }
}
function routeFromHash() {
  const m = location.hash.match(/^#proyectos\/([\w-]+)$/);
  if (m && PR.all.some((c) => c.id === m[1])) { history.replaceState(null, '', '#proyectos'); openCase(m[1], true); }
}

/* gesto de cerrar deslizando la hoja (móvil) */
function bindSheetDrag() {
  const sheet = $('#caseSheet'); let y0 = null, dy = 0, t0 = 0;
  sheet.addEventListener('touchstart', (e) => {
    if (mqDesktop.matches) return;
    if (sheet.scrollTop <= 0 || e.target.closest('#sheetHandle')) { y0 = e.touches[0].clientY; dy = 0; t0 = Date.now(); }
  }, { passive: true });
  sheet.addEventListener('touchmove', (e) => {
    if (y0 == null) return;
    dy = e.touches[0].clientY - y0;
    if (dy > 0) { sheet.classList.add('dragging'); sheet.style.transform = `translateY(${dy}px)`; }
  }, { passive: true });
  sheet.addEventListener('touchend', () => {
    if (y0 == null) return; sheet.classList.remove('dragging');
    const fast = dy / Math.max(1, Date.now() - t0) > 0.6;
    if (dy > 110 || (fast && dy > 40)) closeCase(); else sheet.style.transform = '';
    y0 = null;
  });
}

/* ---------- eventos globales ---------- */
function bindGlobal() {
  document.addEventListener('click', (e) => {
    const a = e.target.closest('[data-case]');
    if (a) { e.preventDefault(); openCase(a.dataset.case, true, a); return; }
    const lp = e.target.closest('.lab-piece, .music-feature a[href^="lab/"], .links a[href^="lab/"]');
    if (lp) { try { sessionStorage.setItem('retSec', lp.closest('section')?.id || (lp.closest('#caseSheet') ? 'musica' : 'laboratorio')); } catch {} }
    const lb = e.target.closest('[data-lang]');
    if (lb) setLang(lb.dataset.lang);
  });
  overlay().addEventListener('click', (e) => { if (e.target === overlay() && !mqDesktop.matches) closeCase(); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (!$('#menuScreen').hidden) closeMenu();
      else if (!overlay().hidden && overlay().classList.contains('open')) closeCase();
      return;
    }
    if (e.key === 'Tab') trapFocus(e);
  });
  window.addEventListener('popstate', (e) => {
    if (e.state?.case) { if (currentCase !== e.state.case || overlay().hidden) openCase(e.state.case, false); }
    else if (!overlay().hidden) doCloseCase();
  });
  const toTop = $('#toTop');
  const onScroll = () => {
    $('.site-header').classList.toggle('scrolled', scrollY > 8);
    const show = scrollY > Math.max(600, innerHeight * 0.8);
    if (show) toTop.hidden = false;
    toTop.classList.toggle('on', show);
    if (!show) toTop.setAttribute('tabindex', '-1'); else toTop.removeAttribute('tabindex');
  };
  window.addEventListener('scroll', onScroll, { passive: true }); onScroll();
  toTop.addEventListener('click', () => {
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' });
    if (location.hash) history.replaceState(null, '', location.pathname + location.search);
  });
  window.addEventListener('resize', () => { if (!$('#menuScreen').hidden) layoutArc(); });
  $('#menuClose').addEventListener('click', () => closeMenu());
  bindSheetDrag();
}
function trapFocus(e) {
  const box = !$('#menuScreen').hidden ? $('#menuScreen') : !$('#playerSheet').hidden ? $('#playerSheet') : !overlay().hidden ? overlay() : null;
  if (!box) return;
  const f = $$('a[href],button:not([disabled]),input,[tabindex]:not([tabindex="-1"])', box).filter((x) => x.offsetParent !== null || x === document.activeElement);
  if (!f.length) return;
  const first = f[0], last = f[f.length - 1];
  if (e.shiftKey && (document.activeElement === first || document.activeElement === box.firstElementChild)) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
}
function setLang(l) {
  if (l === lang) return;
  lang = l; localStorage.setItem('lang', l); renderAll();
}

/* ---------- aparición al desplazarse y sección activa ---------- */
let revealIO, secIO;
function observeReveal() {
  revealIO?.disconnect();
  const els = $$('.reveal');
  if (!document.documentElement.classList.contains('motion') || !('IntersectionObserver' in window)) { els.forEach((e) => e.classList.add('in')); return; }
  revealIO = new IntersectionObserver((ents) => ents.forEach((en) => { if (en.isIntersecting) { en.target.classList.add('in'); revealIO.unobserve(en.target); } }), { rootMargin: '0px 0px -8% 0px', threshold: 0.05 });
  els.forEach((e) => revealIO.observe(e));
}
function observeSections() {
  secIO?.disconnect();
  secIO = new IntersectionObserver((ents) => ents.forEach((en) => {
    if (!en.isIntersecting) return;
    const id = en.target.id;
    $$('[data-sec]').forEach((a) => (a.dataset.sec === id ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
  }), { rootMargin: '-45% 0px -50% 0px' });
  SECTIONS.forEach((s) => secIO.observe($('#' + s.id)));
}

init().catch((err) => {
  console.error(err);
  $('#main').innerHTML = '<p style="padding:120px 24px">No se pudo cargar el contenido. Si abres el archivo directamente, usa un servidor local (por ejemplo, npx serve).</p>';
});
