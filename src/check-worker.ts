// Web Worker: parses and checks off the main thread, so the page stays usable with large files.
import { analyse, type InputFile, type Result } from "./analyse.ts";
import { makeLookup, type IcdCatalog, type Lookup, type OpsCatalog } from "./catalog.ts";
import type { FileKind } from "./sec21.ts";

export interface CheckRequest {
  files: Record<FileKind, InputFile>;
  source: string;
  /** Absolute URL of the folder with icd10gm2026.json and ops2026.json. */
  dataUrl: string;
}

export type CheckMessage = { type: "progress"; text: string } | { type: "result"; result: Result } | { type: "error"; message: string };

const post = (m: CheckMessage) => (self as unknown as Worker).postMessage(m);

async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return (await res.json()) as T;
}

let lookup: Promise<Lookup> | undefined;

self.onmessage = async (e: MessageEvent<CheckRequest>) => {
  const { files, source, dataUrl } = e.data;
  try {
    // the worker has its own copy of the catalogues (the browser cache serves the second fetch)
    if (!lookup) {
      lookup = Promise.all([fetchJson<IcdCatalog>(`${dataUrl}icd10gm2026.json`), fetchJson<OpsCatalog>(`${dataUrl}ops2026.json`)]).then(([icd, ops]) => makeLookup(icd, ops));
      lookup.catch(() => (lookup = undefined)); // failed load: try again on the next run
    }
    post({ type: "progress", text: "Kataloge werden vorbereitet …" });
    const lk = await lookup;
    post({ type: "result", result: analyse(files, lk, source, (text) => post({ type: "progress", text })) });
  } catch (err) {
    post({ type: "error", message: err instanceof Error ? err.message : String(err) });
  }
};
