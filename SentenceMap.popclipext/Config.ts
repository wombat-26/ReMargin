// #popclip
// name: Sentence Map
// identifier: io.github.wombat-26.popclip.sentencemap
// description: { en: "Click a bar of the sentence graph to select that sentence.", de: "Auf einen Balken der Satzgrafik klicken, um diesen Satz zu markieren." }
// keywords: sentence graph select jump long sentence length satz markieren springen balken map
// icon: symbol:chart.bar.xaxis
// popclipVersion: 5992
// entitlements: [dynamic]

import { bar, groupSentences, sentenceSpans } from "./analyze.ts";
import { languageFrom, plural, t } from "./i18n.ts";
import type { Lang, MessageKey } from "./i18n.ts";
import { selectionKeys, withPauses } from "./select.ts";

/** Most bars, and so most buttons. With more sentences a bar stands for the longest one of its group. */
const MAX_BARS = 20;
/** Longer selections get no button: walking to a sentence takes too many key presses. */
const MAX_CHARS = 8000;
const MAX_KEYS = 1500;
const MIN_SENTENCES = 2;
const LEAD_MS = 50;
const SETTLE_MS = 120;
/** Longer sentences are not typed into a find field. */
const MAX_FIND_CHARS = 400;
/** Waits for the find field to open and for the app to select the match. */
const FIND_OPEN_MS = 250;
const FIND_SETTLE_MS = 150;
const FIND_STEP_MS = 80;

const PACE = {
  normal: { burst: 100, pause: 10 },
  careful: { burst: 25, pause: 40 },
} as const;

const options = [
  {
    identifier: "method",
    type: "multiple",
    label: { en: "Move by", de: "Bewegen nach" },
    values: ["words", "characters", "find"],
    valueLabels: [
      { en: "Words (fast)", de: "Wörtern (schnell)" },
      { en: "Characters (precise)", de: "Zeichen (präzise)" },
      { en: "Find (fastest, experimental)", de: "Suchen (am schnellsten, experimentell)" },
    ],
    defaultValue: "words",
    description: {
      en: "Words jump over whole plain words and need about a fifth of the key presses. Characters press the arrow key once per character and work in every app. Find uses the app's own Find (⌘F) and takes the same short time for any sentence. It replaces the app's last search, and works only in apps whose ⌘F searches the text you are editing.",
      de: "Wörter überspringt ganze einfache Wörter und braucht etwa ein Fünftel der Tastendrücke. Zeichen drückt die Pfeiltaste einmal pro Zeichen und funktioniert in jeder App. Suchen nutzt die Suche der App (⌘F) und braucht für jeden Satz gleich wenig Zeit. Es ersetzt den letzten Suchbegriff der App und funktioniert nur in Apps, deren ⌘F im bearbeiteten Text sucht.",
    },
  },
  {
    identifier: "pace",
    type: "multiple",
    label: { en: "Key speed", de: "Tastentempo" },
    values: ["normal", "careful"],
    valueLabels: [
      { en: "Normal", de: "Normal" },
      { en: "Careful (slower)", de: "Vorsichtig (langsamer)" },
    ],
    defaultValue: "normal",
    description: {
      en: "How fast the arrow keys are pressed. Choose Careful if the wrong text gets selected.",
      de: "Wie schnell die Pfeiltasten gedrückt werden. „Vorsichtig“ wählen, wenn der falsche Text markiert wird.",
    },
  },
  {
    identifier: "target",
    type: "multiple",
    label: { en: "Send keys to", de: "Tasten senden an" },
    values: ["session", "app", "hid"],
    valueLabels: [
      { en: "System (default)", de: "System (Standard)" },
      { en: "The frontmost app", de: "Die vorderste App" },
      { en: "Hardware level", de: "Hardware-Ebene" },
    ],
    defaultValue: "session",
    description: {
      en: "Where the arrow key presses are posted. Change this only if nothing gets selected in an app.",
      de: "Wohin die Pfeiltasten gesendet werden. Nur ändern, wenn in einer App nichts markiert wird.",
    },
  },
  {
    identifier: "reappear",
    type: "boolean",
    label: { en: "Show PopClip again afterwards", de: "PopClip danach erneut anzeigen" },
    defaultValue: false,
    description: {
      en: "Shows the PopClip bar again for the selected sentence, so you can cut, copy, or run ReMargin on it.",
      de: "Zeigt die PopClip-Leiste für den markierten Satz erneut an, damit man ihn ausschneiden, kopieren oder mit ReMargin prüfen kann.",
    },
  },
  {
    identifier: "hideIn",
    type: "string",
    label: { en: "Hide in these apps", de: "In diesen Apps ausblenden" },
    defaultValue: "com.anthropic.claudefordesktop, Claude",
    description: {
      en: "Comma-separated app names or bundle identifiers. Arrow keys cannot select static text, so Sentence Map appears only where the app can cut the selection. If it still appears on static text in an app, list that app here.",
      de: "Kommagetrennte App-Namen oder Bundle-Kennungen. Pfeiltasten können statischen Text nicht markieren, deshalb erscheint Sentence Map nur, wo die App die Auswahl ausschneiden kann. Erscheint es in einer App trotzdem bei statischem Text, die App hier eintragen.",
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
      en: "Language of the messages in the PopClip bar.",
      de: "Sprache der Meldungen in der PopClip-Leiste.",
    },
  },
] as const;

type MapOptions = InferOptions<typeof options>;

/** True if the current app is on the user's list, by app name or bundle identifier. */
function hiddenIn(opts: MapOptions, context: Context): boolean {
  const names = String(opts.hideIn ?? "")
    .split(/[,;\n]+/)
    .map((name) => name.trim().toLowerCase())
    .filter(Boolean);
  const app = String(context.appName ?? "").toLowerCase();
  const id = String(context.appIdentifier ?? "").toLowerCase();
  return names.some((name) => name === app || name === id);
}

function langOf(opts: MapOptions): Lang {
  return languageFrom(opts.language, util);
}

function say(opts: MapOptions, key: MessageKey, vars: Record<string, string | number> = {}): string {
  return t(langOf(opts), key, vars);
}

function show(opts: MapOptions, key: MessageKey, vars: Record<string, string | number> = {}): void {
  popclip.showText(`Sentence Map: ${say(opts, key, vars)}`);
}

/**
 * The sentence, if the app's Find can select it without doubt: on one line, not too long,
 * and only once in the selection. Otherwise null, and the arrow keys do the work.
 */
function findable(text: string, start: number, end: number): string | null {
  const sentence = text.slice(start, end);
  if (sentence.trim().length < 2 || sentence.length > MAX_FIND_CHARS || /[\r\n\u2028\u2029]/.test(sentence)) return null;
  // Find starts at the caret, which goes to the start of the selection first. An earlier copy
  // of the sentence would be found instead, a later one could be the next match.
  if (text.indexOf(sentence) !== start || text.indexOf(sentence, start + 1) !== -1) return null;
  return sentence;
}

/**
 * Select the sentence with the app's Find: caret to the start of the selection, ⌘F, paste the
 * sentence into the find field, Return to select the match, Escape to close the find field.
 * The clipboard is restored after the paste.
 */
async function selectByFind(sentence: string, where: "session" | "app" | "hid", trailingMs: number): Promise<void> {
  await popclip.pressKeys([`wait ${LEAD_MS}`, "left", `wait ${FIND_STEP_MS / 2}`, "command f", `wait ${FIND_OPEN_MS}`], {
    target: where,
  });
  await popclip.pasteText(sentence, { restore: true });
  const close = [`wait ${FIND_SETTLE_MS}`, "return", `wait ${FIND_STEP_MS}`, "escape"];
  if (trailingMs > 0) close.push(`wait ${trailingMs}`);
  await popclip.pressKeys(close, { target: where });
}

/** Select the sentence behind one bar of the graph. */
function jumpTo(bucket: number) {
  // A population function returns actions typed with the plain Options, hence the cast.
  return async (input: Input, rawOptions: Options, context?: Context): Promise<void> => {
    const opts = rawOptions as unknown as MapOptions;
    // Recompute from the selection instead of trusting what the menu was built from.
    const sentences = sentenceSpans(input.text);
    const group = groupSentences(sentences, MAX_BARS)[bucket];
    if (!group) {
      show(opts, "mapChanged");
      return;
    }
    // A bar shows the longest sentence of its group, so that is the one it selects.
    const target = sentences[group.peak];
    const reappear = opts.reappear === true;
    const where = opts.target === "app" || opts.target === "hid" ? opts.target : "session";
    const keys = selectionKeys(input.text, target.start, target.end, opts.method === "characters" ? "characters" : "words");
    if (keys.length === 0) return;

    // Find: a fixed handful of key presses, however far away the sentence is. It pastes the
    // sentence into the find field, so it needs the app's Paste command; without it, walk.
    const canFind = opts.method === "find" && context?.canPaste !== false;
    const sentence = canFind ? findable(input.text, target.start, target.end) : null;
    if (sentence !== null) {
      try {
        await selectByFind(sentence, where, reappear ? SETTLE_MS : 0);
      } catch (error: any) {
        show(opts, "mapFailed", { message: String(error?.message ?? error) });
        return;
      }
      if (reappear && typeof popclip.appear === "function") popclip.appear();
      return;
    }

    if (keys.length > MAX_KEYS) {
      show(opts, "mapTooFar");
      return;
    }

    const pace = PACE[opts.pace === "careful" ? "careful" : "normal"];
    const sequence = withPauses(keys, pace.burst, pace.pause, LEAD_MS, reappear ? SETTLE_MS : 0);
    try {
      await popclip.pressKeys(sequence, { target: where });
    } catch (error: any) {
      show(opts, "mapFailed", { message: String(error?.message ?? error) });
      return;
    }
    if (reappear && typeof popclip.appear === "function") popclip.appear();
  };
}

/**
 * True if the selection can be edited, so the arrow keys can move and extend it.
 * The app's Cut command is the signal: it is on only for selected text that can be edited.
 * Paste is no good for this: it is off whenever the clipboard holds nothing the app can
 * paste, even in a text field, and on in Chromium and Electron apps even for static text.
 * Without the Cut flag (older PopClip), Paste is the fallback.
 */
function editable(context: Context): boolean {
  return typeof context.canCut === "boolean" ? context.canCut : context.canPaste === true;
}

/**
 * One folder button, labeled with the extension's icon, that opens a row of bars.
 * Hidden where the arrow keys cannot select text (the selection is not editable), in the apps
 * the user listed, and where there is no graph to show (fewer than two sentences, or far
 * too much text).
 */
function population(input: Input, opts: MapOptions, context: Context): Action[] {
  if (!editable(context) || hiddenIn(opts, context) || input.text.length > MAX_CHARS) return [];
  const sentences = sentenceSpans(input.text);
  if (sentences.length < MIN_SENTENCES) return [];
  const groups = groupSentences(sentences, MAX_BARS);
  const lang = langOf(opts);
  return [
    {
      title: "Sentence Map",
      icon: "symbol:chart.bar.xaxis",
      // The bar is the icon, so PopClip shows the title as a tooltip: the word count of the
      // longest sentence of the group, which is also the sentence the click selects.
      submenu: groups.map((group, bucket) => ({
        title: plural(lang, "word", group.words),
        icon: bar(group.words),
        code: jumpTo(bucket),
      })),
    },
  ];
}

defineExtension<MapOptions>({ options, actions: population });
