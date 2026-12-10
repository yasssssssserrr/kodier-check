import type { Lookup } from "./catalog.ts";
import { fill, fmt, h } from "./dom.ts";
import { MAX_FILE_BYTES } from "./csv.ts";
import { checkDataset, ruleById, type Finding, type Severity } from "./rules.ts";
import { SAMPLE_FILES } from "./samples.ts";
import { kindFromName, readDataset, type Dataset, type FileKind } from "./sec21.ts";
import { computeStats } from "./stats.ts";

const PAGE = 300;
const SEVERITIES: Severity[] = ["Fehler", "Warnung", "Hinweis"];

export interface Result {
  dataset: Dataset;
  findings: Finding[];
  source: string;
}

function findingsTable(findings: Finding[], limit: number): HTMLTableElement {
  return h(
    "table",
    { class: "findings" },
    h("caption", { class: "sr-only" }, "Befunde je Fall"),
    h("thead", {}, h("tr", {}, ["Fall", "Schwere", "Regel", "Befund", "Fundstelle"].map((c) => h("th", { scope: "col" }, c)))),
    h(
      "tbody",
      {},
      findings.slice(0, limit).map((f) => {
        const rule = ruleById.get(f.rule)!;
        return h(
          "tr",
          {},
          h("td", {}, f.caseId),
          h("td", {}, h("span", { class: `sev sev-${f.severity}` }, f.severity)),
          h("td", {}, h("span", { class: "rule-id" }, f.rule), rule.heuristic ? h("span", { class: "heur" }, "Heuristik") : null),
          h("td", {}, f.message, h("details", {}, h("summary", {}, "Quelle"), rule.source)),
          h("td", {}, f.file ? `${f.file}, Zeile ${f.line}` : ""),
        );
      }),
    ),
  );
}

export function renderResult(root: HTMLElement, r: Result): void {
  let severity: Severity | "" = "";
  let limit = PAGE;
  const counts = SEVERITIES.map((s) => [s, r.findings.filter((f) => f.severity === s).length] as const);
  const body = h("div");
  const select = h(
    "select",
    { id: "sev-filter", onchange: () => { severity = select.value as Severity | ""; limit = PAGE; draw(); } },
    h("option", { value: "" }, "alle"),
    SEVERITIES.map((s) => h("option", { value: s }, s)),
  );
  const draw = () => {
    const shown = severity ? r.findings.filter((f) => f.severity === severity) : r.findings;
    fill(body, 
      shown.length ? h("div", { class: "table-scroll" }, findingsTable(shown, limit)) : h("p", {}, "Keine Befunde."),
      shown.length > limit ? h("button", { type: "button", class: "secondary", onclick: () => { limit += PAGE; draw(); } }, `Weitere ${Math.min(PAGE, shown.length - limit)} anzeigen (${fmt(shown.length - limit)} übrig)`) : null,
    );
  };
  draw();
  fill(root, 
    h("p", { class: "summary", id: "check-summary" }, `${r.source}: ${fmt(r.dataset.cases.length)} Fälle, ${fmt(r.findings.length)} Befunde (`, counts.map(([s, n], i) => [i ? ", " : "", `${fmt(n)} ${s}`]), ")."),
    r.dataset.notices.length ? h("div", { class: "notice", role: "note" }, h("strong", {}, "Hinweise zum Einlesen"), h("ul", {}, r.dataset.notices.slice(0, 20).map((n) => h("li", {}, n)))) : null,
    h("p", {}, h("label", { for: "sev-filter" }, "Schwere filtern "), select),
    body,
  );
}

export function renderStats(root: HTMLElement, r: Result | undefined): void {
  if (!r) {
    fill(root, h("h2", {}, "Auswertung"), h("p", {}, "Noch keine Daten geprüft. Bitte im Fall-Prüfer Dateien laden oder die Beispieldaten verwenden."));
    return;
  }
  const s = computeStats(r.dataset, r.findings);
  const tile = (label: string, value: string) => h("div", { class: "tile" }, h("span", { class: "tile-value" }, value), h("span", { class: "tile-label" }, label));
  const bars = (title: string, rows: [string, number][], labelOf: (k: string) => string = (k) => k) => {
    const max = Math.max(1, ...rows.map((r) => r[1]));
    return h(
      "figure",
      { class: "bars" },
      h("figcaption", {}, title),
      rows.length
        ? h("ul", {}, rows.map(([k, n]) => h("li", {}, h("span", { class: "bar-label" }, labelOf(k)), h("span", { class: "bar", style: `--w:${(n / max) * 100}%` }), h("span", { class: "bar-n" }, fmt(n)))))
        : h("p", { class: "muted" }, "keine"),
    );
  };
  fill(root, 
    h("h2", {}, "Auswertung"),
    h("p", { class: "muted" }, `Datenbasis: ${r.source}. Einfache Kennzahlen, keine DRG-Gruppierung.`),
    h(
      "div",
      { class: "tiles" },
      tile("Fälle", fmt(s.cases)),
      tile("Nebendiagnosen je Fall (Mittel)", fmt(s.meanSecondaryDiagnoses, 2)),
      tile("Prozeduren je Fall (Mittel)", fmt(s.meanProcedures, 2)),
      tile("Fälle mit Befund", fmt(s.casesWithFindings)),
    ),
    h(
      "div",
      { class: "charts" },
      bars("Häufigste Hauptdiagnosen", s.topDiagnoses),
      bars("Häufigste Prozeduren", s.topProcedures),
      bars("Befunde je Regel", s.findingsByRule, (id) => `${id} – ${ruleById.get(id)?.title ?? ""}`),
    ),
  );
}

export function renderChecker(root: HTMLElement, lk: Lookup, onResult: (r: Result) => void): void {
  const out = h("div", { id: "check-result", "aria-live": "polite" });
  const error = h("p", { class: "error", role: "alert", id: "check-error" });
  const run = async (load: () => { ds: Dataset; source: string }) => {
    error.textContent = "";
    fill(out, h("p", { class: "muted" }, "Prüfung läuft …"));
    await new Promise((r) => setTimeout(r, 0)); // let the busy message paint before the synchronous work
    try {
      const { ds, source } = load();
      const r = { dataset: ds, findings: checkDataset(ds, lk), source };
      renderResult(out, r);
      onResult(r);
    } catch (e) {
      fill(out);
      error.textContent = e instanceof Error ? e.message : String(e);
    }
  };
  const input = h("input", { id: "files", type: "file", multiple: true, accept: ".csv,.txt,text/csv" });
  input.addEventListener("change", async () => {
    const list = [...(input.files ?? [])];
    const files: Partial<Record<FileKind, { name: string; bytes: Uint8Array }>> = {};
    const tooBig = list.find((f) => f.size > MAX_FILE_BYTES);
    if (tooBig) {
      error.textContent = `${tooBig.name}: größer als ${MAX_FILE_BYTES / 1024 / 1024} MB, bitte aufteilen.`;
      return;
    }
    for (const f of list) {
      const kind = kindFromName(f.name);
      if (kind) files[kind] = { name: f.name, bytes: new Uint8Array(await f.arrayBuffer()) };
    }
    const missing = (["FALL", "ICD", "OPS"] as FileKind[]).filter((k) => !files[k]);
    if (missing.length) {
      error.textContent = `Es fehlen Dateien: ${missing.map((m) => `${m}.csv`).join(", ")}. Dateinamen müssen mit FALL, ICD bzw. OPS beginnen.`;
      return;
    }
    run(() => ({ ds: readDataset(files as Record<FileKind, { name: string; bytes: Uint8Array }>), source: list.map((f) => f.name).join(", ") }));
  });
  const enc = (s: string) => new TextEncoder().encode(s);
  const sample = () =>
    run(() => ({
      ds: readDataset({
        FALL: { name: "FALL.csv", bytes: enc(SAMPLE_FILES.FALL) },
        ICD: { name: "ICD.csv", bytes: enc(SAMPLE_FILES.ICD) },
        OPS: { name: "OPS.csv", bytes: enc(SAMPLE_FILES.OPS) },
      }),
      source: "Synthetische Beispielfälle",
    }));
  fill(root, 
    h("h2", {}, "Fall-Prüfer"),
    h("p", { class: "privacy" }, h("strong", {}, "Alles bleibt in Ihrem Browser. "), "Die Dateien werden lokal gelesen und geprüft, nichts wird hochgeladen oder gespeichert. Bitte trotzdem keine echten Patientendaten verwenden: dies ist eine Demo."),
    h("p", {}, "Format: Dateien FALL, ICD und OPS der Datenlieferung nach § 21 KHEntgG (InEK, Fortschreibung vom 29.04.2026): Semikolon, Kopfzeile, UTF-8. Geprüft wird gegen ICD-10-GM und OPS 2026."),
    h("p", { class: "small" }, "Synthetische Beispieldateien zum Ansehen: ", ["FALL", "ICD", "OPS"].map((k, i) => [i ? ", " : "", h("a", { href: `beispiel/${k}.csv`, download: true }, `${k}.csv`)])),
    h(
      "div",
      { class: "actions" },
      h("div", {}, h("label", { for: "files" }, "FALL.csv, ICD.csv und OPS.csv auswählen"), input),
      h("div", {}, h("span", { class: "or" }, "oder"), h("button", { type: "button", id: "load-sample", onclick: sample }, "Beispieldaten prüfen")),
    ),
    error,
    out,
  );
}
