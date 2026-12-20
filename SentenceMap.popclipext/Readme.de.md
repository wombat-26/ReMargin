# Sentence Map

Eine Ergänzung zu ReMargin. Sie macht aus der Satzgrafik eine Reihe von Schaltflächen. Ein Klick auf einen Balken markiert diesen Satz.

Version 0.7, benötigt PopClip 2026.7.1 oder neuer. English version: [Readme.md](Readme.md)

## Was Sentence Map macht

1. In einem bearbeitbaren Textfeld einen Absatz oder einen ganzen Entwurf markieren.
2. Auf **Sentence Map** klicken. Die Leiste zeigt eine Reihe von Schaltflächen, eine pro Satz, gezeichnet als dieselben Balken wie in ReMargin: `▁▂▄▁▁█▂`. Die Höhe eines Balkens entspricht der Länge seines Satzes. Mit dem Mauszeiger über einem Balken erscheint die Wortzahl seines Satzes, bei einer Gruppe von Sätzen die des längsten.
3. Auf einen Balken klicken. Die Auswahl springt zu diesem Satz und umfasst genau diesen Satz.

Die hohen Balken sind die langen Sätze. Der übliche Ablauf: das `█` finden, anklicken, den Satz überarbeiten.

## Warum eine eigene Erweiterung

PopClip zeigt den Überblick von ReMargin als Text in der Leiste. Dieser Text hat keine anklickbaren Positionen, ein Klick auf einen Balken ist also nicht von einem Klick auf den Rest der Zeile zu unterscheiden. Sentence Map löst das mit einer Schaltfläche pro Balken.

## Wie die Auswahl funktioniert

Der Satz wird so markiert, wie man es mit der Tastatur täte. Sentence Map drückt dafür die Pfeiltasten:

1. `←` setzt den Cursor an den Anfang der Auswahl.
2. `⌥→` springt von Wort zu Wort, bis der Cursor am Anfang des Satzes steht.
3. `⇧⌥→` erweitert die Auswahl wortweise bis zum Ende des Satzes.

Liegt der Satz in der zweiten Hälfte des Textes, geht Sentence Map vom Ende aus, mit `→`, `⌥←` und `⇧⌥←`. Es läuft also nie weiter als den halben Text.

Wortsprünge brauchen etwa ein Fünftel der Tastendrücke einer zeichenweisen Bewegung. Der Cursor durchquert einen langen Text deshalb in einem Bruchteil einer Sekunde, statt sichtbar zu kriechen.

Apps sind sich uneins, was ein Wortsprung tut. Manche überspringen Satzzeichen, manche halten an jedem Komma an, und bei Bindestrichen, Apostrophen, Zahlen, Abkürzungen wie `z. B.` ohne Leerzeichen, URLs und Auszeichnungen verhält sich jede App anders. Deshalb springt Sentence Map nur über einfache Wörter und die Leerzeichen dazwischen. Jedes Komma, jeder Punkt, jedes Anführungszeichen und alles Übrige wird Zeichen für Zeichen durchlaufen. Auch das erste und das letzte Wort der Auswahl werden zeichenweise durchlaufen, weil die Auswahl sie halbiert haben könnte.

### Suchen (experimentell)

Mit **Bewegen nach** auf **Suchen** nutzt Sentence Map die Suche der App, statt Schritt für Schritt zu gehen:

1. `←` setzt den Cursor an den Anfang der Auswahl.
2. `⌘F` öffnet das Suchfeld der App, und der Satz wird hineinkopiert. Die Zwischenablage wird danach wiederhergestellt.
3. `Return` markiert den Treffer, `Esc` schließt das Suchfeld.

Das sind für jeden Satz, ob nah oder fern, dieselben wenigen Tastendrücke. Die Grenze von 1.500 Tastendrücken entfällt. Der Haken: Es ersetzt den letzten Suchbegriff der App und funktioniert nur in Apps, deren `⌘F` ein Suchfeld für den bearbeiteten Text öffnet (TextEdit, Pages, Xcode, VS Code, die meisten Editoren). Geht ein Satz über einen Zeilenumbruch, kommt er zweimal in der Auswahl vor oder ist er länger als 400 Zeichen, nimmt Sentence Map für diesen Klick Wortsprünge. Steht derselbe Satz weiter unten im Dokument noch einmal, kann die Suche diese Kopie markieren. Behandelt die Suche der App den Text als regulären Ausdruck, werden Sätze mit Zeichen wie `(`, `?` oder `*` nicht gefunden.

## Grenzen

- Es funktioniert nur dort, wo sich Text bearbeiten lässt. Pfeiltasten können statischen Text, etwa eine Webseite oder die Antwort in einem Chat, nicht markieren. Sentence Map erscheint nur, wenn die App für die Auswahl „Ausschneiden“ anbietet, und das ist bei bearbeitbarem Text der Fall. Die Zwischenablage spielt keine Rolle. Erscheint die Schaltfläche in einer App trotzdem bei statischem Text und die Tasten verschieben die Auswahl an eine unbrauchbare Stelle, die App unter **In diesen Apps ausblenden** eintragen. Claude steht standardmäßig in der Liste.
- Es braucht mindestens zwei Sätze und höchstens 8.000 Zeichen. Ist nur ein Satz markiert, gibt es kein Ziel zum Springen, deshalb erscheint die Schaltfläche nicht. ReMargin erscheint trotzdem.
- Bei mehr als 20 Sätzen steht ein Balken für eine Gruppe von Sätzen. Ein Klick markiert den längsten Satz der Gruppe, denn er bestimmt die Höhe des Balkens. Die übrigen Sätze der Gruppe sind über die Grafik nicht erreichbar.
- Liegt der Satz zu weit vom Anfang und vom Ende entfernt (mehr als etwa 1.500 Tastendrücke), meldet Sentence Map das und tut nichts. Mit Wortsprüngen kommt das selten vor. Dann eine kürzere Passage markieren.
- Die Tastendrücke laufen Zeichen für Zeichen. Zeigt eine App den Text anders, als PopClip ihn liest (manche Web-Editoren behandeln Zeilenumbrüche anders), kann die Auswahl in der Nähe von Zeilenumbrüchen um einige Zeichen danebenliegen. Dann in den Einstellungen **Zeichen** oder **Vorsichtig** wählen oder nur einen Absatz markieren.

## Einstellungen

| Einstellung | Bedeutung |
|---|---|
| Bewegen nach | **Wörtern** (Standard) überspringt ganze einfache Wörter und ist etwa fünfmal schneller. **Zeichen** drückt die Pfeiltaste einmal pro Zeichen und funktioniert in jeder App. **Suchen** (experimentell) nutzt `⌘F` der App und braucht für jeden Satz gleich wenig Zeit. |
| Tastentempo | **Normal**, oder **Vorsichtig** für Apps, die Tastendrücke verschlucken. |
| Tasten senden an | **System** (Standard), **Die vorderste App** oder **Hardware-Ebene**. Nur ändern, wenn in einer App nichts markiert wird. |
| PopClip danach erneut anzeigen | Zeigt die PopClip-Leiste für den markierten Satz erneut an, damit man ihn ausschneiden, kopieren oder mit ReMargin prüfen kann. |
| In diesen Apps ausblenden | Kommagetrennte App-Namen oder Bundle-Kennungen, in denen die Schaltfläche nie erscheinen soll. Standard: Claude. |
| Sprache der Meldungen | Automatisch, English oder Deutsch. |

## Wenn nicht der richtige Text markiert wird

| Beobachtung | Was hilft |
|---|---|
| Es passiert nichts | **Tasten senden an** auf **Die vorderste App** stellen, danach auf **Hardware-Ebene**. Prüfen, ob PopClip in den Systemeinstellungen die Bedienungshilfen-Berechtigung hat. |
| Suchen öffnet eine Suche, markiert aber nichts oder eine andere Stelle | `⌘F` der App sucht nicht im bearbeiteten Text, oder der Satz kommt mehrfach vor. **Bewegen nach** wieder auf **Wörtern** stellen. |
| Die Auswahl beginnt oder endet an der falschen Stelle | **Bewegen nach** auf **Zeichen** stellen. Stimmt es dann immer noch nicht, **Tastentempo** auf **Vorsichtig** stellen. |
| Die Auswahl landet in einem Chat oder Leseprogramm an der falschen Stelle | Der Text dort ist statisch und lässt sich nicht mit den Tasten markieren. Die App unter **In diesen Apps ausblenden** eintragen. |
| Die Auswahl ist um eine ganze Zeile verschoben | Die App zählt Zeilenumbrüche anders. Einen einzelnen Absatz markieren. |

## Sprachen

Sentence Map ist auf Englisch und Deutsch verfügbar. Menüeinträge und Einstellungen folgen der macOS-Sprache. Meldungen in der Leiste folgen der ersten bevorzugten macOS-Sprache, die Einstellung **Sprache der Meldungen** überschreibt das. Die Satztrennung kennt gängige deutsche Abkürzungen wie `z. B.` und `bzw.`.

## Datenschutz

Sentence Map arbeitet vollständig auf dem Mac. Es hat keinen Netzwerkzugriff und sendet nichts irgendwohin.

## Die Balken lesen

Die Balken sind dieselben wie in ReMargin, von `▁` (bis 5 Wörter) bis `█` (mehr als 40 Wörter). Die vollständige Tabelle steht in der ReMargin-Anleitung. ReMargin zeigt im Überblick bis zu 40 Balken, Sentence Map bis zu 20, weil jeder Balken eine Schaltfläche ist.

## Dateien

| Datei | Inhalt |
|---|---|
| `Config.ts` | Definition der Erweiterung, Einstellungen, die Schaltflächen, die Tastendrücke. |
| `analyze.ts` | Satztrennung mit Positionen, Gruppierung zu Balken. Gemeinsam mit ReMargin. |
| `select.ts` | Plant die Tastendrücke für einen Satz. |
| `i18n.ts` | Englische und deutsche Meldungen, Sprachauswahl. Gemeinsam mit ReMargin. |

## Autor

ReMargin und Sentence Map stammen von Matthias Eckardt, Senior Technical Writer in München. Mehr von seinen Werkzeugen und Texten: [quelltext-klartext.de](https://quelltext-klartext.de/de/).
