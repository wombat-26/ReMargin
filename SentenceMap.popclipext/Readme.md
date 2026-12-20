# Sentence Map

A companion for ReMargin. It turns the sentence graph into a row of buttons. Click a bar and that sentence is selected.

Version 0.7, requires PopClip 2026.7.1 or newer. Deutsche Fassung: [Readme.de.md](Readme.de.md)

## What it does

1. In an editable text field, select a paragraph or a whole draft.
2. Click **Sentence Map**. The bar turns into a row of buttons, one per sentence, drawn as the same bars ReMargin shows: `▁▂▄▁▁█▂`. The height of a bar is the length of its sentence. Hold the pointer over a bar to see the word count of its sentence, for a group of sentences the count of the longest one.
3. Click a bar. The selection jumps to that sentence and covers exactly that sentence.

The tall bars are the long sentences, so the usual use is: find the `█`, click it, rewrite the sentence.

## Why a separate extension

PopClip shows the readout of ReMargin as text in the bar. That text has no clickable positions, so a click on a bar cannot be told apart from a click on the rest of the line. Sentence Map solves this with one button per bar instead.

## How it selects

The sentence is selected the way you would do it with the keyboard. Sentence Map presses the arrow keys for you:

1. `←` puts the caret at the start of your selection.
2. `⌥→` jumps from word to word until the caret is at the start of the sentence.
3. `⇧⌥→` extends the selection word by word to the end of the sentence.

For a sentence in the second half of the text it works from the end instead, with `→`, `⌥←` and `⇧⌥←`, so it never walks further than half the text.

Jumping by word needs about a fifth of the key presses of moving by character, so the caret crosses a long text in a fraction of a second instead of visibly crawling.

Apps disagree about what a word jump does. Some skip punctuation, some stop at every comma, and hyphens, apostrophes, numbers, abbreviations like `e.g.`, URLs, and markup are handled in yet other ways. So Sentence Map jumps only over plain words and the spaces between them. Every comma, period, quotation mark, and anything else is walked one character at a time. The first and the last word of the selection are always walked by character too, because the selection may have cut them in half.

### Find (experimental)

With **Move by** set to **Find**, Sentence Map uses the app's own Find instead of walking:

1. `←` puts the caret at the start of your selection.
2. `⌘F` opens the app's find field, and the sentence is pasted into it. Your clipboard is restored afterwards.
3. `Return` selects the match, `Esc` closes the find field.

That is the same handful of key presses for any sentence, near or far. There is no limit of 1,500 key presses. The catch: it replaces the app's last search, and it works only in apps whose `⌘F` opens a find field for the text you are editing (TextEdit, Pages, Xcode, VS Code, most editors). If a sentence spans a line break, appears twice in your selection, or is longer than 400 characters, Sentence Map falls back to word jumps for that click. If the same sentence appears again further down the document, Find may select that copy. If the app's search treats the text as a regular expression, sentences with characters such as `(`, `?`, or `*` are not found.

## Limits

- It works only where you can edit text. Arrow keys cannot select static text, such as a web page or a chat reply. Sentence Map appears only when the app's Cut command is available for the selection, which is the case for editable text. The clipboard does not matter. If the button still appears on static text in some app, and the keys then move the selection somewhere useless, list the app in **Hide in these apps**. Claude is on the list by default.
- It needs at least two sentences and at most 8,000 characters. With a single sentence selected there is nothing to jump to, so the button does not appear. ReMargin still does.
- With more than 20 sentences, a bar stands for a group of sentences. A click selects the longest sentence of the group, which is the one that sets the height of the bar. The other sentences of the group are not reachable from the graph.
- If the sentence is too far from the start and the end (more than about 1,500 key presses), Sentence Map says so and does nothing. Moving by word rarely gets there. Select a shorter passage.
- The key presses move over one visible character at a time. If an app shows the text differently from what PopClip reads (some web editors treat line breaks differently, for instance), the selection can be off by a few characters near line breaks. Choose **Careful** or move by **Characters** in the settings, or select a single paragraph.

## Settings

| Setting | Meaning |
|---|---|
| Move by | **Words** (default) jumps over whole plain words and is about five times faster. **Characters** presses the arrow key once per character and works in every app. **Find** (experimental) uses the app's `⌘F` and takes the same short time for any sentence. |
| Key speed | **Normal**, or **Careful** for apps that drop key presses. |
| Send keys to | **System** (default), **The frontmost app**, or **Hardware level**. Change this only if nothing gets selected in an app. |
| Show PopClip again afterwards | Shows the PopClip bar again for the selected sentence, so you can cut, copy, or run ReMargin on it. |
| Hide in these apps | Comma-separated app names or bundle identifiers where the button should never appear. Default: Claude. |
| Message language | Automatic, English, or Deutsch. |

## If it does not select the right text

| What you see | What to try |
|---|---|
| Nothing happens | Set **Send keys to** to **The frontmost app**, then to **Hardware level**. Check that PopClip has the Accessibility permission in System Settings. |
| Find opens a search but selects nothing, or selects another place | The app's `⌘F` does not search the text you are editing, or the sentence appears more than once. Set **Move by** back to **Words**. |
| The selection starts or ends in the wrong place | Set **Move by** to **Characters**. If that is right but still off, set **Key speed** to **Careful**. |
| The selection lands in the wrong place in a chat or reading app | The text there is static and cannot be selected with the keys. Add the app to **Hide in these apps**. |
| The selection is shifted by a whole line | The app counts line breaks differently. Select a single paragraph. |

## Languages

Sentence Map ships in English and German. Menu entries and settings follow the macOS language. Messages in the bar follow the first preferred macOS language, and the setting **Message language** overrides this. The sentence splitting knows common German abbreviations such as `z. B.` and `bzw.`.

## Privacy

Sentence Map works entirely on your Mac. It has no network access and sends nothing anywhere.

## Reading the bars

The bars are the same as in ReMargin, from `▁` (up to 5 words) to `█` (more than 40 words). The full table is in the ReMargin readme. ReMargin shows up to 40 bars in its readout, Sentence Map shows up to 20, because every bar is a button.

## Files

| File | Content |
|---|---|
| `Config.ts` | Extension definition, settings, the buttons, the key presses. |
| `analyze.ts` | Sentence splitting with positions, grouping into bars. Shared with ReMargin. |
| `select.ts` | Plans the key presses for a sentence. |
| `i18n.ts` | English and German messages, language selection. Shared with ReMargin. |
