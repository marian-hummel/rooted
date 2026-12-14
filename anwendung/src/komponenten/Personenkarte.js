// rooted – Organigramm für christliche Einrichtungen
// SPDX-License-Identifier: EUPL-1.2 (siehe LICENSE im Projektstamm)
//
// Eine Karte im Organigramm nach der Gestaltungsvorlage (docs/vorlagen/personenkarte.png):
// rundes Bild (Silhouette, solange kein Foto da ist), Vor- und Nachname fett,
// Position grau in Klammern. Die Abteilung zeigt sich als farbiger Ring.

function Silhouette() {
  // Platzhalter-Bild: Kopf und Schultern, rein dekorativ.
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">
      <circle cx="50" cy="50" r="50" fill="#505257" />
      <circle cx="50" cy="38" r="15" fill="#b3b3b3" />
      <path d="M22 78c0-11 12-17 28-17s28 6 28 17v2c0 2-1 3-3 3H25c-2 0-3-1-3-3z" fill="#b3b3b3" />
    </svg>
  );
}

export default function Personenkarte({ knoten, textUnbesetzt }) {
  const leer = knoten.personen.length === 0;
  const [erste, ...weitere] = knoten.personen;
  return (
    <div className={`karte${leer ? " unbesetzt" : ""}`} title={knoten.abteilungName || undefined}>
      <div className="bild" style={{ "--ring": knoten.farbe }}>
        <Silhouette />
      </div>
      {leer ? (
        <p className="name leise">{textUnbesetzt}</p>
      ) : (
        <p className="name">
          {erste.vorname}
          <br />
          {erste.nachname}
          {weitere.length > 0 && <span className="mehr"> +{weitere.length}</span>}
        </p>
      )}
      {knoten.titel && <p className="position">({knoten.titel})</p>}
    </div>
  );
}
