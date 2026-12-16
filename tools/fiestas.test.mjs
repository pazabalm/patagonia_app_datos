import { test } from "node:test";
import assert from "node:assert/strict";
import { dateLabel, withDate, regionalEvents, update } from "./fiestas.mjs";

test("fechas en los tres idiomas, también cruzando de mes", () => {
  assert.equal(dateLabel("2027-01-15", "2027-01-17", "es"), "(2027: 15–17 ene)");
  assert.equal(dateLabel("2027-01-30", "2027-02-01", "en"), "(2027: 30 Jan–1 Feb)");
  assert.equal(dateLabel("2027-03-13", "2027-03-13", "pt"), "(2027: 13 mar)");
  assert.equal(withDate("Mediados de enero (2026: 16–18 ene)", "(2027: 15–17 ene)"), "Mediados de enero (2027: 15–17 ene)");
  assert.equal(withDate("Segunda semana de febrero", "(2027: 10 feb)"), "Segunda semana de febrero (2027: 10 feb)");
});

test("lee el JSON-LD y actualiza solo la fiesta del mismo pueblo", () => {
  const html = `<script type="application/ld+json">{"@graph":[
    {"@type":"Event","name":"Fiesta costumbrista Puerto Chacabuco","startDate":"2027-02-06","location":{"address":{"addressLocality":"Puerto Chacabuco"}}},
    {"@type":"Event","name":"Fiesta Costumbrista y Festival de Puerto Guadal","startDate":"2027-02-12","endDate":"2027-02-13","location":{"address":{"addressLocality":"Guadal"}}}]}</script>`;
  const regional = regionalEvents(html);
  const guadal = { name: "Guadal", place: "Puerto Guadal", month: 2, day: 12, match: "costumbrista",
    when: { es: "Febrero (2026: 13–14 feb)", en: "February (2026: 13–14 Feb)", pt: "Fevereiro (2026: 13–14 fev)" } };
  const manual = { name: "Bandeo", place: "Chaitén", month: 1, day: 24, when: { es: "x", en: "x", pt: "x" } };
  const { events, report } = update([guadal, manual], regional, "2026-12-16");
  assert.equal(events[0].when.es, "Febrero (2027: 12–13 feb)");
  assert.equal(events[0].checked, "2026-12-16");
  assert.equal(events[1], manual);
  assert.match(report.join("\n"), /✎ Guadal[\s\S]*Bandeo.*a mano/);
});

test("reúne las fuentes de fiestas, servicios, rutas y pesca sin repetir enlaces", async () => {
  const { collectSources } = await import("./revisar-fuentes.mjs");
  const out = collectSources(
    { events: [{ name: "Fiesta A", sources: ["https://a.cl"] }] },
    { items: { pharmacy: [{ name: "Farmacia B", sources: ["https://a.cl", "https://b.cl"] }] } },
    { routes: [{ id: "land", legs: [{ from: "X", to: "Y", sources: ["https://c.cl"], book: "https://reserva.cl" }] }] },
    { ui: { es: { menu: "Pesca" } }, spots: [{ name: "Río Z", sources: ["https://d.cl"] }], species: [], rules: { sources: ["https://e.cl"], licence_url: "https://e.cl" } });
  assert.deepEqual(Object.keys(out).sort(), ["https://a.cl", "https://b.cl", "https://c.cl", "https://d.cl", "https://e.cl", "https://reserva.cl"]);
  assert.equal(out["https://a.cl"].length, 2);
});
