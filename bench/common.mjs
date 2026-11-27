// Olcum script'lerinin ortak yardimcilari.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
export const RESULTS_DIR = path.join(here, "..", "results");
fs.mkdirSync(RESULTS_DIR, { recursive: true });

export function loadTargets() {
  const file = path.join(here, "targets.json");
  if (!fs.existsSync(file)) {
    console.error("bench/targets.json bulunamadi. bench/targets.example.json dosyasini kopyalayip adresleri yaz.");
    process.exit(1);
  }
  const targets = JSON.parse(fs.readFileSync(file, "utf8"));
  // Komut satirindan sadece bazi ortamlar secilebilir: node bench/measure.mjs vps vercel
  const only = process.argv.slice(2).filter((a) => !a.startsWith("--"));
  return Object.entries(targets).filter(([name]) => only.length === 0 || only.includes(name));
}

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Tek bir istegin suresini milisaniye olarak olcer.
export async function timedGet(url, timeoutMs = 30000) {
  const t0 = performance.now();
  try {
    const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(timeoutMs) });
    const body = await res.json().catch(() => ({}));
    return { ok: res.ok, status: res.status, ms: performance.now() - t0, body };
  } catch (e) {
    return { ok: false, status: 0, ms: performance.now() - t0, error: String(e) };
  }
}

export function appendCsv(file, header, row) {
  const full = path.join(RESULTS_DIR, file);
  if (!fs.existsSync(full)) fs.writeFileSync(full, header.join(",") + "\n");
  fs.appendFileSync(full, header.map((h) => row[h] ?? "").join(",") + "\n");
}

export const nowIso = () => new Date().toISOString();
