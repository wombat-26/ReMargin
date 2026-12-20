// Generated copy of shared/i18n.ts. Edit the original and run build.sh.
// Messages shown in the PopClip bar, in English and German.
// Pure functions, no PopClip globals. Menu titles and settings labels are localized
// in Config.ts through PopClip's own { en, de } strings.

export type Lang = "en" | "de";

const EN = {
  noProse: "No prose in this selection.",
  sentence_one: "{n} sentence",
  sentence_other: "{n} sentences",
  word_one: "{n} word",
  word_other: "{n} words",
  longest: "longest {words}",
  undefinedList: "undefined: {list}",
  selectMore: "Select at least a sentence or two.",
  nothingToFlag: "Nothing to flag.",
  findingsOne: "1 finding",
  findingsMany: "{n} findings",
  checklistHint: "Right-click ReMargin: Copy checklist",
  focus_general: "General",
  focus_reader: "First-time reader",
  focus_translator: "Translator",
  focus_diataxis: "Diátaxis",
  focus_jargon: "Jargon",
  focus_clarity: "Clarity",
  focus_brevity: "Brevity",
  focus_tone: "Tone",
  focus_terminology: "Terminology",
  focus_facts: "Fact check",
  checklistCopied: "{n} findings copied as a Markdown checklist.",
  audience_expert: "for experts",
  audience_user: "for users",
  audience_general: "for a general audience",
  noFurther: "No further findings. {n} shown.",
  dismissedNothing: "Dismissed. Nothing further to flag.",
  dismissedEnd: "Dismissed. No further findings.",
  noCurrentDismiss: "No current finding to dismiss.",
  noCurrentNote: "Nothing to annotate. Click ReMargin first.",
  noUndefined: "No undefined abbreviations to annotate.",
  undefinedNote: "abbreviation not defined",
  annotationCopied: "This text cannot be edited here. The text with the annotation is on the clipboard.",
  alreadyAnnotated: "All findings are already noted in the text.",
  annotationCopiedFormatted: "Your formatting stays as it is. The text with the annotations is on the clipboard as plain text.",
  copyFirst: "Copy the source text first, then select your draft.",
  cleared: "Cleared. Click ReMargin for a fresh pass.",
  modelNotFound: 'Model "{model}" not found. Check ReMargin\'s settings.',
  rateLimit: "Rate limit reached. Try again in a moment.",
  apiBusy: "The Claude API is busy. Try again.",
  apiError: "{provider} API error {status}. {detail}",
  networkError: "Network error: {message}",
  networkErrorPlain: "Network error.",
  noText: "The model returned no text (stop reason: {reason}).",
  noTextLimit: "The model used up its output limit before it wrote anything. Try again.",
  noTextRefusal: "The model declined to review this text.",
  unreadable: "Unreadable reply from the model: {reply}",
  mapTooFar: "That sentence is too far away to reach. Select a shorter passage.",
  mapChanged: "The selection has changed. Select the text again.",
  mapFailed: "Could not press the keys: {message}",
  noKey: "No {provider} API key is set. Paste it into ReMargin's settings.",
  keyRejected: "The API key was rejected ({status}). {detail}",
  keyShape: "A key starts with sk-ant-. Yours has {length} characters and starts differently.",
  connectionOk: "Connection OK. {model} answered in {ms} ms.",
} as const;

export type MessageKey = keyof typeof EN;

const DE: Record<MessageKey, string> = {
  noProse: "Kein Fließtext in der Auswahl.",
  sentence_one: "{n} Satz",
  sentence_other: "{n} Sätze",
  word_one: "{n} Wort",
  word_other: "{n} Wörter",
  longest: "längster Satz: {words}",
  undefinedList: "undefiniert: {list}",
  selectMore: "Mindestens ein oder zwei Sätze markieren.",
  nothingToFlag: "Nichts zu beanstanden.",
  findingsOne: "1 Befund",
  findingsMany: "{n} Befunde",
  checklistHint: "Rechtsklick auf ReMargin: Checkliste kopieren",
  focus_general: "Allgemein",
  focus_reader: "Leser ohne Vorwissen",
  focus_translator: "Übersetzer",
  focus_diataxis: "Diátaxis",
  focus_jargon: "Jargon",
  focus_clarity: "Klarheit",
  focus_brevity: "Kürze",
  focus_tone: "Ton",
  focus_terminology: "Terminologie",
  focus_facts: "Fakten prüfen",
  checklistCopied: "{n} Befunde als Markdown-Checkliste kopiert.",
  audience_expert: "für Fachpublikum",
  audience_user: "für Anwender",
  audience_general: "für alle",
  noFurther: "Keine weiteren Befunde. {n} angezeigt.",
  dismissedNothing: "Ignoriert. Sonst nichts zu beanstanden.",
  dismissedEnd: "Ignoriert. Keine weiteren Befunde.",
  noCurrentDismiss: "Kein aktueller Befund zum Ignorieren.",
  noCurrentNote: "Nichts anzumerken. Zuerst auf ReMargin klicken.",
  noUndefined: "Keine undefinierten Abkürzungen anzumerken.",
  undefinedNote: "Abkürzung nicht definiert",
  annotationCopied: "Dieser Text ist hier nicht bearbeitbar. Der Text mit Anmerkung liegt in der Zwischenablage.",
  alreadyAnnotated: "Alle Befunde stehen schon als Anmerkung im Text.",
  annotationCopiedFormatted: "Deine Formatierung bleibt unverändert. Der Text mit den Anmerkungen liegt als Klartext in der Zwischenablage.",
  copyFirst: "Zuerst den Quelltext kopieren, dann den Entwurf markieren.",
  cleared: "Zurückgesetzt. ReMargin erneut anklicken für einen neuen Durchgang.",
  modelNotFound: "Modell „{model}“ nicht gefunden. Einstellungen von ReMargin prüfen.",
  rateLimit: "Ratenlimit erreicht. Gleich noch einmal versuchen.",
  apiBusy: "Die Claude-API ist ausgelastet. Erneut versuchen.",
  apiError: "{provider}-API-Fehler {status}. {detail}",
  networkError: "Netzwerkfehler: {message}",
  networkErrorPlain: "Netzwerkfehler.",
  noText: "Das Modell hat keinen Text geliefert (Stoppgrund: {reason}).",
  noTextLimit: "Das Modell hat sein Ausgabelimit aufgebraucht, bevor es etwas geschrieben hat. Erneut versuchen.",
  noTextRefusal: "Das Modell hat die Prüfung dieses Textes abgelehnt.",
  unreadable: "Die Antwort des Modells war nicht lesbar: {reply}",
  mapTooFar: "Dieser Satz ist zu weit entfernt. Eine kürzere Passage markieren.",
  mapChanged: "Die Auswahl hat sich geändert. Text erneut markieren.",
  mapFailed: "Tastendrücke fehlgeschlagen: {message}",
  noKey: "Kein {provider}-API-Schlüssel gesetzt. In den Einstellungen von ReMargin eintragen.",
  keyRejected: "Der API-Schlüssel wurde abgelehnt ({status}). {detail}",
  keyShape: "Ein Schlüssel beginnt mit sk-ant-. Ihrer hat {length} Zeichen und beginnt anders.",
  connectionOk: "Verbindung in Ordnung. {model} hat in {ms} ms geantwortet.",
};

export const CATALOG: Record<Lang, Record<MessageKey, string>> = { en: EN, de: DE };

/** A message with its {placeholders} filled in. */
export function t(lang: Lang, key: MessageKey, vars: Record<string, string | number> = {}): string {
  return CATALOG[lang][key].replace(/\{(\w+)\}/g, (_match, name: string) => String(vars[name] ?? ""));
}

/** "1 sentence", "4 sentences", "1 Satz", "4 Sätze". */
export function plural(lang: Lang, kind: "sentence" | "word", n: number): string {
  const key = (n === 1 ? `${kind}_one` : `${kind}_other`) as MessageKey;
  return t(lang, key, { n });
}

/**
 * Pick the language of the messages.
 * An explicit setting wins. Otherwise the first preferred system language decides,
 * and the locale's language code is the fallback when there is none.
 */
export function resolveLanguage(setting: unknown, preferred: readonly string[] = [], localeCode = ""): Lang {
  if (setting === "de" || setting === "en") return setting;
  const first = preferred[0] ?? localeCode;
  return /^de(?![a-z])/i.test(first) ? "de" : "en";
}

/** The parts of PopClip's `util` that tell which language the user prefers. */
export interface LanguageEnv {
  getPreferredSpellingLanguages?: () => string[];
  localeInfo?: { languageCode?: string };
}

/** The language of the messages: the setting if it names one, otherwise what macOS prefers. */
export function languageFrom(setting: unknown, env: LanguageEnv): Lang {
  let preferred: string[] = [];
  let locale = "";
  try {
    // Added in PopClip 2026.8. Older versions fall back to the locale below.
    if (typeof env.getPreferredSpellingLanguages === "function") {
      preferred = env.getPreferredSpellingLanguages();
    }
  } catch {
    preferred = [];
  }
  try {
    locale = env.localeInfo?.languageCode ?? "";
  } catch {
    locale = "";
  }
  return resolveLanguage(setting, preferred, locale);
}
