import assert from "node:assert/strict";
import { test } from "node:test";
import axios from "axios";
import { parseFindings, quotesMatch, detectNoteStyle, withNote, keyText, hashText, forDisplay, buildSystemPrompt, buildUserContent, formatInlineNote, withInlineNotes, withoutNotes, mentions, withFindingNotes, quotedPhrases, onlyAbout, localizePrefix, looksGerman } from "../ReMargin.popclipext/review.ts";
import { firstUse } from "../ReMargin.popclipext/analyze.ts";

// ---- PopClip environment mock -------------------------------------------
const shown = [];
const pasted = [];
const printed = [];
const copied = [];
const events = [];
const showOptions = [];
let extension;
globalThis.defineExtension = (ext) => { extension = ext; };
globalThis.pasteboard = { text: "" };
globalThis.print = (...parts) => printed.push(parts.join(" "));
// The extension must not wait for the bar to return: a running action keeps PopClip's spinner up.
globalThis.sleep = async () => { throw new Error("sleep would keep the action, and the spinner, running"); };
const timers = [];
const realSetTimeout = globalThis.setTimeout;
const fakeTimers = {
  on() { globalThis.setTimeout = (fn, ms) => { events.push("timer " + ms); timers.push(fn); return timers.length; }; },
  off() { globalThis.setTimeout = realSetTimeout; },
  fire() { while (timers.length) timers.shift()(); },
};
globalThis.popclip = {
  modifiers: { option: false, shift: false, command: false, control: false },
  showText: (t, o) => { shown.push(t); showOptions.push(o); events.push("show"); },
  appear: () => events.push("appear"),
  pasteText: async (t) => { pasted.push(t); },
  copyText: async (t, o) => { copied.push({ text: t, options: o }); },
  settingsRequiredError: (m) => Object.assign(new Error(m), { settings: true }),
};
const env = { preferred: ["en"], locale: "en" };
globalThis.util = {
  localeInfo: { get languageCode() { return env.locale; } },
  getPreferredSpellingLanguages: () => env.preferred,
};
// ---- Claude API mock ------------------------------------------------------
const requests = [];
let reply = () => ({ status: 200, body: { content: [{ type: "text", text: "[]" }] } });
axios.defaults.adapter = async (config) => {
  requests.push({ url: config.url, headers: { ...config.headers }, body: JSON.parse(config.data) });
  const { status, body } = reply();
  const response = { data: body, status, statusText: "", headers: {}, config };
  if (status >= 400) {
    const err = new Error("Request failed with status code " + status);
    err.response = response;
    throw err;
  }
  return response;
};

await import("../ReMargin.popclipext/Config.ts");
const main = extension.actions[0];
const flatten = (items) => items.flatMap((a) => (a.submenu ? [a, ...flatten(a.submenu)] : [a]));
const sub = Object.fromEntries(flatten(main.submenu).filter((a) => a.title && a.code).map((a) => [a.title.en, a.code]));
const opts = { apikey: "sk-test", model: "claude-haiku-5-5", lens: "reader", notestyle: "auto", known: "" };
const draft = "= Rotate the key\n\nOpen the console and select the tenant. Click Rotate. The old key stops working after the grace period.";
const input = (text) => ({ text });
const last = () => shown[shown.length - 1];

test("review helpers", () => {
  assert.deepEqual(parseFindings('["A.", "B."]'), ["A.", "B."]);
  assert.deepEqual(parseFindings('```json\n["A.",\n "a"]\n```'), ["A."]);
  assert.deepEqual(parseFindings("Here you go: []"), []);
  assert.deepEqual(parseFindings('[{"finding": "X is undefined."}]'), ["X is undefined."]);
  assert.deepEqual(parseFindings("- One thing\n- Another"), ["One thing", "Another"]);
  assert.equal(parseFindings(JSON.stringify(Array.from({ length: 9 }, (_, i) => "F" + i))).length, 6);
  assert.throws(() => parseFindings("I cannot help with that."));
  // Other models answer with objects or pairs: their text is read, not dropped.
  assert.deepEqual(parseFindings('[{"phrase": "es", "issue": "\\"es\\" can mean the key or the list."}]'), ['"es" can mean the key or the list.']);
  assert.deepEqual(parseFindings('{"findings": [{"description": "Idiom: out of the box."}]}'), ["Idiom: out of the box."]);
  assert.deepEqual(parseFindings('[["Sprungleiste", "unclear compound"]]'), ["Sprungleiste – unclear compound"]);
  assert.deepEqual(parseFindings('[{"sentence": 2, "reason": "Two readings."}]'), ["Two readings."]);
  // Items without any text are a format problem, not an empty result.
  assert.throws(() => parseFindings('[{"line": 2}, {"line": 4}]'));
  assert.deepEqual(parseFindings("[]"), []);
  assert.deepEqual(parseFindings('{"findings": []}'), []);
  assert.equal(detectNoteStyle(draft), "asciidoc");
  assert.equal(detectNoteStyle("# Title\n\nSee [docs](https://x.y)."), "markdown");
  assert.equal(detectNoteStyle("Just a plain paragraph."), "plain");
  assert.equal(withNote("Text.\n\n", "Gap -- here.", "markdown"), "Text.\n<!-- TODO: 🟠 Gap – here. -->\n\n");
  assert.equal(withNote("Text.", "Gap.", "plain"), "Text.\n[TODO: 🟠 Gap.]");
  assert.equal(keyText(withNote(draft, "Gap.", "auto")), keyText(draft));
  assert.equal(hashText(keyText(" " + draft + "\n")), hashText(keyText(draft)));
  assert.ok(forDisplay("1/6 · ", "x".repeat(300)).length <= 158);
  assert.match(buildSystemPrompt("translator", false), /translator/);
  assert.match(buildSystemPrompt("reader", true), /source of truth/);
  assert.match(buildUserContent("d", "r", ["old"]), /<reference>\nr\n<\/reference>\n\n<draft>\nd\n<\/draft>\n\n[\s\S]*- old/);
});


test("inline notes mark a term in place, in each syntax, and can be taken out again", () => {
  assert.equal(formatInlineNote("RBAC", "abbreviation not defined", "asciidoc"), "##RBAC##footnote:[TODO: 🔴 abbreviation not defined]");
  assert.equal(formatInlineNote("RBAC", "a -- b", "markdown"), "<mark>RBAC</mark><!-- TODO: 🟠 a – b -->");
  assert.equal(formatInlineNote("RBAC", "see [1]", "plain"), "RBAC[TODO: 🟠 see (1)]");

  const text = "Use `RBAC` in code. With RBAC, admins grant rights. RBACs are roles, and SSO signs in.";
  // The first use in prose, not the one in inline code.
  assert.equal(firstUse(text, "RBAC"), text.indexOf("With RBAC") + 5);
  assert.equal(firstUse(text, "SSO"), text.indexOf("SSO"));
  assert.equal(firstUse(text, "LDAP"), -1);
  assert.equal(firstUse("= RBAC guide\n\nNo term here.", "RBAC"), -1, "headings do not count");

  // The bracket sits right behind the term, also before a possessive, and comes off again.
  const pdp = "If a 403 error occurs, clear the PDP’s Redis cache.";
  const pdpMarked = withInlineNotes(pdp, [{ term: "PDP", note: "abbreviation not defined" }], "plain", firstUse);
  assert.equal(pdpMarked, "If a 403 error occurs, clear the PDP[TODO: 🔴 PDP – abbreviation not defined]’s Redis cache.");
  assert.equal(withoutNotes(pdpMarked), pdp);
  assert.equal(withInlineNotes(pdpMarked, [{ term: "PDP", note: "abbreviation not defined" }], "plain", firstUse), null);

  const both = [{ term: "RBAC", note: "n1" }, { term: "SSO", note: "n2" }];
  const plain = withInlineNotes(text, both, "plain", firstUse);
  assert.equal(plain, "Use `RBAC` in code. With RBAC[TODO: 🟠 RBAC – n1], admins grant rights. RBACs are roles, and SSO[TODO: 🟠 SSO – n2] signs in.");
  const md = withInlineNotes(text, both, "markdown", firstUse);
  assert.equal(md, "Use `RBAC` in code. With <mark>RBAC</mark><!-- TODO: 🟠 n1 -->, admins grant rights. RBACs are roles, and <mark>SSO</mark><!-- TODO: 🟠 n2 --> signs in.");
  const adoc = withInlineNotes(text, both, "asciidoc", firstUse);
  assert.equal(adoc, "Use `RBAC` in code. With ##RBAC##footnote:[TODO: 🟠 n1], admins grant rights. RBACs are roles, and ##SSO##footnote:[TODO: 🟠 n2] signs in.");

  // Taking the notes out gives the original text back, and the cache key stays the same.
  for (const marked of [plain, md, adoc]) {
    assert.equal(withoutNotes(marked), text);
    assert.equal(keyText(marked), keyText(text));
    // A second pass does not mark a term twice.
    assert.equal(withInlineNotes(marked, both, "auto", firstUse), null);
  }
  assert.equal(withoutNotes(withNote(text, "Gap.", "markdown")), text);
  assert.equal(withInlineNotes(text, [{ term: "LDAP", note: "x" }], "plain", firstUse), null);

  assert.ok(mentions("RBAC is never defined.", "RBAC"));
  assert.ok(mentions("The RBACs are unclear.", "RBAC"));
  assert.ok(!mentions("XRBAC is something else.", "RBAC"));
  assert.ok(!mentions("Who may rotate keys?", "RBAC"));
});


const SONDERZEICHEN = `# Sonderzeichen auf dem Mac eingeben

Du schreibst einen Text und brauchst ein Zeichen, das nicht direkt auf deiner Tastatur steht – einen Gedankenstrich, ein Anführungszeichen in einer anderen Sprache, ein mathematisches Symbol oder einen Akzentbuchstaben. Diese Anleitung zeigt dir die wichtigsten Methoden, mit denen du auf dem Mac schnell an das gewünschte Zeichen kommst.

## Methode 1: Tastaturkürzel mit der Wahltaste (⌥)

Die Wahltaste – auf deiner Tastatur beschriftet mit ⌥ oder Alt – schaltet viele Tasten auf Sonderzeichen um. Das ist die schnellste Methode, wenn du ein Zeichen häufig benötigst und das passende Kürzel kennst oder nachschlagen kannst.

**Schritt 2:** Halte die Wahltaste ⌥ gedrückt und tippe gleichzeitig den gewünschten Buchstaben oder die gewünschte Taste.`;

test("quote check: a finding that misquotes the draft is dropped", () => {
  const ok = (finding) => quotesMatch(finding, [SONDERZEICHEN]);
  // The real case: the draft says "den gewünschten Buchstaben" (singular), the model quoted a plural.
  assert.equal(ok('"die gewünschten Buchstaben" in Schritt 2 von Methode 1 ist ein unklarer Plural.'), false);
  assert.equal(ok('"diese Methoden" in Satz 2 kann sich auf zwei Dinge beziehen.'), false);
  // Exact quotes pass, in any quote style, case, or with markup and line breaks in the draft.
  assert.equal(ok('"die gewünschte Taste" in Schritt 2 ist unklar.'), true);
  assert.equal(ok('„den gewünschten Buchstaben“ ist unklar.'), true);
  assert.equal(ok('»Du« in Satz 1 ist mehrdeutig.'), true);
  assert.equal(ok('"Schritt 2: Halte die Wahltaste ⌥ gedrückt" ist zu lang.'), true);
  assert.equal(ok('"auf deiner Tastatur beschriftet mit ⌥ oder Alt" ist unklar.'), true);
  assert.equal(ok('"Die Wahltaste - auf deiner Tastatur" ist unklar.'), true, "dash styles do not count");
  assert.equal(ok('"Halte die Wahltaste … gleichzeitig" ist lang.'), true, "an ellipsis may shorten a quote");
  assert.equal(ok('"Halte die Wahltaste … gleichzeitig drücken" ist lang.'), false);
  // A finding without quotes cannot be checked and stays.
  assert.equal(ok("Schritt 2 nennt zwei Tasten auf einmal."), true);
  // In a comparison the reference counts as a source too.
  assert.equal(quotesMatch('The reference says "24 hours".', ["Draft.", "Grace period: 24 hours."]), true);
});


test("each lens shows the model its own example, and the rules invite a full check", async () => {
  const reader = buildSystemPrompt("reader", false);
  const translator = buildSystemPrompt("translator", false);
  const diataxis = buildSystemPrompt("diataxis", false, "howto");
  const compare = buildSystemPrompt("translator", true);
  assert.match(reader, /Step 4 assumes admin rights/);
  assert.doesNotMatch(reader, /noun stack/);
  assert.match(translator, /noun stack with unclear relations/);
  assert.match(translator, /"It\\" in sentence 2/);
  assert.doesNotMatch(translator, /Step 4 assumes admin rights/);
  assert.match(diataxis, /explanation inside a how-to/);
  assert.match(compare, /grace period from the reference is missing/);
  for (const prompt of [reader, translator, diataxis, compare]) {
    assert.match(prompt, /sentence by sentence/);
    assert.match(prompt, /Never invent findings/);
    assert.match(prompt, /write yours in the language of the draft/);
    assert.doesNotMatch(prompt, /block a reader/);
    // The example is valid JSON, as the model's answer must be.
    const json = prompt.slice(prompt.lastIndexOf("\n") + 1);
    assert.ok(Array.isArray(JSON.parse(json)));
  }
});


test("focus prompts: each names its own findings, and the rules fit the focus", () => {
  const p = (lens, audience) => buildSystemPrompt(lens, false, "auto", audience);
  assert.match(p("jargon", "user"), /people who use the product every day/);
  assert.match(p("jargon", "expert"), /technical experts in the field/);
  assert.match(p("jargon", "general"), /general public/);
  assert.match(p("jargon"), /people who use the product every day/, "users are the default audience");
  assert.match(p("clarity"), /passive that hides who has to act/);
  assert.match(p("brevity"), /filler word or phrase/);
  assert.match(p("tone"), /talks down to the reader/);
  assert.match(p("terminology"), /Two or more terms for the same thing/);
  // Tone may be commented on only by the tone focus, style only by clarity and brevity.
  assert.match(p("reader"), /never comment on style, tone, grammar/);
  assert.match(p("tone"), /never comment on style, grammar, spelling/);
  assert.match(p("brevity"), /never comment on tone, grammar, spelling/);
  // A replacement after an arrow is allowed where the focus is a word or phrase.
  for (const lens of ["jargon", "brevity", "terminology"]) assert.match(p(lens), /replacement after the arrow/);
  for (const lens of ["reader", "translator", "diataxis", "clarity", "tone"]) assert.match(p(lens), /Give no advice on how to fix it/);
  for (const lens of ["reader", "translator", "diataxis", "jargon", "clarity", "brevity", "tone", "terminology"]) {
    const prompt = p(lens);
    assert.doesNotMatch(prompt, /\{offLimits\}|\{advice\}/);
    assert.match(prompt, /worst first/, "findings are ordered by severity");
    assert.ok(Array.isArray(JSON.parse(prompt.slice(prompt.lastIndexOf("\n") + 1))));
  }
  // The proposed replacement is not a quote from the draft and is not checked as one.
  assert.equal(quotesMatch('„persistieren“ → „speichern“', ["Die Daten werden persistiert, also persistieren wir sie."]), true);
  assert.equal(quotesMatch('„persistierbar“ → „speicherbar“', ["Die Daten persistieren."]), false);
});


test("every user-facing string exists in English and German", () => {
  const both = (value, where) => {
    assert.ok(value && typeof value === "object", where + " is not a { en, de } object");
    assert.ok(typeof value.en === "string" && value.en.length > 0, where + " lacks en");
    assert.ok(typeof value.de === "string" && value.de.length > 0, where + " lacks de");
  };
  for (const o of extension.options) {
    both(o.label, o.identifier + ".label");
    both(o.description, o.identifier + ".description");
    assert.ok(!o.valueLabels || o.valueLabels.length === o.values.length, o.identifier + " valueLabels length");
    (o.valueLabels ?? []).forEach((v, i) => both(v, o.identifier + ".valueLabels[" + i + "]"));
  }
  for (const a of flatten(main.submenu).filter((a) => !a.separator)) both(a.title, "submenu title");
});

const body = (findings) => ({ status: 200, body: { stop_reason: "end_turn", content: [{ type: "text", text: JSON.stringify(findings) }] } });

test("one click: every finding at once, numbered, in large type, one request", async () => {
  reply = () => body(["Step 2 does not say which tenant.", "The grace period has no length."]);
  const before = requests.length;
  await main.code(input(draft), opts, {});
  assert.equal(last(), "First-time reader · 2 findings\n1/2 · Step 2 does not say which tenant.\n2/2 · The grace period has no length.\nRight-click ReMargin: Copy checklist");
  assert.deepEqual(showOptions.at(-1), { style: "large" });
  assert.equal(requests.length, before + 1);
  const r = requests.at(-1);
  assert.equal(r.url, "https://api.anthropic.com/v1/messages");
  assert.equal(r.headers["x-api-key"], "sk-test");
  assert.equal(r.body.model, "claude-haiku-5-5");
  assert.equal(r.body.max_tokens, 4096);
  assert.match(r.body.system, /first reader/);
  assert.match(r.body.messages[0].content, /Rotate the key/);
  // The same text again: the same result, without a second request.
  await main.code(input(draft), opts, {});
  assert.equal(requests.length, before + 1);
  assert.equal(last(), "First-time reader · 2 findings\n1/2 · Step 2 does not say which tenant.\n2/2 · The grace period has no length.\nRight-click ReMargin: Copy checklist");
  // A changed text, or a changed focus, is a new review.
  await main.code(input(draft + " Then tell the team."), opts, {});
  assert.equal(requests.length, before + 2);
  await main.code(input(draft), { ...opts, lens: "translator" }, {});
  assert.equal(requests.length, before + 3);
  assert.match(requests.at(-1).body.system, /translator/);
});

test("nothing to flag, short text, and the readout with Option or from the menu", async () => {
  reply = () => body([]);
  await main.code(input("A clean paragraph that is long enough to be reviewed by the model today."), opts, {});
  assert.equal(last(), "First-time reader · Nothing to flag.");
  assert.equal(showOptions.at(-1), undefined);
  const before = requests.length;
  await main.code(input("Too short."), opts, {});
  assert.equal(last(), "Select at least a sentence or two.");
  popclip.modifiers.option = true;
  await main.code(input(draft), opts, {});
  popclip.modifiers.option = false;
  assert.equal(last(), "▂▁▂ · 3 sentences · longest 9 words");
  await sub["Readout"](input(draft), opts, {});
  assert.equal(last(), "▂▁▂ · 3 sentences · longest 9 words");
  assert.equal(requests.length, before, "none of these asks the API");
});

test("the menu has one level and three entries, and there are eight settings", () => {
  assert.deepEqual(main.submenu.map((a) => a.title.en), ["Annotate", "Copy checklist", "Readout"]);
  assert.deepEqual(main.submenu.map((a) => a.title.de), ["Anmerkung", "Checkliste kopieren", "Überblick"]);
  assert.ok(main.submenu.every((a) => !a.submenu));
  assert.deepEqual(extension.options.map((o) => o.identifier), ["lens", "audience", "diataxisMode", "notestyle", "known", "language", "model", "apikey"]);
  const focus = extension.options.find((o) => o.identifier === "lens");
  assert.equal(focus.values.length, 10);
  assert.equal(focus.defaultValue, "general");
  assert.deepEqual(focus.valueLabels[0], { en: "General (gaps, clarity, jargon)", de: "Allgemein (Lücken, Klarheit, Jargon)" });
  assert.deepEqual(focus.valueLabels.at(-1), { en: "Fact check", de: "Fakten prüfen" });
});

test("each focus and its settings reach the prompt", async () => {
  const text = "Der Dienst ist idempotent und persistiert die Daten nach jedem Schritt in der Datenbank.";
  reply = () => body(["„persistiert“ → „speichert“", "„idempotent“ → kurz erklären", "„cached“ → „zwischengespeichert“"]);
  await main.code(input(text), { ...opts, lens: "jargon", audience: "user", language: "de" }, {});
  assert.match(requests.at(-1).body.system, /people who use the product every day/);
  // The audience is added to each finding, and the misquoted third finding is dropped.
  assert.equal(last(), "Jargon (für Anwender) · 2 Befunde\n1/2 · „persistiert“ → „speichert“ (für Anwender)\n2/2 · „idempotent“ → kurz erklären (für Anwender)\nRechtsklick auf ReMargin: Checkliste kopieren");
  await main.code(input(text), { ...opts, lens: "jargon", audience: "general", language: "de" }, {});
  assert.match(requests.at(-1).body.system, /general public/);
  assert.match(last(), /^Jargon \(für alle\) · 2 Befunde\n/);
  reply = () => body([]);
  await main.code(input(text), { ...opts, lens: "diataxis", diataxisMode: "howto" }, {});
  assert.match(requests.at(-1).body.system, /The author says this text is a how-to guide/);
  for (const [lens, mark] of [["clarity", /for clarity/], ["brevity", /for brevity/], ["tone", /for tone/], ["terminology", /consistent terminology/]]) {
    await main.code(input(text), { ...opts, lens }, {});
    assert.match(requests.at(-1).body.system, mark);
  }
  // General is the default: gaps, clarity and jargon in one pass, judged for the audience.
  reply = () => body(["„idempotent“ ist Jargon für dieses Publikum."]);
  for (const lens of ["nonsense", undefined]) {
    await main.code(input(text + " " + String(lens)), { ...opts, lens, audience: "general", language: "de" }, {});
    const system = requests.at(-1).body.system;
    assert.match(system, /A gap:/);
    assert.match(system, /An unclear place:/);
    assert.match(system, /Jargon:/);
    assert.match(system, /general public/);
    assert.equal(last(), "Allgemein (für alle) · 1 Befund\n1/1 · „idempotent“ ist Jargon für dieses Publikum.\nRechtsklick auf ReMargin: Checkliste kopieren");
  }
});

test("copy checklist: Markdown tasks on the clipboard, from the cache when there is one", async () => {
  const text = "A paragraph for the checklist test. It is long enough to be reviewed by the model.";
  reply = () => body(["Checklist item one.", "Checklist item two."]);
  const before = requests.length;
  await main.code(input(text), opts, {});
  await sub["Copy checklist"](input(text), opts, {});
  assert.equal(requests.length, before + 1);
  assert.deepEqual(copied.at(-1), { text: "- [ ] Checklist item one.\n- [ ] Checklist item two.", options: { notify: false } });
  assert.equal(last(), "2 findings copied as a Markdown checklist.");
  // Without an earlier click it asks itself.
  await sub["Copy checklist"](input(text + " One more sentence."), { ...opts, language: "de" }, {});
  assert.equal(requests.length, before + 2);
  assert.equal(last(), "2 Befunde als Markdown-Checkliste kopiert.");
  reply = () => body([]);
  const copies = copied.length;
  await sub["Copy checklist"](input("Another clean paragraph that is long enough to be reviewed by the model."), opts, {});
  assert.equal(last(), "Nothing to flag.");
  assert.equal(copied.length, copies);
});

test("annotate marks undefined abbreviations at the term and copies where it cannot paste", async () => {
  reply = () => body([]);
  const text = "With RBAC, admins grant rights to the tenant. Later, SSO signs users in. RBAC roles are cached.";
  const marked = "With RBAC[TODO: 🔴 RBAC – abbreviation not defined], admins grant rights to the tenant. Later, SSO[TODO: 🔴 SSO – abbreviation not defined] signs users in. RBAC roles are cached.";
  await sub["Annotate"](input(text), opts, { canPaste: false, canCut: true });
  assert.equal(pasted.at(-1), marked);
  await sub["Annotate"](input(marked), opts, {});
  assert.equal(last(), "All findings are already noted in the text.");
  await sub["Annotate"](input(text), { ...opts, known: "RBAC, SSO" }, {});
  assert.equal(last(), "Nothing to flag.");
  const md = "## Access\n\nWith RBAC, admins grant rights to the tenant and to every user of it.";
  // The notes follow the language of the draft, not the language of the messages.
  await sub["Annotate"](input(md), { ...opts, language: "de" }, {});
  assert.equal(pasted.at(-1), md.replace("With RBAC", "With <mark>RBAC</mark><!-- TODO: 🔴 abbreviation not defined -->"));
  const de = "## Zugriff\n\nMit RBAC werden die Rechte der Benutzer für den Mandanten vergeben und nicht mehr einzeln.";
  await sub["Annotate"](input(de), { ...opts, language: "en" }, {});
  assert.equal(pasted.at(-1), de.replace("Mit RBAC", "Mit <mark>RBAC</mark><!-- TODO: 🔴 Abkürzung nicht definiert -->"));
  // Read-only text: Paste looks available in Electron apps, Cut is off.
  const pastes = pasted.length;
  await sub["Annotate"](input(text), opts, { canPaste: true, canCut: false });
  assert.equal(pasted.length, pastes);
  assert.deepEqual(copied.at(-1), { text: marked, options: { notify: false } });
  assert.equal(last(), "This text cannot be edited here. The text with the annotation is on the clipboard.");
  // Formatted text (TextEdit, Pages, Word): a paste would give all of it the style of its
  // first character, a heading say. Nothing is replaced; the plain text goes to the clipboard.
  await sub["Annotate"](input(text), opts, { canPaste: true, canCut: true, hasFormatting: true });
  assert.equal(pasted.length, pastes, "no paste into formatted text");
  assert.deepEqual(copied.at(-1), { text: marked, options: { notify: false } });
  assert.equal(last(), "Your formatting stays as it is. The text with the annotations is on the clipboard as plain text.");
  await sub["Annotate"](input(text), { ...opts, language: "de" }, { canCut: true, hasFormatting: true });
  assert.equal(last(), "Deine Formatierung bleibt unverändert. Der Text mit den Anmerkungen liegt als Klartext in der Zwischenablage.");
  // A plain-text editor reports no formatting and still gets the paste.
  await sub["Annotate"](input(text), opts, { canCut: true, hasFormatting: false });
  assert.equal(pasted.at(-1), marked);
});

test("annotate findings: each note at the phrase it quotes, the rest at the end", () => {
  const text = "Create kronos.env in the root. Reload the policy at the PDP.\nThen restart kronosd.";
  const findings = [
    "Step order: the restart should come before the reload.",
    'The file "kronos.env" has no content and no named directory.',
    'The "PDP" is never explained.',
  ];
  const result = withFindingNotes(text, findings, "plain");
  assert.equal(
    result.text,
    'Create kronos.env[TODO: 🟠 The file "kronos.env" has no content and no named directory.] in the root. ' +
      'Reload the policy at the PDP[TODO: 🟠 The "PDP" is never explained.].\n' +
      "Then restart kronosd.\n[TODO: 🟠 Step order: the restart should come before the reload.]",
  );
  assert.equal(result.inline, 2);
  assert.equal(result.appended, 1);
  assert.equal(withoutNotes(result.text), text, "the notes come off again");
  assert.equal(keyText(result.text), keyText(text), "the cache key survives the notes");
  assert.equal(withFindingNotes(result.text, findings, "plain"), null, "a second run adds nothing");
  // The other two syntaxes, and the quote is found whatever its case.
  const md = withFindingNotes("## Setup\n\nCreate the File Kronos.env first.", ['"kronos.env" is not explained.'], "auto");
  assert.equal(md.text, "## Setup\n\nCreate the File <mark>Kronos.env</mark><!-- TODO: 🟠 \"kronos.env\" is not explained. --> first.");
  assert.equal(withoutNotes(md.text), "## Setup\n\nCreate the File Kronos.env first.");
  const adoc = withFindingNotes("= Setup\n\nCreate kronos.env first.", ['"kronos.env" is not explained.'], "auto");
  assert.equal(adoc.text, '= Setup\n\nCreate ##kronos.env##footnote:[TODO: 🟠 "kronos.env" is not explained.] first.');
  // Two findings on one phrase: the first marks it, the second goes to the end. Brackets in a phrase are not marked.
  const two = withFindingNotes("Use the tenant ID.", ['"tenant" is undefined.', 'The "tenant ID" is not shown.'], "plain");
  assert.equal(two.inline, 1);
  assert.equal(two.appended, 1);
  assert.equal(withoutNotes(two.text), "Use the tenant ID.");
  const bracket = withFindingNotes("Set [mode] to fast.", ['"[mode]" has no values.'], "plain");
  assert.equal(bracket.inline, 0);
  assert.equal(bracket.text, "Set [mode] to fast.\n[TODO: 🟠 \"[mode)\" has no values.]", "a note line only swaps the closing bracket, as before");
  // A quote shortened with "…" is found by its first part; what follows an arrow is a proposal, not a place.
  assert.deepEqual(quotedPhrases('„persistieren … Daten" → „speichern"'), ["persistieren", "Daten"]);
  const arrow = withFindingNotes("Wir persistieren die Daten.", ['„persistieren" → „speichern"'], "plain");
  assert.equal(arrow.text, 'Wir persistieren[TODO: 🟠 „persistieren" → „speichern"] die Daten.');
});

test("fact-check prefixes follow the language of the finding", () => {
  assert.equal(localizePrefix("Doubtful: „macOS 12“ ist nicht die Mindestversion."), "Zweifelhaft: „macOS 12“ ist nicht die Mindestversion.");
  assert.equal(localizePrefix("Check: Die Version 4.2 ist nur für Linux belegt."), "Prüfen: Die Version 4.2 ist nur für Linux belegt.");
  assert.equal(localizePrefix("Doubtful : das ist nicht korrekt und wird nie gehen."), "Zweifelhaft: das ist nicht korrekt und wird nie gehen.");
  assert.equal(localizePrefix('Doubtful: "⌥ + L" gives @ on a German layout only.'), 'Doubtful: "⌥ + L" gives @ on a German layout only.', "English stays English");
  assert.equal(localizePrefix("Schritt 3 ist unklar."), "Schritt 3 ist unklar.", "no prefix, no change");
  assert.equal(looksGerman("The file has no content."), false);
  assert.equal(looksGerman("Größe"), true);
});

test("a finding that quotes nothing but marked abbreviations is not repeated", () => {
  assert.equal(onlyAbout('"PDP" is never explained.', ["PDP", "RBAC"]), true);
  assert.equal(onlyAbout('"PDP" and "Redis" are never explained.', ["PDP"]), false);
  assert.equal(onlyAbout("Order of steps is unclear.", ["PDP"]), false, "no quote, no claim on a term");
});

test("annotate: abbreviations and findings in one go, one request, nothing repeated", async () => {
  const text = "Create kronos.env in the root. Reload the policy at the PDP and check RBAC. It is long enough to be reviewed.";
  reply = () => body(['"PDP" is never explained.', 'The file "kronos.env" has no named directory.', "Order of steps is unclear."]);
  const before = requests.length;
  await sub["Annotate"](input(text), opts, { canCut: true });
  assert.equal(requests.length, before + 1);
  assert.equal(
    pasted.at(-1),
    'Create kronos.env[TODO: 🟠 The file "kronos.env" has no named directory.] in the root. ' +
      "Reload the policy at the PDP[TODO: 🔴 PDP – abbreviation not defined] and check RBAC[TODO: 🔴 RBAC – abbreviation not defined]. " +
      "It is long enough to be reviewed.\n[TODO: 🟠 Order of steps is unclear.]",
    "the abbreviation notes stay, the finding that only repeats one is dropped",
  );
  // The annotated text reviews to the same findings from the cache and adds nothing.
  const pastes = pasted.length;
  await sub["Annotate"](input(pasted.at(-1)), opts, { canCut: true });
  assert.equal(requests.length, before + 1, "same text without notes: no new request");
  assert.equal(pasted.length, pastes);
  assert.equal(last(), "All findings are already noted in the text.");
  // A selection too short to review gets the abbreviation notes without a request.
  await sub["Annotate"](input("Use RBAC here."), opts, { canCut: true });
  assert.equal(requests.length, before + 1);
  assert.equal(pasted.at(-1), "Use RBAC[TODO: 🔴 RBAC – abbreviation not defined] here.");
  // Formatted text: nothing is replaced, the plain text goes to the clipboard.
  await sub["Annotate"](input(text), opts, { canCut: true, hasFormatting: true });
  assert.equal(pasted.length, pastes + 1);
  assert.match(copied.at(-1).text, /^Create kronos\.env\[TODO:/);
  assert.equal(last(), "Your formatting stays as it is. The text with the annotations is on the clipboard as plain text.");
  // A failed request is shown and nothing is changed.
  reply = () => ({ status: 401, body: { error: { message: "invalid x-api-key" } } });
  const afterPastes = pasted.length;
  await sub["Annotate"](input(text + " A failing variant of the text, long enough to be reviewed."), { ...opts, apikey: "sk-ant-abc" }, { canCut: true });
  assert.equal(pasted.length, afterPastes);
  assert.match(last(), /^ReMargin: The API key was rejected \(401\)/);
});

test("every failure names its reason in the bar", async () => {
  const fresh = (() => { let n = 0; return () => `Failure test paragraph number ${n++}, long enough to be reviewed by the model.`; })();
  const run = async (o = opts) => { await main.code(input(fresh()), o, {}); return last(); };
  await assert.rejects(main.code(input(fresh()), { ...opts, apikey: "" }, {}), (e) => e.settings === true);
  reply = () => ({ status: 401, body: { error: { message: "invalid x-api-key" } } });
  assert.equal(await run({ ...opts, apikey: "sk-ant-abc" }), "ReMargin: The API key was rejected (401). invalid x-api-key");
  assert.equal(await run({ ...opts, apikey: ' "abcdefghij" ' }), "ReMargin: The API key was rejected (401). invalid x-api-key A key starts with sk-ant-. Yours has 10 characters and starts differently.");
  assert.equal(requests.at(-1).headers["x-api-key"], "abcdefghij", "quotes and spaces around a key are dropped");
  reply = () => ({ status: 404, body: { error: { message: "model: x" } } });
  assert.equal(await run({ ...opts, model: "gone" }), 'ReMargin: Model "gone" not found. Check ReMargin\'s settings.');
  reply = () => ({ status: 429, body: {} });
  assert.equal(await run(), "ReMargin: Rate limit reached. Try again in a moment.");
  reply = () => ({ status: 529, body: {} });
  assert.match(await run(), /^ReMargin: /);
  reply = () => ({ status: 400, body: { error: { message: "bad request" } } });
  assert.equal(await run(), "ReMargin: Claude API error 400. bad request");
  reply = () => { throw new Error("getaddrinfo ENOTFOUND api.anthropic.com"); };
  assert.equal(await run(), "ReMargin: Network error: getaddrinfo ENOTFOUND api.anthropic.com");
  assert.equal(await run({ ...opts, language: "de" }), "ReMargin: Netzwerkfehler: getaddrinfo ENOTFOUND api.anthropic.com");
  const thinkingOnly = (stop) => () => ({ status: 200, body: { stop_reason: stop, content: [{ type: "thinking", thinking: "", signature: "x" }] } });
  reply = thinkingOnly("max_tokens");
  assert.equal(await run(), "ReMargin: The model used up its output limit before it wrote anything. Try again.");
  reply = thinkingOnly("refusal");
  assert.equal(await run(), "ReMargin: The model declined to review this text.");
  reply = thinkingOnly("end_turn");
  assert.equal(await run(), "ReMargin: The model returned no text (stop reason: end_turn).");
  reply = () => ({ status: 200, body: { content: [{ type: "text", text: "Sorry, no." }] } });
  assert.equal(await run(), "ReMargin: Unreadable reply from the model: Sorry, no.");
  // A thinking block in front of the text does not hide the text. A failed review is not cached.
  reply = () => ({ status: 200, body: { content: [{ type: "thinking", thinking: "", signature: "x" }, { type: "text", text: '["Who is the reader?"]' }] } });
  assert.equal(await run(), "First-time reader · 1 finding\n1/1 · Who is the reader?\nRight-click ReMargin: Copy checklist");
});

test("no action leaves a timer pending, and the log never gets the key or the text", async () => {
  reply = () => body(["Pending gap."]);
  fakeTimers.on();
  try {
    events.length = 0;
    await main.code(input("A paragraph for the pending test, long enough to be reviewed by the model."), opts, {});
    assert.deepEqual([...events], ["show"]);
  } finally {
    fakeTimers.off();
    timers.length = 0;
  }
  assert.ok(printed.length > 0 && printed.every((line) => line.startsWith("[ReMargin]")));
  const everything = printed.join("\n");
  assert.ok(!/sk-test|sk-ant-|abcdefghij/.test(everything), "a key leaked into the log");
  assert.ok(!everything.includes("Rotate the key") && !everything.includes("Pending gap"), "text leaked into the log");
  const original = globalThis.print;
  globalThis.print = () => { throw new Error("log is gone"); };
  await sub["Readout"](input(draft), opts, {});
  globalThis.print = original;
});

test("language: German messages, automatic follows the system, an explicit setting wins", async () => {
  const text = "Kurz.";
  const ask = async (o) => { await main.code(input(text), o, {}); return last(); };
  assert.equal(await ask({ ...opts, language: "de" }), "Mindestens ein oder zwei Sätze markieren.");
  const auto = { ...opts, language: "auto" };
  env.preferred = ["de", "en"]; env.locale = "en";
  const german = await ask(auto);
  env.preferred = ["en", "de"]; env.locale = "de";
  assert.equal(await ask(auto), "Select at least a sentence or two.");
  assert.notEqual(german, "Select at least a sentence or two.");
  env.preferred = []; env.locale = "de";
  assert.equal(await ask(auto), german);
  env.preferred = ["de"]; env.locale = "de";
  assert.equal(await ask({ ...auto, language: "en" }), "Select at least a sentence or two.");
  const original = util.getPreferredSpellingLanguages;
  delete util.getPreferredSpellingLanguages;
  assert.equal(await ask(auto), german);
  util.getPreferredSpellingLanguages = original;
  env.preferred = ["en"]; env.locale = "en";
  popclip.modifiers.option = true;
  await main.code(input("Öffne die Konsole. Mit RBAC lassen sich Rechte vergeben. Klicke dann auf Sichern."), { ...opts, language: "de" }, {});
  popclip.modifiers.option = false;
  assert.match(last(), /3 Sätze · längster Satz: \d+ Wörter · undefiniert: RBAC$/);
});

test("fact check: points at what to verify, never gives a verdict", async () => {
  const prompt = buildSystemPrompt("facts", false);
  assert.match(prompt, /no access to the web/);
  assert.match(prompt, /you never give a verdict/);
  assert.match(prompt, /may be out of date/);
  assert.match(prompt, /You may say what you believe is correct/);
  assert.doesNotMatch(prompt, /Give no advice on how to fix it/);
  assert.ok(Array.isArray(JSON.parse(prompt.slice(prompt.lastIndexOf("\n") + 1))));
  const text = "Mit ⌥ + L gibst du das At-Zeichen ein. Diese Anleitung gilt ab macOS 12 für alle drei Methoden.";
  reply = () => body(["Prüfen: „ab macOS 12“ als Mindestversion.", "Zweifelhaft: „⌥ + Q“ ergibt kein At-Zeichen.", "Prüfen: „⌥ + L“ gilt nur für das deutsche Layout."]);
  await main.code(input(text), { ...opts, lens: "facts" }, {});
  assert.match(requests.at(-1).body.system, /You check the factual claims/);
  // The quote check applies here too: the second finding quotes a key combination the draft does not contain.
  assert.equal(last(), "Fact check · 2 findings\n1/2 · Prüfen: „ab macOS 12“ als Mindestversion.\n2/2 · Prüfen: „⌥ + L“ gilt nur für das deutsche Layout.\nRight-click ReMargin: Copy checklist");
  // The model keeps the English prefixes in a German finding: they are put into German here.
  reply = () => body(["Doubtful: „ab macOS 12“ als Mindestversion ist falsch.", "Check: Das At-Zeichen gibt es nur auf dem deutschen Layout."]);
  await main.code(input(text + " Noch ein Satz."), { ...opts, lens: "facts" }, {});
  assert.match(requests.at(-1).body.system, /"Prüfen:" and "Zweifelhaft:"/);
  assert.equal(last(), "Fact check · 2 findings\n1/2 · Zweifelhaft: „ab macOS 12“ als Mindestversion ist falsch.\n2/2 · Prüfen: Das At-Zeichen gibt es nur auf dem deutschen Layout.\nRight-click ReMargin: Copy checklist");
});
