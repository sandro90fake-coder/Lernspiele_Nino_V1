# Nino's Lernspiele

Statische Lernspiele-Webseite (HTML/JS, kein Server nötig, läuft auf GitHub Pages). Kinder können selbst spielen.

## Konten und Alter
- Auf der Startseite „Wer spielt heute?“: Profil mit Name, Alter (3–99), Avatar und optionaler 4-stelliger PIN.
- Das Alter wählt passende Spiele (sortiert, mit Hinweis) und das Start-Level; auf jedem Startbildschirm kann das Level geändert werden. Das Alter wächst automatisch mit dem Geburtstag mit.
- Alle Daten bleiben **nur im Browser dieses Geräts** (localStorage). Die PIN ist nur eine Wechsel-Sperre unter Geschwistern, kein echter Schutz.
- Eltern-Bereich: PIN ändern, Backup herunterladen/einspielen, Profil oder alle Daten löschen.

## Spiele
Dino-Zahlen (3–6), Farben-Zauber (3–6), Formen-Fabrik (3–6), Monster Truck Mathe (4–7), Orte (4–7), Muster-Zug (4–8), Superhelden lesen (5–8), Uhrzeit (5–9), Auto-Mathe-Rennen (6–10), Einmaleins-Rakete (7–11).

## Aufbau
- `shared/arcade.js` Profile, Alter, Speichern; `shared/quiz.js`/`quiz.css` Engine der neuen Spiele; `shared/questions.js` Aufgaben-Generatoren.
- `fonts/` lokal eingebundene Schriften (keine Verbindung zu Google).
- Tests: `node tests/arcade.test.js` und `node tests/questions.test.js`.
