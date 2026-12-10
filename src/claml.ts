// Inclusions, exclusions and notes from the BfArM ClaML files, for the detail view of the code browser.
// The text is taken as it stands; only the markup is turned into plain text.

export type RubricKind = "inclusion" | "exclusion" | "note" | "coding-hint" | "definition";
export type Rubric = [RubricKind, string];

export interface Texts {
  /** Rubrics of Class elements, by code. Only classes that have any. */
  classes: Record<string, Rubric[]>;
  /** Parent of every Class element (SuperClass). */
  parent: Record<string, string>;
  /** Modifier groups a class uses, in order (ModifiedBy), e.g. E11 → [S04E10_4, S04E10_5]. */
  modifiedBy: Record<string, string[]>;
  /** Rubrics of ModifierClass elements: modifier → modifier code → rubrics. */
  modifiers: Record<string, Record<string, Rubric[]>>;
}

const KINDS = new Set<string>(["inclusion", "exclusion", "note", "coding-hint", "definition"]);

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
const decode = (s: string) =>
  s.replace(/&(#x?[0-9a-fA-F]+|[a-z]+);/g, (m, e: string) =>
    e.startsWith("#x") ? String.fromCodePoint(parseInt(e.slice(2), 16)) : e.startsWith("#") ? String.fromCodePoint(Number(e.slice(1))) : (ENTITIES[e] ?? m),
  );

/** Plain text of a ClaML Label: references in brackets keep their brackets, paragraphs and list items become lines. */
export function labelText(xml: string): string {
  const s = xml
    .replace(/\s+/g, " ") // layout whitespace of the XML carries no meaning
    .replace(/<Table[\s\S]*?<\/Table>/g, "\n[Tabelle: siehe PDF-Referenzfassung]\n")
    // adjacent bracketed references form one bracket: (5-010 ff., 5-011 ff.)
    .replace(/(?:\s*<Reference[^>]*class="in brackets"[^>]*>[\s\S]*?<\/Reference>)+/g, (run) => {
      const refs = [...run.matchAll(/<Reference[^>]*>([\s\S]*?)<\/Reference>/g)].map((m) => m[1]!.trim());
      return ` (${refs.join(", ")})`;
    })
    .replace(/<\/?(Para|ListItem|List)\b[^>]*>/g, "\n")
    .replace(/<[^>]+>/g, " ");
  return decode(s)
    .split("\n")
    .map((l) => l.replace(/[\s ]+/g, " ").replace(/ ([,.:;)])/g, "$1").trim())
    .filter(Boolean)
    .join("\n");
}

function rubricsOf(body: string): Rubric[] {
  const out: Rubric[] = [];
  for (const m of body.matchAll(/<Rubric[^>]*kind="([^"]+)"[^>]*>([\s\S]*?)<\/Rubric>/g)) {
    if (!KINDS.has(m[1]!)) continue;
    const text = labelText(m[2]!);
    if (text) out.push([m[1] as RubricKind, text]);
  }
  return out;
}

export function extractTexts(xml: string): Texts {
  const t: Texts = { classes: {}, parent: {}, modifiedBy: {}, modifiers: {} };
  for (const m of xml.matchAll(/<Class\s[^>]*code="([^"]+)"[^>]*>([\s\S]*?)<\/Class>/g)) {
    const code = m[1]!;
    const body = m[2]!;
    const sup = /<SuperClass code="([^"]+)"/.exec(body)?.[1];
    if (sup) t.parent[code] = sup;
    const mods = [...body.matchAll(/<ModifiedBy[^>]*code="([^"]+)"/g)].map((x) => x[1]!);
    if (mods.length) t.modifiedBy[code] = mods;
    const r = rubricsOf(body);
    if (r.length) t.classes[code] = r;
  }
  for (const m of xml.matchAll(/<ModifierClass\s([^>]*)>([\s\S]*?)<\/ModifierClass>/g)) {
    const code = /code="([^"]+)"/.exec(m[1]!)?.[1];
    const mod = /modifier="([^"]+)"/.exec(m[1]!)?.[1];
    const r = rubricsOf(m[2]!);
    if (code && mod) (t.modifiers[mod] ??= {})[code] = r; // kept when empty, so the code split in textsFor stays right
  }
  return t;
}

export interface TextBlock {
  /** Code the rubrics belong to: the code itself, an ancestor class, or "<class> + <modifier code>". */
  source: string;
  own: boolean;
  rubrics: Rubric[];
}

/** Rubrics that apply to `code`: its own (class or modifiers), then those of its ancestors, nearest first. */
export function textsFor(t: Texts, code: string): TextBlock[] {
  let base = code;
  while (base && !(base in t.parent) && !(base in t.classes)) base = base.slice(0, -1).replace(/\.$/, "");
  if (!base) return [];
  const blocks: TextBlock[] = [];
  const own = t.classes[base];
  if (base === code && own) blocks.push({ source: code, own: true, rubrics: own });
  if (base !== code) {
    let rest = code.slice(base.length);
    for (const mod of t.modifiedBy[base] ?? []) {
      const group = t.modifiers[mod] ?? {};
      const hit = Object.keys(group).filter((c) => rest.startsWith(c)).sort((a, b) => b.length - a.length)[0];
      if (!hit) continue;
      if (group[hit]!.length) blocks.push({ source: `${base} + ${hit}`, own: true, rubrics: group[hit]! });
      rest = rest.slice(hit.length);
    }
    if (own) blocks.push({ source: base, own: false, rubrics: own });
  }
  for (let c = t.parent[base]; c; c = t.parent[c]) {
    const r = t.classes[c];
    if (r) blocks.push({ source: c, own: false, rubrics: r });
  }
  return blocks;
}
