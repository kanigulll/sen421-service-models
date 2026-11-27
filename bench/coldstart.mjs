// Soguk baslangic (cold start) testi.
// Her turda: ortamlari IDLE_MIN dakika bos birakir, sonra ilk istegin suresini ve
// hemen ardindan 5 "sicak" istegin ortalamasini olcer. 3 tur yapar.
// Kullanim: node bench/coldstart.mjs  [--idle=15]
// Not: 15 dk x 3 tur = yaklasik 45 dakika surer. Bu sirada baska test YAPMA (ortamlar bos kalmali).
import { loadTargets, sleep, timedGet, appendCsv, nowIso } from "./common.mjs";

const idleArg = process.argv.find((a) => a.startsWith("--idle="));
const IDLE_MIN = idleArg ? Number(idleArg.split("=")[1]) : 15;
const ROUNDS = 3;
const WARM_REQUESTS = 5;

const HEADER = [
  "timestamp", "platform", "round", "idle_min", "first_ms", "warm_avg_ms",
  "cold_penalty_ms", "first_status", "new_instance",
];

const targets = loadTargets();
const lastStartedAt = {};

// Baslangicta her ortamin surec baslama zamanini kaydet.
for (const [platform, base] of targets) {
  const r = await timedGet(base.replace(/\/$/, "") + "/health");
  lastStartedAt[platform] = r.body?.startedAt;
}

for (let round = 1; round <= ROUNDS; round++) {
  console.log(`\n[tur ${round}] ${IDLE_MIN} dakika bekleniyor...`);
  await sleep(IDLE_MIN * 60 * 1000);

  await Promise.all(targets.map(async ([platform, base]) => {
    const url = base.replace(/\/$/, "") + "/health";
    const first = await timedGet(url);
    const warm = [];
    for (let i = 0; i < WARM_REQUESTS; i++) warm.push((await timedGet(url)).ms);
    const warmAvg = warm.reduce((a, b) => a + b, 0) / warm.length;
    const startedAt = first.body?.startedAt;
    const row = {
      timestamp: nowIso(), platform, round, idle_min: IDLE_MIN,
      first_ms: first.ms.toFixed(1), warm_avg_ms: warmAvg.toFixed(1),
      cold_penalty_ms: (first.ms - warmAvg).toFixed(1),
      first_status: first.status,
      // Surec baslama zamani degistiyse platform uygulamayi yeniden baslatmis (yeni ornek).
      new_instance: startedAt && startedAt !== lastStartedAt[platform] ? "yes" : "no",
    };
    lastStartedAt[platform] = startedAt;
    appendCsv("coldstart.csv", HEADER, row);
    console.log(`  ${platform}: ilk=${row.first_ms}ms  sicak ort=${row.warm_avg_ms}ms  fark=${row.cold_penalty_ms}ms  yeni_ornek=${row.new_instance}`);
  }));
}
console.log("\nBitti. Sonuclar: results/coldstart.csv");
