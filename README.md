# Meia Página

Planner diário que roda no navegador, com calendário do mês, visão da semana, Pomodoro e sons para focar. Não precisa de cadastro, e as atividades ficam só no seu aparelho.

**[Abrir o planner](https://plannerdiario-xi.vercel.app)**

![Calendário do mês com as atividades do dia ao lado](docs/calendario.png)

| Semana | Pomodoro no modo escuro |
| --- | --- |
| ![Visão da semana com o dia de hoje aberto](docs/semana.png) | ![Pomodoro com a vela no modo escuro](docs/pomodoro.png) |

## O que ele faz

- **Calendário e semana:** atividades de dia e de noite, com horário opcional.
- **Repetições:** todo dia ou só em alguns dias da semana. Dá para mudar ou excluir um único dia ou todos os próximos.
- **Pendências:** o que ficou para trás nos últimos 7 dias pode ser trazido para hoje de uma vez.
- **Pomodoro:** tempos ajustáveis, em forma de relógio ou de uma vela que derrete. Escolha em qual atividade focar e veja quanto tempo dedicou a ela. Foco e descanso se alternam sozinhos. Tem pausa longa a cada 4 ciclos, e a contagem continua se a página for recarregada.
- **Música e sons:** rádio lo-fi e oito sons ambientes, com desligamento automático.
- **Aparência:** modo claro e escuro, e duas paletas no modo claro.
- **Cópia de segurança:** baixe um arquivo com tudo e restaure em outro aparelho.
- **Funciona sem internet:** depois da primeira visita, só a rádio precisa de conexão.

## Instalar como aplicativo

- **Computador (Chrome ou Edge):** abra o site e clique no ícone de instalar, na barra de endereço.
- **Android (Chrome):** menu ⋮ e depois "Adicionar à tela inicial".
- **iPhone (Safari):** botão Compartilhar e depois "Adicionar à Tela de Início".

## Seus dados

As atividades são guardadas no `localStorage` do navegador e não são enviadas a nenhum servidor, nem por quem entra com uma conta. Por isso, cada navegador tem as suas, e limpar os dados do site apaga tudo. Use o botão de cópia, no alto da página, para guardar ou levar as atividades para outro lugar.

Em `meiapagina.com.br`, o site também usa um servidor para duas coisas:

- **Conta (opcional):** guarda o e-mail de quem entra, que recebe um código em vez de usar senha.
- **Contagem de uso:** registra visitas, atividades criadas, focos concluídos e entradas na conta, com um número sorteado por navegador e o tipo de aparelho. Não registra o e-mail nem o texto das atividades, e fica desligada para quem ativa "Não rastrear" no navegador.

## Rodar no computador

Não há nada para instalar nem compilar. Abra o `index.html` no navegador ou, para testar também o modo sem internet, use um servidor local:

```bash
python -m http.server 8000
```

Depois acesse `http://localhost:8000`.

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
| `index.html` | Estrutura da página |
| `style.css` | Temas, paletas e adaptação às telas |
| `script.js` | Atividades, repetições, calendário, semana, Pomodoro e cópia de segurança |
| `sons.js` | Rádio e sons ambientes criados com a Web Audio API |
| `sw.js` e `manifest.webmanifest` | Instalação e uso sem internet |
| `entrar.html` e `conta.js` | Login por código e contagem de uso |
| `admin.html` | Painel de quem administra o site |
| `config.js` | Endereço do servidor da conta |
| `banco/` e `docker-compose.yml` | Banco de dados e versão local no Docker |
| `testes/` | Testes automáticos |
