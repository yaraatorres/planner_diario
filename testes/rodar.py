"""Roda os testes do planner em um navegador invisível.

    python testes/rodar.py              todos
    python testes/rodar.py foco etapas  só alguns

Precisa apenas do Python 3.9 ou mais novo e do Chrome, Edge ou Chromium.
Cada teste usa um perfil temporário: os dados do seu navegador não são tocados.
"""
import base64
import hashlib
import http.server
import json
import os
import shutil
import subprocess
import sys
import tempfile
import threading
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

PASTA = Path(__file__).resolve().parent
PROJETO = PASTA.parent
LIMITE = 75  # segundos por arquivo de teste
AO_MESMO_TEMPO = 4

# relógio que o teste pode adiantar (veja comum.js)
RELOGIO = """<script>{
    const Real = Date;
    const agora = () => Real.now() + (parent.desvio || 0);
    window.Date = class extends Real {
        constructor(...partes) { partes.length ? super(...partes) : super(agora()); }
        static now() { return agora(); }
    };
    // o que as regras de segurança do site bloquearem aparece em comum.js
    addEventListener("securitypolicyviolation", e => parent.bloqueios?.push(`${e.violatedDirective}: ${e.blockedURI}`));
}</script>"""


def regras_do_site():
    """As mesmas regras da internet, abrindo exceção só para o que os testes precisam."""
    regras = {c["key"]: c["value"] for c in json.loads((PROJETO / "vercel.json").read_text(encoding="utf-8"))["headers"][0]["headers"]}
    del regras["X-Frame-Options"]
    marca = base64.b64encode(hashlib.sha256(RELOGIO.removeprefix("<script>").removesuffix("</script>").encode()).digest()).decode()
    regras["Content-Security-Policy"] = (regras["Content-Security-Policy"]
        .replace("frame-ancestors 'none'", "frame-ancestors 'self'").replace("script-src 'self'", f"script-src 'self' 'unsafe-eval' 'sha256-{marca}'"))
    return regras


REGRAS = regras_do_site()


def achar_navegador():
    if os.environ.get("NAVEGADOR"):
        return os.environ["NAVEGADOR"]
    for nome in ("google-chrome", "google-chrome-stable", "chromium", "chromium-browser", "chrome", "msedge"):
        if shutil.which(nome):
            return shutil.which(nome)
    pastas = [os.environ.get(v, "") for v in ("PROGRAMFILES", "PROGRAMFILES(X86)", "LOCALAPPDATA")]
    candidatos = [Path(p, *c) for p in pastas if p for c in (
        ("Google", "Chrome", "Application", "chrome.exe"), ("Microsoft", "Edge", "Application", "msedge.exe"))]
    candidatos.append(Path("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"))
    for caminho in candidatos:
        if caminho.exists():
            return str(caminho)
    sys.exit("Não achei Chrome nem Edge. Informe o caminho na variável de ambiente NAVEGADOR.")


class Servidor(http.server.ThreadingHTTPServer):
    request_queue_size = 128
    daemon_threads = True

    def __init__(self):
        super().__init__(("127.0.0.1", 0), Pedido)
        self.chegou = threading.Event()
        self.resultado = None
        self.desligado = False
        self.pedidos = []
        self.bloqueada = False
        self.planners = {}
        self.pane = False
        self.trava = threading.Lock()

    def handle_error(self, *_):
        pass  # conexões cortadas de propósito no teste offline


class Pedido(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map,
                      ".js": "text/javascript", ".webmanifest": "application/manifest+json"}

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(PROJETO), **kwargs)

    def log_message(self, *_):
        pass

    def end_headers(self):
        if not self.path.startswith("/testes/"):
            for nome, valor in REGRAS.items():
                self.send_header(nome, valor)
        super().end_headers()

    def do_GET(self):
        if self.server.desligado:
            self.close_connection = True
            self.connection.close()
        elif self.path.split("?")[0] == "/app.html":
            pagina = (PROJETO / "planner.html").read_text(encoding="utf-8")
            pagina = pagina.replace("<head>", "<head>" + RELOGIO, 1)
            # os testes do planner abrem direto; o login obrigatório tem o próprio teste (porta.html)
            pagina = pagina.replace('<script src="porta.js"></script>', "")
            self.responder(pagina.encode("utf-8"))
        elif self.path == "/config.js":
            # a conta fala com o servidor de mentira abaixo
            self.responder(b'window.MEIA_PAGINA = { url: location.origin, chave: "teste" };', "text/javascript")
        else:
            super().do_GET()

    def do_POST(self):
        corpo = self.rfile.read(int(self.headers.get("Content-Length") or 0))
        if self.path.startswith(("/auth/", "/rest/")):
            return self.conta(self.path.split("?")[0].rsplit("/", 1)[1], json.loads(corpo))
        self.responder(b"")
        if self.path == "/desligar":
            self.server.desligado = True
        elif self.path.startswith("/resultado/"):
            self.server.resultado = json.loads(corpo)
            self.server.chegou.set()

    # imita o Supabase: o código certo é 123456 e quem administra é admin@teste.com
    def conta(self, acao, dados):
        servidor = self.server
        servidor.pedidos.append([acao, dados, self.headers.get("Authorization")])
        admin = self.headers.get("Authorization") == "Bearer admin@teste.com"
        estado, resposta = 200, None
        if acao == "verify" and dados["token"] != "123456":
            estado, resposta = 403, {"error_code": "otp_expired", "msg": "Token has expired or is invalid"}
        elif acao == "verify":
            resposta = {"access_token": dados["email"], "refresh_token": "r1", "expires_in": 3600, "user": {"email": dados["email"]}}
        elif acao == "token":
            resposta = {"access_token": "admin@teste.com", "refresh_token": "r2", "expires_in": 3600, "user": {"email": "admin@teste.com"}}
        elif acao == "pedidos":
            resposta = servidor.pedidos
        elif acao == "sou_admin":
            resposta = admin
        elif acao in ("planner_ler", "planner_salvar"):
            dono = self.headers.get("Authorization")
            with servidor.trava:
                revisao, guardado = servidor.planners.get(dono, (0, {}))
                if acao == "planner_ler":
                    resposta = {"dono": dono, "revisao": revisao, "dados": None if dados["p_revisao"] == revisao else guardado}
                elif dados["p_revisao"] == revisao:
                    resposta = revisao + 1
                    servidor.planners[dono] = (resposta, dados["p_dados"])
        elif acao == "excluir_conta":
            if admin or servidor.pane:
                estado, resposta = 403, {"code": "42501", "message": "não pode"}
            else:
                servidor.planners.pop(self.headers.get("Authorization"), None)
        elif acao == "pane":
            servidor.pane = dados["ligada"]
        elif acao.startswith("admin_") and not admin:
            estado, resposta = 403, {"code": "42501", "message": "Acesso só para administradores"}
        elif acao == "admin_resumo":
            resposta = {"visitantes": 12, "atividades": 30, "focos": 4, "celular": 7, "computador": 5, "contas": 2, "contas_novas": 1,
                        "por_dia": [{"dia": f"2027-01-{d:02}", "visitantes": d, "atividades": 2 * d, "focos": 0} for d in range(1, dados["p_dias"] + 1)][:31]}
        elif acao == "admin_contas":
            resposta = [{"id": str(i), "email": e, "criada_em": "2027-01-01T12:00:00Z", "ultimo_acesso": None,
                         "bloqueada": servidor.bloqueada and i == 2, "admin": i == 1, "total": 2}
                        for i, e in ((1, "admin@teste.com"), (2, "<b>ana</b>@teste.com")) if dados["p_busca"] in e]
        elif acao == "admin_bloquear":
            servidor.bloqueada = dados["p_bloquear"]
        self.responder(json.dumps(resposta).encode("utf-8"), "application/json", estado)

    def responder(self, corpo, tipo="text/html", estado=200):
        self.send_response(estado)
        self.send_header("Content-Type", f"{tipo}; charset=utf-8")
        self.send_header("Content-Length", str(len(corpo)))
        self.end_headers()
        self.wfile.write(corpo)


def rodar(nome, navegador):
    servidor = Servidor()
    threading.Thread(target=servidor.serve_forever, daemon=True).start()
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) if sys.version_info >= (3, 10) else tempfile.TemporaryDirectory() as perfil:
        processo = subprocess.Popen(
            [navegador, "--headless=new", "--disable-gpu", "--no-first-run", "--autoplay-policy=no-user-gesture-required",
             f"--user-data-dir={perfil}", f"http://127.0.0.1:{servidor.server_port}/testes/{nome}.html"],
            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        servidor.chegou.wait(LIMITE)
        processo.terminate()
        processo.wait(10)
    servidor.shutdown()
    servidor.server_close()
    return servidor.resultado or [{"nome": f"respondeu em {LIMITE} segundos", "passou": False, "detalhe": ""}]


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    existentes = sorted(p.stem for p in PASTA.glob("*.html"))
    nomes = sys.argv[1:] or existentes
    desconhecidos = [n for n in nomes if n not in existentes]
    if desconhecidos:
        sys.exit(f"Não existe: {', '.join(desconhecidos)}. Os testes são: {', '.join(existentes)}.")

    navegador = achar_navegador()
    passaram = falharam = 0
    with ThreadPoolExecutor(AO_MESMO_TEMPO) as fila:
        for nome, resultados in zip(nomes, fila.map(lambda n: rodar(n, navegador), nomes)):
            falhas = [r for r in resultados if not r["passou"]]
            passaram += len(resultados) - len(falhas)
            falharam += len(falhas)
            print(f"{'FALHOU' if falhas else 'ok    '} {nome}: {len(resultados) - len(falhas)} de {len(resultados)}")
            for falha in falhas:
                print(f"       - {falha['nome']}\n         {falha.get('detalhe', '')[:600]}")
    print(f"\n{passaram} passaram, {falharam} falharam.")
    sys.exit(1 if falharam else 0)


if __name__ == "__main__":
    main()
