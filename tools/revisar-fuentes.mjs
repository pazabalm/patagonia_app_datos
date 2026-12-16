// Revisa las fuentes de los datos que la app descarga al abrirse (data/*.json): que cada enlace siga respondiendo y
// que cada video de YouTube siga disponible. Los videos borrados o que ya no se pueden incrustar se quitan de
// data/howto.json, data/fishing.json, data/trekking.json y data/hunting.json (así la app no muestra un reproductor roto); los enlaces caídos solo se informan, para revisarlos a
// mano. Lo corre la GitHub Action «Actualizar datos». Sin inteligencia artificial ni tokens.
// Uso local: node tools/revisar-fuentes.mjs
import { appendFileSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const DATA = join(dirname(fileURLToPath(import.meta.url)), "..", "data");
const read = f => JSON.parse(readFileSync(join(DATA, f), "utf8"));
const UA = { "User-Agent": "Mozilla/5.0 (compatible; recorre-carretera-austral/1.0; revisión de fuentes)" };

// { url: ["dónde se usa", …] } para fiestas, servicios, rutas, pesca, trekking y caza
export function collectSources(events, services, howto, ...guides) {
  const out = {};
  const add = (url, where) => url && (out[url] ||= []).push(where);
  events.events.forEach(e => e.sources?.forEach(u => add(u, `Fiesta: ${e.name}`)));
  Object.entries(services.items).forEach(([k, list]) => list.forEach(i => i.sources?.forEach(u => add(u, `Servicio (${k}): ${i.name}`))));
  howto.routes.forEach(r => r.legs.forEach(l => [...(l.sources || []), l.book].forEach(u => add(u, `Ruta ${r.id}: ${l.from} → ${l.to}`))));
  for (const g of guides) {
    g.spots.forEach(s => s.sources?.forEach(u => add(u, `${g.ui.es.menu}: ${s.name}`)));
    g.species.forEach(s => s.sources?.forEach(u => add(u, `Especie: ${s.name.es}`)));
    [...(g.rules?.sources || []), g.rules?.licence_url].forEach(u => add(u, `${g.ui.es.menu}: reglas`));
  }
  return out;
}

async function status(url) {
  try {
    const res = await fetch(url, { headers: UA, redirect: "follow", signal: AbortSignal.timeout(20000) });
    return res.status;
  } catch (e) { return e.name === "TimeoutError" ? "sin respuesta" : "error de red"; }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const howto = read("howto.json"), fishing = read("fishing.json"), trekking = read("trekking.json"), hunting = read("hunting.json");
  const sources = collectSources(read("events.json"), read("services.json"), howto, fishing, trekking, hunting);
  const broken = [];
  const urls = Object.keys(sources);
  for (let i = 0; i < urls.length; i += 4) { // de a 4, para no cargar los sitios
    await Promise.all(urls.slice(i, i + 4).map(async u => {
      const s = await status(u);
      if (!(typeof s === "number" && s < 400)) broken.push(`${u} → ${s} (${sources[u].join("; ")})`);
    }));
  }
  const gone = [];
  for (const [file, data] of [["howto.json", howto], ["fishing.json", fishing], ["trekking.json", trekking], ["hunting.json", hunting]]) {
    const before = gone.length;
    for (const v of data.videos) { // oEmbed: 401 = ya no se puede incrustar, 404 = privado o borrado
      const s = await status(`https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${v.id}&format=json`);
      if (s === 401 || s === 404) gone.push(v);
    }
    if (gone.length > before) {
      data.videos = data.videos.filter(v => !gone.includes(v));
      data.updated = new Date().toISOString().replace(/\.\d+Z$/, "Z");
      writeFileSync(join(DATA, file), JSON.stringify(data, null, 1) + "\n");
    }
  }
  const text = `### Fuentes\n${urls.length} enlaces revisados, ${broken.length} con problemas (revisar a mano; algunos sitios bloquean a GitHub).\n\n`
    + broken.map(b => `- ${b}`).join("\n")
    + `\n\n### Videos\n${howto.videos.length + fishing.videos.length + trekking.videos.length + hunting.videos.length + gone.length} revisados, ${gone.length} quitados por no estar disponibles.\n`
    + gone.map(v => `- ${v.id}: ${v.title}`).join("\n") + "\n";
  console.log(text);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, text);
}
