<p align="center">
  <img src="icons/icon-192.png" width="96" alt="Mahjong-Logo">
</p>

<h1 align="center">Mahjong</h1>

<p align="center">
  Mahjong-Solitär ohne Werbung, auch offline spielbar.<br>
  Läuft im Browser, auf iPad und iPhone ab iOS 12, Android, Mac, Windows und Linux,<br>
  und lässt sich wie eine App installieren. Am schönsten im Querformat.
</p>

<p align="center">
  <img src="docs/screenshot.jpg" width="560" alt="Bildschirmfoto des Spiels">
</p>

## Spielen

Die Seite einfach im Browser öffnen. Als App installiert startet das Spiel wie jede andere App und läuft danach komplett offline:

| Gerät | So installieren |
|---|---|
| iPad / iPhone | in Safari: Teilen → **Zum Home-Bildschirm** |
| Android | in Chrome: Menü ⋮ → **App installieren** |
| Mac / Windows / Linux | in Chrome oder Edge: Installieren-Symbol in der Adressleiste; in Safari (Mac): Ablage → **Zum Dock hinzufügen** |

## Regeln

- Tippe zwei gleiche Steine an, dann verschwinden sie. Ziel ist ein leeres Brett.
- Nur **freie** Steine zählen: Auf ihnen liegt nichts, und links *oder* rechts ist Platz. Blockierte Steine werden abgedunkelt (in Stufen einstellbar: aus, schwach, mittel, stark).
- Alle vier **Blumen** passen zueinander, ebenso alle vier **Jahreszeiten**.
- Steine: Punkte, Bambus und Zeichen (萬) von 1 bis 9, die Winde 東 Ost, 南 Süd, 西 West, 北 Nord und die Drachen 中 rot, 發 grün und weiß (Rahmen). Kleine Hilfszahlen in der Ecke lassen sich einschalten.
- **Jedes Spiel ist lösbar – und fair.** Die Steine werden rückwärts paarweise gelegt, so steht schon beim Austeilen eine Lösung fest. Gleiche Steine liegen nie übereinander, und vor dem Start wird geprüft, dass das Spiel auch mit vernünftigem Spiel aufgeht, nicht nur auf einem einzigen Weg.
- **Christliche Motive** (Einstellungen → Motive): Fische, Brote und Kreuze von 1 bis 9, die vier Evangelisten statt der Winde, IHS, Jesus-Monogramm mit Krone und Taube statt der Drachen, Lilie, Rose, Ölzweig und Weinstock als Blumen, Stern, Lamm, Pfingstflammen und Ähren als Kirchenjahr. Die Bilder stammen aus gemeinfreien Tafelwerken der Neugotik (Pugin 1868, Audsley 1865, Geldart 1899), siehe `docs/christliche-bilder.md`.
- Ist das Brett sicher nicht mehr lösbar, fragt das Spiel sofort: **„Zurück bis lösbar“** (führt an die letzte lösbare Stelle zurück) oder **Mischen**. Solange die Frage offen ist, steht die Uhr.

**Wertung:** Es zählt die Zeit. Die Uhr startet beim ersten Antippen und hält nur an, solange die App im Hintergrund ist. Menü, Bestenliste und „Neues Spiel“ halten sie nicht an. Die Bestzeiten lassen sich in den Einstellungen löschen.

| | |
|---|---|
| Tipp (zeigt einen Zug, der das Spiel lösbar hält) | +30 s |
| Mischen (die übrigen Steine werden wieder lösbar verteilt) | +30 s |
| Rückgängig | kostenlos |

Die Bestenliste zeigt die zehn besten Zeiten je Form, dazu Partien, gelöste Spiele und Siegesserie.

## Formen

Schildkröte (klassisch, 144 Steine), Pyramide, Festung, Schmetterling und Brücke. Die Formen stehen in `src/layouts.js` als einfache Textraster und lassen sich leicht ergänzen.

## Entwicklung

Reines HTML, CSS und JavaScript, ohne Build-Schritt und ohne Laufzeit-Abhängigkeiten.

```sh
npm test               # Spiellogik testen
npm run serve          # lokal starten: http://localhost:8080
npm install            # einmalig, nur für Icons und Bildschirmfotos nötig
npm run icons          # App-Icons aus tools/icon.html erzeugen (braucht Google Chrome)
npm run e2e            # Ende-zu-Ende-Prüfung im iPad-Querformat (Uhr, Fenster, Festfahren, ganze Partie)
node tools/shot.mjs    # Bildschirmfotos im iPad-Querformat
```

`tools/tiles.html` zeigt alle 42 Steinmotive auf einen Blick.

Die Spielregeln, das Austeilen und die Lösungssuche stehen in `src/logic.js`, die Steine in `src/render.js` und die Oberfläche in `src/main.js`.

**Neue Version veröffentlichen**

1. Änderungen machen; neue Dateien in `version.json` unter `files` eintragen
2. `version` in `version.json` erhöhen und pushen
3. In der App: Einstellungen → „Nach Updates suchen“

`sw.js` möglichst unverändert lassen, sonst sucht der Browser selbstständig nach Updates.

## Lizenz

Copyright © 2026 Poridur

Dieses Programm ist freie Software: Du kannst es unter den Bedingungen der
[GNU General Public License, Version 3](LICENSE) oder (nach deiner Wahl) jeder späteren Version
weitergeben und/oder verändern. Es wird ohne jede Gewährleistung bereitgestellt.
