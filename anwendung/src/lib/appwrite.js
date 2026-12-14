// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
// Schlanker Zugriff auf die Appwrite-Datenbank über die REST-Schnittstelle.
// Bewusst ohne Zusatzbibliothek (nur `fetch`), damit der Code überschaubar bleibt.
// Alle Abfragen sind auf EINE Einrichtung beschränkt (Mandantentrennung).

const SEITENGROESSE = 100; // Appwrite liefert höchstens 100 Zeilen je Abruf
const MAX_SEITEN = 50; // Obergrenze: 5000 Zeilen je Tabelle (Schutz vor Überlastung)

const kodiere = encodeURIComponent;

/** Holt ALLE Zeilen einer Tabelle für eine Einrichtung (seitenweise). */
export async function holeZeilen(konf, tabelle, einrichtungId, abrufen = fetch) {
  const zeilen = [];
  let letzte = null;

  for (let seite = 0; seite < MAX_SEITEN; seite++) {
    const abfragen = [
      { method: "equal", attribute: "einrichtung_id", values: [einrichtungId] },
      { method: "limit", values: [SEITENGROESSE] },
    ];
    if (letzte) abfragen.push({ method: "cursorAfter", values: [letzte] });

    const url = new URL(
      `${konf.endpoint}/tablesdb/${kodiere(konf.datenbank)}/tables/${kodiere(tabelle)}/rows`,
    );
    for (const a of abfragen) url.searchParams.append("queries[]", JSON.stringify(a));

    const antwort = await abrufen(url, {
      headers: {
        "X-Appwrite-Project": konf.projekt,
        "X-Appwrite-Key": konf.schluessel,
        Accept: "application/json",
      },
      cache: "no-store",
    });
    if (!antwort.ok) {
      // Keine Einzelheiten nach außen: Schlüssel/Adressen gehören nicht in Fehlermeldungen.
      throw new Error(`Appwrite-Abruf der Tabelle „${tabelle}“ fehlgeschlagen (HTTP ${antwort.status}).`);
    }
    const daten = await antwort.json();
    const neue = Array.isArray(daten.rows) ? daten.rows : [];
    zeilen.push(...neue);
    if (neue.length < SEITENGROESSE) break;
    letzte = neue[neue.length - 1].$id;
  }
  return zeilen;
}

/** Lädt alles, was für die Baumansicht nötig ist, parallel. */
export async function ladeOrganigramm(konf, abrufen = fetch) {
  const id = konf.einrichtungId;
  const [einrichtung, abteilungen, stellen, personen, besetzungen] = await Promise.all([
    holeEinrichtung(konf, id, abrufen),
    holeZeilen(konf, "abteilungen", id, abrufen),
    holeZeilen(konf, "stellen", id, abrufen),
    holeZeilen(konf, "personen", id, abrufen),
    holeZeilen(konf, "besetzungen", id, abrufen),
  ]);
  return { einrichtung, abteilungen, stellen, personen, besetzungen };
}

async function holeEinrichtung(konf, id, abrufen) {
  const url = `${konf.endpoint}/tablesdb/${kodiere(konf.datenbank)}/tables/einrichtungen/rows/${kodiere(id)}`;
  const antwort = await abrufen(url, {
    headers: { "X-Appwrite-Project": konf.projekt, "X-Appwrite-Key": konf.schluessel, Accept: "application/json" },
    cache: "no-store",
  });
  if (antwort.status === 404) return null;
  if (!antwort.ok) throw new Error(`Appwrite-Abruf der Einrichtung fehlgeschlagen (HTTP ${antwort.status}).`);
  return antwort.json();
}
