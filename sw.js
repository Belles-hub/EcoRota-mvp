// Service worker do EcoRota: faz o app abrir mesmo sem internet.
// Mude a versão quando alterar a lista de arquivos.
const CACHE = "ecorota-v11";
const LOCAIS = ["./", "index.html", "manifest.json", "img/icon-192.png", "img/icon-512.png"];
const EXTERNOS = [
  "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css",
  "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"
];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(async c => {
    await c.addAll(LOCAIS);
    // Se o Leaflet falhar (internet fraca), o app é instalado mesmo assim
    await Promise.allSettled(EXTERNOS.map(u => c.add(new Request(u, { mode: "cors" }))));
  }).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(caches.keys()
    .then(nomes => Promise.all(nomes.filter(n => n.startsWith("ecorota-") && n !== CACHE).map(n => caches.delete(n))))
    .then(() => self.clients.claim()));
});

// Responde com a cópia salva (rápido) e atualiza em segundo plano.
// Os "quadradinhos" do mapa não são guardados (regra de uso do OpenStreetMap).
self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  const guardar = url.origin === location.origin || EXTERNOS.includes(url.href);
  if (e.request.method !== "GET" || !guardar) return;

  const resposta = caches.open(CACHE).then(async cache => {
    const salvo = await cache.match(e.request, { ignoreSearch: true });
    const rede = fetch(e.request).then(async r => {
      if (r.ok) await cache.put(e.request, r.clone());
      return r;
    });
    if (salvo) { e.waitUntil(rede.catch(() => {})); return salvo; }
    return rede;
  });
  e.respondWith(resposta);
});

// Ao tocar na notificação, abre ou traz o app para frente
self.addEventListener("notificationclick", e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: "window" })
    .then(janelas => janelas.length ? janelas[0].focus() : self.clients.openWindow("./")));
});
