# Pine Card (Deutsch)

**Jede einzelne LED eines Twinkly-Baums gestalten – direkt in Home Assistant.**

Die Karte zeigt deinen Baum. LEDs antippen oder bemalen, Farbe und Effekt für genau diese LEDs wählen, auf den Baum schicken, als Look speichern und per Knopf oder Automation abspielen.

## Einrichten
1. Dem Baum im Router eine **feste IP-Adresse** geben.
2. **Einstellungen → Geräte & Dienste → Integration hinzufügen → Pine Card**, IP-Adresse eintragen.
3. Karte ins Dashboard: `type: custom:pine-card` (optional `title:`).

Ist noch kein Baum eingerichtet, zeigt die Karte eine kurze Anleitung mit Knopf zur Einrichtung.

## Bedienen
- Erst eine Farbe wählen, dann **Malen** (Standard): mit dem Finger malen wie auf einem Bild
- **Band**: ein Tipp färbt einen ganzen waagrechten Streifen (2–12 Segmente) – z. B. unten Blau, oben Rot
- 🪣 **Füllen**: alle LEDs in einer Farbe
- Keine Tanne? In der Integration unter **Konfigurieren** die Form wählen: Baum, Wand/Vorhang (Raster) oder Linie
- **Wählen** + tippen oder wischen, dann Farbe/Effekt wählen → ändert nur die gewählten LEDs
- **Malen** + tippen oder wischen → malt sofort mit Farbe/Effekt
- Ein Finger auf dem Baum funktioniert wie ein Trackpad: wählt/malt, sonst bewegt sich nichts (kein Scrollen, kein Verschieben, kein Neuladen, keine Lupe). Zum Scrollen neben dem Baum wischen
- Zwei Finger seitwärts → Baum drehen
- Schieber unter dem Baum → Baum drehen (hintere LEDs sind gedimmt)
- **×1…×4** → Tempo
- **Pinsel & ganzer Baum** → Pinselgröße, „durch den Baum“, Welle über alle LEDs
- **Auf den Baum** → hochladen und abspielen; **Looks** → Name + Speichern, ▶ spielt später ab. Neuer Name = neuer Look, gleicher Name = aktualisieren

Ausführliche Anleitung: [docs/ANLEITUNG.md](docs/ANLEITUNG.md). Englische Hauptanleitung: [README.md](README.md). Geräte: [docs/DEVICES.md](docs/DEVICES.md).
