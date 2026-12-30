/* ===================================
   CONTROLE DO MODAL DE EDIÇÃO
=================================== */

let atividadeEmEdicao = null;

function abrirModalEdicao(atividade) {
    atividadeEmEdicao = atividade;
    const modalEdicao = document.getElementById("modal-edicao");
    const inputEditarNome = document.getElementById("editar-nome");
    const inputEditarHorario = document.getElementById("editar-horario");

    if (modalEdicao && inputEditarNome && inputEditarHorario) {
        inputEditarNome.value = atividade.nome;
        inputEditarHorario.value = atividade.horario || "";
        modalEdicao.removeAttribute("hidden");
        inputEditarNome.focus();
    }
}

function fecharModalEdicao() {
    const modalEdicao = document.getElementById("modal-edicao");
    const formEdicao = document.getElementById("form-edicao");
    
    if (modalEdicao) {
        modalEdicao.setAttribute("hidden", "true");
    }
    atividadeEmEdicao = null;
    if (formEdicao) {
        formEdicao.reset();
    }
}

document.addEventListener("DOMContentLoaded", function() {
    const modalEdicao = document.getElementById("modal-edicao");
    const formEdicao = document.getElementById("form-edicao");
    const botaoFecharModal = document.getElementById("fechar-modal");
    const botaoCancelarEdicao = document.getElementById("cancelar-edicao");

    if (botaoFecharModal) {
        botaoFecharModal.addEventListener("click", fecharModalEdicao);
    }
    if (botaoCancelarEdicao) {
        botaoCancelarEdicao.addEventListener("click", fecharModalEdicao);
    }
    if (modalEdicao) {
        modalEdicao.addEventListener("click", function(event) {
            if (event.target === modalEdicao) {
                fecharModalEdicao();
            }
        });
    }

    if (formEdicao) {
        formEdicao.addEventListener("submit", function(event) {
            event.preventDefault();
            if (!atividadeEmEdicao) return;

            const novoNome = document.getElementById("editar-nome").value.trim();
            const novoHorario = document.getElementById("editar-horario").value;

            if (novoNome === "") {
                alert("O nome da atividade não pode ficar vazio.");
                return;
            }

            atividadeEmEdicao.nome = novoNome;
            atividadeEmEdicao.horario = novoHorario;

            salvarAtividades();
            carregarAtividades();
            fecharModalEdicao();
        });
    }
});


/* ===================================
   ELEMENTOS DO PLANNER
=================================== */

const seletorData = document.getElementById("data-planejamento");

const calendarioMes = document.getElementById("calendario-mes");
const mesCalendario = document.getElementById("mes-calendario");
const botaoMesAnterior = document.getElementById("mes-anterior");
const botaoProximoMes = document.getElementById("proximo-mes");


/* ===================================
   FUNÇÕES DE DATA
=================================== */

function obterDataAtual() {
    const hoje = new Date();
    const ano = hoje.getFullYear();
    const mes = String(hoje.getMonth() + 1).padStart(2, "0");
    const dia = String(hoje.getDate()).padStart(2, "0");
    return `${ano}-${mes}-${dia}`;
}

function converterData(data) {
    const [ano, mes, dia] = data.split("-").map(Number);
    return new Date(ano, mes - 1, dia);
}

function formatarData(data) {
    const ano = data.getFullYear();
    const mes = String(data.getMonth() + 1).padStart(2, "0");
    const dia = String(data.getDate()).padStart(2, "0");
    return `${ano}-${mes}-${dia}`;
}

/* ===================================
   ARMAZENAMENTO E DADOS
=================================== */

let dadosSalvos = {};
const bruto = localStorage.getItem("myDailyPlanner");
try {
    dadosSalvos = JSON.parse(bruto || "{}") || {};
} catch {
    // guarda uma cópia antes que os dados sejam sobrescritos
    localStorage.setItem("myDailyPlanner_backup", bruto);
}

let planejamentos;
const formatoAntigo = Array.isArray(dadosSalvos.dia) || Array.isArray(dadosSalvos.noite);

if (formatoAntigo) {
    planejamentos = {};
    planejamentos[obterDataAtual()] = {
        dia: Array.isArray(dadosSalvos.dia) ? dadosSalvos.dia : [],
        noite: Array.isArray(dadosSalvos.noite) ? dadosSalvos.noite : []
    };
} else {
    planejamentos = dadosSalvos;
}

let dataSelecionada = obterDataAtual();
seletorData.value = dataSelecionada;
let mesAtual = converterData(dataSelecionada);
mesAtual.setDate(1);

function obterPlanejamento(data) {
    if (!planejamentos[data]) {
        planejamentos[data] = { dia: [], noite: [] };
    }
    if (!Array.isArray(planejamentos[data].dia)) planejamentos[data].dia = [];
    if (!Array.isArray(planejamentos[data].noite)) planejamentos[data].noite = [];
    return planejamentos[data];
}

function salvarAtividades() {
    localStorage.setItem("myDailyPlanner", JSON.stringify(planejamentos));
}


/* ===================================
   RESUMO E CALENDÁRIO
=================================== */

function preencherTexto(seletor, texto) {
    document.querySelectorAll(seletor).forEach(elemento => elemento.textContent = texto);
}

function atualizarResumo() {
    const planejamento = obterPlanejamento(dataSelecionada);
    const todasAtividades = [...planejamento.dia, ...planejamento.noite];
    const total = todasAtividades.length;
    const concluidas = todasAtividades.filter(a => a.concluida).length;
    const pendentes = total - concluidas;
    const porcentagem = total === 0 ? 0 : Math.round((concluidas / total) * 100);

    preencherTexto("[data-resumo]", total === 0
        ? "Nada planejado ainda"
        : `${concluidas} ${concluidas === 1 ? "concluída" : "concluídas"}, ${pendentes} ${pendentes === 1 ? "pendente" : "pendentes"}`);
    preencherTexto("[data-fracao]", `${concluidas} de ${total}`);
    preencherTexto("[data-porcentagem]", `${porcentagem}%`);
    document.querySelectorAll("[data-barra]").forEach(barra => barra.style.width = porcentagem + "%");
}

// ordena por horário; atividades sem horário ficam no fim
function porHorario(a, b) {
    return (a.horario || "99:99").localeCompare(b.horario || "99:99");
}

const miniCalendario = document.getElementById("mini-calendario");
const MAXIMO_POR_DIA = 2;
const telaEstreita = window.matchMedia("(max-width: 960px), (max-height: 520px)");

function atualizarCalendario() {
    calendarioMes.innerHTML = "";
    miniCalendario.innerHTML = "";
    const ano = mesAtual.getFullYear();
    const mes = mesAtual.getMonth();
    const nomeMes = mesAtual.toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
    mesCalendario.textContent = nomeMes;
    document.getElementById("mini-mes").textContent = nomeMes;

    // espaços vazios até o dia da semana em que o mês começa (segunda primeiro)
    const vazios = (mesAtual.getDay() + 6) % 7;
    for (let i = 0; i < vazios; i++) {
        calendarioMes.appendChild(document.createElement("span"));
        miniCalendario.appendChild(document.createElement("span"));
    }

    const totalDias = new Date(ano, mes + 1, 0).getDate();
    for (let dia = 1; dia <= totalDias; dia++) {
        const data = formatarData(new Date(ano, mes, dia));
        const planejamento = planejamentos[data] || { dia: [], noite: [] };

        const cartao = document.createElement("button");
        cartao.type = "button";
        cartao.className = "dia-calendario";
        if (data === obterDataAtual()) cartao.classList.add("hoje");
        if (data === dataSelecionada) cartao.classList.add("selecionado");
        cartao.setAttribute("aria-pressed", data === dataSelecionada);

        const numero = document.createElement("span");
        numero.className = "numero-dia";
        numero.textContent = dia;

        const atividades = ["dia", "noite"].flatMap(periodo =>
            [...(planejamento[periodo] || [])].sort(porHorario).map(atividade => ({ atividade, periodo })));

        const etiquetas = document.createElement("span");
        etiquetas.className = "etiquetas-dia";
        // com tarefas nos dois períodos, mostra a primeira de cada um
        const primeiraDaNoite = atividades.findIndex(({ periodo }) => periodo === "noite");
        const visiveis = primeiraDaNoite > 0
            ? [atividades[0], atividades[primeiraDaNoite]]
            : atividades.slice(0, MAXIMO_POR_DIA);
        visiveis.forEach(({ atividade, periodo }) => {
            const etiqueta = document.createElement("span");
            etiqueta.className = `etiqueta etiqueta-${periodo}`;
            if (atividade.concluida) etiqueta.classList.add("concluida");
            etiqueta.textContent = atividade.nome;
            etiquetas.appendChild(etiqueta);
        });

        const topo = document.createElement("span");
        topo.className = "topo-dia";
        topo.appendChild(numero);
        if (atividades.length > MAXIMO_POR_DIA) {
            const extras = document.createElement("span");
            extras.className = "extras-dia";
            extras.textContent = `+${atividades.length - MAXIMO_POR_DIA}`;
            topo.appendChild(extras);
        }

        const nomes = atividades.map(({ atividade }) => atividade.nome).join(", ");
        cartao.setAttribute("aria-label", `Dia ${dia}${nomes ? ": " + nomes : ""}`);
        const conteudo = document.createElement("span");
        conteudo.className = "conteudo-dia";
        conteudo.append(topo, etiquetas);
        cartao.append(conteudo);
        cartao.addEventListener("click", () => {
            selecionarData(data);
            calendarioMes.querySelector(".selecionado")?.focus({ preventScroll: true });
        });
        calendarioMes.appendChild(cartao);

        // o mesmo dia, em miniatura, na aba do Pomodoro
        const mini = criarBotao("mini-dia", dia, () => {
            selecionarData(data);
            miniCalendario.querySelector(".selecionado")?.focus({ preventScroll: true });
        });
        mini.classList.toggle("hoje", data === obterDataAtual());
        mini.classList.toggle("selecionado", data === dataSelecionada);
        mini.setAttribute("aria-pressed", data === dataSelecionada);
        mini.setAttribute("aria-label", cartao.getAttribute("aria-label"));
        const pontos = document.createElement("span");
        ["dia", "noite"].forEach(periodo => {
            if (!planejamento[periodo]?.length) return;
            const ponto = document.createElement("i");
            ponto.className = `ponto-${periodo}`;
            pontos.appendChild(ponto);
        });
        mini.appendChild(pontos);
        miniCalendario.appendChild(mini);
    }
}

function selecionarData(data) {
    dataSelecionada = data;
    seletorData.value = data;
    mesAtual = converterData(data);
    mesAtual.setDate(1);
    carregarAtividades();
}


/* ===================================
   GERENCIAMENTO DE ATIVIDADES
=================================== */

function alternarConclusao(atividade) {
    atividade.concluida = !atividade.concluida;
    salvarAtividades();
    carregarAtividades();
    // a lista é redesenhada, então o foco volta para o mesmo botão
    const marcadores = document.querySelectorAll(".aba:not([hidden]) .marcar");
    [...marcadores].find(botao => botao.atividade === atividade)?.focus({ preventScroll: true });
}

// caixa "Tem certeza?": devolve true só quando a pessoa escolhe Sim
const caixaConfirmar = document.getElementById("confirmar");
let responderConfirmacao = null;

function pedirConfirmacao() {
    caixaConfirmar.showModal();
    return new Promise(resolver => responderConfirmacao = resolver);
}

function fecharConfirmacao(resposta) {
    caixaConfirmar.close();
    responderConfirmacao?.(resposta);
    responderConfirmacao = null;
}

caixaConfirmar.addEventListener("submit", event => {
    event.preventDefault();
    fecharConfirmacao(event.submitter?.value === "sim");
});
// Esc ou clicar fora vale como Não
caixaConfirmar.addEventListener("cancel", event => {
    event.preventDefault();
    fecharConfirmacao(false);
});
caixaConfirmar.addEventListener("click", event => {
    if (event.target === caixaConfirmar) fecharConfirmacao(false);
});

async function excluirAtividade(atividade, periodo) {
    const listaAtividades = obterPlanejamento(dataSelecionada)[periodo];
    if (!await pedirConfirmacao()) return;
    const indice = listaAtividades.indexOf(atividade);
    if (indice !== -1) listaAtividades.splice(indice, 1);
    salvarAtividades();
    carregarAtividades();
    document.querySelector(".aba:not([hidden]) .marcar")?.focus({ preventScroll: true });
}

function criarBotao(classe, texto, acao) {
    const botao = document.createElement("button");
    botao.type = "button";
    botao.className = classe;
    botao.textContent = texto;
    botao.addEventListener("click", acao);
    return botao;
}

function criarCartao(atividade, periodo, lista) {
    const cartao = document.createElement("div");
    cartao.className = "atividade-item";
    cartao.classList.toggle("concluida", Boolean(atividade.concluida));

    const marcar = criarBotao("marcar", "", () => alternarConclusao(atividade));
    marcar.atividade = atividade;
    marcar.setAttribute("aria-pressed", Boolean(atividade.concluida));
    marcar.setAttribute("aria-label", `Concluir ${atividade.nome}`);

    const nome = criarBotao("nome-atividade", atividade.nome, () => abrirModalEdicao(atividade));
    nome.title = "Editar atividade";

    const hora = document.createElement("small");
    hora.textContent = atividade.horario || "";

    const excluir = criarBotao("botao-excluir", "\u00d7", () => excluirAtividade(atividade, periodo));
    excluir.setAttribute("aria-label", `Excluir ${atividade.nome}`);

    cartao.append(marcar, nome, hora, excluir);
    lista.appendChild(cartao);
}

function preencherLista(lista, atividades, periodo) {
    lista.innerHTML = "";
    [...atividades].sort(porHorario).forEach(a => criarCartao(a, periodo, lista));
    if (atividades.length === 0) {
        const vazio = document.createElement("p");
        vazio.className = "lista-vazia";
        vazio.textContent = "Nenhuma atividade.";
        lista.appendChild(vazio);
    }
}

function carregarAtividades() {
    const planejamento = obterPlanejamento(dataSelecionada);
    document.querySelectorAll("[data-lista]").forEach(lista =>
        preencherLista(lista, planejamento[lista.dataset.lista], lista.dataset.lista));

    const titulo = converterData(dataSelecionada).toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" });
    preencherTexto("[data-titulo-dia]", titulo.replace("-feira", ""));

    atualizarResumo();
    atualizarCalendario();
    atualizarSemana();
    avisarRolagem();
}

// esmaece o fim das listas que têm mais itens do que cabem na tela
function avisarRolagem() {
    document.querySelectorAll(".rolavel").forEach(area =>
        area.classList.toggle("tem-mais", area.scrollHeight - area.scrollTop - area.clientHeight > 4));
}
document.addEventListener("scroll", avisarRolagem, true);
window.addEventListener("resize", avisarRolagem);

// todos os formulários de nova atividade gravam no dia selecionado
document.querySelectorAll(".form-rapido").forEach(formulario => {
    formulario.addEventListener("submit", event => {
        event.preventDefault();
        const { nome, horario, periodo } = formulario.elements;
        if (nome.value.trim() === "") return;
        obterPlanejamento(dataSelecionada)[periodo.value].push({ nome: nome.value.trim(), horario: horario.value, concluida: false });
        salvarAtividades();
        carregarAtividades();
        nome.value = horario.value = "";
        nome.focus();
    });
});


/* ===================================
   MEU DIA E SEMANA
=================================== */

function somarDias(data, dias) {
    const nova = converterData(data);
    nova.setDate(nova.getDate() + dias);
    return formatarData(nova);
}

function atualizarSemana() {
    const colunas = document.getElementById("semana-colunas");
    const formulario = document.getElementById("form-semana");
    const segunda = somarDias(dataSelecionada, -((converterData(dataSelecionada).getDay() + 6) % 7));
    const dias = Array.from({ length: 7 }, (_, i) => somarDias(segunda, i));

    const diaEMes = data => converterData(data).toLocaleDateString("pt-BR", { day: "numeric", month: "long" });
    document.getElementById("semana-titulo").textContent = `${diaEMes(dias[0])} a ${diaEMes(dias[6])}`;

    // guarda o formulário fora das colunas antes de redesenhá-las, sem perder o que foi digitado
    colunas.after(formulario);
    colunas.innerHTML = "";
    colunas.style.setProperty("--colunas", dias.map(data => data === dataSelecionada ? "2.3fr" : "1fr").join(" "));

    dias.forEach(data => {
        const aberta = data === dataSelecionada;
        const planejamento = planejamentos[data] || {};
        const coluna = document.createElement("section");
        coluna.className = "coluna-dia";
        coluna.classList.toggle("aberta", aberta);
        coluna.classList.toggle("hoje", data === obterDataAtual());

        const abrir = focarFormulario => {
            selecionarData(data);
            const alvo = focarFormulario ? "#form-semana input" : ".coluna-dia.aberta .coluna-titulo";
            document.querySelector(alvo).focus();
        };

        const titulo = criarBotao("coluna-titulo", "", () => abrir(false));
        titulo.setAttribute("aria-pressed", aberta);
        const nomeDia = document.createElement("span");
        nomeDia.className = "completo";
        const semana = converterData(data).toLocaleDateString("pt-BR", { weekday: "long" }).replace("-feira", "");
        nomeDia.textContent = data === obterDataAtual() ? `Hoje, ${semana}` : semana;
        const numero = document.createElement("strong");
        numero.textContent = converterData(data).getDate();
        const nomeCurto = document.createElement("span");
        nomeCurto.className = "curto";
        nomeCurto.textContent = semana.slice(0, 3);
        titulo.append(nomeDia, nomeCurto, numero);
        coluna.appendChild(titulo);

        const conteudo = document.createElement("div");
        conteudo.className = "coluna-conteudo";
        const listas = document.createElement("div");
        listas.className = "coluna-listas rolavel";
        conteudo.appendChild(listas);
        coluna.appendChild(conteudo);

        ["dia", "noite"].forEach(periodo => {
            const atividades = planejamento[periodo] || [];
            if (aberta) {
                const subtitulo = document.createElement("h3");
                subtitulo.textContent = periodo === "dia" ? "Durante o dia" : "Durante a noite";
                const lista = document.createElement("div");
                lista.className = `lista-${periodo}`;
                preencherLista(lista, atividades, periodo);
                const grupo = document.createElement("div");
                grupo.append(subtitulo, lista);
                listas.appendChild(grupo);
                return;
            }
            [...atividades].sort(porHorario).forEach(atividade => {
                const etiqueta = criarBotao(`etiqueta-semana etiqueta-${periodo}`, "", () => abrir(false));
                etiqueta.classList.toggle("concluida", Boolean(atividade.concluida));
                const hora = document.createElement("small");
                hora.textContent = atividade.horario || "Sem horário";
                const nome = document.createElement("span");
                nome.textContent = atividade.nome;
                etiqueta.append(hora, nome);
                listas.appendChild(etiqueta);
            });
        });

        if (aberta) conteudo.appendChild(formulario);
        else listas.appendChild(criarBotao("adicionar-dia", "Adicionar", () => abrir(true)));
        colunas.appendChild(coluna);
    });
}


/* ===================================
   NAVEGAÇÃO E EVENTOS GERAIS
=================================== */

botaoMesAnterior.addEventListener("click", () => {
    mesAtual.setMonth(mesAtual.getMonth() - 1);
    atualizarCalendario();
});

document.getElementById("mini-mes-anterior").addEventListener("click", () => botaoMesAnterior.click());
document.getElementById("mini-mes-proximo").addEventListener("click", () => botaoProximoMes.click());
document.getElementById("semana-anterior").addEventListener("click", () => selecionarData(somarDias(dataSelecionada, -7)));
document.getElementById("proxima-semana").addEventListener("click", () => selecionarData(somarDias(dataSelecionada, 7)));
document.getElementById("semana-hoje").addEventListener("click", () => selecionarData(obterDataAtual()));

botaoProximoMes.addEventListener("click", () => {
    mesAtual.setMonth(mesAtual.getMonth() + 1);
    atualizarCalendario();
});

seletorData.addEventListener("change", () => {
    if (!seletorData.value) return;
    selecionarData(seletorData.value);
});


salvarAtividades();
carregarAtividades();


/* ===================================
   ABAS
=================================== */

function abrirAba(nome) {
    document.querySelectorAll("[data-aba]").forEach(botao => {
        const ativa = botao.dataset.aba === nome;
        botao.classList.toggle("ativo", ativa);
        botao.setAttribute("aria-selected", ativa);
        document.getElementById(`aba-${botao.dataset.aba}`).hidden = !ativa;
    });
    atualizarMini();
    avisarRolagem();
}

document.querySelectorAll("[data-aba]").forEach(botao => {
    botao.addEventListener("click", () => abrirAba(botao.dataset.aba));
});


/* ===================================
   POMODORO
=================================== */

const $ = id => document.getElementById(id);
let modoAtual = "foco";
let temporizadorId = null;
let segundosRestantes = 25 * 60;
let fim = 0;
let iniciado = false;
let audioCtx = null;

function limitar(input) {
    const n = Math.floor(Number(input.value)) || 0;
    input.value = Math.min(Math.max(n, 0), Number(input.max));
    return Number(input.value);
}

function duracao(modo) {
    const total = limitar($(`${modo}-min`)) * 60 + limitar($(`${modo}-seg`));
    return Math.max(total, 1);
}

function formatarTempo(s) {
    return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

function atualizarDisplay() {
    const texto = formatarTempo(segundosRestantes);
    const rodando = temporizadorId !== null;
    $("tempo-display").textContent = texto;
    $("mini-tempo").textContent = texto;
    preencherTexto("[data-tempo]", texto);
    $("anel").style.strokeDashoffset = 100 - (segundosRestantes / duracao(modoAtual)) * 100;
    // a vela derrete conforme o tempo passa e a chama só mexe com o tempo correndo
    $("relogio").style.setProperty("--resta", segundosRestantes / duracao(modoAtual));
    $("relogio").classList.toggle("rodando", rodando);
    const acao = rodando ? "Pausar" : iniciado ? "Continuar" : "Iniciar";
    $("btn-iniciar").textContent = acao;
    preencherTexto("[data-iniciar]", acao);
    $("mini-play").textContent = rodando ? "❚❚" : "▶";
    $("mini-play").setAttribute("aria-label", rodando ? "Pausar" : "Continuar");
    $("carinha").textContent = modoAtual === "pausa" ? "ᴗ ‿ ᴗ" : "◕ ‿ ◕";
    $("relogio").classList.toggle("em-pausa", modoAtual === "pausa");
    ["foco-min", "foco-seg", "pausa-min", "pausa-seg"].forEach(id => $(id).disabled = rodando);
    atualizarMini();
}

function atualizarMini() {
    // em telas largas o tempo já aparece ao lado, em todas as abas
    $("mini").hidden = !iniciado || !$("aba-pomodoro").hidden || !telaEstreita.matches;
    if (!$("mini").hidden && $("mini").style.left) moverMini($("mini").offsetLeft, $("mini").offsetTop);
}

function tocarAviso() {
    [0, 0.25, 0.5].forEach((atraso, i) => {
        const nota = audioCtx.createOscillator();
        const ganho = audioCtx.createGain();
        const t = audioCtx.currentTime + atraso;
        nota.frequency.value = [523, 659, 784][i];
        ganho.gain.setValueAtTime(0.2, t);
        ganho.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
        nota.connect(ganho).connect(audioCtx.destination);
        nota.start(t);
        nota.stop(t + 0.4);
    });
}

function prepararAudio() {
    audioCtx = audioCtx || new AudioContext();
    audioCtx.resume();
}

function pausar() {
    clearInterval(temporizadorId);
    temporizadorId = null;
    atualizarDisplay();
}

function iniciar() {
    prepararAudio();
    iniciado = true;
    fim = Date.now() + segundosRestantes * 1000;
    temporizadorId = setInterval(() => {
        segundosRestantes = Math.max(0, Math.ceil((fim - Date.now()) / 1000));
        if (segundosRestantes === 0) {
            modoAtual = modoAtual === "foco" ? "pausa" : "foco";
            segundosRestantes = duracao(modoAtual);
            fim = Date.now() + segundosRestantes * 1000;
            $("status-pomodoro").textContent = modoAtual === "pausa" ? "Hora da pausa" : "Hora de focar";
            tocarAviso();
        }
        atualizarDisplay();
    }, 250);
    $("status-pomodoro").textContent = modoAtual === "pausa" ? "Hora da pausa" : "Hora de focar";
    atualizarDisplay();
}

function alternar() {
    temporizadorId === null ? iniciar() : pausar();
}

function zerar() {
    iniciado = false;
    modoAtual = "foco";
    segundosRestantes = duracao("foco");
    $("status-pomodoro").textContent = "Pronto para focar";
    pausar();
}

$("btn-iniciar").addEventListener("click", alternar);
$("mini-play").addEventListener("click", alternar);
$("btn-resetar").addEventListener("click", zerar);
document.querySelectorAll("[data-iniciar]").forEach(b => b.addEventListener("click", alternar));
document.querySelectorAll("[data-zerar]").forEach(b => b.addEventListener("click", zerar));
["foco", "pausa"].forEach(modo => ["min", "seg"].forEach(parte => {
    $(`${modo}-${parte}`).addEventListener("change", () => {
        const total = duracao(modo);
        if (modo === modoAtual) segundosRestantes = total;
        atualizarDisplay();
    });
}));

/* ===== Mini relógio arrastável (mouse e toque) ===== */
let arraste = null;
let arrastou = false;

function moverMini(x, y) {
    const mini = $("mini");
    mini.style.left = `${Math.max(0, Math.min(x, document.documentElement.clientWidth - mini.offsetWidth))}px`;
    mini.style.top = `${Math.max(0, Math.min(y, window.innerHeight - mini.offsetHeight))}px`;
    mini.style.right = mini.style.bottom = "auto";
}

$("mini").addEventListener("pointerdown", e => {
    arrastou = false;
    arraste = { x: e.clientX, y: e.clientY, left: $("mini").offsetLeft, top: $("mini").offsetTop };
});
document.addEventListener("pointermove", e => {
    if (!arraste) return;
    const dx = e.clientX - arraste.x;
    const dy = e.clientY - arraste.y;
    if (Math.abs(dx) + Math.abs(dy) > 6) arrastou = true;
    if (arrastou) moverMini(arraste.left + dx, arraste.top + dy);
});
["pointerup", "pointercancel"].forEach(t => document.addEventListener(t, () => arraste = null));
// um arraste não deve contar como clique
$("mini").addEventListener("click", e => {
    if (arrastou) e.stopPropagation();
    arrastou = false;
}, true);
$("mini-tempo").addEventListener("click", () => abrirAba("pomodoro"));
window.addEventListener("resize", atualizarMini);

/* ===== Player de sons: ocultar, diminuir e maximizar ===== */
// o player só muda de tamanho; o iframe nunca é recriado, então o som continua
function mostrarDock(aberto) {
    $("dock").classList.toggle("fechado", !aberto);
    $("dock-abrir").setAttribute("aria-expanded", aberto);
}
$("dock-abrir").addEventListener("click", () => mostrarDock($("dock").classList.contains("fechado")));
$("dock-ocultar").addEventListener("click", () => {
    mostrarDock(false);
    $("dock-abrir").focus();
});
$("dock-tamanho").addEventListener("click", () => {
    const pequeno = $("dock").classList.toggle("pequeno");
    $("dock-tamanho").textContent = pequeno ? "Maximizar" : "Diminuir";
});

// alterna o player visível; o outro continua tocando
document.querySelectorAll("[data-player]").forEach(botao => {
    botao.addEventListener("click", () => {
        document.querySelectorAll("[data-player]").forEach(b => {
            const ativo = b === botao;
            b.setAttribute("aria-pressed", ativo);
            $(`player-${b.dataset.player}`).classList.toggle("inativo", !ativo);
        });
        $("dock-fonte").href = $(`player-${botao.dataset.player}`).src;
    });
});

/* ===== Estilo do relógio: fofo ou vela ===== */
function escolherEstilo(estilo) {
    $("relogio").classList.toggle("estilo-vela", estilo === "vela");
    document.querySelectorAll("[data-estilo]").forEach(b => b.setAttribute("aria-pressed", b.dataset.estilo === estilo));
    try { localStorage.setItem("myDailyPlanner_estiloRelogio", estilo); } catch {}
}
document.querySelectorAll("[data-estilo]").forEach(b => b.addEventListener("click", () => escolherEstilo(b.dataset.estilo)));
try { escolherEstilo(localStorage.getItem("myDailyPlanner_estiloRelogio") || "vela"); } catch {}

atualizarDisplay();

document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !$("modal-edicao").hidden) fecharModalEdicao();
});