// Vercel icin giris dosyasi: ayni Express uygulamasini bir serverless fonksiyon olarak disa aktarir.
// Vercel her istekte bu fonksiyonu calistirir; surekli acik bir sunucu yoktur.
module.exports = require("../app");
