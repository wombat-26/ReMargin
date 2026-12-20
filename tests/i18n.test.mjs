import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { load as yamlLoad } from "js-yaml";
import { CATALOG, plural, resolveLanguage, t } from "../shared/i18n.ts";
import { readout } from "../shared/analyze.ts";

const placeholders = (text) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(",");

test("both catalogs have the same keys and placeholders", () => {
  assert.deepEqual(Object.keys(CATALOG.de).sort(), Object.keys(CATALOG.en).sort());
  for (const key of Object.keys(CATALOG.en)) {
    assert.equal(placeholders(CATALOG.de[key]), placeholders(CATALOG.en[key]), key);
    assert.ok(CATALOG.de[key].trim().length > 0, key);
    assert.ok(!/—/.test(CATALOG.en[key] + CATALOG.de[key]), key + " contains an em dash");
  }
});

test("every message fits the 160 character limit of the bar, even with long values", () => {
  const vars = { n: 99, words: "142 Wörter", list: "AAAA, BBBB, CCCC +9", model: "claude-haiku-5-5", status: 400, detail: "", message: "x".repeat(20) };
  for (const lang of ["en", "de"]) {
    for (const key of Object.keys(CATALOG[lang])) {
      assert.ok(("ReMargin: " + t(lang, key, vars)).length <= 160, lang + "." + key);
    }
  }
});

test("plurals and language resolution", () => {
  assert.equal(plural("en", "word", 1), "1 word");
  assert.equal(plural("en", "word", 0), "0 words");
  assert.equal(plural("de", "sentence", 1), "1 Satz");
  assert.equal(plural("de", "sentence", 7), "7 Sätze");
  assert.equal(resolveLanguage("de", ["en"], "en"), "de");
  assert.equal(resolveLanguage("en", ["de"], "de"), "en");
  assert.equal(resolveLanguage("auto", ["de_DE"], ""), "de");
  assert.equal(resolveLanguage("auto", ["de-AT", "en"], ""), "de");
  assert.equal(resolveLanguage("auto", [], "de"), "de");
  assert.equal(resolveLanguage("auto", ["en"], "de"), "en");
  assert.equal(resolveLanguage("auto", ["dsb"], ""), "en");
  assert.equal(resolveLanguage(undefined, undefined, undefined), "en");
});

test("German readout", () => {
  const text = "Der Dienst startet. Die Konfiguration lädt beim Start, sobald die Datenbank erreichbar ist und der Administrator alle nötigen Rechte vergeben hat. Dann wertet die KPI alles aus.";
  assert.equal(readout(text, [], "de").summary, "▁▄▂ · 3 Sätze · längster Satz: 18 Wörter · undefiniert: KPI");
  assert.equal(readout("----\ncode\n----", [], "de").summary, "Kein Fließtext in der Auswahl.");
  assert.equal(readout("Ein Satz.", [], "de").summary, "▁ · 1 Satz · 2 Wörter");
  assert.equal(readout("One.", [], "en").summary, "▁ · 1 sentence · 1 word");
});

test("the snippet header is valid YAML and carries both languages", () => {
  const src = fs.readFileSync(new URL("../ReMargin.popclipext/Config.ts", import.meta.url), "utf8");
  const lines = [];
  for (const line of src.split("\n")) {
    if (!line.startsWith("//")) break;
    lines.push(line);
  }
  assert.equal(lines[0].trim(), "// #popclip");
  const header = yamlLoad(lines.slice(1).map((l) => l.replace(/^\/\/ ?/, "")).join("\n"));
  assert.equal(header.name, "ReMargin");
  assert.equal(header.popclipVersion, 5992);
  assert.deepEqual(header.entitlements, ["network"]);
  assert.equal(header.icon, "symbol:eyeglasses");
  assert.ok(header.description.en.length > 10 && header.description.de.length > 10);
  assert.match(header.keywords, /\bentwurf\b/);
});
