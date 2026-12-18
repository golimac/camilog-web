// Motor de reglas de CatGPT. No toca el DOM, así que se puede probar con Node.
const CatCore = (() => {
  const D = CAT_DATA;
  let rand = Math.random;

  const norm = s => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9;\s]/g, " ").replace(/\s+/g, " ").trim();
  const escapeRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  // Una palabra clave coincide si aparece al inicio de una palabra: "resume" detecta "resúmeme" y "resumen".
  // En palabras sueltas que terminan en a/e se compara la raíz ("resum"), para cubrir "resumas" o "explicarme".
  const NO_STEM = new Set(["historia"]);
  const prep = kw => {
    const n = norm(kw);
    const stem = !n.includes(" ") && /[ae]$/.test(n) && n.length - 1 >= 5 && !NO_STEM.has(n) ? n.slice(0, -1) : n;
    return { len: n.length, re: new RegExp("(^| )" + escapeRe(stem)) };
  };

  const cats = D.categories.map(c => ({ ...c, kws: c.keywords.map(prep) }));
  const byName = Object.fromEntries(cats.map(c => [c.name, c]));
  const magicKws = D.magic.keywords.map(prep);

  const state = { used: {}, lastSig: null, streak: 0, lastTyping: -1 };
  function reset() { state.used = {}; state.lastSig = null; state.streak = 0; state.lastTyping = -1; }

  function longest(kws, t) {
    let best = 0;
    for (const k of kws) if (k.len > best && k.re.test(t)) best = k.len;
    return best;
  }

  // Gana la palabra clave más larga. La palabra mágica gana si su coincidencia es igual o más larga:
  // "pspsps" siempre funciona, pero "receta con atún" sigue siendo una receta.
  function classify(text) {
    const t = norm(text);
    const words = t ? t.split(" ").length : 0;
    let best = null, bestLen = 0;
    for (const c of cats) {
      if (c.name === "Saludo" && words > 4) continue; // un saludo es corto; "buenos días, traduce esto" es una traducción
      const l = longest(c.kws, t);
      if (l > bestLen) { best = c; bestLen = l; }
    }
    const m = longest(magicKws, t);
    if (m > 0 && m >= bestLen) return { cat: null, magic: true };
    return { cat: best, magic: false };
  }

  function pickFrom(list, key, filter) {
    const idx = list.map((_, i) => i).filter(i => !filter || filter(list[i]));
    const pool = idx.length ? idx : list.map((_, i) => i);
    const used = state.used[key] || (state.used[key] = new Set());
    let free = pool.filter(i => !used.has(i));
    if (!free.length) { pool.forEach(i => used.delete(i)); free = pool; }
    const i = free[Math.floor(rand() * free.length)];
    used.add(i);
    return list[i];
  }

  const bucket = h => h < 6 ? "madrugada" : h < 11 ? "manana" : h < 16 ? "mediodia" : h < 20 ? "tarde" : "noche";

  function pickTyping() {
    let i = Math.floor(rand() * D.typing.length);
    if (i === state.lastTyping) i = (i + 1) % D.typing.length; // nunca el mismo indicador dos veces seguidas
    state.lastTyping = i;
    return D.typing[i];
  }

  const reply = text => ({ kind: "reply", text });
  const note = text => ({ kind: "ignore", text });

  // Decide qué responde el gato. Devuelve el texto del indicador de escritura y una o más partes.
  function plan(text, opts = {}) {
    const hour = opts.hour != null ? opts.hour : new Date().getHours();
    const b = bucket(hour);
    let cat = null, magic = false;
    if (opts.category === "magic") magic = true;
    else if (opts.category) cat = byName[opts.category];
    else ({ cat, magic } = classify(text));

    const sig = magic ? "magic" : cat ? cat.name : "u:" + norm(text);
    state.streak = sig === state.lastSig ? state.streak + 1 : 1;
    state.lastSig = sig;

    const typing = pickTyping();
    const variant = (c, onlyType) => pickFrom(c.variants, "v:" + c.name, v => !onlyType || v[0] === onlyType)[1];
    let parts;

    if (b === "mediodia" && rand() < 0.35) {
      parts = [reply(D.hours.mediodia)];
    } else if (magic) {
      parts = [reply(pickFrom(D.magic.texts, "magic"))];
    } else if (cat) {
      if (cat.name === "Saludo" && b !== "mediodia" && rand() < 0.7) parts = [reply(D.hours[b])];
      else parts = [reply(variant(cat))];
      if (state.streak === 3) {
        parts = [reply(pickFrom(D.patience, "patience") + "\n" + variant(cat, "Molde ChatGPT"))];
      }
    } else {
      parts = [note(pickFrom(D.ignore, "ignore"))];
      if (state.streak === 3) parts = [reply(pickFrom(D.patience, "patience")), note(pickFrom(D.ignore, "ignore"))];
    }
    return { typing, parts, category: cat ? cat.name : null, magic, streak: state.streak, bucket: b };
  }

  // Texto con formato ligero a HTML: negrita, cursiva, listas con "- " y "1. ".
  function inline(s) {
    return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/\*\*(.+?)\*\*/g, "<b>$1</b>")
      .replace(/&lt;b&gt;(.*?)&lt;\/b&gt;/g, "<b>$1</b>")
      .replace(/&lt;i&gt;(.*?)&lt;\/i&gt;/g, "<i>$1</i>");
  }
  function rich(text) {
    const out = [];
    let list = null;
    const close = () => { if (list) { out.push("</" + list + ">"); list = null; } };
    for (const line of text.split("\n")) {
      let m;
      if ((m = line.match(/^- (.*)$/))) {
        if (list !== "ul") { close(); out.push("<ul>"); list = "ul"; }
        out.push("<li>" + inline(m[1]) + "</li>");
      } else if ((m = line.match(/^\d+\. (.*)$/))) {
        if (list !== "ol") { close(); out.push("<ol>"); list = "ol"; }
        out.push("<li>" + inline(m[1]) + "</li>");
      } else {
        close();
        out.push("<p>" + inline(line) + "</p>");
      }
    }
    close();
    return out.join("");
  }

  return {
    norm, classify, plan, rich, bucket, reset, state,
    names: cats.map(c => c.name),
    setRandom: fn => { rand = fn; }
  };
})();
