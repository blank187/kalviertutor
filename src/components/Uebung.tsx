import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { aufgabenReihe, type Aufgabe, type Lektion } from '../data/notenLektionen'
import { Notenzeile } from './Notenzeile'
import { Klaviatur, type Markierung } from './Klaviatur'
import { bewerte, ortTipp, type Bewertung } from '../musik/bewertung'
import { Mikrofon, MIN_LAUTSTAERKE, type Ereignis } from '../musik/tonerkennung'
import { buchstabe, midiName, stufe, stufeZuMidi } from '../musik/noten'
import { tonSpielen } from '../musik/klang'
import { useFortschritt } from '../fortschritt'

type Eingabe = 'mikrofon' | 'tasten'
const EINGABE_KEY = 'klaviertutor.eingabe'
const BESTANDEN_AB = 0.8

interface Props {
  lektion: Lektion
  naechste?: Lektion
  zurErklaerung: () => void
}

export function Uebung({ lektion, naechste, zurErklaerung }: Props) {
  const [eingabe, setEingabe] = useState<Eingabe | null>(
    () => (localStorage.getItem(EINGABE_KEY) as Eingabe | null) ?? null,
  )
  const [mikroStatus, setMikroStatus] = useState<'aus' | 'startet' | 'an' | 'fehler'>('aus')
  const [mikroFehler, setMikroFehler] = useState('')
  const [hoere, setHoere] = useState<{ name: string | null; pegel: number }>({ name: null, pegel: 0 })

  const [runde, setRunde] = useState(0)
  const aufgaben = useMemo(() => aufgabenReihe(lektion.uebung), [lektion, runde]) // eslint-disable-line react-hooks/exhaustive-deps
  const [index, setIndex] = useState(0)
  const [fehlversuche, setFehlversuche] = useState(0)
  const [richtigBeimErsten, setRichtigBeimErsten] = useState(0)
  const [schwierig, setSchwierig] = useState<Map<string, number>>(new Map())
  const [bewertung, setBewertung] = useState<(Bewertung & { gespielt: number }) | null>(null)
  const [fertig, setFertig] = useState(false)
  const { speichern } = useFortschritt()

  const mikro = useRef<Mikrofon | null>(null)
  const sperre = useRef(false)
  const aufgabe: Aufgabe | undefined = aufgaben[index]
  const u = lektion.uebung

  const antwort = useCallback(
    (midi: number) => {
      if (sperre.current || fertig || !aufgabe) return
      const b = bewerte(u.art, aufgabe, midi)
      setBewertung({ ...b, gespielt: midi })
      if (b.ergebnis === 'falsch') {
        if (fehlversuche === 0) {
          const name = buchstabe(aufgabe.stufe)
          setSchwierig((m) => new Map(m).set(name, (m.get(name) ?? 0) + 1))
        }
        setFehlversuche((f) => f + 1)
        return
      }
      // richtig (auch in der falschen Oktave)
      sperre.current = true
      const ersterVersuch = fehlversuche === 0
      if (ersterVersuch) setRichtigBeimErsten((r) => r + 1)
      window.setTimeout(() => {
        sperre.current = false
        mikro.current?.zuruecksetzen()
        setBewertung(null)
        setFehlversuche(0)
        if (index + 1 >= aufgaben.length) {
          const gesamt = richtigBeimErsten + (ersterVersuch ? 1 : 0)
          const anteil = gesamt / aufgaben.length
          speichern(`noten-${lektion.nr}`, anteil, anteil >= BESTANDEN_AB)
          setFertig(true)
        } else {
          setIndex(index + 1)
        }
      }, b.ergebnis === 'oktave' ? 2200 : 1300)
    },
    [aufgabe, aufgaben.length, fehlversuche, fertig, index, lektion.nr, richtigBeimErsten, speichern, u.art],
  )

  // Immer die aktuelle Antwort-Funktion für das Mikrofon verwenden
  const antwortRef = useRef(antwort)
  useEffect(() => {
    antwortRef.current = antwort
  }, [antwort])

  const mikroStarten = useCallback(async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setMikroStatus('fehler')
      setMikroFehler('Dein Browser erlaubt hier keinen Zugriff aufs Mikrofon. Öffne die App in Safari (iPhone) oder Chrome (Android), oder übe mit den Bildschirm-Tasten.')
      return
    }
    setMikroStatus('startet')
    const m = new Mikrofon()
    let letzterName: string | null = null
    let letzterPegel = 0
    try {
      await m.starten((e: Ereignis) => {
        if (e.art === 'ton') antwortRef.current(e.midi)
        else {
          const name = e.analyse.midi !== null ? midiName(e.analyse.midi) : null
          const pegel = Math.min(1, e.analyse.lautstaerke / 0.08)
          if (name !== letzterName || Math.abs(pegel - letzterPegel) > 0.05) {
            letzterName = name
            letzterPegel = pegel
            setHoere({ name, pegel })
          }
        }
      })
      mikro.current = m
      setMikroStatus('an')
    } catch (err) {
      m.stoppen()
      setMikroStatus('fehler')
      const name = (err as DOMException)?.name
      setMikroFehler(
        name === 'NotAllowedError'
          ? 'Du hast den Zugriff aufs Mikrofon nicht erlaubt. Du kannst ihn in den Einstellungen deines Browsers für diese Seite erlauben. Oder du übst mit den Bildschirm-Tasten.'
          : name === 'NotFoundError'
            ? 'Es wurde kein Mikrofon gefunden. Übe einfach mit den Bildschirm-Tasten.'
            : 'Das Mikrofon konnte nicht gestartet werden. Versuch es noch einmal oder übe mit den Bildschirm-Tasten.',
      )
    }
  }, [])

  useEffect(() => () => mikro.current?.stoppen(), [])

  const waehle = (e: Eingabe) => {
    localStorage.setItem(EINGABE_KEY, e)
    setEingabe(e)
    if (e === 'tasten') {
      mikro.current?.stoppen()
      mikro.current = null
      setMikroStatus('aus')
    }
  }

  const nochmal = () => {
    setRunde((r) => r + 1)
    setIndex(0)
    setFehlversuche(0)
    setRichtigBeimErsten(0)
    setSchwierig(new Map())
    setBewertung(null)
    setFertig(false)
    mikro.current?.zuruecksetzen()
  }

  // ---------- Auswahl der Eingabe ----------
  if (eingabe === null || (eingabe === 'mikrofon' && mikroStatus !== 'an')) {
    return (
      <section className="uebung-start">
        <h2>Wie möchtest du üben?</h2>
        <button
          className="wahl"
          onClick={() => {
            waehle('mikrofon')
            void mikroStarten()
          }}
          disabled={mikroStatus === 'startet'}
        >
          <span className="symbol" aria-hidden>🎹</span>
          <span className="text">
            <strong>Mit meinem Klavier</strong>
            <span>Die App hört über das Mikrofon zu. Stell dein Handy aufs Notenpult.</span>
          </span>
        </button>
        <button className="wahl" onClick={() => waehle('tasten')}>
          <span className="symbol" aria-hidden>📱</span>
          <span className="text">
            <strong>Mit den Bildschirm-Tasten</strong>
            <span>Du tippst die Tasten direkt auf dem Handy an.</span>
          </span>
        </button>
        {mikroStatus === 'startet' && <p className="hinweis">Mikrofon wird gestartet. Bitte erlaube den Zugriff, wenn du gefragt wirst.</p>}
        {mikroStatus === 'fehler' && <p className="hinweis fehler">{mikroFehler}</p>}
        <p className="klein">Die Aufnahme bleibt auf deinem Handy und wird nirgendwohin geschickt.</p>
      </section>
    )
  }

  // ---------- Ergebnis ----------
  if (fertig) {
    const anteil = richtigBeimErsten / aufgaben.length
    const bestanden = anteil >= BESTANDEN_AB
    const ueben = [...schwierig.entries()].sort((a, b) => b[1] - a[1]).map(([n]) => n)
    return (
      <section className="ergebnis">
        <div className="ergebnis-zahl">{richtigBeimErsten} / {aufgaben.length}</div>
        <p>beim ersten Versuch richtig</p>
        <h2>{anteil === 1 ? 'Perfekt! 🎉' : bestanden ? 'Geschafft! 👏' : 'Gut geübt!'}</h2>
        <p>
          {bestanden
            ? 'Du hast diese Lektion bestanden.'
            : `Für diese Lektion brauchst du mindestens ${Math.ceil(aufgaben.length * BESTANDEN_AB)} richtige beim ersten Versuch. Übung macht den Meister, probier es gleich noch einmal!`}
        </p>
        {ueben.length > 0 && (
          <p className="tipp">Diese Noten solltest du dir noch einmal anschauen: <strong>{ueben.join(', ')}</strong></p>
        )}
        <div className="knoepfe">
          <button className={`knopf${bestanden ? ' zweitrangig' : ''}`} onClick={nochmal}>Nochmal üben</button>
          {bestanden && naechste && (
            <a className="knopf" href={`#/noten/${naechste.nr}`}>Nächste Lektion</a>
          )}
          {bestanden && !naechste && (
            <a className="knopf" href="#/noten">Zur Übersicht</a>
          )}
        </div>
        <button className="link" onClick={zurErklaerung}>Erklärung noch einmal ansehen</button>
      </section>
    )
  }

  if (!aufgabe) return null

  // ---------- Aufgabe ----------
  const zielMidi = stufeZuMidi(aufgabe.stufe)
  const zielName = buchstabe(aufgabe.stufe)
  const zeigeHinweis = fehlversuche >= 2
  const markiert = new Map<number, Markierung>()
  if (bewertung) {
    markiert.set(bewertung.gespielt, bewertung.ergebnis === 'falsch' ? 'falsch' : 'richtig')
  }
  if (zeigeHinweis && bewertung?.ergebnis !== 'richtig') markiert.set(zielMidi, 'hinweis')

  const farbe = bewertung?.ergebnis === 'richtig' || bewertung?.ergebnis === 'oktave' ? 'richtig' : undefined

  return (
    <section className="uebung" data-ziel={zielMidi} data-von={stufe(u.tastenVon)} data-art={bewertung?.ergebnis ?? "offen"}>
      <div className="fortschritt-leiste" aria-label={`Aufgabe ${index + 1} von ${aufgaben.length}`}>
        <div style={{ width: `${(index / aufgaben.length) * 100}%` }} />
      </div>
      <p className="aufgabe-text">
        {u.art === 'note' ? 'Spiele diese Note:' : 'Finde auf der Klaviatur:'}
      </p>

      {u.art === 'note' ? (
        <Notenzeile
          schluessel={u.anzeige}
          notenIn={aufgabe.schluessel}
          noten={[{ stufe: aufgabe.stufe, farbe, beschriftung: farbe || zeigeHinweis ? zielName : undefined }]}
          label="Gesuchte Note"
          maxHoehe={u.anzeige === 'beide' ? 230 : 160}
        />
      ) : (
        <div className={`gross-name${farbe ? ' richtig' : ''}`}>{zielName}</div>
      )}

      <div className={`rueckmeldung ${bewertung ? `r-${bewertung.ergebnis}` : ''}`} aria-live="polite">
        {bewertung ? (
          <>
            <strong>{bewertung.titel}</strong>
            {bewertung.text && <span>{bewertung.text}</span>}
            {zeigeHinweis && bewertung.ergebnis === 'falsch' && (
              <span className="hinweis-text">
                Hinweis: Gesucht ist ein <strong>{zielName}</strong>. Die Taste ist unten orange markiert.
                {u.art === 'note' ? '' : ` ${ortTipp(zielName)}`}
              </span>
            )}
          </>
        ) : eingabe === 'mikrofon' ? (
          <span className="leise">Spiel die Taste auf deinem Klavier.</span>
        ) : (
          <span className="leise">Tippe die richtige Taste an.</span>
        )}
      </div>

      <Klaviatur
        von={stufe(u.tastenVon)}
        bis={stufe(u.tastenBis)}
        markiert={markiert}
        beschriften={u.art === 'name' ? 'keine' : 'c'}
        beiTaste={
          eingabe === 'tasten'
            ? (midi) => {
                tonSpielen(midi)
                antwort(midi)
              }
            : undefined
        }
        hoehe={eingabe === 'tasten' ? 150 : 100}
        label={eingabe === 'tasten' ? 'Klaviatur zum Antippen' : 'Klaviatur'}
      />

      {eingabe === 'mikrofon' && (
        <div className="hoere">
          <span className={`mikro-punkt${hoere.pegel * 0.08 > MIN_LAUTSTAERKE ? ' aktiv' : ''}`} aria-hidden />
          <span>Ich höre: <strong>{hoere.name ?? '…'}</strong></span>
          <div className="pegel"><div style={{ width: `${hoere.pegel * 100}%` }} /></div>
        </div>
      )}
      <button className="link" onClick={() => waehle(eingabe === 'mikrofon' ? 'tasten' : 'mikrofon')}>
        {eingabe === 'mikrofon' ? 'Lieber mit Bildschirm-Tasten üben' : 'Lieber mit meinem Klavier üben'}
      </button>
    </section>
  )
}
