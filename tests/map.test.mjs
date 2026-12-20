import assert from "node:assert/strict";
import { test } from "node:test";
import {
  sentenceSpans, groupSentences, bucketRanges, sparkline, readout, proseSpans, maskComments, splitSentenceSpans, cleanInline,
} from "../shared/analyze.ts";
import { selectionKeys, countSteps, withPauses } from "../shared/select.ts";
import { languageFrom } from "../shared/i18n.ts";
import fs from "node:fs";
import { load as yamlLoad } from "js-yaml";

// ---- a tiny text field ----------------------------------------------------------------------
// Characters move by user-perceived character. Option+arrow moves by word, and apps disagree
// about what a word is. Three stand-ins: ICU's word rules (Intl.Segmenter), an editor that
// treats every run of punctuation as a stop of its own, and one that does the same but glues
// hyphenated and apostrophed words together. The planner has to be right under all three.
const MODELS = ["icu", "punctuation", "glued"];

function wordsOf(text, model) {
  if (model === "icu") {
    return [...new Intl.Segmenter(undefined, { granularity: "word" }).segment(text)]
      .filter((part) => part.isWordLike)
      .map((part) => ({ start: part.index, end: part.index + part.segment.length }));
  }
  const word = "[\\p{L}\\p{M}\\p{N}_]+";
  const pattern = model === "glued"
    ? new RegExp(`${word}(?:['’\\-]${word})*|[^\\s\\p{L}\\p{M}\\p{N}_]+`, "gu")
    : new RegExp(`${word}|[^\\s\\p{L}\\p{M}\\p{N}_]+`, "gu");
  return [...text.matchAll(pattern)].map((m) => ({ start: m.index, end: m.index + m[0].length }));
}

function simulate(text, keys, model = "icu") {
  const bounds = [0];
  for (const part of new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(text)) bounds.push(part.index + part.segment.length);
  const words = wordsOf(text, model);
  let anchor = 0;
  let head = text.length;
  for (const key of keys) {
    if (key.startsWith("wait")) continue;
    const shift = key.startsWith("shift");
    const option = key.includes("option");
    const forward = key.endsWith("right");
    if (!shift && anchor !== head) {
      assert.ok(!option, "option key pressed while text is selected: " + key);
      anchor = head = forward ? Math.max(anchor, head) : Math.min(anchor, head);
      continue;
    }
    let target;
    if (option) {
      target = forward
        ? (words.find((w) => w.end > head)?.end ?? text.length)
        : ([...words].reverse().find((w) => w.start < head)?.start ?? 0);
    } else {
      target = forward ? (bounds.find((b) => b > head) ?? text.length) : ([...bounds].reverse().find((b) => b < head) ?? 0);
    }
    head = target;
    if (!shift) anchor = head;
  }
  return text.slice(Math.min(anchor, head), Math.max(anchor, head));
}

const slice = (text, s) => text.slice(s.start, s.end);

const english =
  "Open the console. Select the tenant, then click Rotate. The old key stops working after the grace period, which is set per tenant and defaults to 24 hours. Done.";
const emoji = "Dein Team 👩‍👩‍👧 ist startklar. Café mit é Akzent 🎉 läuft! Das Ende kommt bald.";
const crlf = "Erster Satz hier.\r\nZweiter Satz folgt direkt.\r\n\r\nDritter Absatz, dritter Satz. Und noch einer!";
const adoc = [
  "= Rotate the key",
  ":page-role: howto",
  "",
  "<!-- ReMargin note: ignore -->",
  "Open the console and select the tenant. Click Rotate.",
  "",
  "* First, check RBAC is on.",
  "* Then wait for the grace period.",
  "",
  "|===",
  "| Setting | Value",
  "| Grace | 24 hours.",
  "|===",
  "",
  "----",
  "rotate --now",
  "----",
  "The old key stops working. Done.",
].join("\n");

test("sentence spans point at the original text", () => {
  const spans = sentenceSpans(english);
  assert.deepEqual(spans.map((s) => slice(english, s)), [
    "Open the console.",
    "Select the tenant, then click Rotate.",
    "The old key stops working after the grace period, which is set per tenant and defaults to 24 hours.",
    "Done.",
  ]);
  assert.deepEqual(spans.map((s) => s.words), [3, 6, 19, 1]);
});

test("spans in markup: comments, lists, tables, code, headings", () => {
  const spans = sentenceSpans(adoc);
  assert.deepEqual(spans.map((s) => slice(adoc, s)), [
    "Open the console and select the tenant.",
    "Click Rotate.",
    "First, check RBAC is on.",
    "Then wait for the grace period.",
    "Setting",
    "Value",
    "Grace",
    "24 hours.",
    "The old key stops working.",
    "Done.",
  ]);
  assert.equal(maskComments("a <!-- x\ny --> b").length, "a <!-- x\ny --> b".length);
  assert.equal(maskComments("a <!-- x\ny --> b").split("\n").length, 2);
});

test("spans survive CRLF, emoji and combining marks", () => {
  assert.deepEqual(sentenceSpans(crlf).map((s) => slice(crlf, s)), [
    "Erster Satz hier.",
    "Zweiter Satz folgt direkt.",
    "Dritter Absatz, dritter Satz.",
    "Und noch einer!",
  ]);
  assert.deepEqual(sentenceSpans(emoji).map((s) => slice(emoji, s)), [
    "Dein Team 👩‍👩‍👧 ist startklar.",
    "Café mit é Akzent 🎉 läuft!",
    "Das Ende kommt bald.",
  ]);
});

test("markup that closes a sentence does not hide the boundary", () => {
  const text = "Das ist *wichtig.* Danach kommt `code`. Zuletzt _kursiv_.";
  assert.deepEqual(sentenceSpans(text).map((s) => slice(text, s)), ["Das ist *wichtig.*", "Danach kommt `code`.", "Zuletzt _kursiv_."]);
});

test("the readout is unchanged by the span pipeline", () => {
  assert.equal(readout(english).summary, "▁▂▄▁ · 4 sentences · longest 19 words");
  assert.equal(readout(adoc, ["RBAC"]).summary, sparkline(sentenceSpans(adoc).map((s) => s.words)) + " · 10 sentences · longest 7 words");
  assert.equal(proseSpans("").length, 0);
  assert.equal(sentenceSpans("---\n----\ncode\n----").length, 0);
  assert.deepEqual(splitSentenceSpans("  Eins. Zwei.  ").map((s) => s), [{ start: 2, end: 7 }, { start: 8, end: 13 }]);
  assert.equal(cleanInline("*x*"), "x");
});

test("buckets: one bar per sentence up to the limit, then groups", () => {
  assert.deepEqual(bucketRanges(3, 5), [[0, 1], [1, 2], [2, 3]]);
  assert.equal(bucketRanges(100, 20).length, 20);
  const ranges = bucketRanges(47, 20);
  assert.equal(ranges[0][0], 0);
  assert.equal(ranges.at(-1)[1], 47);
  for (let i = 1; i < ranges.length; i++) assert.equal(ranges[i][0], ranges[i - 1][1]);
  assert.deepEqual(bucketRanges(0), []);

  const long = Array.from({ length: 60 }, (_, i) => (i === 37 ? "Dieser Satz hat deutlich mehr Wörter als alle anderen Sätze in diesem Test zusammen, nämlich genau einunddreißig Stück davon." : `Satz ${i} ist kurz.`)).join(" ");
  const sentences = sentenceSpans(long);
  assert.equal(sentences.length, 60);
  const groups = groupSentences(sentences, 20);
  assert.equal(groups.length, 20);
  const tall = groups.find((g) => g.peak === 37);
  assert.ok(tall, "the long sentence is the peak of its group");
  assert.equal(tall.words, sentences[37].words);
  // the sparkline and the groups agree bar for bar
  assert.equal(sparkline(sentences.map((s) => s.words)).length, 40);
  assert.equal(groups.map((g) => g.words).join(), bucketRanges(60, 20).map(([a, b]) => Math.max(...sentences.slice(a, b).map((s) => s.words))).join());
});

// ---- key planning ----------------------------------------------------------------------------
test("every sentence of every sample is selected exactly", () => {
  for (const text of [english, emoji, crlf, adoc, "A. B. C. D. E. F. G. H."]) {
    for (const sentence of sentenceSpans(text)) {
      const keys = selectionKeys(text, sentence.start, sentence.end);
      assert.equal(simulate(text, keys), slice(text, sentence), JSON.stringify(slice(text, sentence)));
    }
  }
});

test("the cheaper route wins", () => {
  const text = Array.from({ length: 30 }, (_, i) => `Satz Nummer ${i} steht hier.`).join(" ");
  const spans = sentenceSpans(text);
  const first = selectionKeys(text, spans[0].start, spans[0].end, "characters");
  const last = selectionKeys(text, spans[29].start, spans[29].end, "characters");
  assert.equal(first[0], "left");
  assert.equal(first.at(-1), "shift right");
  assert.equal(last[0], "right");
  assert.equal(last.at(-1), "shift left");
  const total = countSteps(text, 0, text.length);
  for (const sentence of spans) {
    const keys = selectionKeys(text, sentence.start, sentence.end, "characters");
    assert.ok(keys.length <= Math.ceil(total / 2) + countSteps(text, sentence.start, sentence.end) + 1);
  }
  assert.deepEqual(selectionKeys("Ganz.", 0, 5), []);
  assert.deepEqual(selectionKeys("Ganz. Teil.", 3, 3), []);
});

test("grapheme counting", () => {
  assert.equal(countSteps("a\r\nb", 0, 4), 3);
  assert.equal(countSteps("👩‍👩‍👧", 0, "👩‍👩‍👧".length), 1);
  assert.equal(countSteps("é", 0, 2), 1);
  assert.equal(countSteps("abc", 1, 1), 0);
});

test("pauses", () => {
  assert.deepEqual(withPauses(["a", "b", "c", "d", "e"], 2, 10, 50, 120), ["wait 50", "a", "b", "wait 10", "c", "d", "wait 10", "e", "wait 120"]);
  assert.deepEqual(withPauses([], 2, 10), []);
});

test("language from PopClip's util", () => {
  assert.equal(languageFrom("auto", { getPreferredSpellingLanguages: () => ["de_DE"] }), "de");
  assert.equal(languageFrom("auto", { localeInfo: { languageCode: "de" } }), "de");
  assert.equal(languageFrom("en", { getPreferredSpellingLanguages: () => ["de"] }), "en");
  assert.equal(languageFrom("auto", { getPreferredSpellingLanguages: () => { throw new Error("old PopClip"); }, localeInfo: { languageCode: "de" } }), "de");
  assert.equal(languageFrom(undefined, {}), "en");
});

// ---- the extension inside a mocked PopClip ---------------------------------------------------
const shown = [];
const pressed = [];
let appeared = 0;
let failPress = null;
let extension;
globalThis.defineExtension = (ext) => { extension = ext; };
globalThis.popclip = {
  modifiers: {},
  showText: (t) => shown.push(t),
  pressKeys: async (sequence, o) => {
    if (failPress) throw failPress;
    pressed.push({ sequence, target: o?.target });
  },
  appear: () => { appeared++; },
  pasteText: async (text, o) => { pressed.push({ paste: text, restore: o?.restore }); },
};
const env = { preferred: ["en"] };
globalThis.util = { localeInfo: { languageCode: "en" }, getPreferredSpellingLanguages: () => env.preferred };
await import("../SentenceMap.popclipext/Config.ts");

const opts = { pace: "normal", target: "session", reappear: false, language: "auto" };
const population = (text, editable = true) => extension.actions({ text }, opts, { canPaste: editable, canCut: editable });
const text = "Kurz. Dieser zweite Satz ist deutlich länger als der erste Satz, weil er noch einen Nebensatz mit vielen Wörtern enthält. Ende.";

test("the Cut command decides whether the text is editable, not Paste", () => {
  const ask = (context) => extension.actions({ text }, opts, context).length;
  // A text field with an empty clipboard: Paste is off, Cut is on. The button must appear.
  assert.equal(ask({ canPaste: false, canCut: true }), 1);
  // Static text in an Electron app: Paste is on, Cut is off. No button.
  assert.equal(ask({ canPaste: true, canCut: false }), 0);
  assert.equal(ask({ canPaste: false, canCut: false }), 0);
  // Older PopClip without the Cut flag: Paste decides.
  assert.equal(ask({ canPaste: true }), 1);
  assert.equal(ask({ canPaste: false }), 0);
  assert.equal(ask({}), 0);
});

test("find needs Paste for the find field; without it the arrow keys do the work", async () => {
  const [folder] = population(text);
  await folder.submenu[1].code({ text }, { ...opts, method: "find" }, { canPaste: false, canCut: true });
  const last = pressed.at(-1);
  assert.ok(last.sequence && !last.sequence.includes("command f"));
  assert.equal(simulate(text, last.sequence), slice(text, sentenceSpans(text)[1]));
});

test("no button where it cannot work", () => {
  assert.deepEqual(population(text, false), []);
  assert.deepEqual(population("Nur ein Satz."), []);
  assert.deepEqual(population("Wort. ".repeat(2000)), []);
  assert.equal(population(text).length, 1);
});

test("hidden in the apps on the list, by name or by bundle identifier", () => {
  const ask = (hideIn, app) => extension.actions({ text }, { ...opts, hideIn }, { canPaste: true, canCut: true, appName: app.name, appIdentifier: app.id });
  const claude = { name: "Claude", id: "com.anthropic.claudefordesktop" };
  const notes = { name: "Notes", id: "com.apple.Notes" };
  const standard = "com.anthropic.claudefordesktop, Claude";
  assert.deepEqual(ask(standard, claude), []);
  assert.deepEqual(ask("claude", claude), []);
  assert.deepEqual(ask("Foo; com.anthropic.ClaudeForDesktop", { name: "X", id: claude.id }), []);
  assert.equal(ask(standard, notes).length, 1);
  assert.equal(ask("", claude).length, 1);
  assert.equal(ask(undefined, claude).length, 1);
  assert.equal(ask("Claude Code", claude).length, 1, "a name has to match completely");
});

test("one button per bar: the glyph is the icon, the word count is the tooltip title", () => {
  const [folder] = population(text);
  const words = sentenceSpans(text).map((s) => s.words);
  assert.equal(folder.title, "Sentence Map");
  assert.equal(folder.icon, "symbol:chart.bar.xaxis");
  assert.equal(folder.submenu.map((a) => a.icon).join(""), sparkline(words));
  assert.deepEqual(
    folder.submenu.map((a) => a.title),
    words.map((n) => (n === 1 ? "1 word" : `${n} words`)),
  );
  assert.equal(folder.submenu.length, 3);
});

test("a grouped bar names the word count of its longest sentence", () => {
  const many = Array.from({ length: 50 }, (_, i) => `${"Wort ".repeat(i + 1)}Ende.`).join(" ");
  const [folder] = population(many);
  const spans = sentenceSpans(many);
  const groups = groupSentences(spans, 20);
  assert.equal(folder.submenu.length, groups.length);
  folder.submenu.forEach((item, i) => assert.equal(item.title, `${groups[i].words} words`));
});

test("a click selects its sentence", async () => {
  const [folder] = population(text);
  await folder.submenu[1].code({ text }, opts, {});
  const { sequence, target } = pressed.at(-1);
  assert.equal(target, "session");
  assert.equal(sequence[0], "wait 50");
  assert.equal(simulate(text, sequence), slice(text, sentenceSpans(text)[1]));
  assert.equal(appeared, 0);
  await folder.submenu[2].code({ text }, opts, {});
  assert.equal(simulate(text, pressed.at(-1).sequence), "Ende.");
});

test("a click on a grouped bar selects the longest sentence of the group", async () => {
  const many = Array.from({ length: 50 }, (_, i) => (i === 33 ? "Dieser Satz hat deutlich mehr Wörter als alle anderen Sätze in diesem Text, nämlich genau einundzwanzig." : `Satz ${i} ist kurz.`)).join(" ");
  const [folder] = population(many);
  assert.equal(folder.submenu.length, 20);
  const spans = sentenceSpans(many);
  const bucket = groupSentences(spans, 20).findIndex((g) => g.peak === 33);
  await folder.submenu[bucket].code({ text: many }, opts, {});
  assert.equal(simulate(many, pressed.at(-1).sequence), slice(many, spans[33]));
});

test("options: pace, target, reappear", async () => {
  const [folder] = population(text);
  const careful = { ...opts, pace: "careful", target: "app", reappear: true, method: "characters" };
  const before = appeared;
  await folder.submenu[1].code({ text }, careful, {});
  const { sequence, target } = pressed.at(-1);
  assert.equal(target, "app");
  assert.equal(sequence.at(-1), "wait 120");
  assert.equal(appeared, before + 1);
  assert.equal(simulate(text, sequence), slice(text, sentenceSpans(text)[1]));
  assert.ok(sequence.filter((k) => k === "wait 40").length >= 3);
  await folder.submenu[1].code({ text }, { ...opts, target: "bogus", pace: "bogus" }, {});
  assert.equal(pressed.at(-1).target, "session");
});

test("find: a fixed handful of keys, the sentence pasted into the app's find field", async () => {
  const [folder] = population(text);
  const find = { ...opts, method: "find" };
  const start = pressed.length;
  await folder.submenu[1].code({ text }, find, {});
  const steps = pressed.slice(start);
  const sentence = slice(text, sentenceSpans(text)[1]);
  assert.deepEqual(steps, [
    { sequence: ["wait 50", "left", "wait 40", "command f", "wait 250"], target: "session" },
    { paste: sentence, restore: true },
    { sequence: ["wait 150", "return", "wait 80", "escape"], target: "session" },
  ]);

  // With "show PopClip again", the app gets time to settle, then the bar returns.
  const before = appeared;
  await folder.submenu[2].code({ text }, { ...find, reappear: true, target: "app" }, {});
  assert.deepEqual(pressed.at(-1), { sequence: ["wait 150", "return", "wait 80", "escape", "wait 120"], target: "app" });
  assert.deepEqual(pressed.at(-2), { paste: "Ende.", restore: true });
  assert.equal(appeared, before + 1);

  // Far away is no problem: no key limit applies.
  const far = Array.from({ length: 400 }, (_, i) => `Das ist der ganz normale Satz Nummer ${i} in diesem langen Text.`).join(" ");
  const [farFolder] = population(far.slice(0, 7900));
  const shownBefore = shown.length;
  await farFolder.submenu[10].code({ text: far.slice(0, 7900) }, find, {});
  assert.equal(shown.length, shownBefore, "no message, in particular not 'too far'");
  assert.ok("paste" in pressed.at(-2));
});

test("find falls back to the arrow keys when Find could pick the wrong text", async () => {
  const check = async (sample, index, why) => {
    const [folder] = population(sample);
    const spans = sentenceSpans(sample);
    const bucket = groupSentences(spans, 20).findIndex((g) => g.peak === index);
    await folder.submenu[bucket].code({ text: sample }, { ...opts, method: "find" }, {});
    const last = pressed.at(-1);
    assert.ok(last.sequence && !last.sequence.includes("command f"), why + ": no Find");
    assert.equal(simulate(sample, last.sequence), slice(sample, spans[index]), why + ": exact selection");
  };
  // The same sentence twice: Find would stop at the first one.
  await check("Das ist ein Satz. Hier steht ein viel längerer Satz mit mehr Wörtern darin. Das ist ein Satz.", 2, "duplicate");
  // A sentence over a line break: a find field takes one line.
  await check("Kurz. Dieser Satz geht\nüber zwei Zeilen und ist der längste von allen hier. Ende.", 1, "line break");
});

test("messages: stale menu, too far, key failure, German", async () => {
  const [folder] = population(text);
  await folder.submenu[2].code({ text: "Nur ein Satz." }, opts, {});
  assert.equal(shown.at(-1), "Sentence Map: The selection has changed. Select the text again.");

  // Near 8000 characters the middle of the text takes thousands of presses when moving by character: refuse, press nothing.
  const far = "Ein kurzer Satz steht hier. ".repeat(280).trim();
  assert.ok(far.length < 8000);
  const [farFolder] = population(far);
  const count = pressed.length;
  await farFolder.submenu[10].code({ text: far }, { ...opts, method: "characters" }, {});
  assert.equal(pressed.length, count);
  assert.equal(shown.at(-1), "Sentence Map: That sentence is too far away to reach. Select a shorter passage.");
  // Moving by word makes the same click about six times cheaper, so it goes through.
  await farFolder.submenu[10].code({ text: far }, opts, {});
  assert.equal(pressed.length, count + 1);
  assert.equal(simulate(far, pressed.at(-1).sequence), slice(far, sentenceSpans(far)[groupSentences(sentenceSpans(far), 20)[10].peak]));
  // The ends of the text are close in either mode.
  await farFolder.submenu[0].code({ text: far }, { ...opts, method: "characters" }, {});
  assert.equal(simulate(far, pressed.at(-1).sequence), "Ein kurzer Satz steht hier.");

  failPress = new Error("denied");
  await folder.submenu[1].code({ text }, opts, {});
  assert.equal(shown.at(-1), "Sentence Map: Could not press the keys: denied");
  failPress = null;

  env.preferred = ["de"];
  await folder.submenu[2].code({ text: "Nur ein Satz." }, { ...opts }, {});
  assert.equal(shown.at(-1), "Sentence Map: Die Auswahl hat sich geändert. Text erneut markieren.");
  env.preferred = ["en"];
});

test("the snippet header is valid YAML, bilingual, and asks for the dynamic entitlement only", () => {
  const src = fs.readFileSync(new URL("../SentenceMap.popclipext/Config.ts", import.meta.url), "utf8");
  const lines = [];
  for (const line of src.split("\n")) {
    if (!line.startsWith("//")) break;
    lines.push(line);
  }
  assert.equal(lines[0].trim(), "// #popclip");
  const header = yamlLoad(lines.slice(1).map((l) => l.replace(/^\/\/ ?/, "")).join("\n"));
  assert.equal(header.name, "Sentence Map");
  assert.deepEqual(header.entitlements, ["dynamic"]);
  assert.ok(header.description.en && header.description.de);
  assert.match(header.icon, /^symbol:/);
  for (const option of extension.options) {
    assert.ok(option.label.en && option.label.de, option.identifier);
    assert.ok(option.description.en && option.description.de, option.identifier);
  }
});

test("the packaged copies of the shared files are current", () => {
  for (const [pkg, files] of [["ReMargin.popclipext", ["analyze.ts", "i18n.ts"]], ["SentenceMap.popclipext", ["analyze.ts", "i18n.ts", "select.ts"]]]) {
    for (const file of files) {
      const copy = fs.readFileSync(new URL(`../${pkg}/${file}`, import.meta.url), "utf8");
      const original = fs.readFileSync(new URL(`../shared/${file}`, import.meta.url), "utf8");
      assert.ok(copy.endsWith(original), `${pkg}/${file} is out of date: run build.sh`);
    }
  }
});

// ---- word jumps ------------------------------------------------------------------------------
test("moving by word needs a fraction of the key presses", () => {
  const prose = Array.from({ length: 60 }, (_, i) => `Der ${i % 2 ? "zweite" : "erste"} Absatz erklärt, warum die Konfiguration beim Start geladen wird.`).join(" ");
  const spans = sentenceSpans(prose);
  for (const index of [0, 10, 30, 59]) {
    const words = selectionKeys(prose, spans[index].start, spans[index].end, "words");
    const characters = selectionKeys(prose, spans[index].start, spans[index].end, "characters");
    assert.equal(simulate(prose, words), slice(prose, spans[index]));
    assert.equal(simulate(prose, characters), slice(prose, spans[index]));
    if (index === 30) assert.ok(words.length * 4 < characters.length, `${words.length} vs ${characters.length}`);
  }
  const middle = selectionKeys(prose, spans[30].start, spans[30].end, "words");
  assert.ok(middle.some((k) => k === "option right" || k === "option left"));
  assert.ok(middle.some((k) => k === "shift option right" || k === "shift option left"));
});

const traps = [
  "Das gilt z. B. für Admins, bzw. Owner. Fertig! Noch ein Satz folgt hier.",
  "Don't stop. The state-of-the-art tool costs 3.14 euros. See https://example.com/a-b now. Use e.g. a PAT, or the U.S.A. option. Done here.",
  "Der Müller’s Hof (alt) liegt „im Wald“. «Bonjour» dit-il, und geht. Es gibt viele Straßen, Größen und Äpfel.",
  "Ein Satz mit    mehreren Leerzeichen. Und mit\nZeilenumbruch mitten drin. Und Zahlen wie 1,000 und 24 Stunden gibt es auch. Ende.",
  "Привет мир. 你好世界。 Ende hier. Wieder Latein am Schluss.",
  "Wert A4 ist Wort1. Datei_name.txt ist anders. Mail an a@b.de geht. *Fett* und `code` und _kursiv_ stehen hier.",
  "Er sagte: „Komm her.“ Sie antwortete: „Nein!“ Dann schwiegen beide. Alle gingen heim.",
  "Wait… what? Yes — really. Wait – no. OK then. All good now.",
];

test("word jumps are right under every word model on tricky text", () => {
  for (const text of traps) {
    for (const sentence of sentenceSpans(text)) {
      for (const method of ["words", "characters"]) {
        const keys = selectionKeys(text, sentence.start, sentence.end, method);
        for (const model of MODELS) {
          assert.equal(simulate(text, keys, model), slice(text, sentence), `${model}/${method}: ${JSON.stringify(slice(text, sentence))}`);
        }
      }
    }
  }
});

test("regression: the first word of a sentence after a comma is not lost", () => {
  // From a screenshot: with an app that stops at punctuation, the selection started at "Anleitung".
  const text = "Du schreibst einen Text und brauchst ein Zeichen, das nicht direkt auf deiner Tastatur steht \u2014 einen Gedankenstrich, ein Anf\u00fchrungszeichen in einer anderen Sprache, ein mathematisches Symbol oder einen Akzentbuchstaben. Diese Anleitung zeigt dir die wichtigsten Methoden, mit denen du auf dem Mac schnell an das gew\u00fcnschte Zeichen kommst.";
  const [first, second] = sentenceSpans(text);
  for (const model of MODELS) {
    const keys = selectionKeys(text, second.start, second.end, "words");
    assert.equal(simulate(text, keys, model), slice(text, second), model);
    assert.ok(simulate(text, keys, model).startsWith("Diese Anleitung"), model);
    assert.equal(simulate(text, selectionKeys(text, first.start, first.end, "words"), model), slice(text, first), model);
  }
});

test("a jump never crosses punctuation", () => {
  // "Methoden, mit": from the start of "mit" back to "Methoden" takes steps over ", ", then one jump.
  const text = "Eins zwei Methoden, mit denen es geht. Drei vier fuenf sechs.";
  const keys = selectionKeys(text, text.indexOf("mit"), text.indexOf("geht") + 4, "words");
  for (const model of MODELS) assert.equal(simulate(text, keys, model), "mit denen es geht");
});

test("random text, random ranges: the selection is always exact", () => {
  let seed = 20261111;
  const random = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const pick = (list) => list[Math.floor(random() * list.length)];
  const vocabulary = [
    "Wort", "Satz", "Müller", "Größe", "e.g.", "z.", "B.", "don't", "state-of-the-art", "3.14", "24", "1,000", "(Klammer)", "„Zitat“",
    "*fett*", "`code`", "https://x.y/z", "Team👩‍👩‍👧", "é", "e\u0301cole", "ß", "Привет", "你好", "A4", "a@b.de", "—", "–", "…", "I", "a", "OK", "it’s", "U.S.A.",
  ];
  const separators = [" ", " ", " ", " ", "  ", "\n", "\r\n", ", ", ". ", "! ", "? ", ".\n", "\t"];
  for (let round = 0; round < 300; round++) {
    const parts = [];
    const count = 3 + Math.floor(random() * 40);
    for (let i = 0; i < count; i++) parts.push(pick(vocabulary), pick(separators));
    const text = parts.join("").slice(0, Math.floor(random() * 6) === 0 ? -1 : undefined);
    if (text.length < 3) continue;
    const bounds = [0];
    for (const part of new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(text)) bounds.push(part.index + part.segment.length);
    const ranges = sentenceSpans(text).map((s) => [s.start, s.end]);
    for (let k = 0; k < 6; k++) {
      const a = pick(bounds);
      const b = pick(bounds);
      if (a !== b) ranges.push([Math.min(a, b), Math.max(a, b)]);
    }
    for (const [start, end] of ranges) {
      for (const method of ["words", "characters"]) {
        const keys = selectionKeys(text, start, end, method);
        const expected = start <= 0 && end >= text.length ? text : text.slice(start, end);
        for (const model of MODELS) {
          const got = keys.length === 0 ? text : simulate(text, keys, model);
          assert.equal(got, expected, `${model}/${method} [${start},${end}) of ${JSON.stringify(text)}`);
        }
      }
    }
  }
});
