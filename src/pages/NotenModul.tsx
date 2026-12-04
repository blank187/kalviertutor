import { lektionen } from '../data/notenLektionen'
import { useFortschritt } from '../fortschritt'

export function NotenModul() {
  const { daten } = useFortschritt()
  const naechste = lektionen.find((l) => !daten[`noten-${l.nr}`]?.bestanden)

  return (
    <article className="modul">
      <a href="#/" className="zurueck">← Alle Module</a>
      <h1>𝄞 Noten lesen</h1>
      <p>
        Du lernst Schritt für Schritt, Noten zu lesen und auf deinem Klavier zu finden. Jede Lektion
        erklärt dir zuerst das Neue, danach übst du. Die App hört über das Mikrofon zu, ob du die
        richtige Taste spielst.
      </p>
      <ol className="lektionsliste">
        {lektionen.map((l) => {
          const e = daten[`noten-${l.nr}`]
          const istNaechste = naechste?.nr === l.nr
          return (
            <li key={l.nr}>
              <a href={`#/noten/${l.nr}`} className={`lektion${istNaechste ? ' naechste' : ''}${e?.bestanden ? ' fertig' : ''}`}>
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
