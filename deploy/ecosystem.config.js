// VPS: pm2 surec yoneticisi ayari. Uygulama cokerse pm2 onu otomatik yeniden baslatir.
// Bu otomatik yeniden baslatmayi VPS'te SEN kurmak zorundasin (sorumluluk sende).
module.exports = {
  apps: [
    {
      name: "sen421",
      script: "server.js",
      env: {
        PLATFORM: "vps",
        PORT: 3001, // canli sitelerinle cakismayan bos bir port sec
        // CRASH_TOKEN'i buraya yazma; sunucuda: export CRASH_TOKEN=... ile ver
      },
      autorestart: true,
      max_restarts: 50,
    },
  ],
};
