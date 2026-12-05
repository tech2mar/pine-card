# Pine Card – Bedienungsanleitung

## Was geht damit?
- **Den Baum wie ein Bild bemalen:** Farbe wählen, dann mit dem Finger malen.
- **Ganze Streifen färben:** Baum in 2–12 waagrechte Segmente teilen, ein Tipp färbt ein Segment rundherum (z. B. unten Blau, Mitte Gold, oben Rot).
- **Effekte je LED:** Ruhig, Atmen, Funkeln, Flackern, Tempo ×1–×4.
- **Wellen über den ganzen Baum:** hoch, runter oder rundherum.
- **Looks speichern** und später abspielen – in der Karte (▶) oder per Automation (`pine_card.play_look`).
- **Speicher des Baums sehen:** was belegt ist, was ein Look braucht, welche Filme am meisten Platz nehmen.

## In 5 Schritten
1. Dem Baum im Router eine feste IP geben.
2. Einstellungen → Geräte & Dienste → Integration hinzufügen → **Pine Card** → IP eintragen.
3. Karte ins Dashboard: `type: custom:pine-card`.
4. Farbe wählen → malen → **Auf den Baum**.
5. **Looks** öffnen, Namen eintragen, **Speichern**.

## Werkzeuge (oben rechts)
| Werkzeug | Was es macht |
| --- | --- |
| 🖌 **Malen** (Standard) | Malt mit Farbe und Effekt, wo du hintippst oder wischst |
| ☰ **Band** | Anzahl Segmente wählen; ein Tipp färbt das ganze Segment rundherum |
| ☝️ **Wählen** | Erst LEDs sammeln, dann Farbe/Effekt ändern. Hier gibt es *Alle*, *Keine*, *Umkehren* |

Unter dem Baum: **Farben**, **Effekt**, **Tempo**, dann **Auf den Baum**, 🪣 **Füllen** (ganzer Baum) und ↩︎ **Rückgängig**.

**Touch:** Ein Finger auf dem Baum malt – die Seite bewegt sich nicht. Zwei Finger seitwärts drehen den Baum. Zwei Finger hoch/runter scrollen die Seite – auch wenn die Karte den ganzen Bildschirm füllt. Wischen neben dem Baum (Kopf, Schieber, Farbleiste) scrollt ebenfalls.

## Speicher – warum das wichtig ist
Twinkly-Controller haben festen Speicher für Animationen („Filme“). Beispiel Twinkly Strings 400: **55 Plätze**, **3.382 Bilder** Speicher (ein Bild = eine Farbe für jede LED).
- Ein **ruhiger** Look braucht **2 Bilder**.
- Ein **bewegter** Look braucht **96 Bilder** (8-Sekunden-Schleife).
- Die mitgelieferten Twinkly-Effekte und eigene Effekte aus der Twinkly-App teilen sich denselben Speicher – oft sind nur noch ein paar hundert Bilder frei.

<p align="center"><img src="img/memory.png" width="360" alt="Speicher auf dem Baum"></p>

Unter **Speicher auf dem Baum** zeigt die Karte: einen Balken (belegt + gestreift, was der aktuelle Look bräuchte – **rot**, wenn er nicht passt), „x von y Bildern · Plätze“, Modell und Firmware und die größten Filme.

**Platz schaffen:** Pine-Looks löschen (🗑), Twinkly-Effekte (mit Schloss) in der Twinkly-App entfernen, oder den Look ruhig machen. Vor dem Hochladen prüft die Karte, ob der Look passt.

## Welche Twinkly-Geräte?
- ✅ Getestet: Twinkly Strings 400 (TWS400STP), Firmware 2.8.18
- 🟡 Sollte gehen: andere Twinkly-Geräte der neueren Generation (gleiche lokale Schnittstelle)
- 🧪 Experimentell: ältere Geräte mit nur einer Animation
- 🟡 Wand, Vorhang, Quadrate, Lichterkette: Form in den Optionen der Integration wählen
- ❌ Noch nicht: RGBW-Modelle, WLED (geplant)
