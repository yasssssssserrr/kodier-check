import type { Finding } from "./rules.ts";
import type { Dataset } from "./sec21.ts";

export interface Stats {
  cases: number;
  meanSecondaryDiagnoses: number; // ND rows plus secondary codes per case
  meanProcedures: number;
  topDiagnoses: [string, number][]; // HD codes
  topProcedures: [string, number][];
  findingsByRule: [string, number][];
  casesWithFindings: number;
}

function top(counts: Map<string, number>, n = 10): [string, number][] {
  return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, n);
}

const inc = (m: Map<string, number>, k: string) => m.set(k, (m.get(k) ?? 0) + 1);

// orphan ICD/OPS rows have findings but no case, so only keys of real cases count
function countCasesWithFindings(ds: Dataset, findings: Finding[]): number {
  const caseKeys = new Set(ds.cases.map((c) => c.key));
  return new Set(findings.map((f) => f.caseKey).filter((k) => caseKeys.has(k))).size;
}

export function computeStats(ds: Dataset, findings: Finding[]): Stats {
  const hd = new Map<string, number>();
  const ops = new Map<string, number>();
  const rules = new Map<string, number>();
  let secondary = 0;
  let procedures = 0;
  for (const c of ds.cases) {
    for (const d of c.diagnoses) {
      if (d.art === "HD") inc(hd, d.code);
      else secondary++;
      if (d.secondary) secondary++;
    }
    for (const p of c.procedures) inc(ops, p.code);
    procedures += c.procedures.length;
  }
  for (const f of findings) inc(rules, f.rule);
  const n = ds.cases.length;
  return {
    cases: n,
    meanSecondaryDiagnoses: n ? secondary / n : 0,
    meanProcedures: n ? procedures / n : 0,
    topDiagnoses: top(hd),
    topProcedures: top(ops),
    findingsByRule: top(rules, 100),
    casesWithFindings: countCasesWithFindings(ds, findings),
  };
}
