# Rules and their sources

Every check in the Fall-Prüfer cites a source. A check without an official source is marked **Heuristik** in the UI.
The code is in [`src/rules.ts`](../src/rules.ts); each rule has one triggering and one passing unit test in [`src/rules.test.ts`](../src/rules.test.ts).

## Sources

| Short name | Document |
|---|---|
| ICD meta | BfArM, ICD-10-GM 2026 Metadaten TXT (CSV), `icd10gm2026syst_kodes.txt`, field description in `icd10gm2026syst_metadaten_liesmich.txt` (Stand 12.09.2025) |
| ICD ClaML | BfArM, ICD-10-GM 2026 ClaML, `icd10gm2026syst_claml_20250912.xml` (rules use only `usage="dagger"` on `Class` elements; the inclusions, exclusions and notes are shown in the code browser but not used by any rule) |
| OPS meta | BfArM, OPS 2026 Metadaten TXT (CSV), `ops2026syst_kodes.txt`, field description in `ops2026syst_metadaten_liesmich.txt` (Stand 17.10.2025) |
| InEK | InEK, *Vereinbarung nach § 21 KHEntgG, Anlage*, Fortschreibung vom 29. April 2026 (`v21-KHEntgG_A-2026_2026_Endfassung_20260429.pdf`): field notes for Datei Fall, ICD, OPS and chapter 3 *Übermittlungsdateien und -formate* |

The BfArM readme states which metadata violations count as *Muss-Fehler* or *Kann-Fehler*. The app maps Muss-Fehler to **Fehler** and Kann-Fehler to **Warnung**. The BfArM readme also says that the PDF reference edition takes precedence over the metadata whenever they disagree.

## Rules

| Rule | Severity | Source (file, field) | Check |
|---|---|---|---|
| `DAT-DOPPELT` | Fehler | InEK, Datei Fall, *KH-internes Kennzeichen* (primary key) | The same case appears more than once in FALL. Key: IK + Entlassender-Standort + Entgeltbereich + KH-internes-Kennzeichen. |
| `DAT-OHNE-FALL` | Fehler | InEK, Datei ICD/OPS (key fields "siehe Datei Fall") | An ICD or OPS row has no case in FALL with the same four key fields. |
| `FALL-KEINE-DIAGNOSE` | Fehler | InEK, Datei ICD, *Diagnoseart*: "mindestens eine Diagnose" | The case has no ICD row. |
| `FALL-KEINE-HD` | Fehler | InEK, Datei ICD, *Diagnoseart* | No `HD` row for Entgeltbereich DRG, HYB or PSY. Skipped for Aufnahmegrund `04xx` (vorstationär only: "Haupt- und Nebendiagnose nicht definiert"). PIA and AOP are skipped (all diagnoses are `ND` there). |
| `FALL-MEHRERE-HD` | Warnung, **Heuristik** | none verified (DKR D002 not quoted) | More than one *different* HD code. Repeated HD rows with the same code are allowed: InEK requires repeating the HD for each extra Sekundär-Kode. |
| `FALL-HD-NICHT-ERSTE` | Hinweis | InEK, *ICD-Kode*: "Als erste Diagnose **soll** die Hauptdiagnose … übermittelt werden" | The first ICD row of a case is not the HD. A "soll" rule, so only a Hinweis. |
| `VER-ABWEICHEND` | Warnung | InEK, *ICD-Version* / *OPS-Version* | The version is not `2026`. The code in that row is then **not** checked: the app only holds the 2026 catalogues. |
| `ICD-FORMAT` | Fehler | InEK, *ICD-Kode* ("mit Sonderzeichen"); ICD meta fields 6–8 | The code does not look like an ICD-10-GM code (letter, two digits, optional dot and up to two characters, optional †, *, !). |
| `ICD-UNBEKANNT` | Fehler | ICD meta, field 7 | The code is not in ICD-10-GM 2026. |
| `ICD-NICHT-ENDSTELLIG` | Fehler | ICD meta, field 2 (`N` = kein kodierbarer Endpunkt) | The code is not terminal. In 2026, field 14 = `V` (not allowed for coding) marks exactly the same 2,535 codes, so there is no separate rule for it. |
| `ICD-SEKUNDAER-ALS-PRIMAER` | Fehler as HD, Warnung as ND | ICD meta, field 14 (`O` = nur als Sternschlüsselnummer, `Z` = nur als Ausrufezeichenschlüsselnummer); InEK, *Sekundär-Kode* | A star or exclamation code is in the primary field *ICD-Kode* rather than in *Sekundär-Kode*. |
| `ICD-GESCHLECHT` | Warnung | ICD meta, fields 20–21 (sex violations are Kann-Fehler) | Code for M or W against the case's *Geschlecht* `m`/`w`. Values `d` and `x` (InEK) are never flagged. |
| `ICD-ALTER` | from field 24: M → Fehler, K → Warnung | ICD meta, fields 22–24 | Age outside the lower or upper limit. See *Age limits* below. |
| `ICD-SELTEN` | Warnung | ICD meta, field 25 (`J` → "Kann-Fehler auslösen") | The disease is very rare in Central Europe. |
| `ICD-OHNE-INHALT` | Warnung | ICD meta, field 26 (`N` → "Kann-Fehler auslösen") | The code is not assigned to any content. |
| `OPS-FORMAT` | Fehler | InEK, *OPS-Kode*; OPS meta, field 7 | Not an OPS code. Codes with and without separators (`5-820.41`, `582041`) are both accepted: InEK requires § 301 notation "ohne Sonderzeichen", yet InEK's own example uses both forms. |
| `OPS-UNBEKANNT` | Fehler | OPS meta, field 7 | The code is not in OPS 2026. |
| `OPS-NICHT-ENDSTELLIG` | Fehler | OPS meta, field 2 | The code is not terminal. |
| `OPS-SEITE-FEHLT` | Fehler | OPS meta, field 8 (*Seitenangabe erforderlich*); InEK, *Lokalisation* | The code needs a side but *Lokalisation* is empty. |
| `LOK-WERT` | Fehler | InEK, *Lokalisation* / *Lokalisation2* (R, L, B) | A *Lokalisation* value other than R, L or B (any case). |
| `OPS-ENTGELTSYSTEM` | Fehler for value 3 in DRG, otherwise Warnung | OPS meta, field 13 (0 = § 17b, 1 = § 17d, 2 = both, 3 = neither) | DRG case with value 1 or 3; PSY case with value 0 or 3. Only "3 in DRG" is stated verbatim in the readme ("im Geltungsbereich des G-DRG-Systems (§ 17b KHG) nicht zu verwenden"); the other cases are inferred from the list of values, so they are only a Warnung. Other Entgeltbereiche are not checked. |
| `OPS-ZUSATZKODE-ALLEIN` | Warnung | OPS meta, field 14 ("nur zusätzlich zu einem Primärkode") | A case has add-on codes but no non-add-on code. This does **not** check that the add-on belongs to a matching primary code. |
| `OPS-EINMALKODE-MEHRFACH` | Warnung | OPS meta, field 15 ("nur einmal pro stationären Aufenthalt") | The same single-use code appears more than once in a case. |

## Age limits

BfArM fields 22/23 use `tNNN` (completed days of life) and `jNNN` (completed years). InEK sends *Alter in Tagen am Aufnahmetag* only for children under one year, and counts the day of birth as `1`. The two day counts differ by one day, so the app flags only a violation that holds under both readings:

- lower limit `tN`: age in days `< N`.
- upper limit `tN`: age in days − 1 `> N`. With no day value and age ≥ 1 year, the case is past every day limit.
- lower limit `jN`: age in years `< N`.
- upper limit `jN`: age in years `> N`. The readme describes `j001` both as "bis zu 1 vollendeten Lebensjahr" and as "bis Ende des 1. Lebensjahres". The app takes the lenient reading, so it can miss violations at exactly the limit.

## Not implemented, and why

- **InEK Fehlerverfahren / Datenprüfung.** This tool does not reproduce InEK's own test program. None of its rules are quoted from it.
- **DKR rules** (for example "Symptom als Hauptdiagnose", dagger–star pairing). They need the full DKR text and clinical judgement; only `FALL-MEHRERE-HD` is approximated, and it is labelled Heuristik.
- **Dagger marks.** Only the 76 `Class` elements with `usage="dagger"` are flagged in the browser. Daggers that come from modifiers (3 `ModifierClass` elements for E10–E14) or from text fragments are not shown. No rule depends on the dagger flag.
- **OPS date inside the stay**, **IfSG notification**, **mortality and morbidity lists**: the data exists but no rule uses it.
