// Writes the synthetic example files to public/beispiel/ (downloadable in the app, used by the e2e tests).
import { mkdirSync, writeFileSync } from "node:fs";
import { SAMPLE_FILES } from "../src/samples.ts";

mkdirSync("public/beispiel", { recursive: true });
for (const [kind, text] of Object.entries(SAMPLE_FILES)) writeFileSync(`public/beispiel/${kind}.csv`, text);
console.log("public/beispiel/{FALL,ICD,OPS}.csv geschrieben");
