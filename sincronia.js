/* Planner salvo na conta e igual em todos os aparelhos.
   O planner continua gravando no navegador, então funciona sem internet. Aqui fica também a
   última versão combinada com a conta (base): comparando com ela, dá para saber o que mudou
   em cada lado e juntar os dois, sem um aparelho apagar o que o outro fez. */
const Sincronia = (() => {
    const CHAVE = "myDailyPlanner";
    const CHAVE_SINC = "meiaPagina_sincronia";
    const PREFERENCIAS = ["tema", "paleta", "estiloRelogio", "tempos", "pendencias"];
    const EH_DATA = /^\d{4}-\d{2}-\d{2}$/;

    /* ===== Juntar os dois lados ===== */
    // o banco devolve os campos em outra ordem, então a ordem não conta
    const texto = valor => JSON.stringify(valor, (_, v) =>
        v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a < b ? -1 : 1)) : v);
    const igual = (a, b) => texto(a) === texto(b);

    // o lado que não mudou cede; se os dois mudaram, "decidir" resolve
    function escolher(base, aqui, conta, decidir) {
        if (igual(aqui, conta) || igual(conta, base)) return aqui;
        if (igual(aqui, base)) return conta;
        return decidir(base, aqui, conta);
    }

    function juntarCampos(base, aqui, conta, decidir) {
        const junto = {};
        for (const campo of new Set([...Object.keys(aqui || {}), ...Object.keys(conta || {})])) {
            const valor = escolher(base?.[campo], aqui?.[campo], conta?.[campo], (...lados) => decidir(campo, ...lados));
            if (valor !== undefined) junto[campo] = valor;
        }
        return junto;
    }

    // o tempo dos dois aparelhos se soma; na primeira vez não há como saber o que é repetido, e fica o maior
    const somar = (base, aqui, conta, primeira) => primeira
        ? Math.max(aqui || 0, conta || 0)
        : Math.max(0, (aqui || 0) + (conta || 0) - (base || 0));

    // listas viram { chave: item }; itens iguais ganham um número
    function comChaves(lista, criarChave) {
        const mapa = {};
        for (const item of lista || []) {
            const chave = criarChave(item);
            let n = 0;
            while (`${chave}#${n}` in mapa) n++;
            mapa[`${chave}#${n}`] = item;
        }
        return mapa;
    }

    function juntarAtividades(base, aqui, conta, primeira) {
        const chave = a => a.repeticao ? `r${a.repeticao}` : a.id && !primeira ? `i${a.id}` : `n${JSON.stringify([a.nome, a.horario || ""])}`;
        return Object.values(juntarCampos(comChaves(base, chave), comChaves(aqui, chave), comChaves(conta, chave), (_, b, a, c) => {
            // excluída de um lado e mudada no outro: fica, para não perder nada
            if (!a || !c) return a || c;
            return juntarCampos(b, a, c, (campo, vb, va, vc) =>
                campo === "foco" || campo === "ciclos" ? somar(vb, va, vc, primeira)
                    : campo === "concluida" && !b ? Boolean(va || vc)
                        : va ?? vc);
        }));
    }

    function juntarRepeticoes(base, aqui, conta) {
        const chave = r => r.id;
        return Object.values(juntarCampos(comChaves(base, chave), comChaves(aqui, chave), comChaves(conta, chave), (_, b, a, c) => {
            // excluir vale mais: concluir um dia em outro aparelho não traz a repetição de volta
            if (!a || !c) return b ? undefined : a || c;
            return juntarCampos(b, a, c, (campo, vb, va, vc) => {
                if (campo !== "excecoes" && campo !== "origem") return va ?? vc;
                const saiu = d => (vb || []).includes(d) && !(va?.includes(d) && vc?.includes(d));
                return [...new Set([...(va || []), ...(vc || [])])].filter(d => !saiu(d));
            });
        }));
    }

    function juntar(base, aqui, conta) {
        const primeira = !base;
        return {
            dias: semVazios(juntarCampos(base?.dias, aqui.dias, conta.dias, (_, b, a, c) => ({
                dia: juntarAtividades(b?.dia, a?.dia, c?.dia, primeira),
                noite: juntarAtividades(b?.noite, a?.noite, c?.noite, primeira)
            }))),
            repeticoes: juntarRepeticoes(base?.repeticoes, aqui.repeticoes, conta.repeticoes),
            focos: juntarCampos(base?.focos, aqui.focos, conta.focos, (_, b, a, c) =>
                juntarCampos(b, a || {}, c || {}, (campo, vb, va, vc) => somar(vb, va, vc, primeira))),
            // ao entrar em um aparelho novo, valem as preferências da conta
            preferencias: juntarCampos(base?.preferencias, aqui.preferencias, conta.preferencias, (_, b, a, c) => primeira ? c ?? a : a ?? c)
        };
    }

    /* ===== Ler e gravar no navegador ===== */
    // abrir um dia cria listas vazias; elas não são uma mudança
    const semVazios = dias => Object.fromEntries(Object.entries(dias || {})
        .filter(([data, d]) => EH_DATA.test(data) && (d?.dia?.length || d?.noite?.length))
        .map(([data, d]) => [data, { dia: d.dia || [], noite: d.noite || [] }]));

    const completo = dados => ({
        dias: semVazios(dados?.dias), repeticoes: dados?.repeticoes || [], focos: dados?.focos || {}, preferencias: dados?.preferencias || {}
    });

    function lerAqui() {
        const planner = JSON.parse(localStorage.getItem(CHAVE) || "{}") || {};
        if (Array.isArray(planner.dia) || Array.isArray(planner.noite)) throw new Error("formato antigo: o planner converte ao abrir");
        const preferencias = {};
        for (const nome of PREFERENCIAS) {
            const valor = localStorage.getItem(`${CHAVE}_${nome}`);
            if (valor !== null) preferencias[nome] = valor;
        }
        return completo({ dias: planner, repeticoes: planner.repeticoes, focos: planner.focos, preferencias });
    }

    function gravarAqui({ dias, repeticoes, focos, preferencias }) {
        localStorage.setItem(CHAVE, JSON.stringify({ ...dias, repeticoes, focos }));
        for (const nome of PREFERENCIAS) {
            if (typeof preferencias[nome] === "string") localStorage.setItem(`${CHAVE}_${nome}`, preferencias[nome]);
        }
    }

    function lerBase() {
        // sem os dados daqui, comparar com a base pareceria que tudo foi excluído
        if (localStorage.getItem(CHAVE) === null) return null;
        try { return JSON.parse(localStorage.getItem(CHAVE_SINC)); } catch { return null; }
    }
    const gravarBase = (dono, revisao, base) => localStorage.setItem(CHAVE_SINC, JSON.stringify({ dono, revisao, base }));

    function limparAqui() {
        // "{}" em vez de remover: outra aba aberta lê e também se esvazia
        localStorage.setItem(CHAVE, "{}");
        localStorage.removeItem(CHAVE_SINC);
        localStorage.removeItem(`${CHAVE}_backup`);
    }

    /* ===== Conversar com a conta ===== */
    let pagina = { podeMudar: () => true, aoReceber() {}, aoMudarEstado() {} };
    let espera = null;
    let pendente = false;
    let estado = null;

    function mudarEstado(novo) {
        if (novo === estado) return;
        estado = novo;
        pagina.aoMudarEstado(novo);
    }

    // true quando este aparelho e a conta ficaram iguais
    async function combinar() {
        for (let tentativa = 0; tentativa < 5; tentativa++) {
            if (!Conta.sessao()) return false;
            const resposta = await Conta.chamar("planner_ler", { p_revisao: lerBase()?.revisao ?? -1 });
            // daqui até gravar não há espera: nada muda no meio
            if (!Conta.sessao() || !pagina.podeMudar()) return false;
            const guardada = lerBase();
            if (guardada && guardada.dono !== resposta.dono) {
                // as atividades daqui são de outra conta: não podem ir para esta
                limparAqui();
                pagina.aoReceber();
                continue;
            }
            if (!resposta.dados && guardada?.revisao !== resposta.revisao) continue;
            const conta = completo(resposta.dados || guardada.base);
            const aqui = lerAqui();
            const junto = juntar(guardada?.base, aqui, conta);
            const recebeu = !igual(junto, aqui);
            // nesta ordem: se faltar espaço no meio, nada parece excluído
            if (recebeu) gravarAqui(junto);
            gravarBase(resposta.dono, resposta.revisao, conta);
            if (recebeu) pagina.aoReceber();
            if (igual(junto, conta)) return true;
            const revisao = await Conta.chamar("planner_salvar", { p_dados: junto, p_revisao: resposta.revisao });
            if (revisao === null) continue; // outro aparelho gravou antes
            gravarBase(resposta.dono, revisao, junto);
            if (igual(lerAqui(), junto)) return true;
        }
        return false;
    }

    // uma aba por vez
    const naVez = acao => navigator.locks ? navigator.locks.request(CHAVE_SINC, acao) : acao();
    let rodando = null;

    function sincronizar() {
        if (!Conta.ligada || !Conta.sessao()) { mudarEstado(""); return Promise.resolve(false); }
        clearTimeout(espera);
        espera = null;
        if (rodando) { pendente = true; return rodando; }
        rodando = naVez(combinar)
            .catch(() => false)
            .then(certo => { mudarEstado(!Conta.sessao() ? "" : certo ? "salvo" : "pendente"); return certo; })
            .finally(() => {
                rodando = null;
                if (pendente) { pendente = false; agendar(); }
            });
        return rodando;
    }

    // junta mudanças seguidas em um envio só
    function agendar() {
        if (!Conta.ligada || !Conta.sessao()) return;
        espera ??= setTimeout(sincronizar, 1500);
    }

    function iniciar(acoes) {
        pagina = { ...pagina, ...acoes };
        if (!Conta.ligada) return;
        window.addEventListener("online", sincronizar);
        window.addEventListener("focus", sincronizar);
        // ao sair da tela, envia o que falta; ao voltar, busca o que mudou
        document.addEventListener("visibilitychange", () => { if (!document.hidden || espera) sincronizar(); });
        setInterval(() => document.hidden || sincronizar(), 20000);
        sincronizar();
    }

    // tira as atividades deste aparelho; elas continuam na conta
    async function sair(confirmar) {
        await rodando;
        const certo = await sincronizar();
        if (Conta.sessao() && !certo && !confirmar()) return false;
        await naVez(async () => {
            const tinhaSessao = Conta.sessao();
            await Conta.sair();
            if (tinhaSessao) limparAqui();
        });
        return true;
    }

    // apaga a conta e tudo o que está nela; só limpa o aparelho se o servidor confirmar
    const excluirConta = () => naVez(async () => {
        await Conta.chamar("excluir_conta");
        await Conta.sair();
        limparAqui();
    });

    // não quis continuar conectado e o navegador foi fechado: limpa antes de o planner aparecer
    async function enviarResto(sessao, guardada, aqui) {
        let { acesso } = sessao;
        if (sessao.vence - Date.now() < 60000) {
            acesso = (await Conta.pedir("/auth/v1/token?grant_type=refresh_token", { refresh_token: sessao.renovar })).access_token;
        }
        // o que foi mudado logo antes de fechar pode não ter chegado à conta
        if (guardada && aqui && !igual(aqui, guardada.base)) {
            const resposta = await Conta.pedir("/rest/v1/rpc/planner_ler", { p_revisao: -1 }, acesso);
            const junto = juntar(guardada.base, aqui, completo(resposta.dados));
            if (resposta.dono === guardada.dono) await Conta.pedir("/rest/v1/rpc/planner_salvar", { p_dados: junto, p_revisao: resposta.revisao }, acesso);
        }
        await Conta.pedir("/auth/v1/logout?scope=local", {}, acesso);
    }
    if (Conta.ligada && Conta.fechouNavegador()) {
        const sessao = Conta.sessao();
        const guardada = lerBase();
        let aqui = null;
        try { aqui = lerAqui(); } catch {}
        Conta.esquecer();
        limparAqui();
        enviarResto(sessao, guardada, aqui).catch(() => {});
    }

    return { iniciar, agendar, sincronizar, sair, excluirConta, juntar: (b, a, c) => juntar(b && completo(b), completo(a), completo(c)) };
})();
