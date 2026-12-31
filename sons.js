/* ===================================
   MÚSICA E SONS
   A rádio lo-fi vem da internet; os 8 sons são criados na hora pelo navegador.
   Nada aqui depende da aba aberta nem do painel visível: fechar não para o som.
=================================== */
const URL_RADIO = "https://stream.zeno.fm/0r0xa792kwzuv";
const radio = new Audio();
radio.preload = "none";

let volumeMusica = 70;
let radioLigada = false;
let tentativas = 0;
let novaTentativa = null;
let desligarId = null;
const sonsLigados = new Set();

try {
    const salvo = parseInt(localStorage.getItem("myDailyPlanner_volumeMusica"), 10);
    if (salvo >= 0 && salvo <= 100) volumeMusica = salvo;
} catch {}

/* ===== Rádio ===== */
function conectarRadio() {
    clearTimeout(novaTentativa);
    // endereço novo a cada vez, para não receber um trecho guardado
    radio.src = `${URL_RADIO}?t=${Date.now()}`;
    radio.play().catch(erro => {
        if (radioLigada && erro.name === "NotAllowedError") desligarRadio("Toque para ouvir");
    });
}

function ligarRadio() {
    radioLigada = true;
    tentativas = 0;
    conectarRadio();
    atualizarMusica("Conectando…");
}

function desligarRadio(texto = "Pausada") {
    radioLigada = false;
    clearTimeout(novaTentativa);
    radio.pause();
    radio.removeAttribute("src");
    radio.load();
    atualizarMusica(texto);
}

// a conexão caiu: tenta de novo algumas vezes antes de desistir
function reconectarRadio() {
    if (!radioLigada) return;
    clearTimeout(novaTentativa);
    if (tentativas >= 3) return desligarRadio("Sem conexão com a rádio");
    atualizarMusica("Conectando…");
    novaTentativa = setTimeout(conectarRadio, 1000 * 2 ** tentativas++);
}

radio.addEventListener("playing", () => {
    if (!radioLigada) return;
    tentativas = 0;
    atualizarMusica("Tocando agora");
});
radio.addEventListener("waiting", () => radioLigada && atualizarMusica("Conectando…"));
radio.addEventListener("error", reconectarRadio);
radio.addEventListener("ended", reconectarRadio);
// pausada por fora: fone desconectado ou tecla do teclado
radio.addEventListener("pause", () => {
    if (radioLigada && !radio.ended && !radio.error) desligarRadio();
});

/* ===== Sons ambientes ===== */
let audio = null;
let saidaSons = null;
let ruidos = null;
let agendaId = null;
const canais = {};
const sorteio = (min, max) => min + Math.random() * (max - min);

function criarRuidos() {
    const tamanho = audio.sampleRate * 6;
    const criar = gerar => {
        const buffer = audio.createBuffer(1, tamanho, audio.sampleRate);
        const dados = buffer.getChannelData(0);
        let pico = 0;
        for (let i = 0; i < tamanho; i++) {
            dados[i] = gerar(Math.random() * 2 - 1);
            pico = Math.max(pico, Math.abs(dados[i]));
        }
        for (let i = 0; i < tamanho; i++) dados[i] *= 0.6 / pico;
        return buffer;
    };
    let grave = 0;
    let a = 0, b = 0, c = 0;
    return {
        branco: criar(x => x),
        // três filtros somados deixam o ruído mais suave nos agudos
        rosa: criar(x => {
            a = 0.997 * a + 0.099 * x;
            b = 0.963 * b + 0.296 * x;
            c = 0.57 * c + 1.052 * x;
            return a + b + c + 0.185 * x;
        }),
        marrom: criar(x => grave = (grave + 0.02 * x) / 1.02)
    };
}

function prepararAudio() {
    if (audio) return;
    audio = new (window.AudioContext || window.webkitAudioContext)();
    // o compressor evita estouro quando vários sons tocam juntos
    const compressor = audio.createDynamicsCompressor();
    saidaSons = audio.createGain();
    saidaSons.gain.value = (volumeMusica / 100) ** 2;
    saidaSons.connect(compressor);
    compressor.connect(audio.destination);
    ruidos = criarRuidos();
}

function ganho(valor) {
    const no = audio.createGain();
    no.gain.value = valor;
    return no;
}

function filtro(tipo, frequencia, q = 0.7) {
    const no = audio.createBiquadFilter();
    no.type = tipo;
    no.frequency.value = frequencia;
    no.Q.value = q;
    return no;
}

// ruído contínuo passando pelos nós informados até a saída
function fundo(ruido, ...nos) {
    const fonte = audio.createBufferSource();
    fonte.buffer = ruidos[ruido];
    fonte.loop = true;
    fonte.start(0, sorteio(0, 5));
    nos.reduce((antes, no) => (antes.connect(no), no), fonte);
}

// faz um valor subir e descer devagar, para o som não ficar parado
function variar(parametro, frequencia, quanto) {
    const onda = audio.createOscillator();
    const forca = ganho(quanto);
    onda.frequency.value = frequencia;
    onda.connect(forca);
    forca.connect(parametro);
    onda.start();
}

// um barulho curto: gota, estalo ou trovão
function estouro(saida, quando, ruido, no, volume, subida, descida) {
    const fonte = audio.createBufferSource();
    const forca = ganho(0);
    fonte.buffer = ruidos[ruido];
    fonte.loop = true;
    forca.gain.setValueAtTime(0, quando);
    forca.gain.linearRampToValueAtTime(volume, quando + subida);
    forca.gain.exponentialRampToValueAtTime(0.0001, quando + subida + descida);
    fonte.connect(no);
    no.connect(forca);
    forca.connect(saida);
    fonte.start(quando, sorteio(0, 5));
    fonte.stop(quando + subida + descida + 0.05);
}

function tilintar(saida, quando) {
    const nota = audio.createOscillator();
    const forca = ganho(0);
    nota.frequency.value = sorteio(2400, 4000);
    forca.gain.setValueAtTime(0, quando);
    forca.gain.linearRampToValueAtTime(sorteio(0.03, 0.08), quando + 0.004);
    forca.gain.exponentialRampToValueAtTime(0.0001, quando + 0.3);
    nota.connect(forca);
    forca.connect(saida);
    nota.start(quando);
    nota.stop(quando + 0.35);
}

// cada som monta o fundo e pode devolver um evento que se repete:
// o evento toca no instante "quando" e responde em quantos segundos vem o próximo
const SONS = {
    chuva(saida) {
        fundo("branco", filtro("highpass", 900), filtro("lowpass", 7000), ganho(0.3), saida);
        fundo("rosa", filtro("bandpass", 2200), ganho(0.35), saida);
        return quando => {
            estouro(saida, quando, "branco", filtro("bandpass", sorteio(2500, 6000), 6), sorteio(0.05, 0.16), 0.004, 0.04);
            return sorteio(0.04, 0.15);
        };
    },
    trovao(saida) {
        fundo("marrom", filtro("lowpass", 120), ganho(0.6), saida);
        return quando => {
            estouro(saida, quando + 0.5, "marrom", filtro("lowpass", sorteio(130, 260)), sorteio(1, 1.7), sorteio(0.2, 0.9), sorteio(3, 6));
            return sorteio(8, 20);
        };
    },
    vento(saida) {
        const sopro = filtro("bandpass", 450, 0.9);
        const forca = ganho(1.1);
        fundo("rosa", sopro, forca, saida);
        variar(sopro.frequency, 0.07, 240);
        variar(forca.gain, 0.12, 0.5);
    },
    ondas(saida) {
        const onda = ganho(0.15);
        const espuma = ganho(0.03);
        fundo("marrom", filtro("lowpass", 850), onda, saida);
        fundo("rosa", filtro("highpass", 2000), espuma, saida);
        return quando => {
            const sobe = sorteio(2.3, 3.4);
            const desce = sorteio(3.5, 5.5);
            [[onda, 0.15, 1], [espuma, 0.03, 0.35]].forEach(([no, baixo, alto]) => {
                no.gain.setValueAtTime(baixo, quando);
                no.gain.linearRampToValueAtTime(alto, quando + sobe);
                no.gain.linearRampToValueAtTime(baixo, quando + sobe + desce);
            });
            return sobe + desce + sorteio(0.1, 1);
        };
    },
    fogo(saida) {
        fundo("marrom", filtro("lowpass", 320), ganho(0.8), saida);
        return quando => {
            const forte = Math.random() < 0.08;
            estouro(saida, quando, "branco", filtro("bandpass", forte ? sorteio(700, 1300) : sorteio(1800, 4000), 1.2), forte ? 0.7 : sorteio(0.05, 0.3), 0.002, forte ? 0.08 : 0.02);
            return sorteio(0.04, 0.24);
        };
    },
    cafe(saida) {
        const conversa = ganho(1);
        fundo("rosa", filtro("bandpass", 560, 0.6), conversa, saida);
        fundo("rosa", filtro("bandpass", 1700, 1.1), ganho(0.3), saida);
        variar(conversa.gain, 0.35, 0.2);
        return quando => {
            tilintar(saida, quando + 0.4);
            return sorteio(1.8, 6);
        };
    },
    marrom(saida) {
        fundo("marrom", filtro("lowpass", 2200), ganho(0.8), saida);
    },
    rosa(saida) {
        fundo("rosa", filtro("lowpass", 9000), ganho(0.6), saida);
    }
};

// deixa os próximos segundos prontos; a folga cobre a aba em segundo plano,
// quando o navegador atrasa os temporizadores
function agendarSons() {
    const limite = audio.currentTime + 2.5;
    sonsLigados.forEach(nome => {
        const canal = canais[nome];
        if (!canal.evento) return;
        canal.proximo = Math.max(canal.proximo, audio.currentTime + 0.05);
        while (canal.proximo < limite) canal.proximo += canal.evento(canal.proximo);
    });
}

function alternarSom(nome) {
    prepararAudio();
    const ligar = !sonsLigados.has(nome);
    if (ligar) {
        if (!canais[nome]) {
            const saida = ganho(0);
            saida.connect(saidaSons);
            canais[nome] = { saida, evento: SONS[nome](saida), proximo: 0 };
        }
        sonsLigados.add(nome);
        audio.resume();
        agendarSons();
        clearInterval(agendaId);
        agendaId = setInterval(agendarSons, 500);
    } else {
        sonsLigados.delete(nome);
    }
    // entra e sai suave, sem estalo
    canais[nome].saida.gain.setTargetAtTime(ligar ? 0.8 : 0, audio.currentTime, 0.25);
    if (!sonsLigados.size) {
        clearInterval(agendaId);
        // descansa o processador depois que o som termina de sumir
        setTimeout(() => sonsLigados.size || audio.suspend(), 1500);
    }
    atualizarMusica();
}

/* ===== Volume e desligar sozinho ===== */
function mudarVolume(valor) {
    volumeMusica = valor;
    radio.volume = (valor / 100) ** 2;
    if (audio) saidaSons.gain.setTargetAtTime((valor / 100) ** 2, audio.currentTime, 0.05);
    try { localStorage.setItem("myDailyPlanner_volumeMusica", valor); } catch {}
}

function pararTudo() {
    if (radioLigada) desligarRadio();
    [...sonsLigados].forEach(alternarSom);
    $("musica-timer").value = "0";
}

/* ===== Painel ===== */
function atualizarMusica(textoRadio) {
    if (textoRadio) $("musica-status").textContent = textoRadio;
    $("musica-radio").setAttribute("aria-label", radioLigada ? "Pausar rádio" : "Tocar rádio");
    $("musica-radio").classList.toggle("ligada", radioLigada);
    $("musica-abrir").classList.toggle("tocando", radioLigada || sonsLigados.size > 0);
    document.querySelectorAll("[data-som]").forEach(b => b.setAttribute("aria-pressed", sonsLigados.has(b.dataset.som)));
}

function mostrarMusica(aberto) {
    $("musica").hidden = !aberto;
    $("musica-abrir").setAttribute("aria-expanded", aberto);
}

function fecharMusica() {
    mostrarMusica(false);
    $("musica-abrir").focus();
}

$("musica-abrir").addEventListener("click", () => mostrarMusica($("musica").hidden));
$("musica-fechar").addEventListener("click", fecharMusica);
$("musica-radio").addEventListener("click", () => radioLigada ? desligarRadio() : ligarRadio());
$("musica-volume").addEventListener("input", e => mudarVolume(Number(e.target.value)));
$("musica-timer").addEventListener("change", e => {
    clearTimeout(desligarId);
    const minutos = Number(e.target.value);
    if (minutos) desligarId = setTimeout(pararTudo, minutos * 60000);
});
document.querySelectorAll("[data-som]").forEach(b => b.addEventListener("click", () => alternarSom(b.dataset.som)));
document.addEventListener("keydown", e => {
    // com outra janela aberta, o Esc é dela
    if (e.key === "Escape" && !$("musica").hidden && $("modal-edicao").hidden && !document.querySelector("dialog[open]")) fecharMusica();
});

$("musica-volume").value = volumeMusica;
radio.volume = (volumeMusica / 100) ** 2;
