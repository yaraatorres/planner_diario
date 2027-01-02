/* Roda no <head>, antes de a página ser desenhada, para nada piscar.
   Fica em arquivo porque o site não aceita código solto dentro do HTML (veja vercel.json). */
{
    const pagina = document.documentElement.dataset;
    const guardado = nome => { try { return localStorage.getItem(nome); } catch { return null; } };
    pagina.tema = guardado("myDailyPlanner_tema") || "claro";
    pagina.paleta = guardado("myDailyPlanner_paleta") === "original" ? "original" : "verde";
    // em tela média o menu começa recolhido, para não apertar o planner
    pagina.menu = matchMedia("(min-width: 1201px)").matches && guardado("meiaPagina_menu") !== "recolhido" ? "aberto" : "recolhido";
}
