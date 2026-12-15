import React, { useState } from "react";
import { Lightbulb } from "lucide-react";

const ISOLAMENTO = /(alzat|laterali|curl|push ?down|pushdown|french|kick ?back|estensioni|leg extension|leg curl|croci|fly|pec deck|abduzion|adduzion|polpacc|calf|face pull|reverse|pullover|pull over|shrug|crunch)/i;
export const eIsolamento = (nome) => ISOLAMENTO.test(String(nome || ""));
const SOGLIA_BASE = 4;       // allenamenti senza progressi sui multiarticolari
const SOGLIA_ISOLAMENTO = 5; // allenamenti senza progressi sugli esercizi di isolamento
export const sogliaProgressione = (nome) => (eIsolamento(nome) ? SOGLIA_ISOLAMENTO : SOGLIA_BASE);

const rip = (t) => { const m = String(t ?? "").replace(",", ".").match(/\d+(\.\d+)?/); return m ? parseFloat(m[0]) : 0; };
const maxRange = (t) => { const m = String(t ?? "").match(/\d+/g); return m && m.length ? parseInt(m[m.length - 1], 10) : 0; };

// Sedute valide dell'esercizio specifico (stesso giorno A/B del programma), una per data
export function seduteEsercizio(es, storia, scarichi = [], cambi = []) {
  const perData = {};
  storia.forEach((e) => { (perData[e.data] = perData[e.data] || []).push(e); });
  const soloTop = es.tecnica === "top_back" && (es.serie_top || 0) > 0;
  return Object.keys(perData).sort().map((d) => {
    if ((cambi || []).some((x) => x.dal === d)) return null;
    if ((scarichi || []).some((x) => d >= x.dal && d <= (x.al || x.dal))) return null;
    const righe = perData[d];
    if (righe.some((r) => r.motivo_calo)) return null;
    const utili = righe.filter((r) => (r.kg != null || r.ripetizioni) && (!soloTop || r.numero_serie <= es.serie_top));
    if (!utili.length) return null;
    const kg = Math.max(...utili.map((r) => Number(r.kg) || 0));
    const reps = utili.reduce((a, r) => a + rip(r.ripetizioni), 0);
    const repSerie = utili.map((r) => rip(r.ripetizioni));
    return { d, kg, reps, repSerie };
  }).filter(Boolean);
}

export function analisiStallo(es, storia, scarichi, cambi) {
  const N = sogliaProgressione(es.nome);
  const sed = seduteEsercizio(es, storia, scarichi, cambi);
  if (sed.length < N) return null;
  const finestra = sed.slice(-N);
  const base = finestra[0];
  const progresso = finestra.slice(1).some((s) => s.kg > base.kg + 1e-9 || (Math.abs(s.kg - base.kg) < 1e-9 && s.reps > base.reps));
  if (progresso) return null;
  const max = maxRange(es.ripetizioni);
  const ultima = finestra[finestra.length - 1];
  const alMassimo = max > 0 && ultima.repSerie.length > 0 && ultima.repSerie.every((r) => r >= max);
  return { N, totale: sed.length, tipo: alMassimo ? "carico" : max > 0 ? "rip" : "generico" };
}

export default function NotaProgressione({ es, storia, scarichi, cambi }) {
  const chiave = `prog_ok_${es.id}`;
  const [, rinfresca] = useState(0);
  const a = es.a_tempo ? null : analisiStallo(es, storia, scarichi, cambi);
  if (!a) return null;
  let visto = null;
  try { visto = JSON.parse(localStorage.getItem(chiave) || "null"); } catch (e) { visto = null; }
  if (visto != null && a.totale < visto + a.N) return null;
  const testo = a.tipo === "carico"
    ? `Hai chiuso tutte le serie al massimo delle ripetizioni: è il momento di aumentare il carico, anche di poco 💪🏻`
    : a.tipo === "rip"
      ? `Da ${a.N} allenamenti il carico è lo stesso. Prova a fare una ripetizione in più per serie: quando arrivi al massimo su tutte, passiamo al carico successivo ✨`
      : `Da ${a.N} allenamenti non vedo progressi qui. Prova ad aggiungere una ripetizione o a salire un po' di carico ✨`;
  return (
    <div className="relative mt-3.5 rounded-2xl px-3 py-2.5" style={{ background: "#E1EEFB", border: "1px solid #C9E0F7" }}>
      <span aria-hidden="true" className="absolute -top-[7px] left-6 w-3 h-3 rotate-45" style={{ background: "#E1EEFB", borderLeft: "1px solid #C9E0F7", borderTop: "1px solid #C9E0F7" }} />
      <p className="text-xs leading-snug" style={{ color: "#27466D" }}><Lightbulb size={13} strokeWidth={1.8} className="inline -mt-0.5 mr-1" style={{ color: "#3F78B3" }} />{testo}</p>
      <button onClick={() => { try { localStorage.setItem(chiave, JSON.stringify(a.totale)); } catch (e) { /* ignora */ } rinfresca((n) => n + 1); }} className="block ml-auto mt-1 text-[11px] font-semibold" style={{ color: "#3F78B3" }}>Ho capito</button>
    </div>
  );
}
