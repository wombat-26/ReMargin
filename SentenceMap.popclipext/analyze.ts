// Generated copy of shared/analyze.ts. Edit the original and run build.sh.
// Local text analysis for ReMargin. Pure functions, no PopClip globals, no network.

import { plural, t } from "./i18n.ts";
import type { Lang } from "./i18n.ts";

export interface Readout {
  /** Word count per sentence, in reading order. */
  lengths: number[];
  /** One bar per sentence (downsampled when there are many). */
  sparkline: string;
  /** Abbreviations that appear without a definition, in order of first use. */
  undefinedAbbreviations: string[];
  /** The one-line summary shown in the PopClip bar. */
  summary: string;
}

/** A range of the original text, from `start` up to but not including `end` (UTF-16 offsets). */
export interface Span {
  start: number;
  end: number;
}

/** A sentence in the original text and its length in words. */
export interface Sentence extends Span {
  words: number;
}

/** A run of consecutive sentences that is shown as one bar. */
export interface SentenceGroup extends Span {
  /** Words in the longest sentence of the group. */
  words: number;
  /** Index of the first and the last sentence of the group. */
  first: number;
  last: number;
  /** Index of the longest sentence of the group (the first one if several tie). It sets the bar. */
  peak: number;
}

const BARS = ["▁", "▂", "▃", "▄", "▅", "▆", "▇", "█"];
// A sentence of n words gets the bar whose index is the number of thresholds <= n.
// Fixed scale, so a 48-word sentence is always the tallest bar.
const THRESHOLDS = [6, 11, 16, 21, 26, 31, 41];
const MAX_BARS = 40;

// Abbreviations that end with a period but do not end a sentence (lower case, no final period).
const NON_TERMINAL = new Set([
  "e.g", "i.e", "vs", "cf", "approx", "fig", "sec", "vol", "ed", "eds", "al",
  "dr", "mr", "mrs", "ms", "prof", "inc", "ltd", "st", "jr", "sr",
  "z.b", "d.h", "u.a", "o.ä", "u.ä", "bzw", "ca", "ggf", "evtl", "inkl", "exkl",
  "zzgl", "nr", "abb", "kap", "abs", "vgl", "sog", "bspw", "i.d.r", "z.t", "u.u",
  "v.a", "tel", "str",
]);

// All-caps tokens that need no definition for a general technical audience.
const KNOWN = new Set([
  "API", "URL", "URI", "HTTP", "HTTPS", "HTML", "CSS", "JSON", "XML", "YAML", "PDF", "CSV",
  "ZIP", "PNG", "JPG", "JPEG", "GIF", "SVG", "ID", "UI", "UX", "OK", "USB", "CPU", "GPU",
  "RAM", "SSD", "SQL", "REST", "FAQ", "TODO", "FIXME", "IT", "AI", "KI", "EU", "US", "USA",
  "UK", "PC", "OS", "IP", "DNS", "TCP", "UDP", "SSH", "SSL", "TLS", "FTP", "VPN", "WLAN",
  "LAN", "WIFI", "PIN", "SMS", "GPS", "TV", "CD", "DVD", "CEO", "HR", "PR", "AM", "PM",
  "UTC", "CET", "CEST", "GMT", "ISO", "DIN", "ASCII", "UTF", "IDE", "CLI", "GUI", "SDK",
  "CI", "QA", "KB", "MB", "GB", "TB", "AG", "NOTE", "TIP", "WARNING", "IMPORTANT",
  "CAUTION", "README", "GET", "POST", "PUT", "PATCH", "DELETE", "NULL", "TRUE", "FALSE",
  "AND", "OR", "NOT",
]);

const ROMAN = /^(?=[IVXLCDM]+$)M{0,3}(CM|CD|D?C{0,3})(XC|XL|L?X{0,3})(IX|IV|V?I{0,3})$/;

/** Blank out HTML comments without moving anything: every position in the text stays valid. */
export function maskComments(text: string): string {
  return text.replace(/<!--[\s\S]*?-->/g, (comment) => comment.replace(/[^\n]/g, " "));
}

/**
 * Find the prose units of a text as ranges of the original text. A unit is a paragraph,
 * a list item, or a table cell. Headings, block titles, code blocks, comments and
 * attribute lines are left out.
 */
export function proseSpans(text: string): Span[] {
  return proseSpansOf(maskComments(text));
}

function proseSpansOf(masked: string): Span[] {
  const spans: Span[] = [];
  let current: Span | null = null;
  let fence: string | null = null;
  let offset = 0;

  const flush = () => {
    if (current) spans.push(current);
    current = null;
  };
  const extend = (start: number, end: number) => {
    if (current) current.end = end;
    else current = { start, end };
  };

  for (const raw of masked.split("\n")) {
    const lineStart = offset;
    offset += raw.length + 1;
    const line = raw.trimEnd();
    const trimmed = line.trim();
    const contentStart = lineStart + (line.length - line.trimStart().length);
    const contentEnd = contentStart + trimmed.length;

    // Fenced or delimited code and literal blocks: ``` ~~~ ---- ....
    const fenceMatch = trimmed.match(/^(`{3,}|~{3,}|-{4,}|\.{4,})/);
    if (fence) {
      if (fenceMatch && trimmed.startsWith(fence)) fence = null;
      continue;
    }
    if (fenceMatch) {
      flush();
      fence = fenceMatch[1];
      continue;
    }

    if (trimmed === "" || trimmed === "+") {
      flush();
      continue;
    }

    const skip =
      /^\/\//.test(trimmed) || // line comment, including ReMargin's own TODO notes
      /^(=+|#+)\s/.test(trimmed) || // heading
      /^\.[^\s.]/.test(trimmed) || // AsciiDoc block title
      /^\[[^\]]*\]$/.test(trimmed) || // block attribute line
      /^:[\w-]+!?:/.test(trimmed) || // attribute entry
      /^[a-z]+::\S/.test(trimmed) || // block macro such as image:: or include::
      /^[|!,]={3,}$/.test(trimmed) || // table delimiter
      /^\|?[\s:|-]+\|[\s:|-]*$/.test(trimmed) || // Markdown table separator
      /^([-*_=~'])\1{2,}$/.test(trimmed); // rule or other delimiter
    if (skip) {
      flush();
      continue;
    }

    const item = trimmed.match(/^(?:[*\-+•]+|\d+[.)]|\.+|[a-zA-Z][.)]|>+)\s+(.*)$/);
    if (item) {
      flush();
      const body = item[1];
      const box = body.match(/^\[[ xX*]\]\s+/)?.[0].length ?? 0; // task-list box
      extend(contentStart + (trimmed.length - body.length) + box, contentEnd);
      continue;
    }

    if (trimmed.startsWith("|")) {
      flush();
      let position = 0;
      for (const cell of trimmed.split("|")) {
        const lead = cell.length - cell.trimStart().length;
        const body = cell.trim();
        if (body) {
          const start = contentStart + position + lead;
          spans.push({ start, end: start + body.length });
        }
        position += cell.length + 1;
      }
      continue;
    }

    extend(contentStart, contentEnd);
  }
  flush();

  return spans.filter((span) => /[\p{L}\p{N}]/u.test(cleanInline(masked.slice(span.start, span.end))));
}

/** The prose units of a text with inline markup reduced to the words a reader sees. */
export function proseUnits(text: string): string[] {
  const masked = maskComments(text);
  return proseSpansOf(masked).map((span) => cleanInline(masked.slice(span.start, span.end)));
}

/** Reduce inline markup to the words a reader sees. */
export function cleanInline(text: string): string {
  return (
    text
      // Inline code and literal passthroughs count as one word.
      .replace(/`[^`]*`/g, "code")
      .replace(/\+{1,3}[^+\s][^+]*\+{1,3}/g, "code")
      // AsciiDoc macros with link text: xref:file.adoc[Text], link:url[Text], https://x[Text]
      .replace(/\b(?:xref|link|mailto):[^\s[\]]+\[([^\]]*)\]/g, (_m, label) => label || "link")
      .replace(/<<[^,>]+,\s*([^>]+)>>/g, "$1")
      .replace(/<<[^>]+>>/g, "link")
      .replace(/https?:\/\/[^\s[\]]+\[([^\]]*)\]/g, (_m, label) => label || "link")
      // Other inline macros: kbd:[Ctrl+C], btn:[OK], image:x.png[Alt], footnote:[...]
      .replace(/\b[a-z]+:[^\s[\]]*\[([^\]]*)\]/g, "$1")
      // Markdown images and links
      .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
      .replace(/https?:\/\/\S+/g, "link")
      // Attribute references and HTML tags
      .replace(/\{([\w-]+)\}/g, "$1")
      .replace(/<\/?[a-zA-Z][^>]*>/g, " ")
      // Emphasis markers
      .replace(/(\*\*|__|\*|_|#|~~|\^|~)(?=\S)/g, "")
      .replace(/(?<=\S)(\*\*|__|\*|_|#|~~)/g, "")
      .replace(/\s+/g, " ")
      .trim()
  );
}

/** Split one prose unit into sentences, as ranges of the unit. Surrounding whitespace is left out. */
export function splitSentenceSpans(unit: string): Span[] {
  const spans: Span[] = [];
  const terminator = /([.!?…]+)(["'”’»)\]*_`~]*)(\s+|$)/g;
  let start = 0;
  let match: RegExpExecArray | null;

  const push = (from: number, to: number) => {
    const piece = unit.slice(from, to);
    const body = piece.trim();
    if (body) {
      const lead = piece.length - piece.trimStart().length;
      spans.push({ start: from + lead, end: from + lead + body.length });
    }
  };

  while ((match = terminator.exec(unit)) !== null) {
    const end = match.index + match[1].length + match[2].length;
    const rest = unit.slice(terminator.lastIndex);
    if (rest.length > 0) {
      // The next sentence has to start with a capital, a digit or an opening mark.
      if (!/^["'“‘«(\[*_`~]*[\p{Lu}\p{N}]/u.test(rest)) continue;
      if (match[1] === ".") {
        const before = unit.slice(start, match.index);
        const token = (before.match(/(\S+)$/)?.[1] ?? "").replace(/^[("'“‘«\[*_`~]+/, "");
        const bare = token.toLowerCase();
        if (NON_TERMINAL.has(bare)) continue; // e.g. / z.B. / Nr.
        if (/^\p{L}$/u.test(token)) continue; // single letter: initials, "z. B."
        if (/^\d+$/.test(token)) continue; // ordinal or enumerator: "am 3. Mai"
      }
    }
    push(start, end);
    start = terminator.lastIndex;
  }
  push(start, unit.length);
  return spans;
}

/** Split one prose unit into sentences. */
export function splitSentences(unit: string): string[] {
  return splitSentenceSpans(unit)
    .map((span) => unit.slice(span.start, span.end))
    .filter((sentence) => countWords(sentence) > 0);
}

/** The sentences of a text with their positions in the original text and their length in words. */
export function sentenceSpans(text: string): Sentence[] {
  const masked = maskComments(text);
  const sentences: Sentence[] = [];
  for (const unit of proseSpansOf(masked)) {
    const raw = masked.slice(unit.start, unit.end);
    for (const span of splitSentenceSpans(raw)) {
      const words = countWords(cleanInline(raw.slice(span.start, span.end)));
      if (words > 0) sentences.push({ start: unit.start + span.start, end: unit.start + span.end, words });
    }
  }
  return sentences;
}

export function countWords(text: string): number {
  return text.split(/\s+/).filter((token) => /[\p{L}\p{N}]/u.test(token)).length;
}

export function bar(words: number): string {
  let index = 0;
  for (const threshold of THRESHOLDS) {
    if (words >= threshold) index++;
  }
  return BARS[index];
}

/** Index ranges [from, to) that group n items into at most `max` buckets, in order. */
export function bucketRanges(n: number, max = MAX_BARS): Array<[number, number]> {
  const ranges: Array<[number, number]> = [];
  if (n <= max) {
    for (let i = 0; i < n; i++) ranges.push([i, i + 1]);
    return ranges;
  }
  for (let i = 0; i < max; i++) {
    const from = Math.floor((i * n) / max);
    const to = Math.max(from + 1, Math.floor(((i + 1) * n) / max));
    ranges.push([from, to]);
  }
  return ranges;
}

/** One bar per sentence. With too many sentences, a bar stands for the longest sentence of its bucket. */
export function sparkline(lengths: number[]): string {
  return bucketRanges(lengths.length)
    .map(([from, to]) => bar(Math.max(...lengths.slice(from, to))))
    .join("");
}

/** The sentences grouped the same way as the sparkline: one group per bar. */
export function groupSentences(sentences: Sentence[], max = MAX_BARS): SentenceGroup[] {
  return bucketRanges(sentences.length, max).map(([from, to]) => {
    let peak = from;
    for (let i = from + 1; i < to; i++) if (sentences[i].words > sentences[peak].words) peak = i;
    return {
      start: sentences[from].start,
      end: sentences[to - 1].end,
      words: sentences[peak].words,
      first: from,
      last: to - 1,
      peak,
    };
  });
}

/**
 * All-caps abbreviations that are used without a definition in the text.
 * @param extraKnown Abbreviations the user has declared as known.
 */
export function undefinedAbbreviations(text: string, extraKnown: string[] = []): string[] {
  const known = new Set([...KNOWN, ...extraKnown.map((entry) => entry.trim().toUpperCase())]);
  const prose = proseSource(text);
  const found: string[] = [];
  const seen = new Set<string>();
  const pattern = /(?<![\p{L}\p{N}_-])([A-ZÄÖÜ][A-ZÄÖÜ0-9]{1,5})(s)?(?![\p{L}\p{N}_-])/gu;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(prose)) !== null) {
    const abbr = match[1];
    // Only the first use decides: a term defined there is defined for the rest of the text.
    if (seen.has(abbr) || known.has(abbr)) continue;
    if (ROMAN.test(abbr)) continue;
    if (!/[A-ZÄÖÜ]{2}/.test(abbr)) continue;
    if (inShoutedLine(prose, match.index)) continue;
    seen.add(abbr);
    if (isDefined(prose, abbr, match.index + match[0].length)) continue;
    found.push(abbr);
  }
  return found;
}

/**
 * Where a term is first used in the prose of a text, as an offset into the original text,
 * or -1. Code, comments, headings and attribute lines do not count, as for
 * undefinedAbbreviations. A plural "s" right after the term is allowed.
 */
export function firstUse(text: string, term: string): number {
  if (!term) return -1;
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const pattern = new RegExp(`(?<![\\p{L}\\p{N}_-])${escaped}s?(?![\\p{L}\\p{N}_-])`, "u");
  for (const span of proseSpans(text)) {
    // Inline code keeps its length, so offsets stay valid.
    const slice = text.slice(span.start, span.end).replace(/`[^`\n]*`/g, (code) => " ".repeat(code.length));
    const match = pattern.exec(slice);
    if (match) return span.start + match.index;
  }
  return -1;
}

/** The text with code, comments and headings removed, line structure kept. */
function proseSource(text: string): string {
  const out: string[] = [];
  let fence: string | null = null;
  for (const raw of text.replace(/\r\n?/g, "\n").replace(/<!--[\s\S]*?-->/g, "").split("\n")) {
    const trimmed = raw.trim();
    const fenceMatch = trimmed.match(/^(`{3,}|~{3,}|-{4,}|\.{4,})/);
    if (fence) {
      if (fenceMatch && trimmed.startsWith(fence)) fence = null;
      continue;
    }
    if (fenceMatch) {
      fence = fenceMatch[1];
      continue;
    }
    if (/^\/\//.test(trimmed) || /^\[[^\]]*\]$/.test(trimmed) || /^:[\w-]+!?:/.test(trimmed)) continue;
    out.push(
      raw
        .replace(/`[^`]*`/g, " ")
        .replace(/https?:\/\/\S+/g, " ")
        .replace(/\{[\w-]+\}/g, " "),
    );
  }
  return out.join("\n");
}

function inShoutedLine(prose: string, index: number): boolean {
  const from = prose.lastIndexOf("\n", index - 1) + 1;
  const to = prose.indexOf("\n", index);
  const line = prose.slice(from, to === -1 ? undefined : to);
  const letters = line.match(/\p{L}/gu) ?? [];
  const upper = line.match(/\p{Lu}/gu) ?? [];
  return countWords(line) >= 2 && letters.length > 0 && upper.length / letters.length > 0.8;
}

function isDefined(prose: string, abbr: string, afterIndex: number): boolean {
  const escaped = abbr.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  // "single sign-on (SSO)" anywhere in the text
  if (new RegExp(`\\(\\s*${escaped}s?\\s*[),;:]`).test(prose)) return true;
  // "SSO (single sign-on)", "SSO stands for", "SSO: ..." right after the first use
  const after = prose.slice(afterIndex, afterIndex + 40);
  return /^\s*(\(|=|:\s|[,–-]?\s*(short for|stands for|means|steht für|kurz für|bedeutet)\b)/i.test(after);
}

/** The full local readout for a selection. */
export function readout(text: string, extraKnown: string[] = [], lang: Lang = "en"): Readout {
  const lengths = sentenceSpans(text).map((sentence) => sentence.words);
  const abbreviations = undefinedAbbreviations(text, extraKnown);
  const spark = sparkline(lengths);

  if (lengths.length === 0) {
    return { lengths, sparkline: "", undefinedAbbreviations: abbreviations, summary: t(lang, "noProse") };
  }
  const parts: string[] = [spark];
  if (lengths.length === 1) {
    parts.push(plural(lang, "sentence", 1), plural(lang, "word", lengths[0]));
  } else {
    parts.push(
      plural(lang, "sentence", lengths.length),
      t(lang, "longest", { words: plural(lang, "word", Math.max(...lengths)) }),
    );
  }
  if (abbreviations.length > 0) {
    const shown = abbreviations.slice(0, 3).join(", ");
    const more = abbreviations.length > 3 ? ` +${abbreviations.length - 3}` : "";
    parts.push(t(lang, "undefinedList", { list: shown + more }));
  }
  return { lengths, sparkline: spark, undefinedAbbreviations: abbreviations, summary: parts.join(" · ") };
}
