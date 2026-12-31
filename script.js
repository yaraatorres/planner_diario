/* ===================================
   CONTROLE DO MODAL DE EDIÇÃO
=================================== */

// { atividade, data, periodo }: a atividade aberta e onde ela está guardada
let atividadeEmEdicao = null;

function abrirModalEdicao(atividade, periodo) {
    atividadeEmEdicao = { atividade, data: dataSelecionada, periodo, botao: document.activeElement };
    const modalEdicao = document.getElementById("modal-edicao");
    const inputEditarNome = document.getElementById("editar-nome");
    const inputEditarHorario = document.getElementById("editar-horario");

    if (modalEdicao && inputEditarNome && inputEditarHorario) {
        inputEditarNome.value = atividade.nome;
        inputEditarHorario.value = atividade.horario || "";
        document.getElementById("editar-data").value = dataSelecionada;
        document.getElementById("editar-periodo").value = periodo;
        const serie = serieDe(atividade);
        document.getElementById("campo-alcance").hidden = !serie;
        document.getElementById("editar-alcance").value = serie ? "dia" : "proximos";
        marcarDias(serie ? serie.dias : []);
        mostrarRepeticao();
        modalEdicao.removeAttribute("hidden");
        bloquearFundo(true);
        inputEditarNome.focus();
    }
}

// com a janela aberta, o teclado não alcança o que está atrás dela
function bloquearFundo(bloquear) {
    document.querySelectorAll("body > header, body > main, body > footer, #mini, #musica")
        .forEach(parte => parte.inert = bloquear);
}

/* Dias da semana em que a atividade se repete (0 = domingo, como em getDay) */
const caixasDeDias = () => [...document.querySelectorAll("#editar-dias input")];
const diasMarcados = () => caixasDeDias().filter(c => c.checked).map(c => Number(c.value));

function marcarDias(dias) {
    caixasDeDias().forEach(c => c.checked = dias.includes(Number(c.value)));
}

// mudar "só neste dia" não mexe na repetição, então os dias da semana somem
function mostrarRepeticao() {
    document.getElementById("editar-dias").hidden = document.getElementById("editar-alcance").value === "dia";
}

function fecharModalEdicao() {
    const modalEdicao = document.getElementById("modal-edicao");
    const formEdicao = document.getElementById("form-edicao");
    
    if (modalEdicao) {
        modalEdicao.setAttribute("hidden", "true");
    }
    bloquearFundo(false);
    // o foco volta para a atividade; depois de salvar, a lista foi redesenhada
    if (atividadeEmEdicao) {
        const { botao, editada } = atividadeEmEdicao;
        const marcadores = [...document.querySelectorAll(".aba:not([hidden]) .marcar")];
        const marcar = marcadores.find(m => m.atividade === editada) || marcadores[0];
        (botao?.isConnected ? botao : marcar?.nextElementSibling)?.focus({ preventScroll: true });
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

    document.getElementById("editar-alcance").addEventListener("change", mostrarRepeticao);
    document.getElementById("todo-dia").addEventListener("click", () =>
        marcarDias(diasMarcados().length === 7 ? [] : [0, 1, 2, 3, 4, 5, 6]));
    // repete só na quinta e a data foi para terça: a repetição acompanha
    const campoData = document.getElementById("editar-data");
    let diaAnterior = null;
    campoData.addEventListener("focus", () => diaAnterior = campoData.value);
    campoData.addEventListener("change", () => {
        if (!campoData.value || !campoData.validity.valid) return;
        const dias = diasMarcados();
        if (diaAnterior && dias.length === 1 && dias[0] === converterData(diaAnterior).getDay()) {
            marcarDias([converterData(campoData.value).getDay()]);
        }
        diaAnterior = campoData.value;
    });

    if (formEdicao) {
        formEdicao.addEventListener("submit", function(event) {
            event.preventDefault();
            if (!atividadeEmEdicao) return;

            const novoNome = document.getElementById("editar-nome").value.trim();
            const novoHorario = document.getElementById("editar-horario").value;
            const novaData = document.getElementById("editar-data").value;
            const novoPeriodo = document.getElementById("editar-periodo").value;

            if (novoNome === "") {
                alert("O nome da atividade não pode ficar vazio.");
                return;
            }

            verificarLembretes();
            const { atividade, data, periodo } = atividadeEmEdicao;
            fecharAviso(chaveDoLembrete(data, atividade));
            const serie = serieDe(atividade);
            const soEsteDia = serie && document.getElementById("editar-alcance").value === "dia";
            fixarOcorrencia(atividade, data, periodo);
            const origem = obterPlanejamento(data)[periodo];
            const destino = obterPlanejamento(novaData)[novoPeriodo];
            const indice = acharIndice(origem, atividade);
            const editada = { ...(origem[indice] || atividade), nome: novoNome, horario: novoHorario };
            if (indice !== -1 && origem === destino) {
                origem[indice] = editada;
            } else {
                if (indice !== -1) origem.splice(indice, 1);
                destino.push(editada);
            }
            if (!soEsteDia) trocarRepeticao(editada, serie, data, novaData, novoPeriodo, diasMarcados());
            else if (novaData !== data) delete editada.repeticao;
            atividadeEmEdicao.editada = editada;

            salvarAtividades();
            ignorarHorariosPassados();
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

let ultimoSalvo = bruto;

let falhouAoSalvar = false;

function salvarAtividades() {
    const texto = JSON.stringify(planejamentos);
    try {
        localStorage.setItem("myDailyPlanner", texto);
        ultimoSalvo = texto;
        if (falhouAoSalvar) fecharAviso("salvar");
        falhouAoSalvar = false;
    } catch {
        falhouAoSalvar = true;
        // na abertura da página, os avisos ainda não estão prontos
        setTimeout(() => falhouAoSalvar && mostrarAviso("salvar", "Não consegui salvar",
            "O navegador está sem espaço ou bloqueou os dados. Baixe uma cópia antes de fechar o planner.", false));
    }
}

// outra aba do navegador salvou: usa os dados dela, para uma não apagar o que a outra fez
function lerDeOutraAba() {
    const atual = localStorage.getItem("myDailyPlanner");
    if (!atual || atual === ultimoSalvo) return;
    let dados;
    try { dados = JSON.parse(atual); } catch { return; }
    if (!dados || typeof dados !== "object") return;
    planejamentos = dados;
    ultimoSalvo = atual;
    carregarAtividades();
}
window.addEventListener("storage", event => {
    if (event.key === "myDailyPlanner") lerDeOutraAba();
});
// uma aba que ficou congelada em segundo plano pode ter perdido o aviso
window.addEventListener("pageshow", lerDeOutraAba);
document.addEventListener("visibilitychange", () => document.hidden || lerDeOutraAba());

// se os dados vieram de outra aba, o objeto é outro: procura pelo conteúdo
function acharIndice(lista, atividade) {
    const indice = lista.indexOf(atividade);
    return indice !== -1 ? indice : lista.findIndex(a => a.nome === atividade.nome && a.horario === atividade.horario);
}


/* ===================================
   ATIVIDADES QUE SE REPETEM
   Cada repetição é uma regra em planejamentos.repeticoes:
   { id, nome, horario, periodo, dias, inicio, fim, excecoes, origem }
   Os dias são calculados na hora de mostrar. Ao concluir, editar ou excluir um deles,
   aquele dia vira uma atividade comum (com "repeticao" = id) e entra em excecoes.
=================================== */

function obterRepeticoes() {
    if (!Array.isArray(planejamentos.repeticoes)) planejamentos.repeticoes = [];
    return planejamentos.repeticoes;
}

function serieDe(atividade) {
    return atividade.repeticao ? obterRepeticoes().find(r => r.id === atividade.repeticao) : undefined;
}

function aconteceEm(regra, data) {
    return regra.inicio <= data && (!regra.fim || data <= regra.fim)
        && regra.dias.includes(converterData(data).getDay()) && !regra.excecoes.includes(data);
}

// tudo o que aparece no dia: o que foi gravado nele mais o que se repete
function atividadesDe(data, periodo) {
    const regras = obterRepeticoes();
    const gravadas = planejamentos[data]?.[periodo] || [];
    const repetidas = regras.filter(r => r.periodo === periodo && aconteceEm(r, data))
        .map(r => ({ nome: r.nome, horario: r.horario, concluida: false, repeticao: r.id, calculada: true }));
    // as repetidas ficam sempre na mesma ordem, para não pularem de lugar ao concluir
    const ordem = a => a.repeticao ? regras.findIndex(r => r.id === a.repeticao) : -1;
    return [...gravadas, ...repetidas].sort((a, b) => ordem(a) - ordem(b));
}

// grava no dia uma atividade que só era calculada, para poder mudar só ela
function fixarOcorrencia(atividade, data, periodo) {
    if (!atividade.calculada) return;
    delete atividade.calculada;
    const regra = serieDe(atividade);
    if (!regra || regra.excecoes.includes(data)) return;
    regra.excecoes.push(data);
    obterPlanejamento(data)[periodo].push(atividade);
}

// a repetição deixa de valer a partir da data; o que veio antes continua no histórico
function encerrarRepeticao(regra, data) {
    const vespera = somarDias(data, -1);
    if (!regra.fim || regra.fim > vespera) regra.fim = vespera;
    if (regra.fim < regra.inicio) planejamentos.repeticoes = obterRepeticoes().filter(r => r !== regra);
}

// atividades já gravadas que pertencem à repetição, da data em diante
function gravadasDaSerie(id, desde) {
    return Object.keys(planejamentos).filter(data => /^\d{4}-/.test(data) && data >= desde).flatMap(data =>
        ["dia", "noite"].flatMap(periodo => (planejamentos[data][periodo] || [])
            .filter(a => a.repeticao === id).map(atividade => ({ data, periodo, atividade }))));
}

function criarId() {
    return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

// aplica os dias escolhidos no modal à atividade e às próximas
function trocarRepeticao(atividade, antiga, data, novaData, periodo, dias) {
    const fim = antiga?.fim;
    const corte = data < novaData ? data : novaData;
    if (antiga) encerrarRepeticao(antiga, corte);
    delete atividade.repeticao;
    if (dias.length === 0) return;

    const regra = {
        id: criarId(),
        nome: atividade.nome, horario: atividade.horario, periodo, dias, inicio: novaData,
        excecoes: [...new Set([data, novaData, ...(antiga?.excecoes || [])])].filter(d => d >= novaData),
        origem: antiga ? [...(antiga.origem || []), antiga.id] : []
    };
    if (fim) regra.fim = fim;
    if (antiga) gravadasDaSerie(antiga.id, corte).forEach(g => g.atividade.repeticao = regra.id);
    atividade.repeticao = regra.id;
    obterRepeticoes().push(regra);
}


/* ===================================
   PENDÊNCIAS DOS DIAS ANTERIORES
=================================== */

const CHAVE_PENDENCIAS = "myDailyPlanner_pendencias";
const DIAS_DE_PENDENCIA = 7;

// as que se repetem ficam de fora: elas já voltam sozinhas
function buscarPendencias() {
    const hoje = obterDataAtual();
    let desde = somarDias(hoje, -DIAS_DE_PENDENCIA);
    try {
        const dispensadas = localStorage.getItem(CHAVE_PENDENCIAS);
        if (dispensadas > desde) desde = dispensadas;
    } catch {}
    const achadas = [];
    for (let data = desde; data < hoje; data = somarDias(data, 1)) {
        ["dia", "noite"].forEach(periodo => (planejamentos[data]?.[periodo] || []).forEach(atividade => {
            if (!atividade.concluida && !serieDe(atividade)) achadas.push({ data, periodo, atividade });
        }));
    }
    return achadas;
}

function trazerPendencias() {
    verificarLembretes();
    const hoje = obterPlanejamento(obterDataAtual());
    buscarPendencias().forEach(({ data, periodo, atividade }) => {
        const lista = planejamentos[data][periodo];
        lista.splice(lista.indexOf(atividade), 1);
        hoje[periodo].push(atividade);
    });
    salvarAtividades();
    ignorarHorariosPassados();
    carregarAtividades();
    document.querySelector(".aba:not([hidden]) .marcar")?.focus({ preventScroll: true });
}

// "Deixar lá": não pergunta de novo sobre os dias que já passaram
function dispensarPendencias() {
    try { localStorage.setItem(CHAVE_PENDENCIAS, obterDataAtual()); } catch {}
    carregarAtividades();
}

function mostrarPendencias() {
    document.querySelectorAll(".pendencias").forEach(aviso => aviso.remove());
    if (dataSelecionada !== obterDataAtual()) return;
    const pendencias = buscarPendencias();
    if (pendencias.length === 0) return;
    const soDeOntem = pendencias.every(p => p.data === somarDias(dataSelecionada, -1));
    document.querySelectorAll(".listas-lateral, .aberta .coluna-listas").forEach(area => {
        const aviso = document.createElement("div");
        aviso.className = "pendencias";
        const texto = document.createElement("p");
        texto.textContent = `${pendencias.length} ${pendencias.length === 1 ? "pendente" : "pendentes"} ${soDeOntem ? "de ontem" : "dos últimos dias"}`;
        texto.title = pendencias.map(p => p.atividade.nome).join(", ");
        aviso.append(texto,
            criarBotao("trazer", "Trazer para hoje", trazerPendencias),
            criarBotao("deixar", "Deixar lá", dispensarPendencias));
        area.prepend(aviso);
    });
}


/* ===================================
   FOCO NAS ATIVIDADES
   O tempo do Pomodoro soma na atividade escolhida (foco, em segundos, e ciclos) e no
   total do dia: planejamentos.focos = { "2027-01-31": { segundos, ciclos } }
=================================== */

let alvoId = null;
let opcoesAlvo = [];

function obterFocos() {
    const focos = planejamentos.focos;
    if (!focos || typeof focos !== "object" || Array.isArray(focos)) planejamentos.focos = {};
    return planejamentos.focos;
}

function acharAlvo() {
    if (!alvoId) return null;
    for (const data of Object.keys(planejamentos)) {
        if (!/^\d{4}-/.test(data)) continue;
        for (const periodo of ["dia", "noite"]) {
            const atividade = (planejamentos[data][periodo] || []).find(a => a.id === alvoId);
            if (atividade) return { atividade, data, periodo };
        }
    }
    return null;
}

// a lista "Focar em" mostra o que falta no dia selecionado e a atividade já escolhida
function atualizarAlvo() {
    const alvo = acharAlvo();
    if (!alvo) alvoId = null;
    opcoesAlvo = ["dia", "noite"].flatMap(periodo => atividadesDe(dataSelecionada, periodo).sort(porHorario)
        .filter(a => !a.concluida).map(atividade => ({ atividade, data: dataSelecionada, periodo })));
    if (alvo && !opcoesAlvo.some(o => o.atividade === alvo.atividade)) opcoesAlvo.unshift(alvo);
    document.getElementById("alvo").replaceChildren(new Option("Nenhuma atividade", ""),
        ...opcoesAlvo.map(({ atividade }, i) => {
            const escolhida = Boolean(alvoId) && atividade.id === alvoId;
            return new Option(atividade.nome, i, escolhida, escolhida);
        }));
}

function escolherAlvo(opcao) {
    // o tempo até aqui fica com a atividade anterior
    registrarFoco();
    alvoId = null;
    if (opcao) {
        const { atividade, data, periodo } = opcao;
        fixarOcorrencia(atividade, data, periodo);
        const lista = obterPlanejamento(data)[periodo];
        const escolhida = lista[acharIndice(lista, atividade)];
        if (escolhida) {
            escolhida.id = escolhida.id || criarId();
            alvoId = escolhida.id;
            salvarAtividades();
        }
    }
    carregarAtividades();
    guardarPomodoro();
}

function formatarFoco(segundos) {
    const minutos = Math.floor((segundos || 0) / 60);
    if (minutos < 60) return `${minutos} min`;
    return `${Math.floor(minutos / 60)} h${minutos % 60 ? ` ${minutos % 60} min` : ""}`;
}

function textoFoco(atividade) {
    return atividade.foco >= 60 ? `${formatarFoco(atividade.foco)} de foco` : "";
}

// atualiza os cartões sem redesenhar a lista, para não tirar o foco do teclado
function atualizarFocoNosCartoes() {
    document.querySelectorAll(".atividade-item").forEach(cartao =>
        cartao.querySelector(".foco-atividade").textContent = textoFoco(cartao.querySelector(".marcar").atividade));
}


/* ===================================
   RESUMO E CALENDÁRIO
=================================== */

function preencherTexto(seletor, texto) {
    document.querySelectorAll(seletor).forEach(elemento => elemento.textContent = texto);
}

function atualizarResumo() {
    const todasAtividades = [...atividadesDe(dataSelecionada, "dia"), ...atividadesDe(dataSelecionada, "noite")];
    const total = todasAtividades.length;
    const concluidas = todasAtividades.filter(a => a.concluida).length;
    const pendentes = total - concluidas;

    preencherTexto("[data-resumo]", total === 0
        ? "Nada planejado ainda"
        : `${concluidas} ${concluidas === 1 ? "concluída" : "concluídas"}, ${pendentes} ${pendentes === 1 ? "pendente" : "pendentes"}`);
    preencherTexto("[data-fracao]", `${concluidas} de ${total}`);
}

// ordena por horário; atividades sem horário ficam no fim
function porHorario(a, b) {
    return (a.horario || "99:99").localeCompare(b.horario || "99:99");
}

const MAXIMO_POR_DIA = 2;
const telaEstreita = window.matchMedia("(max-width: 960px), (max-height: 520px)");

function atualizarCalendario() {
    calendarioMes.innerHTML = "";
    const ano = mesAtual.getFullYear();
    const mes = mesAtual.getMonth();
    const nomeMes = mesAtual.toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
    mesCalendario.textContent = nomeMes;

    // espaços vazios até o dia da semana em que o mês começa (segunda primeiro)
    const vazios = (mesAtual.getDay() + 6) % 7;
    for (let i = 0; i < vazios; i++) {
        calendarioMes.appendChild(document.createElement("span"));
    }

    const totalDias = new Date(ano, mes + 1, 0).getDate();
    for (let dia = 1; dia <= totalDias; dia++) {
        const data = formatarData(new Date(ano, mes, dia));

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
            atividadesDe(data, periodo).sort(porHorario).map(atividade => ({ atividade, periodo })));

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
    }
}

function selecionarData(data) {
    dataSelecionada = data;
    seletorData.value = data;
    mesAtual = converterData(data);
    mesAtual.setDate(1);
    carregarAtividades();
}

// planner aberto na virada da meia-noite: quem estava em "hoje" passa para o novo dia
let hojeVisto = obterDataAtual();

function verificarViradaDoDia() {
    const hoje = obterDataAtual();
    if (hoje === hojeVisto) return;
    const estavaEmHoje = dataSelecionada === hojeVisto;
    hojeVisto = hoje;
    // com um texto pela metade, não troca o dia para a atividade não ir parar na data errada
    const escrevendo = [...document.querySelectorAll(".form-rapido")].some(f => f.elements.nome.value.trim());
    if (estavaEmHoje && !escrevendo) selecionarData(hoje);
    else carregarAtividades();
}
setInterval(verificarViradaDoDia, 15000);
document.addEventListener("visibilitychange", () => document.hidden || verificarViradaDoDia());


/* ===================================
   GERENCIAMENTO DE ATIVIDADES
=================================== */

function alternarConclusao(atividade, periodo) {
    fixarOcorrencia(atividade, dataSelecionada, periodo);
    atividade.concluida = !atividade.concluida;
    fecharAviso(chaveDoLembrete(dataSelecionada, atividade));
    salvarAtividades();
    if (atividade.concluida && alvoId && atividade.id === alvoId) {
        registrarFoco();
        alvoId = null;
        guardarPomodoro();
    }
    carregarAtividades();
    // a lista é redesenhada, então o foco volta para o mesmo botão
    const marcadores = document.querySelectorAll(".aba:not([hidden]) .marcar");
    [...marcadores].find(botao => botao.atividade === atividade)?.focus({ preventScroll: true });
}

// caixa "Tem certeza?": devolve "sim", "proximos" (só para as que se repetem) ou false
const caixaConfirmar = document.getElementById("confirmar");
let responderConfirmacao = null;

function pedirConfirmacao(repete) {
    caixaConfirmar.classList.toggle("repete", repete);
    document.getElementById("confirmar-titulo").textContent = repete ? "Excluir de quais dias?" : "Tem certeza?";
    caixaConfirmar.querySelector("[value=sim]").textContent = repete ? "Só deste dia" : "Sim";
    caixaConfirmar.querySelector("[value=proximos]").hidden = !repete;
    caixaConfirmar.querySelector("[value=nao]").textContent = repete ? "Cancelar" : "Não";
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
    const resposta = event.submitter?.value;
    fecharConfirmacao(["sim", "proximos"].includes(resposta) && resposta);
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
    const data = dataSelecionada;
    const resposta = await pedirConfirmacao(Boolean(serieDe(atividade)));
    if (!resposta) return;
    const serie = serieDe(atividade);
    fixarOcorrencia(atividade, data, periodo);
    fecharAviso(chaveDoLembrete(data, atividade));
    const listaAtividades = obterPlanejamento(data)[periodo];
    const indice = acharIndice(listaAtividades, atividade);
    if (indice !== -1) listaAtividades.splice(indice, 1);
    if (serie && resposta === "proximos") {
        gravadasDaSerie(serie.id, data).filter(g => !g.atividade.concluida).forEach(g => {
            const lista = planejamentos[g.data][g.periodo];
            lista.splice(lista.indexOf(g.atividade), 1);
        });
        encerrarRepeticao(serie, data);
    }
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

    const marcar = criarBotao("marcar", "", () => alternarConclusao(atividade, periodo));
    marcar.atividade = atividade;
    marcar.setAttribute("aria-pressed", Boolean(atividade.concluida));
    marcar.setAttribute("aria-label", `Concluir ${atividade.nome}`);

    const nome = criarBotao("nome-atividade", "", () => abrirModalEdicao(atividade, periodo));
    const texto = document.createElement("span");
    texto.className = "nome-texto";
    texto.textContent = atividade.nome;
    const foco = document.createElement("span");
    foco.className = "foco-atividade";
    foco.textContent = textoFoco(atividade);
    nome.append(texto, foco);
    nome.title = "Editar atividade";

    const hora = document.createElement("small");
    hora.textContent = atividade.horario || "";

    if (serieDe(atividade)) {
        cartao.classList.add("repete");
        nome.title = "Editar atividade (se repete)";
        nome.setAttribute("aria-label", `${atividade.nome}, se repete`);
    }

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
    document.querySelectorAll("[data-lista]").forEach(lista =>
        preencherLista(lista, atividadesDe(dataSelecionada, lista.dataset.lista), lista.dataset.lista));

    const titulo = converterData(dataSelecionada).toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" });
    preencherTexto("[data-titulo-dia]", titulo.replace("-feira", ""));
    const [diaSemana, diaEMes] = titulo.replace("-feira", "").split(", ");
    preencherTexto("[data-titulo-extenso]", `${diaSemana}, dia ${converterData(dataSelecionada).getDate()}`);
    preencherTexto("[data-titulo-curto]", dataSelecionada === obterDataAtual() ? "Hoje" : diaEMes);

    atualizarCalendario();
    atualizarSemana();
    mostrarPendencias();
    atualizarAlvo();
    atualizarResumo();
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
        verificarLembretes();
        obterPlanejamento(dataSelecionada)[periodo.value].push({ nome: nome.value.trim(), horario: horario.value, concluida: false });
        salvarAtividades();
        ignorarHorariosPassados();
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
    const segunda = somarDias(dataSelecionada, -((converterData(dataSelecionada).getDay() + 6) % 7));
    const dias = Array.from({ length: 7 }, (_, i) => somarDias(segunda, i));

    const diaEMes = data => converterData(data).toLocaleDateString("pt-BR", { day: "numeric", month: "long" });
    document.getElementById("semana-titulo").textContent = `${diaEMes(dias[0])} a ${diaEMes(dias[6])}`;

    colunas.innerHTML = "";
    colunas.style.setProperty("--colunas", dias.map(data => data === dataSelecionada ? "2.9fr" : "1fr").join(" "));

    dias.forEach(data => {
        const aberta = data === dataSelecionada;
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
        if (aberta) {
            const fracao = document.createElement("small");
            fracao.dataset.fracao = "";
            titulo.appendChild(fracao);
        }
        coluna.appendChild(titulo);

        const conteudo = document.createElement("div");
        conteudo.className = "coluna-conteudo";
        const listas = document.createElement("div");
        listas.className = "coluna-listas rolavel";
        conteudo.appendChild(listas);
        coluna.appendChild(conteudo);

        ["dia", "noite"].forEach(periodo => {
            const atividades = atividadesDe(data, periodo);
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

        if (!aberta) listas.appendChild(criarBotao("adicionar-dia", "Adicionar", () => abrir(true)));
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

document.getElementById("semana-anterior").addEventListener("click", () => selecionarData(somarDias(dataSelecionada, -7)));
document.getElementById("proxima-semana").addEventListener("click", () => selecionarData(somarDias(dataSelecionada, 7)));
document.getElementById("semana-hoje").addEventListener("click", () => selecionarData(obterDataAtual()));

botaoProximoMes.addEventListener("click", () => {
    mesAtual.setMonth(mesAtual.getMonth() + 1);
    atualizarCalendario();
});

seletorData.addEventListener("change", () => {
    // enquanto o ano é digitado, a data passa por valores como 0002
    if (!seletorData.value || !seletorData.validity.valid) return;
    selecionarData(seletorData.value);
});
seletorData.addEventListener("blur", () => seletorData.value = dataSelecionada);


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
    // cada aba tem o próprio fundo
    document.body.dataset.pagina = nome;
    atualizarMini();
    avisarRolagem();
}

document.querySelectorAll("[data-abrir-pomodoro]").forEach(botao => botao.addEventListener("click", () => abrirAba("pomodoro")));

document.querySelectorAll("[data-aba]").forEach(botao => {
    botao.addEventListener("click", () => abrirAba(botao.dataset.aba));
});


/* ===================================
   POMODORO
=================================== */

const $ = id => document.getElementById(id);
const CICLOS_ATE_PAUSA_LONGA = 4;
let modoAtual = "foco"; // "foco", "pausa" ou "longa"
let ciclosSeguidos = 0;
// segundos que restavam na última vez em que o foco foi somado
let ultimoRegistro = 25 * 60;
let temporizadorId = null;
let segundosRestantes = 25 * 60;
let fim = 0;
let iniciado = false;
let audioCtx = null;

function limitar(input) {
    const n = Math.floor(Number(input.value)) || 0;
    input.value = Math.min(Math.max(n, Number(input.min)), Number(input.max));
    return Number(input.value);
}

function duracao(modo) {
    const total = limitar($(`${modo}-min`)) * 60 + (modo === "longa" ? 0 : limitar($(`${modo}-seg`)));
    return Math.max(total, 1);
}

function formatarTempo(s) {
    return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

// os algarismos da Fraunces têm larguras diferentes: cada um ganha um espaço fixo,
// para o relógio não balançar a cada segundo
function mostrarTempo(texto) {
    const visor = $("tempo-display");
    if (visor.textContent === texto && visor.children.length) return;
    visor.setAttribute("aria-label", texto);
    visor.replaceChildren(...[...texto].map(letra => {
        const espaco = document.createElement("span");
        espaco.textContent = letra;
        if (letra !== ":") espaco.className = "digito";
        return espaco;
    }));
}

function atualizarDisplay() {
    const texto = formatarTempo(segundosRestantes);
    const rodando = temporizadorId !== null;
    mostrarTempo(texto);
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
    $("carinha").textContent = modoAtual !== "foco" ? "ᴗ ‿ ᴗ" : "◕ ‿ ◕";
    $("relogio").classList.toggle("em-pausa", modoAtual !== "foco");
    mostrarCiclos();
    CAMPOS_TEMPO.forEach(id => $(id).disabled = rodando);
    atualizarMini();
}

function mostrarCiclos() {
    const numero = modoAtual === "foco" ? ciclosSeguidos + 1 : ciclosSeguidos;
    const hoje = obterFocos()[obterDataAtual()];
    const total = hoje?.segundos >= 60 ? `. Hoje: ${formatarFoco(hoje.segundos)} de foco` : "";
    $("ciclos-texto").textContent = `Ciclo ${numero} de ${CICLOS_ATE_PAUSA_LONGA}${total}`;
    [...$("ciclos-pontos").children].forEach((ponto, i) => ponto.classList.toggle("feito", i < ciclosSeguidos));
}

const textoEtapa = () => ({ foco: "Hora de focar", pausa: "Hora da pausa", longa: "Hora da pausa longa" })[modoAtual];

// soma o foco desde o último registro; "completo" quando o ciclo chegou ao fim
function registrarFoco(completo = false, data = obterDataAtual()) {
    if (modoAtual !== "foco") return;
    const segundos = Math.max(0, ultimoRegistro - segundosRestantes);
    ultimoRegistro = segundosRestantes;
    if (segundos === 0 && !completo) return;
    lerDeOutraAba();
    const dia = obterFocos()[data] || (obterFocos()[data] = { segundos: 0, ciclos: 0 });
    dia.segundos += segundos;
    if (completo) dia.ciclos++;
    const alvo = acharAlvo()?.atividade;
    if (alvo) {
        alvo.foco = (alvo.foco || 0) + segundos;
        if (completo) alvo.ciclos = (alvo.ciclos || 0) + 1;
    }
    salvarAtividades();
    guardarPomodoro();
    atualizarFocoNosCartoes();
}

// terminou o tempo: foco vira pausa (longa a cada 4 ciclos) e pausa vira foco
function passarEtapa(data) {
    if (modoAtual === "foco") {
        registrarFoco(true, data);
        ciclosSeguidos++;
        modoAtual = ciclosSeguidos >= CICLOS_ATE_PAUSA_LONGA ? "longa" : "pausa";
    } else {
        if (modoAtual === "longa") ciclosSeguidos = 0;
        modoAtual = "foco";
    }
    segundosRestantes = ultimoRegistro = duracao(modoAtual);
}

function atualizarMini() {
    // no calendário em tela larga o tempo já aparece ao lado
    const tempoAoLado = !$("aba-calendario").hidden && !telaEstreita.matches;
    $("mini").hidden = !iniciado || !$("aba-pomodoro").hidden || tempoAoLado;
    if (!$("mini").hidden && $("mini").style.left) moverMini($("mini").offsetLeft, $("mini").offsetTop);
}

function tocarAviso() {
    // sem permissão de som, as notas ficariam na fila e tocariam atrasadas
    if (audioCtx.state !== "running") return;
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

// nome próprio: sons.js já tem uma prepararAudio, e a última carregada valeria para as duas
function prepararAviso() {
    audioCtx = audioCtx || new AudioContext();
    audioCtx.resume();
}

/* Os tempos escolhidos valem sempre (localStorage). O Pomodoro em andamento fica só
   nesta aba (sessionStorage), para duas abas abertas não tocarem o aviso juntas. */
const CAMPOS_TEMPO = ["foco-min", "foco-seg", "pausa-min", "pausa-seg", "longa-min"];

// só quando a pessoa muda: outra aba pode ter escolhido tempos diferentes
function guardarTempos() {
    try { localStorage.setItem("myDailyPlanner_tempos", JSON.stringify(CAMPOS_TEMPO.map(id => Number($(id).value)))); } catch {}
}

/* Duplicar a aba copia também o Pomodoro em andamento, e o foco contaria em dobro.
   A cópia pergunta se alguém já está com ele; se estiver, começa do zero. */
let sessaoPomodoro = criarId();
const abertaEm = Date.now() + Math.random();
const canalPomodoro = "BroadcastChannel" in window ? new BroadcastChannel("myDailyPlanner_pomodoro") : null;

canalPomodoro?.addEventListener("message", ({ data }) => {
    if (data?.sessao !== sessaoPomodoro) return;
    if (data.tipo === "pergunta" && iniciado && abertaEm < data.abertaEm) {
        canalPomodoro.postMessage({ tipo: "resposta", sessao: sessaoPomodoro, para: data.abertaEm });
    }
    if (data.tipo === "resposta" && data.para === abertaEm) {
        sessaoPomodoro = criarId();
        ultimoRegistro = segundosRestantes; // o tempo é da outra aba
        zerar();
    }
});

function guardarPomodoro() {
    try {
        sessionStorage.setItem("myDailyPlanner_pomodoro", JSON.stringify({
            modo: modoAtual, iniciado, rodando: temporizadorId !== null, restantes: segundosRestantes, fim,
            registro: ultimoRegistro, ciclos: ciclosSeguidos, alvo: alvoId, sessao: sessaoPomodoro
        }));
    } catch {}
}

function lerGuardado(armazem, chave) {
    try { return JSON.parse(window[armazem].getItem(chave)); } catch { return null; }
}

function recuperarPomodoro() {
    const tempos = lerGuardado("localStorage", "myDailyPlanner_tempos");
    if (Array.isArray(tempos)) {
        CAMPOS_TEMPO.forEach((id, i) => { if (i in tempos) $(id).value = Number(tempos[i]) || 0; });
    }
    segundosRestantes = ultimoRegistro = duracao("foco");

    const salvo = lerGuardado("sessionStorage", "myDailyPlanner_pomodoro");
    if (typeof salvo?.alvo === "string") {
        alvoId = salvo.alvo;
        atualizarAlvo();
    }
    if (!salvo?.iniciado || !["foco", "pausa", "longa"].includes(salvo.modo)) return;
    ciclosSeguidos = Math.min(Math.max(Math.floor(salvo.ciclos) || 0, 0), CICLOS_ATE_PAUSA_LONGA);
    iniciado = true;
    modoAtual = salvo.modo;
    if (typeof salvo.sessao === "string") {
        sessaoPomodoro = salvo.sessao;
        canalPomodoro?.postMessage({ tipo: "pergunta", sessao: sessaoPomodoro, abertaEm });
    }
    const restantes = salvo.rodando ? Math.ceil((salvo.fim - Date.now()) / 1000) : salvo.restantes;
    if (restantes > 0) {
        segundosRestantes = Math.min(restantes, duracao(modoAtual));
        ultimoRegistro = Math.max(segundosRestantes, Math.min(salvo.registro || 0, duracao(modoAtual)));
        if (salvo.rodando) {
            iniciar();
            // o navegador só libera o som depois de um clique ou tecla nesta página
            ["pointerup", "keydown"].forEach(t => document.addEventListener(t, prepararAviso, { once: true }));
        } else {
            $("status-pomodoro").textContent = modoAtual === "foco" ? "Foco parado" : "Pausa parada";
        }
        return;
    }
    // acabou com a página fechada: deixa a próxima etapa pronta, sem começar sozinha
    const terminou = modoAtual;
    ultimoRegistro = Math.min(salvo.registro || 0, duracao(modoAtual));
    segundosRestantes = 0;
    passarEtapa(formatarData(new Date(salvo.fim)));
    $("status-pomodoro").textContent = terminou === "foco" ? "O foco terminou" : "A pausa terminou";
    guardarPomodoro();
}

/* ===== Aviso de que o descanso ou o foco começou ===== */
function textoDuracao(modo) {
    const total = duracao(modo);
    const partes = [];
    if (total >= 60) partes.push(`${Math.floor(total / 60)} min`);
    if (total % 60) partes.push(`${total % 60} s`);
    return partes.join(" e ");
}

function avisarEtapa() {
    const tempo = textoDuracao(modoAtual);
    const alvo = acharAlvo()?.atividade.nome;
    const [titulo, texto] = {
        foco: ["Foco iniciado", `${tempo} de foco${alvo ? ` em: ${alvo}` : ""}.`],
        pausa: ["Descanso iniciado", `Você tem ${tempo} para descansar.`],
        longa: ["Descanso longo iniciado", `Você completou ${CICLOS_ATE_PAUSA_LONGA} ciclos. Aproveite ${tempo}.`]
    }[modoAtual];
    mostrarAviso("etapa", titulo, texto, true);
    // em outra aba ou programa, o aviso sai pelo sistema
    if (document.hidden || !document.hasFocus()) notificar("pomodoro", titulo, texto);
}

const MAXIMO_DE_AVISOS = 4;

// um aviso novo com a mesma chave toma o lugar do anterior
function mostrarAviso(chave, titulo, texto, some) {
    fecharAviso(chave);
    const aviso = $("modelo-aviso").content.firstElementChild.cloneNode(true);
    aviso.dataset.chave = chave;
    aviso.some = some;
    aviso.querySelector("strong").textContent = titulo;
    aviso.querySelector("p").textContent = texto;
    aviso.querySelector("button").addEventListener("click", () => fecharAviso(chave));
    $("avisos").append(aviso);
    if ($("avisos").children.length > MAXIMO_DE_AVISOS) fecharAviso($("avisos").firstElementChild.dataset.chave);
    agendarSumico(aviso);
}

function fecharAviso(chave) {
    const aviso = [...$("avisos").children].find(a => a.dataset.chave === chave);
    if (!aviso) return;
    clearTimeout(aviso.sumirId);
    aviso.remove();
}

// só conta os segundos com a página à vista, para o aviso não sumir sem ser lido
function agendarSumico(aviso) {
    clearTimeout(aviso.sumirId);
    if (aviso.some && !document.hidden) aviso.sumirId = setTimeout(() => fecharAviso(aviso.dataset.chave), 10000);
}

async function notificar(etiqueta, titulo, texto) {
    if (!("Notification" in window) || Notification.permission !== "granted") return;
    const opcoes = { body: texto, icon: "icones/icone-192.png", tag: etiqueta, renotify: true, silent: audioCtx?.state === "running" };
    try {
        // no celular, só o service worker pode mostrar notificações
        const registro = await navigator.serviceWorker?.getRegistration();
        if (registro) return await registro.showNotification(titulo, opcoes);
        const notificacao = new Notification(titulo, opcoes);
        notificacao.onclick = () => { window.focus(); notificacao.close(); };
    } catch {}
}

function pedirNotificacoes() {
    try {
        if ("Notification" in window && Notification.permission === "default") Notification.requestPermission()?.catch(() => {});
    } catch {}
}

document.addEventListener("visibilitychange", () => [...$("avisos").children].forEach(agendarSumico));

// o navegador atrasa o setInterval de abas em segundo plano; dentro de um worker, não
function ligarPulso(acao, intervalo = 250) {
    try {
        const endereco = URL.createObjectURL(new Blob([`setInterval(() => postMessage(0), ${intervalo})`], { type: "text/javascript" }));
        const worker = new Worker(endereco);
        URL.revokeObjectURL(endereco);
        worker.onmessage = acao;
        return { parar: () => worker.terminate() };
    } catch {
        const id = setInterval(acao, intervalo);
        return { parar: () => clearInterval(id) };
    }
}

function pausar() {
    temporizadorId?.parar();
    temporizadorId = null;
    atualizarDisplay();
    guardarPomodoro();
}

function iniciar() {
    prepararAviso();
    iniciado = true;
    fim = Date.now() + segundosRestantes * 1000;
    const pulso = ligarPulso(() => {
        if (temporizadorId !== pulso) return;
        segundosRestantes = Math.max(0, Math.ceil((fim - Date.now()) / 1000));
        if (segundosRestantes === 0) {
            passarEtapa();
            // conta a partir do fim previsto; se o computador dormiu, recomeça de agora
            const inicio = Date.now() - fim < 5000 ? fim : Date.now();
            fim = inicio + segundosRestantes * 1000;
            $("status-pomodoro").textContent = textoEtapa();
            tocarAviso();
            avisarEtapa();
            guardarPomodoro();
        } else if (ultimoRegistro - segundosRestantes >= 60) {
            registrarFoco(); // de minuto em minuto, para não perder nada se a aba for fechada
        }
        atualizarDisplay();
    });
    temporizadorId = pulso;
    $("status-pomodoro").textContent = textoEtapa();
    atualizarDisplay();
    guardarPomodoro();
}

function alternar() {
    if (temporizadorId === null) {
        pedirNotificacoes();
        return iniciar();
    }
    // o tempo exato do clique, sem esperar a próxima batida do relógio
    segundosRestantes = Math.min(segundosRestantes, Math.max(1, Math.ceil((fim - Date.now()) / 1000)));
    registrarFoco();
    pausar();
}

function zerar() {
    registrarFoco();
    fecharAviso("etapa");
    iniciado = false;
    modoAtual = "foco";
    ciclosSeguidos = 0;
    segundosRestantes = ultimoRegistro = duracao("foco");
    $("status-pomodoro").textContent = "Pronto para focar";
    pausar();
}

$("btn-iniciar").addEventListener("click", alternar);
$("mini-play").addEventListener("click", alternar);
$("btn-resetar").addEventListener("click", zerar);
document.querySelectorAll("[data-iniciar]").forEach(b => b.addEventListener("click", alternar));
document.querySelectorAll("[data-zerar]").forEach(b => b.addEventListener("click", zerar));
CAMPOS_TEMPO.forEach(id => $(id).addEventListener("change", () => {
    const modo = id.split("-")[0];
    const total = duracao(modo);
    if (modo === modoAtual) segundosRestantes = ultimoRegistro = total;
    guardarTempos();
    atualizarDisplay();
    guardarPomodoro();
}));
$("alvo").addEventListener("change", event => escolherAlvo(opcoesAlvo[event.target.value]));
window.addEventListener("pagehide", () => registrarFoco());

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

/* ===== Lembretes no horário das atividades ===== */
const CHAVE_LEMBRETES = "myDailyPlanner_lembretes";
const CHAVE_LEMBRADOS = "myDailyPlanner_lembrados";
const TOLERANCIA_MIN = 5; // planner aberto logo depois do horário ainda avisa

// minutos de antecedência, ou null quando os lembretes estão desligados
function lerAntecedencia() {
    try {
        const salvo = localStorage.getItem(CHAVE_LEMBRETES);
        return salvo === "nao" ? null : Math.min(Math.max(Number(salvo) || 0, 0), 30);
    } catch { return 0; }
}

// o que já foi avisado vale para todas as abas; dias passados são esquecidos
function lerLembrados() {
    const lista = lerGuardado("localStorage", CHAVE_LEMBRADOS);
    const hoje = obterDataAtual();
    return new Set(Array.isArray(lista) ? lista.filter(c => typeof c === "string" && c.slice(0, 10) >= hoje) : []);
}

function guardarLembrados(lembrados) {
    try { localStorage.setItem(CHAVE_LEMBRADOS, JSON.stringify([...lembrados])); } catch {}
}

function chaveDoLembrete(data, atividade) {
    return `${data}|${atividade.horario}|${atividade.nome}`;
}

// atividades de hoje e de amanhã (um aviso das 00:05 pode sair antes da meia-noite)
function atividadesComHorario() {
    const hoje = obterDataAtual();
    return [hoje, somarDias(hoje, 1)].flatMap(data => ["dia", "noite"].flatMap(periodo => atividadesDe(data, periodo)
        .filter(a => a.horario && !a.concluida)
        .map(a => ({
            nome: a.nome, horario: a.horario, chave: chaveDoLembrete(data, a),
            minutos: (new Date(`${data}T${a.horario}`) - Date.now()) / 60000
        }))));
}

function verificarLembretes() {
    const antecedencia = lerAntecedencia();
    if (antecedencia === null) return;
    const lembrados = lerLembrados();
    const agora = atividadesComHorario().filter(a =>
        a.minutos <= antecedencia && a.minutos > -TOLERANCIA_MIN && !lembrados.has(a.chave));
    if (agora.length === 0) return;
    agora.forEach(a => lembrados.add(a.chave));
    guardarLembrados(lembrados);
    agora.forEach(a => lembrar(a.chave, a.nome, a.horario, Math.ceil(a.minutos)));
    tocarLembrete();
}

function lembrar(chave, nome, horario, minutos) {
    const titulo = minutos > 0 ? `Em ${minutos} min: ${nome}` : `Agora: ${nome}`;
    const texto = `Horário: ${horario}.`;
    mostrarAviso(chave, titulo, texto, false);
    if (document.hidden || !document.hasFocus()) notificar(chave, titulo, texto);
}

// o navegador só libera o som depois de algum clique ou tecla na página
function tocarLembrete() {
    if (!navigator.userActivation?.hasBeenActive) return;
    audioCtx = audioCtx || new AudioContext();
    audioCtx.resume().then(tocarAviso).catch(() => {});
}

// quem anota às 09:02 algo das 09:00 não precisa ser lembrado; antes de mudar a lista,
// verificarLembretes() avisa sobre o que já estava nela, para não ser ignorado junto
function ignorarHorariosPassados() {
    const lembrados = lerLembrados();
    atividadesComHorario().filter(a => a.minutos <= 0).forEach(a => lembrados.add(a.chave));
    guardarLembrados(lembrados);
}

function mostrarEstadoDosLembretes() {
    const permissao = "Notification" in window ? Notification.permission : "sem suporte";
    $("lembretes-permitir").hidden = permissao !== "default";
    $("lembretes-status").textContent = {
        granted: "Em outra aba ou programa, o aviso aparece como notificação do sistema.",
        default: "Permita as notificações para ver os avisos em outra aba ou programa.",
        denied: "As notificações estão bloqueadas neste navegador. Para liberar, use o ícone ao lado do endereço do site."
    }[permissao] || "Este navegador não mostra notificações. Os avisos aparecem só dentro do planner.";
}

$("lembretes-abrir").addEventListener("click", () => {
    const antecedencia = lerAntecedencia();
    $("lembretes-quando").value = antecedencia === null ? "nao" : String(antecedencia);
    mostrarEstadoDosLembretes();
    $("lembretes").showModal();
});
$("lembretes-fechar").addEventListener("click", () => $("lembretes").close());
$("lembretes").addEventListener("click", event => {
    if (event.target === $("lembretes")) $("lembretes").close();
});
$("lembretes-quando").addEventListener("change", event => {
    try { localStorage.setItem(CHAVE_LEMBRETES, event.target.value); } catch {}
});
$("lembretes-permitir").addEventListener("click", async () => {
    try { await Notification.requestPermission(); } catch {}
    mostrarEstadoDosLembretes();
});
$("lembretes-exemplo").addEventListener("click", () => {
    $("lembretes").close();
    const texto = "É assim que o planner vai avisar você.";
    mostrarAviso("exemplo", "Agora: Exemplo de lembrete", texto, true);
    notificar("exemplo", "Agora: Exemplo de lembrete", texto);
    tocarLembrete();
});

/* ===== Cópia de segurança: baixar e restaurar ===== */
function baixarCopia() {
    // dias sem nada não precisam ir para o arquivo
    const dias = Object.entries(planejamentos).filter(([, p]) => p?.dia?.length || p?.noite?.length);
    const conteudo = JSON.stringify({ app: "myDailyPlanner", planejamentos: Object.fromEntries(dias), repeticoes: obterRepeticoes(), focos: obterFocos() }, null, 2);
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([conteudo], { type: "application/json" }));
    link.download = `planner-${obterDataAtual()}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10000);
    $("dados-status").textContent = "Cópia baixada. Guarde o arquivo em um lugar seguro.";
}

// repetições da cópia: entram as que faltam e voltam as que foram encerradas aqui
function restaurarRepeticoes(regras) {
    const ehData = d => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d) && formatarData(converterData(d)) === d;
    let novas = 0;
    (Array.isArray(regras) ? regras : []).forEach(r => {
        if (typeof r?.id !== "string" || !r.id || typeof r.nome !== "string" || !r.nome.trim()) return;
        if (!["dia", "noite"].includes(r.periodo) || !ehData(r.inicio) || !Array.isArray(r.dias)) return;
        const dias = [0, 1, 2, 3, 4, 5, 6].filter(d => r.dias.includes(d));
        if (dias.length === 0) return;
        const fim = ehData(r.fim) ? r.fim : undefined;
        const existente = obterRepeticoes().find(x => x.id === r.id);
        // já foi trocada por uma versão mais nova: restaurar deixaria as duas aparecendo
        if (obterRepeticoes().some(x => x.origem?.includes(r.id))) return;
        if (existente) {
            if (!existente.fim || (fim && fim <= existente.fim)) return;
            if (fim) existente.fim = fim; else delete existente.fim;
        } else {
            const regra = {
                id: r.id, nome: r.nome, horario: /^\d{2}:\d{2}$/.test(r.horario) ? r.horario : "",
                periodo: r.periodo, dias, inicio: r.inicio,
                excecoes: Array.isArray(r.excecoes) ? r.excecoes.filter(ehData) : [],
                origem: Array.isArray(r.origem) ? r.origem.filter(o => typeof o === "string") : []
            };
            if (fim) regra.fim = fim;
            obterRepeticoes().push(regra);
        }
        novas++;
    });
    return novas;
}

// tempo de foco por dia: fica o maior, para restaurar duas vezes não somar em dobro
function restaurarFocos(focos) {
    const numero = n => Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
    Object.entries(focos && typeof focos === "object" ? focos : {}).forEach(([data, foco]) => {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) return;
        const atual = obterFocos()[data] || { segundos: 0, ciclos: 0 };
        obterFocos()[data] = {
            segundos: Math.max(atual.segundos, numero(foco?.segundos)),
            ciclos: Math.max(atual.ciclos, numero(foco?.ciclos))
        };
    });
}

// junta a cópia com o que já existe, sem apagar nem repetir; devolve quantas entraram
function restaurarCopia(texto) {
    const copia = JSON.parse(texto);
    if (copia?.app !== "myDailyPlanner" || !copia.planejamentos) throw new Error("não é uma cópia do planner");
    verificarLembretes();
    let novas = restaurarRepeticoes(copia.repeticoes);
    restaurarFocos(copia.focos);
    Object.entries(copia.planejamentos).forEach(([data, dia]) => {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(data) || formatarData(converterData(data)) !== data) return;
        ["dia", "noite"].forEach(periodo => {
            if (!Array.isArray(dia?.[periodo])) return;
            const lista = obterPlanejamento(data)[periodo];
            const jaExistem = new Set(lista.map(a => JSON.stringify([a.nome, a.horario || ""])));
            dia[periodo].forEach(a => {
                if (typeof a?.nome !== "string" || !a.nome.trim()) return;
                const horario = /^\d{2}:\d{2}$/.test(a.horario) ? a.horario : "";
                if (jaExistem.has(JSON.stringify([a.nome, horario]))) return;
                const nova = { nome: a.nome, horario, concluida: a.concluida === true };
                if (Number.isFinite(a.foco) && a.foco > 0) nova.foco = Math.floor(a.foco);
                if (Number.isFinite(a.ciclos) && a.ciclos > 0) nova.ciclos = Math.floor(a.ciclos);
                const serie = typeof a.repeticao === "string" && serieDe(a);
                if (serie) {
                    nova.repeticao = serie.id;
                    if (!serie.excecoes.includes(data)) serie.excecoes.push(data);
                }
                lista.push(nova);
                novas++;
            });
        });
    });
    salvarAtividades();
    ignorarHorariosPassados();
    carregarAtividades();
    atualizarDisplay();
    return novas;
}

$("dados-abrir").addEventListener("click", () => {
    $("dados-status").textContent = "";
    $("dados").showModal();
});
$("dados-fechar").addEventListener("click", () => $("dados").close());
$("dados").addEventListener("click", event => {
    if (event.target === $("dados")) $("dados").close();
});
$("dados-baixar").addEventListener("click", baixarCopia);
$("dados-restaurar").addEventListener("click", () => $("dados-arquivo").click());
$("dados-arquivo").addEventListener("change", async event => {
    const arquivo = event.target.files[0];
    if (!arquivo) return;
    try {
        const novas = restaurarCopia(await arquivo.text());
        $("dados-status").textContent = novas === 0
            ? "Tudo o que está na cópia já está no planner."
            : `${novas} ${novas === 1 ? "atividade restaurada" : "atividades restauradas"}.`;
    } catch {
        $("dados-status").textContent = "Não consegui ler esse arquivo. Escolha uma cópia baixada pelo planner.";
    }
    event.target.value = "";
});

/* ===== Modo claro ou escuro ===== */
function escolherTema(tema) {
    const escuro = tema === "escuro";
    document.documentElement.dataset.tema = tema;
    // cor da barra do navegador ou da janela do aplicativo
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", escuro ? "#161B20" : "#FFCED8");
    $("tema-alternar").setAttribute("aria-pressed", escuro);
    $("tema-alternar").title = escuro ? "Mudar para o modo claro" : "Mudar para o modo escuro";
    try { localStorage.setItem("myDailyPlanner_tema", tema); } catch {}
}
$("tema-alternar").addEventListener("click", () => escolherTema(document.documentElement.dataset.tema === "escuro" ? "claro" : "escuro"));
escolherTema(document.documentElement.dataset.tema || "claro");

// paleta do modo claro: a verde (nova) ou a original (primeira versão do planner)
function escolherPaleta(paleta) {
    document.documentElement.dataset.paleta = paleta;
    const texto = paleta === "original" ? "Mudar para a paleta verde" : "Mudar para a paleta original";
    $("paleta-alternar").title = texto;
    $("paleta-alternar").setAttribute("aria-label", texto);
    try { localStorage.setItem("myDailyPlanner_paleta", paleta); } catch {}
}
$("paleta-alternar").addEventListener("click", () => escolherPaleta(document.documentElement.dataset.paleta === "original" ? "verde" : "original"));
escolherPaleta(document.documentElement.dataset.paleta || "verde");

/* ===== Estilo do relógio: fofo ou vela ===== */
function escolherEstilo(estilo) {
    $("relogio").classList.toggle("estilo-vela", estilo === "vela");
    document.querySelectorAll("[data-estilo]").forEach(b => b.setAttribute("aria-pressed", b.dataset.estilo === estilo));
    try { localStorage.setItem("myDailyPlanner_estiloRelogio", estilo); } catch {}
}
document.querySelectorAll("[data-estilo]").forEach(b => b.addEventListener("click", () => escolherEstilo(b.dataset.estilo)));
try { escolherEstilo(localStorage.getItem("myDailyPlanner_estiloRelogio") || "vela"); } catch {}

recuperarPomodoro();
atualizarDisplay();
ligarPulso(verificarLembretes, 5000);
verificarLembretes();

// instalar e abrir sem internet; não existe quando o arquivo é aberto direto do computador
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
    navigator.serviceWorker.register("sw.js").catch(() => {});
}

document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !$("modal-edicao").hidden) fecharModalEdicao();
});