// One check run: read the three files, apply the rules, count. Runs in the Web Worker (check-worker.ts);
// kept free of DOM code so the unit tests can call it directly.
import type { Lookup } from "./catalog.ts";
import { checkDataset, type Finding } from "./rules.ts";
import { readDataset, type FileKind } from "./sec21.ts";
import { computeStats, type Stats } from "./stats.ts";

export interface InputFile {
  name: string;
  bytes: Uint8Array;
}

export interface Result {
  source: string;
  cases: number;
  notices: string[];
  findings: Finding[];
  stats: Stats;
}

export function analyse(files: Record<FileKind, InputFile>, lk: Lookup, source: string, progress: (step: string) => void = () => {}): Result {
  progress("Dateien werden gelesen …");
  const ds = readDataset(files);
  progress(`${ds.cases.length.toLocaleString("de-DE")} Fälle werden geprüft …`);
  const findings = checkDataset(ds, lk);
  return { source, cases: ds.cases.length, notices: ds.notices, findings, stats: computeStats(ds, findings) };
}

// a cell starting with = + @ would run as a formula in a spreadsheet; the apostrophe keeps it text
const cell = (v: string | number | undefined) => {
  const s = String(v ?? "");
  const safe = /^[=+@\t\r]/.test(s) ? `'${s}` : s;
  return /[";\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

/** Findings as CSV for a spreadsheet: semicolon, UTF-8 with BOM (so Excel shows umlauts). */
export function findingsCsv(findings: Finding[]): string {
  const rows = [["Fall", "Schwere", "Regel", "Befund", "Datei", "Zeile"]];
  for (const f of findings) rows.push([f.caseId, f.severity, f.rule, f.message, f.file ?? "", f.line === undefined ? "" : String(f.line)]);
  return "﻿" + rows.map((r) => r.map(cell).join(";")).join("\r\n") + "\r\n";
}
