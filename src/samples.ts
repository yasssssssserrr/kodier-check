// Synthetic example data in the § 21 KHEntgG layout (InEK, Fortschreibung 29.04.2026, Kapitel 3).
// Written for this project from the field description; no rows are taken from InEK's example files.
// IK 999999999 and site 779999000 are fictitious. Each case is built to show one or more rules.

export const FALL_HEADER =
  "IK;Entlassender-Standort;Entgeltbereich;KH-internes-Kennzeichen;Versicherten-ID;Vertragskennzeichen-64b-Modellvorhaben;IK-der-Krankenkasse;Geburtsjahr;Geburtsmonat;Geschlecht;PLZ;Wohnort;Aufnahmedatum;Aufnahmeanlass;Aufnahmegrund;Fallzusammenführung;Fallzusammenführungsgrund;Aufnahmegewicht;Entlassungsdatum;Entlassungsgrund;Alter-in-Tagen-am-Aufnahmetag;Alter-in-Jahren-am-Aufnahmetag;Patientennummer;Interkurrente-Dialysen;Beatmungsstunden;Behandlungsbeginn-vorstationär;Behandlungstage-vorstationär;Behandlungsende-nachstationär;Behandlungstage-nachstationär;IK-Verlegungs-KH;Belegungstage-in-anderem-Entgeltbereich;Beurlaubungstage-PSY;Kennung-Besonderer-Fall-Modellvorhaben;Verweildauer-Intensiv;LG-Bezug;Leistungsgruppe";
export const ICD_HEADER =
  "IK;Entlassender-Standort;Entgeltbereich;KH-internes-Kennzeichen;Diagnoseart;ICD-Version;ICD-Kode;Lokalisation;Diagnosensicherheit;Sekundär-Kode;Lokalisation2;Diagnosensicherheit2;Standortnummer-Behandlungsort";
export const OPS_HEADER =
  "IK;Entlassender-Standort;Entgeltbereich;KH-internes-Kennzeichen;OPS-Version;OPS-Kode;Lokalisation;OPS-Datum;Belegoperateur;Beleganästhesist;Beleghebamme;Standortnummer-Behandlungsort";

const IK = "999999999";
const SITE = "779999000";

interface SampleCase {
  id: string;
  bereich?: string;
  sex: string;
  years: number;
  days?: number;
  grund?: string;
  icd: [art: string, code: string, side?: string, secondary?: string, version?: string][];
  ops: [code: string, side?: string, version?: string][];
  note: string; // what the case shows (documentation only)
}

export const SAMPLE_CASES: SampleCase[] = [
  { id: "K1001", sex: "w", years: 81, icd: [["HD", "S72.01", "R", "S71.84!"], ["ND", "I10.00"]], ops: [["5-820.41", "R"], ["8-800.c0"]], note: "unauffällig" },
  { id: "K1002", sex: "m", years: 66, icd: [["HD", "G63.2*"], ["ND", "E11.90"]], ops: [], note: "Sternkode als HD" },
  { id: "K1003", sex: "w", years: 59, icd: [["HD", "C61", "X"]], ops: [["5-800.00"]], note: "Geschlecht, Lokalisation, Seite fehlt" },
  { id: "K1004", sex: "m", years: 1, icd: [["HD", "A50.3"]], ops: [], note: "Altersbezug (Muss)" },
  { id: "K1005", sex: "m", years: 44, icd: [["ND", "I10.00"]], ops: [["3-225"]], note: "keine HD" },
  { id: "K1006", sex: "w", years: 37, icd: [["HD", "I48"], ["ND", "K35.99"], ["ND", "1234"]], ops: [["5-820"], ["5-999.99"], ["xyz"]], note: "nicht endstellig, unbekannt, Format" },
  { id: "K1007", sex: "m", years: 52, icd: [["HD", "K35.30"]], ops: [["5-470.11"], ["9-607"]], note: "OPS im DRG-Bereich ungültig" },
  { id: "K1008", sex: "w", years: 63, icd: [["HD", "K21.0"]], ops: [["1-63b"]], note: "nur Zusatzkode" },
  { id: "K1009", sex: "m", years: 77, icd: [["HD", "C61"]], ops: [["1-773"], ["1-773"]], note: "Einmalkode doppelt" },
  { id: "K1010", sex: "w", years: 48, icd: [["ND", "E86", "", "", "2025"], ["HD", "N39.0"]], ops: [["88520", "", "2025"]], note: "Version 2025, HD nicht zuerst" },
  { id: "K1011", sex: "m", years: 29, icd: [["HD", "A00.0"], ["ND", "U07.6"]], ops: [], note: "seltene Krankheit, ohne Inhalt" },
  { id: "K1012", sex: "w", years: 70, icd: [["HD", "J18.9"], ["HD", "A41.9"]], ops: [], note: "zwei verschiedene HD" },
  { id: "K1013", sex: "m", years: 58, icd: [], ops: [], note: "keine Diagnose" },
  { id: "K1014", sex: "w", years: 0, days: 3, grund: "0601", icd: [["HD", "P07.12"]], ops: [], note: "Neugeborenes, unauffällig" },
  { id: "K1015", bereich: "PSY", sex: "d", years: 41, icd: [["HD", "F32.1"]], ops: [["9-607"]], note: "PSY, unauffällig" },
  { id: "K1016", sex: "m", years: 34, grund: "0401", icd: [["ND", "R50.9"]], ops: [], note: "nur vorstationär, ND erlaubt" },
];

const key = (c: SampleCase) => [IK, SITE, c.bereich ?? "DRG", c.id].join(";");

function fallRow(c: SampleCase): string {
  const f: Record<string, string> = {
    IK,
    "Entlassender-Standort": SITE,
    Entgeltbereich: c.bereich ?? "DRG",
    "KH-internes-Kennzeichen": c.id,
    Geschlecht: c.sex,
    Aufnahmedatum: "202603020800",
    Aufnahmeanlass: "E",
    Aufnahmegrund: c.grund ?? "0101",
    Fallzusammenführung: "N",
    Entlassungsdatum: "202603061000",
    Entlassungsgrund: "019",
    "Alter-in-Tagen-am-Aufnahmetag": c.days === undefined ? "" : String(c.days),
    "Alter-in-Jahren-am-Aufnahmetag": String(c.years),
  };
  return FALL_HEADER.split(";").map((h) => f[h] ?? "").join(";");
}

function files(): { FALL: string; ICD: string; OPS: string } {
  const fall = SAMPLE_CASES.map(fallRow);
  // duplicate of K1012 (rule DAT-DOPPELT)
  fall.push(fallRow(SAMPLE_CASES.find((c) => c.id === "K1012")!));
  const icd = SAMPLE_CASES.flatMap((c) =>
    c.icd.map(([art, code, side = "", sec = "", version = "2026"]) => `${key(c)};${art};${version};${code};${side};;${sec};;;${SITE}`),
  );
  // ICD row whose case is missing in FALL (rule DAT-OHNE-FALL)
  icd.push(`${IK};${SITE};DRG;K1099;HD;2026;I10.00;;;;;;${SITE}`);
  const ops = SAMPLE_CASES.flatMap((c) =>
    c.ops.map(([code, side = "", version = "2026"]) => `${key(c)};${version};${code};${side};202603031000;;;;${SITE}`),
  );
  const csv = (header: string, rows: string[]) => [header, ...rows].join("\r\n") + "\r\n";
  return { FALL: csv(FALL_HEADER, fall), ICD: csv(ICD_HEADER, icd), OPS: csv(OPS_HEADER, ops) };
}

export const SAMPLE_FILES = files();
