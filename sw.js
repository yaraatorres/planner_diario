/* Faz o planner abrir sem internet.
   Com internet, os arquivos vêm sempre do site, para uma versão nova aparecer na hora;
   a cópia guardada só é usada quando a rede falha. As atividades não passam por aqui. */
const CACHE = "planner-v2";
const ARQUIVOS = ["./", "style.css", "script.js", "sons.js", "manifest.webmanifest", "icones/icone.svg", "icones/icone-192.png"];
const FONTES = ["https://fonts.googleapis.com", "https://fonts.gstatic.com"];

self.addEventListener("install", evento => {
    evento.waitUntil(caches.open(CACHE)
        .then(cache => cache.addAll(ARQUIVOS.map(a => new Request(a, { cache: "reload" }))))
        .then(() => self.skipWaiting()));
});

self.addEventListener("activate", evento => {
    evento.waitUntil(caches.keys()
        .then(nomes => Promise.all(nomes.filter(n => n.startsWith("planner-") && n !== CACHE).map(n => caches.delete(n))))
        .then(() => self.clients.claim()));
});

async function guardar(pedido, resposta) {
    const cache = await caches.open(CACHE);
    await cache.put(pedido, resposta);
}

async function daRede(evento) {
    const pedido = evento.request;
    try {
        const resposta = await fetch(pedido);
        if (resposta.ok) evento.waitUntil(guardar(pedido, resposta.clone()));
        return resposta;
    } catch (erro) {
        const guardada = await caches.match(pedido, { ignoreSearch: true })
            || (pedido.mode === "navigate" && await caches.match("./"));
        if (guardada) return guardada;
        throw erro;
    }
}

// as fontes não mudam: a cópia guardada serve sempre
async function daCopia(evento) {
    const guardada = await caches.match(evento.request);
    if (guardada) return guardada;
    // no modo cors dá para saber se a resposta deu certo; uma falha não pode ficar guardada
    const resposta = await fetch(evento.request.url, { mode: "cors", credentials: "omit" });
    if (resposta.ok) evento.waitUntil(guardar(evento.request, resposta.clone()));
    return resposta;
}

self.addEventListener("fetch", evento => {
    if (evento.request.method !== "GET") return;
    const { origin } = new URL(evento.request.url);
    if (origin === self.location.origin) evento.respondWith(daRede(evento));
    else if (FONTES.includes(origin)) evento.respondWith(daCopia(evento));
    // o resto (a rádio) segue direto para a internet
});

// clicar na notificação do Pomodoro volta para o planner
self.addEventListener("notificationclick", evento => {
    evento.notification.close();
    evento.waitUntil(self.clients.matchAll({ type: "window" })
        .then(abas => abas.length ? abas[0].focus() : self.clients.openWindow("./")));
});
