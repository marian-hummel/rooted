# Entstehung von „rooted“

Dieses Dokument hält Anforderungen, Prompts und Entscheidungen fest, damit andere Einrichtungen
das Projekt mit KI nachbauen oder anpassen können. Lizenz: EUPL 1.2

## 14.12.2026 – Ausgangsauftrag (Prompt, sinngemäß vollständig)

> Ich will eine Organigramm-Software für christliche Organisationen erstellen. Dabei soll das
> System verfolgt werden, dass der Leiter unter dem Mitarbeiter steht, also das Organigramm soll
> wie ein Baum aufgebaut sein mit einer Wurzel, die Jesus heißt, und dann Dingen, die darüber
> stehen. Man soll dort ganz einfach neue Mitarbeiter hinzufügen, Rollen setzen, Mitarbeiter
> suchen und filtern können. Es soll richtig schnell laden, am liebsten mit SSR, und nur im Web
> laufen (keine Desktop- oder Mobile-App). Zum Vorstellen soll es eine Website mit Astro geben,
> mit Dokumentation und Login zur eigentlichen App, die mit Next.js programmiert wird. Als BaaS
> eine Appwrite-Instanz. Alles, was sonst Backend ist, soll in Rust programmiert sein – als
> Appwrite-Functions, aber auch lokal. Wichtig ist ein Local-first-Ansatz: ohne Internet
> erstellen und bearbeiten, später synchronisieren, dabei Appwrite-Funktionen nutzen. Eine
> umschaltbare Integration einer HR-Software wäre toll: entweder alles manuell oder alles von
> außen eingespeist. Erstelle einen Plan zur Umsetzung und überlege dir einen guten Namen.

Beigefügt: Gestaltungsvorlage für eine Personenkarte → `docs/vorlagen/personenkarte.png`
(Platzhalter, keine echten Personendaten).

## 14.12.2026 – Antworten des Auftraggebers auf die Rückfragen

1. HR-Anbindung: z. B. Atlantis (Softwarehaus Heiner), aber so offen, dass praktisch alles
   angeschlossen werden kann – standardisiert, etwa über **SCIM**; andere Systeme werden vorher
   in das passende Format gebracht.
2. Betrieb auf **Appwrite**.
3. Abweichung vom Technik-Standard der CLAUDE.md **ausdrücklich gewünscht**; CLAUDE.md darf
   entsprechend geändert und begründet werden, auch die Nutzung von Appwrite als Backend.
4. **Jesus als Wurzel ist immer da.**
5. Es gibt **Abteilungen/Gruppen** (Realschule, Kita, Verwaltung …); schön darstellen, wer wem
   zugehört und wer wen leitet.
6. **Fotos** dürfen synchronisiert werden, zusätzliches Bearbeiten ist per Recht einstellbar.
   **Standardrecht: nur lesen.**
7. **Öffentlich teilen** mit Auswahl, was angezeigt wird (Abteilungen, Namen, Rollen, Bilder …).
8. Name: **rooted**.

Nachtrag desselben Tages:

> Man soll organisationsspezifisch festlegen können, welche Schriftart für die großen Namen
> wie Abteilungen etc. und für die Namen benutzt wird, genauso die Farben, damit es ganz
> einfach an die CI jeder Organisation angepasst werden kann. Außerdem soll man
> Mehrsprachigkeit einstellen können, sodass Titel usw. in verschiedenen Sprachen verfügbar
> sind, je nachdem, was der Nutzer als Standard hat.

## Ergebnis

- Umsetzungsplan: `docs/umsetzungsplan.md` (Version 2)
- Technik-Abweichung mit Begründung in `CLAUDE.md` eingetragen.

## Entscheidungen

| Thema | Entscheidung | Begründung |
|---|---|---|
| Name | **rooted** | Wunsch des Auftraggebers; Kol 2,7 „rooted and built up in him“. |
| Technik | Astro, Next.js, Appwrite, Rust | Ausdrücklich freigegeben. Vorteile: Anmeldung, Rechte, Dateien, Realtime fertig in Appwrite; SSR + Offline mit Next.js; gleiche Regeln in Browser und Server durch Rust. |
| Rust zweimal | Ein Modul `kern` → WebAssembly (Browser) + Appwrite-Functions | Offline und Server prüfen identisch. |
| Offline-Abgleich | Eigene Änderungs-Warteschlange + Function `sync`, „spätere Änderung gewinnt“ pro Feld, Kreis-Schutz | Appwrite hat keinen fertigen Offline-Abgleich fürs Web; einfache eigene Lösung ist verständlicher als ein CRDT-Framework. |
| HR-Anbindung | **SCIM 2.0** als Eingangsschnittstelle + CSV/JSON-Import + Beispiel-Umwandlungsskript | Offener Standard statt Einzelanbindungen; Anpassung an eine konkrete Software liegt außerhalb der App. |
| Baumstruktur aus HR | SCIM-Feld `manager` → Leitung, `department`/Gruppen → Abteilung | Im SCIM-Standard (Enterprise-Erweiterung) bereits vorgesehen. |
| Sperre im Sync-Modus | Server-seitig; Fotos, Darstellung und Übersetzungen bleiben per Recht bearbeitbar | Sperre darf nicht nur in der Oberfläche liegen. |
| Rechte | Rollen mit einzelnen Rechten, neue Konten automatisch „Lesen“ | Wunsch des Auftraggebers; sicherer Standard. |
| Öffentliches Teilen | Widerrufbare Links mit Feld- und Abteilungsauswahl; Server filtert; Einwilligung pro Person | Ausgeblendete Daten dürfen den Server nie verlassen (Datenschutz). |
| Wurzel | Fest im `kern`, kein löschbarer Datensatz | „Jesus als Wurzel soll immer da sein.“ |
| CI | Schriften als Upload in Appwrite Storage, Farben/Logo, CSS-Variablen, Kontrastprüfung | Keine externen Schriftdienste (Datenschutz); einfach ohne Programmierung anpassbar. |
| Mehrsprachigkeit | Oberfläche über JSON-Dateien je Sprache; Inhalte als Text je Sprache; Nutzersprache im Profil mit Rückfall auf Standardsprache | Ohne Zusatzbibliothek, leicht um weitere Sprachen erweiterbar. |

## Annahmen (bitte widersprechen, falls falsch)

- Normalfall: **eine Einrichtung mit mehreren Abteilungen**; mehrere Einrichtungen sind über
  Appwrite Teams möglich.
- Appwrite wird bevorzugt **selbst gehostet**; Appwrite Cloud (Frankfurt) ist ohne Codeänderung möglich.
- Öffentliche Anzeige von Name und Foto nur mit gesonderter Einwilligung der Person (Standard: aus).
- Übersetzungen dürfen auch im synchronisierten Modus in rooted gepflegt werden.
- Startsprachen der Oberfläche: Deutsch und Englisch.

## 14.12.2026 – Baubeginn (Prompt: „Fange an zu bauen. Nutze das Appwrite online MCP …
## Arbeite ganz gründlich“; danach „arbeite immer weiter, ohne Rückfragen“ und „erstelle auch gleich Tests für Sicherheit und mehr“)

Umgesetzt: Phase 1 (Rust-Kern) und Vorarbeiten für Phase 2 (Schema, Testdaten).

| Thema | Entscheidung | Begründung |
|---|---|---|
| Kennungen | Nur `a-z A-Z 0-9 . - _`, 1–36 Zeichen, erstes Zeichen Buchstabe/Ziffer | Gleiche Form wie Appwrite-Kennungen; schließt Steuer-, Leer- und Täuschungszeichen aus. |
| „jesus“ | In jeder Groß-/Kleinschreibung für die Wurzel reserviert | Keine Stelle darf mit der Wurzel verwechselt werden. |
| Kreisprüfung | Linear (jede Stelle einmal besucht) | Quadratischer Aufwand wäre mit absichtlich riesigen Eingaben ausnutzbar. |
| Entfernen einer Stelle | Unterstellte rücken zur Leitung der entfernten Stelle auf | Es entstehen nie „Waisen“. |
| Schnittstelle (SCIM) | Darf nur im synchronisierten Modus schreiben, nur Struktur und Fotos | Kleinste nötige Rechte. |
| Mehrsprachige Felder | JSON-Text in einer Spalte (`…_i18n`) | Appwrite-Tabellen ohne Extra-Tabelle je Sprache; einfach zu erweitern. |
| Testdaten-Skript | JavaScript ohne Bibliothek (heute mit Bun, siehe unten), Ergebnis immer gleich | Nachvollziehbare Tests, keine zusätzliche Abhängigkeit. |
| Tests | Zusicherungen für *alle* Kombinationen statt Einzelbeispiele; Gegenprobe durch absichtlich eingebaute Fehler | Zeigt, dass die Tests wirklich Fehler finden. |
| Bibliotheken | serde 1.0.228, serde_json 1.0.154 | Freigabe wurde mit der Baufreigabe angenommen (Annahme); neueste Versionen <14 Tage alt, daher ältere. |

Erkenntnis aus der Arbeit: Das Appwrite-MCP kann Tabellen, Funktionen und Speicher in einem
bestehenden Projekt verwalten, aber **kein neues Projekt anlegen**. Im Konto der Auftraggeberin
gab es nur ein fremdes Projekt („Beloved“), das bewusst nicht angefasst wurde (Trennung von
Test- und Live-Daten).

## 14.12.2026 – Umstellung auf Bun (Prompt: „ich habe jetzt bun benutzt in appwrite und es
## umgestellt wegen der Performance. Stelle das im projekt um, wenn nötig, dass es mit bun läuft alles.“)

| Thema | Entscheidung | Begründung |
|---|---|---|
| JavaScript-Laufzeit | **Bun** statt Node.js – lokal für Skripte/Tests und in Appwrite (Functions/Sites) | Entscheidung der Auftraggeberin wegen Geschwindigkeit; gleiche Laufzeit lokal und auf dem Server. |
| Anpassung am Code | Keine nötig | Die Skripte nutzen nur `node:`-Standardmodule, die Bun mitbringt. Geprüft: `bun scripts/testdaten_erzeugen.mjs` erzeugt byte-gleiche Testdaten, `bun test scripts/tests/` → 17 von 17 Tests bestanden (Bun 1.4.4). |
| Node.js | Bleibt als Alternative lauffähig | Wer kein Bun hat (andere Schulen), kann dieselben Befehle mit `node` ausführen. |
| Spätere App/Website | Pakete mit `bun install`, Lock-Datei `bun.lock` wird versioniert | Exakte Versionen (Projektregel); eine Lock-Datei statt `package-lock.json`. |
| Rust-Functions | Unverändert Rust-Laufzeit in Appwrite | Eigene Backend-Logik bleibt laut Projektregel ausschließlich Rust; Bun betrifft nur JavaScript-Teile. |
