# My Daily Planner

Planner diário que roda no navegador, com calendário do mês, visão da semana, Pomodoro e sons para focar. Sem cadastro: as atividades ficam só no seu aparelho.

**[Abrir o planner](https://plannerdiario-xi.vercel.app)**

![Calendário do mês com as atividades do dia ao lado](docs/calendario.png)

| Semana | Pomodoro no modo escuro |
| --- | --- |
| ![Visão da semana com o dia de hoje aberto](docs/semana.png) | ![Pomodoro com a vela no modo escuro](docs/pomodoro.png) |

## O que ele faz

- **Calendário e semana:** atividades de dia e de noite, com horário opcional.
- **Repetições:** todo dia ou só em alguns dias da semana. Dá para mudar ou excluir um único dia ou todos os próximos.
- **Pendências:** o que ficou para trás nos últimos 7 dias pode ser trazido para hoje de uma vez.
- **Lembretes:** aviso na hora da atividade ou até 30 minutos antes, com o planner aberto.
- **Pomodoro:** tempos ajustáveis, em forma de relógio ou de uma vela que derrete. Escolha em qual atividade focar e veja quanto tempo dedicou a ela. Foco e descanso se alternam sozinhos, com um aviso a cada troca. Tem pausa longa a cada 4 ciclos, e a contagem continua se a página for recarregada.
- **Música e sons:** rádio lo-fi e oito sons ambientes, com desligamento automático.
- **Aparência:** modo claro e escuro, e duas paletas no modo claro.
- **Cópia de segurança:** baixe um arquivo com tudo e restaure em outro aparelho.
- **Funciona sem internet:** depois da primeira visita, só a rádio precisa de conexão.

## Instalar como aplicativo

- **Computador (Chrome ou Edge):** abra o site e clique no ícone de instalar, na barra de endereço.
- **Android (Chrome):** menu ⋮ e depois "Adicionar à tela inicial".
- **iPhone (Safari):** botão Compartilhar e depois "Adicionar à Tela de Início".

## Seus dados

As atividades são guardadas no `localStorage` do navegador e não são enviadas a nenhum servidor. Por isso, cada navegador tem as suas, e limpar os dados do site apaga tudo. Use o botão de cópia, no alto da página, para guardar ou levar as atividades para outro lugar.

## Rodar no computador

Não há nada para instalar nem compilar. Abra o `index.html` no navegador ou, para testar também o modo sem internet, use um servidor local:

```bash
python -m http.server 8000
```

Depois acesse `http://localhost:8000`.

## Testes

Os testes abrem o planner em um navegador invisível e usam a página como uma pessoa usaria: adicionam atividades, adiantam o relógio e conferem o que aparece. Precisam só do Python 3.9 ou mais novo e do Chrome ou Edge.

```bash
python testes/rodar.py
```

Para rodar só alguns, informe os nomes: `python testes/rodar.py lembretes foco`.

## Como é feito

HTML, CSS e JavaScript puros, sem bibliotecas.

| Arquivo | Conteúdo |
| --- | --- |
| `index.html` | Estrutura da página |
| `style.css` | Temas, paletas e adaptação às telas |
| `script.js` | Atividades, repetições, calendário, semana, Pomodoro e cópia de segurança |
| `sons.js` | Rádio e sons ambientes criados com a Web Audio API |
| `sw.js` e `manifest.webmanifest` | Instalação e uso sem internet |
| `testes/` | Testes automáticos |
