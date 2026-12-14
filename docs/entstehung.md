# Entstehung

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

## Ergebnis dieses Schritts

- Umsetzungsplan: `docs/umsetzungsplan.md`
- Namensvorschlag: **Wurzelwerk** (Kol 2,7), Alternativen im Plan.

## Entscheidungen (vorläufig – warten auf Bestätigung)

| Thema | Vorschlag | Begründung |
|---|---|---|
| Technik | Astro, Next.js, Appwrite (selbst gehostet), Rust | Ausdrücklicher Wunsch des Auftraggebers. **Weicht vom Standard in CLAUDE.md ab** (Flask/SQLite, kein Build-Schritt) – Bestätigung steht aus. |
| Rust zweimal | Ein Modul `kern`, übersetzt als WebAssembly (Browser) und als Appwrite-Funktion | Gleiche Regeln offline und auf dem Server. |
| Offline-Abgleich | Eigene Änderungs-Warteschlange + Rust-Funktion `sync`, Regel „spätere Änderung gewinnt“ pro Feld, Kreis-Schutz | Appwrite bietet keinen fertigen Offline-Abgleich fürs Web; eine eigene, einfache Lösung ist verständlicher als ein komplexes CRDT-Framework. |
| Personen vs. Stellen | Getrennte Tabellen | Unbesetzte Stellen und Mehrfachaufgaben möglich. |
| HR-Modus | Server-seitige Sperre über Appwrite-Rechte; Adapter-Prinzip, zuerst CSV | Sperre darf nicht nur in der Oberfläche liegen; CSV funktioniert mit fast jeder HR-Software. |

## Annahmen

- Die Wurzel „Jesus“ ist ein fester, nicht löschbarer Knoten; ihre Beschriftung ist evtl. anpassbar (offene Frage).
- Eine Installation dient zunächst einer Einrichtung; mehrere sind technisch über Appwrite-Teams vorbereitet.
- Hosting in der EU bzw. auf eigenem Server.
