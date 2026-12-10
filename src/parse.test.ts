import { analyse, findingsCsv } from "./analyse.ts";
import { buildIcdCatalog, claMLDaggers, icdKey, isIcdFormat, isOpsFormat, opsKey } from "./catalog.ts";
import { decode, parseCsv, parseGermanNumber } from "./csv.ts";
import { kindFromName, readDataset } from "./sec21.ts";
import { SAMPLE_FILES } from "./samples.ts";
import { fixtureLookup } from "./test-fixtures.ts";
import { pathOf, search } from "./search.ts";

describe("parseCsv", () => {
  it("reads semicolons, CRLF, quotes and escaped quotes", () => {
    const t = parseCsv('a;b;c\r\n1;"x;y";"say ""hi"""\r\n\r\n2;;\r\n', "T");
    expect(t.header).toEqual(["a", "b", "c"]);
    expect(t.rows.map((r) => r.values)).toEqual([["1", "x;y", 'say "hi"'], ["2", "", ""]]);
    expect(t.rows.map((r) => r.line)).toEqual([2, 4]);
  });
  it("reports rows with the wrong field count and skips them", () => {
    const t = parseCsv("a;b\n1;2\n3\n", "ICD.csv");
    expect(t.rows).toHaveLength(1);
    expect(t.problems[0]).toMatch(/ICD.csv, Zeile 3: 1 statt 2 Feldern/);
  });
  it("fails clearly on an empty file and an open quote", () => {
    expect(() => parseCsv("", "FALL.csv")).toThrow(/leer/);
    expect(() => parseCsv('a\n"open', "FALL.csv")).toThrow(/nicht geschlossen/);
  });
});

describe("decode", () => {
  it("reads UTF-8 with BOM", () => {
    expect(decode(new Uint8Array([0xef, 0xbb, 0xbf, 0x53, 0xc3, 0xa4]))).toEqual({ text: "Sä", encoding: "UTF-8" });
  });
  it("falls back to Windows-1252 for non-UTF-8 bytes (as in InEK's own example files)", () => {
    expect(decode(new Uint8Array([0x53, 0xe4]))).toEqual({ text: "Sä", encoding: "Windows-1252" });
  });
});

describe("parseGermanNumber", () => {
  it.each([["1,88", 1.88], ["1.234,5", 1234.5], ["74", 74], ["", undefined]])("%s", (raw, n) => {
    expect(parseGermanNumber(raw)).toBe(n);
  });
  it("returns NaN for junk", () => {
    expect(parseGermanNumber("abc")).toBeNaN();
  });
});

describe("codes", () => {
  it("normalizes ICD and OPS keys", () => {
    expect(icdKey("e11.40†")).toBe("E1140");
    expect(icdKey("G63.2*")).toBe("G632");
    expect(opsKey("8-98F.0")).toBe("898f0");
    expect(opsKey("8835.20")).toBe(opsKey("8-835.20"));
  });
  it("recognizes formats", () => {
    expect(["A00.0", "S71.84!", "G63.2*", "E11.40†", "C61", "A09.-"].every(isIcdFormat)).toBe(true);
    expect(["1234", "AA0", ""].some(isIcdFormat)).toBe(false);
    expect(["5-820.41", "582041", "8-98f.0", "3-225"].every(isOpsFormat)).toBe(true);
    expect(["xyz", "0-123", "5-8"].some(isOpsFormat)).toBe(false);
  });
});

describe("catalogue", () => {
  it("rejects BfArM rows with too few fields", () => {
    expect(() => buildIcdCatalog({ kapitel: "01;K", gruppen: "A00;A09;01;G", kodes: "3;T;X;01" })).toThrow(/4 statt 28 Feldern/);
  });
  it("reads dagger codes from ClaML Class elements only", () => {
    const xml = '<Class code="A17.0" kind="category" usage="dagger"><Rubric/></Class><Class code="G01" kind="category" usage="aster"/><Reference usage="dagger">X</Reference>';
    expect([...claMLDaggers(xml)]).toEqual(["A17.0"]);
  });
});

describe("search", () => {
  const lk = fixtureLookup();
  it("finds by code prefix and by title words", () => {
    expect(search(lk, "icd", "I48").map((e) => e.code)).toEqual(["I48", "I48.3"]);
    expect(search(lk, "icd", "prostata neubildung").map((e) => e.code)).toEqual(["C61"]);
    expect(search(lk, "ops", "582041").map((e) => e.code)).toEqual(["5-820.41"]);
  });
  it("builds the path for an OPS code", () => {
    const e = lk.ops.get("582041")!;
    expect(pathOf(lk, "ops", e).map((s) => s.label)).toEqual(["Kapitel 5", "5-78–5-86", "5-82", "5-820"]);
  });
});

describe("§ 21 files", () => {
  const enc = (s: string) => new TextEncoder().encode(s);
  it("reads the synthetic samples", () => {
    const ds = readDataset({ FALL: { name: "FALL.csv", bytes: enc(SAMPLE_FILES.FALL) }, ICD: { name: "ICD.csv", bytes: enc(SAMPLE_FILES.ICD) }, OPS: { name: "OPS.csv", bytes: enc(SAMPLE_FILES.OPS) } });
    expect(ds.cases).toHaveLength(16);
    expect(ds.duplicates).toHaveLength(1);
    expect(ds.orphans).toHaveLength(1);
    expect(ds.notices).toEqual([]);
  });
  it("names missing columns", () => {
    const bad = { name: "OPS.csv", bytes: enc("IK;OPS-Kode\n1;2\n") };
    expect(() => readDataset({ FALL: { name: "FALL.csv", bytes: enc(SAMPLE_FILES.FALL) }, ICD: { name: "ICD.csv", bytes: enc(SAMPLE_FILES.ICD) }, OPS: bad })).toThrow(/OPS: Spalte\(n\) fehlen: Entlassender-Standort/);
  });
  it("notes a non-UTF-8 file", () => {
    const latin1 = Uint8Array.from([...SAMPLE_FILES.ICD].map((c) => (c === "ä" ? 0xe4 : c.charCodeAt(0))));
    const ds = readDataset({ FALL: { name: "FALL.csv", bytes: enc(SAMPLE_FILES.FALL) }, ICD: { name: "ICD.csv", bytes: latin1 }, OPS: { name: "OPS.csv", bytes: enc(SAMPLE_FILES.OPS) } });
    expect(ds.notices[0]).toMatch(/ICD.csv: nicht UTF-8/);
    expect(ds.cases.find((c) => c.id === "K1001")?.diagnoses).toHaveLength(2);
  });
  it("guesses the file kind from its name", () => {
    expect(["FALL.csv", "icd_2026.csv", "OPS.txt", "Entgelte.csv"].map(kindFromName)).toEqual(["FALL", "ICD", "OPS", undefined]);
  });
});

describe("analyse and CSV export", () => {
  const enc = (s: string) => new TextEncoder().encode(s);
  const files = () => ({ FALL: { name: "FALL.csv", bytes: enc(SAMPLE_FILES.FALL) }, ICD: { name: "ICD.csv", bytes: enc(SAMPLE_FILES.ICD) }, OPS: { name: "OPS.csv", bytes: enc(SAMPLE_FILES.OPS) } });

  it("reads, checks and counts in one step and reports its steps", () => {
    const steps: string[] = [];
    const r = analyse(files(), fixtureLookup(), "Test", (s) => steps.push(s));
    expect(r.cases).toBe(16);
    expect(r.stats.cases).toBe(16);
    expect(r.findings.length).toBeGreaterThan(0);
    expect(steps).toEqual(["Dateien werden gelesen …", "16 Fälle werden geprüft …"]);
  });

  it("writes semicolon CSV with BOM, quotes and formula guard", () => {
    const csv = findingsCsv([
      { rule: "ICD-FORMAT", severity: "Fehler", caseId: "=HYPERLINK(1)", caseKey: "k", message: 'Kode "X;1" ungültig', file: "ICD", line: 4 },
    ]);
    expect(csv.startsWith("﻿Fall;Schwere;Regel;Befund;Datei;Zeile\r\n")).toBe(true);
    expect(csv).toContain(`'=HYPERLINK(1);Fehler;ICD-FORMAT;"Kode ""X;1"" ungültig";ICD;4\r\n`);
  });
});
