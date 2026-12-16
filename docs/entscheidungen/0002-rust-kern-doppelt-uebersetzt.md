# 0002 – Ein Rust-Kern, doppelt übersetzt

- **Status:** angenommen
- **Datum:** 14.12.2026

## Ausgangslage
Rechte und Baum-Regeln (kein Kreis, eine Leitung je Stelle, wer was darf) müssen im Browser (sofortige
Rückmeldung, auch offline) und auf dem Server (verbindlich) gleich gelten.

## Optionen
1. Die Regeln zweimal schreiben (TypeScript und Server-Sprache) und per Tests abgleichen.
2. Eine Sprache für beides, im Browser als WebAssembly.

## Entscheidung
Ein Modul `kern` in Rust: nativ in der Appwrite-Function, als WebAssembly (`kern-wasm`) in Browser und
Next.js-Server. Eigene Backend-Logik gibt es **nur** in Rust.

## Folgen
App und Server können sich nicht widersprechen. Rust-Build ist nötig (Function-Build ~4 Minuten); die
erzeugten Dateien (WASM, Fehlercodes, Zeilenrechte) werden in der CI auf Aktualität geprüft.
