# ReMargin

Eigene Entwürfe mit einem Klick prüfen. ReMargin listet die Lücken im markierten Text auf. Es formuliert nie um.

ReMargin ist für Einzelkämpfer gedacht. Wer stundenlang am eigenen Entwurf sitzt, bekommt einen Tunnelblick und sieht nicht mehr, was dem Leser fehlt. ReMargin ist das zweite Paar Augen, wenn kein Kollege zum Gegenlesen da ist.

Version 1.4, benötigt PopClip 2026.7.1 oder neuer. English version: [Readme.md](Readme.md).
<img width="559" height="781" alt="image" src="https://github.com/user-attachments/assets/bfb3eefa-e84a-4fc6-a60d-937e43ec2731" />



## So funktioniert es

1. Einen Absatz des Entwurfs markieren, mindestens ein oder zwei Sätze.
2. Auf **ReMargin** klicken.

Alle Befunde erscheinen auf einmal in großer Schrift, nummeriert, der schwerste zuerst, zum Beispiel `1/3 · Schritt 4 setzt Administratorrechte voraus, nennt sie aber nicht.` Die erste Zeile nennt, was geprüft wurde, zum Beispiel `Allgemein (für Anwender) · 3 Befunde`. Die Befunde sind weg, sobald die große Schrift geschlossen wird, deshalb verweist die letzte Zeile auf **Checkliste kopieren**. Dafür wird der markierte Text an die Claude-API gesendet. Ein erneuter Klick auf denselben Text innerhalb einer halben Stunde zeigt dieselbe Liste ohne neue Anfrage.

Mit gedrückter Wahltaste (⌥) erscheint stattdessen der lokale Überblick, zum Beispiel `▁█▁▁ · 4 Sätze · längster Satz: 42 Wörter · undefiniert: RBAC`. Jeder Balken steht für einen Satz. Dabei verlässt nichts den Mac, und es funktioniert ohne API-Schlüssel.

Ein Balken soll sich anklicken lassen und den Satz markieren? Dafür gibt es die Begleit-Erweiterung **Sentence Map**.

## Menü

Rechtsklick (oder Control-Klick) auf die ReMargin-Schaltfläche:

| Eintrag | Funktion |
|---|---|
| Anmerkung | Setzt eine Anmerkung in den Text für jede undefinierte Abkürzung an ihrer ersten Verwendung (`RBAC[TODO: 🔴 RBAC – Abkürzung nicht definiert]`) und für jeden Befund der Prüfung, an der Stelle, die er zitiert, oder, wenn er nichts zitiert, in einer Zeile am Ende. Ein Befund, der nur eine Abkürzungs-Anmerkung wiederholt, entfällt. Sie fragt das Modell wie ein Klick auf ReMargin und braucht deshalb den API-Schlüssel; eine Auswahl, die zu kurz zur Prüfung ist, bekommt nur die Abkürzungs-Anmerkungen. In nicht bearbeitbarem Text und in formatiertem Text (TextEdit mit Rich Text, Pages, Word) wird nichts ersetzt, der Text mit den Anmerkungen liegt dann als Klartext in der Zwischenablage, damit Überschriften und Fettdruck ihre Formatierung behalten. Jede Anmerkung beginnt mit einem farbigen Punkt, damit der Schweregrad auch im Klartext sichtbar bleibt: 🔴 für eine zweifelhafte Aussage und eine undefinierte Abkürzung, 🟠 für alles andere. |
| Checkliste kopieren | Kopiert alle Befunde als Markdown-Checkliste (`- [ ] …`), fertig zum Einfügen in einen Review-Kommentar. |
| Überblick | Der lokale Überblick. Wie ein Klick mit Wahltaste. |

## Was ReMargin prüft

Eine Einstellung, **Fokus**, legt fest, was als Befund gilt:

| Fokus | Was gemeldet wird |
|---|---|
| Allgemein (Standard) | Das Wichtigste, gleich welcher Art: Lücken, unklare Stellen und Jargon für deine **Zielgruppe**. |
| Leser ohne Vorwissen | Eine Voraussetzung, die der Text nie nennt, ein Begriff vor seiner Definition, ein Sprung zwischen Schritten, ein gebrochenes Versprechen, eine Anweisung ohne Wert oder Bedingung. |
| Übersetzer | Mehrdeutige Bezüge, Sätze mit zwei Lesarten, Redewendungen, Substantivketten, uneinheitliche Begriffe. |
| Diátaxis: vermischte Textarten | Eine Passage, die zu einer anderen Art von Dokumentation gehört als der Rest, zum Beispiel Hintergrund in einer Anleitung. Die vier Arten (Tutorial, Anleitung, Referenz, Erklärung) stammen aus dem [Diátaxis](https://diataxis.fr)-Rahmenwerk. **Beabsichtigte Textart** setzen, wenn bekannt. |
| Jargon (nach Zielgruppe) | Wörter, die das Publikum nicht versteht, jeweils mit einem einfacheren Wort: `„persistieren“ → „speichern“ (für Anwender)`. **Zielgruppe** einstellen. |
| Klarheit | Sätze, die man zweimal lesen muss, Passiv ohne Handelnden, doppelte Verneinung, vage Wörter. |
| Kürze | Füllwörter, umständliche Wendungen mit kurzer Entsprechung, Wiederholungen. Die kürzere Form steht nach einem Pfeil. |
| Ton | Gemischte Anrede, Wörter, die von oben herab klingen, Werbesprache. |
| Terminologie | Zwei Begriffe für dasselbe, ein Begriff für zweierlei, Beschriftungen in verschiedenen Schreibweisen. |
| Fakten prüfen | Aussagen, die dem Wissen des Modells widersprechen, Aussagen, die einander widersprechen, und genaue Angaben zum Nachprüfen, etwa Versionen, Zahlen, Daten und Tastenkombinationen. Befunde beginnen mit „Prüfen:“ oder „Zweifelhaft:“. Das Modell hat keinen Webzugriff, und sein Wissen kann veraltet sein. Jeder Befund ist deshalb ein Hinweis zum Nachprüfen, kein Urteil. |

Checkliste in Zwischenablage:
<img width="1150" height="430" alt="image" src="https://github.com/user-attachments/assets/ad7061bf-070d-4deb-8902-7e60334e62f9" />
Anmerkung in Zwischenablage:
<img width="1476" height="1039" alt="image" src="https://github.com/user-attachments/assets/b30e4378-1dfa-4957-a2d1-f47ccadd7369" />

ReMargin formuliert deine Sätze nie um. Grammatik und Rechtschreibung sind nie Befunde. ReMargin prüft jede Formulierung, die ein Befund zitiert, gegen die Auswahl und verwirft Befunde, die Wörter zitieren, die so nicht im Text stehen.

## Einstellungen

| Einstellung | Bedeutung |
|---|---|
| Fokus | Was ReMargin prüft. Siehe Tabelle oben. |
| Zielgruppe | Fachpublikum, Anwender (Standard) oder Allgemein. Gilt für die Fokusse Allgemein und Jargon. |
| Beabsichtigte Textart (Diátaxis) | Aus dem Text erkennen, Tutorial, Anleitung (How-to), Referenz oder Erklärung. |
| Syntax der Anmerkung | Aus dem Text erkennen, AsciiDoc, Markdown oder Klartext. |
| Bekannte Abkürzungen | Kommagetrennte Abkürzungen, die Überblick und Anmerkung nicht melden sollen. |
| Sprache der Meldungen | Automatisch, English oder Deutsch. Befunde stehen immer in der Sprache des Entwurfs. |
| Modell | Modell-ID für die Befunde. Standard: `claude-haiku-5-5`. Ein größeres Modell wie `claude-sonnet-5-5` ist langsamer und gründlicher. |
| Claude-API-Schlüssel | Für Befunde nötig. Wird im Schlüsselbund gespeichert. |

## Probleme lösen

- **Probleme mit Schlüssel, Modell oder Netz.** Der erste Klick nennt den Grund: Schlüssel fehlt oder wird abgelehnt, Modell nicht gefunden, Anfragelimit oder keine Verbindung zu api.anthropic.com.
- **„Ausgabelimit aufgebraucht“ oder „keinen Text geliefert“.** Claude-Modelle denken vor der Antwort, und das Denken zählt zum Ausgabelimit. Noch einmal versuchen oder weniger Text markieren.
- **Anmerkung ändert nichts.** Die Auswahl ist nicht bearbeitbar, etwa ein Chatverlauf oder eine Webseite, oder sie ist formatierter Text (TextEdit, Pages, Word), in dem ein Einfügen die Formatierung einebnen würde. ReMargin legt den Text mit Anmerkung dann in die Zwischenablage und meldet das.
- **Sehen, was die Erweiterung tut.** Im Terminal `defaults write com.pilotmoon.popclip EnableExtensionDebug -bool YES` ausführen und PopClip neu starten. In der Konsole nach Prozess `PopClip` und Kategorie `Extension` filtern. Schlüssel und Text werden nie protokolliert.

## Datenschutz

- Der markierte Text wird nur an die Claude-API (Anthropic) gesendet, wenn auf ReMargin geklickt oder **Anmerkung** oder **Checkliste kopieren** gewählt wird.
- Der Überblick läuft auf dem Mac.
- Der API-Schlüssel liegt im Schlüsselbund. Befunde bleiben höchstens eine halbe Stunde im Speicher.

## Dateien

| Datei | Inhalt |
|---|---|
| `Config.ts` | Einstellungen, Aktionen, der API-Aufruf. |
| `review.ts` | Prompts, Auswertung der Antwort, Zitatprüfung, Formatierung der Anmerkungen. |
| `analyze.ts`, `i18n.ts` | Erzeugte Kopien des gemeinsamen Codes. Die Originale liegen in `shared/`. |

## Autor

ReMargin und Sentence Map stammen von Matthias Eckardt, Senior Technical Writer in München. Mehr von seinen Werkzeugen und Texten: [quelltext-klartext.de](https://quelltext-klartext.de/de/).
