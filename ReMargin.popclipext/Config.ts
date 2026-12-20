// #popclip
// name: ReMargin
// identifier: io.github.wombat-26.popclip.remargin
// description: { en: "Review your own drafts. One click, all findings, never a rewrite.", de: "Eigene Entwürfe prüfen. Ein Klick, alle Befunde, nie eine Umformulierung." }
// keywords: review draft writing editing claude ai diataxis jargon entwurf lektorat korrektur prüfen margin annotate
// icon: symbol:eyeglasses
// popclipVersion: 5992
// entitlements: [network]

import axios from "axios";
import { firstUse, readout, undefinedAbbreviations } from "./analyze.ts";
import { languageFrom, t } from "./i18n.ts";
import type { Lang, MessageKey } from "./i18n.ts";
import {
  AUDIENCES,
  buildSystemPrompt,
  buildUserContent,
  detectNoteStyle,
  hashText,
  keyText,
  LENSES,
  localizePrefix,
  looksGerman,
  MODES,
  onlyAbout,
  parseFindings,
  quotesMatch,
  replySnippet,
  withFindingNotes,
  withInlineNotes,
  withoutNotes,
} from "./review.ts";
import type { Audience, Lens, Mode, NoteStyle } from "./review.ts";

const API_URL = "https://api.anthropic.com/v1/messages";
const API_VERSION = "2023-06-01";
const MIN_DRAFT_CHARS = 40;
// Thinking tokens count toward max_tokens. Current models think by default, so the limit has
// to cover the thinking and the answer.
const MAX_TOKENS = 4096;
const TIMEOUT_MS = 45000;
const CACHE_TTL_MS = 30 * 60 * 1000;
const MAX_CACHED = 20;

// Labels and descriptions are { en, de } strings. PopClip shows the one that matches
// the user's language and falls back to English.
const options = [
  {
    identifier: "lens",
    type: "multiple",
    label: { en: "Focus", de: "Fokus" },
    values: ["general", "reader", "translator", "diataxis", "jargon", "clarity", "brevity", "tone", "terminology", "facts"],
    valueLabels: [
      { en: "General (gaps, clarity, jargon)", de: "Allgemein (Lücken, Klarheit, Jargon)" },
      { en: "First-time reader", de: "Leser ohne Vorwissen" },
      { en: "Translator", de: "Übersetzer" },
      { en: "Diátaxis: mixed kinds of text", de: "Diátaxis: vermischte Textarten" },
      { en: "Jargon (for the audience)", de: "Jargon (nach Zielgruppe)" },
      { en: "Clarity", de: "Klarheit" },
      { en: "Brevity", de: "Kürze" },
      { en: "Tone", de: "Ton" },
      { en: "Terminology", de: "Terminologie" },
      { en: "Fact check", de: "Fakten prüfen" },
    ],
    defaultValue: "general",
    description: {
      en: "What ReMargin checks. General covers what matters most. The others look at one thing: gaps for a first-time reader, trouble for a translator, mixed kinds of text, jargon, clarity, brevity, tone, terminology, or facts to verify.",
      de: "Was ReMargin prüft. Allgemein deckt das Wichtigste ab. Die anderen prüfen gezielt eines: Lücken für Leser ohne Vorwissen, Hürden für Übersetzer, vermischte Textarten, Jargon, Klarheit, Kürze, Ton, Terminologie oder zu prüfende Fakten.",
    },
  },
  {
    identifier: "audience",
    type: "multiple",
    label: { en: "Audience", de: "Zielgruppe" },
    values: ["expert", "user", "general"],
    valueLabels: [
      { en: "Experts", de: "Fachpublikum" },
      { en: "Users", de: "Anwender" },
      { en: "General public", de: "Allgemein" },
    ],
    defaultValue: "user",
    description: {
      en: "Who the draft is for. Whether a word is jargon depends on the reader, so the General and Jargon checks use this.",
      de: "Für wen der Entwurf gedacht ist. Ob ein Wort Jargon ist, hängt vom Publikum ab, deshalb nutzen die Prüfungen Allgemein und Jargon diese Angabe.",
    },
  },
  {
    identifier: "diataxisMode",
    type: "multiple",
    label: { en: "Intended kind (Diátaxis lens)", de: "Beabsichtigte Textart (Diátaxis)" },
    values: ["auto", "tutorial", "howto", "reference", "explanation"],
    valueLabels: [
      { en: "Detect from text", de: "Aus dem Text erkennen" },
      { en: "Tutorial", de: "Tutorial" },
      { en: "How-to guide", de: "Anleitung (How-to)" },
      { en: "Reference", de: "Referenz" },
      { en: "Explanation", de: "Erklärung" },
    ],
    defaultValue: "auto",
    description: {
      en: "Only used with the Diátaxis lens. What the selected text is meant to be. A single paragraph often does not show it, so set it when you know.",
      de: "Gilt nur mit der Diátaxis-Perspektive. Was der markierte Text sein soll. Ein einzelner Absatz verrät das oft nicht, deshalb setzen, wenn bekannt.",
    },
  },
  {
    identifier: "notestyle",
    type: "multiple",
    label: { en: "Annotation syntax", de: "Syntax der Anmerkung" },
    values: ["auto", "asciidoc", "markdown", "plain"],
    valueLabels: [
      { en: "Detect from text", de: "Aus dem Text erkennen" },
      { en: "AsciiDoc: // TODO:", de: "AsciiDoc: // TODO:" },
      { en: "Markdown: <!-- TODO: -->", de: "Markdown: <!-- TODO: -->" },
      { en: "Plain: [TODO: ]", de: "Klartext: [TODO: ]" },
    ],
    defaultValue: "auto",
    description: {
      en: "Syntax of the to-do markers that Annotate inserts, around a term or on a line of their own.",
      de: "Syntax der Aufgabenmarkierungen, die „Anmerkung“ einfügt, um einen Begriff herum oder in einer eigenen Zeile.",
    },
  },
  {
    identifier: "known",
    type: "string",
    label: { en: "Known abbreviations", de: "Bekannte Abkürzungen" },
    description: {
      en: "Comma-separated abbreviations the readout should not report as undefined.",
      de: "Kommagetrennte Abkürzungen, die der Überblick nicht als undefiniert melden soll.",
    },
  },
  {
    identifier: "language",
    type: "multiple",
    label: { en: "Message language", de: "Sprache der Meldungen" },
    values: ["auto", "en", "de"],
    valueLabels: [
      { en: "Automatic", de: "Automatisch" },
      { en: "English", de: "English" },
      { en: "Deutsch", de: "Deutsch" },
    ],
    defaultValue: "auto",
    description: {
      en: "Language of the messages in the PopClip bar. Findings and annotations are always written in the language of the draft.",
      de: "Sprache der Meldungen in der PopClip-Leiste. Befunde und Anmerkungen erscheinen immer in der Sprache des Entwurfs.",
    },
  },
  {
    identifier: "model",
    type: "string",
    label: { en: "Model", de: "Modell" },
    defaultValue: "claude-haiku-5-5",
    description: {
      en: "Model ID used for findings. A small, fast model keeps the wait short.",
      de: "Modell-ID für die Befunde. Ein kleines, schnelles Modell hält die Wartezeit kurz.",
    },
  },
  {
    identifier: "apikey",
    type: "secret",
    label: { en: "Claude API key", de: "Claude-API-Schlüssel" },
    description: {
      en: "Needed for findings only. The readout works without a key. The selected text is sent to the Claude API when you ask for a finding.",
      de: "Nur für Befunde nötig. Der Überblick funktioniert auch ohne Schlüssel. Der markierte Text wird an die Claude-API gesendet, sobald ein Befund angefordert wird.",
    },
  },
] as const;

type ReMarginOptions = InferOptions<typeof options>;

/** The findings of one review, kept so that Copy checklist needs no second request. */
interface Review {
  /** Focus, kind of text and audience the review was made with. A change means a new review. */
  settings: string;
  findings: string[];
  at: number;
}

// Module state. It lives as long as PopClip keeps the extension loaded. Nothing depends on it:
// every click gives a complete result, and a lost cache only costs one more request.
const reviews = new Map<string, Review>();

function langOf(opts: ReMarginOptions): Lang {
  return languageFrom(opts.language, util);
}

function say(opts: ReMarginOptions, key: MessageKey, vars: Record<string, string | number> = {}): string {
  return t(langOf(opts), key, vars);
}

function lensOf(opts: ReMarginOptions): Lens {
  return LENSES.includes(opts.lens as Lens) ? (opts.lens as Lens) : "general";
}

function modeOf(opts: ReMarginOptions): Mode {
  return MODES.includes(opts.diataxisMode as Mode) ? (opts.diataxisMode as Mode) : "auto";
}

function audienceOf(opts: ReMarginOptions): Audience {
  return AUDIENCES.includes(opts.audience as Audience) ? (opts.audience as Audience) : "user";
}

function knownAbbreviations(opts: ReMarginOptions): string[] {
  return String(opts.known ?? "")
    .split(/[,;\s]+/)
    .filter(Boolean);
}

/** What was checked, for the first line of a result: the focus, and the audience where it counts. */
function focusName(opts: ReMarginOptions): string {
  const lens = lensOf(opts);
  const name = say(opts, `focus_${lens}` as MessageKey);
  const forAudience = lens === "general" || lens === "jargon";
  return forAudience ? `${name} (${say(opts, `audience_${audienceOf(opts)}` as MessageKey)})` : name;
}

/** An error whose message is meant to be shown to the user in the bar. */
function displayError(message: string): Error {
  return Object.assign(new Error(message), { display: true });
}

/**
 * Write a line to PopClip's extension log. It shows in Console.app (Process: PopClip,
 * Category: Extension) when "EnableExtensionDebug" is on. Never gets the key or the text.
 */
function trace(...parts: unknown[]): void {
  try {
    print("[ReMargin]", ...parts);
  } catch {
    // Logging must never break an action.
  }
}

/** The key as typed in the settings, without stray whitespace or quote marks. */
function apiKeyOf(opts: ReMarginOptions): string {
  return String(opts.apikey ?? "")
    .trim()
    .replace(/^["'“”‘’]+|["'“”‘’]+$/g, "")
    .trim();
}

function modelOf(opts: ReMarginOptions): string {
  return String(opts.model ?? "").trim() || "claude-haiku-5-5";
}

/** Ask Claude for the findings of a draft. Every failure becomes a message that names its reason. */
async function fetchFindings(text: string, opts: ReMarginOptions): Promise<string[]> {
  const apiKey = apiKeyOf(opts);
  if (!apiKey) {
    trace("no API key in the settings");
    throw popclip.settingsRequiredError("Claude API key missing");
  }
  const model = modelOf(opts);
  const lens = lensOf(opts);
  const started = Date.now();
  trace("POST", API_URL, "model", model, "focus", lens, "key length", apiKey.length);

  let data: any;
  try {
    const response = await axios.post(
      API_URL,
      {
        model,
        max_tokens: MAX_TOKENS,
        system: buildSystemPrompt(lens, false, modeOf(opts), audienceOf(opts)),
        messages: [{ role: "user", content: buildUserContent(text, null, []) }],
      },
      {
        headers: { "x-api-key": apiKey, "anthropic-version": API_VERSION, "content-type": "application/json" },
        timeout: TIMEOUT_MS,
      },
    );
    data = response.data;
    trace("response", response.status, "in", Date.now() - started, "ms");
  } catch (error: any) {
    const status: number | undefined = error?.response?.status;
    const detail = String(error?.response?.data?.error?.message ?? "");
    trace("failed", status ?? "no status", "after", Date.now() - started, "ms:", String(error?.message ?? ""), detail);
    if (status === 401 || status === 403) {
      const shape = apiKey.startsWith("sk-ant-") ? "" : ` ${say(opts, "keyShape", { length: apiKey.length })}`;
      throw displayError(`${say(opts, "keyRejected", { status, detail })}${shape}`.trim());
    }
    if (status === 404) throw displayError(say(opts, "modelNotFound", { model }));
    if (status === 429) throw displayError(say(opts, "rateLimit"));
    if (status !== undefined && status >= 500) throw displayError(say(opts, "apiBusy"));
    if (status !== undefined) throw displayError(say(opts, "apiError", { provider: "Claude", status, detail }).trim());
    throw displayError(error?.message ? say(opts, "networkError", { message: error.message }) : say(opts, "networkErrorPlain"));
  }

  const blocks: any[] = Array.isArray(data?.content) ? data.content : [];
  const raw = blocks
    .filter((block) => block?.type === "text" && typeof block.text === "string")
    .map((block) => block.text)
    .join("");
  if (!raw.trim()) {
    const reason = String(data?.stop_reason ?? "unknown");
    trace("no text in the reply: stop reason", reason);
    if (reason === "max_tokens") throw displayError(say(opts, "noTextLimit"));
    if (reason === "refusal") throw displayError(say(opts, "noTextRefusal"));
    throw displayError(say(opts, "noText", { reason }));
  }
  let parsed: string[];
  try {
    parsed = parseFindings(raw);
  } catch {
    trace("unreadable reply, length", raw.length);
    // Shown in the bar only, never logged: it can quote the draft.
    throw displayError(say(opts, "unreadable", { reply: replySnippet(raw) }));
  }
  // A finding that quotes words the draft does not contain is wrong at its root.
  const findings = parsed.filter((finding) => quotesMatch(finding, [text])).map(localizePrefix);
  trace("findings", findings.length, "misquoted", parsed.length - findings.length);
  // A jargon finding holds only for its audience, so it says which one.
  if (lens === "jargon") {
    const who = say(opts, `audience_${audienceOf(opts)}` as MessageKey);
    return findings.map((finding) => `${finding} (${who})`);
  }
  return findings;
}

/**
 * The findings for a selection: from the cache if the same text was reviewed with the same
 * settings in the last half hour, otherwise from Claude. Null if the selection is too short;
 * the user has been told then.
 */
async function findingsFor(text: string, opts: ReMarginOptions): Promise<string[] | null> {
  if (keyText(text).length < MIN_DRAFT_CHARS) {
    popclip.showText(say(opts, "selectMore"));
    return null;
  }
  const key = hashText(keyText(text));
  const settings = [lensOf(opts), modeOf(opts), audienceOf(opts), modelOf(opts), langOf(opts)].join("|");
  const cached = reviews.get(key);
  if (cached && cached.settings === settings && Date.now() - cached.at < CACHE_TTL_MS) {
    trace("findings from the cache");
    return cached.findings;
  }
  const findings = await fetchFindings(text, opts);
  reviews.delete(key);
  reviews.set(key, { settings, findings, at: Date.now() });
  while (reviews.size > MAX_CACHED) {
    const oldest = reviews.keys().next().value;
    if (oldest === undefined) break;
    reviews.delete(oldest);
  }
  return findings;
}

type ActionCode = (input: Input, opts: ReMarginOptions, context: Context) => Promise<void> | void;

/** Errors meant for the user are shown in the bar; everything else goes to PopClip. */
function guarded(action: ActionCode): ActionCode {
  return async (input, opts, context) => {
    try {
      await action(input, opts, context);
    } catch (error: any) {
      if (error?.display) popclip.showText(`ReMargin: ${error.message}`);
      else throw error;
    }
  };
}

/** The local readout: sentence lengths and undefined abbreviations. Nothing leaves the Mac. */
const showReadout = guarded((input, opts) => {
  // ReMargin's own notes are not part of the draft.
  popclip.showText(readout(withoutNotes(input.text), knownAbbreviations(opts), langOf(opts)).summary);
});

/**
 * The main button. One click: every finding at once, numbered, worst first, as large type.
 * Nothing to page through, and nothing to lose when the bar closes.
 * With Option held: the local readout.
 */
const review = guarded(async (input, opts, context) => {
  trace("click", input.text.length, "characters, app", context?.appName, "option", popclip.modifiers.option);
  if (popclip.modifiers.option) return showReadout(input, opts, context);
  const findings = await findingsFor(input.text, opts);
  if (findings === null) return;
  if (findings.length === 0) {
    popclip.showText(`${focusName(opts)} · ${say(opts, "nothingToFlag")}`);
    return;
  }
  const total = findings.length;
  // First line: what was checked, so a forgotten setting cannot surprise. Last line: the way
  // to keep the findings, since they are gone once the large type closes.
  const count = total === 1 ? say(opts, "findingsOne") : say(opts, "findingsMany", { n: total });
  const lines = [
    `${focusName(opts)} · ${count}`,
    ...findings.map((finding, i) => `${i + 1}/${total} · ${finding}`),
    say(opts, "checklistHint"),
  ];
  popclip.showText(lines.join("\n"), { style: "large" });
});

/** All findings as a Markdown checklist on the clipboard, ready to paste into a review comment. */
const copyChecklist = guarded(async (input, opts) => {
  const findings = await findingsFor(input.text, opts);
  if (findings === null) return;
  if (findings.length === 0) {
    popclip.showText(say(opts, "nothingToFlag"));
    return;
  }
  await popclip.copyText(findings.map((finding) => `- [ ] ${finding}`).join("\n"), { notify: false });
  popclip.showText(say(opts, "checklistCopied", { n: findings.length }));
});

/**
 * Notes in the text, in one go. Every undefined abbreviation is marked at its first use, and
 * every finding of the review at the phrase it quotes, or on a line at the end when it quotes
 * nothing. Asks the model like a click on ReMargin does, and reuses its answer when the text
 * was reviewed a moment ago. Selections too short to review get the abbreviation notes only.
 * A finding that quotes nothing but a marked abbreviation is not repeated.
 */
const annotate = guarded(async (input, opts, context) => {
  const text = input.text;
  const style = String(opts.notestyle ?? "auto") as NoteStyle;
  const resolved = style === "auto" ? detectNoteStyle(text) : style;
  const terms = undefinedAbbreviations(withoutNotes(text), knownAbbreviations(opts));
  const findings = keyText(text).length >= MIN_DRAFT_CHARS ? await findingsFor(text, opts) : [];
  if (findings === null) return;
  const withTerms =
    terms.length > 0
      ? withInlineNotes(text, terms.map((term) => ({ term, note: t(looksGerman(text) ? "de" : "en", "undefinedNote") })), resolved, firstUse)
      : null;
  const open = findings.filter((finding) => !onlyAbout(finding, terms));
  const withFindings = withFindingNotes(withTerms ?? text, open, resolved);
  const marked = withFindings?.text ?? withTerms;
  if (marked === null) {
    popclip.showText(say(opts, terms.length + findings.length > 0 ? "alreadyAnnotated" : "nothingToFlag"));
    return;
  }
  trace("annotate", terms.length, "abbreviations,", open.length, "findings");
  await deliver(marked, opts, context);
});

/**
 * Put annotated text where the user can use it. Formatted text (Pages, TextEdit, Word, mail): a
 * paste of plain text over the selection gives all of it the style of its first character, so a
 * heading turns the whole paragraph into one. Text that cannot be edited, such as a chat
 * transcript or a web page, cannot take a paste either; the app's Cut command tells (Paste
 * does not: it is off when the clipboard is empty, and on for static text in Chromium and
 * Electron apps). In both cases nothing is replaced and the text goes to the clipboard.
 */
async function deliver(marked: string, opts: ReMarginOptions, context: Context | undefined): Promise<void> {
  if (context?.hasFormatting === true) {
    await popclip.copyText(marked, { notify: false });
    popclip.showText(say(opts, "annotationCopiedFormatted"));
    return;
  }
  const readOnly = typeof context?.canCut === "boolean" ? !context.canCut : context?.canPaste === false;
  if (readOnly) {
    await popclip.copyText(marked, { notify: false });
    popclip.showText(say(opts, "annotationCopied"));
    return;
  }
  await popclip.pasteText(marked);
}

defineExtension<ReMarginOptions>({
  options,
  actions: [
    {
      title: "ReMargin",
      code: review,
      submenu: [
        { title: { en: "Annotate", de: "Anmerkung" }, code: annotate },
        { title: { en: "Copy checklist", de: "Checkliste kopieren" }, code: copyChecklist },
        { title: { en: "Readout", de: "Überblick" }, code: showReadout },
      ],
    },
  ],
});
