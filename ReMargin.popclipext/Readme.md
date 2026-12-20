# ReMargin

Review your own drafts with one click. ReMargin lists the gaps in the text you select. It never rewrites your text.

ReMargin is made for people who write alone. After hours in your own draft you get tunnel vision: you no longer see what a reader is missing. ReMargin is the second pair of eyes when no colleague is around to review.

Version 1.4, requires PopClip 2026.7.1 or newer. Deutsche Fassung: [Readme.de.md](Readme.de.md).

## How it works

1. Select a paragraph of your draft, at least a sentence or two.
2. Click **ReMargin**.

All findings appear at once in large type, numbered, the worst first, for example `1/3 · Step 4 assumes admin rights, never stated.` The first line says what was checked, for example `General (for users) · 3 findings`. The findings are gone once you close the large type, so the last line points to **Copy checklist**. The selected text is sent to the Claude API for this. Clicking again on the same text within half an hour shows the same list without a new request.

Hold Option while clicking to get a local readout instead, for example `▁█▁▁ · 4 sentences · longest 42 words · undefined: RBAC`. Each bar is one sentence. Nothing leaves your Mac for this, and it works without an API key.

Want to click a bar and land on that sentence? Install the companion extension **Sentence Map**.

## Menu

Right-click (or Control-click) the ReMargin button:

| Entry | What it does |
|---|---|
| Annotate | Puts a note in the text for every undefined abbreviation, at its first use (`RBAC[TODO: 🔴 RBAC – abbreviation not defined]`), and for every finding of the review, at the phrase it quotes or, when it quotes nothing, on a line at the end. A finding that only repeats an abbreviation note is left out. It asks the model like a click on ReMargin does, so it needs the API key; a selection too short to review gets the abbreviation notes only. In text that cannot be edited, and in formatted text (TextEdit with rich text, Pages, Word), nothing is replaced and the annotated text goes to the clipboard as plain text, so headings and bold keep their style. Each note starts with a colored dot, so the severity stays visible in plain text: 🔴 for a doubtful claim and an undefined abbreviation, 🟠 for everything else. |
| Copy checklist | Copies all findings as a Markdown checklist (`- [ ] …`), ready to paste into a review comment. |
| Readout | The local readout. Same as Option-click. |

## What ReMargin checks

One setting, **Focus**, decides what counts as a finding:

| Focus | What it reports |
|---|---|
| General (default) | What matters most, whatever its kind: gaps, unclear places, and jargon for your **Audience**. |
| First-time reader | A prerequisite the text never states, a term used before it is defined, a jump between steps, a broken promise, an instruction that lacks a value or condition. |
| Translator | Ambiguous references, sentences with two readings, idioms, noun stacks, inconsistent terms. |
| Diátaxis: mixed kinds of text | A passage that belongs to a different kind of documentation than the rest, for example background in a how-to. The four kinds (tutorial, how-to guide, reference, explanation) come from the [Diátaxis](https://diataxis.fr) framework. Set **Intended kind** if you know what the text is meant to be. |
| Jargon (for the audience) | Words the audience would not understand, each with a plainer word: `„persistieren“ → „speichern“ (for users)`. Set **Audience**. |
| Clarity | Sentences a reader has to read twice, a passive that hides who acts, double negations, vague words. |
| Brevity | Filler words, wordy phrases with a short equivalent, repetitions. A shorter form follows after an arrow. |
| Tone | Mixed forms of address, words that talk down to the reader, marketing language. |
| Terminology | Two terms for the same thing, one term for two things, labels in different spellings. |
| Fact check | Statements that contradict what the model knows, statements that contradict each other, and precise claims to verify, such as versions, figures, dates, and key combinations. Findings start with "Check:" or "Doubtful:", in German "Prüfen:" or "Zweifelhaft:". The model has no web access and its knowledge may be out of date, so treat every finding as a pointer to verify, not as a verdict. |

ReMargin never rewrites your sentences. Grammar and spelling are never findings. ReMargin checks every phrase a finding quotes against your selection, and drops a finding that quotes words your text does not contain.

## Settings

| Setting | Meaning |
|---|---|
| Focus | What ReMargin checks. See the table above. |
| Audience | Experts, Users (default), or General public. Used by the General and Jargon focuses. |
| Intended kind (Diátaxis lens) | Detect from text, Tutorial, How-to guide, Reference, or Explanation. |
| Annotation syntax | Detect from text, AsciiDoc, Markdown, or plain. |
| Known abbreviations | Comma-separated abbreviations the readout and Annotate should not report. |
| Message language | Automatic, English, or Deutsch. Findings are always written in the language of the draft. |
| Model | Model ID for findings. Default: `claude-haiku-5-5`. A larger model such as `claude-sonnet-5-5` is slower and more thorough. |
| Claude API key | Needed for findings. Stored in the keychain. |

## Troubleshooting

- **Key, model, or network problems.** The first click names the reason: key missing or rejected, model not found, rate limit, or no connection to api.anthropic.com.
- **"The model used up its output limit" or "returned no text".** Claude models think before they answer, and the thinking counts toward the output limit. Try again, or select less text.
- **Annotate changes nothing.** The selection cannot be edited, for example a chat transcript or a web page, or it is formatted text (TextEdit, Pages, Word), where a paste would flatten the formatting. ReMargin then puts the annotated text on the clipboard and says so.
- **See what the extension does.** Run `defaults write com.pilotmoon.popclip EnableExtensionDebug -bool YES` in Terminal and restart PopClip. In Console.app, filter for Process `PopClip` and Category `Extension`. ReMargin never logs your key or your text.

## Privacy

- The selected text is sent to the Claude API (Anthropic) only when you click ReMargin or choose **Annotate** or **Copy checklist**.
- The readout runs on your Mac.
- The API key is stored in the keychain. Findings stay in memory for half an hour at most.

## Files

| File | Content |
|---|---|
| `Config.ts` | Settings, actions, the API call. |
| `review.ts` | Prompts, reply parsing, quote check, annotation formatting. |
| `analyze.ts`, `i18n.ts` | Generated copies of the shared code. Edit the originals in `shared/`. |
