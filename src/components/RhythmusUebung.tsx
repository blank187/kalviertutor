import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { RhythmusLektion } from '../data/rhythmusLektionen'
import { RhythmusZeile, type RhythmusFarbe } from './RhythmusZeile'
import { bewerteRhythmus, leseMuster, verzoegerung, zaehlzeit, type RhythmusErgebnis } from '../musik/rhythmus'
import { spieleMuster, type Ablauf } from '../musik/metronom'
import { audioKontext, tippZeit } from '../musik/klang'
import { RhythmusMikrofon } from '../musik/rhythmusMikrofon'
import { useFortschritt } from '../fortschritt'

type Eingabe = 'mikrofon' | 'tippen'
const EINGABE_KEY = 'klaviertutor.rhythmus.eingabe'
const BESTANDEN_AB = 0.8
/** Höchstens so viel gleichbleibende Verzögerung wird herausgerechnet */
const MAX_VERZOEGERUNG: Record<Eingabe, number> = { mikrofon: 0.25, tippen: 0.12 }

type Phase = 'bereit' | 'vorzaehlen' | 'spielen' | 'auswertung'

interface Props {
  lektion: RhythmusLektion
  naechste?: RhythmusLektion
  zurErklaerung: () => void
}

/** Muster der Übung in zufälliger Reihenfolge, ohne direkte Wiederholung (wenn möglich) */
function musterReihe(muster: string[], anzahl: number): string[] {
  const reihe: string[] = []
  let beutel: string[] = []
  while (reihe.length < anzahl) {
    if (beutel.length === 0) beutel = [...muster]
    const moeglich = beutel.filter((m) => m !== reihe[reihe.length - 1])
    const auswahl = moeglich.length ? moeglich : beutel
    const m = auswahl[Math.floor(Math.random() * auswahl.length)]
    beutel.splice(beutel.indexOf(m), 1)
    reihe.push(m)
  }
  return reihe
}

const STATUS_TEXT = { frueh: 'zu früh', spaet: 'zu spät', fehlt: 'nicht gehört' }

/** Kurze, verständliche Rückmeldung zu einem Versuch */
function rueckmeldung(e: RhythmusErgebnis, ortVon: (i: number) => string): { titel: string; text: string } {
  if (e.richtig) return { titel: 'Genau im Takt! 🎉', text: 'Alle Noten kamen zur richtigen Zeit.' }
  const fehler = e.noten.map((n, i) => ({ ...n, i })).filter((n) => n.status !== 'genau')
  const zaehle = (s: string) => fehler.filter((f) => f.status === s).length
  const teile: string[] = []
  const frueh = zaehle('frueh')
  const spaet = zaehle('spaet')
  const fehlt = zaehle('fehlt')
  if (frueh) teile.push(`${frueh} ${frueh === 1 ? 'Note' : 'Noten'} zu früh`)
  if (spaet) teile.push(`${spaet} ${spaet === 1 ? 'Note' : 'Noten'} zu spät`)
  if (fehlt) teile.push(`${fehlt} ${fehlt === 1 ? 'Note' : 'Noten'} nicht gehört`)
  if (e.zuviel.length) teile.push(`${e.zuviel.length} ${e.zuviel.length === 1 ? 'Anschlag' : 'Anschläge'} zu viel`)
  const erster = fehler[0]
  let text = erster ? `Die Note auf ${ortVon(erster.i)} war ${STATUS_TEXT[erster.status as keyof typeof STATUS_TEXT]}.` : ''
  if (frueh > spaet && frueh >= 2) text += ' Du warst oft zu schnell. Lass dir Zeit und warte auf den Klick.'
  else if (spaet > frueh && spaet >= 2) text += ' Du warst oft etwas spät. Zähl innerlich mit und spiel genau mit dem Klick.'
  else if (e.zuviel.length && !fehler.length) text = 'Spiel nur dort, wo eine Note steht. In Pausen und bei langen Noten weiterzählen, aber nicht anschlagen.'
  if (fehlt && !frueh && !spaet && !e.zuviel.length) text += ' Hast du laut genug gespielt?'
  return { titel: teile.join(', '), text }
}

export function RhythmusUebung({ lektion, naechste, zurErklaerung }: Props) {
  const [eingabe, setEingabe] = useState<Eingabe | null>(() => (localStorage.getItem(EINGABE_KEY) as Eingabe | null) ?? null)
  const [mikroStatus, setMikroStatus] = useState<'aus' | 'startet' | 'an' | 'fehler'>('aus')
  const [mikroFehler, setMikroFehler] = useState('')
  const [langsam, setLangsam] = useState(false)
  const tempo = Math.round(lektion.tempo * (langsam ? 0.8 : 1))

  const [runde, setRunde] = useState(0)
  const reihe = useMemo(() => musterReihe(lektion.uebung.muster, lektion.uebung.anzahl), [lektion, runde]) // eslint-disable-line react-hooks/exhaustive-deps
  const [index, setIndex] = useState(0)
  const [versuche, setVersuche] = useState(0)
  const [richtigBeimErsten, setRichtigBeimErsten] = useState(0)
  const [fertig, setFertig] = useState(false)
  const [phase, setPhase] = useState<Phase>('bereit')
  const [ergebnis, setErgebnis] = useState<RhythmusErgebnis | null>(null)
  const [treffer, setTreffer] = useState<number[]>([]) // gespielte Zeitpunkte in Schlägen (für die Anzeige)
  const [marke, setMarke] = useState<number | null>(null)
  const [zaehler, setZaehler] = useState<string>('')
  const [blitz, setBlitz] = useState(0)
  const { speichern } = useFortschritt()

  const muster = useMemo(() => leseMuster(reihe[index] ?? reihe[0], lektion.taktart), [reihe, index, lektion.taktart])
  const ablauf = useRef<Ablauf | null>(null)
  // Zeiten der Noten (performance.now) für automatische Tests
  const [notenZeiten, setNotenZeiten] = useState('')
  // true: nur vorspielen, nicht auswerten
  const [nurHoeren, setNurHoeren] = useState(false)
  const gespielt = useRef<number[]>([])
  const mikro = useRef<RhythmusMikrofon | null>(null)
  const phaseRef = useRef<Phase>('bereit')
  useEffect(() => {
    phaseRef.current = phase
  }, [phase])

  const stoppeAblauf = useCallback(() => {
    ablauf.current?.stoppen()
    ablauf.current = null
    setMarke(null)
    setZaehler('')
  }, [])

  useEffect(
    () => () => {
      ablauf.current?.stoppen()
      mikro.current?.stoppen()
    },
    [],
  )

  /** Ein Anschlag (Tippen oder Mikrofon), Zeit auf der Audio-Uhr */
  const anschlag = useCallback((zeit: number) => {
    const a = ablauf.current
    if (!a || (phaseRef.current !== 'vorzaehlen' && phaseRef.current !== 'spielen')) return
    // Während des Vorzählens zählt nur ein (zu) früher erster Ton
    if (zeit < a.beginn - 0.5 * a.schlag) return
    gespielt.current.push(zeit)
    setBlitz((b) => b + 1)
  }, [])

  const abspielen = (hoeren: boolean) => {
    stoppeAblauf()
    gespielt.current = []
    setTreffer([])
    setErgebnis(null)
    mikro.current?.zuruecksetzen()
    const a = spieleMuster(muster, tempo, { vorzaehlen: true, klicks: true, toene: hoeren })
    ablauf.current = a
    const c = audioKontext()
    setNotenZeiten(hoeren ? '' : a.notenZeiten.map((t) => Math.round(performance.now() + (t - c.currentTime) * 1000)).join(','))
    setNurHoeren(hoeren)
    phaseRef.current = 'vorzaehlen'
    setPhase('vorzaehlen')
  }
  const starten = () => abspielen(false)
  const anhoeren = () => abspielen(true)

  const auswerten = () => {
    const a = ablauf.current
    if (!a) return
    if (nurHoeren) {
      stoppeAblauf()
      setNurHoeren(false)
      setPhase('bereit')
      return
    }
    const roh = [...gespielt.current]
    const v = verzoegerung(a.notenZeiten, roh, a.schlag, MAX_VERZOEGERUNG[eingabe ?? 'tippen'])
    const korrigiert = roh.map((t) => t - v)
    const e = bewerteRhythmus(a.notenZeiten, korrigiert, a.schlag)
    setTreffer(korrigiert.map((t) => (t - a.beginn) / a.schlag))
    setErgebnis(e)
    stoppeAblauf()
    setPhase('auswertung')
    if (versuche === 0 && e.richtig) setRichtigBeimErsten((r) => r + 1)
    setVersuche((x) => x + 1)
  }

  // Animation: Abspielmarke und Zähler; danach auswerten
  useEffect(() => {
    if (phase !== 'vorzaehlen' && phase !== 'spielen') return
    let rahmen = 0
    const c = audioKontext()
    const tick = () => {
      const a = ablauf.current
      if (!a) return
      // Zeit, die man gerade hört
      const jetzt = c.currentTime - (c.outputLatency || c.baseLatency || 0)
      const proTakt = muster.taktart[0]
      if (jetzt < a.beginn) {
        const s = Math.floor((jetzt - a.vorzaehlBeginn) / a.schlag)
        setZaehler(s >= 0 ? String(s + 1) : '')
        setMarke(null)
      } else {
        if (phaseRef.current === 'vorzaehlen') setPhase('spielen')
        const pos = (jetzt - a.beginn) / a.schlag
        setMarke(Math.min(pos, muster.laenge))
        setZaehler(pos < muster.laenge ? String((Math.floor(pos) % proTakt) + 1) : '')
      }
      // Kurz nach dem Ende auswerten (späte Anschläge der letzten Note noch abwarten)
      if (jetzt > a.ende + 0.5 * a.schlag) {
        auswerten()
        return
      }
      rahmen = requestAnimationFrame(tick)
    }
    rahmen = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(rahmen)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase])

  const weiter = () => {
    setErgebnis(null)
    setTreffer([])
    setVersuche(0)
    setPhase('bereit')
    if (index + 1 >= reihe.length) {
      const anteil = richtigBeimErsten / reihe.length
      speichern(`rhythmus-${lektion.nr}`, anteil, anteil >= BESTANDEN_AB)
      setFertig(true)
    } else setIndex(index + 1)
  }

  const nochmal = () => {
    stoppeAblauf()
    setRunde((r) => r + 1)
    setIndex(0)
    setVersuche(0)
    setRichtigBeimErsten(0)
    setErgebnis(null)
    setTreffer([])
    setPhase('bereit')
    setFertig(false)
  }

  // Leertaste oder Enter tippt mit (am Computer oder mit Tastatur)
  useEffect(() => {
    if (eingabe !== 'tippen') return
    const taste = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || e.repeat) return
      if (phaseRef.current !== 'vorzaehlen' && phaseRef.current !== 'spielen') return
      e.preventDefault()
      anschlag(tippZeit(audioKontext(), e.timeStamp))
    }
    window.addEventListener('keydown', taste)
    return () => window.removeEventListener('keydown', taste)
  }, [eingabe, anschlag])

  const mikroStarten = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setMikroStatus('fehler')
      setMikroFehler('Dein Browser erlaubt hier keinen Zugriff aufs Mikrofon. Öffne die App in Safari (iPhone) oder Chrome (Android), oder tippe den Rhythmus auf dem Bildschirm.')
      return
    }
    setMikroStatus('startet')
    const m = new RhythmusMikrofon()
    try {
      await m.starten((zeit) => anschlag(zeit))
      mikro.current = m
      setMikroStatus('an')
    } catch (err) {
      m.stoppen()
      setMikroStatus('fehler')
      const name = (err as DOMException)?.name
      setMikroFehler(
        name === 'NotAllowedError'
          ? 'Du hast den Zugriff aufs Mikrofon nicht erlaubt. Du kannst ihn in den Einstellungen deines Browsers für diese Seite erlauben. Oder du tippst den Rhythmus auf dem Bildschirm.'
          : 'Das Mikrofon konnte nicht gestartet werden. Versuch es noch einmal oder tippe den Rhythmus auf dem Bildschirm.',
      )
    }
  }

  const waehle = (e: Eingabe) => {
    localStorage.setItem(EINGABE_KEY, e)
    setEingabe(e)
    if (e === 'tippen') {
      mikro.current?.stoppen()
      mikro.current = null
      setMikroStatus('aus')
    }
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
            <span>Du spielst den Rhythmus auf einer Taste. Die App hört über das Mikrofon zu.</span>
          </span>
        </button>
        <button className="wahl" onClick={() => waehle('tippen')}>
          <span className="symbol" aria-hidden>👆</span>
          <span className="text">
            <strong>Auf dem Bildschirm tippen</strong>
            <span>Du tippst den Rhythmus auf einen großen Knopf.</span>
          </span>
        </button>
        {mikroStatus === 'startet' && <p className="hinweis">Mikrofon wird gestartet. Bitte erlaube den Zugriff, wenn du gefragt wirst.</p>}
        {mikroStatus === 'fehler' && <p className="hinweis fehler">{mikroFehler}</p>}
        <p className="klein">Tipp: Mit Kopfhörern hörst du das Metronom besonders deutlich. Die Aufnahme bleibt auf deinem Handy.</p>
      </section>
    )
  }

  // ---------- Ergebnis ----------
  if (fertig) {
    const anteil = richtigBeimErsten / reihe.length
    const bestanden = anteil >= BESTANDEN_AB
    return (
      <section className="ergebnis">
        <div className="ergebnis-zahl">{richtigBeimErsten} / {reihe.length}</div>
        <p>beim ersten Versuch genau im Takt</p>
        <h2>{anteil === 1 ? 'Perfekt! 🎉' : bestanden ? 'Geschafft! 👏' : 'Gut geübt!'}</h2>
        <p>
          {bestanden
            ? 'Du hast diese Lektion bestanden.'
            : `Zum Bestehen brauchst du mindestens ${Math.ceil(reihe.length * BESTANDEN_AB)} Rhythmen, die beim ersten Versuch genau passen. Tipp: Mit „Langsamer“ fällt es leichter.`}
        </p>
        <div className="knoepfe">
          <button className={`knopf${bestanden ? ' zweitrangig' : ''}`} onClick={nochmal}>Nochmal üben</button>
          {bestanden && naechste && <a className="knopf" href={`#/rhythmus/${naechste.nr}`}>Nächste Lektion</a>}
          {bestanden && !naechste && <a className="knopf" href="#/rhythmus">Zur Übersicht</a>}
        </div>
        <button className="link" onClick={zurErklaerung}>Erklärung noch einmal ansehen</button>
      </section>
    )
  }

  // ---------- Aufgabe ----------
  const proTakt = muster.taktart[0]
  const noten = muster.ereignisse.filter((e) => !e.pause)
  const farben: (RhythmusFarbe | undefined)[] = []
  if (ergebnis) {
    let k = 0
    for (const e of muster.ereignisse) farben.push(e.pause ? undefined : ergebnis.noten[k++].status)
  }
  // z. B. „2 und“ im 1. Takt
  const ortVon = (i: number) => {
    const e = noten[i]
    const z = zaehlzeit(e, proTakt)
    const ort = `„${z === '+' ? `${Math.floor(e.start - e.takt * proTakt) + 1} und` : z}“`
    return muster.takte.length > 1 ? `${ort} im ${e.takt + 1}. Takt` : ort
  }
  const r = ergebnis ? rueckmeldung(ergebnis, ortVon) : null
  const laeuft = phase === 'vorzaehlen' || phase === 'spielen'

  return (
    <section
      className="uebung rhythmus-uebung"
      data-phase={phase}
      data-ergebnis={ergebnis ? (ergebnis.richtig ? 'richtig' : 'falsch') : 'offen'}
      data-zeiten={notenZeiten}
    >
      <div className="fortschritt-leiste" aria-label={`Rhythmus ${index + 1} von ${reihe.length}`}>
        <div style={{ width: `${(index / reihe.length) * 100}%` }} />
      </div>
      <p className="aufgabe-text">
        {nurHoeren && laeuft ? 'Hör zu und zähl mit:' : `Spiele diesen Rhythmus (Tempo ${tempo}):`}
      </p>
      <RhythmusZeile muster={muster} farben={ergebnis ? farben : undefined} marke={marke} treffer={phase === 'auswertung' ? treffer : undefined} label={`Rhythmus ${reihe[index]}`} />
      {ergebnis && !ergebnis.richtig && (
        <p className="legende">
          <span className="l-genau">grün</span> = genau, <span className="l-knapp">orange</span> = zu früh oder zu spät,{' '}
          <span className="l-fehlt">rot</span> = nicht gehört. Die Punkte zeigen, wann du gespielt hast.
        </p>
      )}

      <div className={`rueckmeldung ${r ? (ergebnis!.richtig ? 'r-richtig' : 'r-falsch') : ''}`} aria-live="polite">
        {r ? (
          <>
            <strong>{r.titel}</strong>
            {r.text && <span>{r.text}</span>}
          </>
        ) : laeuft ? (
          <div className="zaehler" aria-hidden>
            <span className={phase === 'vorzaehlen' ? 'vor' : ''}>{zaehler}</span>
            <small>{phase === 'vorzaehlen' ? 'Vorzählen …' : nurHoeren ? 'Hör zu' : 'Jetzt spielen!'}</small>
          </div>
        ) : (
          <span className="leise">
            {eingabe === 'mikrofon'
              ? 'Tippe auf Start. Nach dem Vorzählen spielst du den Rhythmus auf einer beliebigen Taste.'
              : 'Tippe auf Start. Nach dem Vorzählen tippst du den Rhythmus auf den großen Knopf.'}
          </span>
        )}
      </div>

      {eingabe === 'tippen' && (
        <button
          className={`tipp-knopf${laeuft && !nurHoeren ? ' bereit' : ''}`}
          key={blitz}
          onPointerDown={(e) => {
            e.preventDefault()
            anschlag(tippZeit(audioKontext(), e.timeStamp))
          }}
          disabled={!laeuft || nurHoeren}
          aria-label="Hier im Rhythmus tippen"
        >
          {laeuft && !nurHoeren ? 'Tippen' : '👆'}
        </button>
      )}
      {eingabe === 'mikrofon' && laeuft && !nurHoeren && (
        <p className="mikro-hinweis" key={blitz}>
          <span className={`mikro-punkt${blitz > 0 ? ' blitz' : ''}`} aria-hidden /> Ich höre zu …
        </p>
      )}

      <div className="knoepfe">
        {phase === 'auswertung' && ergebnis?.richtig ? (
          <>
            <button className="knopf zweitrangig" onClick={starten}>Nochmal spielen</button>
            <button className="knopf" onClick={weiter}>{index + 1 >= reihe.length ? 'Fertig' : 'Weiter'}</button>
          </>
        ) : laeuft ? (
          <button className="knopf zweitrangig" onClick={() => { setNurHoeren(false); stoppeAblauf(); setPhase('bereit') }}>Abbrechen</button>
        ) : (
          <>
            <button className="knopf zweitrangig" onClick={anhoeren}>🔊 Anhören</button>
            <button className="knopf" onClick={starten}>{phase === 'auswertung' ? '▶ Nochmal' : '▶ Start'}</button>
          </>
        )}
      </div>
      {phase === 'auswertung' && !ergebnis?.richtig && versuche >= 3 && (
        <button className="link" onClick={weiter}>Diesen Rhythmus überspringen</button>
      )}

      <div className="rhythmus-optionen">
        <button
          role="switch"
          aria-checked={langsam}
          className={langsam ? 'aktiv' : ''}
          onClick={() => setLangsam(!langsam)}
          disabled={laeuft}
        >
          🐢 Langsamer
        </button>
        <button className="link klein-link" onClick={() => waehle(eingabe === 'mikrofon' ? 'tippen' : 'mikrofon')} disabled={laeuft}>
          {eingabe === 'mikrofon' ? 'Lieber auf dem Bildschirm tippen' : 'Lieber mit meinem Klavier üben'}
        </button>
      </div>
    </section>
  )
}
