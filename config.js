/* Endereço do login e dos dados. A chave "publishable" do Supabase é pública: quem protege os dados é o banco.
   Nunca coloque aqui a chave "secret" nem a "service_role".
   Com a url vazia, o planner funciona normalmente, sem conta e sem medição de uso. */
window.MEIA_PAGINA = location.origin === "http://localhost:8080"
    ? { url: location.origin, chave: "" }
    : { url: "", chave: "" };
