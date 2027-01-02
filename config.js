/* Endereço do login e dos dados. A chave "publishable" do Supabase é pública: quem protege os dados é o banco.
   Nunca coloque aqui a chave "secret" nem a "service_role".
   Em outros endereços a url fica vazia: o planner funciona normalmente, sem conta e sem medição de uso. */
window.MEIA_PAGINA = {
    "https://meiapagina.com.br": { url: "https://dtboypofsokycjghdjzp.supabase.co", chave: "sb_publishable_-1HShlOp0iyR2F1kX2V_gw_VAwnG6lE" },
    "http://localhost:8080": { url: "http://localhost:8080", chave: "" }
}[location.origin] || { url: "", chave: "" };
