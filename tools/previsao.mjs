// Previsão de 7 dias para Almeirim a partir da meteoblue (Free Weather API, uso não comercial).
// A chave está num segredo do GitHub (METEOBLUE_KEY) e nunca vai para a página.
// Resultado: site/data/previsao.json
import { writeFile, mkdir } from "node:fs/promises";

const KEY = process.env.METEOBLUE_KEY || "";
const PREVIOUS = process.env.PREVIOUS_URL || "";
const OUT = new URL("../site/data/previsao.json", import.meta.url);
const LAT = 39.2024, LON = -8.6322, ASL = 15;

async function main() {
  await mkdir(new URL(".", OUT), { recursive: true });
  let out = null;
  if (KEY) {
    try {
      const u = `https://my.meteoblue.com/packages/basic-day?apikey=${encodeURIComponent(KEY)}&lat=${LAT}&lon=${LON}&asl=${ASL}&format=json&tz=Europe%2FLisbon&forecast_days=7&windspeed=kmh&temperature=C&precipitationamount=mm`;
      const r = await fetch(u, { signal: AbortSignal.timeout(30000) });
      const j = await r.json();
      if (!r.ok || j.error) throw new Error("meteoblue: " + (j.error_message || j.error || ("HTTP " + r.status)));
      const d = j.data_day || {};
      console.log("previsão: campos", Object.keys(d).join(","));
      console.log("previsão: dias", (d.time || []).join(","));
      out = { source: "meteoblue", fetched_at: new Date().toISOString(), units: j.units || {}, day: d };
    } catch (e) { console.log("previsão indisponível:", e.message); }
  } else console.log("previsão: falta o segredo METEOBLUE_KEY");
  if (!out && PREVIOUS) {
    try { const r = await fetch(PREVIOUS, { signal: AbortSignal.timeout(15000) }); if (r.ok) { out = await r.json(); out.stale = true; console.log("previsão: mantida a anterior"); } } catch {}
  }
  if (out) await writeFile(OUT, JSON.stringify(out));
}
main().catch(e => { console.error(e); process.exit(0); });
