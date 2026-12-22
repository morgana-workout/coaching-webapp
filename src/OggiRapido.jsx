import React, { useState, useEffect } from "react";
import { supabase } from "./supabaseClient";
import { createPortal } from "react-dom";
import { Droplets, Footprints, Dumbbell, Apple, Minus, Check, X } from "lucide-react";

const pad = (n) => (n < 10 ? "0" + n : "" + n);
const dataLocale = (d) => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
const giorniFa = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return dataLocale(d); };
const num = (n) => Number(n || 0).toLocaleString("it-IT");
const litri = (ml) => (ml / 1000).toLocaleString("it-IT", { maximumFractionDigits: 2 });
const BICCHIERE = 250;
const BOTTIGLIA = 500;
const OB_PASSI_DEFAULT = 8000;
const NAVY = "#27466D";
const AZZ = "#4F8FD0";
const CHIARO = "#E1EEFB";
const BORDO = "#C9E0F7";

const etichettaGiorno = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d).toLocaleDateString("it-IT", { weekday: "short", day: "numeric", month: "short" }); };

// Storico degli ultimi 30 giorni di passi o acqua: si toccano le righe per inserire o correggere i giorni mancanti
function StoricoSheet({ tipo, clientId, soloLettura, onChiudi }) {
  const passi = tipo === "passi";
  const tab = passi ? "passi_giorni" : "acqua_giorni";
  const campo = passi ? "passi" : "ml";
  const campoOb = passi ? "obiettivo" : "obiettivo_ml";
  const obDefault = passi ? OB_PASSI_DEFAULT : 2000;
  const [righe, setRighe] = useState(null);
  const [bozza, setBozza] = useState({});
  const [fatto, setFatto] = useState({});
  const [errore, setErrore] = useState("");
  const giorni = Array.from({ length: 30 }, (_, i) => giorniFa(i));
  useEffect(() => {
    (async () => {
      const { data } = await supabase.from(tab).select("*").eq("client_id", clientId).gte("data", giorniFa(29)).order("data", { ascending: false });
      setRighe(data || []);
    })();
  }, [clientId, tab]);
  const salva = async (data, valore) => {
    if (soloLettura) return;
    setErrore("");
    const max = passi ? 100000 : 10000;
    const v = Math.max(0, Math.min(max, Math.round(Number(valore) || 0)));
    const esistente = (righe || []).find((r) => r.data === data);
    const ob = esistente?.[campoOb] || (righe || []).find((r) => r[campoOb])?.[campoOb] || obDefault;
    const nuova = { client_id: clientId, data, [campo]: v, [campoOb]: ob, updated_at: new Date().toISOString() };
    setRighe((rr) => [nuova, ...(rr || []).filter((r) => r.data !== data)].sort((a, b) => b.data.localeCompare(a.data)));
    const { error } = await supabase.from(tab).upsert(nuova, { onConflict: "client_id,data" });
    if (error) { setErrore("Non siamo riusciti a salvare, riprova 🫶🏻"); return; }
    setFatto((f) => ({ ...f, [data]: true }));
    setTimeout(() => setFatto((f) => ({ ...f, [data]: false })), 1500);
  };
  const Icona = passi ? Footprints : Droplets;
  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-end justify-center" style={{ background: "rgba(39,70,109,.45)" }} onClick={onChiudi}>
      <div className="w-full max-w-md rounded-t-3xl bg-white flex flex-col" style={{ maxHeight: "85vh", paddingBottom: "env(safe-area-inset-bottom, 0px)" }} onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-4 pt-4 pb-2">
          <p className="text-base font-bold flex items-center gap-1.5" style={{ color: NAVY }}><Icona size={17} strokeWidth={1.8} style={{ color: "#3F78B3" }} /> {passi ? "Storico passi" : "Storico acqua"}</p>
          <button onClick={onChiudi} aria-label="Chiudi" className="w-8 h-8 rounded-full flex items-center justify-center" style={{ background: CHIARO, color: NAVY }}><X size={16} /></button>
        </div>
        <p className="px-4 pb-2 text-[11px]" style={{ color: "#7a8da3" }}>Ultimi 30 giorni. {passi ? "Tocca un giorno e scrivi i passi: si salva da solo." : "Con + e − aggiungi o togli un bicchiere (250 ml) a quel giorno."}</p>
        <div className="overflow-y-auto px-4 pb-4 space-y-1.5">
          {!righe && <p className="text-sm text-center py-6" style={{ color: "#7a8da3" }}>Un attimo…</p>}
          {righe && giorni.map((g) => {
            const r = righe.find((x) => x.data === g);
            const val = r ? Number(r[campo]) || 0 : null;
            const ob = r?.[campoOb] || righe.find((x) => x[campoOb])?.[campoOb] || obDefault;
            const mancante = val === null;
            return (
              <div key={g} className="flex items-center gap-2 rounded-xl px-3 py-2" style={{ background: mancante ? "#F5FAFE" : "#fff", border: `1px solid ${BORDO}` }}>
                <div className="flex-1 min-w-0">
                  <p className="text-[13px] font-semibold capitalize" style={{ color: NAVY }}>{etichettaGiorno(g)}{g === giorniFa(0) ? " · oggi" : ""}</p>
                  <div className="h-1.5 rounded-full overflow-hidden mt-1" style={{ background: CHIARO }}><div className="h-full rounded-full" style={{ width: `${Math.min(100, ((val || 0) / ob) * 100)}%`, background: AZZ }} /></div>
                </div>
                {passi ? (
                  <input type="number" inputMode="numeric" min="0" max="100000" disabled={soloLettura}
                    value={bozza[g] !== undefined ? bozza[g] : (val ? String(val) : "")}
                    placeholder="—" aria-label={`Passi ${etichettaGiorno(g)}`}
                    onChange={(e) => setBozza((b) => ({ ...b, [g]: e.target.value }))}
                    onBlur={() => { if (bozza[g] !== undefined) { if (bozza[g] !== "" || val !== null) salva(g, bozza[g]); setBozza((b) => { const n = { ...b }; delete n[g]; return n; }); } }}
                    onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }}
                    className="w-24 rounded-lg px-2 py-1.5 text-base font-bold text-right" style={{ background: CHIARO, color: NAVY, border: "none", outline: "none" }} />
                ) : (
                  <div className="flex items-center gap-1.5">
                    <button onClick={() => salva(g, (val || 0) - BICCHIERE)} disabled={soloLettura || !val} aria-label="Togli un bicchiere" className="w-8 h-8 rounded-full flex items-center justify-center disabled:opacity-30" style={{ background: CHIARO, color: NAVY }}><Minus size={14} /></button>
                    <span className="w-14 text-center text-sm font-bold" style={{ color: mancante ? "#A9B8C9" : NAVY }}>{mancante ? "—" : `${litri(val)} L`}</span>
                    <button onClick={() => salva(g, (val || 0) + BICCHIERE)} disabled={soloLettura} aria-label="Aggiungi un bicchiere" className="w-8 h-8 rounded-full flex items-center justify-center text-white font-bold" style={{ background: NAVY }}>+</button>
                  </div>
                )}
                <span className="w-4 flex-shrink-0">{fatto[g] && <Check size={14} style={{ color: AZZ }} />}</span>
              </div>
            );
          })}
          {errore && <p className="text-[11px]" style={{ color: "#7a6a3a" }}>{errore}</p>}
        </div>
      </div>
    </div>,
    document.body
  );
}

// Passi del giorno: la cliente li scrive guardando Salute (Apple) o Google Fit / Salute Samsung
function PassiRapidi({ clientId, soloLettura }) {
  const [righe, setRighe] = useState(null);
  const [giorno, setGiorno] = useState(0); // 0 = oggi, 1 = ieri
  const [testo, setTesto] = useState("");
  const [modOb, setModOb] = useState(false);
  const [storico, setStorico] = useState(false);
  const [ok, setOk] = useState(false);
  const [errore, setErrore] = useState("");
  const data = giorniFa(giorno);

  const carica = async () => {
    const { data: r } = await supabase.from("passi_giorni").select("*").eq("client_id", clientId).gte("data", giorniFa(13)).order("data", { ascending: false });
    setRighe(r || []);
  };
  useEffect(() => { carica(); }, [clientId]);
  const riga = (righe || []).find((r) => r.data === data);
  useEffect(() => { setTesto(riga?.passi ? String(riga.passi) : ""); setOk(false); }, [giorno, righe?.length, riga?.passi]);

  if (!righe) return null;
  const ob = riga?.obiettivo || righe[0]?.obiettivo || OB_PASSI_DEFAULT;
  const passi = riga?.passi || 0;

  const salva = async (nuovi, nuovoOb = ob) => {
    if (soloLettura) return;
    setErrore("");
    const p = Math.max(0, Math.min(100000, Math.round(Number(nuovi) || 0)));
    const nuova = { client_id: clientId, data, passi: p, obiettivo: nuovoOb, updated_at: new Date().toISOString() };
    setRighe((rr) => [nuova, ...rr.filter((r) => r.data !== data)].sort((a, b) => b.data.localeCompare(a.data)));
    const { error } = await supabase.from("passi_giorni").upsert(nuova, { onConflict: "client_id,data" });
    if (error) { setErrore("Non siamo riusciti a salvare, riprova 🫶🏻"); carica(); } else { setOk(true); setTimeout(() => setOk(false), 1800); }
  };

  return (
    <div className="rounded-2xl p-3 h-full flex flex-col justify-between gap-2" style={{ background: "#fff", border: `1.5px solid ${BORDO}` }}>
      <div className="flex items-center justify-between gap-1">
        <button onClick={() => setStorico(true)} aria-label="Apri lo storico dei passi" className="text-[13px] font-bold flex items-center gap-1" style={{ color: NAVY }}><Footprints size={15} strokeWidth={1.8} style={{ color: "#3F78B3" }} /> Passi <span style={{ color: "#7a8da3", fontWeight: 500 }}>›</span></button>
        <button onClick={() => setGiorno(giorno === 0 ? 1 : 0)} className="text-[10px] font-semibold rounded-full px-2 py-0.5" style={{ background: CHIARO, color: "#3F78B3" }}>{giorno === 0 ? "oggi" : "ieri"} ⇄</button>
      </div>
      <div className="flex items-center gap-1.5">
        <input type="number" inputMode="numeric" min="0" max="100000" value={testo} onChange={(e) => setTesto(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") { e.currentTarget.blur(); salva(testo); } }}
          placeholder="0" aria-label="Passi" disabled={soloLettura}
          className="min-w-0 flex-1 rounded-xl px-2 py-1.5 text-2xl font-bold leading-none" style={{ background: CHIARO, color: NAVY, border: "none", outline: "none", width: "100%" }} />
        <button onClick={() => salva(testo)} disabled={soloLettura || testo === ""} aria-label="Salva i passi" className="w-9 h-9 rounded-full flex items-center justify-center text-white disabled:opacity-40 flex-shrink-0" style={{ background: ok ? AZZ : NAVY }}><Check size={16} /></button>
      </div>
      <div className="h-2 rounded-full overflow-hidden" style={{ background: CHIARO }}><div className="h-full rounded-full" style={{ width: `${Math.min(100, (passi / ob) * 100)}%`, background: "linear-gradient(90deg,#4F8FD0,#7DB4E8)", transition: "width .3s" }} /></div>
      {modOb ? (
        <select value={ob} onChange={(e) => { salva(passi, Number(e.target.value)); setModOb(false); }} className="text-[11px] rounded-lg px-1.5 py-1 w-full" style={{ border: `1px solid ${BORDO}`, color: NAVY }}>
          {Array.from({ length: 18 }, (_, i) => 3000 + i * 1000).map((v) => <option key={v} value={v}>{num(v)} passi</option>)}
        </select>
      ) : (
        <button onClick={() => setModOb(true)} className="text-[10px]" style={{ color: "#7a8da3" }}>obiettivo {num(ob)} ✎</button>
      )}
      {errore && <p className="text-[11px]" style={{ color: "#7a6a3a" }}>{errore}</p>}
      {storico && <StoricoSheet tipo="passi" clientId={clientId} soloLettura={soloLettura} onChiudi={() => { setStorico(false); carica(); }} />}
    </div>
  );
}

// Acqua del giorno: stessa tabella dell'acqua già usata nell'app
function AcquaRapida({ clientId, soloLettura }) {
  const [righe, setRighe] = useState(null);
  const [errore, setErrore] = useState("");
  const [giorno, setGiorno] = useState(0); // 0 = oggi, 1 = ieri
  const [storico, setStorico] = useState(false);
  const oggi = giorniFa(giorno);
  const carica = async () => {
    const { data } = await supabase.from("acqua_giorni").select("*").eq("client_id", clientId).gte("data", giorniFa(13)).order("data", { ascending: false });
    setRighe(data || []);
  };
  useEffect(() => { carica(); }, [clientId]);
  if (!righe) return null;
  const rigaOggi = righe.find((r) => r.data === oggi);
  const ob = rigaOggi?.obiettivo_ml || righe[0]?.obiettivo_ml || 2000;
  const ml = rigaOggi?.ml || 0;
  const salva = async (nuovoMl) => {
    if (soloLettura) return;
    setErrore("");
    const nuova = { client_id: clientId, data: oggi, ml: Math.max(0, Math.min(10000, nuovoMl)), obiettivo_ml: ob, updated_at: new Date().toISOString() };
    setRighe((rr) => [nuova, ...rr.filter((r) => r.data !== oggi)].sort((a, b) => b.data.localeCompare(a.data)));
    const { error } = await supabase.from("acqua_giorni").upsert(nuova, { onConflict: "client_id,data" });
    if (error) { setErrore("Non siamo riusciti a salvare, riprova 🫶🏻"); carica(); }
  };
  const nBicchieri = Math.min(12, Math.max(1, Math.ceil(ob / BICCHIERE)));
  const pieni = Math.floor(ml / BICCHIERE);
  return (
    <div className="rounded-2xl p-3 h-full flex flex-col justify-between gap-2" style={{ background: "#fff", border: `1.5px solid ${BORDO}` }}>
      <div className="flex items-center justify-between gap-1">
        <button onClick={() => setStorico(true)} aria-label="Apri lo storico dell'acqua" className="text-[13px] font-bold flex items-center gap-1" style={{ color: NAVY }}><Droplets size={15} strokeWidth={1.8} style={{ color: "#3F78B3" }} /> Acqua <span style={{ color: "#7a8da3", fontWeight: 500 }}>›</span></button>
        <button onClick={() => setGiorno(giorno === 0 ? 1 : 0)} className="text-[10px] font-semibold rounded-full px-2 py-0.5" style={{ background: CHIARO, color: "#3F78B3" }}>{giorno === 0 ? "oggi" : "ieri"} ⇄</button>
      </div>
      <p className="text-2xl font-bold leading-none" style={{ color: NAVY }}>{litri(ml)} <span className="text-[11px] font-medium" style={{ color: "#7a8da3" }}>/ {litri(ob)} L</span></p>
      <div className="h-2 rounded-full overflow-hidden" style={{ background: CHIARO }}><div className="h-full rounded-full" style={{ width: `${Math.min(100, (ml / ob) * 100)}%`, background: "linear-gradient(90deg,#4F8FD0,#7DB4E8)", transition: "width .3s" }} /></div>
      <div className="flex gap-0.5">{Array.from({ length: nBicchieri }, (_, i) => <span key={i} className="flex-1 h-3 rounded-sm" style={{ background: i < pieni ? AZZ : CHIARO }} />)}</div>
      <div className="grid grid-cols-2 gap-1.5">
        <button onClick={() => salva(ml + BICCHIERE)} disabled={soloLettura} className="py-2 rounded-lg text-[11px] font-semibold text-white" style={{ background: NAVY }}>+ Bicchiere</button>
        <button onClick={() => salva(ml + BOTTIGLIA)} disabled={soloLettura} className="py-2 rounded-lg text-[11px] font-semibold text-white" style={{ background: NAVY }}>+ 500 ml</button>
      </div>
      <button onClick={() => salva(ml - BICCHIERE)} disabled={soloLettura || ml <= 0} className="w-full py-1.5 rounded-lg text-[11px] flex items-center justify-center gap-1 disabled:opacity-40" style={{ background: CHIARO, color: NAVY }}><Minus size={12} /> Togli un bicchiere</button>
      {errore && <p className="text-[11px]" style={{ color: "#7a6a3a" }}>{errore}</p>}
      {storico && <StoricoSheet tipo="acqua" clientId={clientId} soloLettura={soloLettura} onChiudi={() => { setStorico(false); carica(); }} />}
    </div>
  );
}

// Blocco in cima alla Home della cliente: passi e acqua da segnare subito, poi allenamento e nutrizione da aprire
export function OggiRapido({ client, onApri, menu = [], soloLettura = false }) {
  const haLog = menu.some((m) => m.key === "log");
  const nutr = menu.find((m) => m.key === "kcal" || m.key === "nutrizione");
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3 items-stretch">
        <PassiRapidi clientId={client.id} soloLettura={soloLettura} />
        <AcquaRapida clientId={client.id} soloLettura={soloLettura} />
      </div>
      {(haLog || nutr) && (
        <div className={`grid gap-3 ${haLog && nutr ? "grid-cols-2" : "grid-cols-1"}`}>
          {haLog && (
            <button onClick={() => onApri("log")} className="rounded-2xl px-3 py-4 flex items-center justify-center gap-2 text-white" style={{ background: NAVY }}>
              <Dumbbell size={17} strokeWidth={1.75} /><span className="font-semibold text-sm">Allenamento</span>
            </button>
          )}
          {nutr && (
            <button onClick={() => onApri(nutr.key)} className="rounded-2xl px-3 py-4 flex items-center justify-center gap-2 text-white" style={{ background: AZZ }}>
              <Apple size={17} strokeWidth={1.75} /><span className="font-semibold text-sm">Nutrizione</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}

// Lato coach: andamento dei passi delle ultime 2 settimane
export function PassiCoach({ clientId, nome }) {
  const [righe, setRighe] = useState(null);
  useEffect(() => { supabase.from("passi_giorni").select("*").eq("client_id", clientId).gte("data", giorniFa(13)).order("data", { ascending: false }).then(({ data }) => setRighe(data || [])); }, [clientId]);
  if (!righe) return null;
  const reg = righe.filter((r) => r.passi > 0);
  const media = reg.length ? reg.reduce((a, r) => a + r.passi, 0) / reg.length : 0;
  const ob = righe[0]?.obiettivo || OB_PASSI_DEFAULT;
  const ok = reg.filter((r) => r.passi >= (r.obiettivo || ob)).length;
  const giorni = Array.from({ length: 14 }, (_, i) => { const d = giorniFa(13 - i); const r = righe.find((x) => x.data === d); return { d, p: r?.passi || 0, ob: r?.obiettivo || ob }; });
  const ultimi7 = giorni.slice(7).filter((g) => g.p > 0);
  const prec7 = giorni.slice(0, 7).filter((g) => g.p > 0);
  const m7 = ultimi7.length ? ultimi7.reduce((a, g) => a + g.p, 0) / ultimi7.length : 0;
  const mp = prec7.length ? prec7.reduce((a, g) => a + g.p, 0) / prec7.length : 0;
  const delta = m7 && mp ? Math.round(((m7 - mp) / mp) * 100) : null;
  return (
    <div className="rounded-2xl p-4 space-y-2" style={{ background: "#fff", border: "1px solid #dbe7f3" }}>
      <p className="text-sm font-semibold flex items-center gap-1.5" style={{ color: NAVY }}><Footprints size={16} strokeWidth={1.8} style={{ color: "#3F78B3" }} /> Passi giornalieri (NEAT)</p>
      <p className="text-[11px]" style={{ color: "#7a8da3" }}>Ultimi 14 giorni, inseriti dalla cliente</p>
      {reg.length === 0 ? <p className="text-xs" style={{ color: "#7a8da3" }}>{(nome || "").split(" ")[0]} non ha ancora registrato i passi.</p> : (
        <>
          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-xl p-2.5 text-center" style={{ background: "#F5FAFE", border: "1px solid #dbe7f3" }}><p className="text-lg font-semibold" style={{ color: NAVY }}>{num(Math.round(media))}</p><p className="text-[10px]" style={{ color: "#7a8da3" }}>media giornaliera</p></div>
            <div className="rounded-xl p-2.5 text-center" style={{ background: "#F5FAFE", border: "1px solid #dbe7f3" }}><p className="text-lg font-semibold" style={{ color: NAVY }}>{ok}/{reg.length}</p><p className="text-[10px]" style={{ color: "#7a8da3" }}>giorni all'obiettivo</p></div>
            <div className="rounded-xl p-2.5 text-center" style={{ background: "#F5FAFE", border: "1px solid #dbe7f3" }}><p className="text-lg font-semibold" style={{ color: NAVY }}>{delta === null ? "—" : `${delta > 0 ? "+" : ""}${delta}%`}</p><p className="text-[10px]" style={{ color: "#7a8da3" }}>ultimi 7 vs 7 prima</p></div>
          </div>
          <div className="flex items-end gap-1 h-12">{giorni.map((g) => <div key={g.d} className="flex-1 rounded-t" style={{ height: `${Math.max(4, Math.min(100, (g.p / g.ob) * 100))}%`, background: g.p >= g.ob && g.p > 0 ? AZZ : BORDO }} />)}</div>
          {media < ob * 0.6 && <div className="rounded-xl p-2.5 text-xs leading-snug" style={{ background: "#FFFBEF", border: "1px solid #F7E9BE", color: "#6b5d2e" }}>Livello di attività non strutturata (NEAT) medio inferiore all'obiettivo: margine per aumentare il dispendio energetico giornaliero senza intervenire sul volume di allenamento.</div>}
        </>
      )}
    </div>
  );
}
