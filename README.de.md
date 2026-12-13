# Pine Card (Deutsch)

**Jede einzelne LED eines Twinkly-Baums gestalten – direkt in Home Assistant.**

Die Karte zeigt deinen Baum. Farbe und Effekt wählen, LEDs bemalen, auf den Baum schicken, als Look speichern und per Knopf oder Automation abspielen.

## Einrichten
1. Dem Baum im Router eine **feste IP-Adresse** geben.
2. **Einstellungen → Geräte & Dienste → Integration hinzufügen → Pine Card**, IP-Adresse eintragen.
3. Karte ins Dashboard: `type: custom:pine-card` (optional `title:`).

Ist noch kein Baum eingerichtet, zeigt die Karte eine kurze Anleitung mit Knopf zur Einrichtung.

**Vorschau und Vollbild.** Im Dashboard zeigt die Karte eine kleine Vorschau des Baums. Mit einem Finger scrollt die Seite ganz normal, gespeicherte Looks spielen per Antippen. Ein Tipp auf den Baum (oder den Stift) öffnet den Editor im Vollbild, dort wird gemalt und gedreht. ✕, Esc oder die Zurück-Geste schließt ihn. `inline: true` lässt alles in der Karte, wie vor 0.3.2.

**Baum nur zur Weihnachtszeit?** Optional, standardmäßig aus. Im Karten-Editor (oder YAML) `hide_when_offline` einschalten: Die Karte verschwindet dann, solange der Baum nicht da ist (im Sommer abgesteckt), und kommt von selbst zurück. Mit `offline_entity` (das Licht des Baums, z. B. aus der Twinkly-Einbindung) liest die Karte nur den Zustand dieser Entität, den Home Assistant ohnehin meldet: keine Abfragen, kein zusätzlicher Netzverkehr, auch für einen Raspberry Pi 3 unbedenklich. Ohne `offline_entity` wird der Baum einmal beim Laden der Karte gefragt und wieder, wenn der Browser-Tab sichtbar wird, nie im Takt. Im Dashboard-Editor wird die Karte immer gezeigt.

## Bedienen
- Erst eine Farbe wählen, dann **Malen** (Standard): mit dem Finger malen wie auf einem Bild
- **Band**: ein Tipp färbt einen ganzen waagrechten Streifen (2–12 Segmente) – z. B. unten Blau, oben Rot
- 🪣 **Füllen**: alle LEDs in einer Farbe
- Keine Tanne? In der Integration unter **Konfigurieren** die Form wählen: Baum, Wand/Vorhang (Raster) oder Linie
- **Malen** + tippen oder wischen → malt sofort mit Farbe/Effekt
- Ein Finger auf dem Baum funktioniert wie ein Trackpad: wählt/malt, sonst bewegt sich nichts (kein Scrollen, kein Verschieben, kein Neuladen, keine Lupe). Zum Scrollen zwei Finger hoch/runter oder neben dem Baum wischen
- Zwei Finger seitwärts → Baum drehen
- Zwei Finger hoch/runter → Seite scrollen (auch wenn die Karte den ganzen Bildschirm füllt)
- Schieber unter dem Baum → Baum drehen (hintere LEDs sind gedimmt)
- **Effekt** (Ruhig, Atmen, Funkeln, Flackern) gilt für neue Striche; **Bewegung** (Still, Hoch, Runter, Drehen) für den ganzen Look
- **Tempo** → ein Schieber für den ganzen Look; **Pinsel** → Pinselgröße
- **Auf den Baum** → hochladen und abspielen; **Looks** → Name + Speichern, ▶ spielt später ab. Neuer Name = neuer Look, gleicher Name = aktualisieren

Ausführliche Anleitung: [docs/ANLEITUNG.md](docs/ANLEITUNG.md). Englische Hauptanleitung: [README.md](README.md). Geräte: [docs/DEVICES.md](docs/DEVICES.md).

## Änderungen

Was sich je Version geändert hat und warum: [CHANGELOG.md](CHANGELOG.md) (englisch).
