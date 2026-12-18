// Tablero · página del demo: el tablero en un iframe, el control de hora y el estudio del caso.
const BASE = '/lab/dashboard/';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let C = null;
let lang = 'es';
const t = (n) => (n && typeof n === 'object' ? n[lang] ?? n.es ?? '' : n ?? '');

const MIN = 0, MAX = 1439; // todo el día, de 12:00 a. m. a 11:59 p. m.
const state = { min: 480, rain: false, play: false };
let timer = null;
let tab = 'captura';

const momentoDe = (m) => (m >= 300 && m < 720 ? 'manana' : m >= 720 && m < 1020 ? 'tarde' : m >= 1020 && m < 1140 ? 'cierre' : 'noche');
function formatoHora(m) {
  const h = Math.floor(m / 60), mm = String(m % 60).padStart(2, '0');
  const h12 = h % 12 === 0 ? 12 : h % 12;
  const ap = lang === 'en' ? (h < 12 ? 'a.m.' : 'p.m.') : (h < 12 ? 'a. m.' : 'p. m.');
  return { hm: `${h12}:${mm}`, ap };
}
// Hora local de quien visita la página, en minutos desde la medianoche.
const horaLocal = () => { const d = new Date(); return Math.min(MAX, Math.round((d.getHours() * 60 + d.getMinutes()) / 5) * 5); };

const ICON = {
  play: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg>',
  pause: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 5h3.6v14H7zM13.4 5H17v14h-3.6z"/></svg>',
};

/* ---------- arranque ---------- */
async function init() {
  const saved = localStorage.getItem('lang');
  lang = saved === 'en' || saved === 'es' ? saved : navigator.language?.toLowerCase().startsWith('en') ? 'en' : 'es';
  C = await fetch(BASE + 'content.json').then((r) => r.json());
  state.min = horaLocal();
  $('#demoFrame').src = `${BASE}demo/?m=${state.min}`;
  $('#langSwitch').addEventListener('click', (e) => {
    const b = e.target.closest('[data-lang]');
    if (b && b.dataset.lang !== lang) { lang = b.dataset.lang; localStorage.setItem('lang', lang); renderAll(); }
  });
  renderAll();
  aplicarMomento();
  if (location.hash) requestAnimationFrame(() => document.getElementById(location.hash.slice(1))?.scrollIntoView());
  vigilarToc();
  initToTop();
}

function renderAll() {
  document.documentElement.lang = lang;
  document.title = t(C.meta.title);
  $('meta[name="description"]').setAttribute('content', t(C.meta.desc));
  $('#skip').textContent = t(C.ui.skip);
  $('#backLink').textContent = '← ' + t(C.ui.back);
  $('#homeLink').textContent = '← ' + t(C.ui.home);
  { let r = null; try { r = sessionStorage.getItem('retSec'); } catch {}
    if (r) for (const id of ['homeLink', 'footHome']) $('#' + id).href = '/#' + r; }
  $('#footHome').textContent = t(C.ui.homeFoot);
  $('#toTop').setAttribute('aria-label', t(C.ui.top)); $('#toTop').title = t(C.ui.top);
  $('#langSwitch').setAttribute('aria-label', t(C.ui.langLabel));
  $$('#langSwitch button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lang === lang)));
  $('#toc').setAttribute('aria-label', t(C.ui.toc));
  $('#toc').innerHTML = C.nav.map((n) => `<a href="#${n.id}">${esc(t(n.label))}</a>`).join('');
  renderDemo();
  renderCase();
  renderMethod();
  renderDecisions();
  renderBuild();
  renderLearned();
  vigilarToc();
}

/* ---------- demo ---------- */
function renderDemo() {
  const h = C.hero;
  $('#demoHead').innerHTML = `<p class="eyebrow">${esc(t(h.eyebrow))}</p><h1 id="hero-title">${esc(t(h.title))}</h1><p class="lead">${esc(t(h.lead))}</p>`;
  const u = C.ui;
  $('#ctl').innerHTML = `
    <button class="play" id="playBtn" type="button"></button>
    <div class="clock" aria-live="off"><span class="hm" id="clockHm"></span><span class="ap" id="clockAp"></span><span class="mom" id="clockMom"></span></div>
    <div class="slider"><input id="clockRange" type="range" min="${MIN}" max="${MAX}" step="5" value="${state.min}" aria-label="${esc(t(u.clock))}"><div class="ticks" aria-hidden="true">${[[0, 0], [360, 0], [720, 0], [1080, 0], [1439, 0]].map(([m]) => { const f = formatoHora(m === 1439 ? 0 : m); return `<span style="left:${((m - MIN) / (MAX - MIN)) * 100}%">${esc(f.hm.replace(':00', ''))} ${esc(f.ap)}</span>`; }).join('')}</div></div>
    <label class="toggle"><input id="rainChk" type="checkbox"${state.rain ? ' checked' : ''}><span class="sw"></span><span>${esc(t(u.rain))}</span></label>
    <button class="ghost" id="resetBtn" type="button">${esc(t(u.reset))}</button>`;
  $('#try').innerHTML = `<span class="lbl">${esc(t(u.try))}</span>` + C.actions.map((a) => `<button type="button" data-act="${a.id}">${esc(t(a.label))}</button>`).join('');
  $('#demoNote').textContent = `${t(u.frameNote)} ${t(u.keyHint)}${lang === 'en' ? ' ' + t(u.langNote) : ''}`;
  $('#playBtn').addEventListener('click', alternarPlay);
  $('#clockRange').addEventListener('input', (e) => { const v = Number(e.target.value); pausar(); poner(v); });
  $('#rainChk').addEventListener('change', (e) => { state.rain = e.target.checked; enviar(); });
  $('#resetBtn').addEventListener('click', reiniciarTodo);
  $$('#try button').forEach((b) => b.addEventListener('click', () => { $('.demo-frame').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'nearest' }); setTimeout(() => mandar({ tipo: 'demo:accion', accion: b.dataset.act }), 350); }));
  pintarReloj();
  ajustar();
}

/* Escala el tablero (1180×820) para que quepa completo con el control y los botones en una pantalla. */
function ajustar() {
  const d = document.getElementById('demo');
  if (innerWidth < 900) { d.style.removeProperty('--s'); return; }
  const ancho = Math.min(innerWidth, 1480) - 2 * 24;
  let s;
  if (innerWidth >= 1180) s = Math.min(ancho - 320, (innerHeight - 64 - 28) / 820 * 1180) / 1180;
  else s = Math.min(ancho / 1180, (innerHeight - 64 - 12 - 10 - 106 - 10 - 40 - 12) / 820);
  d.style.setProperty('--s', Math.max(0.5, Math.min(1, s)).toFixed(3));
}
addEventListener('resize', () => ajustar());
function pintarReloj() {
  const f = formatoHora(state.min);
  $('#clockHm').textContent = f.hm; $('#clockAp').textContent = f.ap;
  $('#clockMom').textContent = t(C.moments[momentoDe(state.min)]);
  $('#clockRange').value = state.min;
  $('#playBtn').innerHTML = state.play ? ICON.pause : ICON.play;
  $('#playBtn').setAttribute('aria-label', t(state.play ? C.ui.pause : C.ui.play));
  $('#playBtn').title = t(state.play ? C.ui.pause : C.ui.play);
}
function aplicarMomento() {
  const m = momentoDe(state.min);
  document.body.dataset.momento = m;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', m === 'noche' ? '#1a252e' : '#557b8c');
}
function mandar(msg) { $('#demoFrame').contentWindow?.postMessage(msg, location.origin); }
let pendiente = false;
function enviar() {
  if (pendiente) return;
  pendiente = true;
  requestAnimationFrame(() => { pendiente = false; mandar({ tipo: 'demo:hora', minutos: state.min, lluvia: state.rain }); });
}
function poner(m) { state.min = Math.min(MAX, Math.max(MIN, m)); pintarReloj(); aplicarMomento(); enviar(); }
function reiniciarTodo() {
  pausar(); state.rain = false;
  const chk = $('#rainChk'); if (chk) chk.checked = false;
  state.min = horaLocal(); pintarReloj(); aplicarMomento();
  mandar({ tipo: 'demo:hora', minutos: state.min, lluvia: false });
  mandar({ tipo: 'demo:reiniciar' });
}
function pausar() { state.play = false; clearInterval(timer); timer = null; pintarReloj(); }
function alternarPlay() {
  if (state.play) { pausar(); return; }
  if (state.min >= MAX - 2) poner(MIN);
  state.play = true; pintarReloj();
  timer = setInterval(() => { if (state.min >= MAX - 2) { pausar(); return; } poner(state.min + 3); }, 170);
}
document.addEventListener('visibilitychange', () => { if (document.hidden && state.play) pausar(); });

/* ---------- el estudio ---------- */
const head = (num, id, title) => `<div class="sec-head"><span class="sec-num">${esc(num)} /</span><h2 id="${id}">${esc(t(title))}</h2></div>`;

function renderCase() {
  const c = C.case;
  $('#caso').innerHTML = head(c.num, 'case-title', c.title) +
    `<p class="lead-p">${esc(t(c.intro))}</p>
     <div class="cards facts">${c.facts.map((f) => `<div class="card fact"><div class="k">${esc(t(f.k))}</div><div class="v">${esc(t(f.v))}</div></div>`).join('')}</div>
     <div class="problem"><h3>${esc(t(c.problemTitle))}</h3><p>${esc(t(c.problem))}</p></div>
     <h3 class="sub-h">${esc(t(c.modulesTitle))}</h3>
     <div class="cards modules">${c.modules.map((m) => `<div class="card module"><span class="dot"></span><h3>${esc(t(m.n))}</h3><p>${esc(t(m.t))}</p></div>`).join('')}</div>`;
}

function bloque(b) {
  let h = '<div class="blk">';
  if (b.h) h += `<h3>${esc(t(b.h))}</h3>`;
  if (b.p) h += `<p>${esc(t(b.p))}</p>`;
  if (b.code) h += `<code class="code">${esc(b.code)}</code>`;
  if (b.types) h += `<div class="types">${b.types.map((x) => `<div class="type"><span class="s">${esc(x.s)}</span><span><b>${esc(t(x.n))}</b><span class="d">${esc(t(x.d))}</span></span></div>`).join('')}</div>`;
  if (b.rules) h += `<div class="rules">${b.rules.map((r) => `<div class="rule"><b>${esc(t(r.n))}</b><span>${esc(t(r.d))}</span></div>`).join('')}</div>`;
  return h + '</div>';
}
function renderMethod() {
  const m = C.method;
  $('#metodologia').innerHTML = head(m.num, 'method-title', m.title) + `<p class="lead-p">${esc(t(m.lead))}</p>
    <div class="method"><div class="tabs" role="tablist" aria-orientation="vertical">${m.tabs.map((x) => `<button type="button" role="tab" id="tab-${x.id}" aria-controls="panel" aria-selected="${x.id === tab}" tabindex="${x.id === tab ? 0 : -1}" data-tab="${x.id}">${esc(t(x.label))}</button>`).join('')}</div>
    <div class="panel" id="panel" role="tabpanel"></div></div>`;
  const pintar = () => {
    const x = m.tabs.find((y) => y.id === tab) || m.tabs[0];
    $('#panel').setAttribute('aria-labelledby', 'tab-' + x.id);
    $('#panel').innerHTML = x.blocks.map(bloque).join('');
    $$('#metodologia [role=tab]').forEach((b) => { const on = b.dataset.tab === x.id; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; });
  };
  $('#metodologia .tabs').addEventListener('click', (e) => { const b = e.target.closest('[data-tab]'); if (b) { tab = b.dataset.tab; pintar(); } });
  $('#metodologia .tabs').addEventListener('keydown', (e) => {
    const ids = m.tabs.map((y) => y.id); let i = ids.indexOf(tab);
    if (['ArrowDown', 'ArrowRight'].includes(e.key)) i = (i + 1) % ids.length; else if (['ArrowUp', 'ArrowLeft'].includes(e.key)) i = (i - 1 + ids.length) % ids.length; else return;
    e.preventDefault(); tab = ids[i]; pintar(); $('#tab-' + tab).focus();
  });
  pintar();
}

function renderDecisions() {
  const d = C.decisions;
  $('#decisiones').innerHTML = head(d.num, 'dec-title', d.title) +
    `<div class="cards decisions">${d.items.map((x, i) => `<div class="card dec"><div class="num">${String(i + 1).padStart(2, '0')}</div><h3>${esc(t(x.n))}</h3><p>${esc(t(x.t))}</p></div>`).join('')}</div>`;
}

function diagrama() {
  const g = C.build.diagram;
  const box = (x, y, w, h, title, sub, hl) => `<rect class="bx${hl ? ' hl' : ''}" x="${x}" y="${y}" width="${w}" height="${h}" rx="16"/><text class="h${hl ? ' hl-t' : ''}" x="${x + 16}" y="${y + (sub ? 32 : h / 2 + 5)}">${esc(title)}</text>${sub ? `<text class="d${hl ? ' hl-t' : ''}" x="${x + 16}" y="${y + 54}">${esc(sub)}</text>` : ''}`;
  const ext = g.ext.map((e, i) => box(650, 18 + i * 62, 210, 48, t(e), '', false)).join('');
  const lines = [
    'M230 82 H330', 'M125 124 V190', 'M200 124 V150 Q200 232 330 232', 'M435 124 V190',
    ...g.ext.map((_, i) => `M540 82 C600 82 600 ${42 + i * 62} 650 ${42 + i * 62}`), 'M650 242 H540',
  ].map((d) => `<path d="${d}"/>`).join('');
  return `<svg viewBox="0 0 880 300" role="img" aria-label="${esc(t(C.build.title))}">
    ${lines}
    ${box(20, 40, 210, 84, t(g.client), t(g.clientD), true)}
    ${box(20, 190, 170, 56, t(g.weather), '', false)}
    ${box(330, 40, 210, 84, t(g.fn), t(g.fnD), false)}
    ${ext}
    ${box(330, 190, 210, 84, t(g.db), t(g.dbD), false)}
    ${box(650, 212, 210, 60, t(g.claude), t(g.claudeD), true)}
  </svg>`;
}
function renderBuild() {
  const b = C.build;
  $('#construccion').innerHTML = head(b.num, 'build-title', b.title) + `<p class="lead-p" style="margin-bottom:24px">${esc(t(b.lead))}</p>
    <div class="build-grid"><div class="diagram">${diagrama()}</div><ul class="points">${b.points.map((p) => `<li>${esc(t(p))}</li>`).join('')}</ul></div>`;
}

function renderLearned() {
  $('#aprendizajes').innerHTML = `<p class="about">${esc(t(C.about.text))}</p>`;
}

/* ---------- navegación ---------- */
let obs = null;
function vigilarToc() {
  obs?.disconnect();
  const links = $$('#toc a');
  obs = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) links.forEach((a) => a.classList.toggle('on', a.getAttribute('href') === '#' + e.target.id)); }), { rootMargin: '-35% 0px -55% 0px' });
  C.nav.forEach((n) => { const el = document.getElementById(n.id); if (el) obs.observe(el); });
}
function initToTop() {
  const b = $('#toTop');
  const f = () => { b.hidden = scrollY < innerHeight; };
  addEventListener('scroll', f, { passive: true }); f();
  b.addEventListener('click', () => { scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); if (location.hash) history.replaceState(null, '', location.pathname + location.search); });
}

init();
