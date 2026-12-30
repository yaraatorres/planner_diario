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

const formDia = document.getElementById("form-dia");
const formNoite = document.getElementById("form-noite");
const listaDia = document.getElementById("lista-dia");
const listaNoite = document.getElementById("lista-noite");
const seletorData = document.getElementById("data-planejamento");

const totalAtividades = document.getElementById("total-atividades");
const totalConcluidas = document.getElementById("total-concluidas");
const totalPendentes = document.getElementById("total-pendentes");
const porcentagemProgresso = document.getElementById("porcentagem-progresso");
const barraProgresso = document.getElementById("barra-progresso");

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

function atualizarResumo() {
    const planejamento = obterPlanejamento(dataSelecionada);
    const todasAtividades = [...planejamento.dia, ...planejamento.noite];
    const total = todasAtividades.length;
    const concluidas = todasAtividades.filter(a => a.concluida).length;
    const pendentes = total - concluidas;
    const porcentagem = total === 0 ? 0 : Math.round((concluidas / total) * 100);

    totalAtividades.textContent = total;
    totalConcluidas.textContent = concluidas;
    totalPendentes.textContent = pendentes;
    porcentagemProgresso.textContent = porcentagem + "%";
    barraProgresso.style.width = porcentagem + "%";
}

function atualizarCalendario() {
    calendarioMes.innerHTML = "";
    const ano = mesAtual.getFullYear();
    const mes = mesAtual.getMonth();
    mesCalendario.textContent = mesAtual.toLocaleDateString("pt-BR", { month: "long", year: "numeric" });

    // espaços vazios até o dia da semana em que o mês começa (segunda primeiro)
    const vazios = (mesAtual.getDay() + 6) % 7;
    for (let i = 0; i < vazios; i++) calendarioMes.appendChild(document.createElement("span"));

    const totalDias = new Date(ano, mes + 1, 0).getDate();
    for (let dia = 1; dia <= totalDias; dia++) {
        const data = formatarData(new Date(ano, mes, dia));
        const planejamento = planejamentos[data] || { dia: [], noite: [] };

        const cartao = document.createElement("button");
        cartao.type = "button";
        cartao.className = "dia-calendario";
        if (data === obterDataAtual()) cartao.classList.add("hoje");
        if (data === dataSelecionada) cartao.classList.add("selecionado");

        const numero = document.createElement("span");
        numero.className = "numero-dia";
        numero.textContent = dia;

        const indicadores = document.createElement("span");
        indicadores.className = "indicadores-dia";
        const descricao = [];
        [["dia", "durante o dia"], ["noite", "durante a noite"]].forEach(([periodo, texto]) => {
            if (!planejamento[periodo]?.length) return;
            const ponto = document.createElement("i");
            ponto.className = `indicador-${periodo}`;
            indicadores.appendChild(ponto);
            descricao.push(texto);
        });

        cartao.setAttribute("aria-label", `Dia ${dia}${descricao.length ? ", atividades " + descricao.join(" e ") : ""}`);
        cartao.append(numero, indicadores);
        cartao.addEventListener("click", () => {
            selecionarData(data);
            abrirAba("dia");
        });
        calendarioMes.appendChild(cartao);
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

function criarCartao(atividade, periodo, lista) {
    const cartao = document.createElement("div");
    cartao.classList.add("atividade-item");

    if (atividade.concluida) {
        cartao.classList.add("concluida");
    }

    const texto = document.createElement("span");
    texto.textContent = atividade.nome;

    const hora = document.createElement("small");
    hora.textContent = atividade.horario || "Sem horário";
    
    const editar = document.createElement("button");
    editar.type = "button";
    editar.textContent = "Editar";
    editar.classList.add("botao-editar");
    editar.addEventListener("click", () => abrirModalEdicao(atividade));

    const concluir = document.createElement("button");
    concluir.type = "button";
    concluir.textContent = atividade.concluida ? "Desfazer" : "Concluir";
    concluir.addEventListener("click", () => {
        atividade.concluida = !atividade.concluida;
        cartao.classList.toggle("concluida");
        concluir.textContent = atividade.concluida ? "Desfazer" : "Concluir";
        salvarAtividades();
        atualizarResumo();
    });

    const excluir = document.createElement("button");
    excluir.type = "button";
    excluir.textContent = "Excluir";
    excluir.classList.add("botao-excluir");
    excluir.addEventListener("click", () => {
        if (!confirm(`Excluir "${atividade.nome}"?`)) return;
        const listaAtividades = obterPlanejamento(dataSelecionada)[periodo];
        const indice = listaAtividades.indexOf(atividade);
        if (indice !== -1) listaAtividades.splice(indice, 1);
        salvarAtividades();
        cartao.remove();
        atualizarResumo();
        atualizarCalendario();
    });

    cartao.appendChild(texto);
    cartao.appendChild(hora);
    cartao.appendChild(editar);
    cartao.appendChild(concluir);
    cartao.appendChild(excluir);
    lista.appendChild(cartao);
}

function adicionarAtividade(formulario, lista, periodo) {
    formulario.addEventListener("submit", function(event) {
        event.preventDefault();
        const nome = formulario.querySelector("textarea").value.trim();
        const horario = formulario.querySelector('input[type="time"]').value;

        if (nome === "") {
            alert("Digite uma atividade antes de adicionar.");
            return;
        }

        const novaAtividade = { nome: nome, horario: horario, concluida: false };
        const planejamento = obterPlanejamento(dataSelecionada);
        planejamento[periodo].push(novaAtividade);

        salvarAtividades();
        carregarAtividades();
        formulario.reset();
    });
}

function carregarAtividades() {
    listaDia.innerHTML = "";
    listaNoite.innerHTML = "";
    const planejamento = obterPlanejamento(dataSelecionada);

    // ordena por horário; atividades sem horário ficam no fim
    const porHorario = (a, b) => (a.horario || "99:99").localeCompare(b.horario || "99:99");
    [...planejamento.dia].sort(porHorario).forEach(a => criarCartao(a, "dia", listaDia));
    [...planejamento.noite].sort(porHorario).forEach(a => criarCartao(a, "noite", listaNoite));

    atualizarResumo();
    atualizarCalendario();
}


/* ===================================
   NAVEGAÇÃO E EVENTOS GERAIS
=================================== */

botaoMesAnterior.addEventListener("click", () => {
    mesAtual.setMonth(mesAtual.getMonth() - 1);
    atualizarCalendario();
});

botaoProximoMes.addEventListener("click", () => {
    mesAtual.setMonth(mesAtual.getMonth() + 1);
    atualizarCalendario();
});

seletorData.addEventListener("change", () => {
    if (!seletorData.value) return;
    selecionarData(seletorData.value);
});

adicionarAtividade(formDia, listaDia, "dia");
adicionarAtividade(formNoite, listaNoite, "noite");

salvarAtividades();
carregarAtividades();


/* ===================================
   ABAS
=================================== */

function abrirAba(nome) {
    document.querySelectorAll(".botao-aba").forEach(botao => {
        const ativa = botao.dataset.aba === nome;
        botao.classList.toggle("ativo", ativa);
        botao.setAttribute("aria-selected", ativa);
        document.getElementById(`aba-${botao.dataset.aba}`).hidden = !ativa;
    });
    atualizarMini();
}

document.querySelectorAll(".botao-aba").forEach(botao => {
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
    $("anel").style.strokeDashoffset = 100 - (segundosRestantes / duracao(modoAtual)) * 100;
    // a vela derrete conforme o tempo passa e a chama só mexe com o tempo correndo
    $("relogio").style.setProperty("--resta", segundosRestantes / duracao(modoAtual));
    $("relogio").classList.toggle("rodando", rodando);
    $("btn-iniciar").textContent = rodando ? "Pausar" : iniciado ? "Continuar" : "Iniciar";
    $("mini-play").textContent = rodando ? "❚❚" : "▶";
    $("mini-play").setAttribute("aria-label", rodando ? "Pausar" : "Continuar");
    $("carinha").textContent = modoAtual === "pausa" ? "ᴗ ‿ ᴗ" : "◕ ‿ ◕";
    $("relogio").classList.toggle("em-pausa", modoAtual === "pausa");
    ["foco-min", "foco-seg", "pausa-min", "pausa-seg"].forEach(id => $(id).disabled = rodando);
    atualizarMini();
}

function atualizarMini() {
    $("mini").hidden = !iniciado || !$("aba-pomodoro").hidden;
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
$("dock-abrir").addEventListener("click", () => $("dock").classList.remove("fechado"));
$("dock-ocultar").addEventListener("click", () => $("dock").classList.add("fechado"));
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
    try { localStorage.setItem("myDailyPlanner_relogio", estilo); } catch {}
}
document.querySelectorAll("[data-estilo]").forEach(b => b.addEventListener("click", () => escolherEstilo(b.dataset.estilo)));
try { escolherEstilo(localStorage.getItem("myDailyPlanner_relogio") || "fofo"); } catch {}

atualizarDisplay();

document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !$("modal-edicao").hidden) fecharModalEdicao();
});