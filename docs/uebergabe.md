<!-- SPDX-License-Identifier: EUPL-1.2 -->
# Übergabe: Was nach dem Redesign unbedingt umgesetzt werden muss

Stand: 16.12.2026. Diese Liste hält fest, was dem Stand `claude/happy-mayer-cg95ei`
noch fehlt oder bewusst offen blieb. Wer den Merge nach `main` und die Weiterarbeit
übernimmt, hakt hier ab. Nichts davon ist optional, außer es steht dabei.

## 1. Vor dem Merge / direkt danach
- [ ] `claude/happy-mayer-cg95ei` nach `main` mergen. Die Appwrite-Site baut von `main`.
      Konflikte sind bei README, CHANGELOG und `docs/entstehung.md` zu erwarten
      (Bun-Umstellung auf `claude/gifted-bell-8u4z08`). Beide Seiten behalten, nichts verwerfen.
- [ ] Nach dem Merge: Test-Läufe wiederholen (`node --test "scripts/tests/*.test.mjs"`
      im Hauptordner, `npm test` bzw. `bun test` in `anwendung/`). Erwartet: alles grün.
- [ ] Prüfen, dass das Auto-Deploy in Appwrite durchläuft und die Seite die neue
      Arbeitsfläche zeigt (keine Kopfzeile, Suchleiste oben, Legende rechts unten).
- [ ] Die Site-Variablen `ROOTED_EINRICHTUNG_ID=fes` und `ROOTED_BEARBEITEN_VORSCHAU=ja`
      müssen in der Site gesetzt bleiben, sonst fehlen Daten bzw. der Bearbeiten-Knopf.
- [ ] Projekt-IDs dürfen nicht im Repo stehen (ein Test verbietet 20-stellige Hex-IDs).

## 2. Regeln, die nicht verloren gehen dürfen
- Es wird nur mit der Testdatenbank gearbeitet. Standard `UMGEBUNG=test`; Live braucht
  ausdrücklich `ROOTED_LIVE_BESTAETIGT=ja`.
- Datenbankänderungen nur über Migrationen (`appwrite/migrationen/`), zuerst an der Testdatenbank.
- Nichts von fremden Servern laden (Schriften, Skripte, Bilder). Profilbilder sind
  erzeugte SVGs, kein Unsplash.
- Neue Bibliotheken nur nach Zustimmung des Auftraggebers, Versionen exakt, ca. 14 Tage alt.
- Lizenzkopf (SPDX EUPL-1.2) in jeder Quelldatei; README, CHANGELOG, `docs/entstehung.md`
  und Pflegestatus im selben Schritt wie der Code aktualisieren.
- Die Anzeigesprache kommt automatisch vom Browser. Es gibt bewusst keinen Sprachumschalter
  auf der Oberfläche; in den Einstellungen wählt man nur, welche Sprachen verfügbar sind.

## 3. Noch nicht gebaut (Reihenfolge nach Wichtigkeit)
1. **Anmeldung und Rechteprüfung auf dem Server.** Neue Konten sind standardmäßig nur lesend.
   Ohne das ist der Bearbeiten-Knopf nur eine Vorschau (`ROOTED_BEARBEITEN_VORSCHAU`,
   nur in der Testumgebung). Rechte müssen bei jedem Aufruf serverseitig geprüft werden.
2. **Bearbeiten speichern.** Heute nur Entwurf im Browser (`lib/bearbeiten.js`).
   Speichern über Rust-Appwrite-Functions mit Rechteprüfung, Eingabegrenzen und Migrationstest.
3. **Einstellungen für die ganze Einrichtung** (Schrift, Logo, Farben, Sprachen) in der
   Datenbank statt nur im Browser (`rooted:einstellungen`). Schriften nur selbst gehostet.
4. **Sicherheitsdurchgang** (Agent `sicherheits-pruefer`, sonst Auftrag C der
   Sicherheitsempfehlung) vor echten Daten und vor der Veröffentlichung.
5. **Echte Profilfotos** über Appwrite Storage (mit Einwilligung, Datenschutzhinweis in der README).
6. **Astro-Website** (Vorstellung, Dokumentation, Anmelden). Braucht Zustimmung zur Bibliothek.
7. **Offline-first** (IndexedDB, Service Worker, Rust/WASM-Modul `kern`, Abgleich per Function).
8. **SCIM-Abgleich**, **öffentliche Freigabe-Links**, Rust-Functions für Import/Sync.
9. **Mehrsprachige Inhalte** (nicht nur Oberfläche) und Einrichtungs-CI als Teil von Punkt 3.

## 4. Offene Entscheidung für den Auftraggeber
- Der Name „FES“ in den Beispieldaten (`scripts/testdaten_fes.mjs`, `scripts/testdaten/fes.json`,
  Site-Variable) ist einrichtungsspezifisch. CLAUDE.md verbietet das für den veröffentlichten
  Stand. Entweder umbenennen (z. B. in „beispielschule“) oder ausdrücklich freigeben.

## 5. Bekannte Eigenheiten
- IDs sind pro Tabelle global; die FES-Daten tragen deshalb das Präfix `fes_`
  (Symbole und Markierungen nicht).
- `--glas`/`--rand` sind auf `.buehne` definiert, nicht auf `:root` (sonst sind dunkle Themes unlesbar).
- Pan/Zoom ändert das DOM direkt (kein React-Rerender); Karten sind `memo`. Das nicht „aufräumen“.
