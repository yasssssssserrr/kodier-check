import { CATALOG_SOURCES, ICD_CREDIT, OPS_CREDIT } from "./attribution.ts";
import { fill, h } from "./dom.ts";
import { RULES } from "./rules.ts";

export function renderAbout(root: HTMLElement): void {
  fill(root, 
    h("h2", { class: "sr-only" }, "Quellen und Grenzen"),
    h("h3", {}, "Was dieses Werkzeug nicht ist"),
    h(
      "ul",
      {},
      h("li", {}, "Kein DRG-Grouper. Die DRG-Zuordnung leistet allein der zertifizierte Grouper; das Werkzeug gruppiert nicht und schätzt keine Erlöse."),
      h("li", {}, "Keine Abrechnungs- oder MD-Prüfung und keine Kodierberatung. Ein Befund heißt „bitte prüfen“, nicht „falsch abgerechnet“."),
      h("li", {}, "Nicht das InEK-Fehlerverfahren. Die Regeln sind aus den BfArM-Metadaten und der InEK-Datensatzbeschreibung abgeleitet, nicht aus dem offiziellen Prüfprogramm."),
      h("li", {}, "Nicht die Referenzfassung. Verbindlich ist das PDF Systematisches Verzeichnis des BfArM. Inklusiva, Exklusiva und Hinweise stammen aus der ClaML-Fassung; Tabellen und Kapiteleinleitungen sind nicht enthalten."),
      h("li", {}, "Nur synthetische Daten. Die Beispielfälle sind erfunden (fiktives IK 999999999)."),
    ),
    h("h3", {}, "Regeln"),
    h("div", { class: "table-scroll" }, h(
      "table",
      { class: "rules" },
      h("thead", {}, h("tr", {}, h("th", { scope: "col" }, "Regel"), h("th", { scope: "col" }, "Bedeutung"), h("th", { scope: "col" }, "Quelle"))),
      h("tbody", {}, RULES.map((r) => h("tr", {}, h("td", {}, h("span", { class: "rule-id" }, r.id)), h("td", {}, r.title, r.heuristic ? h("span", { class: "heur" }, "Heuristik") : null), h("td", {}, r.source)))),
    )),
    h("h3", {}, "Datengrundlage"),
    h("p", {}, CATALOG_SOURCES),
    h("p", {}, "Datensatzformat: InEK, Vereinbarung nach § 21 KHEntgG, Anlage, Fortschreibung vom 29. April 2026, Kapitel 3 (Übermittlungsdateien und -formate)."),
    h("h3", {}, "Quellenangaben ICD-10-GM (nach § 63 UrhG)"),
    h("pre", { class: "credit" }, ICD_CREDIT),
    h("h3", {}, "Quellenangaben OPS (nach § 63 UrhG)"),
    h("pre", { class: "credit" }, OPS_CREDIT),
  );
}
