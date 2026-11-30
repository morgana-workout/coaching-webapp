/* Tema natalizio: attivo dal 30 novembre al 31 dicembre 2026. Da qui lo leggono Home, logo e schermata di apertura. */
export function ePeriodoNatale() {
  const d = new Date();
  const oggi = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  return oggi >= "2026-11-30" && oggi <= "2026-12-31";
}
export function logoApp() {
  return ePeriodoNatale() ? "/logo-natale.png" : "/logo.png";
}
