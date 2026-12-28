# Bilder des christlichen Motiv-Satzes

## Quellen (gemeinfrei)

Die Sondersteine beruhen auf Originaltafeln aus drei Büchern des 19. Jahrhunderts:

- W. & G. A. Audsley, *Handbook of Christian Symbolism* (London 1865) – https://archive.org/details/handbookofchrist00auds_0
- A. W. N. Pugin, *Glossary of Ecclesiastical Ornament and Costume* (London 1868) – https://archive.org/details/GlossaryOfEcclesiastical1868 (volle Auflösung: `…/page/n{Seite}.jpg`)
- Ernest Geldart, *A Manual of Church Decoration and Symbolism* (Oxford 1899) – https://archive.org/details/amanualchurchde00geldgoog

| Datei | Motiv | Vorlage |
|---|---|---|
| `angel.png`, `lion.png`, `ox.png`, `eagle.png` | Evangelisten | Audsley, Tafel VIII, Nr. 6–9 (Scan-Seite 138), Strichzeichnung auf getöntem Grund |
| `dove.png` | Taube | Audsley, Tafel V, Nr. 1 (Scan-Seite 102), Farbtafel |
| `lily.png` | Lilie | Geldart, Tafel XXVII, Nr. 2 (Scan-Seite 139) |
| `rose.png` | Rose | Geldart, Tafel XXV, Nr. 5 (Scan-Seite 135) |
| `vine.png` | Weinstock „vitis vera“ | Geldart, Tafel XXIV, Nr. 12 (Scan-Seite 132) |
| `wheat.png` | Ähren „panis vitae“ | Geldart, Tafel XXIV, Nr. 10 (Scan-Seite 132) |
| `star.png` | Stern | Geldart, Tafel XXVIII, Nr. 4 (Scan-Seite 140) |
| `flames.png` | Pfingstflammen | Geldart, Tafel XXVIII, Nr. 3 (Scan-Seite 140) |
| `lamb.png` | Lamm Gottes | Geldart, Tafel XVIII, Nr. 4 (Scan-Seite 115) |
| `ihs.png` | IHS in Gold auf Zinnober | Pugin, Tafel LVI (Scan-Seite 490), Farbtafel |
| `ihcstar.png` | gekröntes IHC im grünen Lilienstern | Pugin, Tafel XVI (Scan-Seite 318), Farbtafel |

Die Scans stammen aus den BookReader-Seiten von archive.org (`…/page/n{Seite}_w1400.jpg`). Die Strichzeichnungen wurden freigestellt (Papier durchsichtig, Linien eingefärbt: Blumen dunkelrot, Kirchenjahr dunkelblau), Tafelnummern und Schildumrisse entfernt und auf den Inhalt zugeschnitten.

Die Kreuze der Zahlensteine 2–9 sind Vektorzeichnungen nach Audsley, Tafel IV, Nr. 7 (Malteserkreuz). Das Kirchenjahr steht im Wappenschild (blau), die Blumen in der ovalen Kartusche (rot).

## Mit Draw Things erzeugt

Lokal mit Draw Things (Modell FLUX.2 klein 4B, 768 × 1024, 4 Schritte, CFG 1) über `POST http://127.0.0.1:7860/sdapi/v1/txt2img`. Flux 2 kennt keine negativen Prompts: nur beschreiben, was zu sehen sein soll.

- `olive.png` – Seed 8 – Heraldic charge in the style of an 1899 English church decoration manual: an olive branch with narrow pointed leaves and many round black olives hanging in small clusters, a curling banner ribbon wraps around the stem lettered pax in gothic blackletter, thick uniform black ink outlines, flat woodcut look, sparse hatching, pure white background, centered, symmetrical
- `fish.png`, `fishred.png` – Seed 5 – A single stylized fish in side view swimming to the right, lapis blue #1a3d7c (bzw. vermilion red #b8222b) enamel body with golden scale pattern, golden fins and tail, a small white eye, early Christian ichthys symbol. Dazu der Stil-Zusatz: Rendered as a Gothic Revival ecclesiastical enamel emblem from around 1860 … set on a plain pure white background.
- `loaf.png`, `loafred.png` – Seeds 9 und 5 – runde Brote im selben Emaille-Stil, auf Magenta #ff00ff erzeugt und freigestellt.
