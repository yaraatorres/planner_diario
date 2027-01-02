/* Ferramentas usadas por todos os testes.
   O planner abre dentro de um iframe, com um relógio que o teste pode adiantar. */

// milissegundos somados ao relógio do planner; precisa ser var, porque o iframe lê parent.desvio
var desvio = 0;
// o que as regras de segurança do site barraram; também precisa ser var
var bloqueios = [];
let W; // window do planner
let D; // document do planner

const resultados = [];
const esperar = ms => new Promise(resolver => setTimeout(resolver, ms));
const E = id => D.getElementById(id);

function ok(nome, passou, detalhe) {
    resultados.push({ nome, passou: Boolean(passou), detalhe: passou ? "" : JSON.stringify(detalhe) });
}

function igual(nome, obtido, esperado) {
    ok(nome, JSON.stringify(obtido) === JSON.stringify(esperado), { obtido, esperado });
}

function perto(nome, obtido, esperado, margem = 4) {
    ok(nome, Math.abs(obtido - esperado) <= margem, { obtido, esperado });
}

/* ===== Abrir e limpar ===== */
function carregarQuadro(id, endereco) {
    let quadro = document.getElementById(id);
    if (!quadro) {
        quadro = document.createElement("iframe");
        quadro.id = id;
        quadro.width = 1200;
        quadro.height = 800;
        document.body.append(quadro);
    }
    return new Promise(resolver => {
        quadro.onload = () => resolver(quadro.contentWindow);
        quadro.src = endereco;
    });
}

const abrirOutraAba = () => carregarQuadro("outra", `/app.html?${Math.random()}`);

async function recarregar() {
    W = await carregarQuadro("principal", `/app.html?${Math.random()}`);
    D = W.document;
}

async function fecharPlanner() {
    for (const quadro of document.querySelectorAll("iframe")) await carregarQuadro(quadro.id, "about:blank");
}

// começa do zero; "antes" pode gravar dados que o planner vai encontrar ao abrir
async function abrirLimpo(antes) {
    await fecharPlanner();
    localStorage.clear();
    sessionStorage.clear();
    antes?.();
    await recarregar();
}

// como se a pessoa já tivesse entrado na conta
const porSessao = (email, mais) => localStorage.setItem("meiaPagina_sessao",
    JSON.stringify({ acesso: email, renovar: "r", vence: Date.now() + 3e6, email, ...mais }));

// como se a pessoa já tivesse aceitado a contagem de uso
const aceitarContagem = () => localStorage.setItem("meiaPagina_cookies", JSON.stringify({ escolha: "sim", quando: Date.now() }));

// depois do código certo, a página vira o planner
async function esperarPlanner() {
    for (let i = 0; i < 100; i++) {
        if (W.location.pathname === "/planner.html" && W.document.readyState === "complete") break;
        await esperar(50);
    }
    D = W.document;
}

/* ===== Relógio ===== */
const avancar = segundos => desvio += segundos * 1000;

// põe o relógio do planner em um horário, contando os dias a partir de hoje
function irPara(horas, minutos, dias = 0) {
    const alvo = new Date();
    alvo.setHours(0, 0, 0, 0);
    alvo.setDate(alvo.getDate() + dias);
    alvo.setHours(horas, minutos, 1);
    desvio = alvo.getTime() - Date.now();
}

/* ===== Ações de quem usa ===== */
function mudar(id, valor) {
    E(id).value = valor;
    E(id).dispatchEvent(new Event("change"));
}

function adicionar(nome, horario = "", periodo = "dia", janela = W) {
    const formulario = janela.document.querySelector(".form-rapido");
    formulario.elements.nome.value = nome;
    formulario.elements.horario.value = horario;
    formulario.elements.periodo.value = periodo;
    formulario.requestSubmit();
}

const cartao = nome => [...D.querySelectorAll("#aba-calendario .atividade-item")]
    .find(c => c.querySelector(".nome-texto").textContent === nome);
const concluir = nome => cartao(nome).querySelector(".marcar").click();

function abrirEdicao(data, nome) {
    W.selecionarData(data);
    cartao(nome).querySelector(".nome-atividade").click();
}

const salvarEdicao = () => E("form-edicao").requestSubmit();
const marcarDiaDaSemana = dia => D.querySelector(`#editar-dias [value="${dia}"]`).click();

// resposta: "sim", "proximos" ou "nao"
async function excluir(data, nome, resposta) {
    W.selecionarData(data);
    cartao(nome).querySelector(".botao-excluir").click();
    D.querySelector(`#confirmar [value=${resposta}]`).click();
    await esperar(20);
}

/* ===== O que está na tela ou guardado ===== */
const guardado = () => JSON.parse(localStorage.getItem("myDailyPlanner"));

// nomes das atividades do dia; as concluídas ganham um asterisco
const nomesDe = data => ["dia", "noite"].flatMap(periodo => W.atividadesDe(data, periodo))
    .map(a => a.nome + (a.concluida ? "*" : ""));

/* ===== Execução ===== */
async function testar(roteiro) {
    try {
        await roteiro();
    } catch (erro) {
        ok("o teste foi até o fim", false, erro.stack);
    }
    igual("as regras de segurança não barram nada do site", bloqueios, []);
    document.title = resultados.every(r => r.passou) ? "Passou" : "Falhou";
    await fetch(`/resultado${location.pathname}`, { method: "POST", body: JSON.stringify(resultados) });
}
