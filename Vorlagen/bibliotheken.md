# Bibliotheken: so wenig wie möglich, nichts Exotisches

*Vorlage der Code-Plattform · Stand 28.11.2026*

Eine Bibliothek (auch Abhängigkeit oder Paket) ist fertiger Code von anderen, den eure Anwendung mitbenutzt. Das spart Arbeit. Aber jede Bibliothek läuft mit allen Rechten eurer Anwendung: Sie sieht die Daten, die Zugangsdaten und den Server. Deshalb gilt im Code-Pool: **so wenig Fremdcode wie möglich, und nur Bekanntes, gut Gepflegtes.**

## Warum das wichtig ist

- **Verlassene Pakete:** Wird eine Bibliothek nicht mehr gepflegt, bleiben Sicherheitslücken für immer offen.
- **Gekaperte oder gefälschte Pakete:** Angreifer veröffentlichen Pakete mit fast gleichem Namen wie bekannte (Buchstabendreher, Bindestrich statt Unterstrich) oder übernehmen kleine Pakete, die nur eine Person pflegt.
- **Erfundene Namen:** KI-Assistenten schlagen manchmal Pakete vor, die es gar nicht gibt. Angreifer melden genau solche Namen an und warten, bis jemand sie installiert.
- **Jede Bibliothek bringt weitere mit.** Eine einzige Bibliothek kann zehn andere nachziehen, die ihr nie bewusst ausgewählt habt.

## Die Regel in sechs Punkten

1. **Zuerst die Standardbibliothek.** Was die Programmiersprache selbst mitbringt (bei Python zum Beispiel SQLite, CSV, E-Mail, Datum, JSON), braucht keine Bibliothek.
2. **Keine Bibliothek für Kleinigkeiten.** Was sich in wenigen verständlichen Zeilen selbst schreiben lässt, wird selbst geschrieben. **Ausnahme Sicherheit:** Passwörter hashen, HTML säubern und Verschlüsselung nie selbst bauen, dafür immer eine bewährte Bibliothek.
3. **Nur Verbreitetes und Gepflegtes.** Richtwerte: viele Nutzer (Downloads, abhängige Projekte), letzte Veröffentlichung innerhalb der letzten zwölf Monate, mehr als eine Person oder eine Organisation in der Pflege, öffentliches Repository.
4. **Namen genau prüfen.** Den Namen auf der offiziellen Seite nachschlagen (pypi.org, npmjs.com, packagist.org) und mit der Projektseite vergleichen. Nie direkt von einer Adresse oder aus einem fremden Repository installieren.
5. **Versionen exakt festlegen.** `requirements.txt` mit `==`, bei npm die `package-lock.json`, bei PHP die `composer.lock` mit ins Repository. Neue Versionen erst nach etwa 14 Tagen übernehmen, außer sie schließen eine Sicherheitslücke.
6. **Begründen und auflisten.** Jede Bibliothek steht mit Zweck und Lizenz in der README. Unproblematische Lizenzen: MIT, BSD, Apache-2.0, ISC, PSF, MPL-2.0, LGPL, EUPL. Bei GPL und AGPL vorher nachfragen. Ohne Lizenz: nicht verwenden.

## Bewährte Bausteine

Diese Bibliotheken sind weit verbreitet und werden seit Jahren gepflegt. Die Liste ist eine Orientierung, keine Pflicht. Sie ist bewusst kurz.

**Python**

| Zweck | Bibliothek |
|---|---|
| Webanwendung | Flask (klein), Django (groß, mit Verwaltungsoberfläche), FastAPI (Schnittstellen) |
| Webserver für den Betrieb | gunicorn, waitress (auch unter Windows) |
| Datenbank | SQLite ist eingebaut; für PostgreSQL psycopg; SQLAlchemy nur, wenn nötig |
| Formulare und Schutz vor fremden Formularen | Flask-WTF |
| Passwörter hashen | argon2-cffi |
| HTML von Nutzern säubern | nh3 |
| Markdown anzeigen | markdown-it-py, Markdown |
| Excel lesen und schreiben | openpyxl |
| PDF erzeugen | fpdf2, reportlab, WeasyPrint |
| Webadressen abrufen | requests, httpx |
| Einstellungen aus der .env | python-dotenv |
| Kalenderdateien | icalendar |

**JavaScript (Node.js)**

| Zweck | Bibliothek |
|---|---|
| Webanwendung | express, fastify |
| Sicherheits-Header, Bremse bei Fehlversuchen | helmet, express-rate-limit |
| Datenbank | better-sqlite3, pg |
| Passwörter hashen | argon2, bcrypt |
| HTML säubern | dompurify, sanitize-html |
| Mailversand | nodemailer |
| Datum | date-fns, dayjs |

**PHP**

| Zweck | Bibliothek |
|---|---|
| Mailversand | phpmailer/phpmailer, symfony/mailer |
| Vorlagen | twig/twig |
| HTML säubern | ezyang/htmlpurifier |
| Excel | phpoffice/phpspreadsheet |
| PDF | dompdf/dompdf, tecnickcom/tcpdf |

Im Browser braucht eine kleine Anwendung meist **kein** Framework: HTML, CSS und etwas einfaches JavaScript reichen oft.

## Was die Code-Plattform prüft

Bei jeder Einreichung und jedem neuen Stand liest die automatische Prüfung die Paketdateien (`requirements.txt`, `pyproject.toml`, `package.json`, `composer.json`) und zeigt euch unter „Meine Einreichungen“ **Hinweise**:

- Bibliotheken, die nicht auf ihrer Liste verbreiteter Bibliotheken stehen. Das ist kein Fehler, braucht aber eine Begründung in der README.
- Namen, die einer bekannten Bibliothek sehr ähneln. Das bitte genau prüfen.
- Versionen, die nicht exakt festgelegt sind, fehlende Lock-Dateien und Pakete, die direkt von einer Adresse geladen werden.
- Bekannte Sicherheitslücken in den Bibliotheken (Trivy).

Die Liste, mit der die Plattform vergleicht, ist umfangreicher als die Tabellen oben und enthält auch Bibliotheken, die andere automatisch mitbringen. Fehlt euch dort eine verbreitete Bibliothek, meldet euch beim Team der Code-Plattform.

## Prüfen lassen

Mit dem Agenten `bibliotheken-pruefer` (Vorlage „Agenten“) oder mit diesem Prompt:

```
Lies docs/bibliotheken.md. Prüfe alle Bibliotheken dieses Projekts nach der
Regel: Braucht es sie? Ist sie verbreitet und gepflegt? Stimmt der Name genau?
Ist die Version exakt festgelegt? Passt die Lizenz? Steht sie mit Zweck und
Lizenz in der README? Antworte mit einer Tabelle und einer Empfehlung je
Bibliothek. Installiere und ändere nichts.
```

*Lizenz: EUPL 1.2, wie die Code-Plattform.*
