"""Roda os testes do planner em um navegador invisível.

    python testes/rodar.py              todos
    python testes/rodar.py foco avisos  só alguns

Precisa apenas do Python 3.9 ou mais novo e do Chrome, Edge ou Chromium.
Cada teste usa um perfil temporário: os dados do seu navegador não são tocados.
"""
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
}</script>"""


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

    def handle_error(self, *_):
        pass  # conexões cortadas de propósito no teste offline


class Pedido(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map,
                      ".js": "text/javascript", ".webmanifest": "application/manifest+json"}

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(PROJETO), **kwargs)

    def log_message(self, *_):
        pass

    def do_GET(self):
        if self.server.desligado:
            self.close_connection = True
            self.connection.close()
        elif self.path.split("?")[0] == "/app.html":
            pagina = (PROJETO / "index.html").read_text(encoding="utf-8")
            # sem as fontes da internet, o resultado não depende da conexão
            pagina = pagina.replace("<head>", "<head>" + RELOGIO, 1).replace('<link rel="stylesheet" href="https', '<link data-fonte="https')
            self.responder(pagina.encode("utf-8"))
        else:
            super().do_GET()

    def do_POST(self):
        corpo = self.rfile.read(int(self.headers.get("Content-Length") or 0))
        self.responder(b"")
        if self.path == "/desligar":
            self.server.desligado = True
        elif self.path.startswith("/resultado/"):
            self.server.resultado = json.loads(corpo)
            self.server.chegou.set()

    def responder(self, corpo):
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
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
                print(f"       - {falha['nome']}\n         {falha['detalhe'][:600]}")
    print(f"\n{passaram} passaram, {falharam} falharam.")
    sys.exit(1 if falharam else 0)


if __name__ == "__main__":
    main()
