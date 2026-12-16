# Sicherheit

## Sicherheitslücke melden
Bitte **nicht** als öffentliches Issue. Nutze auf GitHub den Reiter **Security → Report a vulnerability**
(„Private vulnerability reporting“), sodass nur die Betreuenden die Meldung sehen. Wenn das nicht geht:
schreibe an die Ansprechperson aus der `README.md` (Abschnitt „Ansprechpartner“) und nenne darin
**keine** Einzelheiten, bevor ein sicherer Weg vereinbart ist.

Hilfreich sind: was du gefunden hast, wie man es nachstellt, was passieren könnte. **Keine echten
Personendaten** in der Meldung.

## Was wir zusagen
- Antwort auf eine Meldung in der Regel innerhalb von **7 Tagen**.
- Wir prüfen, beheben die Lücke und nennen dich (auf Wunsch) im `CHANGELOG.md`.
- Bitte gib uns angemessen Zeit für eine Korrektur, bevor du die Lücke öffentlich machst.

## Unterstützte Versionen
Das Projekt ist in früher Entwicklung (Version 0.x). Fehlerkorrekturen gibt es nur für den
**aktuellen Stand von `main`**.

## Was bereits eingebaut ist
Rechte werden serverseitig geprüft (Rust-Kern), Eingaben begrenzt, Zeilenrechte in Appwrite je Einrichtung,
Sicherheits-Header mit Content-Security-Policy, keine Fremdserver beim Laden der Seite, Tests gegen
feindliche Eingaben (`kern/tests/sicherheit.rs`). Einzelheiten: `docs/architektur.md` und die Kommentare in den Sicherheitstests.
