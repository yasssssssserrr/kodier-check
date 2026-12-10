import { expect, test } from "@playwright/test";

const SAMPLE = ["FALL", "ICD", "OPS"].map((k) => `public/beispiel/${k}.csv`);

test.beforeEach(async ({ page }) => {
  await page.goto("/index.html");
  await expect(page.getByLabel("Kode oder Text")).toBeVisible();
});

test("search an ICD code and see path, flags and the star explanation", async ({ page }) => {
  await page.getByLabel("Kode oder Text").fill("G63.2");
  await page.getByRole("button", { name: /G63\.2 Diabetische Polyneuropathie/ }).click();
  const detail = page.locator("#detail");
  await expect(detail).toContainText("Kapitel 06");
  await expect(detail).toContainText("nur als Sternschlüsselnummer");
  await expect(detail).toContainText("Stern (*): Manifestations-Kode");
});

test("search OPS and see the side requirement", async ({ page }) => {
  await page.getByLabel("OPS 2026").check();
  await page.getByLabel("Kode oder Text").fill("5-820.41");
  await page.getByRole("button", { name: /^5-820\.41/ }).click();
  await expect(page.locator("#detail")).toContainText("erforderlich (R, L oder B)");
});

test("load the three CSV files and see findings with rule, severity and source", async ({ page }) => {
  await page.getByRole("tab", { name: "Fall-Prüfer" }).click();
  await page.getByLabel("FALL.csv, ICD.csv und OPS.csv auswählen").setInputFiles(SAMPLE);
  await expect(page.locator("#check-summary")).toContainText("16 Fälle, 24 Befunde");
  const row = page.getByRole("row").filter({ hasText: "K1002" });
  await expect(row).toContainText("ICD-SEKUNDAER-ALS-PRIMAER");
  await expect(row).toContainText("Fehler");
  await row.getByText("Quelle").click();
  await expect(row).toContainText("icd10gm2026syst_kodes.txt, Feld 14");
  await page.getByLabel("Schwere filtern").selectOption("Hinweis");
  await expect(page.locator("table.findings tbody tr")).toHaveCount(1);
});

test("a missing file is reported clearly", async ({ page }) => {
  await page.getByRole("tab", { name: "Fall-Prüfer" }).click();
  await page.getByLabel("FALL.csv, ICD.csv und OPS.csv auswählen").setInputFiles(SAMPLE.slice(0, 2));
  await expect(page.getByRole("alert")).toContainText("Es fehlen Dateien: OPS.csv");
});

test("sample data feeds the dashboard; tabs work with the keyboard", async ({ page }) => {
  await page.getByRole("tab", { name: "Fall-Prüfer" }).click();
  await page.getByRole("button", { name: "Beispieldaten prüfen" }).click();
  await expect(page.locator("#check-summary")).toContainText("16 Fälle");
  await page.getByRole("tab", { name: "Fall-Prüfer" }).press("ArrowRight");
  await expect(page.getByRole("tab", { name: "Auswertung" })).toHaveAttribute("aria-selected", "true");
  const stats = page.getByRole("tabpanel", { name: "Auswertung" });
  await expect(stats).toContainText("Fälle mit Befund");
  await expect(stats).toContainText("Häufigste Hauptdiagnosen");
});
