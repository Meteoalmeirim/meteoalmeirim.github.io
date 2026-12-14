// Páginas e imagens para partilhar nas redes sociais, com os dados do momento:
//   site/previsao/index.html      + site/partilha/previsao.png
//   site/qualidade-ar/index.html  + site/partilha/qualidade-ar.png
// As páginas são a página principal só com a secção escolhida (os dados carregam ao vivo).
// As imagens são as pré-visualizações que o Facebook, WhatsApp, X, etc. mostram ao colar o link.
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { Resvg } from "@resvg/resvg-js";

const SITE = "https://meteoalmeirim.github.io";
const ROOT = new URL("../site/", import.meta.url);
const W = 1200, H = 630;
const FONT = "DejaVu Sans, Liberation Sans, Arial, sans-serif";
const stamp = Date.now();
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const n0 = v => v == null || isNaN(v) ? "--" : Math.round(v).toString();
const n1 = v => v == null || isNaN(v) ? "--" : (Math.round(v * 10) / 10).toString().replace(".", ",");
const hhmm = ms => new Date(ms).toLocaleTimeString("pt-PT", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Lisbon" });
const dataPT = ms => new Date(ms).toLocaleDateString("pt-PT", { day: "numeric", month: "long", timeZone: "Europe/Lisbon" });

function png(svg) {
  return new Resvg(svg, { fitTo: { mode: "width", value: W }, font: { loadSystemFonts: true, defaultFontFamily: "DejaVu Sans" } }).render().asPng();
}
function frame(inner, title, sub) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <rect width="${W}" height="${H}" fill="#eef1f2"/>
  <rect width="${W}" height="110" fill="#1f5f7a"/>
  <text x="48" y="62" font-family="${FONT}" font-size="40" font-weight="bold" fill="#fff">${esc(title)}</text>
  <text x="48" y="95" font-family="${FONT}" font-size="22" fill="#cfe3ec">${esc(sub)}</text>
  <text x="${W - 48}" y="62" text-anchor="end" font-family="${FONT}" font-size="26" font-weight="bold" fill="#fff">Meteo Almeirim</text>
  <text x="${W - 48}" y="95" text-anchor="end" font-family="${FONT}" font-size="20" fill="#cfe3ec">meteoalmeirim.github.io</text>
  ${inner}
</svg>`;
}

/* ---------- ícones (iguais aos da página) ---------- */
const PICTO = { 1: ["Céu limpo", "sun"], 2: ["Pouco nublado", "sunc"], 3: ["Parc. nublado", "sunc"], 4: ["Nublado", "cloud"], 5: ["Nevoeiro", "fog"],
  6: ["Chuva", "rain"], 7: ["Aguaceiros", "shower"], 8: ["Trovoada", "storm"], 9: ["Neve", "snow"], 10: ["Neve", "snow"], 11: ["Chuva e neve", "sleet"],
  12: ["Chuva fraca", "drizzle"], 13: ["Neve fraca", "snow"], 14: ["Chuva", "rain"], 15: ["Neve", "snow"], 16: ["Chuva fraca", "drizzle"], 17: ["Neve fraca", "snow"] };
function icon(k) {
  const sun = '<circle cx="22" cy="22" r="9" fill="#f5b82e"/><g stroke="#f5b82e" stroke-width="3" stroke-linecap="round"><path d="M22 4v5M22 35v5M4 22h5M35 22h5M9.3 9.3l3.5 3.5M31.2 31.2l3.5 3.5M9.3 34.7l3.5-3.5M31.2 12.8l3.5-3.5"/></g>';
  const cloud = (x = 0, y = 0, c = "#b9c6cd") => `<path transform="translate(${x} ${y})" d="M16 46h28a10 10 0 0 0 0-20 14 14 0 0 0-26.6 3.6A8.3 8.3 0 0 0 16 46z" fill="${c}"/>`;
  const drops = (n, len = 7) => Array.from({ length: n }, (_, i) => `<path d="M${22 + i * 9} 50l-3 ${len}" stroke="#3a7fc4" stroke-width="3" stroke-linecap="round"/>`).join("");
  const flakes = n => Array.from({ length: n }, (_, i) => `<circle cx="${23 + i * 9}" cy="54" r="2.6" fill="#8fb6d8"/>`).join("");
  return ({
    sun: `<g transform="translate(10 10)">${sun}</g>`,
    sunc: `<g transform="translate(2 0) scale(.85)">${sun}</g>${cloud(4, 4, "#c7d3d9")}`,
    cloud: cloud(0, 0, "#a9b8c0"),
    fog: `${cloud(0, -6)}<g stroke="#9aa9b1" stroke-width="3" stroke-linecap="round"><path d="M12 48h40M18 55h32"/></g>`,
    rain: `${cloud(0, -6, "#8fa1ab")}${drops(3, 9)}`,
    drizzle: `${cloud(0, -6, "#a9b8c0")}${drops(2, 5)}`,
    shower: `<g transform="translate(2 -2) scale(.8)">${sun}</g>${cloud(4, -4, "#a9b8c0")}${drops(2, 7)}`,
    storm: `${cloud(0, -6, "#7d8f99")}<path d="M33 40l-7 11h6l-3 10 10-14h-6l4-7z" fill="#f2c522"/>${drops(1, 7)}`,
    snow: `${cloud(0, -6)}${flakes(3)}`,
    sleet: `${cloud(0, -6, "#a9b8c0")}${drops(1, 7)}${flakes(2)}`,
  })[k] || cloud(0, 0, "#a9b8c0");
}

/* ---------- previsão ---------- */
async function previsao() {
  let j = null;
  try { j = JSON.parse(await readFile(new URL("data/previsao.json", ROOT), "utf8")); } catch {}
  const d = j?.day;
  if (!d?.time?.length) return null;
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Lisbon" });
  const tomorrow = new Date(Date.now() + 864e5).toLocaleDateString("sv-SE", { timeZone: "Europe/Lisbon" });
  const colW = (W - 96 - 6 * 12) / 7;
  const cols = d.time.slice(0, 7).map((day, i) => {
    const x = 48 + i * (colW + 12), dt = new Date(day + "T12:00:00");
    let name = day === today ? "Hoje" : day === tomorrow ? "Amanhã" : dt.toLocaleDateString("pt-PT", { weekday: "long" }).replace(/-feira/, "");
    name = name.charAt(0).toUpperCase() + name.slice(1);
    const p = PICTO[d.pictocode?.[i]] || ["", "cloud"];
    const isT = day === today;
    return `<g>
      <rect x="${x}" y="140" width="${colW}" height="430" fill="#fff" stroke="${isT ? "#1f5f7a" : "#d5dcdf"}" stroke-width="${isT ? 3 : 1.5}"/>
      <text x="${x + colW / 2}" y="185" text-anchor="middle" font-family="${FONT}" font-size="26" font-weight="bold" fill="#17242b">${esc(name)}</text>
      <text x="${x + colW / 2}" y="214" text-anchor="middle" font-family="${FONT}" font-size="18" fill="#5b6b73">${dt.getDate()}/${dt.getMonth() + 1}</text>
      <g transform="translate(${x + colW / 2 - 48} 228) scale(1.5)">${icon(p[1])}</g>
      <text x="${x + colW / 2}" y="352" text-anchor="middle" font-family="${FONT}" font-size="17" fill="#17242b">${esc(p[0])}</text>
      <text x="${x + colW / 2}" y="410" text-anchor="middle" font-family="${FONT}" font-size="42" font-weight="bold" fill="#c46a1b">${n0(d.temperature_max?.[i])}°</text>
      <text x="${x + colW / 2}" y="450" text-anchor="middle" font-family="${FONT}" font-size="28" fill="#3b7fa3">${n0(d.temperature_min?.[i])}°</text>
      <path transform="translate(${x + colW / 2 - 40} 486) scale(.9)" d="M12 3c3 4.4 6 7.6 6 11a6 6 0 0 1-12 0c0-3.4 3-6.6 6-11z" fill="#3a7fc4"/>
      <text x="${x + colW / 2 + 10}" y="505" text-anchor="middle" font-family="${FONT}" font-size="22" font-weight="bold" fill="#2f6fb8">${n0(d.precipitation_probability?.[i])}%</text>
      <text x="${x + colW / 2}" y="540" text-anchor="middle" font-family="${FONT}" font-size="18" fill="#5b6b73">${n1(d.precipitation?.[i])} mm</text>
    </g>`;
  }).join("");
  const svg = frame(cols + `<text x="48" y="605" font-family="${FONT}" font-size="18" fill="#5b6b73">Previsão: meteoblue · atualizada às ${hhmm(Date.parse(j.fetched_at))}</text>`,
    "Previsão para 7 dias · Almeirim", dataPT(Date.now()));
  const t0 = d.temperature_max?.[0], p0 = PICTO[d.pictocode?.[0]]?.[0] || "";
  return {
    png: png(svg),
    title: "Previsão para 7 dias em Almeirim",
    desc: `Hoje: ${p0}, máxima ${n0(t0)}° e mínima ${n0(d.temperature_min?.[0])}°, chuva ${n0(d.precipitation_probability?.[0])}%. Previsão completa para a semana na Meteo Almeirim.`,
  };
}

/* ---------- qualidade do ar ---------- */
const AQL = [[50, "Bom", "#3f9e4d", "O ar está bom", "Pode fazer atividades ao ar livre sem preocupações."],
  [100, "Moderado", "#f2d43b", "O ar está razoável", "Pessoas muito sensíveis podem notar algum desconforto."],
  [150, "Mau p/ sensíveis", "#ee8a24", "O ar está mau para pessoas sensíveis", "Crianças, idosos e pessoas com asma devem reduzir esforços ao ar livre."],
  [200, "Insalubre", "#d52b24", "O ar está mau", "Todos devem reduzir esforços ao ar livre."],
  [300, "Muito insalubre", "#8e44ad", "O ar está muito mau", "Evite atividades ao ar livre."],
  [1e9, "Perigoso", "#6e1210", "O ar está perigoso", "Fique em casa com janelas fechadas."]];
async function qualidadeAr() {
  const html = await readFile(new URL("index.html", ROOT), "utf8");
  const keys = (html.match(/const ECO_KEYS="([^"]+)"/) || [])[1];
  if (!keys) return null;
  let d = null;
  try {
    const r = await fetch(`https://api.ecowitt.net/api/v3/device/real_time?${keys}&call_back=all`, { signal: AbortSignal.timeout(20000) });
    const j = await r.json(); if (j.code === 0) d = j.data;
  } catch {}
  if (!d?.pm25_aqi_combo) return null;
  const v = x => (x && x.value !== "" ? Number(x.value) : null);
  const pm25 = v(d.pm25_aqi_combo.pm25), pm10 = v(d.pm10_aqi_combo?.pm10), co2 = v(d.co2_aqi_combo?.co2);
  const a25 = v(d.pm25_aqi_combo["24_hours_aqi"]) ?? v(d.pm25_aqi_combo.real_time_aqi), a10 = v(d.pm10_aqi_combo?.["24_hours_aqi"]) ?? v(d.pm10_aqi_combo?.real_time_aqi);
  const worst = Math.max(a25 ?? -1, a10 ?? -1);
  const lv = AQL.find(x => worst <= x[0]) || AQL[0], lv25 = AQL.find(x => (a25 ?? 0) <= x[0]), lv10 = AQL.find(x => (a10 ?? 0) <= x[0]);
  const co2l = co2 == null ? ["--", "#d5dcdf"] : co2 <= 800 ? ["Bom", "#3f9e4d"] : co2 <= 1200 ? ["Moderado", "#f2d43b"] : co2 <= 2000 ? ["Fraco", "#ee8a24"] : ["Mau", "#d52b24"];
  const box = (x, label, val, unit, badge, col) => `<g>
    <rect x="${x}" y="350" width="352" height="200" fill="#fff" stroke="#d5dcdf" stroke-width="1.5"/>
    <text x="${x + 24}" y="392" font-family="${FONT}" font-size="22" font-weight="bold" fill="#5b6b73">${esc(label)}</text>
    <text x="${x + 24}" y="460" font-family="${FONT}" font-size="58" font-weight="bold" fill="#17242b">${esc(val)}<tspan font-size="24" font-weight="normal" fill="#5b6b73"> ${esc(unit)}</tspan></text>
    <rect x="${x + 24}" y="488" width="${badge.length * 13 + 30}" height="38" fill="${col}"/>
    <text x="${x + 39}" y="514" font-family="${FONT}" font-size="21" font-weight="bold" fill="${["#f2d43b", "#3f9e4d", "#ee8a24"].includes(col) ? "#1a1a1a" : "#fff"}">${esc(badge)}</text>
  </g>`;
  const t = Number(d.pm25_aqi_combo.pm25?.time || 0) * 1000 || Date.now();
  const inner = `
    <rect x="48" y="140" width="${W - 96}" height="180" fill="#fff" stroke="#d5dcdf" stroke-width="1.5"/>
    <rect x="48" y="140" width="16" height="180" fill="${lv[2]}"/>
    <text x="96" y="215" font-family="${FONT}" font-size="52" font-weight="bold" fill="#17242b">${esc(lv[3])}</text>
    <text x="96" y="270" font-family="${FONT}" font-size="26" fill="#5b6b73">${esc(lv[4])}</text>
    ${box(48, "Partículas finas PM2.5", n1(pm25), "µg/m³", lv25[1], lv25[2])}
    ${box(424, "Poeiras PM10", n1(pm10), "µg/m³", lv10[1], lv10[2])}
    ${box(800, "CO₂", n0(co2), "ppm", co2l[0], co2l[1])}
    <text x="48" y="600" font-family="${FONT}" font-size="18" fill="#5b6b73">Medido pelo sensor da estação (Ecowitt WH46D) às ${hhmm(t)}</text>`;
  return {
    png: png(frame(inner, "Qualidade do ar · Almeirim", `${dataPT(t)}, ${hhmm(t)}`)),
    title: `Qualidade do ar em Almeirim: ${lv[1]}`,
    desc: `${lv[3]}. PM2.5 ${n1(pm25)} µg/m³, PM10 ${n1(pm10)} µg/m³, CO₂ ${n0(co2)} ppm, às ${hhmm(t)}. ${lv[4]}`,
  };
}

/* ---------- páginas ---------- */
async function page(slug, only, info) {
  let html = await readFile(new URL("index.html", ROOT), "utf8");
  const img = `${SITE}/partilha/${slug}.png?v=${stamp}`, url = `${SITE}/${slug}/`;
  const meta = `<base href="/">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Meteo Almeirim">
<meta property="og:url" content="${url}">
<meta property="og:title" content="${esc(info.title)}">
<meta property="og:description" content="${esc(info.desc)}">
<meta property="og:image" content="${img}">
<meta property="og:image:width" content="${W}">
<meta property="og:image:height" content="${H}">
<meta property="og:locale" content="pt_PT">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(info.title)}">
<meta name="twitter:description" content="${esc(info.desc)}">
<meta name="twitter:image" content="${img}">
<meta name="description" content="${esc(info.desc)}">
<link rel="canonical" href="${url}">`;
  html = html.replace(/<title>[^<]*<\/title>/, `<title>${esc(info.title)} · Meteo Almeirim</title>`);
  html = html.replace(/<head>/i, "<head>\n" + meta);
  html = html.replace(/<body([^>]*)>/i, `<body$1 data-only="${only}">`);
  await mkdir(new URL(`${slug}/`, ROOT), { recursive: true });
  await writeFile(new URL(`${slug}/index.html`, ROOT), html);
  await mkdir(new URL("partilha/", ROOT), { recursive: true });
  await writeFile(new URL(`partilha/${slug}.png`, ROOT), info.png);
  console.log(`partilha: ${slug} → ${info.title}`);
}

async function main() {
  const fallback = slug => ({ png: null, title: slug === "previsao" ? "Previsão para 7 dias em Almeirim" : "Qualidade do ar em Almeirim", desc: "Dados ao vivo da Meteo Almeirim." });
  for (const [slug, only, fn] of [["previsao", "previsao", previsao], ["qualidade-ar", "qualidade-ar", qualidadeAr]]) {
    let info = null;
    try { info = await fn(); } catch (e) { console.log(`partilha: ${slug} sem imagem (${e.message})`); }
    if (!info) {
      // sem dados agora: usa a imagem publicada da última vez
      info = fallback(slug);
      try { const r = await fetch(`${SITE}/partilha/${slug}.png`); if (r.ok) info.png = Buffer.from(await r.arrayBuffer()); } catch {}
      if (!info.png) { console.log(`partilha: ${slug} sem dados nem imagem anterior`); continue; }
    }
    await page(slug, only, info);
  }
}
main().catch(e => { console.error(e); process.exit(0); });
