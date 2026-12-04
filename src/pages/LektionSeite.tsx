import { useEffect, useState } from 'react'
import { lektionen, type Lektion } from '../data/notenLektionen'
import { Notenzeile } from '../components/Notenzeile'
import { Klaviatur, markiere } from '../components/Klaviatur'
import { Uebung } from '../components/Uebung'
import { stufe } from '../musik/noten'

export function LektionSeite({ lektion }: { lektion: Lektion }) {
  const [seite, setSeite] = useState(0)
  const [phase, setPhase] = useState<'erklaerung' | 'uebung'>('erklaerung')
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [seite, phase])
  const e = lektion.erklaerungen[seite]
  const letzte = seite === lektion.erklaerungen.length - 1
  const naechste = lektionen.find((l) => l.nr === lektion.nr + 1)

  return (
    <article className={`lektion-seite${phase === 'uebung' ? ' kompakt' : ''}`}>
      <a href="#/noten" className="zurueck">← Noten lesen</a>
      <p className="lektion-nr">Lektion {lektion.nr}</p>
      <h1>{lektion.titel}</h1>

      {phase === 'erklaerung' ? (
        <>
          <div className="punkte" aria-label={`Seite ${seite + 1} von ${lektion.erklaerungen.length}`}>
            {lektion.erklaerungen.map((_, i) => (
              <span key={i} className={i === seite ? 'aktiv' : i < seite ? 'gesehen' : ''} />
            ))}
            <span className={'uebung-punkt'}>Übung</span>
          </div>
          <section className="erklaerung" key={seite}>
            <h2>{e.titel}</h2>
            {e.text.map((t) => (
              <p key={t}>{t}</p>
            ))}
            {e.bild && (
              <Notenzeile
                schluessel={e.bild.schluessel}
                notenIn={e.bild.notenIn}
                noten={e.bild.noten.map((n) => ({ stufe: stufe(n) }))}
                beschriften={e.bild.beschriften}
                label={`Noten: ${e.bild.noten.join(', ')}`}
              />
            )}
            {e.tasten && (
              <Klaviatur
                von={stufe(e.tasten.von)}
                bis={stufe(e.tasten.bis)}
                markiert={markiere((e.tasten.markiert ?? []).map(stufe), 'info')}
                beschriften={e.tasten.beschriften}
              />
            )}
            {e.tipp && <p className="tipp"><strong>Tipp:</strong> {e.tipp}</p>}
          </section>
          <div className="knoepfe">
            {seite > 0 && (
              <button className="knopf zweitrangig" onClick={() => setSeite(seite - 1)}>Zurück</button>
            )}
            <button
              className="knopf"
              onClick={() => (letzte ? setPhase('uebung') : setSeite(seite + 1))}
            >
              {letzte ? 'Zur Übung' : 'Weiter'}
            </button>
          </div>
        </>
      ) : (
        <Uebung
          key={lektion.nr}
          lektion={lektion}
          naechste={naechste}
          zurErklaerung={() => {
            setSeite(0)
            setPhase('erklaerung')
          }}
        />
      )}
    </article>
  )
}
