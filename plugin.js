// src/i18n.js
var TEXTS = {
  es: { news2: "Novedades", heroText: "Canales de TV en vivo: deportes, entretenimiento, noticias y m\xE1s.", statusOk: "{n} canales en la parrilla del sitio", statusBad: "No se pudo abrir la parrilla del sitio", cacheCleared: "Cach\xE9 vaciada.", checked: "Comprobado: {n} canales.", all: "Todos", sports: "Deportes", entertainment: "Entretenimiento", news: "Noticias", movies: "Pel\xEDculas", kids: "Infantil", education: "Educaci\xF3n", always: "24/7", option: "Opci\xF3n", noStream: "Este canal no est\xE1 disponible ahora. Prueba con otro.", siteDown: "No se pudo abrir la lista de canales.", title: "CablevisionHD", search: "Buscar", searchHint: "Buscar canal", settings: "Ajustes", back: "Atr\xE1s", close: "Cerrar", retry: "Reintentar", empty: "No hay canales en este grupo.", noResults: "Sin resultados.", refresh: "Actualizar la parrilla", clear: "Vaciar cach\xE9", signalTitle: "Se\xF1al", more: "Mostrando los primeros {n}; abre un grupo para ver el resto." },
  en: { news2: "What's new", heroText: "Live TV channels: sports, entertainment, news and more.", statusOk: "{n} channels on the site's grid", statusBad: "Could not open the site's grid", cacheCleared: "Cache cleared.", checked: "Checked: {n} channels.", all: "All", sports: "Sports", entertainment: "Entertainment", news: "News", movies: "Movies", kids: "Kids", education: "Education", always: "24/7", option: "Option", noStream: "This channel is not available right now. Try another one.", siteDown: "Could not open the channel list.", title: "CablevisionHD", search: "Search", searchHint: "Search channel", settings: "Settings", back: "Back", close: "Close", retry: "Retry", empty: "No channels in this group.", noResults: "No results.", refresh: "Refresh the grid", clear: "Clear cache", signalTitle: "Signal", more: "Showing the first {n}; open a group to see the rest." }
};
var pick = (lang) => String(lang || "").toLowerCase().startsWith("es") ? "es" : "en";
var sub = (s, vars) => vars ? Object.keys(vars).reduce((a, k) => a.split("{" + k + "}").join(String(vars[k])), s) : s;
var raw = (lang, key) => TEXTS[lang][key] || TEXTS.es[key] || key;
function t(key, vars) {
  return sub(raw(pick(kino.lang), key), vars);
}
function twin(key, prop = "label", vars) {
  return { [prop]: sub(raw("es", key), vars), [prop + "En"]: sub(raw("en", key), vars) };
}

// src/site.js
var BASE = "https://www.cablevisionhd.org";
var UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:101.0) Gecko/20100101 Firefox/101.0";
var HLS_MIME = "application/x-mpegURL";
var CACHE_KEY = "channels";
var CACHE_MS = 10 * 60 * 1e3;
var STALE_MS = 7 * 24 * 60 * 60 * 1e3;
var RESOLVE_MS = 18e3;
var HEDGE_MS = 5e3;
var MAX_OPTIONS = 3;
var fold = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
var CATEGORIES = [
  { id: "sports", key: "sports", genre: "deportes", names: ["TUDN", "WWE", "Afizzionados", "Gol Peru", "Gol TV", "TNT SPORTS", "Fox Sports", "TYC Sports", "Movistar Deportes", "Movistar La Liga", "Movistar Liga De Campeones", "Dazn", "Bein", "Directv Sports", "Espn", "Fox Deportes", "Win Sports", "Claro Sports", "Sky Sports"] },
  { id: "entertainment", key: "entertainment", genre: "entretenimiento", names: ["Telefe", "El Trece", "Television Publica", "Telemundo", "Univision", "Pasiones", "Caracol", "RCN", "Latina", "America TV", "Willax", "ATV", "Las Estrellas", "Tl Novelas", "Galavision", "Azteca", "Canal 5", "Distrito Comedia", "Canal 13"] },
  { id: "news", key: "news", genre: "noticias", names: ["Telemundo 51", "CNN", "Noticias", "NTN24", "DW", "Euronews", "France 24"] },
  { id: "movies", key: "movies", genre: "peliculas", names: ["Movistar Accion", "Movistar Drama", "Universal Channel", "TNT", "TNT Series", "Star Channel", "Star Action", "Star Series", "Cinemax", "Space", "Syfy", "Warner Channel", "Cinecanal", "FX", "AXN", "AMC", "Studio Universal", "Multipremier", "Golden", "Sony", "DHE", "NEXT HD", "HBO"] },
  { id: "kids", key: "kids", genre: "infantil", names: ["Cartoon Network", "Tooncast", "Cartoonito", "Disney", "Nick"] },
  { id: "education", key: "education", genre: "documentales", names: ["Discovery", "History", "Animal Planet", "Nat Geo", "National Geographic"] },
  { id: "always", key: "always", genre: "otros", names: ["24/7"] }
];
function categoriesOf(title) {
  const f = fold(title);
  return CATEGORIES.filter((c) => c.names.some((n) => f.includes(fold(n)))).map((c) => c.id);
}
var decode = (s) => String(s || "").replace(/&amp;/g, "&").replace(/&#0?39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").trim();
function parseChannels(html) {
  const out = [];
  const seen = /* @__PURE__ */ new Set();
  for (const m of String(html || "").matchAll(/<a\s[^>]*class="[^"]*\bchannel\b[^"]*"[^>]*>([\s\S]*?)<\/a>/g)) {
    const href = (/\bhref="([^"]+)"/.exec(m[0]) || [])[1] || "";
    const slug = /\/([a-z0-9-]+-en-vivo)\.php(?:\?.*)?$/i.exec(href);
    if (!slug || seen.has(slug[1])) continue;
    const title = decode((/<div[^>]*class="[^"]*\bchannel-name\b[^"]*"[^>]*>([\s\S]*?)<\/div>/.exec(m[1]) || [])[1] || "").replace(/<[^>]+>/g, "").trim();
    if (!title) continue;
    const img = (/<img[^>]*\bsrc="([^"]+)"/.exec(m[1]) || [])[1];
    seen.add(slug[1]);
    out.push({ id: slug[1], title, logo: img ? new URL(decode(img), BASE + "/").href : void 0 });
  }
  return out;
}
async function fetchText(url, headers, { tries = 2, deadline } = {}) {
  let last;
  for (let n = 1; n <= tries; n++) {
    const left = deadline ? deadline - Date.now() : 12e3;
    if (left < 1e3) throw last || kino.error("timeout", "CablevisionHD: no time left for " + url);
    try {
      const r = await kino.fetch(url, { headers: { "User-Agent": UA, ...headers || {} }, timeoutMs: Math.min(8e3, left) });
      if (r.ok) return r.text();
      last = kino.error("unavailable", "CablevisionHD " + r.status + " " + url, { userMessage: t("siteDown") });
      if (r.status < 500 && r.status !== 429) throw last;
    } catch (e) {
      if (e === last || e && e.code === "host_not_allowed") throw e;
      last = e;
    }
    if (n < tries) await kino.sleep(500);
  }
  throw last;
}
function readChannels(maxAge) {
  try {
    const raw2 = kino.storage.get(CACHE_KEY);
    const e = raw2 ? JSON.parse(raw2) : null;
    if (e && Date.now() - e.at < maxAge && Array.isArray(e.v) && e.v.length) return e.v;
  } catch (_) {
  }
  return null;
}
async function allChannels() {
  const fresh = readChannels(CACHE_MS);
  if (fresh) return fresh;
  try {
    const list = parseChannels(await fetchText(BASE + "/", { Referer: BASE + "/" }));
    if (!list.length) throw kino.error("unavailable", "CablevisionHD: no channels on the home page", { userMessage: t("siteDown") });
    try {
      kino.storage.set(CACHE_KEY, JSON.stringify({ at: Date.now(), v: list }), { ttlMs: STALE_MS });
    } catch (_) {
    }
    return list;
  } catch (e) {
    const stale = readChannels(STALE_MS);
    if (!stale) throw e;
    kino.log("grid unavailable, showing the list kept before: " + (e && e.message || e));
    return stale;
  }
}
function setting(key, fallback) {
  try {
    const v = kino.config.get(key);
    return v === void 0 || v === null ? fallback : v;
  } catch (_) {
    return fallback;
  }
}
var toChannel = (c, categoryId) => {
  const out = { id: c.id, title: c.title, ref: c.id };
  if (c.logo) out.logo = c.logo;
  if (categoryId) out.categoryId = categoryId;
  return out;
};
async function liveCategories() {
  return [{ id: "all", title: t("all") }, ...CATEGORIES.map((c) => ({ id: c.id, title: t(c.key), genre: c.genre }))];
}
async function liveChannels({ categoryId } = {}) {
  const list = await allChannels();
  const items = (!categoryId || categoryId === "all" ? list : list.filter((c) => categoriesOf(c.title).includes(categoryId))).map((c) => toChannel(c, categoryId || "all"));
  return { items };
}
async function liveSearch({ query } = {}) {
  const q = fold(query);
  if (q.length < 2) return { items: [] };
  return { items: (await allChannels()).filter((c) => fold(c.title).includes(q)).map((c) => toChannel(c)) };
}
async function search(arg) {
  const q = fold(typeof arg === "string" ? arg : arg && arg.q || "");
  if (q.length < 2) return [];
  return (await allChannels()).filter((c) => fold(c.title).includes(q)).slice(0, 60).map((c) => {
    const it = { id: c.id, ref: c.id, title: c.title, kind: "live" };
    if (c.logo) it.poster = c.logo;
    return it;
  });
}
var inGroup = (list, groupId) => list.filter((c) => categoriesOf(c.title).includes(groupId));
var usedGroups = (list) => CATEGORIES.filter((g) => inGroup(list, g.id).length);
async function settingsStatus() {
  try {
    return { info: t("statusOk").replace("{n}", String((await allChannels()).length)) };
  } catch (_) {
    return { info: t("statusBad") };
  }
}
async function action(key) {
  if (key === "clearCache") {
    try {
      kino.storage.remove(CACHE_KEY);
    } catch (_) {
    }
    return { message: t("cacheCleared") };
  }
  if (key === "check") {
    try {
      kino.storage.remove(CACHE_KEY);
      return { message: t("checked").replace("{n}", String((await allChannels()).length)) };
    } catch (_) {
      return { message: t("statusBad") };
    }
  }
  return { message: "" };
}
function parseOptions(html) {
  const block = (/const\s+SOURCES\s*=\s*\{([\s\S]*?)\}/.exec(String(html || "")) || [])[1] || "";
  const pairs = [...block.matchAll(/(\d+)\s*:\s*"([^"]+)"/g)].map((m) => [Number(m[1]), m[2].replace(/\\\//g, "/")]).sort((a, b) => a[0] - b[0]);
  return [...new Set(pairs.map((p) => new URL(decode(p[1]), BASE + "/").href))];
}
function parseIframe(html) {
  const src = (/<iframe[^>]*\bsrc="([^"]+)"/i.exec(String(html || "")) || [])[1];
  return src ? new URL(decode(src), BASE + "/").href : null;
}
function parsePlaylist(html) {
  const s = String(html || "");
  const direct = (/\bvar\s+src\s*=\s*"([^"]+)"/.exec(s) || [])[1];
  if (direct) return direct.replace(/\\\//g, "/").replace(/\\:/g, ":");
  const b64 = (/\bvar\s+playbackURL\s*=\s*atob\("([^"]+)"\)/.exec(s) || [])[1];
  if (b64) {
    try {
      return atob(b64);
    } catch (_) {
      return null;
    }
  }
  return null;
}
async function streamFromOption(optionUrl, channelUrl, label, deadline) {
  const core = await fetchText(optionUrl, { Referer: channelUrl }, { tries: 1, deadline });
  const iframe = parseIframe(core);
  if (!iframe) return null;
  const player = await fetchText(iframe, { Referer: optionUrl }, { tries: 1, deadline });
  const url = parsePlaylist(player);
  if (!url || !/^https?:\/\//i.test(url)) return null;
  const origin = /^https?:\/\/[^/]+/.exec(iframe)[0];
  const headers = { "User-Agent": UA, Referer: origin + "/" };
  if (setting("verify", true) !== false) {
    try {
      const r = await kino.fetch(url, { headers, timeoutMs: Math.max(1e3, Math.min(5e3, deadline - Date.now())) });
      if (!r.ok || !String(await r.text()).includes("#EXTM3U")) return null;
    } catch (_) {
    }
  }
  return { url, mime: HLS_MIME, headers, label };
}
function firstOpening(order, run) {
  return new Promise((resolve2) => {
    let next = 0, pending = 0, done = false;
    const failures = [];
    const launch = () => {
      if (done || next >= order.length) return false;
      const i = order[next++];
      pending++;
      run(i).then(
        (stream) => {
          if (stream) {
            if (!done) {
              done = true;
              resolve2({ stream, i });
            }
          } else failures.push(`option ${i + 1}: no playlist`);
        },
        (e) => {
          failures.push(`option ${i + 1}: ${e && e.message || e}`);
        }
      ).then(() => {
        pending--;
        if (!done && !launch() && pending === 0) {
          done = true;
          resolve2({ failures });
        }
      });
      return true;
    };
    launch();
    (async () => {
      while (!done && next < order.length) {
        await kino.sleep(HEDGE_MS);
        if (!done) launch();
      }
    })();
  });
}
async function resolve(ref) {
  const m = /^([a-z0-9-]+-en-vivo)(?:\|([1-9]))?$/i.exec(String(ref || ""));
  if (!m) throw kino.error("not_found", "unknown ref: " + ref);
  const deadline = Date.now() + RESOLVE_MS;
  const channelUrl = `${BASE}/${m[1]}.php`;
  const options = parseOptions(await fetchText(channelUrl, { Referer: BASE + "/" }, { deadline })).slice(0, MAX_OPTIONS);
  if (!options.length) throw kino.error("not_found", "no options on " + channelUrl, { userMessage: t("noStream") });
  const preferred = Number(setting("option", "auto"));
  const order = options.map((_, i) => i);
  if (preferred >= 1 && preferred <= options.length) order.unshift(...order.splice(preferred - 1, 1));
  const wanted = m[2] ? [Number(m[2]) - 1].filter((i) => options[i]) : order;
  const out = await firstOpening(wanted, (i) => streamFromOption(options[i], channelUrl, `${t("option")} ${i + 1}`, deadline));
  if (out.stream) {
    const { stream, i } = out;
    if (!m[2]) {
      const others = options.map((_, j) => j).filter((j) => j !== i);
      if (others.length) stream.alternatives = others.map((j) => ({ ref: `${m[1]}|${j + 1}`, label: `${t("option")} ${j + 1}` }));
    }
    return stream;
  }
  kino.log("resolve " + m[1] + " failed: " + (out.failures || []).join("; "));
  throw kino.error("not_found", "no playable option for " + m[1], { userMessage: t("noStream") });
}

// src/telegram.js
var CONFIG_URL = "https://raw.githubusercontent.com/xuper-plugin/kino-assets/main/config.json";
var TG_URL = "https://t.me/Kinoapptv";
var IMG_TV = "https://raw.githubusercontent.com/xuper-plugin/kino-assets/main/telegram/welcome-tv.jpg";
var IMG_PHONE = "https://raw.githubusercontent.com/xuper-plugin/kino-assets/main/telegram/welcome-phone.jpg";
var KEY = "tgSeen";
var CFG_KEY = "tgConfig";
var CFG_TTL_MS = 5 * 60 * 1e3;
var CFG_TIMEOUT_MS = 8e3;
var CFG_RETRY_MS = 60 * 1e3;
var host = (k) => k || globalThis.kino;
var isHttps = (s) => typeof s === "string" && s.length <= 2048 && /^https:\/\/[^\s/]+\.[^\s/]+\/\S*$/.test(s);
var isTgUrl = (s) => isHttps(s) && (s.startsWith("https://t.me/") || s.startsWith("https://telegram.me/"));
function tgParse(t2) {
  if (!t2 || typeof t2 !== "object" || Array.isArray(t2)) return null;
  if (!isTgUrl(t2.url) || !isHttps(t2.imageTv) || !isHttps(t2.imagePhone)) return null;
  if (!Number.isInteger(t2.welcomeVersion) || t2.welcomeVersion < 1) return null;
  const exclude = t2.exclude === void 0 ? [] : t2.exclude;
  if (!Array.isArray(exclude) || !exclude.every((x) => typeof x === "string")) return null;
  return {
    enabled: t2.enabled === true,
    welcome: t2.welcome === true,
    button: t2.button === true,
    welcomeVersion: t2.welcomeVersion,
    url: t2.url,
    imageTv: t2.imageTv,
    imagePhone: t2.imagePhone,
    exclude
  };
}
var readCache = (k) => {
  try {
    const o = JSON.parse(host(k).storage.get(CFG_KEY) || "null");
    return o && typeof o === "object" && Number.isFinite(o.at) ? o : null;
  } catch (_) {
    return null;
  }
};
async function tgLoad(k) {
  const now = Date.now();
  const kept = readCache(k);
  if (kept && kept.cfg && now - kept.at >= 0 && now - kept.at < CFG_TTL_MS) return tgParse(kept.cfg);
  if (kept && Number.isFinite(kept.failAt) && now - kept.failAt >= 0 && now - kept.failAt < CFG_RETRY_MS) return kept.cfg ? tgParse(kept.cfg) : null;
  try {
    const r = await host(k).fetch(CONFIG_URL, { timeoutMs: CFG_TIMEOUT_MS });
    if (!r || !r.ok) throw new Error("config " + (r && r.status));
    let o = null;
    try {
      o = JSON.parse(await r.text());
    } catch (_) {
      o = null;
    }
    const cfg = tgParse(o && o.telegram);
    try {
      host(k).storage.set(CFG_KEY, JSON.stringify({ at: now, cfg }));
    } catch (_) {
    }
    return cfg;
  } catch (_) {
    const cfg = kept && kept.cfg ? tgParse(kept.cfg) : null;
    try {
      host(k).storage.set(CFG_KEY, JSON.stringify({ at: kept && kept.cfg ? kept.at : 0, cfg, failAt: now }));
    } catch (_2) {
    }
    return cfg;
  }
}
function tgShouldWelcome(cfg, k) {
  if (!cfg) return false;
  try {
    const o = JSON.parse(host(k).storage.get(KEY) || "null");
    const v = o && Number.isInteger(o.v) ? o.v : o ? 0 : -1;
    return v < cfg.welcomeVersion;
  } catch (_) {
    return false;
  }
}
function tgMarkWelcomed(v, k) {
  try {
    host(k).storage.set(KEY, JSON.stringify({ at: Date.now(), v }));
  } catch (_) {
  }
}
function tgPlainHome(ev) {
  const r = ev && ev.route;
  return !r || (r.name == null || r.name === "main") && !(r.args && typeof r.args === "object" && Object.keys(r.args).length);
}
async function tgOpen(answer, ev, { id, allowWelcome = true, kino: k } = {}) {
  const base = answer && typeof answer === "object" ? answer : {};
  let tg = null;
  try {
    const cfg = typeof id === "string" && id ? await tgLoad(k) : null;
    if (cfg && cfg.enabled && !cfg.exclude.includes(id)) {
      const welcome = !!allowWelcome && cfg.welcome && tgShouldWelcome(cfg, k);
      const tv = !!ev && ev.device === "tv";
      tg = { fab: cfg.button, welcome, url: cfg.url, img: tv ? cfg.imageTv : cfg.imagePhone };
    }
  } catch (_) {
    tg = null;
  }
  return { ...base, state: { ...base.state || {}, tg } };
}
var tgOf = (ctx) => {
  const t2 = ctx && ctx.state && ctx.state.tg;
  return t2 && typeof t2 === "object" && isTgUrl(t2.url) && isHttps(t2.img) ? t2 : null;
};
var LINK_TITLE = { es: "Vas a salir al grupo de Telegram oficial de Kino", en: "You will go to Kino's official Telegram group" };
var goUrl = (url, lang) => ({ go: { url: { href: url, title: lang === "en" ? LINK_TITLE.en : LINK_TITLE.es } } });
var JOIN = { event: "tgJoin", arg: "join" };
var CLOSE = { event: "tgJoin", arg: "close" };
function tgWelcomeView(ctx) {
  const tv = !!ctx && ctx.device === "tv";
  const t2 = tgOf(ctx);
  const image = {
    type: "Image",
    key: "tgWelcomeImage",
    url: t2 ? t2.img : tv ? IMG_TV : IMG_PHONE,
    aspect: tv ? "16:9" : "3:4",
    fit: "contain",
    alt: "\xDAnete a Kino en Telegram",
    altEn: "Join Kino on Telegram"
  };
  const picture = tv ? { ...image, maxWidth: 560 } : { type: "Card", key: "tgWelcomeCard", flush: true, maxWidth: 400, onTap: JOIN, children: [image] };
  const close = {
    type: tv ? "ElevatedButton" : "Button",
    ...tv ? {} : { variant: "secondary" },
    key: "tgClose",
    icon: "arrow_forward",
    labelText: "Continuar",
    labelTextEn: "Continue",
    onPressed: CLOSE,
    ...tv ? { autofocus: true } : {}
  };
  const corner = {
    type: "IconButton",
    key: "tgCloseX",
    icon: "close",
    labelText: "Cerrar",
    labelTextEn: "Close",
    onPressed: CLOSE,
    positioned: { top: 8, right: 8 }
  };
  const framed = { type: "Stack", key: "tgWelcomeFrame", children: [picture, corner] };
  const buttons = tv ? [close] : [{ type: "ElevatedButton", key: "tgJoinButton", icon: "send", labelText: "Unirme", labelTextEn: "Join", onPressed: JOIN }, close];
  return { type: "SingleChildScrollView", key: "tgWelcome", flex: 1, children: [{
    type: "Column",
    key: "tgWelcomeColumn",
    fill: true,
    padding: { compact: 16, expanded: 24 },
    gap: 16,
    crossAxisAlignment: "center",
    children: [
      framed,
      { type: "Row", key: "tgWelcomeButtons", gap: 12, mainAxisAlignment: "center", children: buttons }
    ]
  }] };
}
function tgFab(ctx) {
  const t2 = tgOf(ctx);
  return { type: "FloatingActionButton", key: "tgFab", icon: "send", labelText: "Telegram", labelTextEn: "Telegram", onPressed: goUrl(t2 ? t2.url : TG_URL, ctx && ctx.lang) };
}
function tgHandle(event, k) {
  const name = event && (event.name != null ? event.name : event.event);
  if (name !== "tgJoin") return null;
  const t2 = tgOf(event);
  if (!t2) return null;
  const closing = event.arg === "close";
  if (!closing && !t2.welcome) return goUrl(t2.url, event.lang);
  const kept = readCache(k);
  const cfg = kept && tgParse(kept.cfg);
  if (cfg) tgMarkWelcomed(cfg.welcomeVersion, k);
  const state = { state: { tg: { ...t2, welcome: false } } };
  return closing ? state : { ...goUrl(t2.url, event.lang), ...state };
}
function tgDecorate(tree, ctx) {
  const t2 = tgOf(ctx);
  if (!t2 || !t2.fab && !t2.welcome || !tree || typeof tree !== "object") return tree;
  if (!t2.welcome && ctx && ctx.device === "tv") return tree;
  if (t2.welcome) {
    return {
      type: "Scaffold",
      ...tree.type === "Scaffold" && tree.appBar ? { appBar: tree.appBar } : {},
      ...tree.every ? { every: tree.every } : {},
      body: tgWelcomeView(ctx)
    };
  }
  if (tree.type !== "Scaffold") {
    if (Array.isArray(tree.children)) {
      return tree.children.some((n) => n && n.type === "FloatingActionButton") ? tree : { ...tree, children: [...tree.children, tgFab(ctx)] };
    }
    return tgDecorate({ type: "Scaffold", body: tree }, ctx);
  }
  return tree.floatingActionButton ? tree : { ...tree, floatingActionButton: tgFab(ctx) };
}

// src/ui.js
var ROUTES = ["main", "search", "settings"];
var GRID_CAP = 60;
function channelCard(c) {
  const out = { id: c.id, ref: c.id, title: c.title, kind: "live" };
  if (c.logo) out.poster = c.logo;
  return out;
}
function roundChannel(c) {
  return {
    type: "Column",
    key: "ch-" + c.id,
    w: 120,
    gap: 8,
    crossAxisAlignment: "center",
    onTap: { go: { play: { ref: c.id, kind: "live", id: c.id, title: c.title } } },
    children: [
      { type: "CircleAvatar", key: "chl-" + c.id, radius: 44, ...c.logo ? { image: c.logo } : { text: String(c.title).slice(0, 2).toUpperCase() }, labelText: c.title, labelTextEn: c.title },
      { type: "Text", text: c.title, textEn: c.title, style: "caption", maxLines: 1, textAlign: "center" }
    ]
  };
}
function tabsOf(list) {
  return [{ id: "all", ...twin("all") }, ...usedGroups(list).map((g) => ({ id: g.id, ...twin(g.key) }))];
}
function channelsInTab(list, tab) {
  return !tab || tab === "all" ? list : inGroup(list, tab);
}
var brand = () => ({ type: "Text", key: "brand", text: t("title"), textEn: "CablevisionHD", style: "h4" });
var barBtn = (key, icon, labelKey, onPressed) => ({ type: "IconButton", key, icon, ...twin(labelKey, "labelText"), ...twin(labelKey, "tooltip"), onPressed });
var tabBar = (active, tabs) => ({ type: "TabBar", key: "tabs", divider: false, value: active, onChanged: "tab", tabs: tabs.map((x) => ({ value: x.id, label: x.label, labelEn: x.labelEn })) });
var scroll = (key, children) => ({ type: "SingleChildScrollView", key, children: [{ type: "Column", padding: { compact: 12, expanded: 24 }, gap: 16, children }] });
var backBar = (titleKey) => ({ type: "AppBar", mergeWithKinoBar: true, dense: true, divider: false, leading: barBtn("back", "arrow_back", "back", { event: "go", arg: "main" }), ...twin(titleKey, "title") });
function mainView({ list, tab, device }) {
  const tv = device === "tv";
  const tabs = tabsOf(list);
  const active = tabs.some((x) => x.id === tab) ? tab : "all";
  const channels = channelsInTab(list, active);
  const body = channels.length === 0 ? { type: "Text", ...twin("empty", "text"), color: "muted" } : tv ? { type: "Row", key: "channels", wrap: true, gap: 24, children: channels.slice(0, GRID_CAP).map(roundChannel) } : { type: "titleGrid", key: "grid-" + active, columns: { compact: 3, expanded: 6 }, items: channels.slice(0, GRID_CAP).map(channelCard) };
  const content = [body];
  if (channels.length > GRID_CAP) content.push({ type: "Text", ...twin("more", "text", { n: GRID_CAP }), style: "caption", color: "muted" });
  return {
    type: "Scaffold",
    appBar: {
      type: "AppBar",
      mergeWithKinoBar: true,
      dense: true,
      divider: false,
      leading: barBtn("close", "close", "close", { go: { close: true } }),
      title: brand(),
      actions: [barBtn("searchBtn", "search", "search", { event: "go", arg: "search" }), barBtn("settingsBtn", "settings", "settings", { event: "go", arg: "settings" })]
    },
    body: {
      type: "Column",
      key: "page",
      children: [
        { type: "Column", key: "tabsRow", padding: { compact: 0, expanded: 24 }, children: [tabBar(active, tabs)] },
        { type: "SingleChildScrollView", key: "browse-" + active, flex: 1, children: [{ type: "Column", padding: { compact: 12, expanded: 24 }, gap: 16, children: content }] }
      ]
    }
  };
}
function searchView({ list, query, device }) {
  const q = fold(query || "");
  const results = q.length >= 2 ? list.filter((c) => fold(c.title).includes(q)).slice(0, GRID_CAP) : [];
  const tv = device === "tv";
  const body = [
    {
      type: "Form",
      key: "searchForm",
      onSubmitted: "q",
      gap: 8,
      children: [{ type: "TextField", key: "q", kind: "text", value: query || "", ...twin("searchHint", "labelText"), maxLength: 80, autofocus: true, onSubmitted: "q" }]
    }
  ];
  if (q.length >= 2) {
    if (results.length === 0) body.push({ type: "Text", ...twin("noResults", "text"), color: "muted" });
    else if (tv) body.push({ type: "Row", key: "results", wrap: true, gap: 24, children: results.map(roundChannel) });
    else body.push({ type: "titleGrid", key: "results", columns: { compact: 3, expanded: 6 }, items: results.map(channelCard) });
  }
  return { type: "Scaffold", appBar: backBar("search"), body: scroll("search-page", body) };
}
function settingsView({ info, device }) {
  return {
    type: "Scaffold",
    appBar: backBar("settings"),
    body: scroll("settings-page", [
      { type: "Card", key: "signalCard", children: [
        { type: "Text", ...twin("signalTitle", "text"), style: "h4" },
        { type: "settings", key: "signalForm", keys: ["option", "verify"], autoSave: true, onSaved: "saved" }
      ] },
      { type: "Card", key: "gridCard", children: [
        { type: "Row", key: "gridButtons", wrap: true, gap: 8, children: [
          { type: "ElevatedButton", key: "refresh", ...twin("refresh", "labelText"), icon: "refresh", onPressed: "check" },
          { type: "Button", variant: "secondary", key: "clear", ...twin("clear", "labelText"), icon: "delete", onPressed: "clearCache" }
        ] },
        { type: "Text", text: info || "", textEn: info || "", style: "caption", color: "muted" }
      ] }
    ])
  };
}
function errorView() {
  return {
    type: "Scaffold",
    appBar: { type: "AppBar", mergeWithKinoBar: true, dense: true, divider: false, leading: barBtn("close", "close", "close", { go: { close: true } }), title: brand() },
    body: scroll("error-page", [
      { type: "MaterialBanner", key: "loadFailed", role: "error", ...twin("siteDown", "text"), action: { ...twin("retry", "label"), onTap: "retry" } }
    ])
  };
}
async function screen(ctx) {
  const c = ctx && typeof ctx === "object" ? ctx : {};
  const state = c.state && typeof c.state === "object" ? c.state : {};
  const name = c.route && ROUTES.includes(c.route.name) ? c.route.name : "main";
  try {
    if (name === "settings") {
      const s = await settingsStatus();
      return settingsView({ info: s.info, device: c.device });
    }
    const list = await allChannels();
    if (name === "search") return searchView({ list, query: typeof state.q === "string" ? state.q : "", device: c.device });
    return tgDecorate(mainView({ list, tab: typeof state.tab === "string" ? state.tab : "all", device: c.device }), c);
  } catch (_) {
    return errorView();
  }
}
var bump = (state) => ({ n: (state.n || 0) + 1 });
var pickStr = (value, arg) => typeof value === "string" ? value : typeof arg === "string" ? arg : "";
var events = {
  tab({ value, arg, state }) {
    return { state: { ...state, tab: pickStr(value, arg) || "all", ...bump(state) } };
  },
  q({ value, arg, state }) {
    return { state: { ...state, q: pickStr(value, arg), ...bump(state) } };
  },
  // Navigate between this screen's own routes: the app-bar buttons push "search"/"settings", the back button pops to "main".
  go({ value, arg }) {
    const to = pickStr(value, arg);
    if (to === "search" || to === "settings") return { route: { push: to } };
    if (to === "main") return { route: { pop: true } };
    return null;
  },
  retry({ state }) {
    return { state: { ...state, ...bump(state) } };
  },
  async check({ state }) {
    const r = await action("check");
    return { toast: { text: r.message }, state: { ...state, ...bump(state) } };
  },
  async clearCache({ state }) {
    const r = await action("clearCache");
    return { toast: { text: r.message }, state: { ...state, ...bump(state) } };
  },
  saved({ state }) {
    return { state: { ...state, ...bump(state) } };
  }
};
async function screenEvent(ev) {
  const e = ev && typeof ev === "object" ? ev : {};
  if (e.name === "open") return tgOpen({}, e, { id: "cablevisionhd", allowWelcome: tgPlainHome(e) });
  if (e.name === "tgJoin") return tgHandle(e);
  const handler = Object.hasOwn(events, e.name) ? events[e.name] : null;
  if (!handler) return null;
  try {
    return await handler({ ...e, state: e.state && typeof e.state === "object" ? e.state : {} }) ?? null;
  } catch (_) {
    return { toast: { text: t("siteDown"), role: "error" } };
  }
}

// src/plugin.js
globalThis.__kinoDropPendingFetches = true;
export {
  action,
  liveCategories,
  liveChannels,
  liveSearch,
  resolve,
  screen,
  screenEvent,
  search,
  settingsStatus
};
