import { describe, expect, it } from "vitest";
import { extractTexts, labelText, textsFor } from "./claml.ts";

// Shaped like the BfArM ICD-10-GM ClaML (E11 with fourth and fifth digit from modifiers).
const XML = `
<ClaML>
  <Modifier code="S04E10_4"/>
  <ModifierClass code=".4" modifier="S04E10_4">
    <Rubric kind="preferred"><Label>Mit neurologischen Komplikationen</Label></Rubric>
    <Rubric kind="inclusion"><Label>
      <Fragment type="list">Diabetisch:</Fragment>
      <Fragment type="item">Polyneuropathie <Reference class="in brackets" code="G63.2">G63.2</Reference></Fragment>
    </Label></Rubric>
  </ModifierClass>
  <ModifierClass code=".5" modifier="S04E10_4"><Rubric kind="preferred"><Label>Mit Kreislaufkomplikationen</Label></Rubric></ModifierClass>
  <ModifierClass code="0" modifier="S04E10_5"><Rubric kind="preferred"><Label>Nicht entgleist</Label></Rubric></ModifierClass>
  <Class code="E10-E14" kind="block">
    <SuperClass code="IV"/>
    <Rubric kind="exclusion"><Label>Diabetes beim Neugeborenen <Reference class="in brackets">P70.2</Reference></Label></Rubric>
  </Class>
  <Class code="E11" kind="category">
    <SuperClass code="E10-E14"/>
    <ModifiedBy all="true" code="S04E10_4"/>
    <ModifiedBy all="true" code="S04E10_5"/>
    <Rubric kind="preferred"><Label>Diabetes mellitus, Typ 2</Label></Rubric>
    <Rubric kind="note"><Label>Der Zugang ist gesondert zu kodieren <Reference class="in brackets">5-010 ff.</Reference><Reference class="in brackets">5-011 ff.</Reference></Label></Rubric>
  </Class>
</ClaML>`;

describe("ClaML texts", () => {
  const t = extractTexts(XML);

  it("turns labels into plain text with brackets, merged references and decoded entities", () => {
    expect(labelText("A &amp; B&#160;<Reference class=\"in brackets\">X1</Reference> <Reference class=\"in brackets\">X2</Reference>")).toBe("A & B (X1, X2)");
    expect(labelText("<Para>Eins</Para><Para>Zwei</Para>")).toBe("Eins\nZwei");
    expect(labelText("vor <Table><Row/></Table> nach")).toBe("vor\n[Tabelle: siehe PDF-Referenzfassung]\nnach");
  });

  it("keeps inclusions, exclusions and notes, not the preferred title", () => {
    expect(t.classes.E11).toEqual([["note", "Der Zugang ist gesondert zu kodieren (5-010 ff., 5-011 ff.)"]]);
    expect(t.classes["E10-E14"]).toEqual([["exclusion", "Diabetes beim Neugeborenen (P70.2)"]]);
    expect(t.parent.E11).toBe("E10-E14");
    expect(t.modifiedBy.E11).toEqual(["S04E10_4", "S04E10_5"]);
  });

  it("finds the modifier texts for a code built from modifiers, then the ancestors", () => {
    const blocks = textsFor(t, "E11.40");
    expect(blocks.map((b) => [b.source, b.own])).toEqual([
      ["E11 + .4", true],
      ["E11", false],
      ["E10-E14", false],
    ]);
    expect(blocks[0]!.rubrics).toEqual([["inclusion", "Diabetisch: Polyneuropathie (G63.2)"]]);
  });

  it("does not take a sibling modifier's text and returns nothing for an unknown code", () => {
    expect(textsFor(t, "E11.50").map((b) => b.source)).toEqual(["E11", "E10-E14"]);
    expect(textsFor(t, "Z99.9")).toEqual([]);
  });

  it("shows a class's own texts as own", () => {
    expect(textsFor(t, "E11")[0]).toMatchObject({ source: "E11", own: true });
  });
});
