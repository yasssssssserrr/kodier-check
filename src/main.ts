import "./styles.css";
import { makeLookup, type IcdCatalog, type OpsCatalog } from "./catalog.ts";
import { renderAbout } from "./ui-about.ts";
import { renderBrowser } from "./ui-browser.ts";
import { renderChecker, renderStats, type Result } from "./ui-check.ts";

const $ = (id: string) => document.getElementById(id)!;

function setupTabs(): void {
  const tabs = [...document.querySelectorAll<HTMLButtonElement>('[role="tab"]')];
  const select = (tab: HTMLButtonElement) => {
    for (const t of tabs) {
      const on = t === tab;
      t.setAttribute("aria-selected", String(on));
      t.tabIndex = on ? 0 : -1;
      $(t.getAttribute("aria-controls")!).hidden = !on;
    }
    tab.focus();
  };
  tabs.forEach((t, i) => {
    t.addEventListener("click", () => select(t));
    t.addEventListener("keydown", (e) => {
      const next = e.key === "ArrowRight" ? i + 1 : e.key === "ArrowLeft" ? i - 1 : e.key === "Home" ? 0 : e.key === "End" ? tabs.length - 1 : -1;
      if (next === -1) return;
      e.preventDefault();
      select(tabs[(next + tabs.length) % tabs.length]!);
    });
  });
}

async function fetchJson<T>(path: string): Promise<T> {
  const res = await fetch(path);
  if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`);
  return (await res.json()) as T;
}

async function start(): Promise<void> {
  setupTabs();
  renderAbout($("panel-about"));
  renderStats($("panel-stats"), undefined);
  const status = $("status");
  try {
    const [icd, ops] = await Promise.all([
      fetchJson<IcdCatalog>("data/icd10gm2026.json"),
      fetchJson<OpsCatalog>("data/ops2026.json"),
    ]);
    const lk = makeLookup(icd, ops);
    renderBrowser($("panel-browser"), lk);
    renderChecker($("panel-check"), lk, (r: Result) => renderStats($("panel-stats"), r));
    status.textContent = "";
    status.hidden = true;
  } catch (e) {
    status.textContent = `Kataloge konnten nicht geladen werden: ${e instanceof Error ? e.message : e}`;
    status.classList.add("error");
  }
}

void start();
