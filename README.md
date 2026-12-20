<img width="484" height="699" alt="CleanShot 2026-12-20 at 19 08 16" src="https://github.com/user-attachments/assets/801c1b6e-aca8-44cd-824a-5c01e37aa1a7" />
# ReMargin and Sentence Map

Two PopClip extensions for macOS that help you review your own technical writing. They are made for people who write alone: after hours in your own draft you get tunnel vision and no longer see what a reader is missing.

- **ReMargin** reads the text you select and lists its gaps with one click. It never rewrites your text. It annotates.
- **Sentence Map** shows a graph of your sentence lengths as a row of buttons. Click a bar and that sentence is selected, so you can locate the longest sentence and decide whether it requires revision.

Both ship in English and German. Deutsche Anleitungen: [ReMargin](ReMargin.popclipext/Readme.de.md), [Sentence Map]
(SentenceMap.popclipext/Readme.de.md).

<img width="552" height="781" alt="image" src="https://github.com/user-attachments/assets/06c772f5-161f-455b-9e63-d08b863065b0" />

## What you need

- A Mac with [PopClip](https://www.popclip.app) 2026.7.1 or newer. It was tested with the Setapp edition.
- For ReMargin findings: a Claude API key from the Claude Console. Each user pays for their own use. The local readout and Sentence Map work without a key.
- For Sentence Map: PopClip must have the Accessibility permission in System Settings > Privacy & Security, because it presses arrow keys for you.

## Install

1. Open `ReMargin.popclipextz`. PopClip asks whether to install the extension. Confirm.
2. Optional: open `SentenceMap.popclipextz` the same way.
3. To update, open the new file again.

## Set up the API key

1. Create a key in the Claude Console and copy it. A key starts with `sk-ant-`.
2. In PopClip's preferences, open **Extensions**, select **ReMargin**, and open its settings.
3. Paste the key into **Claude API key**. PopClip stores it in the keychain.

If something is wrong with the key, the model, or the network, the first click on ReMargin says so.

## Use ReMargin

1. Select a paragraph of your own draft, at least a sentence or two.
2. Click **ReMargin**.

All findings appear at once in large type, numbered, the worst first:

```
General (for users) · 3 findings
1/3 · Step 4 assumes admin rights, never stated.
2/3 · "Tenant" appears in step 2 and is never defined.
3/3 · The grace period has no length.
Right-click ReMargin: Copy checklist
```

The first line says what was checked. The findings are gone once you close the large type, so the last line points to **Copy checklist**, which puts them on the clipboard.

The selected text is sent to the Claude API for this. Clicking again on the same text within half an hour shows the same list without a new request.

Hold Option while clicking to get a local readout instead, for example `▁█▁▁ · 4 sentences · longest 42 words · undefined: RBAC`. Each bar is one sentence, and nothing leaves your Mac.

Right-click (or Control-click) the ReMargin button for three more actions:

<img width="552" height="781" alt="image" src="https://github.com/user-attachments/assets/f9c407ad-4847-439f-8459-3f17bb11861c" />

| Entry | What it does |
|---|---|
| Annotate | Puts a note in the text for every undefined abbreviation, at its first use (`RBAC[TODO: 🔴 RBAC – abbreviation not defined]`), and for every finding of the review, at the phrase it quotes or, when it quotes nothing, on a line at the end. A finding that only repeats an abbreviation note is left out. It asks the model like a click on ReMargin does, so it needs the API key; a selection too short to review gets the abbreviation notes only. In text that cannot be edited, and in formatted text (TextEdit with rich text, Pages, Word), nothing is replaced and the annotated text goes to the clipboard as plain text, so headings and bold keep their style. |
| Copy checklist | Copies all findings as a Markdown checklist (`- [ ] …`), ready to paste into a review comment. |
| Readout | The local readout. Same as Option-click. |

### What ReMargin checks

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

<img width="1476" height="1039" alt="image" src="https://github.com/user-attachments/assets/78a024cc-ae33-4715-8515-c11386fe79d5" />


ReMargin never rewrites your sentences. Grammar and spelling are never findings. ReMargin checks every phrase a finding quotes against your selection, and drops a finding that quotes words your text does not contain.

## Use Sentence Map

1. In an editable text field, select a paragraph or a whole draft with at least two sentences.
2. Click **Sentence Map**. The bar turns into one button per sentence, drawn as bars from `▁` (short) to `█` (long): `▁▂▄▁▁█▂`.
3. Click a bar. That sentence is selected.

Sentence Map works only where you can edit text, because arrow keys cannot select static text such as a web page or a chat reply. It appears when the app can cut the selection; what is on the clipboard does not matter. If it still appears on static text in an app, list that app in **Hide in these apps**. Claude is on the list by default.

It needs at least two sentences and at most 8,000 characters. With a single sentence selected there is nothing to jump to, so only ReMargin appears. With more than 20 sentences, a bar stands for a group and selects the longest sentence of that group.

## Settings

### ReMargin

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

### Sentence Map

| Setting | Meaning |
|---|---|
| Move by | **Words** (default) is about five times faster. **Characters** is the most precise and works in every app. **Find** (experimental) uses the app's `⌘F`: the same short time for any sentence, but it replaces the app's last search and needs an app whose `⌘F` searches the text you edit. |
| Key speed | **Normal**, or **Careful** for apps that drop key presses. |
| Send keys to | **System** (default), **The frontmost app**, or **Hardware level**. Change only if nothing gets selected. |
| Show PopClip again afterwards | Shows the bar again for the selected sentence, so you can cut, copy, or run ReMargin on it. |
| Hide in these apps | App names or bundle identifiers, comma-separated, where the button never appears. |
| Message language | Automatic, English, or Deutsch. |

## Troubleshooting

| What you see | What to do |
|---|---|
| `The API key was rejected (401)` | The key is wrong or revoked. Paste it again without quotes or spaces. |
| `Model "..." not found` | Fix the **Model** setting, or reset it to `claude-haiku-5-5`. |
| `The model used up its output limit` or `returned no text` | Claude models think before they answer, and the thinking counts toward the output limit. Try again, or select less text. |
| `Network error` | The Mac cannot reach api.anthropic.com. Check the connection, VPN, or firewall. |
| Annotate changes nothing | The selection cannot be edited, for example a chat transcript or a web page, or it is formatted text (TextEdit, Pages, Word), where a paste would flatten the formatting. ReMargin then puts the annotated text on the clipboard and says so. |
| Sentence Map selects the wrong text | Set **Move by** to **Characters**. If it is still off, set **Key speed** to **Careful**. |
| Sentence Map selects in the paragraph above, in a chat or reading app | The text there is static. Add the app to **Hide in these apps**. |
| Sentence Map does nothing | Set **Send keys to** to **The frontmost app**, then **Hardware level**. Check the Accessibility permission for PopClip. |

To see what an extension does, turn on PopClip's extension debug output. Run this in Terminal, then restart PopClip:

```sh
defaults write com.pilotmoon.popclip EnableExtensionDebug -bool YES
```

The Setapp edition may use a different preference domain, for example `com.pilotmoon.popclip-setapp`. In Console.app, filter for Process `PopClip` and Category `Extension`. ReMargin writes one line per click and per request. It never logs your key or your text.

## Privacy

- The readout and Sentence Map run entirely on your Mac. Sentence Map has no network access.
- ReMargin sends the selected text to the Claude API (Anthropic) only when you click ReMargin or choose **Annotate** or **Copy checklist**.
- The API key is stored in the keychain. Findings stay in memory for half an hour at most and are gone when PopClip quits.

## Project layout

| Path | Content |
|---|---|
| `ReMargin.popclipext/` | The ReMargin extension: `Config.ts`, `review.ts` (prompts, reply parsing, notes), readmes. |
| `SentenceMap.popclipext/` | The Sentence Map extension: `Config.ts`, readmes. |
| `shared/` | Code both extensions use: `analyze.ts` (sentence splitting, sparkline), `i18n.ts` (English and German messages), `select.ts` (key presses for Sentence Map). |
| `tests/` | Unit and flow tests, plus a loader that emulates how PopClip loads a package. |
| `build.sh` | Copies `shared/` into both packages and builds the archives. |

A `.popclipext` folder has to be self-contained, so `analyze.ts`, `i18n.ts`, and `select.ts` inside the packages are generated copies. Edit the files in `shared/`, never the copies.

## Develop

```sh
npm install                              # axios, sucrase, typescript, PopClip types
./build.sh                               # sync the shared files into both packages
node --test tests/*.test.mjs             # all tests
npx tsc --noEmit -p tsconfig.json        # type check
node tests/sucrase-load.cjs ReMargin.popclipext      # load as PopClip does
node tests/sucrase-load.cjs SentenceMap.popclipext
./build.sh zip                           # build ReMargin.popclipextz, SentenceMap.popclipextz, ReMargin-source.zip
```

The tests need Node 22.18 or newer, which strips TypeScript types natively. The flow tests replace PopClip and the Claude API with mocks, so they need no key and no network.

## Versions

| Version | Change |
|---|---|
| ReMargin 1.4 | Renamed from ReMargin, to avoid confusion with other tools of that name. Notes start with a colored dot (🔴 for doubtful claims and undefined abbreviations, 🟠 for the rest). In plain text the bracket sits behind the term and names it again. Notes and the fact-check prefixes follow the language of the draft. The identifier changed, so remove the old ReMargin extension in PopClip. |
| ReMargin 1.3 | **Annotate** now does both: it notes every undefined abbreviation and every finding of the review, each at the phrase it quotes, so the menu stays at three entries. In formatted text (TextEdit, Pages, Word) nothing is replaced any more, the annotated plain text goes to the clipboard, so headings keep their style. |
| ReMargin 1.2 | New default focus **General** (gaps, clarity, jargon). The result names the focus in its first line and points to Copy checklist in its last. |
| ReMargin 1.1 | New focus **Fact check**: points at claims to verify. |
| ReMargin 1.0 | Slimmed down to PopClip's one-click pattern. One click shows all findings at once. The menu has three entries: Annotate, Copy checklist, Readout. Removed: paging, Ignore, the Focus… and More… menus, Compare, Test connection, Start over, the large type setting, and Mistral. The focus is a setting. |
| ReMargin 0.3 to 0.9.1 | Development versions: findings one at a time, Diátaxis and further focuses, quote check, a trial with Mistral as a second provider. |
| Sentence Map 0.7 | Renamed from Sentence Map. The identifier changed, so remove the old Sentence Map extension in PopClip. |
| Sentence Map 0.6 | A bar shows the word count of its sentence when the pointer rests on it. |
| Sentence Map 0.5.1 | Appears whenever the app can cut the selection. Before, it was missing in text fields whenever the clipboard was empty or held something the app cannot paste. |
| Sentence Map 0.5 | **Move by: Find** (experimental) selects a sentence with the app's own Find, in a fixed handful of key presses. |
| Sentence Map 0.4 | **Hide in these apps** (Claude by default), because static text cannot be selected with arrow keys. |
| Sentence Map 0.3 | Word jumps never cross punctuation, so the sentence starts exactly at its first word. |
| Sentence Map 0.2 | Selects by word jumps instead of one key press per character. |

## License

MIT, see [LICENSE](LICENSE).

## Author

ReMargin and Sentence Map are made by Matthias Eckardt, senior technical writer in Munich. More of his tools and writing: [quelltext-klartext.de](https://quelltext-klartext.de/).
