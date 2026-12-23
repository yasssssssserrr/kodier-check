import "@fontsource/ibm-plex-sans/latin-300.css";
import "@fontsource/ibm-plex-sans/latin-400.css";
import "@fontsource/ibm-plex-sans/latin-600.css";
import "./styles.css";
import { makeLookup, type IcdCatalog, type OpsCatalog } from "./catalog.ts";
import type { Texts } from "./claml.ts";
import type { System } from "./search.ts";
import { renderAbout } from "./ui-about.ts";
import { renderBrowser, type Browser, type BrowserState } from "./ui-browser.ts";
import { renderChecker, renderStats, type Result } from "./ui-check.ts";

const $ = (id: string) => document.getElementById(id)!;

// URL hash per tab, e.g. #pruefer; the code browser adds its state: #kodes?sys=icd&q=E11.4&code=E11.40
const HASH_TO_TAB: Record<string, string> = { kodes: "tab-browser", pruefer: "tab-check", auswertung: "tab-stats", quellen: "tab-about" };
const TAB_TO_HASH = Object.fromEntries(Object.entries(HASH_TO_TAB).map(([k, v]) => [v, k]));
const tabs = () => [...document.querySelectorAll<HTMLButtonElement>('[role="tab"]')];

function selectTab(tab: HTMLButtonElement, focus: boolean): void {
  for (const t of tabs()) {
    const on = t === tab;
    t.setAttribute("aria-selected", String(on));
    t.tabIndex = on ? 0 : -1;
    $(t.getAttribute("aria-controls")!).hidden = !on;
  }
  if (focus) tab.focus();
}

function setupTabs(): void {
  const all = tabs();
  const go = (tab: HTMLButtonElement) => {
    selectTab(tab, true);
    const hash = `#${TAB_TO_HASH[tab.id]}`;
    if (!location.hash.startsWith(hash)) history.pushState(null, "", hash);
  };
  all.forEach((t, i) => {
    t.addEventListener("click", () => go(t));
    t.addEventListener("keydown", (e) => {
      const next = e.key === "ArrowRight" ? i + 1 : e.key === "ArrowLeft" ? i - 1 : e.key === "Home" ? 0 : e.key === "End" ? all.length - 1 : -1;
      if (next === -1) return;
      e.preventDefault();
      go(all[(next + all.length) % all.length]!);
    });
  });
}

function parseHash(): { tab: string; params: URLSearchParams } {
  const [name = "", query = ""] = location.hash.slice(1).split("?");
  return { tab: HASH_TO_TAB[name] ?? "tab-browser", params: new URLSearchParams(query) };
}

function browserHash(s: BrowserState): string {
  const p = new URLSearchParams();
  p.set("sys", s.sys);
  if (s.q) p.set("q", s.q);
  if (s.code) p.set("code", s.code);
  return `#kodes?${p}`;
}

async function fetchJson<T>(path: string): Promise<T> {
  const res = await fetch(path);
  if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`);
  return (await res.json()) as T;
}

const textCache = new Map<System, Promise<Texts>>();
function loadTexts(system: System): Promise<Texts> {
  let p = textCache.get(system);
  if (!p) {
    p = fetchJson<Texts>(system === "icd" ? "data/icd10gm2026-texte.json" : "data/ops2026-texte.json");
    p.catch(() => textCache.delete(system)); // failed load: try again on the next detail view
    textCache.set(system, p);
  }
  return p;
}

function applyHash(browser: Browser | undefined): void {
  const { tab, params } = parseHash();
  selectTab($(tab) as HTMLButtonElement, false);
  if (browser && tab === "tab-browser") browser.restore({ sys: params.get("sys") === "ops" ? "ops" : "icd", q: params.get("q") ?? "", code: params.get("code") ?? "" });
}

async function start(): Promise<void> {
  setupTabs();
  applyHash(undefined);
  renderAbout($("panel-about"));
  renderStats($("panel-stats"), undefined);
  renderChecker($("panel-check"), (r: Result) => renderStats($("panel-stats"), r));
  const status = $("status");
  try {
    const [icd, ops] = await Promise.all([
      fetchJson<IcdCatalog>("data/icd10gm2026.json"),
      fetchJson<OpsCatalog>("data/ops2026.json"),
    ]);
    const browser = renderBrowser($("panel-browser"), makeLookup(icd, ops), loadTexts, (s, push) => {
      const hash = browserHash(s);
      if (push) history.pushState(null, "", hash);
      else history.replaceState(null, "", hash);
    });
    applyHash(browser);
    window.addEventListener("popstate", () => applyHash(browser));
    status.textContent = "";
    status.hidden = true;
  } catch (e) {
    status.textContent = `Kataloge konnten nicht geladen werden: ${e instanceof Error ? e.message : e}`;
    status.classList.add("error");
  }
}

void start();
