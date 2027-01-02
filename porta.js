/* O planner só abre para quem entrou na conta; sem ela, a pessoa vai para o login.
   Roda no <head>, antes de o planner carregar. Onde não há servidor de contas (veja config.js), não faz nada.
   Isto cuida do que aparece na tela: quem protege os dados de cada conta é o banco. */
function exigirConta() {
    if (!window.MEIA_PAGINA?.url) return;
    let sessao = null;
    try { sessao = JSON.parse(localStorage.getItem("meiaPagina_sessao")); } catch {}
    // não quis continuar conectado e fechou o navegador (veja conta.js)
    const fechou = sessao?.temporaria && !/(^|; )meiaPagina_aberto=1/.test(document.cookie);
    if (sessao && !fechou) return;
    document.documentElement.style.display = "none";
    // para de ler a página aqui: o resto do planner nem começa
    window.stop();
    location.replace("entrar.html");
}
exigirConta();
// o botão Voltar do navegador pode trazer a página como estava antes de sair da conta
window.addEventListener("pageshow", evento => { if (evento.persisted) exigirConta(); });
