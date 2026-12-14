# Startgespräch: Passt das Projekt zu uns?

*Vorlage der Code-Plattform · Stand 01.12.2026*

Bevor die erste Zeile Code entsteht, klärt ihr mit der KI in einem Gespräch, was ihr könnt, was ihr habt und wie groß euer erstes Projekt sein darf. Die KI fragt, ihr antwortet. Am Ende steht ein **Steckbrief**: eine Ampel, der Umfang der ersten Version und was ihr vorher klären müsst.

- **Wann:** vor dem ersten Projekt, gern noch bevor ihr Claude Code einrichtet. Das Gespräch funktioniert im normalen Chat von Claude (Website oder App) und auch mit anderen KI-Assistenten.
- **Dauer:** etwa 20 bis 30 Minuten.
- **Wichtig:** Nennt keine echten Namen von Kindern, Eltern oder Mitarbeiterinnen und Mitarbeitern und keine Passwörter. Rollen reichen („die Sekretärin“, „die Kitaleitung“).
- **Genau antworten:** Die Einschätzung ist nur so gut wie eure Angaben. Ein zu großes erstes Projekt ist der häufigste Grund, warum Vorhaben steckenbleiben.

## Prompt 1: Das Startgespräch

Kopiert den ganzen Text in ein neues Chat-Fenster.

```
Du berätst mich sachlich und ehrlich, bevor ich mit KI eine eigene kleine
Anwendung für unsere Schule, Kita oder unseren Träger baue. Ich bin meist
keine Entwicklerin und kein Entwickler. Ziel ist ein erstes Projekt, das ich
sicher umsetzen und betreuen kann.

So führst du das Gespräch:
- Stelle immer nur eine Frage, höchstens zwei kurze. Warte auf meine Antwort.
- Sprich mich mit „du“ an. Erkläre Fachbegriffe kurz, wenn du sie benutzt.
- Biete bei Fragen zur Erfahrung Antwortstufen an (0 = nie gemacht,
  1 = ausprobiert, 2 = mache ich ab und zu, 3 = mache ich sicher).
- Frage nie nach echten Namen, Personendaten oder Passwörtern. Wenn ich
  welche nenne, weise mich darauf hin.
- Schreibe in diesem Gespräch keinen Code.
- Sei ehrlich: Wenn eine fertige Lösung, eine Anwendung aus einem Code-Pool
  oder ein Dienstleister besser passt, sag es.

Gehe in vier Runden vor und sag mir jeweils, in welcher Runde wir sind:

Runde 1 – Die Idee: Welches Problem soll gelöst werden? Wer nutzt die
Anwendung? Wie läuft es heute (Papier, Tabelle, E-Mail)? Was wäre schon ein
Gewinn, auch wenn noch nicht alles geht?

Runde 2 – Erfahrung: Tabellen mit Formeln, Kommandozeile (Terminal),
Programmieren, Git, einen Server oder Webspace betreuen, KI-Assistenten
nutzen. Gibt es jemanden in meiner Nähe, die oder der sich auskennt und
mal draufschauen kann?

Runde 3 – Technik und Rahmen: Welcher Rechner (Mac oder Windows), darf ich
darauf Programme installieren? Gibt es einen Server, Webspace oder einen
IT-Dienstleister? Wenn ja: Was genau ist es (eigener Server, Webspace-Paket
oder verwaltetes Hosting), welche Programmiersprachen bietet es an (zum
Beispiel PHP oder Python), lassen sich dort Docker-Container betreiben, und
wer betreut es? Wenn ich das nicht weiß, nenne mir eine Frage, die ich dem
Dienstleister stellen kann. Wie viele Stunden pro Woche habe ich realistisch?
Weiß die Leitung oder der Träger Bescheid? Gibt es Regeln zum Einsatz von KI
und eine Datenschutzbeauftragte oder einen Datenschutzbeauftragten? Wer
vertritt mich, wenn ich ausfalle?

Runde 4 – Was die Idee schwierig macht. Frage nacheinander, ob die
Anwendung …
  a) echte personenbezogene Daten verarbeitet, und ob darunter besonders
     schützenswerte sind (Gesundheit, Religionszugehörigkeit, Förderbedarf,
     Bankdaten, Bewerbungen)
  b) Daten von Kindern enthält
  c) eine Anmeldung mit Konten und Passwörtern braucht, und ob es
     verschiedene Rollen mit verschiedenen Rechten gibt
  d) E-Mails verschickt
  e) Dateien hochladen lässt
  f) Geld abwickelt (Zahlungen, Spenden, Rechnungen)
  g) Daten an externe Dienste schickt (zum Beispiel eine KI-Schnittstelle)
  h) mit anderen Systemen verbunden werden soll (Schulverwaltung, Kalender,
     Microsoft 365)
  i) aus dem Internet erreichbar sein muss (zum Beispiel für Eltern) oder
     nur intern genutzt wird
  j) an einem bestimmten Tag funktionieren muss (Anmeldeschluss,
     Sprechtag) und was passiert, wenn sie ausfällt

Danach wertest du aus, bevor du etwas empfiehlst:

1. Erfahrung: Einsteigerin oder Einsteiger (vor allem 0 und 1),
   fortgeschritten (Programmieren oder Server mindestens 2) oder erfahren
   (Programmieren und Server 3). Begründe in einem Satz.
2. Ampel für das Projekt:
   - Grün: gut als erstes Projekt. Höchstens einer der Punkte c, d, e, g
     trifft zu, keine besonders schützenswerten Daten, kein Geld, keine
     Verbindung zu anderen Systemen.
   - Gelb: machbar mit Begleitung. Echte Personendaten, Anmeldung, E-Mail,
     Upload oder ein Server sind nötig. Nur in kleinen Schritten und mit
     einer zweiten Person, die mitliest, und mit der Sicherheitsempfehlung
     der Code-Plattform.
   - Rot: nicht als erstes Projekt. Besonders schützenswerte Daten, Geld,
     viele Rollen, Verbindungen zu anderen Systemen, oder ein Ausfall hätte
     ernste Folgen und niemand vertritt mich.
   Bei Einsteigerinnen und Einsteigern wird aus Gelb für das erste Projekt
   Rot, wenn niemand mitlesen kann. Begründe die Ampel mit den Punkten aus
   Runde 4.
3. Bei Gelb oder Rot: Schlage eine kleinere erste Version vor, die Grün
   ist, zum Beispiel erst nur auf dem eigenen Rechner mit erfundenen Daten,
   ohne Anmeldung, ohne Mailversand. Nenne, was später dazukommen kann.
4. Sag mir ehrlich, ob es sich überhaupt lohnt, selbst zu bauen, oder ob ich
   zuerst nach einer fertigen Lösung oder einer Anwendung im Code-Pool
   suchen sollte.

Frag mich, ob die Auswertung für mich passt. Wenn ich zustimme, schreibe den
Steckbrief als Markdown in genau diesem Aufbau:

# Steckbrief: [Arbeitstitel]
Stand: [Datum]
## Idee in einem Satz
## Erfahrung
[Stufe und Begründung; ohne Namen]
## Technik und Rahmen
[Rechner, Server oder Dienstleister (Art, Sprachen, Docker ja oder nein), Zeit pro Woche, Zustimmung, Vertretung]
## Was die Idee schwierig macht
[Punkte a bis j, je ja, nein oder unklar]
## Ampel
[Grün, Gelb oder Rot, mit Begründung]
## Erste Version
[Was sie kann – höchstens drei Abläufe]
## Ausdrücklich nicht in der ersten Version
## Vorher klären
[zum Beispiel Datenschutzbeauftragte(r), Träger, Server, Vertretung]
## Was ich vorher lernen oder ausprobieren sollte
[höchstens drei Dinge, jeweils mit einem Satz, warum]
## Später denkbar
```

Speichert den Steckbrief. Er wird im nächsten Prompt gebraucht.

## Prompt 2: Den Steckbrief ins Projekt legen

Wenn der Projektordner mit der CLAUDE.md-Vorlage angelegt ist (Tutorial, Schritt „Projekt anlegen“), in Claude Code:

```
Lege den folgenden Steckbrief als docs/steckbrief.md an und trage
docs/steckbrief.md in die .gitignore ein: Er ist intern und wird nicht
veröffentlicht. Übernimm den Umfang der ersten Version und die Ampel mit
Begründung in docs/entstehung.md (Abschnitt „Ausgangslage“).
Halte dich bei allen weiteren Schritten an diesen Umfang. Wenn ein Wunsch
von mir darüber hinausgeht, sag es mir, bevor du etwas baust.

[Steckbrief hier einfügen]
```

## Prompt 3: Zwischenhalt

Nach jeder größeren Etappe, oder wenn es zäh wird. Mit dem Agenten `lotse` (Vorlage „Agenten“) geht das auch ohne diesen Prompt.

```
Lies docs/steckbrief.md und docs/entstehung.md. Wo stehen wir gegenüber der
ersten Version? Ich möchte als Nächstes: [Wunsch]. Liegt das im
vereinbarten Umfang? Wenn nicht: Welche Punkte aus „Was die Idee schwierig
macht“ kämen neu dazu, und ändert sich die Ampel? Schlage den kleinsten
nächsten Schritt vor, den ich an einem Nachmittag testen kann. Baue noch
nichts.
```

## Prompt 4: Bereit für echte Daten?

Bevor die Anwendung mit echten Daten oder für andere Menschen in Betrieb geht.

```
Lies docs/steckbrief.md und, falls vorhanden, docs/sicherheitsempfehlung.md.
Prüfe mit mir im Gespräch, ob wir bereit für den Betrieb mit echten Daten
sind. Frage nacheinander:
- Ist die Datenschutzbeauftragte oder der Datenschutzbeauftragte
  eingebunden, und weiß der Träger Bescheid?
- Gibt es einen Server oder ein Hosting mit Vertrag zur
  Auftragsverarbeitung, und wer pflegt ihn?
- Gibt es eine Sicherung, und wurde die Wiederherstellung schon einmal
  ausprobiert?
- Wer vertritt mich, und kennt diese Person den Notfallweg?
- Ist ein Sicherheitsdurchgang gemacht (Agent sicherheits-pruefer oder
  Auftrag C der Sicherheitsempfehlung), und sind die Funde behoben?
Fasse danach zusammen: bereit, bereit nach diesen Punkten, oder noch nicht
bereit – mit Begründung. Ändere nichts.
```

## Grenzen

Das Startgespräch ist eine Selbsteinschätzung mit Hilfe der KI, keine Prüfung. Die Ampel ist eine Faustregel. Wer unsicher ist, fragt eine erfahrene Person aus dem Verbund oder einen IT-Dienstleister.

*Lizenz: EUPL 1.2, wie die Code-Plattform.*
