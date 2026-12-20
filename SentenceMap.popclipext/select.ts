// Generated copy of shared/select.ts. Edit the original and run build.sh.
// Plans the key presses that select a part of the current selection.
// Pure functions, no PopClip globals.

export type Key =
  | "left"
  | "right"
  | "shift left"
  | "shift right"
  | "option left"
  | "option right"
  | "shift option left"
  | "shift option right";

/** Words: jump over whole words where that is safe. Characters: one key press per character. */
export type Method = "words" | "characters";

/**
 * The offsets at which the caret can stand: the edges of user-perceived characters.
 * One arrow-key press moves from one of these to the next. An emoji, a letter with a
 * combining accent and a CRLF line break each count as one character.
 */
export function graphemeBoundaries(text: string): number[] {
  const bounds = [0];
  if (typeof Intl !== "undefined" && typeof Intl.Segmenter === "function") {
    for (const part of new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(text)) {
      bounds.push(part.index + part.segment.length);
    }
    return bounds;
  }
  // Fallback: code points, joined with combining marks, variation selectors, joiners and CRLF.
  let offset = 0;
  let joinNext = false;
  let afterCR = false;
  for (const char of text) {
    const joins = /^[\p{M}\u200d\ufe0f]$/u.test(char) || joinNext || (char === "\n" && afterCR);
    offset += char.length;
    if (joins && bounds.length > 1) bounds[bounds.length - 1] = offset;
    else bounds.push(offset);
    joinNext = char === "\u200d";
    afterCR = char === "\r";
  }
  return bounds;
}

/** How many caret steps the text between two offsets takes. */
export function countSteps(text: string, from: number, to: number): number {
  return graphemeBoundaries(text).filter((bound) => bound > from && bound <= to).length;
}

function nextBoundary(bounds: number[], p: number): number {
  let lo = 0;
  let hi = bounds.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (bounds[mid] > p) hi = mid;
    else lo = mid + 1;
  }
  return bounds[lo] ?? p + 1;
}

function prevBoundary(bounds: number[], p: number): number {
  let lo = 0;
  let hi = bounds.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (bounds[mid] < p) lo = mid + 1;
    else hi = mid;
  }
  return bounds[lo - 1] ?? p - 1;
}

function snapDown(bounds: number[], p: number): number {
  return bounds.includes(p) ? p : prevBoundary(bounds, p);
}

function snapUp(bounds: number[], p: number): number {
  return bounds.includes(p) ? p : nextBoundary(bounds, p);
}

// ---- word jumps -------------------------------------------------------------------------------
//
// Option+Right moves the caret to the end of the next word, Option+Left to the start of the
// previous one. Apps agree on that for plain words separated by spaces. They disagree about
// everything else: some skip punctuation, some stop at it (a comma is a stop of its own),
// and hyphens, apostrophes, numbers, "e.g.", URLs and markup are handled in yet other ways.
//
// So Sentence Map jumps only where no app can disagree: over a plain word and the spaces next
// to it. Every other character is walked one key press at a time. A jump never crosses
// punctuation, not even the comma after a word.
//
// A "simple" token is a run of text between spaces that consists of one word of Latin letters,
// with optional opening marks before it and closing marks after it: (word  „word“  word.
// A token that touches the start or the end of the text is never simple, because the
// selection may have cut a word in half there. A word with a capital inside (iPhone, BrandMaker)
// is not simple either, because some apps stop inside it.

interface Token {
  start: number;
  end: number;
  bodyStart: number;
  bodyEnd: number;
  simple: boolean;
}

const SIMPLE_TOKEN = /^(["“„«»(]*)(\p{Script=Latin}[\p{Script=Latin}\p{M}]*)([,.;:!?)"”“»«…]*)$/u;

function tokenize(text: string): Token[] {
  const tokens: Token[] = [];
  for (const match of text.matchAll(/[^ ]+/g)) {
    const start = match.index ?? 0;
    const end = start + match[0].length;
    const parts = SIMPLE_TOKEN.exec(match[0]);
    const simple = parts !== null && start > 0 && end < text.length && !/\p{Ll}\p{Lu}/u.test(parts[2]);
    const bodyStart = parts ? start + parts[1].length : start;
    const bodyEnd = parts ? bodyStart + parts[2].length : end;
    tokens.push({ start, end, bodyStart, bodyEnd, simple });
  }
  return tokens;
}

/** Index of the first token that ends after p, or tokens.length. */
function firstEndingAfter(tokens: Token[], p: number): number {
  let lo = 0;
  let hi = tokens.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (tokens[mid].end > p) hi = mid;
    else lo = mid + 1;
  }
  return lo;
}

/** Index of the last token that starts before p, or -1. */
function lastStartingBefore(tokens: Token[], p: number): number {
  let lo = 0;
  let hi = tokens.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (tokens[mid].start < p) lo = mid + 1;
    else hi = mid;
  }
  return lo - 1;
}

/** Where Option+Right takes the caret from p, or null if that is not certain. */
function hopRight(tokens: Token[], p: number): number | null {
  const token = tokens[firstEndingAfter(tokens, p)];
  if (!token || !token.simple) return null;
  // Inside the word, or at its start: the jump ends at the end of the word.
  if (p >= token.bodyStart && p < token.bodyEnd) return token.bodyEnd;
  // In the spaces before the word: the jump crosses nothing but spaces, unless an opening mark is in the way.
  if (p < token.start && token.start === token.bodyStart) return token.bodyEnd;
  return null;
}

/** Where Option+Left takes the caret from p, or null if that is not certain. */
function hopLeft(tokens: Token[], p: number): number | null {
  const token = tokens[lastStartingBefore(tokens, p)];
  if (!token || !token.simple) return null;
  // Inside the word, or at its end: the jump ends at the start of the word.
  if (p > token.bodyStart && p <= token.bodyEnd) return token.bodyStart;
  // In the spaces after the word: the jump crosses nothing but spaces, unless a closing mark is in the way.
  if (p > token.end && token.end === token.bodyEnd) return token.bodyStart;
  return null;
}

// ---- planning ---------------------------------------------------------------------------------

interface Plan {
  tokens: Token[];
  bounds: number[];
}

/** Move the caret (or, with shift, the end of the selection) right from `from` to `to`. */
function advance(plan: Plan, from: number, to: number, shift: boolean): Key[] {
  const keys: Key[] = [];
  let p = from;
  while (p < to) {
    const hop = hopRight(plan.tokens, p);
    if (hop !== null && hop <= to) {
      keys.push(shift ? "shift option right" : "option right");
      p = hop;
    } else {
      keys.push(shift ? "shift right" : "right");
      p = nextBoundary(plan.bounds, p);
    }
  }
  return keys;
}

/** Move the caret (or, with shift, the end of the selection) left from `from` to `to`. */
function retreat(plan: Plan, from: number, to: number, shift: boolean): Key[] {
  const keys: Key[] = [];
  let p = from;
  while (p > to) {
    const hop = hopLeft(plan.tokens, p);
    if (hop !== null && hop >= to) {
      keys.push(shift ? "shift option left" : "option left");
      p = hop;
    } else {
      keys.push(shift ? "shift left" : "left");
      p = prevBoundary(plan.bounds, p);
    }
  }
  return keys;
}

/**
 * The key presses that turn a selection of the whole text into a selection of the
 * range [start, end). The route with fewer presses wins: from the start of the text,
 * or backwards from its end. An empty list means there is nothing to do.
 */
export function selectionKeys(text: string, start: number, end: number, method: Method = "words"): Key[] {
  const bounds = graphemeBoundaries(text);
  const from = snapDown(bounds, Math.max(0, start));
  const to = snapUp(bounds, Math.min(text.length, end));
  if (to <= from || (from <= 0 && to >= text.length)) return [];

  const plan: Plan = { tokens: method === "words" ? tokenize(text) : [], bounds };
  // Forward: collapse to the start, walk to the range, extend over it.
  const forward: Key[] = ["left", ...advance(plan, 0, from, false), ...advance(plan, from, to, true)];
  // Backward: collapse to the end, walk back to the end of the range, extend back over it.
  const backward: Key[] = ["right", ...retreat(plan, text.length, to, false), ...retreat(plan, to, from, true)];
  return backward.length < forward.length ? backward : forward;
}

/**
 * The key presses as one PopClip key sequence, with a short wait before the first press
 * and a wait after every `burst` presses, so that an app that is slow to take events keeps up.
 * `trailingMs` adds a last wait, for a caller that needs the app to settle.
 */
export function withPauses(
  keys: readonly string[],
  burst: number,
  pauseMs: number,
  leadMs = 0,
  trailingMs = 0,
): string[] {
  const sequence: string[] = [];
  if (leadMs > 0) sequence.push(`wait ${leadMs}`);
  keys.forEach((key, i) => {
    if (i > 0 && i % burst === 0) sequence.push(`wait ${pauseMs}`);
    sequence.push(key);
  });
  if (trailingMs > 0) sequence.push(`wait ${trailingMs}`);
  return sequence;
}
