import { findingsCsv, type InputFile, type Result } from "./analyse.ts";
import type { CheckMessage, CheckRequest } from "./check-worker.ts";
import { fill, fmt, h } from "./dom.ts";
import { MAX_FILE_BYTES } from "./csv.ts";
import { ruleById, type Finding, type Severity } from "./rules.ts";
import { SAMPLE_FILES } from "./samples.ts";
import { kindFromName, type FileKind } from "./sec21.ts";

export type { Result };

const PAGE = 300;
const SEVERITIES: Severity[] = ["Fehler", "Warnung", "Hinweis"];
const KINDS: FileKind[] = ["FALL", "ICD", "OPS"];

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
          h("td", { class: "where" }, f.file ? `${f.file}, Zeile ${fmt(f.line ?? 0)}` : ""),
        );
      }),
    ),
  );
}

function download(name: string, text: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
  const a = h("a", { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function renderResult(root: HTMLElement, r: Result): void {
  let severity = "";
  let rule = "";
  let caseQuery = "";
  let limit = PAGE;
  const counts = SEVERITIES.map((s) => [s, r.findings.filter((f) => f.severity === s).length] as const);
  const body = h("div");
  const shownCount = h("p", { class: "muted small", id: "shown-count", "aria-live": "polite" });
  const filtered = () =>
    r.findings.filter((f) => (!severity || f.severity === severity) && (!rule || f.rule === rule) && (!caseQuery || f.caseId.toLowerCase().includes(caseQuery)));
  const draw = () => {
    const shown = filtered();
    shownCount.textContent = shown.length === r.findings.length ? `${fmt(shown.length)} Befunde` : `${fmt(shown.length)} von ${fmt(r.findings.length)} Befunden`;
    exportButton.disabled = !shown.length;
    fill(body,
      shown.length ? h("div", { class: "table-scroll" }, findingsTable(shown, limit)) : h("p", {}, r.findings.length ? "Keine Befunde für diese Auswahl." : "Keine Befunde."),
      shown.length > limit ? h("button", { type: "button", class: "secondary", onclick: () => { limit += PAGE; draw(); } }, `Weitere ${fmt(Math.min(PAGE, shown.length - limit))} anzeigen (${fmt(shown.length - limit)} übrig)`) : null,
    );
  };
  const reset = () => { limit = PAGE; draw(); };
  const sevSelect = h("select", { id: "sev-filter", onchange: () => { severity = sevSelect.value; reset(); } },
    h("option", { value: "" }, "alle"),
    counts.map(([s, n]) => h("option", { value: s, disabled: n === 0 }, `${s} (${fmt(n)})`)),
  );
  const ruleSelect = h("select", { id: "rule-filter", onchange: () => { rule = ruleSelect.value; reset(); } },
    h("option", { value: "" }, "alle"),
    r.stats.findingsByRule.map(([id, n]) => h("option", { value: id }, `${id} (${fmt(n)})`)),
  );
  const caseInput = h("input", { id: "case-filter", type: "search", autocomplete: "off", oninput: () => { caseQuery = caseInput.value.trim().toLowerCase(); reset(); } });
  const exportButton = h("button", { type: "button", class: "secondary", id: "export", onclick: () => download("befunde.csv", findingsCsv(filtered())) }, "Als CSV speichern");
  draw();
  fill(root,
    h("p", { class: "summary", id: "check-summary" }, `${r.source}: ${fmt(r.cases)} Fälle, ${fmt(r.findings.length)} Befunde (`, counts.map(([s, n], i) => [i ? ", " : "", `${fmt(n)} ${s}`]), ")."),
    r.notices.length ? h("div", { class: "notice", role: "note" }, h("strong", {}, "Hinweise zum Einlesen"), h("ul", {}, r.notices.slice(0, 20).map((n) => h("li", {}, n))), r.notices.length > 20 ? h("p", {}, `… und ${fmt(r.notices.length - 20)} weitere.`) : null) : null,
    r.findings.length
      ? h("div", { class: "filters" },
          h("div", {}, h("label", { for: "sev-filter" }, "Schwere"), sevSelect),
          h("div", {}, h("label", { for: "rule-filter" }, "Regel"), ruleSelect),
          h("div", {}, h("label", { for: "case-filter" }, "Fall"), caseInput),
          h("div", { class: "filters-end" }, shownCount, exportButton),
        )
      : null,
    body,
  );
}

export function renderStats(root: HTMLElement, r: Result | undefined): void {
  if (!r) {
    fill(root, h("h2", { class: "sr-only" }, "Auswertung"), h("p", {}, "Noch keine Daten geprüft. Im Fall-Prüfer Dateien wählen oder die Beispieldaten prüfen."));
    return;
  }
  const s = r.stats;
  const tile = (label: string, value: string, note?: string) =>
    h("div", { class: "tile" }, h("span", { class: "tile-value" }, value), h("span", { class: "tile-label" }, label), note ? h("span", { class: "tile-note" }, note) : null);
  const bars = (title: string, rows: [string, number][], sub: (k: string) => string = () => "", wide = false) => {
    const max = Math.max(1, ...rows.map((x) => x[1]));
    return h(
      "figure",
      { class: wide ? "bars wide" : "bars" },
      h("figcaption", {}, title),
      rows.length
        ? h("ul", {}, rows.map(([k, n]) => h("li", {}, h("span", { class: "bar-label" }, h("span", { class: "bar-key" }, k), sub(k) ? h("span", { class: "bar-sub" }, sub(k)) : null), h("span", { class: "bar", style: `--w:${(n / max) * 100}%` }), h("span", { class: "bar-n" }, fmt(n)))))
        : h("p", { class: "muted" }, "keine"),
    );
  };
  const share = s.cases ? ` (${fmt((s.casesWithFindings / s.cases) * 100)} %)` : "";
  fill(root,
    h("h2", { class: "sr-only" }, "Auswertung"),
    h("p", { class: "muted" }, `Datenbasis: ${r.source}. Einfache Kennzahlen, keine DRG-Gruppierung.`),
    h(
      "div",
      { class: "tiles" },
      tile("Fälle", fmt(s.cases)),
      tile("Fälle mit Befund", fmt(s.casesWithFindings), `von ${fmt(s.cases)}${share}`),
      tile("Nebendiagnosen je Fall", fmt(s.meanSecondaryDiagnoses, 2), "Mittelwert"),
      tile("Prozeduren je Fall", fmt(s.meanProcedures, 2), "Mittelwert"),
    ),
    h(
      "div",
      { class: "charts" },
      bars("Häufigste Hauptdiagnosen", s.topDiagnoses),
      bars("Häufigste Prozeduren", s.topProcedures),
      bars("Befunde je Regel", s.findingsByRule, (id) => ruleById.get(id)?.title ?? "", true),
    ),
  );
}

let worker: Worker | undefined;

/** Runs one check in the Web Worker; progress texts arrive through `onProgress`. */
function check(req: CheckRequest, onProgress: (text: string) => void): Promise<Result> {
  worker ??= new Worker(new URL("./check-worker.ts", import.meta.url), { type: "module" });
  const w = worker;
  return new Promise((resolve, reject) => {
    w.onmessage = (e: MessageEvent<CheckMessage>) => {
      const m = e.data;
      if (m.type === "progress") onProgress(m.text);
      else if (m.type === "result") resolve(m.result);
      else reject(new Error(m.message));
    };
    w.onerror = (e) => { worker = undefined; reject(new Error(e.message || "Prüfung abgebrochen.")); };
    w.postMessage(req, KINDS.map((k) => req.files[k].bytes.buffer as ArrayBuffer));
  });
}

export function renderChecker(root: HTMLElement, onResult: (r: Result) => void): void {
  const out = h("div", { id: "check-result", "aria-live": "polite" });
  const error = h("p", { class: "error", role: "alert", id: "check-error" });
  const chosen = h("p", { class: "chosen small", id: "chosen" }, "Keine Dateien gewählt.");
  const sampleButton = h("button", { type: "button", class: "secondary", id: "load-sample" }, "Beispieldaten prüfen");
  let busy = false;

  const run = async (files: Record<FileKind, InputFile>, source: string) => {
    if (busy) return;
    busy = true;
    sampleButton.disabled = true;
    error.textContent = "";
    const progress = h("p", { class: "muted", id: "progress" }, "Prüfung startet …");
    fill(out, progress);
    try {
      const r = await check({ files, source, dataUrl: new URL("data/", document.baseURI).href }, (t) => (progress.textContent = t));
      renderResult(out, r);
      onResult(r);
    } catch (e) {
      fill(out);
      error.textContent = e instanceof Error ? e.message : String(e);
    } finally {
      busy = false;
      sampleButton.disabled = false;
    }
  };

  const takeFiles = async (list: File[]) => {
    error.textContent = "";
    if (!list.length) return;
    chosen.textContent = `Gewählt: ${list.map((f) => f.name).join(", ")}`;
    const tooBig = list.find((f) => f.size > MAX_FILE_BYTES);
    if (tooBig) {
      error.textContent = `${tooBig.name}: größer als ${MAX_FILE_BYTES / 1024 / 1024} MB, bitte aufteilen.`;
      return;
    }
    const files: Partial<Record<FileKind, InputFile>> = {};
    for (const f of list) {
      const kind = kindFromName(f.name);
      if (kind) files[kind] = { name: f.name, bytes: new Uint8Array(await f.arrayBuffer()) };
    }
    const missing = KINDS.filter((k) => !files[k]);
    if (missing.length) {
      error.textContent = `Es fehlen Dateien: ${missing.map((m) => `${m}.csv`).join(", ")}. Die Dateinamen müssen mit FALL, ICD bzw. OPS beginnen.`;
      return;
    }
    await run(files as Record<FileKind, InputFile>, list.map((f) => f.name).join(", "));
  };

  const input = h("input", { id: "files", class: "file-input", type: "file", multiple: true, accept: ".csv,.txt,text/csv", "aria-describedby": "chosen" });
  input.addEventListener("change", () => void takeFiles([...(input.files ?? [])]));
  const enc = (s: string) => new TextEncoder().encode(s);
  sampleButton.addEventListener("click", () =>
    void run({ FALL: { name: "FALL.csv", bytes: enc(SAMPLE_FILES.FALL) }, ICD: { name: "ICD.csv", bytes: enc(SAMPLE_FILES.ICD) }, OPS: { name: "OPS.csv", bytes: enc(SAMPLE_FILES.OPS) } }, "Synthetische Beispielfälle"),
  );

  const drop = h(
    "div",
    { class: "drop", id: "drop" },
    input,
    h("label", { for: "files", class: "button" }, "Dateien wählen …"),
    h("span", { class: "drop-hint" }, "oder FALL.csv, ICD.csv und OPS.csv hierher ziehen"),
    chosen,
  );
  drop.addEventListener("dragover", (e) => { e.preventDefault(); drop.classList.add("over"); });
  drop.addEventListener("dragleave", () => drop.classList.remove("over"));
  drop.addEventListener("drop", (e) => {
    e.preventDefault();
    drop.classList.remove("over");
    void takeFiles([...(e.dataTransfer?.files ?? [])]);
  });

  fill(root,
    h("h2", { class: "sr-only" }, "Fall-Prüfer"),
    h("p", { class: "privacy" }, h("strong", {}, "Alles bleibt in Ihrem Browser. "), "Die Dateien werden lokal gelesen und geprüft, nichts wird hochgeladen oder gespeichert. Bitte trotzdem keine echten Patientendaten verwenden: dies ist eine Demo."),
    h("p", {}, "Dateien FALL, ICD und OPS der Datenlieferung nach § 21 KHEntgG (InEK, Fortschreibung vom 29.04.2026): Semikolon, Kopfzeile, UTF-8, je bis 100 MB. Geprüft wird gegen ICD-10-GM und OPS 2026."),
    drop,
    h("p", { class: "sample" }, sampleButton, h("span", { class: "small muted" }, " Synthetische Beispieldateien: ", KINDS.map((k, i) => [i ? ", " : "", h("a", { href: `beispiel/${k}.csv`, download: true }, `${k}.csv`)]))),
    error,
    out,
  );
}
