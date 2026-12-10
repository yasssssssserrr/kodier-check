// Takes the README screenshots from a running preview server (npm run build && npx vite preview --port 4173).
import { mkdirSync } from "node:fs";
import { chromium } from "@playwright/test";

const base = process.env.BASE_URL ?? "http://localhost:4173";
mkdirSync("docs/screenshots", { recursive: true });
const browser = await chromium.launch({ channel: process.env.CI ? undefined : "chrome" });
const page = await (await browser.newContext({ viewport: { width: 1280, height: 860 }, deviceScaleFactor: 2 })).newPage();
await page.goto(`${base}/index.html`);

await page.getByLabel("Kode oder Text").fill("E11.4");
await page.getByRole("button", { name: /^E11\.40/ }).click();
await page.screenshot({ path: "docs/screenshots/kode-browser.png" });

await page.getByRole("tab", { name: "Fall-Prüfer" }).click();
await page.getByRole("button", { name: "Beispieldaten prüfen" }).click();
await page.screenshot({ path: "docs/screenshots/fall-pruefer.png" });

await page.getByRole("tab", { name: "Auswertung" }).click();
await page.screenshot({ path: "docs/screenshots/auswertung.png" });
await browser.close();
