// Carga los textos desde la hoja de Google publicada como CSV. Si no hay hoja configurada, o falla, usa data.js.
// Para activarla: pega en PUB la dirección base que da Google al publicar la hoja en la web
// (termina en /pub, por ejemplo https://docs.google.com/spreadsheets/d/e/2PACX-.../pub).
(() => {
  const PUB = "https://docs.google.com/spreadsheets/d/e/2PACX-1vSFujhrMF38BYsx-J4GEY-302dgeywB_9JMY6eei3awDJQ9h1Om_K3ruGZ6qY8ISpaRY2BtZtKK81ci/pub";
  const GID = { pet: 347955376, res: 1283977609, ex: 848524585 };
  const TIMEOUT = 5000;

  const parseCSV = t => {
    const rows = []; let row = [], cur = "", q = false;
    for (let i = 0; i < t.length; i++) {
      const c = t[i];
      if (q) {
        if (c === '"') { if (t[i + 1] === '"') { cur += '"'; i++; } else q = false; }
        else cur += c;
      } else if (c === '"') q = true;
      else if (c === ",") { row.push(cur); cur = ""; }
      else if (c === "\n" || c === "\r") {
        if (c === "\r" && t[i + 1] === "\n") i++;
        row.push(cur); rows.push(row); row = []; cur = "";
      } else cur += c;
    }
    if (cur !== "" || row.length) { row.push(cur); rows.push(row); }
    return rows.slice(1).filter(r => r.some(x => x.trim()));
  };

  const get = async gid => {
    const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), TIMEOUT);
    try {
      const r = await fetch(`${PUB}?gid=${gid}&single=true&output=csv`, { signal: ctl.signal, cache: "no-store" });
      if (!r.ok) throw new Error(r.status);
      return parseCSV(await r.text());
    } finally { clearTimeout(timer); }
  };

  const plain = s => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const list = s => s.split(",").map(x => x.trim()).filter(Boolean);

  const build = (pet, res, ex, base) => {
    const t = s => (s || "").trim();
    const categories = pet.map(r => ({
      name: t(r[0]),
      keywords: list(r[1] || ""),
      variants: res.filter(v => t(v[0]) === t(r[0]) && plain(t(v[3])) !== "descartar" && t(v[2]))
                   .map(v => [t(v[1]), v[2].replace(/\r/g, "").trim()])
    })).filter(c => c.name && c.variants.length);
    if (!categories.length) throw new Error("sin categorías");

    const out = Object.assign({}, base, { categories });
    const by = sec => ex.filter(r => plain(t(r[0])) === plain(sec) && t(r[2]));
    const set = (key, rows) => { if (rows.length) out[key] = rows.map(r => r[2].trim()); };
    set("typing", by("Indicador de escritura"));
    set("ignore", by("Ignorar"));
    set("patience", by("Paciencia"));
    set("titles", by("Título de la barra lateral"));

    const magic = by("Palabra mágica");
    if (magic.length) {
      const kw = list((magic[0][1] || "").replace(/^[^:]*:/, ""));
      out.magic = { keywords: kw.length ? kw : base.magic.keywords, texts: magic.map(r => r[2].trim()) };
    }

    const hours = Object.assign({}, base.hours);
    const hk = { madrugada: "madrugada", manana: "manana", mediodia: "mediodia", tarde: "tarde", noche: "noche" };
    by("Hora del día").forEach(r => { const k = hk[plain(t(r[1])).split(/[ ,]/)[0]]; if (k) hours[k] = r[2].trim(); });
    out.hours = hours;

    const ui = Object.assign({}, base.ui, { greetings: base.ui.greetings.slice(), models: base.ui.models.slice() });
    const models = [];
    by("Interfaz").forEach(r => {
      const w = plain(t(r[1])), v = r[2].trim();
      if (w.startsWith("caja de texto")) ui.placeholder = v;
      else if (w.startsWith("aviso")) ui.footer = v;
      else if (w.startsWith("saludo alternativo")) ui.greetings[1] = v;
      else if (w.startsWith("saludo")) ui.greetings[0] = v;
      else if (w.startsWith("selector de modelo")) models.push(v);
      else if (w.includes("arriba")) ui.thumbUp = v;
      else if (w.includes("abajo")) ui.thumbDown = v;
      else if (w.startsWith("regenerar")) ui.regenerate = v;
    });
    if (models.length) ui.models = models;
    out.ui = ui;

    const names = categories.map(c => c.name);
    const chips = by("Botón sugerido").map(r => {
      const cat = t((r[1] || "").split("categoría")[1]);
      return [r[2].trim(), cat];
    }).filter(c => names.includes(c[1]));
    if (chips.length >= 2) out.chips = chips;
    return out;
  };

  const run = src => new Promise(ok => {
    const s = document.createElement("script");
    s.src = src; s.onload = ok; s.onerror = ok; document.body.appendChild(s);
  });

  (async () => {
    if (PUB) {
      try {
        const [pet, res, ex] = await Promise.all([get(GID.pet), get(GID.res), get(GID.ex)]);
        const built = build(pet, res, ex, CAT_DATA);
        Object.keys(built).forEach(k => { CAT_DATA[k] = built[k]; });
        window.__catSource = "hoja";
      } catch (e) {
        window.__catSource = "local";
        console.warn("CatGPT: se usan los datos locales.", e);
      }
    } else window.__catSource = "local";
    await run("core.js");
    await run("ui.js");
  })();
})();
