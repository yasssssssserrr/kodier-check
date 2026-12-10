import { ageViolation, checkDataset, RULES } from "./rules.ts";
import { dataset, fallLine, fixtureLookup, type CaseSpec } from "./test-fixtures.ts";

const lk = fixtureLookup();
const ruleIds = (specs: CaseSpec[], extra?: Parameters<typeof dataset>[1]) => checkDataset(dataset(specs, extra), lk).map((f) => f.rule);
const clean: CaseSpec = { icd: [["HD", "I48.3"], ["ND", "I10.00"]], ops: [["5-820.41", "R"], ["3-225"]] };

// [rule, triggering case(s), passing case(s)]
const cases: [string, () => string[], () => string[]][] = [
  ["DAT-DOPPELT", () => ruleIds([clean], { fall: [fallLine({})] }), () => ruleIds([clean])],
  ["DAT-OHNE-FALL", () => ruleIds([clean], { icd: ["999999999;779999000;DRG;F9;HD;2026;I48.3;;;;;;779999000"] }), () => ruleIds([clean])],
  ["FALL-KEINE-DIAGNOSE", () => ruleIds([{ icd: [] }]), () => ruleIds([clean])],
  ["FALL-KEINE-HD", () => ruleIds([{ icd: [["ND", "I10.00"]] }]), () => ruleIds([{ grund: "0401", icd: [["ND", "I10.00"]] }, { id: "F2", bereich: "PIA", icd: [["ND", "I10.00"]] }])],
  ["FALL-MEHRERE-HD", () => ruleIds([{ icd: [["HD", "I48.3"], ["HD", "I10.00"]] }]), () => ruleIds([{ icd: [["HD", "I48.3", "", "S71.84!"], ["HD", "I48.3", "", "G63.2*"]] }])],
  ["FALL-HD-NICHT-ERSTE", () => ruleIds([{ icd: [["ND", "I10.00"], ["HD", "I48.3"]] }]), () => ruleIds([clean])],
  ["VER-ABWEICHEND", () => ruleIds([{ icd: [["HD", "I48.3", "", "", "2025"]], ops: [["3-225", "", "2025"]] }]), () => ruleIds([clean])],
  ["ICD-FORMAT", () => ruleIds([{ icd: [["HD", "I48.3"], ["ND", "1234"]] }]), () => ruleIds([{ icd: [["HD", "i48.3"], ["ND", "I10.00"]] }])],
  ["ICD-UNBEKANNT", () => ruleIds([{ icd: [["HD", "I48.9"]] }]), () => ruleIds([clean])],
  ["ICD-NICHT-ENDSTELLIG", () => ruleIds([{ icd: [["HD", "I48"]] }]), () => ruleIds([clean])],
  ["ICD-SEKUNDAER-ALS-PRIMAER", () => ruleIds([{ icd: [["HD", "G63.2*"]] }]), () => ruleIds([{ icd: [["HD", "I48.3", "", "G63.2*"]] }])],
  ["ICD-GESCHLECHT", () => ruleIds([{ sex: "w", icd: [["HD", "C61"]] }]), () => ruleIds([{ sex: "m", icd: [["HD", "C61"]] }, { id: "F2", sex: "d", icd: [["HD", "C61"]] }])],
  ["ICD-ALTER", () => ruleIds([{ years: 1, icd: [["HD", "A50.3"]] }]), () => ruleIds([{ years: 2, icd: [["HD", "A50.3"]] }])],
  ["ICD-SELTEN", () => ruleIds([{ icd: [["HD", "A00.0"]] }]), () => ruleIds([clean])],
  ["ICD-OHNE-INHALT", () => ruleIds([{ icd: [["HD", "U07.6"]] }]), () => ruleIds([clean])],
  ["OPS-FORMAT", () => ruleIds([{ ...clean, ops: [["xyz"]] }]), () => ruleIds([{ ...clean, ops: [["582041", "L"]] }])],
  ["OPS-UNBEKANNT", () => ruleIds([{ ...clean, ops: [["5-999.99"]] }]), () => ruleIds([clean])],
  ["OPS-NICHT-ENDSTELLIG", () => ruleIds([{ ...clean, ops: [["5-820"]] }]), () => ruleIds([clean])],
  ["OPS-SEITE-FEHLT", () => ruleIds([{ ...clean, ops: [["5-820.41"]] }]), () => ruleIds([{ ...clean, ops: [["5-820.41", "B"]] }])],
  ["LOK-WERT", () => ruleIds([{ ...clean, ops: [["5-820.41", "X"]] }]), () => ruleIds([{ ...clean, ops: [["5-820.41", "r"]] }])],
  ["OPS-ENTGELTSYSTEM", () => ruleIds([{ ...clean, ops: [["9-607"]] }]), () => ruleIds([{ bereich: "PSY", ...clean, ops: [["9-607"]] }])],
  ["OPS-ZUSATZKODE-ALLEIN", () => ruleIds([{ ...clean, ops: [["1-63b"]] }]), () => ruleIds([{ ...clean, ops: [["3-225"], ["1-63b"]] }])],
  ["OPS-EINMALKODE-MEHRFACH", () => ruleIds([{ ...clean, ops: [["1-773"], ["1-773"]] }]), () => ruleIds([{ ...clean, ops: [["1-773"]] }])],
];

describe("every rule has a triggering and a passing test", () => {
  it("covers all rules", () => {
    expect(cases.map((c) => c[0]).sort()).toEqual(RULES.map((r) => r.id).sort());
  });
  it.each(cases)("%s", (rule, trigger, pass) => {
    expect(trigger()).toContain(rule);
    expect(pass()).not.toContain(rule);
  });
});

describe("details", () => {
  it("reports nothing for a clean case", () => {
    expect(ruleIds([clean])).toEqual([]);
  });

  it("OPS-ENTGELTSYSTEM: Fehler only for value 3 in DRG (verbatim), Warnung for inferred cases", () => {
    const f = checkDataset(dataset([{ ...clean, ops: [["5-448.60"]] }, { id: "F2", ...clean, ops: [["9-607"]] }, { id: "F3", bereich: "PSY", ...clean, ops: [["1-632"]] }]), lk);
    expect(f.filter((x) => x.rule === "OPS-ENTGELTSYSTEM").map((x) => [x.caseId, x.severity])).toEqual([["F1", "Fehler"], ["F2", "Warnung"], ["F3", "Warnung"]]);
  });

  it("uses severity from Feld 24: Muss -> Fehler, Kann -> Warnung", () => {
    const f = checkDataset(dataset([{ years: 1, icd: [["HD", "A50.3"]] }, { id: "F2", years: 20, sex: "m", icd: [["HD", "C61"]] }]), lk);
    expect(f.find((x) => x.caseId === "F1")?.severity).toBe("Fehler");
    expect(f.find((x) => x.caseId === "F2")?.severity).toBe("Warnung");
  });

  it("star code as ND in the primary field is a warning, as HD an error", () => {
    const f = checkDataset(dataset([{ icd: [["HD", "I48.3"], ["ND", "G63.2*"]] }, { id: "F2", icd: [["HD", "G63.2*"]] }]), lk);
    expect(f.filter((x) => x.rule === "ICD-SEKUNDAER-ALS-PRIMAER").map((x) => x.severity)).toEqual(["Warnung", "Fehler"]);
  });

  it("joins ICD rows on the full key, not on the case id alone", () => {
    expect(ruleIds([clean], { icd: ["999999999;779999000;PSY;F1;HD;2026;I48.3;;;;;;779999000"] })).toEqual(["DAT-OHNE-FALL"]);
  });

  it("accepts OPS codes without separators as in § 301 data", () => {
    expect(ruleIds([{ ...clean, ops: [["582041", "R"], ["3225"]] }])).toEqual([]);
  });
});

describe("ageViolation", () => {
  const e = (min?: string, max?: string) => ({ code: "X", level: 4, terminal: true, chapter: "", group: "", title: "", usage301: "P" as const, ageMin: min, ageMax: max });
  it("day limits use age in days; no day value with age >= 1 year is older than any day limit", () => {
    expect(ageViolation(e(undefined, "t027"), 0, 10)).toBeUndefined();
    expect(ageViolation(e(undefined, "t027"), 0, 40)).toMatch(/über 27 Lebenstagen/);
    expect(ageViolation(e(undefined, "t027"), 2, undefined)).toMatch(/über 27/);
    expect(ageViolation(e("t028"), 0, 5)).toMatch(/unter 28/);
  });
  it("only flags when both readings of the day count agree (InEK counts the day of birth as 1)", () => {
    expect(ageViolation(e(undefined, "t027"), 0, 28)).toBeUndefined();
    expect(ageViolation(e(undefined, "t027"), 0, 29)).toBeDefined();
  });
  it("year limits", () => {
    expect(ageViolation(e("j030", "j124"), 29)).toMatch(/unter 30/);
    expect(ageViolation(e("j030", "j124"), 30)).toBeUndefined();
    expect(ageViolation(e(undefined, "j001"), 1)).toBeUndefined();
    expect(ageViolation(e(undefined, "j001"), 2)).toMatch(/über 1 Jahren/);
  });
});
