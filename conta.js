/* Conta (login por código no e-mail) e medição de uso. Onde não há servidor, o planner funciona sem ela. */
const Conta = (() => {
    const { url, chave } = window.MEIA_PAGINA || {};
    const ligada = Boolean(url);
    const CHAVE_SESSAO = "meiaPagina_sessao";
    const CHAVE_VISITANTE = "meiaPagina_visitante";
    const CHAVE_COOKIES = "meiaPagina_cookies";
    const UM_ANO = 365 * 24 * 60 * 60 * 1000;
    let renovando = null;

    function sessao() {
        try { return JSON.parse(localStorage.getItem(CHAVE_SESSAO)); } catch { return null; }
    }
    function guardar(dados, temporaria = Boolean(sessao()?.temporaria)) {
        const nova = {
            temporaria,
            acesso: dados.access_token, renovar: dados.refresh_token,
            vence: Date.now() + dados.expires_in * 1000, email: dados.user?.email || ""
        };
        localStorage.setItem(CHAVE_SESSAO, JSON.stringify(nova));
        return nova;
    }
    // sem "continuar conectado", a conta vale enquanto este cookie existir: o navegador o apaga ao fechar
    const abrirNavegador = () => { document.cookie = "meiaPagina_aberto=1; path=/; SameSite=Lax"; };
    const fechouNavegador = () => Boolean(sessao()?.temporaria) && !/(^|; )meiaPagina_aberto=1/.test(document.cookie);
    const esquecer = () => localStorage.removeItem(CHAVE_SESSAO);

    async function pedir(caminho, corpo, acesso, opcoes) {
        const cabecalhos = { "Content-Type": "application/json" };
        if (chave) cabecalhos.apikey = chave;
        if (acesso) cabecalhos.Authorization = `Bearer ${acesso}`;
        const resposta = await fetch(url + caminho, { method: "POST", headers: cabecalhos, body: JSON.stringify(corpo), ...opcoes });
        const texto = await resposta.text();
        let dados = null;
        try { dados = JSON.parse(texto); } catch {}
        if (!resposta.ok) throw Object.assign(new Error(dados?.msg || dados?.message || "Falhou"), { status: resposta.status, codigo: dados?.error_code || dados?.code });
        return dados;
    }

    // devolve um acesso válido; duas abas ao mesmo tempo não podem gastar a mesma renovação
    async function acesso() {
        const atual = sessao();
        if (!atual) return null;
        if (atual.vence - Date.now() > 60000) return atual.acesso;
        const renovar = async () => {
            const recente = sessao();
            if (!recente) return null;
            if (recente.vence - Date.now() > 60000) return recente.acesso;
            try {
                return guardar(await pedir("/auth/v1/token?grant_type=refresh_token", { refresh_token: recente.renovar })).acesso;
            } catch (erro) {
                // sem internet, a sessão continua guardada
                if (erro.status >= 400 && erro.status < 500 && erro.status !== 429) { esquecer(); return null; }
                throw erro;
            }
        };
        renovando ??= (navigator.locks ? navigator.locks.request("meiaPagina_sessao", renovar) : renovar()).finally(() => { renovando = null; });
        return renovando;
    }

    const chamar = async (funcao, dados = {}) => pedir(`/rest/v1/rpc/${funcao}`, dados, await acesso());
    const pedirCodigo = email => pedir("/auth/v1/otp", { email, create_user: true });
    async function entrar(email, token, continuar = true) {
        const dados = await pedir("/auth/v1/verify", { type: "email", email, token });
        if (!continuar) abrirNavegador();
        guardar(dados, !continuar);
        registrar("entrou");
    }
    async function sair() {
        const atual = sessao();
        esquecer();
        if (atual) try { await pedir("/auth/v1/logout?scope=local", {}, atual.acesso); } catch {}
    }

    /* Permissão para contar o uso: "sim", "nao" ou null (ainda não escolheu). Vale por um ano, e depois o site pergunta de novo. */
    const naoRastrear = () => navigator.doNotTrack === "1" || Boolean(navigator.globalPrivacyControl);
    function contagem() {
        try {
            const { escolha, quando } = JSON.parse(localStorage.getItem(CHAVE_COOKIES));
            if (["sim", "nao"].includes(escolha) && Date.now() - quando < UM_ANO) return escolha;
        } catch {}
        return null;
    }
    const esquecerVisitante = () => localStorage.removeItem(CHAVE_VISITANTE);
    function escolherContagem(escolha) {
        try { localStorage.setItem(CHAVE_COOKIES, JSON.stringify({ escolha, quando: Date.now() })); } catch {}
        if (escolha !== "sim") esquecerVisitante();
    }
    // quem não aceitou (ou usava o site antes de haver a pergunta) não fica com o número guardado
    if (contagem() !== "sim" || naoRastrear()) esquecerVisitante();

    // conta só o tipo do uso, com um número sorteado por navegador, e só para quem aceitou
    async function registrar(tipo) {
        if (!ligada || contagem() !== "sim" || naoRastrear()) return;
        try {
            let visitante = localStorage.getItem(CHAVE_VISITANTE);
            if (!visitante) localStorage.setItem(CHAVE_VISITANTE, visitante = crypto.randomUUID());
            const aparelho = matchMedia("(pointer: coarse) and (max-width: 960px)").matches ? "celular" : "computador";
            await pedir("/rest/v1/rpc/registrar_evento", { p_tipo: tipo, p_visitante: visitante, p_aparelho: aparelho },
                null, { keepalive: true }); // termina mesmo se a página mudar
        } catch {}
    }

    return { ligada, sessao, pedir, esquecer, fechouNavegador, pedirCodigo, entrar, sair, chamar, registrar, contagem, escolherContagem, naoRastrear };
})();
