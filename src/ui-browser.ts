import type { IcdEntry, Lookup, OpsEntry } from "./catalog.ts";
import { fill, h } from "./dom.ts";
import { MAX_RESULTS, pathOf, search, type System } from "./search.ts";

const USAGE: Record<IcdEntry["usage301"], string> = {
  P: "zur Primärverschlüsselung zugelassen",
  O: "nur als Sternschlüsselnummer (*) zugelassen",
  Z: "nur als Ausrufezeichenschlüsselnummer (!) zugelassen",
  V: "nicht zur Verschlüsselung zugelassen",
};
const VALIDITY: Record<OpsEntry["validity"], string> = {
  "0": "gültig nach § 17b KHG (DRG)",
  "1": "gültig nach § 17d KHG (PEPP)",
  "2": "gültig nach § 17b und § 17d KHG",
  "3": "nicht gültig nach § 17b und § 17d KHG",
};

export function ageText(limit: string): string {
  const n = Number(limit.slice(1));
  return limit.startsWith("t") ? `${n} ${n === 1 ? "Lebenstag" : "Lebenstage"}` : `${n} ${n === 1 ? "Lebensjahr" : "Lebensjahre"}`;
}

function icdFacts(e: IcdEntry): [string, string][] {
  const f: [string, string][] = [
    ["Endstellig", e.terminal ? "ja (kodierbar)" : "nein, nur Überbegriff"],
    ["Verwendung § 301", USAGE[e.usage301]],
  ];
  if (e.sex) f.push(["Geschlechtsbezug", `${e.sex === "M" ? "männlich" : "weiblich"} (Kann-Fehler)`]);
  if (e.ageMin || e.ageMax) {
    const range = [e.ageMin && `ab ${ageText(e.ageMin)}`, e.ageMax && `bis ${ageText(e.ageMax)}`].filter(Boolean).join(", ");
    f.push(["Altersbezug", `${range} (${e.ageError === "M" ? "Muss-Fehler" : "Kann-Fehler"})`]);
  }
  if (e.rare) f.push(["Seltenheit", "in Mitteleuropa sehr selten (Kann-Fehler)"]);
  if (e.noContent) f.push(["Inhalt", "Schlüsselnummer ohne Inhalt (Kann-Fehler)"]);
  if (e.ifsg) f.push(["IfSG", "Hinweis auf Arzt-Meldepflicht nach Infektionsschutzgesetz"]);
  return f;
}

function opsFacts(e: OpsEntry): [string, string][] {
  const f: [string, string][] = [
    ["Endstellig", e.terminal ? "ja (kodierbar)" : "nein, nur Überbegriff"],
    ["Seitenangabe", e.side ? "erforderlich (R, L oder B)" : "nicht erforderlich"],
    ["Entgeltsystem", VALIDITY[e.validity]],
  ];
  if (e.addOn) f.push(["Zusatzkode", "nur zusätzlich zu einem Primärkode"]);
  if (e.once) f.push(["Einmalkode", "nur einmal pro stationärem Aufenthalt"]);
  return f;
}

function markNotes(e: IcdEntry): HTMLElement | null {
  const notes: string[] = [];
  if (e.dagger) notes.push("Kreuz (†): Ätiologie-Kode. Er beschreibt die Grunderkrankung und kann mit einem Stern-Kode für die Manifestation kombiniert werden.");
  if (e.usage301 === "O") notes.push("Stern (*): Manifestations-Kode. Er wird nur zusammen mit dem Kode der Grunderkrankung (meist Kreuz-Kode) angegeben, im § 21-Datensatz im Feld „Sekundär-Kode“, nie als Hauptdiagnose.");
  if (e.usage301 === "Z") notes.push("Ausrufezeichen (!): Zusatzkode. Er ergänzt einen anderen Kode um weitere Information und steht im Feld „Sekundär-Kode“, nie allein und nie als Hauptdiagnose.");
  return notes.length ? h("div", { class: "notes" }, notes.map((n) => h("p", {}, n))) : null;
}

export function renderBrowser(root: HTMLElement, lk: Lookup): void {
  let system: System = "icd";
  const input = h("input", { id: "q", type: "search", autocomplete: "off", placeholder: "z. B. I48 oder Vorhofflimmern", "aria-describedby": "q-hint" });
  const results = h("ul", { class: "results", id: "results", "aria-label": "Treffer" });
  const detail = h("div", { class: "detail", id: "detail", "aria-live": "polite" });
  const count = h("p", { class: "muted", id: "q-count", "aria-live": "polite" });

  const show = (e: IcdEntry | OpsEntry) => {
    const facts = system === "icd" ? icdFacts(e as IcdEntry) : opsFacts(e as OpsEntry);
    fill(detail, 
      h("h3", {}, h("span", { class: "code" }, e.code + ((e as IcdEntry).dagger ? "†" : (e as IcdEntry).usage301 === "O" ? "*" : (e as IcdEntry).usage301 === "Z" ? "!" : "")), " ", e.title),
      h("ol", { class: "path", "aria-label": "Einordnung" }, pathOf(lk, system, e).map((s) => h("li", {}, h("strong", {}, s.label), " ", s.title))),
      h("dl", { class: "facts" }, facts.map(([k, v]) => [h("dt", {}, k), h("dd", {}, v)])),
      system === "icd" ? markNotes(e as IcdEntry) : null,
      h("p", { class: "muted small" }, `Quelle: BfArM, ${system === "icd" ? "icd10gm2026syst_kodes.txt" : "ops2026syst_kodes.txt"} (Metadaten 2026). Verbindlich ist die PDF-Referenzfassung.`),
    );
  };

  const run = () => {
    const hits = search(lk, system, input.value);
    fill(results, 
      ...hits.map((e) =>
        h("li", {}, h("button", { type: "button", class: "hit", onclick: () => show(e) }, h("span", { class: "code" }, e.code), " ", e.title)),
      ),
    );
    count.textContent = input.value.trim().length < 2 ? "" : hits.length === MAX_RESULTS ? `Erste ${MAX_RESULTS} Treffer` : `${hits.length} Treffer`;
  };
  input.addEventListener("input", run);

  const radio = (value: System, label: string) =>
    h("label", { class: "radio" }, h("input", { type: "radio", name: "system", value, checked: value === system, onchange: () => { system = value; fill(detail); run(); } }), label);

  fill(root, 
    h("h2", {}, "Kode-Browser"),
    h("fieldset", { class: "systems" }, h("legend", {}, "Klassifikation"), radio("icd", "ICD-10-GM 2026"), radio("ops", "OPS 2026")),
    h("label", { for: "q" }, "Kode oder Text"),
    input,
    h("p", { id: "q-hint", class: "muted small" }, "Kode-Anfang (z. B. „E11.9“, „5-820“) oder Wörter aus dem Titel."),
    count,
    h("div", { class: "split" }, results, detail),
  );
}
