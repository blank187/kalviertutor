import { useEffect, useRef, useState } from 'react'
import { rhythmusLektionen, type RhythmusErklaerung, type RhythmusLektion } from '../data/rhythmusLektionen'
import { RhythmusZeile } from '../components/RhythmusZeile'
import { RhythmusUebung } from '../components/RhythmusUebung'
import { leseMuster } from '../musik/rhythmus'
import { spieleMuster, type Ablauf } from '../musik/metronom'
import { audioKontext } from '../musik/klang'

/** Rhythmus-Beispiel mit „Anhören“: zählt vor, spielt mit Metronom und zeigt, wo man gerade ist */
function Beispiel({ erklaerung, lektion }: { erklaerung: RhythmusErklaerung; lektion: RhythmusLektion }) {
  const muster = leseMuster(erklaerung.muster!, erklaerung.taktart ?? lektion.taktart)
  const [marke, setMarke] = useState<number | null>(null)
  const [zaehler, setZaehler] = useState('')
  const [laeuft, setLaeuft] = useState(false)
  const ablauf = useRef<Ablauf | null>(null)

  useEffect(() => {
    if (!laeuft) return
    const c = audioKontext()
    let rahmen = 0
    const tick = () => {
      const a = ablauf.current
      if (!a) return
      const jetzt = c.currentTime - (c.outputLatency || c.baseLatency || 0)
      const proTakt = muster.taktart[0]
      if (jetzt < a.beginn) {
        const s = Math.floor((jetzt - a.vorzaehlBeginn) / a.schlag)
        setZaehler(s >= 0 ? `Vorzählen: ${s + 1}` : '')
      } else {
        const pos = (jetzt - a.beginn) / a.schlag
        setMarke(Math.min(pos, muster.laenge))
        setZaehler(pos < muster.laenge ? String((Math.floor(pos) % proTakt) + 1) : '')
      }
      if (jetzt > a.ende + 0.3) {
        setLaeuft(false)
        setMarke(null)
        setZaehler('')
        ablauf.current = null
        return
      }
      rahmen = requestAnimationFrame(tick)
    }
    rahmen = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(rahmen)
  }, [laeuft, muster.laenge, muster.taktart])

  useEffect(() => () => ablauf.current?.stoppen(), [])

  return (
    <>
      <RhythmusZeile muster={muster} marke={marke} label={`Rhythmus-Beispiel ${erklaerung.muster}`} />
      <div className="beispiel-leiste">
        <button
          className="knopf zweitrangig anhoeren"
          onClick={() => {
            ablauf.current?.stoppen()
            if (laeuft) {
              ablauf.current = null
              setLaeuft(false)
              setMarke(null)
              setZaehler('')
              return
            }
            ablauf.current = spieleMuster(muster, lektion.tempo, { vorzaehlen: true, klicks: true, toene: true })
            setLaeuft(true)
          }}
        >
          {laeuft ? '■ Stopp' : '🔊 Anhören'}
        </button>
        <span className="beispiel-zaehler" aria-live="off">{zaehler}</span>
      </div>
    </>
  )
}

export function RhythmusLektionSeite({ lektion }: { lektion: RhythmusLektion }) {
  const [seite, setSeite] = useState(0)
  const [phase, setPhase] = useState<'erklaerung' | 'uebung'>('erklaerung')
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [seite, phase])
  const e = lektion.erklaerungen[seite]
  const letzte = seite === lektion.erklaerungen.length - 1
  const naechste = rhythmusLektionen.find((l) => l.nr === lektion.nr + 1)

  return (
    <article className={`lektion-seite${phase === 'uebung' ? ' kompakt' : ''}`}>
      <a href="#/rhythmus" className="zurueck">← Takt und Rhythmus</a>
      <p className="lektion-nr">Lektion {lektion.nr}</p>
      <h1>{lektion.titel}</h1>

      {phase === 'erklaerung' ? (
        <>
          <div className="punkte" aria-label={`Seite ${seite + 1} von ${lektion.erklaerungen.length}`}>
            {lektion.erklaerungen.map((_, i) => (
              <span key={i} className={i === seite ? 'aktiv' : i < seite ? 'gesehen' : ''} />
            ))}
            <span className="uebung-punkt">Übung</span>
          </div>
          <section className="erklaerung" key={seite}>
            <h2>{e.titel}</h2>
            {e.text.map((t) => (
              <p key={t}>{t}</p>
            ))}
            {e.muster && <Beispiel key={`${seite}`} erklaerung={e} lektion={lektion} />}
            {e.tipp && <p className="tipp"><strong>Tipp:</strong> {e.tipp}</p>}
          </section>
          <div className="knoepfe">
            {seite > 0 && (
              <button className="knopf zweitrangig" onClick={() => setSeite(seite - 1)}>Zurück</button>
            )}
            <button className="knopf" onClick={() => (letzte ? setPhase('uebung') : setSeite(seite + 1))}>
              {letzte ? 'Zur Übung' : 'Weiter'}
            </button>
          </div>
        </>
      ) : (
        <RhythmusUebung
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
