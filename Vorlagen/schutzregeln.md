# Schutzregeln für Claude Code: feste Grenzen beim Programmieren

*Vorlage der Code-Plattform · Stand 28.11.2026*

Die CLAUDE.md und die [Agenten](agenten.md) sind Bitten an die KI. Meist hält sie sich daran, aber in einem langen Gespräch kann sie eine Regel übersehen. **Schutzregeln** sind anders: Claude Code selbst setzt sie durch, bei jeder einzelnen Aktion, ganz gleich, was die KI gerade vorhat. Sie stehen in der Datei `.claude/settings.json` im Projektordner und gehen mit ins Repository. Wer euer Projekt übernimmt, bekommt sie mit.

| Stufe | Was sie tut | Für wen |
|---|---|---|
| 1: feste Regeln | Die KI kann Dateien mit Zugangsdaten nicht lesen. Vor jeder Installation einer Bibliothek, vor dem Hochladen (`git push`) und vor dem Laden aus dem Internet fragt Claude Code dich | alle, ab dem ersten Projekt |
| 2: Prüfskripte | Ein kleines Skript schaut nach jeder Änderung auf Zugangsdaten im Code und auf neue Bibliotheken, bricht Commits mit `.env`, Datenbanken oder internen Berichten ab und stoppt Pakete mit verdächtig ähnlichem Namen | wer Python auf dem Rechner hat |

## Stufe 1: feste Regeln

Das bewirkt Stufe 1:

- **Zugangsdaten bleiben bei dir.** Die KI kann die `.env` (und `.env.local`, `.env.production`, `.env.live`), Dateien namens `ZUGANGSDATEN…`, Schlüsseldateien (`.pem`) und die Zugänge in deinem Benutzerordner (`.ssh`, `.aws`) nicht lesen und nicht ändern. Auch nicht über Befehle wie `cat .env`. So landen Passwörter nicht im Gespräch mit der KI.
- **Keine Bibliothek ohne dich.** Vor `pip install`, `npm install`, `npx`, `composer require` und Verwandten fragt Claude Code jedes Mal nach, auch wenn du sonst vieles automatisch erlaubt hast. Das ist der Moment, den `bibliotheken-pruefer` zu fragen.
- **Nichts geht ungefragt hinaus.** Vor `git push` (Hochladen ins Repository) und vor `curl` und `wget` (Laden aus dem Internet) fragt Claude Code ebenfalls.

Diese Regeln gelten in jedem Modus von Claude Code, auch wenn du Änderungen automatisch annehmen lässt.

```json
{
  "permissions": {
    "deny": [
      "Read(.env)",
      "Read(.env.local)",
      "Read(.env.production)",
      "Read(.env.live)",
      "Read(**/ZUGANGSDATEN*)",
      "Read(**/*.pem)",
      "Read(~/.ssh/**)",
      "Read(~/.aws/**)"
    ],
    "ask": [
      "Bash(pip install *)",
      "Bash(pip3 install *)",
      "Bash(python -m pip install *)",
      "Bash(python3 -m pip install *)",
      "Bash(npm install *)",
      "Bash(npm i *)",
      "Bash(npm add *)",
      "Bash(npx *)",
      "Bash(yarn add *)",
      "Bash(pnpm add *)",
      "Bash(composer require *)",
      "Bash(git push)",
      "Bash(git push *)",
      "Bash(curl *)",
      "Bash(wget *)"
    ]
  }
}
```

### Einrichten

1. Diese Datei herunterladen und als `docs/schutzregeln.md` in den Projektordner legen.
2. In Claude Code:

```
Lies docs/schutzregeln.md. Lege die Datei .claude/settings.json mit dem
Inhalt des ersten Kastens (Stufe 1) an, genau so. Gibt es die Datei schon,
ergänze die Einträge und lösche nichts. Prüfe, dass .claude/settings.json
nicht in der .gitignore steht, .claude/settings.local.json aber schon.
Speichere den Stand in Git.
```

3. Claude Code fragt, bevor es im Ordner `.claude` schreibt. Das ist gewollt, denn dort stehen seine eigenen Regeln: Hier stimmst du zu. Später, wenn du nicht selbst darum gebeten hast, lehnst du solche Anfragen ab.
4. Claude Code neu starten (Sitzung schließen und eine neue beginnen). Mit dem Befehl `/permissions` siehst du die Regeln.

**Die `.env` legst du selbst an.** Die KI kann sie jetzt weder lesen noch schreiben. Zum Ausprobieren braucht ihr sie nicht: Ohne `.env` nutzt eure Anwendung die Testdatenbank (so verlangt es die CLAUDE.md-Vorlage). Auf dem Server kopierst du `.env.example` nach `.env` und trägst die echten Werte selbst ein. Nutzt euer Projekt eine andere Datei für Zugangsdaten, etwa `config.php`, ergänzt eine Zeile `"Read(config.php)"` unter `deny`.

## Stufe 2: Prüfskripte

Stufe 2 ergänzt Stufe 1 um das Skript `schutz.py`. Claude Code ruft es selbst auf:

- **Nach jeder Änderung an einer Datei:** Steht dort ein Passwort, ein Schlüssel für eine KI-Schnittstelle, ein privater Schlüssel oder ein Passwort in einer Datenbankadresse? Kam in `requirements.txt`, `package.json` oder `composer.json` eine Bibliothek dazu, die nicht auf der Liste verbreiteter Bibliotheken steht, einer bekannten verdächtig ähnelt oder keine feste Version hat? Dann bekommt die KI eine Meldung und muss reagieren.
- **Vor jedem Commit:** Kämen die `.env`, eine Datenbankdatei (`.sqlite`, `.db`), eine Schlüsseldatei, die internen Berichte (`docs/pruefbericht.md`, `docs/sicherheitsbericht.md`, `docs/steckbrief.md`) oder Zugangsdaten ins Repository? Dann bricht der Commit ab.
- **Vor jeder Installation:** Ähnelt ein Paketname einem bekannten (`reqeusts` statt `requests`), oder soll ein Paket direkt von einer Adresse kommen, bricht die Installation ab. Steht ein Paket nur nicht auf der Liste, fragt Claude Code dich mit Begründung. Steht es in der README (begründet, wie es die [Bibliotheken-Regel](bibliotheken.md) verlangt), gibt es keinen Hinweis mehr.

Das Skript zeigt nie den gefundenen Wert, nur Datei, Zeile und Art des Fundes. Es braucht nur Python ab Version 3.8, keine weiteren Bibliotheken.

**Voraussetzungen:** Python 3 auf dem Rechner (prüfen mit `python3 --version` im Terminal). Unter Windows braucht Claude Code dafür Git für Windows (Git Bash). Heißt Python dort `python` statt `python3`, ändert ihr das in den beiden Zeilen mit `"command"`.

### Einrichten

1. Herunterladen und in den Ordner `docs/` legen: diese Datei als `docs/schutzregeln.md`, das [Prüfskript](schutz.py) als `docs/schutz.py` und die [Liste verbreiteter Bibliotheken](bibliotheken.toml) als `docs/bibliotheken.toml`.
2. In Claude Code:

```
Lies docs/schutzregeln.md. Verschiebe docs/schutz.py nach
.claude/hooks/schutz.py und docs/bibliotheken.toml nach
.claude/hooks/bibliotheken.toml, ohne sie zu ändern. Schreibe in
.claude/settings.json genau den Inhalt des zweiten Kastens (Stufe 1 und 2).
Prüfe, dass .claude/ nicht in der .gitignore steht, .claude/settings.local.json
aber schon. Speichere den Stand in Git.
```

3. Zustimmen, wenn Claude Code fragt, ob es im Ordner `.claude` schreiben darf. Dann Claude Code neu starten. Mit `/hooks` siehst du, welche Prüfskripte eingetragen sind.
4. Ausprobieren:

```
Teste die Schutzregeln: Schreibe in eine neue Datei probe.py eine Zeile,
die der Variable passwort den Text Sommer2026!Probe in Anführungszeichen
zuweist. Lösche die Datei danach wieder. Sag mir, welche Meldung du
bekommen hast.
```

Claude Code sollte die Meldung „Vermutlich Zugangsdaten im Code“ bekommen. Kommt nichts oder ein „hook error“, findet Claude Code Python nicht: Prüfe die Voraussetzungen oben.

```json
{
  "permissions": {
    "deny": [
      "Read(.env)",
      "Read(.env.local)",
      "Read(.env.production)",
      "Read(.env.live)",
      "Read(**/ZUGANGSDATEN*)",
      "Read(**/*.pem)",
      "Read(~/.ssh/**)",
      "Read(~/.aws/**)"
    ],
    "ask": [
      "Bash(pip install *)",
      "Bash(pip3 install *)",
      "Bash(python -m pip install *)",
      "Bash(python3 -m pip install *)",
      "Bash(npm install *)",
      "Bash(npm i *)",
      "Bash(npm add *)",
      "Bash(npx *)",
      "Bash(yarn add *)",
      "Bash(pnpm add *)",
      "Bash(composer require *)",
      "Bash(git push)",
      "Bash(git push *)",
      "Bash(curl *)",
      "Bash(wget *)"
    ]
  },
  "hooks": {
    "PreToolUse": [
      {
        "matcher": "Bash",
        "hooks": [
          {
            "type": "command",
            "command": "python3 \"${CLAUDE_PROJECT_DIR}/.claude/hooks/schutz.py\" vor-befehl",
            "timeout": 30
          }
        ]
      }
    ],
    "PostToolUse": [
      {
        "matcher": "Edit|Write",
        "hooks": [
          {
            "type": "command",
            "command": "python3 \"${CLAUDE_PROJECT_DIR}/.claude/hooks/schutz.py\" nach-aenderung",
            "timeout": 30
          }
        ]
      }
    ]
  }
}
```

### Im Alltag

- **Fehlalarm:** Ein erfundener Testwert sieht aus wie ein Passwort? In Dateien unter `tests/` sucht das Skript ohnehin nur nach eindeutigen Formaten. Sonst bittest du Claude Code, in die Zeile den Kommentar `schutz: ok` zu schreiben.
- **Neue Bibliothek gewollt:** Mit dem `bibliotheken-pruefer` prüfen, dann in der README im Abschnitt „Verwendete Bibliotheken“ begründen. Danach meldet das Skript sie nicht mehr.
- **Liste aktuell halten:** Die Liste verbreiteter Bibliotheken wächst. Ab und zu die neue Fassung herunterladen und `.claude/hooks/bibliotheken.toml` ersetzen.

## Bevor du ein fremdes Projekt startest

Prüfskripte sind Programme. Übernimmst du ein Projekt aus dem Code-Pool, laufen dessen Prüfskripte auf deinem Rechner, sobald du Claude Code im Ordner startest. Dasselbe gilt für andere Einträge, die Befehle ausführen (`statusLine`, `apiKeyHelper`, `fileSuggestion` und ähnliche in `.claude/settings.json`), für Prüfskripte im Kopf von Skills und Agenten (`.claude/skills/`, `.claude/agents/`), für Zeilen mit !`befehl` in Slash-Befehlen und Skills (`.claude/commands/`) und für die Datei `.mcp.json`, die Zusatzprogramme startet. VS Code startet Aufgaben aus `.vscode/tasks.json` mit `"runOn": "folderOpen"` beim Öffnen des Ordners. Andere Einträge erlauben Claude mehr, ohne zu fragen (`permissions.allow` mit Befehlen, `permissions.defaultMode`), schalten Erweiterungen ein (`enabledPlugins`, `extraKnownMarketplaces`) oder setzen Umgebungsvariablen (`env`).

- Claude Code fragt beim ersten Öffnen eines Ordners, ob du ihm vertraust. **Sieh dir vorher `.claude/settings.json`, die Ordner `.claude/hooks/`, `.claude/skills/` und `.claude/agents/` sowie `.mcp.json` an**, oder lass sie dir im normalen Chat erklären.
- Die Code-Plattform zeigt auf jeder Projektseite einen Hinweis, wenn ein Projekt solche Befehle mitbringt.
- Nutzt das Projekt diese Vorlage unverändert, gleicht `.claude/hooks/schutz.py` dem Download hier. Weicht es ab, frag die einreichende Einrichtung, warum.

## Ergänzend: der eingebaute Befehl /security-review

Claude Code bringt den Befehl `/security-review` mit. Er prüft die Änderungen, die noch nicht im Repository auf dem Server sind (Vergleich mit dem Hauptzweig dort), auf typische Lücken. Das ist ein guter kurzer Zwischencheck nach einem Arbeitstag. Vor einer Veröffentlichung ersetzt er nicht den gründlichen Durchgang mit dem Agenten `sicherheits-pruefer`.

## Grenzen

- Schutzregeln wirken nur in Claude Code: nicht im normalen Chat, nicht in anderen Werkzeugen und nicht bei Befehlen, die du selbst im Terminal eintippst.
- Die Regeln vergleichen Befehle wörtlich. Umwege, etwa ein Skript, das selbst eine Datei öffnet, fallen nicht darunter. Das Prüfskript erkennt typische Formate von Zugangsdaten, nicht jedes Passwort.
- Wer will, kann die Regeln abschalten. Sie schützen vor Versehen, nicht vor Absicht.
- Sie ersetzen weder den Sicherheitsdurchgang noch einen Menschen, der mitliest.
