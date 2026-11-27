// Yuk testi: her ortama, her uc noktaya (endpoint) ayni hafif yuku 3 kez uygular.
// Kullanim: node bench/measure.mjs            (tum ortamlar)
//           node bench/measure.mjs vps vercel (sadece secilenler)
// Hafif tutuldu: canli siteleri ve paylasimli hosting'i yormamak icin.
import autocannon from "autocannon";
import fs from "node:fs";
import path from "node:path";
import { loadTargets, sleep, appendCsv, nowIso, RESULTS_DIR } from "./common.mjs";

const CONFIG = {
  connections: 10, // ayni anda 10 baglanti (10 sanal kullanici gibi)
  duration: Number(process.env.BENCH_DURATION || 30), // her calistirma 30 saniye
  repetitions: Number(process.env.BENCH_REPS || 3),    // yonerge: en az 3 tekrar
  pauseSec: Number(process.env.BENCH_PAUSE || 30),     // calistirmalar arasi dinlenme
  endpoints: ["/", "/islem"],
};

const HEADER = [
  "timestamp", "platform", "endpoint", "run", "connections", "duration_s",
  "req_per_s", "latency_avg_ms", "latency_p50_ms", "latency_p90_ms", "latency_p99_ms",
  "total_requests", "non2xx", "errors", "timeouts",
];

const targets = loadTargets();
console.log("Yapilandirma:", CONFIG);

// Tekrarlar ic ice: once 1. tekrar tum ortamlarda, sonra 2. tekrar...
// Boylece gunun saatine bagli internet dalgalanmalari tum ortamlari esit etkiler.
for (let run = 1; run <= CONFIG.repetitions; run++) {
  for (const [platform, base] of targets) {
    for (const endpoint of CONFIG.endpoints) {
      const url = base.replace(/\/$/, "") + endpoint;
      console.log(`\n[run ${run}] ${platform} ${url}`);
      const r = await autocannon({ url, connections: CONFIG.connections, duration: CONFIG.duration });
      const row = {
        timestamp: nowIso(), platform, endpoint, run,
        connections: CONFIG.connections, duration_s: CONFIG.duration,
        req_per_s: r.requests.average,
        latency_avg_ms: r.latency.average,
        latency_p50_ms: r.latency.p50,
        latency_p90_ms: r.latency.p90,
        latency_p99_ms: r.latency.p99,
        total_requests: r.requests.total,
        non2xx: r.non2xx, errors: r.errors, timeouts: r.timeouts,
      };
      appendCsv("load_runs.csv", HEADER, row);
      const name = `load_${platform}_${endpoint === "/" ? "root" : endpoint.slice(1)}_run${run}.json`;
      fs.writeFileSync(path.join(RESULTS_DIR, name), JSON.stringify(r, null, 2));
      console.log(`  req/s=${row.req_per_s}  p50=${row.latency_p50_ms}ms  p99=${row.latency_p99_ms}ms  non2xx=${row.non2xx}  errors=${row.errors}`);
      await sleep(CONFIG.pauseSec * 1000);
    }
  }
}
console.log("\nBitti. Sonuclar: results/load_runs.csv");
