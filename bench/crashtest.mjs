// Cokme ve kendiliginden toparlanma testi.
// Uygulamaya /crash istegi gonderir (surec kapanir), sonra /health'i her 250 ms'de bir yoklar
// ve uygulamanin kac saniyede yeniden cevap verdigini olcer. 3 tekrar.
// Kullanim (token'i komutla ver, dosyaya yazma):
//   CRASH_TOKEN=... node bench/crashtest.mjs
import { loadTargets, sleep, timedGet, appendCsv, nowIso } from "./common.mjs";

const TOKEN = process.env.CRASH_TOKEN;
if (!TOKEN) { console.error("CRASH_TOKEN ortam degiskenini ver."); process.exit(1); }
const REPS = 3;
const POLL_MS = 250;
const MAX_WAIT_S = 120;

const HEADER = [
  "timestamp", "platform", "run", "crash_status", "recovered", "recovery_s",
  "failed_polls", "restarted_process",
];

const targets = loadTargets();

for (let run = 1; run <= REPS; run++) {
  for (const [platform, base] of targets) {
    const b = base.replace(/\/$/, "");
    const before = await timedGet(b + "/health");
    let crashStatus = 0;
    try {
      const r = await fetch(`${b}/crash?token=${encodeURIComponent(TOKEN)}`, { method: "POST" });
      crashStatus = r.status;
    } catch { crashStatus = 0; }

    const t0 = performance.now();
    let failed = 0, recovered = false, after = null;
    await sleep(300); // surecin gercekten kapanmasi icin kisa bekleme
    while ((performance.now() - t0) / 1000 < MAX_WAIT_S) {
      const r = await timedGet(b + "/health", 5000);
      if (r.ok) { recovered = true; after = r; break; }
      failed++;
      await sleep(POLL_MS);
    }
    const row = {
      timestamp: nowIso(), platform, run, crash_status: crashStatus,
      recovered: recovered ? "yes" : "no",
      recovery_s: recovered ? ((performance.now() - t0) / 1000).toFixed(2) : "",
      failed_polls: failed,
      restarted_process: after?.body?.startedAt && after.body.startedAt !== before.body?.startedAt ? "yes" : "no",
    };
    appendCsv("crashtest.csv", HEADER, row);
    console.log(`[run ${run}] ${platform}: kapanma isteği=${crashStatus} toparlandi=${row.recovered} sure=${row.recovery_s}s basarisiz_yoklama=${failed}`);
    await sleep(Number(process.env.CRASH_PAUSE_MS || 20000));
  }
}
console.log("\nBitti. Sonuclar: results/crashtest.csv");
