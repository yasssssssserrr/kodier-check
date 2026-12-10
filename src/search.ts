import { icdKey, opsKey, type IcdEntry, type Lookup, type OpsEntry } from "./catalog.ts";

export type System = "icd" | "ops";
export const MAX_RESULTS = 50;

const looksLikeIcd = (q: string) => /^[A-Za-z]\d/.test(q);
const looksLikeOps = (q: string) => /^[1-9](-|\d|$)/.test(q);

/** Search by code prefix (if the query looks like a code) or by all words in the title. */
export function search(lk: Lookup, system: System, query: string): (IcdEntry | OpsEntry)[] {
  const q = query.trim();
  if (q.length < 2 && !(system === "ops" && /^[1-9]$/.test(q))) return [];
  const codes: (IcdEntry | OpsEntry)[] = system === "icd" ? lk.icdCatalog.codes : lk.opsCatalog.codes;
  const isCode = system === "icd" ? looksLikeIcd(q) : looksLikeOps(q);
  if (isCode) {
    const key = system === "icd" ? icdKey(q) : opsKey(q);
    const norm = system === "icd" ? icdKey : opsKey;
    return codes.filter((e) => norm(e.code).startsWith(key)).slice(0, MAX_RESULTS);
  }
  const words = q.toLowerCase().split(/\s+/);
  const out: (IcdEntry | OpsEntry)[] = [];
  for (const e of codes) {
    const t = e.title.toLowerCase();
    if (words.every((w) => t.includes(w)) && out.push(e) >= MAX_RESULTS) break;
  }
  return out;
}

export interface PathStep {
  label: string;
  title: string;
}

/** Chapter > group > three-character code (> code) for the detail view. */
export function pathOf(lk: Lookup, system: System, e: IcdEntry | OpsEntry): PathStep[] {
  const cat = system === "icd" ? lk.icdCatalog : lk.opsCatalog;
  const steps: PathStep[] = [{ label: `Kapitel ${e.chapter}`, title: cat.chapters[e.chapter] ?? "" }];
  const g = cat.groups.find((x) => x.from === e.group);
  if (g) steps.push({ label: `${g.from}–${g.to}`, title: g.title });
  if (system === "icd") {
    const three = e.code.slice(0, 3);
    const t = lk.icd.get(three);
    if (t && t.code !== e.code) steps.push({ label: t.code, title: t.title });
    if (e.code.length === 6) {
      const four = lk.icd.get(icdKey(e.code.slice(0, 5)));
      if (four) steps.push({ label: four.code, title: four.title });
    }
  } else {
    const o = e as OpsEntry;
    steps.push({ label: o.three, title: lk.opsCatalog.threes[o.three] ?? "" });
    for (const len of [5, 7]) {
      if (o.code.length > len) {
        const parent = lk.ops.get(opsKey(o.code.slice(0, len)));
        if (parent) steps.push({ label: parent.code, title: parent.title });
      }
    }
  }
  return steps;
}
