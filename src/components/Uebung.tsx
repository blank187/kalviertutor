import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { aufgabenReihe, type Aufgabe, type Lektion } from '../data/notenLektionen'
import { Notenzeile } from './Notenzeile'
import { Klaviatur, type Markierung } from './Klaviatur'
import { bewerte, bewerteAkkord, ortTipp, type Bewertung } from '../musik/bewertung'
import { Mikrofon, type Empfindlichkeit, type Ereignis } from '../musik/tonerkennung'
import { midiName, stufe, stufeZuMidi, tonMidi, tonName } from '../musik/noten'
import { tonSpielen } from '../musik/klang'
import { useFortschritt } from '../fortschritt'

type Eingabe = 'mikrofon' | 'tasten'
const EINGABE_KEY = 'klaviertutor.eingabe'
const EMPF_KEY = 'klaviertutor.empfindlichkeit'
const EMPF_NAMEN: [Empfindlichkeit, string][] = [['normal', 'Normal'], ['hoch', 'Hoch'], ['sehr-hoch', 'Sehr hoch']]

/** Lautstärke als Anteil 0..1 auf einer dB-Skala (-70 dB bis -15 dB), damit auch leise Töne sichtbar sind */
function anzeigePegel(rms: number): number {
  const db = 20 * Math.log10(Math.max(rms, 1e-6))
  return Math.min(1, Math.max(0, (db + 70) / 55))
}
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
  const [hoere, setHoere] = useState<{ name: string | null; pegel: number; schwelle: number }>({ name: null, pegel: 0, schwelle: 0 })
  const [empf, setEmpf] = useState<Empfindlichkeit>(
    () => (localStorage.getItem(EMPF_KEY) as Empfindlichkeit | null) ?? 'hoch',
  )

  const [runde, setRunde] = useState(0)
  const aufgaben = useMemo(() => aufgabenReihe(lektion.uebung), [lektion, runde]) // eslint-disable-line react-hooks/exhaustive-deps
  const [index, setIndex] = useState(0)
  const [fehlversuche, setFehlversuche] = useState(0)
  const [richtigBeimErsten, setRichtigBeimErsten] = useState(0)
  const [schwierig, setSchwierig] = useState<Map<string, number>>(new Map())
  const [bewertung, setBewertung] = useState<(Bewertung & { gespielt: number[] }) | null>(null)
  // Bildschirm-Tasten bei Akkorden: angetippte Tasten sammeln
  const [auswahl, setAuswahl] = useState<number[]>([])
  const [fertig, setFertig] = useState(false)
  const { speichern } = useFortschritt()

  const mikro = useRef<Mikrofon | null>(null)
  const empfAendern = (e: Empfindlichkeit) => {
    localStorage.setItem(EMPF_KEY, e)
    setEmpf(e)
    if (mikro.current) mikro.current.empfindlichkeit = e
  }
  const sperre = useRef(false)
  const aufgabe: Aufgabe | undefined = aufgaben[index]
  const u = lektion.uebung
  const istAkkord = u.art === 'akkord'
  const aufgabenName = (a: Aufgabe) => a.name ?? a.toene.map(tonName).join('-')

  const antwort = useCallback(
    (gespielt: number[]) => {
      if (sperre.current || fertig || !aufgabe || gespielt.length === 0) return
      const b =
        u.art === 'akkord'
          ? bewerteAkkord(aufgabe, gespielt, eingabe === 'tasten' ? 'tasten' : 'mikrofon')
          : bewerte(u.art, { ton: aufgabe.toene[0], schluessel: aufgabe.schluessel }, gespielt[0])
      setBewertung({ ...b, gespielt })
      if (b.ergebnis === 'falsch') {
        if (fehlversuche === 0) {
          const name = aufgabenName(aufgabe)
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
        setAuswahl([])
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
    [aufgabe, aufgaben.length, eingabe, fehlversuche, fertig, index, lektion.nr, richtigBeimErsten, speichern, u.art],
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
    const m = new Mikrofon((localStorage.getItem(EMPF_KEY) as Empfindlichkeit | null) ?? 'hoch')
    let letzterName: string | null = null
    let letzterPegel = 0
    try {
      await m.starten((e: Ereignis) => {
        if (e.art === 'ton') antwortRef.current([e.midi])
        else if (e.art === 'akkord') {
          setHoere((h) => ({ ...h, name: e.toene.map(midiName).join(' ') }))
          antwortRef.current(e.toene)
        } else {
          const hoerbar = e.analyse.lautstaerke > e.schwelle
          const pegel = anzeigePegel(e.analyse.lautstaerke)
          if (m.modus === 'akkord') {
            // Bei Akkorden zeigt "Ich höre" den zuletzt erkannten Akkord
            if (Math.abs(pegel - letzterPegel) > 0.03) {
              letzterPegel = pegel
              setHoere((h) => ({ ...h, pegel, schwelle: anzeigePegel(e.schwelle) }))
            }
            return
          }
          const name = hoerbar && e.analyse.midi !== null ? midiName(e.analyse.midi) : null
          if (name !== letzterName || Math.abs(pegel - letzterPegel) > 0.03) {
            letzterName = name
            letzterPegel = pegel
            setHoere({ name, pegel, schwelle: anzeigePegel(e.schwelle) })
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

  // Mikrofon auf einzelne Töne oder Akkorde einstellen
  useEffect(() => {
    const m = mikro.current
    if (!m) return
    m.modus = istAkkord ? 'akkord' : 'ton'
    m.bereich = [stufeZuMidi(stufe(u.tastenVon)) - 5, stufeZuMidi(stufe(u.tastenBis)) + 5]
    m.zuruecksetzen()
  }, [istAkkord, u.tastenVon, u.tastenBis, mikroStatus])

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
    setAuswahl([])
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
          <p className="tipp">{istAkkord ? 'Diese Klänge' : 'Diese Noten'} solltest du dir noch einmal anschauen: <strong>{ueben.join(', ')}</strong></p>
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
  const zielMidis = aufgabe.toene.map(tonMidi)
  const zielName = aufgabenName(aufgabe)
  const zeigeHinweis = fehlversuche >= 2
  const markiert = new Map<number, Markierung>()
  for (const m of auswahl) markiert.set(m, 'info')
  if (bewertung) {
    for (const m of bewertung.gespielt) {
      const passt = bewertung.ergebnis !== 'falsch' || (istAkkord && zielMidis.includes(m))
      markiert.set(m, passt ? 'richtig' : 'falsch')
    }
  }
  if (zeigeHinweis && bewertung?.ergebnis !== 'richtig') for (const m of zielMidis) if (!markiert.has(m) || markiert.get(m) === 'falsch') markiert.set(m, 'hinweis')

  const farbe = bewertung?.ergebnis === 'richtig' || bewertung?.ergebnis === 'oktave' ? 'richtig' : undefined
  const tippen = (midi: number) => {
    tonSpielen(midi)
    if (!istAkkord) return antwort([midi])
    if (sperre.current) return
    // Akkord: Tasten sammeln, bis genug Töne angetippt sind
    const neu = auswahl.includes(midi) ? auswahl.filter((x) => x !== midi) : [...auswahl, midi]
    if (neu.length >= zielMidis.length) {
      setAuswahl([])
      antwort([...neu].sort((x, y) => x - y))
    } else {
      setAuswahl(neu)
      if (neu.length > 0) setBewertung(null)
    }
  }

  return (
    <section className="uebung" data-ziel={zielMidis.join(',')} data-von={stufe(u.tastenVon)} data-art={bewertung?.ergebnis ?? 'offen'}>
      <div className="fortschritt-leiste" aria-label={`Aufgabe ${index + 1} von ${aufgaben.length}`}>
        <div style={{ width: `${(index / aufgaben.length) * 100}%` }} />
      </div>
      <p className="aufgabe-text">
        {u.art === 'note'
          ? 'Spiele diese Note:'
          : u.art === 'akkord'
            ? `Spiele diese ${aufgabe.toene.length} Töne gleichzeitig${aufgabe.name ? ` (${aufgabe.name})` : ''}:`
            : 'Finde auf der Klaviatur:'}
      </p>

      {u.art === 'name' ? (
        <div className={`gross-name${farbe ? ' richtig' : ''}`}>{zielName}</div>
      ) : (
        <Notenzeile
          schluessel={u.anzeige}
          notenIn={aufgabe.schluessel}
          noten={[{ toene: aufgabe.toene, farbe, beschriftung: farbe || zeigeHinweis ? aufgabe.toene.map(tonName).join('-') : undefined }]}
          label={istAkkord ? 'Gesuchter Akkord' : 'Gesuchte Note'}
          maxHoehe={u.anzeige === 'beide' ? 230 : 160}
        />
      )}

      <div className={`rueckmeldung ${bewertung ? `r-${bewertung.ergebnis}` : ''}`} aria-live="polite">
        {bewertung ? (
          <>
            <strong>{bewertung.titel}</strong>
            {bewertung.text && <span>{bewertung.text}</span>}
            {zeigeHinweis && bewertung.ergebnis === 'falsch' && (
              <span className="hinweis-text">
                Hinweis: Gesucht {istAkkord ? 'sind' : 'ist ein'} <strong>{aufgabe.toene.map(tonName).join(', ')}</strong>.{' '}
                {istAkkord ? 'Die Tasten sind' : 'Die Taste ist'} unten orange markiert.
                {u.art === 'name' ? ` ${ortTipp(zielName)}` : ''}
              </span>
            )}
          </>
        ) : auswahl.length > 0 ? (
          <span className="leise">
            Angetippt: {auswahl.map(midiName).join(', ')} – noch {zielMidis.length - auswahl.length} {zielMidis.length - auswahl.length === 1 ? 'Taste' : 'Tasten'}
          </span>
        ) : eingabe === 'mikrofon' ? (
          <span className="leise">{istAkkord ? 'Schlag alle Tasten gleichzeitig an.' : 'Spiel die Taste auf deinem Klavier.'}</span>
        ) : (
          <span className="leise">{istAkkord ? 'Tippe nacheinander alle Tasten des Klangs an.' : 'Tippe die richtige Taste an.'}</span>
        )}
      </div>

      <Klaviatur
        von={stufe(u.tastenVon)}
        bis={stufe(u.tastenBis)}
        markiert={markiert}
        beschriften={u.art === 'name' ? 'keine' : 'c'}
        beiTaste={eingabe === 'tasten' ? tippen : undefined}
        hoehe={eingabe === 'tasten' ? 150 : 100}
        label={eingabe === 'tasten' ? 'Klaviatur zum Antippen' : 'Klaviatur'}
      />

      {eingabe === 'mikrofon' && (
        <>
          <div className="hoere">
            <span className={`mikro-punkt${hoere.pegel > hoere.schwelle ? ' aktiv' : ''}`} aria-hidden />
            <span>Ich höre: <strong>{hoere.name ?? '…'}</strong></span>
            <div className="pegel" title="Lautstärke am Mikrofon. Der Strich zeigt, ab wann ein Ton zählt.">
              <div className={hoere.pegel > hoere.schwelle ? 'laut' : ''} style={{ width: `${hoere.pegel * 100}%` }} />
              <span className="schwelle" style={{ left: `${hoere.schwelle * 100}%` }} />
            </div>
          </div>
          <div className="empfindlichkeit" role="radiogroup" aria-label="Empfindlichkeit des Mikrofons">
            <span>Empfindlichkeit:</span>
            {EMPF_NAMEN.map(([wert, text]) => (
              <button
                key={wert}
                role="radio"
                aria-checked={empf === wert}
                className={empf === wert ? 'aktiv' : ''}
                onClick={() => empfAendern(wert)}
              >
                {text}
              </button>
            ))}
          </div>
          <p className="klein">
            Wird ein Ton nicht erkannt? Stell die Empfindlichkeit höher. Werden Töne erkannt, die du nicht
            gespielt hast? Stell sie niedriger.
          </p>
        </>
      )}
      <button className="link" onClick={() => waehle(eingabe === 'mikrofon' ? 'tasten' : 'mikrofon')}>
        {eingabe === 'mikrofon' ? 'Lieber mit Bildschirm-Tasten üben' : 'Lieber mit meinem Klavier üben'}
      </button>
    </section>
  )
}
