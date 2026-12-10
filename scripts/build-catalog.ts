// Converts the BfArM 2026 metadata files into public/data/*.json.
// Usage: npm run catalog -- <folder with the unzipped BfArM downloads>
// Needs: icd10gm2026syst-meta.zip, icd10gm2026syst-claml.zip, ops2026syst-meta.zip and ops2026syst-claml.zip, unzipped (any layout).
import { readdirSync, readFileSync, statSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { buildIcdCatalog, buildOpsCatalog, claMLDaggers } from "../src/catalog.ts";
import { extractTexts } from "../src/claml.ts";

const root = process.argv[2];
if (!root) {
  console.error("Usage: npm run catalog -- <folder with unzipped BfArM files>");
  process.exit(1);
}

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

const files = walk(root);
function read(name: string | RegExp): string {
  const hit = files.find((f) => (typeof name === "string" ? f.endsWith(name) : name.test(f)));
  if (!hit) throw new Error(`Datei nicht gefunden: ${name}`);
  return readFileSync(hit, "utf8");
}

const icdClaml = read(/icd10gm2026syst_claml_\d+\.xml$/);
const opsClaml = read(/ops2026syst_claml_\d+\.xml$/);
const icd = buildIcdCatalog({
  kapitel: read("icd10gm2026syst_kapitel.txt"),
  gruppen: read("icd10gm2026syst_gruppen.txt"),
  kodes: read("icd10gm2026syst_kodes.txt"),
  daggers: claMLDaggers(icdClaml),
});
const ops = buildOpsCatalog({
  kapitel: read("ops2026syst_kapitel.txt"),
  gruppen: read("ops2026syst_gruppen.txt"),
  dreisteller: read("ops2026syst_dreisteller.txt"),
  kodes: read("ops2026syst_kodes.txt"),
});

mkdirSync("public/data", { recursive: true });
writeFileSync("public/data/icd10gm2026.json", JSON.stringify(icd));
writeFileSync("public/data/ops2026.json", JSON.stringify(ops));
// inclusions, exclusions and notes: loaded by the code browser on the first detail view
writeFileSync("public/data/icd10gm2026-texte.json", JSON.stringify(extractTexts(icdClaml)));
writeFileSync("public/data/ops2026-texte.json", JSON.stringify(extractTexts(opsClaml)));
console.log(
  `ICD-10-GM ${icd.year}: ${icd.codes.length} Kodes (${icd.codes.filter((c) => c.dagger).length} Kreuz), ` +
    `OPS ${ops.year}: ${ops.codes.length} Kodes`,
);
