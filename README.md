# Kodier-Check

A static web app for German hospital coding data. It looks up ICD-10-GM and OPS codes with their official metadata, and checks § 21 KHEntgG case files (FALL, ICD, OPS) for plausibility. Everything runs in the browser; no file leaves the computer. The interface is in German, because it is meant for Medizincontrolling.

**Live demo:** https://yasssssssserrr.github.io/kodier-check/ (synthetic example data built in)

| Kode-Browser | Fall-Prüfer | Auswertung |
|---|---|---|
| ![Code browser with E11.40](docs/screenshots/kode-browser.png) | ![Findings for the synthetic cases](docs/screenshots/fall-pruefer.png) | ![Dashboard](docs/screenshots/auswertung.png) |

## What it does

- **Kode-Browser.** Search ICD-10-GM 2026 or OPS 2026 by code prefix (`E11.4`, `5-820`, `582041`) or by words from the title. Each code shows its place in the classification (chapter, group, three-character code, parent), its BfArM metadata flags (terminal, § 301 use, sex and age limits with Muss/Kann error type, rare disease, IfSG, OPS side requirement, § 17b/§ 17d validity, add-on and single-use codes), and a short explanation of dagger (†), star (*) and exclamation (!) codes where they apply.
- **Fall-Prüfer.** Load `FALL.csv`, `ICD.csv` and `OPS.csv` in the § 21 layout, or use the built-in synthetic cases. You get findings per case with rule id, severity (Fehler, Warnung, Hinweis), explanation, file and line, and the source. 23 rules; see below.
- **Auswertung.** Number of cases, mean secondary diagnoses and procedures per case, most frequent main diagnoses and procedures, findings per rule.

## How rules are sourced

Rules come only from columns that exist in the official files, and each one cites file and field. The full table is in [docs/RULES.md](docs/RULES.md).

- **BfArM metadata 2026** (`icd10gm2026syst_kodes.txt`, `ops2026syst_kodes.txt`): code exists, terminal, star/exclamation code in the primary field, sex and age limits (Muss-/Kann-Fehler as defined in the BfArM readme), rare disease, code without content, OPS side requirement, § 17b/§ 17d validity, add-on code without a primary code, single-use code used twice.
- **InEK data description** (Vereinbarung nach § 21 KHEntgG, Anlage, Fortschreibung vom 29.04.2026): file layout, the case key across files, missing diagnosis or main diagnosis, main diagnosis not first ("soll"), catalogue version, Lokalisation values.
- One rule has no verified official source: "more than one different main diagnosis". It is labelled **Heuristik** in the UI.

The catalogue JSON in `public/data/` is generated from the BfArM downloads by `npm run catalog -- <folder>`. Titles are copied verbatim; nothing is rephrased.

## Quick start

```powershell
npm install
npm run dev        # http://localhost:5173
npm test           # Vitest: parser, catalogue, search, one triggering and one passing test per rule
npm run build
npm run test:e2e   # Playwright (first: npx playwright install chromium)
```

`npm run samples` rewrites the synthetic files in `public/beispiel/`. `npm run catalog -- <folder>` rebuilds the catalogue from the unzipped BfArM files `icd10gm2026syst-meta.zip`, `icd10gm2026syst-claml.zip` and `ops2026syst-meta.zip`.

## Limits

- **No DRG grouping.** DRG assignment is the job of the certified grouper. This tool does not group, estimate revenue or replace it.
- **No billing or audit claims.** A finding means "please check". It is not a statement about a bill or a Medizinischer Dienst (MD) review, and it is not coding advice.
- **Not the InEK Fehlerverfahren.** The rules are derived from the BfArM metadata and the InEK data description, not from InEK's own test program. The Deutsche Kodierrichtlinien are not implemented, apart from the one heuristic above.
- **One year only.** Codes are checked against ICD-10-GM 2026 and OPS 2026, the catalogues for data year 2026. Rows with another version get a warning and are not checked. OPS 2027 has been published; ICD-10-GM 2027 and OPS 2027 are not included.
- **Metadata, not the reference edition.** According to BfArM, the PDF Systematisches Verzeichnis takes precedence over the metadata. Inclusions, exclusions and notes are not part of the metadata and are not shown.
- **Synthetic data only.** The built-in cases are invented (fictitious IK 999999999) and written from the InEK field description. InEK's example files are not used. Do not load real patient data into a public demo, even though nothing is uploaded.
- **Only FALL, ICD and OPS** are read. The other § 21 files (FAB, Entgelte, …) and fields not needed by a rule are ignored.
- **Large files** are read whole into memory (limit 300 MB per file) and checked in one pass. Findings are shown 300 at a time.

## Sources and licence

- **Code:** MIT, Yasser Ibourk.
- **ICD-10-GM and OPS 2026:** official works of the Bundesinstitut für Arzneimittel und Medizinprodukte (BfArM), used and passed on under the BfArM Downloadbedingungen (Stand 01.08.2025). They are not covered by the MIT licence. Source statements under § 63 UrhG:

  > ICD-10-GM: Herausgegeben vom Bundesinstitut für Arzneimittel und Medizinprodukte (BfArM) im Auftrag des Bundesministeriums für Gesundheit (BMG). Die Erstellung bzw. der Druck erfolgt unter Verwendung der maschinenlesbaren Fassung des Bundesinstituts für Arzneimittel und Medizinprodukte (BfArM). The edition is based on the ICD-10 of the WHO (© WHO 1992) and on ICD-10-AM, First Edition (© Commonwealth of Australia 1998).
  >
  > OPS: Herausgegeben vom Bundesinstitut für Arzneimittel und Medizinprodukte (BfArM) im Auftrag des Bundesministeriums für Gesundheit (BMG). Die Erstellung bzw. der Druck erfolgt unter Verwendung der maschinenlesbaren Fassung des Bundesinstituts für Arzneimittel und Medizinprodukte (BfArM).

  The full German source statements are shown in the app under "Quellen und Grenzen".
- **Data layout:** InEK GmbH, Vereinbarung nach § 21 KHEntgG, Anlage, Fortschreibung vom 29. April 2026.

## Stack

TypeScript, Vite, Vitest, Playwright, plain DOM (no framework). CI runs unit tests, build and Playwright; a second workflow deploys `dist/` to GitHub Pages.
