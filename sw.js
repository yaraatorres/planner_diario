/* Faz o planner abrir sem internet.
   Com internet, os arquivos vêm sempre do site, para uma versão nova aparecer na hora;
   a cópia guardada só é usada quando a rede falha. As atividades não passam por aqui. */
const CACHE = "planner-v13";
const ARQUIVOS = ["./", "apresentacao.css", "apresentacao.js", "planner.html", "style.css", "porta.js", "inicio.js", "entrar.html", "entrar.js", "conta.css", "config.js", "conta.js", "cookies.js", "privacidade.html", "sincronia.js", "script.js", "sons.js", "manifest.webmanifest", "icones/icone.svg", "icones/icone-original.svg", "icones/icone-escuro.svg", "icones/icone-192.png", "letras/fraunces.woff2", "letras/nunito-sans.woff2"];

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
            || (pedido.mode === "navigate" && await caches.match("planner.html"));
        if (guardada) return guardada;
        throw erro;
    }
}

self.addEventListener("fetch", evento => {
    if (evento.request.method !== "GET") return;
    const { origin, pathname } = new URL(evento.request.url);
    // login, dados da conta e painel nunca ficam guardados
    if (/^\/(auth|rest)\/|^\/admin/.test(pathname)) return;
    if (origin === self.location.origin) evento.respondWith(daRede(evento));
    // o resto (a rádio) segue direto para a internet
});
