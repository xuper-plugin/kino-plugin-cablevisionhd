// The Telegram welcome and floating button (src/telegram.js, golden copy in _standard/src/std) behind the owner's switch.
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { checkScreenTree, checkScreenAnswer } from "../sdk/screen.mjs";

const MANIFEST = JSON.parse(readFileSync(new URL("../kino-plugin.json", import.meta.url), "utf8"));
const CONFIG = "https://raw.githubusercontent.com/xuper-plugin/kino-assets/main/config.json";
const TG = "https://t.me/Kinoapptv";
const ON = { enabled: true, welcome: true, button: true, welcomeVersion: 1, url: TG,
  imageTv: "https://raw.githubusercontent.com/xuper-plugin/kino-assets/main/telegram/welcome-tv.jpg",
  imagePhone: "https://raw.githubusercontent.com/xuper-plugin/kino-assets/main/telegram/welcome-phone.jpg", exclude: [] };
const BASE = "https://www.cablevisionhd.org";
const card = (slug, title) => `<a class="channel" href="${BASE}/${slug}.php" data-category="Deportes" aria-label="${title} en vivo"> <div class="channel-logo"><img src="imge/x.webp" alt="${title}"></div> <div class="channel-name">${title}</div> </a>`;
const HOME = `<html><body>${card("espn-en-vivo", "ESPN")}${card("fox-en-vivo", "Fox")}</body></html>`;

let telegram = ON;
let store = new Map();
globalThis.kino = {
  lang: "es",
  config: { get: () => undefined },
  storage: { get: (k) => store.get(k) ?? null, set: (k, v) => store.set(k, String(v)), keys: () => [...store.keys()], remove: (k) => store.delete(k) },
  sleep: async () => {},
  log: () => {},
  error: (code, message, opts = {}) => Object.assign(new Error(message), { code, ...opts }),
  fetch: async (url) => {
    const body = String(url) === CONFIG ? (telegram ? JSON.stringify({ telegram }) : "no") : HOME;
    const status = String(url) === CONFIG && !telegram ? 503 : 200;
    return { ok: status === 200, status, url, headers: {}, text: () => body, json: () => JSON.parse(body) };
  },
};
const ui = await import("../src/ui.js");
beforeEach(() => { store = new Map(); telegram = ON; });

const nodes = (t, out = []) => {
  if (Array.isArray(t)) { for (const x of t) nodes(x, out); return out; }
  if (!t || typeof t !== "object") return out;
  if (typeof t.type === "string") out.push(t);
  for (const v of Object.values(t)) if (v && typeof v === "object") nodes(v, out);
  return out;
};
const TITLE = "Vas a salir al grupo de Telegram oficial de Kino";
const seen = () => JSON.parse(store.get("tgSeen") || "null");
const clean = (t) => checkScreenTree(JSON.parse(JSON.stringify(t)), "es", undefined, { apiVersion: MANIFEST.apiVersion, settings: MANIFEST.settings }).dropped;
const open = (device = "phone", route = { name: "main" }) => ui.screenEvent({ name: "open", state: {}, route, device });
const draw = (state, device = "phone", route = { name: "main" }) => ui.screen({ route, state, device });

test("switch on: the main grid IS the welcome until Continuar, then the grid with the FAB", async () => {
  const a = await open();
  assert.equal(a.ui, undefined, "no pop-up");
  assert.equal(a.state.tg.welcome, true);
  assert.equal(seen(), null, "not marked at open");
  const w = await draw(a.state);
  assert.equal(w.body.key, "tgWelcome");
  assert.ok(!w.floatingActionButton);
  assert.deepEqual(clean(w), []);
  const c = await ui.screenEvent({ name: "tgJoin", arg: "close", state: a.state });
  assert.equal(c.state.tg.welcome, false);
  assert.equal(seen().v, 1);
  const home = await draw(c.state);
  assert.equal(home.floatingActionButton.key, "tgFab");
  assert.deepEqual(home.floatingActionButton.onPressed, { go: { url: { href: TG, title: TITLE } } });
  assert.deepEqual(clean(home), []);
  assert.equal((await open()).state.tg.welcome, false, "never again");
  const tab = await ui.screenEvent({ name: "tab", value: "all", state: c.state });
  assert.ok((await draw(tab.state)).floatingActionButton, "a tab change keeps the button");
});

test("join opens the group with Kino's sheet text and marks seen", async () => {
  const a = await open();
  const j = await ui.screenEvent({ name: "tgJoin", arg: "join", state: a.state });
  assert.deepEqual(j.go, { url: { href: TG, title: TITLE } });
  assert.equal(j.state.tg.welcome, false);
  assert.equal(seen().v, 1);
  assert.deepEqual(checkScreenAnswer(JSON.parse(JSON.stringify(j)), "es", {}).dropped, []);
});

test("TV: 16:9 picture, Continuar focused, nothing dropped", async () => {
  const a = await open("tv");
  const w = await draw(a.state, "tv");
  assert.equal(w.body.key, "tgWelcome");
  assert.equal(nodes(w).find((n) => n.key === "tgWelcomeImage").aspect, "16:9");
  assert.equal(nodes(w).find((n) => n.key === "tgClose").autofocus, true);
  assert.deepEqual(clean(w), []);
});

test("switch off, config unreadable, a deep link, search and settings: nothing", async () => {
  for (const cfg of [{ ...ON, enabled: false }, null]) {
    telegram = cfg; store = new Map();
    const a = await open();
    assert.ok(!a.state.tg);
    assert.ok(!nodes(await draw(a.state)).some((n) => n.type === "FloatingActionButton" || n.key === "tgWelcome"));
  }
  telegram = ON; store = new Map();
  assert.equal((await open("phone", { name: "main", args: { id: "1" } })).state.tg.welcome, false);
  const a = await open();
  for (const name of ["search", "settings"]) {
    assert.ok(!nodes(await draw(a.state, "phone", { name })).some((n) => n.type === "FloatingActionButton" || n.key === "tgWelcome"), name);
  }
});
