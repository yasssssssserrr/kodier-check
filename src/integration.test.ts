// Whole § 21 datasets through analyse(), checked against the real ICD-10-GM / OPS 2026 catalogue in public/data.
import { readFileSync } from "node:fs";
import { analyse, type InputFile } from "./analyse.ts";
import { makeLookup } from "./catalog.ts";
import { SAMPLE_CASES, SAMPLE_FILES } from "./samples.ts";
import type { FileKind } from "./sec21.ts";

const lk = makeLookup(JSON.parse(readFileSync("public/data/icd10gm2026.json", "utf8")), JSON.parse(readFileSync("public/data/ops2026.json", "utf8")));
const enc = (s: string) => new TextEncoder().encode(s);
const run = (texts: Partial<Record<FileKind, string>> = {}) => {
  const file = (k: FileKind): InputFile => ({ name: `${k}.csv`, bytes: enc(texts[k] ?? SAMPLE_FILES[k]) });
  return analyse({ FALL: file("FALL"), ICD: file("ICD"), OPS: file("OPS") }, lk, "Test");
};
const brief = (r: ReturnType<typeof run>) => r.findings.map((f) => [f.caseId, f.rule, f.severity, f.file, f.line]);

describe("synthetic sample dataset (16 cases, real 2026 catalogue)", () => {
  const r = run();

  it("gives exactly the findings each case was written for", () => {
    expect(brief(r)).toEqual([
      ["K1012", "DAT-DOPPELT", "Fehler", "FALL", 18],
      ["K1099", "DAT-OHNE-FALL", "Fehler", "ICD", 24],
      ["K1002", "ICD-SEKUNDAER-ALS-PRIMAER", "Fehler", "ICD", 4],
      ["K1003", "ICD-GESCHLECHT", "Warnung", "ICD", 6],
      ["K1003", "LOK-WERT", "Fehler", "ICD", 6],
      ["K1003", "OPS-SEITE-FEHLT", "Fehler", "OPS", 4],
      ["K1004", "ICD-ALTER", "Fehler", "ICD", 7],
      ["K1005", "FALL-KEINE-HD", "Fehler", "FALL", 6],
      ["K1006", "ICD-NICHT-ENDSTELLIG", "Fehler", "ICD", 9],
      ["K1006", "ICD-UNBEKANNT", "Fehler", "ICD", 10],
      ["K1006", "ICD-FORMAT", "Fehler", "ICD", 11],
      ["K1006", "OPS-NICHT-ENDSTELLIG", "Fehler", "OPS", 6],
      ["K1006", "OPS-UNBEKANNT", "Fehler", "OPS", 7],
      ["K1006", "OPS-FORMAT", "Fehler", "OPS", 8],
      ["K1007", "OPS-ENTGELTSYSTEM", "Warnung", "OPS", 10],
      ["K1008", "OPS-ZUSATZKODE-ALLEIN", "Warnung", "OPS", 11],
      ["K1009", "OPS-EINMALKODE-MEHRFACH", "Warnung", "OPS", 13],
      ["K1010", "FALL-HD-NICHT-ERSTE", "Hinweis", "ICD", 16],
      ["K1010", "VER-ABWEICHEND", "Warnung", "ICD", 15],
      ["K1010", "VER-ABWEICHEND", "Warnung", "OPS", 14],
      ["K1011", "ICD-SELTEN", "Warnung", "ICD", 17],
      ["K1011", "ICD-OHNE-INHALT", "Warnung", "ICD", 18],
      ["K1012", "FALL-MEHRERE-HD", "Warnung", "ICD", 20],
      ["K1013", "FALL-KEINE-DIAGNOSE", "Fehler", "FALL", 14],
    ]);
  });

  it("leaves the cases written as clean without findings", () => {
    const clean = SAMPLE_CASES.filter((c) => /unauffällig|erlaubt/.test(c.note)).map((c) => c.id);
    expect(clean).toEqual(["K1001", "K1014", "K1015", "K1016"]);
    for (const id of clean) expect(r.findings.filter((f) => f.caseId === id)).toEqual([]);
  });

  it("counts cases and cases with findings without the orphan row", () => {
    expect(r.cases).toBe(16);
    expect(r.stats.casesWithFindings).toBe(12);
    expect(r.notices).toEqual([]);
  });
});

describe("broken and inconsistent datasets", () => {
  it("skips a row with the wrong field count, says where, and checks the rest unchanged", () => {
    const r = run({ ICD: SAMPLE_FILES.ICD + "999999999;779999000;DRG;K1001\n" });
    expect(r.notices.some((n) => /ICD\.csv, Zeile 25: 4 statt \d+ Feldern/.test(n))).toBe(true);
    expect(r.cases).toBe(16);
    expect(brief(r)).toEqual(brief(run()));
  });

  it("stops with the missing column named", () => {
    expect(() => run({ FALL: SAMPLE_FILES.FALL.replace("Geschlecht", "Geschl") })).toThrow(/FALL: Spalte\(n\) fehlen: Geschlecht/);
  });

  it("stops on an unclosed quote", () => {
    expect(() => run({ OPS: SAMPLE_FILES.OPS + '999999999;"offen\n' })).toThrow();
  });

  it("reports OPS rows that point to no case, and every extra row of a case listed twice", () => {
    const orphan = SAMPLE_FILES.OPS.split("\n")[1]!.replace(/;K\d{4};/, ";K2000;");
    const twice = SAMPLE_FILES.FALL + SAMPLE_FILES.FALL.split("\n")[1] + "\n";
    const rules = run({ OPS: SAMPLE_FILES.OPS + orphan + "\n", FALL: twice }).findings.map((f) => `${f.caseId} ${f.rule} ${f.file}`);
    expect(rules).toContain("K2000 DAT-OHNE-FALL OPS");
    expect(rules.filter((x) => x.endsWith("DAT-DOPPELT FALL")).sort()).toEqual(["K1001 DAT-DOPPELT FALL", "K1012 DAT-DOPPELT FALL"]);
  });
});
