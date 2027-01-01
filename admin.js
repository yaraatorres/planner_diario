const $ = id => document.getElementById(id);
const numero = valor => Number(valor || 0).toLocaleString("pt-BR");
const diaCurto = texto => texto.split("-").reverse().slice(0, 2).join("/");
const diaEHora = texto => texto ? new Date(texto).toLocaleDateString("pt-BR") : "Nunca";
const NOMES = { visitantes: ["visitante", "visitantes"], atividades: ["atividade", "atividades"], focos: ["foco", "focos"] };
let resumo = null;
let pagina = 0;
let pedidoContas = 0;
let pedidoResumo = 0;

// todo texto entra como texto, nunca como HTML
function criar(tag, texto, pai) {
    const elemento = document.createElement(tag);
    if (texto !== undefined) elemento.textContent = texto;
    pai?.append(elemento);
    return elemento;
}

function falhou(erro) {
    if (!Conta.sessao() || erro.status === 401 || erro.status === 403) {
        $("conteudo").hidden = true;
        $("ir-entrar").hidden = false;
        $("aviso").textContent = Conta.sessao() ? "Esta conta não tem acesso ao painel." : "Entre com a conta que administra o site.";
    } else $("aviso").textContent = "Não consegui carregar. Confira a internet e atualize a página.";
}

function desenharNumeros() {
    $("numeros").replaceChildren();
    for (const [nome, valor] of [
        ["Visitantes", resumo.visitantes], ["No celular", resumo.celular], ["No computador", resumo.computador],
        ["Atividades criadas", resumo.atividades], ["Focos concluídos", resumo.focos],
        ["Contas novas", resumo.contas_novas], ["Total de contas", resumo.contas]
    ]) {
        const caixa = criar("div", undefined, $("numeros"));
        criar("dt", nome, caixa);
        criar("dd", numero(valor), caixa);
    }
}

function desenharGrafico() {
    const medida = $("medida").value;
    const dias = resumo.por_dia;
    const maior = Math.max(...dias.map(d => d[medida]));
    $("grafico-topo").textContent = maior ? `Máximo: ${numero(maior)}` : "Nada neste período ainda";
    $("data-inicio").textContent = diaCurto(dias[0].dia);
    $("data-fim").textContent = diaCurto(dias.at(-1).dia);
    $("barras").replaceChildren(...dias.map(d => {
        const texto = `${diaCurto(d.dia)}: ${numero(d[medida])} ${NOMES[medida][d[medida] === 1 ? 0 : 1]}`;
        const barra = criar("button");
        barra.type = "button";
        barra.setAttribute("aria-label", texto);
        criar("i", undefined, barra).style.setProperty("--altura", d[medida] ? `max(3px, ${d[medida] / maior * 100}%)` : "0");
        const mostrar = () => {
            const dica = $("dica");
            dica.hidden = false;
            dica.textContent = texto;
            const metade = dica.offsetWidth / 2;
            const meio = barra.offsetLeft + barra.offsetWidth / 2;
            dica.style.left = `${Math.min(Math.max(meio, metade), dica.parentElement.clientWidth - metade)}px`;
        };
        barra.addEventListener("pointerenter", mostrar);
        barra.addEventListener("focus", mostrar);
        for (const fim of ["pointerleave", "blur"]) barra.addEventListener(fim, () => { $("dica").hidden = true; });
        return barra;
    }));
    $("tabela-dias").replaceChildren(...dias.toReversed().map(d => {
        const linha = criar("tr");
        criar("td", diaCurto(d.dia), linha);
        for (const chave of ["visitantes", "atividades", "focos"]) criar("td", numero(d[chave]), linha);
        return linha;
    }));
}

async function carregarResumo() {
    const pedido = ++pedidoResumo;
    const novo = await Conta.chamar("admin_resumo", { p_dias: Number($("periodo").value) });
    if (pedido !== pedidoResumo) return;
    resumo = novo;
    desenharNumeros();
    desenharGrafico();
}

async function carregarContas() {
    const pedido = ++pedidoContas;
    const contas = await Conta.chamar("admin_contas", { p_busca: $("busca").value.trim(), p_pagina: pagina });
    if (pedido !== pedidoContas) return; // chegou depois de uma busca mais nova
    const total = contas[0]?.total || 0;
    $("tabela-contas").replaceChildren(...contas.map(conta => {
        const linha = criar("tr");
        criar("td", conta.email, linha);
        criar("td", diaEHora(conta.criada_em), linha);
        criar("td", diaEHora(conta.ultimo_acesso), linha);
        criar("td", conta.admin ? "Administra" : conta.bloqueada ? "Bloqueada" : "Ativa", linha);
        const acao = criar("td", undefined, linha);
        if (!conta.admin) {
            const botao = criar("button", conta.bloqueada ? "Desbloquear" : "Bloquear", acao);
            botao.type = "button";
            botao.className = "link";
            botao.addEventListener("click", async () => {
                if (!conta.bloqueada && !confirm(`Bloquear ${conta.email}? A pessoa não vai mais conseguir entrar.`)) return;
                botao.disabled = true;
                try {
                    await Conta.chamar("admin_bloquear", { p_id: conta.id, p_bloquear: !conta.bloqueada });
                    await carregarContas();
                } catch (erro) { botao.disabled = false; falhou(erro); }
            });
        }
        return linha;
    }));
    if (!contas.length) criar("td", "Nenhuma conta encontrada.", criar("tr", undefined, $("tabela-contas"))).colSpan = 5;
    $("pagina").textContent = `Página ${pagina + 1} de ${Math.max(1, Math.ceil(total / 20), pagina + 1)}`;
    $("anterior").disabled = pagina === 0;
    $("proxima").disabled = (pagina + 1) * 20 >= total;
}

$("periodo").addEventListener("change", () => carregarResumo().catch(falhou));
$("medida").addEventListener("change", desenharGrafico);
let espera;
$("busca").addEventListener("input", () => {
    clearTimeout(espera);
    espera = setTimeout(() => { pagina = 0; carregarContas().catch(falhou); }, 300);
});
$("anterior").addEventListener("click", () => { pagina--; carregarContas().catch(falhou); });
$("proxima").addEventListener("click", () => { pagina++; carregarContas().catch(falhou); });

(async () => {
    if (!Conta.ligada) { $("aviso").textContent = "O painel ainda não está ligado a um servidor."; return; }
    try {
        // mostrar só depois de conferir; quem protege de verdade é o banco
        await Promise.all([carregarResumo(), carregarContas()]);
        $("aviso").textContent = "";
        $("conteudo").hidden = false;
    } catch (erro) { falhou(erro); }
})();
