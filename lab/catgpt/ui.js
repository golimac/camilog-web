// Interfaz de CatGPT: pantalla de inicio, conversación, indicador de escritura, texto que aparece de a poco y botones de acción.
(() => {
  const D = CAT_DATA, C = CatCore, U = D.ui;
  const $ = id => document.getElementById(id);
  const main = $("main"), thread = $("thread"), msgs = $("msgs"), input = $("input"), send = $("send");
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const rand = n => Math.floor(Math.random() * n);
  const shuffle = a => a.map(v => [Math.random(), v]).sort((x, y) => x[0] - y[0]).map(x => x[1]);
  const wait = ms => new Promise(r => setTimeout(r, reduceMotion ? Math.min(ms, 120) : ms));

  const ICON = {
    copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    up: '<path d="M7 10v12"/><path d="M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88Z"/>',
    down: '<path d="M17 14V2"/><path d="M9 18.12 10 14H4.17a2 2 0 0 1-1.92-2.56l2.33-8A2 2 0 0 1 6.5 2H20a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-2.76a2 2 0 0 0-1.79 1.11L12 22a3.13 3.13 0 0 1-3-3.88Z"/>',
    redo: '<path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/>'
  };
  const svg = p => '<svg class="i" viewBox="0 0 24 24" aria-hidden="true">' + p + "</svg>";
  const hour = () => (window.__hour != null ? window.__hour : new Date().getHours());

  let busy = false, started = false, titleQueue = [];

  /* ---------- Pantalla de inicio ---------- */
  $("greeting").textContent = U.greetings[rand(U.greetings.length)];
  input.placeholder = U.placeholder;
  $("foot").textContent = U.footer;

  function renderChips() {
    const box = $("chips");
    box.textContent = "";
    shuffle(D.chips).slice(0, 3).forEach(([label, category]) => {
      const b = document.createElement("button");
      b.type = "button"; b.className = "chip"; b.textContent = label;
      b.addEventListener("click", () => submit(label, category));
      box.appendChild(b);
    });
  }
  renderChips();

  /* ---------- Barra lateral ---------- */
  function addHistory(nav, title, current) {
    const b = document.createElement("button");
    b.type = "button"; b.className = "side-item" + (current ? " current" : "");
    b.innerHTML = "<span></span>"; b.firstChild.textContent = title;
    nav.appendChild(b);
    return b;
  }
  function buildHistory() {
    const nav = $("history");
    nav.textContent = "";
    titleQueue = shuffle(D.titles);
    const group = (label, n) => {
      const h = document.createElement("div");
      h.className = "side-label"; h.textContent = label; nav.appendChild(h);
      for (let i = 0; i < n; i++) addHistory(nav, titleQueue.shift());
    };
    group("Ayer", 3);
    group("Últimos 7 días", 3);
    const today = document.createElement("div");
    today.id = "todayBox";
    nav.prepend(today);
  }
  buildHistory();
  function addToday() {
    const t = titleQueue.length ? titleQueue.shift() : D.titles[rand(D.titles.length)];
    const box = $("todayBox");
    box.innerHTML = '<div class="side-label">Hoy</div>';
    addHistory(box, t, true);
  }

  const side = $("side"), scrim = $("scrim");
  const toggleSide = open => { side.classList.toggle("open", open); scrim.classList.toggle("show", open); };
  $("menuBtn").addEventListener("click", () => toggleSide(true));
  scrim.addEventListener("click", () => toggleSide(false));

  /* ---------- Selector de modelo ---------- */
  const modelBtn = $("modelBtn"), modelMenu = $("modelMenu"), modelLabel = $("modelLabel");
  let model = U.models[0];
  function renderModels() {
    modelLabel.textContent = model;
    modelMenu.textContent = "";
    U.models.forEach(m => {
      const b = document.createElement("button");
      b.type = "button"; b.setAttribute("role", "menuitemradio"); b.setAttribute("aria-checked", String(m === model));
      b.innerHTML = "<span></span>" + (m === model ? svg(ICON.check) : "");
      b.firstChild.textContent = m;
      b.addEventListener("click", () => { model = m; setMenu(false); renderModels(); });
      modelMenu.appendChild(b);
    });
  }
  function setMenu(open) { modelMenu.hidden = !open; modelBtn.setAttribute("aria-expanded", String(open)); }
  modelBtn.addEventListener("click", e => { e.stopPropagation(); setMenu(modelMenu.hidden); });
  document.addEventListener("click", e => { if (!modelMenu.contains(e.target)) setMenu(false); });
  document.addEventListener("keydown", e => { if (e.key === "Escape") { setMenu(false); toggleSide(false); } });
  renderModels();

  /* ---------- Escritura del mensaje ---------- */
  function fit() { input.style.height = "auto"; input.style.height = Math.min(input.scrollHeight, 200) + "px"; }
  input.addEventListener("input", () => { send.disabled = !input.value.trim() || busy; fit(); });
  input.addEventListener("keydown", e => {
    if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); $("form").requestSubmit(); }
  });
  $("form").addEventListener("submit", e => { e.preventDefault(); submit(input.value.trim()); });

  /* ---------- Conversación ---------- */
  function scrollDown(force) {
    const near = thread.scrollHeight - thread.scrollTop - thread.clientHeight < 140;
    if (force || near) thread.scrollTop = thread.scrollHeight;
  }

  function stream(el) {
    // Muestra el texto de a poco, conservando negritas y listas.
    const blocks = [...el.querySelectorAll("p,li")];
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    const nodes = []; while (walker.nextNode()) nodes.push(walker.currentNode);
    if (reduceMotion) return Promise.resolve();
    const full = nodes.map(n => n.nodeValue);
    nodes.forEach(n => (n.nodeValue = ""));
    blocks.forEach(b => (b.hidden = true));
    return new Promise(done => {
      let i = 0, j = 0;
      const step = () => {
        if (i >= nodes.length) return done();
        const n = nodes[i], s = full[i];
        for (let p = n.parentElement; p && p !== el; p = p.parentElement) if (p.hidden) p.hidden = false;
        j = Math.min(s.length, j + 2);
        n.nodeValue = s.slice(0, j);
        scrollDown();
        if (j >= s.length) { i++; j = 0; }
        setTimeout(step, 16);
      };
      step();
    });
  }

  function actionBar(msg, getText) {
    const bar = document.createElement("div");
    bar.className = "actions";
    const note = document.createElement("span");
    note.className = "act-note";
    const mk = (icon, label, fn) => {
      const b = document.createElement("button");
      b.type = "button"; b.setAttribute("aria-label", label); b.title = label; b.innerHTML = svg(ICON[icon]);
      b.addEventListener("click", () => fn(b));
      bar.appendChild(b);
      return b;
    };
    const say = (text, ms) => { note.textContent = text; clearTimeout(note._t); if (ms) note._t = setTimeout(() => (note.textContent = ""), ms); };
    mk("copy", "Copiar", async b => {
      try { await navigator.clipboard.writeText(getText()); } catch (e) { /* el visor puede negar el portapapeles */ }
      b.innerHTML = svg(ICON.check); setTimeout(() => (b.innerHTML = svg(ICON.copy)), 1400);
    });
    mk("up", "Buena respuesta", () => say(U.thumbUp, 3500));
    const down = mk("down", "Mala respuesta", b => {
      say(U.thumbDown);
      if (reduceMotion) { b.classList.add("gone"); return; }
      b.animate([
        { transform: "translate(0,0) rotate(0)", opacity: 1 },
        { transform: "translate(22px,0) rotate(0)", opacity: 1, offset: .45 },
        { transform: "translate(34px,46px) rotate(70deg)", opacity: 0 }
      ], { duration: 1100, easing: "ease-in", fill: "forwards" }).onfinish = () => b.classList.add("gone");
    });
    mk("redo", "Regenerar", () => regenerate(msg));
    bar.appendChild(note);
    bar._reset = () => { note.textContent = ""; down.classList.remove("gone"); down.getAnimations().forEach(a => a.cancel()); };
    return bar;
  }

  function botShell() {
    const msg = document.createElement("div");
    msg.className = "msg bot";
    msg.innerHTML = '<div class="avatar wiggle"><img class="logo-img" src="assets/mark.png" alt=""></div><div class="body"><div class="content"></div></div>';
    msgs.appendChild(msg);
    return msg;
  }
  const typingLabel = (msg, text) => { msg.querySelector(".content").innerHTML = '<span class="typing-text"></span>'; msg.querySelector(".typing-text").textContent = text; };

  async function showReply(msg, text) {
    const content = msg.querySelector(".content");
    content.innerHTML = C.rich(text);
    msg.querySelector(".avatar").classList.remove("wiggle");
    await stream(content);
    let bar = msg.querySelector(".actions");
    if (!bar) { bar = actionBar(msg, () => content.textContent.trim()); msg.querySelector(".body").appendChild(bar); }
    else bar._reset();
    scrollDown();
  }

  async function regenerate(msg) {
    if (busy) return;
    busy = true;
    const bar = msg.querySelector(".actions");
    if (bar) bar.style.visibility = "hidden";
    msg.querySelector(".avatar").classList.add("wiggle");
    typingLabel(msg, D.typing[2]);
    await wait(900);
    if (bar) bar.style.visibility = "";
    await showReply(msg, U.regenerate);
    busy = false;
    send.disabled = !input.value.trim();
  }

  async function submit(text, category) {
    if (!text || busy) return;
    busy = true; send.disabled = true;
    input.value = ""; fit();

    if (!started) { started = true; main.classList.remove("empty"); addToday(); }
    const u = document.createElement("div");
    u.className = "msg user";
    u.innerHTML = '<div class="bubble"></div>'; u.firstChild.textContent = text;
    msgs.appendChild(u);
    scrollDown(true);

    const plan = C.plan(text, { hour: hour(), category });
    const msg = botShell();
    typingLabel(msg, plan.typing);
    scrollDown(true);
    await wait(1100 + rand(900));

    for (let i = 0; i < plan.parts.length; i++) {
      const part = plan.parts[i];
      if (part.kind === "ignore") {
        // El gato ignora el mensaje: una línea de narración, sin avatar ni botones.
        const target = i === 0 ? msg : document.createElement("div");
        if (i === 0) { target.className = "narration"; target.innerHTML = ""; target.textContent = part.text; }
        else { target.className = "narration"; target.textContent = part.text; msgs.appendChild(target); }
        scrollDown(true);
      } else if (i === 0) {
        await showReply(msg, part.text);
      } else {
        const extra = botShell();
        await showReply(extra, part.text);
      }
      if (i < plan.parts.length - 1) await wait(700);
    }
    busy = false;
    send.disabled = !input.value.trim();
    input.focus({ preventScroll: true });
  }

  $("logoBtn").addEventListener("click", () => $("newChat").click());
  $("newChat").addEventListener("click", () => {
    if (busy) return;
    msgs.textContent = "";
    started = false; C.reset();
    main.classList.add("empty");
    $("greeting").textContent = U.greetings[rand(U.greetings.length)];
    $("todayBox").textContent = "";
    renderChips();
    toggleSide(false);
    input.focus({ preventScroll: true });
  });
})();
