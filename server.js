// VPS ve Hostinger hosting icin giris dosyasi: uygulamayi bir portta dinletir.
const app = require("./app");

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`SEN421 app listening on port ${PORT} (platform=${process.env.PLATFORM || "local"})`);
});
