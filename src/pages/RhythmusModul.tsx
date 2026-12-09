import { rhythmusLektionen } from '../data/rhythmusLektionen'
import { useFortschritt } from '../fortschritt'

export function RhythmusModul() {
  const { daten } = useFortschritt()
  const naechste = rhythmusLektionen.find((l) => !daten[`rhythmus-${l.nr}`]?.bestanden)

  return (
    <article className="modul">
      <a href="#/" className="zurueck">← Alle Module</a>
      <h1>♩ Takt und Rhythmus</h1>
      <p>
        Hier lernst du, wie lange Noten dauern und wie man im Takt bleibt. Jede Lektion erklärt dir
        zuerst das Neue, du kannst dir jedes Beispiel anhören. Danach spielst du Rhythmen zum Metronom,
        auf deinem Klavier oder durch Tippen auf dem Bildschirm.
      </p>
      <ol className="lektionsliste">
        {rhythmusLektionen.map((l) => {
          const e = daten[`rhythmus-${l.nr}`]
          const istNaechste = naechste?.nr === l.nr
          return (
            <li key={l.nr}>
              <a href={`#/rhythmus/${l.nr}`} className={`lektion${istNaechste ? ' naechste' : ''}${e?.bestanden ? ' fertig' : ''}`}>
                <span className="nr" aria-hidden>{e?.bestanden ? '✓' : l.nr}</span>
                <span className="text">
                  <strong>{l.titel}</strong>
                  <span>{l.ziel}</span>
                </span>
                {istNaechste && <span className="status status-bald">Weiter hier</span>}
                {e && <span className="beste">{Math.round(e.beste * 100)} %</span>}
              </a>
            </li>
          )
        })}
      </ol>
    </article>
  )
}
