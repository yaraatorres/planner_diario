/* Aviso de cookies: a contagem de uso só começa depois do "Aceitar" (veja conta.js).
   Qualquer botão com data-cookies reabre o aviso, para a pessoa mudar de ideia. */
{
    let aviso = null;
    let voltarPara = null;

    function criar() {
        aviso = document.createElement("aside");
        aviso.className = "cookies";
        aviso.hidden = true;
        aviso.setAttribute("aria-labelledby", "cookies-titulo");
        aviso.innerHTML = `
            <h2 id="cookies-titulo" tabindex="-1">Podemos contar o uso do site?</h2>
            <p>O que é necessário para o planner funcionar fica sempre ligado. Se você aceitar, também contamos visitas e usos com um número sorteado, sem seu e-mail nem o que você escreve. <a href="privacidade.html#cookies">Política de cookies</a></p>
            <p class="cookies-atual"></p>
            <div><button type="button" value="nao">Recusar</button><button type="button" value="sim">Aceitar</button></div>`;
        aviso.addEventListener("click", evento => {
            const botao = evento.target.closest("button");
            if (!botao) return;
            const jaContava = Conta.contagem() === "sim";
            Conta.escolherContagem(botao.value);
            if (botao.value === "sim" && !jaContava) Conta.registrar("visita");
            fechar();
        });
        document.body.append(aviso);
    }
    function fechar() {
        aviso.hidden = true;
        voltarPara?.focus();
        voltarPara = null;
    }
    function abrir(botao) {
        if (!aviso) criar();
        const pediuNaoRastrear = Conta.naoRastrear();
        const escolha = Conta.contagem();
        aviso.querySelector(".cookies-atual").textContent = pediuNaoRastrear ? "Seu navegador já pede para não ser rastreado. Por isso, não contamos nada, mesmo que você aceite."
            : escolha === "sim" ? "Sua escolha atual: aceitar." : escolha === "nao" ? "Sua escolha atual: recusar." : "";
        aviso.hidden = false;
        if (botao) { voltarPara = botao; aviso.querySelector("h2").focus(); }
    }

    document.querySelectorAll("[data-cookies]").forEach(botao => {
        botao.hidden = !Conta.ligada;
        botao.addEventListener("click", () => abrir(botao));
    });
    if (Conta.ligada && !Conta.contagem() && !Conta.naoRastrear()) abrir();
    // a escolha feita em outra aba vale aqui também
    window.addEventListener("storage", () => { if (aviso && !aviso.hidden && !voltarPara && Conta.contagem()) fechar(); });
}
