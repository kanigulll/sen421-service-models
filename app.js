// SEN421 test uygulamasi: ayni kod uc ortamda calisir (VPS, Hostinger hosting, Vercel).
const express = require("express");

const app = express();
const PLATFORM = process.env.PLATFORM || "local"; // hangi ortamda calistigini cevaplara yazar
const STARTED_AT = new Date().toISOString(); // surec (process) ne zaman basladi

// 1) En hafif istek: sadece kucuk bir JSON doner.
app.get("/", (req, res) => {
  res.json({ message: "merhaba", platform: PLATFORM, startedAt: STARTED_AT });
});

// 2) Biraz is yaptiran istek: N'e kadar olan asal sayilari sayar (islemci yuku).
function countPrimes(n) {
  let count = 0;
  for (let i = 2; i <= n; i++) {
    let prime = true;
    for (let j = 2; j * j <= i; j++) {
      if (i % j === 0) { prime = false; break; }
    }
    if (prime) count++;
  }
  return count;
}

app.get("/islem", (req, res) => {
  const n = Math.min(parseInt(req.query.n, 10) || 20000, 200000); // ust sinir: kotuye kullanimi onler
  const t0 = process.hrtime.bigint();
  const primes = countPrimes(n);
  const ms = Number(process.hrtime.bigint() - t0) / 1e6;
  res.json({ n, primes, computeMs: Number(ms.toFixed(2)), platform: PLATFORM });
});

// 3) Saglik kontrolu: cokme testi sirasinda uygulamanin geri gelip gelmedigini anlamak icin.
app.get("/health", (req, res) => {
  res.json({ ok: true, platform: PLATFORM, startedAt: STARTED_AT });
});

// 4) Cokme testi: sadece gizli token ile calisir. Sureci bilerek kapatir.
//    Amac: platform uygulamayi kendiliginden yeniden baslatiyor mu, kac saniyede?
app.post("/crash", (req, res) => {
  const token = process.env.CRASH_TOKEN;
  if (!token || req.query.token !== token) return res.status(403).json({ error: "forbidden" });
  res.json({ crashing: true, platform: PLATFORM });
  setTimeout(() => process.exit(1), 100);
});

module.exports = app;
