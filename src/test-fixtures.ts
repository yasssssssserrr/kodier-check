// Small hand-made catalogue in the BfArM metadata layout, so tests do not depend on the 11 MB JSON.
import { buildIcdCatalog, buildOpsCatalog, makeLookup, type Lookup } from "./catalog.ts";
import { buildDataset, type Case, type Dataset } from "./sec21.ts";
import { parseCsv } from "./csv.ts";
import { FALL_HEADER, ICD_HEADER, OPS_HEADER } from "./samples.ts";

// Felder 1-28 of icd10gm2026syst_kodes.txt
function icdRow(level: number, terminal: boolean, code: string, title: string, o: Partial<Record<"usage" | "sex" | "min" | "max" | "ageErr" | "rare" | "content", string>> = {}) {
  const three = code.slice(0, 3);
  return [
    level, terminal ? "T" : "N", "X", "01", three, code, code, code.replace(".", ""), title, title, "", "",
    o.usage ?? "P", o.usage ?? "P", "", "", "", "", "",
    o.sex ?? "9", o.sex ? "K" : "9", o.min ?? "9999", o.max ?? "9999", o.ageErr ?? "9", o.rare ?? "N", o.content ?? "J", "N", "N",
  ].join(";");
}

// Felder 1-15 of ops2026syst_kodes.txt
function opsRow(level: number, terminal: boolean, code: string, o: Partial<Record<"side" | "validity" | "addOn" | "once" | "group", string>> = {}) {
  return [level, terminal ? "T" : "N", "N", code[0], o.group ?? code.slice(0, 4), code.slice(0, 4), code, o.side ?? "N", `Titel ${code}`, "", "", "", o.validity ?? "2", o.addOn ?? "N", o.once ?? "N"].join(";");
}

export const ICD_FIXTURE = [
  icdRow(3, false, "I48", "Vorhofflimmern und Vorhofflattern", { usage: "V" }),
  icdRow(4, true, "I48.3", "Vorhofflattern, typisch"),
  icdRow(5, true, "I10.00", "Benigne essentielle Hypertonie"),
  icdRow(4, true, "G63.2", "Diabetische Polyneuropathie", { usage: "O" }),
  icdRow(5, true, "S71.84", "Weichteilschaden I. Grades", { usage: "Z" }),
  icdRow(3, true, "C61", "Bösartige Neubildung der Prostata", { sex: "M", min: "j030", max: "j124", ageErr: "K" }),
  icdRow(4, true, "A50.3", "Konnatale spätsyphilitische Augenkrankheit", { min: "j002", max: "j124", ageErr: "M" }),
  icdRow(5, true, "P07.12", "Neugeborenes: Geburtsgewicht 1500 bis unter 2500 Gramm", { min: "t000", max: "j001", ageErr: "K" }),
  icdRow(4, true, "P96.1", "Entzugssymptome beim Neugeborenen", { min: "t000", max: "t027", ageErr: "M" }),
  icdRow(4, true, "A00.0", "Cholera", { rare: "J" }),
  icdRow(4, true, "U07.6", "Nicht belegte Schlüsselnummer U07.6", { content: "N" }),
].join("\n");

export const OPS_FIXTURE = [
  opsRow(4, false, "5-820", { group: "5-78" }),
  opsRow(6, true, "5-820.41", { side: "J", group: "5-78" }),
  opsRow(4, true, "3-225"),
  opsRow(4, true, "9-607", { validity: "1" }),
  opsRow(6, true, "5-448.60", { validity: "3" }),
  opsRow(4, true, "1-632", { validity: "0" }),
  opsRow(4, true, "1-63b", { addOn: "J" }),
  opsRow(4, true, "1-773", { once: "J" }),
].join("\n");

export function fixtureLookup(): Lookup {
  return makeLookup(
    buildIcdCatalog({ kapitel: "01;Kapitel 1", gruppen: "A00;A09;01;Gruppe", kodes: ICD_FIXTURE }),
    buildOpsCatalog({ kapitel: "5;Operationen", gruppen: "5;5-78;5-86;Gruppe", dreisteller: "5;5-78;5-82;Dreisteller", kodes: OPS_FIXTURE }),
  );
}

export interface CaseSpec {
  id?: string;
  bereich?: string;
  sex?: string;
  years?: number | "";
  days?: number | "";
  grund?: string;
  icd?: [art: string, code: string, side?: string, secondary?: string, version?: string][];
  ops?: [code: string, side?: string, version?: string][];
}

const pre = (s: CaseSpec) => `999999999;779999000;${s.bereich ?? "DRG"};${s.id ?? "F1"}`;

export function fallLine(s: CaseSpec): string {
  const f: Record<string, string> = {
    IK: "999999999",
    "Entlassender-Standort": "779999000",
    Entgeltbereich: s.bereich ?? "DRG",
    "KH-internes-Kennzeichen": s.id ?? "F1",
    Geschlecht: s.sex ?? "m",
    Aufnahmegrund: s.grund ?? "0101",
    "Alter-in-Tagen-am-Aufnahmetag": String(s.days ?? ""),
    "Alter-in-Jahren-am-Aufnahmetag": String(s.years ?? 50),
  };
  return FALL_HEADER.split(";").map((h) => f[h] ?? "").join(";");
}

/** Builds a dataset from case specs through the real CSV path. */
export function dataset(specs: CaseSpec[], extra: { fall?: string[]; icd?: string[]; ops?: string[] } = {}): Dataset {
  const fall = [FALL_HEADER, ...specs.map(fallLine), ...(extra.fall ?? [])].join("\n");
  const icd = [ICD_HEADER, ...specs.flatMap((s) => (s.icd ?? []).map(([art, code, side = "", sec = "", v = "2026"]) => `${pre(s)};${art};${v};${code};${side};;${sec};;;779999000`)), ...(extra.icd ?? [])].join("\n");
  const ops = [OPS_HEADER, ...specs.flatMap((s) => (s.ops ?? []).map(([code, side = "", v = "2026"]) => `${pre(s)};${v};${code};${side};202603031000;;;;779999000`)), ...(extra.ops ?? [])].join("\n");
  return buildDataset(parseCsv(fall, "FALL"), parseCsv(icd, "ICD"), parseCsv(ops, "OPS"));
}

export const oneCase = (s: CaseSpec): Case => dataset([s]).cases[0]!;
