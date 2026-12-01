/* Örümcek Adam teması: internetten çekilecek arka plan görselleri.
 * Adresler sırayla denenir; hiçbiri yüklenemezse (internet yok, 404, zaman aşımı)
 * SpiderBackground.js içindeki yerleşik amblem + şehir + ağ manzarası kullanılır.
 * Kendi görselinin doğrudan .jpg/.png adresini aşağıya ekleyebilirsin. */
export const SPIDER_BG_URLS = [
  'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSf6-ob0hhgy4-v_ndrjJGpxrcrsBjUXVhBaO3u99cy50lC5cnBNY_zoy8&s=10'
  // 'https://ORNEK-SITE/spiderman-sehir.jpg',
];
export const SPIDER_BG_TIMEOUT = 6000; // ms
