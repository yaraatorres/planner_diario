/* Página de apresentação: demonstração, carrossel, vela e botões conforme a pessoa já entrou ou não */
{
    const $ = id => document.getElementById(id);
    const semMovimento = matchMedia("(prefers-reduced-motion: reduce)");
    const deslizar = () => semMovimento.matches ? "auto" : "smooth";

    // quem abre pelo ícone instalado quer o planner, não a apresentação
    if (matchMedia("(display-mode: standalone)").matches) location.replace("planner.html");

    /* ===== Já entrou? ===== */
    function mostrarAcesso() {
        // sem servidor de contas (veja config.js), o planner abre direto
        const entrou = !Conta.ligada || Boolean(Conta.sessao()) && !Conta.fechouNavegador();
        document.querySelectorAll("[data-com-conta]").forEach(e => { e.hidden = !entrou; });
        document.querySelectorAll("[data-sem-conta]").forEach(e => { e.hidden = entrou; });
    }
    mostrarAcesso();
    window.addEventListener("pageshow", mostrarAcesso);
    window.addEventListener("storage", mostrarAcesso);
    Conta.registrar("visita");

    /* ===== Alto da página e volta ao topo ===== */
    const aoRolar = () => $("topo").classList.toggle("rolou", scrollY > 8);
    addEventListener("scroll", aoRolar, { passive: true });
    aoRolar();
    $("voltar-topo").addEventListener("click", evento => {
        evento.preventDefault();
        scrollTo({ top: 0, behavior: deslizar() });
        $("topo").focus({ preventScroll: true });
    });

    /* ===== Demonstração: nada é guardado ===== */
    const atividades = [["Caminhada", "07:00", true], ["Enviar relatório", "14:00"], ["Ligar para a avó", "18:30"], ["Ler 20 páginas", "21:00"]]
        .map(([nome, horario, feita = false]) => ({ nome, horario, feita }));
    function contarFeitas() {
        const feitas = atividades.filter(a => a.feita).length;
        $("demo-conta").textContent = feitas === atividades.length ? "Tudo feito. Bom descanso!" : `${feitas} de ${atividades.length} feitas`;
        $("demo").style.setProperty("--feito", feitas / atividades.length);
    }
    function porNaLista(atividade) {
        const botao = document.createElement("button");
        botao.type = "button";
        const nome = document.createElement("span");
        nome.textContent = atividade.nome;
        const hora = document.createElement("small");
        hora.textContent = atividade.horario;
        botao.append(nome, hora);
        botao.setAttribute("aria-pressed", atividade.feita);
        botao.addEventListener("click", () => {
            atividade.feita = !atividade.feita;
            botao.setAttribute("aria-pressed", atividade.feita);
            contarFeitas();
        });
        const linha = document.createElement("li");
        linha.append(botao);
        $("demo-lista").append(linha);
    }
    atividades.forEach(porNaLista);
    contarFeitas();
    $("demo-form").addEventListener("submit", evento => {
        evento.preventDefault();
        const nome = $("demo-nome").value.trim();
        if (!nome) return;
        // a folha não cresce sem fim
        if (atividades.length >= 7) { atividades.splice(4, 1); $("demo-lista").children[4].remove(); }
        atividades.push({ nome, horario: "", feita: false });
        porNaLista(atividades.at(-1));
        contarFeitas();
        $("demo-nome").value = "";
    });

    /* ===== Carrossel: arrasta, usa as setas ou escolhe pelo nome ===== */
    const trilho = $("trilho");
    const slides = [...trilho.children];
    const guias = [...document.querySelectorAll("[data-ir]")];
    let atual = 0;
    const inicioDe = slide => slide.offsetLeft - slides[0].offsetLeft;
    function marcar(indice) {
        atual = indice;
        guias.forEach((guia, i) => i === indice ? guia.setAttribute("aria-current", "true") : guia.removeAttribute("aria-current"));
        $("anterior").disabled = indice === 0;
        $("proximo").disabled = indice === slides.length - 1;
        // deixa o nome escolhido à vista, sem mexer na rolagem da página
        const barra = guias[0].parentElement;
        barra.scrollTo({ left: guias[indice].offsetLeft - (barra.clientWidth - guias[indice].offsetWidth) / 2, behavior: deslizar() });
    }
    function irPara(indice) {
        const destino = Math.max(0, Math.min(slides.length - 1, indice));
        trilho.scrollTo({ left: inicioDe(slides[destino]), behavior: deslizar() });
        marcar(destino);
    }
    let parou = null;
    trilho.addEventListener("scroll", () => {
        clearTimeout(parou);
        parou = setTimeout(() => {
            const noFim = trilho.scrollLeft + trilho.clientWidth >= trilho.scrollWidth - 2;
            const distancia = slide => Math.abs(inicioDe(slide) - trilho.scrollLeft);
            const perto = noFim ? slides.length - 1 : slides.reduce((melhor, s, i) => distancia(s) < distancia(slides[melhor]) ? i : melhor, 0);
            if (perto !== atual) marcar(perto);
        }, 120);
    }, { passive: true });
    guias.forEach((guia, i) => guia.addEventListener("click", () => irPara(i)));
    $("anterior").addEventListener("click", () => irPara(atual - 1));
    $("proximo").addEventListener("click", () => irPara(atual + 1));
    trilho.addEventListener("keydown", evento => {
        const passo = { ArrowRight: 1, ArrowLeft: -1 }[evento.key];
        if (!passo) return;
        evento.preventDefault();
        irPara(atual + passo);
    });
    marcar(0);

    /* ===== Vela ===== */
    const controle = $("vela-controle");
    function derreter() {
        const resta = 25 - Number(controle.value);
        $("vela").style.setProperty("--resta", resta / 25);
        $("vela").classList.toggle("acesa", resta > 0);
        $("vela-tempo").textContent = `${String(resta).padStart(2, "0")}:00`;
        $("vela-aviso").textContent = resta ? "Hora de focar" : "Hora da pausa. Você merece.";
        controle.setAttribute("aria-valuetext", resta ? `faltam ${resta} minutos` : "hora da pausa");
    }
    controle.addEventListener("input", derreter);
    derreter();
}
