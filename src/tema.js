/* Tema natalizio: attivo dal 30 novembre al 31 dicembre 2026. Da qui lo leggono Home, logo e schermata di apertura. */
export function ePeriodoNatale(d = new Date()) {
  const oggi = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  return oggi >= "2026-11-30" && oggi <= "2026-12-31";
}

// Pasqua (calendario gregoriano) per un dato anno
function pasqua(anno) {
  const a = anno % 19, b = Math.floor(anno / 100), c = anno % 100;
  const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mese = Math.floor((h + l - 7 * m + 114) / 31), giorno = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(anno, mese - 1, giorno);
}

// Logo del momento: cambia da solo con le stagioni e le feste. Fuori da questi periodi resta il logo di sempre.
//   Capodanno 31/12 - 6/1 · Natale 30/11 - 30/12 · Halloween 18/10 - 2/11 · Pasqua da 14 giorni prima a Pasquetta
//   Estate 15/6 - 15/9 · Inverno 7/1 - 20/3
export function nomeLogoStagionale(data = new Date()) {
  const anno = data.getFullYear();
  const md = (data.getMonth() + 1) * 100 + data.getDate(); // es. 1224
  const giorno = new Date(anno, data.getMonth(), data.getDate());
  if (md >= 1231 || md <= 106) return "capodanno";
  if (md >= 1130 && md <= 1230) return "natale";
  if (md >= 1018 && md <= 1102) return "halloween";
  const p = pasqua(anno);
  const dal = new Date(p); dal.setDate(p.getDate() - 14);
  const al = new Date(p); al.setDate(p.getDate() + 1);
  if (giorno >= dal && giorno <= al) return "pasqua";
  if (md >= 615 && md <= 915) return "estate";
  if (md >= 107 && md <= 320) return "inverno";
  return null;
}
export function logoSpeciale() { return nomeLogoStagionale() !== null; }
export function logoApp() {
  const n = nomeLogoStagionale();
  return n ? `/logo-${n}.png` : "/logo.png";
}
