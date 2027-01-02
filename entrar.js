const $ = id => document.getElementById(id);
const avisar = texto => { $("aviso").textContent = texto; };
let email = "";

function mostrar(id) {
    for (const parte of ["form-email", "form-codigo", "logado"]) $(parte).hidden = parte !== id;
    // sem conta não há planner para voltar
    document.querySelector(".voltar").hidden = Conta.ligada && id !== "logado";
}

function explicar(erro) {
    if (erro.codigo === "user_banned") return "Esta conta está bloqueada.";
    if (erro.codigo === "otp_expired" || erro.status === 403) return "Código errado ou vencido. Confira ou peça outro.";
    if (erro.status === 429) return "Muitos pedidos seguidos. Espere um minuto e tente de novo.";
    if (erro.status === 400 || erro.status === 422) return "Confira o e-mail digitado.";
    return "Não consegui conectar. Tente de novo daqui a pouco.";
}

// trava o botão durante o pedido, para não enviar duas vezes
async function tentar(botao, acao) {
    botao.disabled = true;
    avisar("");
    try { await acao(); } catch (erro) { avisar(explicar(erro)); } finally { botao.disabled = false; }
}

async function mostrarLogado() {
    mostrar("logado");
    $("excluir-confirma").hidden = true;
    $("excluir").hidden = false;
    $("logado-email").textContent = Conta.sessao()?.email || "";
    Sincronia.sincronizar();
    try {
        const admin = await Conta.chamar("sou_admin") === true;
        $("abrir-painel").hidden = !admin;
        // o servidor também recusa: o painel não pode ficar sem ninguém
        if (admin) $("excluir").hidden = $("excluir-confirma").hidden = true;
    } catch {}
}

$("form-email").addEventListener("submit", evento => {
    evento.preventDefault();
    tentar(evento.submitter || $("form-email").querySelector("button"), async () => {
        email = $("email").value.trim();
        await Conta.pedirCodigo(email);
        $("email-enviado").textContent = email;
        $("codigo").value = "";
        mostrar("form-codigo");
        $("codigo").focus();
    });
});
$("form-codigo").addEventListener("submit", evento => {
    evento.preventDefault();
    tentar($("form-codigo").querySelector("[type=submit]"), async () => {
        await Conta.entrar(email, $("codigo").value.replace(/\D/g, ""), $("continuar").checked);
        // o planner abre e busca o que está na conta
        location.replace("planner.html");
    });
});
$("continuar").addEventListener("change", () => { $("continuar-dica").hidden = $("continuar").checked; });
$("reenviar").addEventListener("click", () => tentar($("reenviar"), async () => {
    await Conta.pedirCodigo(email);
    avisar("Enviamos outro código. Use o mais recente.");
}));
$("trocar-email").addEventListener("click", () => { avisar(""); mostrar("form-email"); $("email").focus(); });
$("sair").addEventListener("click", () => tentar($("sair"), async () => {
    const saiu = await Sincronia.sair(() =>
        confirm("Não consegui enviar suas últimas mudanças para a conta. Se sair agora, elas serão apagadas deste aparelho. Sair mesmo assim?"));
    if (!saiu) return;
    mostrar("form-email");
    avisar("Você saiu. Suas atividades continuam salvas na conta.");
}));

$("excluir").addEventListener("click", () => {
    avisar("");
    $("excluir").hidden = true;
    $("excluir-confirma").hidden = false;
    $("excluir-nao").focus();
});
$("excluir-nao").addEventListener("click", () => {
    avisar("");
    $("excluir-confirma").hidden = true;
    $("excluir").hidden = false;
    $("excluir").focus();
});
$("excluir-sim").addEventListener("click", async () => {
    $("excluir-sim").disabled = true;
    avisar("");
    try {
        await Sincronia.excluirConta();
        mostrar("form-email");
        avisar("Sua conta e seu planner foram excluídos.");
    } catch {
        avisar("Não consegui confirmar a exclusão. Confira a internet e tente de novo.");
    } finally { $("excluir-sim").disabled = false; }
});

// cadastro e login são o mesmo passo: a conta nasce no primeiro código
if (location.hash === "#cadastro") $("titulo-entrar").textContent = "Criar conta";

if (!Conta.ligada) {
    mostrar("");
    avisar("O login ainda não está disponível.");
} else if (Conta.sessao()) mostrarLogado();
else Conta.registrar("visita");
