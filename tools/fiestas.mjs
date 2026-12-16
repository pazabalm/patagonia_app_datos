// Actualiza las fechas del calendario de fiestas (data/events.json) con el calendario regional público de Aysén
// (aysenpatagonia.cl/eventos), que publica sus eventos en JSON-LD (schema.org Event). Lo corre la GitHub Action
// «Actualizar datos» cada semana; la app descarga el resultado al abrirse. Sin inteligencia artificial ni tokens.
// Uso local: node tools/fiestas.mjs   (--dry para solo ver qué cambiaría)
// ponytail: la página trae en su HTML solo los ~30 próximos eventos; cada fiesta se confirma cuando entra en esa
// ventana. Las fiestas de Los Lagos (Chaitén, Futaleufú, Palena, Hornopirén) no están ahí: se revisan a mano.
import { appendFileSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const FILE = join(dirname(fileURLToPath(import.meta.url)), "..", "data", "events.json");

const SOURCE = "https://aysenpatagonia.cl/eventos";
const MONTHS = {
  es: ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sept", "oct", "nov", "dic"],
  en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
  pt: ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"],
};
const norm = s => s.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase();
const core = place => norm(place).replace(/^(puerto|villa|caleta|bahia) /, ""); // "Puerto Guadal" ↔ "Guadal"

// "(2027: 15–17 ene)" o "(2027: 30 ene–1 feb)" en cada idioma
export function dateLabel(start, end, lang) {
  const [y, m1, d1] = start.split("-").map(Number), [, m2, d2] = (end || start).split("-").map(Number);
  const M = MONTHS[lang];
  const range = m1 === m2 ? (d1 === d2 ? `${d1} ${M[m1 - 1]}` : `${d1}–${d2} ${M[m1 - 1]}`) : `${d1} ${M[m1 - 1]}–${d2} ${M[m2 - 1]}`;
  return `(${y}: ${range})`;
}

export function withDate(when, label) { // reemplaza el paréntesis "(AAAA: …)" o lo agrega al final
  return /\(\d{4}:[^)]*\)/.test(when) ? when.replace(/\(\d{4}:[^)]*\)/, label) : `${when} ${label}`;
}

export function regionalEvents(html) {
  const found = [];
  const walk = o => {
    if (Array.isArray(o)) o.forEach(walk);
    else if (o && typeof o === "object") { if (o["@type"] === "Event") found.push(o); Object.values(o).forEach(walk); }
  };
  for (const [, json] of html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/g)) {
    try { walk(JSON.parse(json)); } catch { /* bloque JSON-LD inválido: se ignora */ }
  }
  return found.map(e => ({ name: e.name, start: e.startDate, end: e.endDate, place: e.location?.address?.addressLocality || "",
    cancelled: /Cancelled|Postponed/.test(e.eventStatus || "") }));
}

// Devuelve las fiestas actualizadas y el informe de cambios; no escribe nada.
export function update(events, regional, today = new Date().toISOString().slice(0, 10)) {
  const report = [];
  const next = events.map(e => {
    if (!e.match) return report.push(`· ${e.name} (${e.place}): sin fuente automática, revisar a mano`), e;
    const re = new RegExp(e.match, "i");
    const hit = regional.find(r => r.start >= today && re.test(norm(r.name)) && (norm(r.place).includes(core(e.place)) || core(e.place).includes(norm(r.place))));
    if (!hit) return report.push(`· ${e.name}: aún no aparece en el calendario regional`), e;
    const when = Object.fromEntries(Object.entries(e.when).map(([l, w]) => [l, withDate(w, dateLabel(hit.start, hit.end, l))]));
    const [, month, day] = hit.start.split("-").map(Number);
    const changed = JSON.stringify(when) !== JSON.stringify(e.when) || month !== e.month;
    report.push(`${changed ? "✎" : "✓"} ${e.name}: ${hit.start}${hit.end && hit.end !== hit.start ? ` a ${hit.end}` : ""}${hit.cancelled ? " — ¡SUSPENDIDA O POSTERGADA!" : ""}${changed ? ` (antes: ${e.when.es})` : ""}`);
    return changed ? { ...e, month, day, when, checked: today } : e;
  });
  return { events: next, report };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const data = JSON.parse(readFileSync(FILE, "utf8"));
  const res = await fetch(SOURCE, { headers: { "User-Agent": "recorre-carretera-austral/1.0 (calendario de fiestas)" } });
  if (!res.ok) throw new Error(`${SOURCE} respondió ${res.status}`);
  const regional = regionalEvents(await res.text());
  if (!regional.length) throw new Error("No se encontraron eventos en el JSON-LD: ¿cambió la página?");
  const { events, report } = update(data.events, regional);
  const text = `### Fiestas\n${regional.length} eventos en ${SOURCE}\n\n${report.map(l => `- ${l}`).join("\n")}\n`;
  console.log(text);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, text);
  const changed = report.some(l => l.startsWith("✎"));
  if (changed && !process.argv.includes("--dry")) {
    events.sort((a, b) => a.month - b.month || a.day - b.day);
    writeFileSync(FILE, JSON.stringify({ ...data, updated: new Date().toISOString().replace(/\.\d+Z$/, "Z"), events }, null, 1) + "\n");
    console.log("data/events.json actualizado.");
  } else console.log(changed ? "(--dry: no se escribió nada)" : "Sin cambios.");
}
