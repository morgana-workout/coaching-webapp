import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

const reale = createClient(supabaseUrl, supabaseKey, {
  auth: { detectSessionInUrl: false },
});

// Anteprima della coach ("Vedi l'app come la vede la cliente"): solo visione.
// Finché window.__soloLettura è attivo, nessuna scrittura raggiunge il database:
// inserimenti, modifiche, cancellazioni, caricamenti di file, avvisi e notifiche vengono ignorati senza errori.
const ferma = () => typeof window !== "undefined" && !!window.__soloLettura;
const chiuso = () => new Proxy(function () {}, {
  get(_, k) {
    if (k === "then") return (res, rej) => Promise.resolve({ data: null, error: null, count: 0, status: 200 }).then(res, rej);
    return () => chiuso();
  },
  apply: () => chiuso(),
});
const SCRITTURE = ["insert", "update", "upsert", "delete"];
const RPC_LETTURA = ["bilancio_info", "bilancio_avanzato_info", "ultima_attivita_clienti"];
const FUNZIONI_OK = ["traduci"];
const bind = (t, k) => { const v = t[k]; return typeof v === "function" ? v.bind(t) : v; };

export const supabase = new Proxy(reale, {
  get(t, k) {
    if (k === "from") {
      return (tab) => {
        const b = t.from(tab);
        return new Proxy(b, { get(bt, m) { return ferma() && SCRITTURE.includes(m) ? () => chiuso() : bind(bt, m); } });
      };
    }
    if (k === "rpc") return (nome, ...a) => (ferma() && !RPC_LETTURA.includes(nome) ? chiuso() : t.rpc(nome, ...a));
    if (k === "functions") {
      return new Proxy(t.functions, { get(ft, m) { if (m === "invoke") return (nome, ...a) => (ferma() && !FUNZIONI_OK.includes(nome) ? Promise.resolve({ data: null, error: null }) : ft.invoke(nome, ...a)); return bind(ft, m); } });
    }
    if (k === "storage") {
      return new Proxy(t.storage, { get(st, m) {
        if (m === "from") return (bucket) => new Proxy(st.from(bucket), { get(bt, n) { return ferma() && ["upload", "remove", "move", "copy", "update"].includes(n) ? () => Promise.resolve({ data: null, error: null }) : bind(bt, n); } });
        return bind(st, m);
      } });
    }
    if (k === "auth") {
      return new Proxy(t.auth, { get(at, m) { return ferma() && ["signOut", "updateUser", "signUp", "signInWithPassword", "resetPasswordForEmail", "setSession"].includes(m) ? () => Promise.resolve({ data: null, error: null }) : bind(at, m); } });
    }
    return bind(t, k);
  },
});
