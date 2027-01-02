# Meia Página

Planner diário que roda no navegador, com calendário do mês, visão da semana, Pomodoro e sons para focar. Com uma conta, criada só com o e-mail, fica salvo e igual no computador e no celular.

**[Abrir o planner](https://meiapagina.com.br)**

![Calendário do mês com as atividades do dia ao lado](docs/calendario.png)

| Semana | Pomodoro no modo escuro |
| --- | --- |
| ![Visão da semana com o dia de hoje aberto](docs/semana.png) | ![Pomodoro com a vela no modo escuro](docs/pomodoro.png) |

## O que ele faz

- **Calendário e semana:** atividades de dia e de noite, com horário opcional.
- **Aviso na hora:** quando chega o horário de uma atividade, um aviso aparece embaixo por alguns segundos, sem som. Só funciona com o planner aberto.
- **Repetições:** todo dia ou só em alguns dias da semana. Dá para mudar ou excluir um único dia ou todos os próximos.
- **Pendências:** o que ficou para trás nos últimos 7 dias pode ser trazido para hoje de uma vez.
- **Pomodoro:** tempos ajustáveis, em forma de relógio ou de uma vela que derrete. Escolha em qual atividade focar e veja quanto tempo dedicou a ela. Foco e descanso se alternam sozinhos. Tem pausa longa a cada 4 ciclos, e a contagem continua se a página for recarregada.
- **Música e sons:** rádio lo-fi e oito sons ambientes, com desligamento automático.
- **Aparência:** modo claro e escuro, e duas paletas no modo claro. O menu lateral pode ficar aberto ou só com os ícones, clicando na logo; no celular, ele fica embaixo.
- **Conta:** em `meiapagina.com.br`, o planner só abre depois do login. Atividades, repetições, tempo de foco e preferências salvos e iguais em todos os aparelhos. O login é por um código enviado ao e-mail, sem senha, e cada aparelho continua conectado, a não ser que a pessoa desmarque a opção ao entrar.
- **Funciona sem internet:** depois da primeira visita, só a rádio precisa de conexão. O que mudar sem internet vai para a conta quando ela voltar.

## Instalar como aplicativo

- **Computador (Chrome ou Edge):** abra o site e clique no ícone de instalar, na barra de endereço.
- **Android (Chrome):** menu ⋮ e depois "Adicionar à tela inicial".
- **iPhone (Safari):** botão Compartilhar e depois "Adicionar à Tela de Início".

## Seus dados

Ao rodar no próprio computador, sem servidor de contas, o planner abre direto e as atividades ficam só no `localStorage` do navegador: limpar os dados do site apaga tudo.

Em `meiapagina.com.br`, o site também usa um servidor:

- **Conta:** guarda o e-mail e o conteúdo do planner de quem entra. Cada pessoa só acessa o próprio planner, e o painel de administração não mostra esse conteúdo. O navegador continua com uma cópia, para funcionar sem internet; sair da conta apaga a cópia daquele aparelho. Dá para excluir a conta e tudo o que está nela na própria página da conta.
- **Contagem de uso:** registra visitas, atividades criadas, focos concluídos e entradas na conta, com um número sorteado por navegador e o tipo de aparelho. Não registra o e-mail nem o texto das atividades, e só começa depois que a pessoa aceita no aviso de cookies (`cookies.js`). Quem ativa "Não rastrear" no navegador não é contado. Registros com mais de um ano são apagados conforme o site é usado.

A página `privacidade.html` explica isso para quem usa o site. As letras ficam em `letras/` (licença OFL), para o navegador não precisar buscá-las em outra empresa.

## Rodar no computador

Não há nada para instalar nem compilar. Abra o `planner.html` no navegador ou, para testar também o modo sem internet, use um servidor local:

```bash
python -m http.server 8000
```

Depois acesse `http://localhost:8000/planner.html`.

Para testar também a conta e o painel, com o Docker ligado:

```bash
python banco/preparar.py
docker compose up -d
```

O site abre em `http://localhost:8080`, e os e-mails com o código chegam em `http://localhost:8025`.

## Testes

Os testes abrem o planner em um navegador invisível e usam a página como uma pessoa usaria: adicionam atividades, adiantam o relógio e conferem o que aparece. Precisam só do Python 3.9 ou mais novo e do Chrome ou Edge.

```bash
python testes/rodar.py
```

Para rodar só alguns, informe os nomes: `python testes/rodar.py etapas foco`.

## Como é feito

HTML, CSS e JavaScript puros, sem bibliotecas.

| Arquivo | Conteúdo |
| --- | --- |
| `index.html`, `apresentacao.css` e `apresentacao.js` | Página de apresentação, no endereço principal |
| `planner.html` | Estrutura do planner |
| `style.css` | Temas, paletas e adaptação às telas |
| `script.js` | Atividades, repetições, calendário, semana e Pomodoro |
| `porta.js` | Leva ao login quem ainda não entrou na conta |
| `inicio.js` | Tema, paleta e menu guardados, antes de a página aparecer |
| `sons.js` | Rádio e sons ambientes criados com a Web Audio API |
| `sw.js` e `manifest.webmanifest` | Instalação e uso sem internet |
| `entrar.html` e `conta.js` | Login por código e contagem de uso |
| `sincronia.js` | Junta o planner do aparelho com o da conta |
| `admin.html` | Painel de quem administra o site |
| `cookies.js` | Aviso de cookies e escolha sobre a contagem de uso |
| `config.js` | Endereço do servidor da conta |
| `vercel.json` | Regras de segurança que o navegador recebe com a página |
| `banco/` e `docker-compose.yml` | Banco de dados e versão local no Docker |
| `testes/` | Testes automáticos |
