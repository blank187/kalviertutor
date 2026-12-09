// Tonerkennung: erkennt einzelne Klaviertöne über das Mikrofon.
//
// Der Ablauf ist in zwei Teile getrennt, damit man ihn ohne Mikrofon testen kann:
//  - analysiere(): schaut sich ein kurzes Stück Audio an und schätzt die Tonhöhe
//  - Stabilisator: entscheidet über mehrere Stücke hinweg, wann ein Ton wirklich
//    angeschlagen wurde, damit Rauschen und Nachklang keine Fehlalarme auslösen.

import { PitchDetector } from 'pitchy'
import { frequenzZuMidi } from './noten'
import { AKKORD_FENSTER, AkkordSammler, analysiereAkkord } from './akkorde'

export const FENSTER = 4096

export interface Analyse {
  midi: number | null
  cent: number
  frequenz: number
  klarheit: number
  lautstaerke: number // RMS
}

const detektoren = new Map<number, PitchDetector<Float32Array>>()

function detektor(laenge: number) {
  let d = detektoren.get(laenge)
  if (!d) {
    d = PitchDetector.forFloat32Array(laenge)
    d.minVolumeDecibels = -80
    detektoren.set(laenge, d)
  }
  return d
}

/** Absolute Untergrenze (ca. -64 dBFS): darunter ist es auf jeden Fall Stille */
export const ABS_MIN = 0.0006
export const MIN_KLARHEIT = 0.75
// Bereich auf dem Klavier, den wir erkennen: A1 bis C7
const MIN_FREQ = 52
const MAX_FREQ = 2100

export function analysiere(samples: Float32Array, sampleRate: number): Analyse {
  let summe = 0
  for (let i = 0; i < samples.length; i++) summe += samples[i] * samples[i]
  const lautstaerke = Math.sqrt(summe / samples.length)
  const leer: Analyse = { midi: null, cent: 0, frequenz: 0, klarheit: 0, lautstaerke }
  if (lautstaerke < ABS_MIN) return leer

  const [frequenz, klarheit] = detektor(samples.length).findPitch(samples, sampleRate)
  if (klarheit < MIN_KLARHEIT || frequenz < MIN_FREQ || frequenz > MAX_FREQ) {
    return { ...leer, frequenz, klarheit }
  }
  const { midi, cent } = frequenzZuMidi(frequenz)
  return { midi, cent, frequenz, klarheit, lautstaerke }
}

export type Empfindlichkeit = 'normal' | 'hoch' | 'sehr-hoch'
/** Wie weit ein Ton über dem Raumgeräusch liegen muss */
const FAKTOR: Record<Empfindlichkeit, number> = { normal: 4, hoch: 2.5, 'sehr-hoch': 1.7 }

/**
 * Meldet einen Ton genau einmal pro Anschlag.
 *
 * Die App misst laufend das Grundgeräusch im Raum und passt ihre Schwelle daran an.
 * So reichen in einem ruhigen Raum schon leise Töne, in einem lauten Raum lösen
 * Geräusche trotzdem keine Fehlalarme aus.
 *
 * Ein Ton wird nur kurz nach einem Anschlag gemeldet: Die Lautstärke muss deutlich
 * ansteigen (oder aus der Stille kommen). Danach muss die Tonhöhe in mehreren
 * Messungen hintereinander gleich bleiben. Im leiser werdenden Nachklang wird nichts
 * gemeldet, weil dort Obertöne leicht falsche Töne vortäuschen.
 */
export class Stabilisator {
  private kandidat: number | null = null
  private zaehler = 0
  private fenster = 0 // wie viele Messungen nach einem Anschlag noch gemeldet werden darf
  private verlauf: number[] = []
  private letzter: number | null = null // zuletzt gemeldeter Ton
  private spitze = 0 // lauteste Messung seit der letzten Meldung
  private seitMeldung = 1000 // Messungen seit der letzten Meldung
  private boden = 0.001 // geschätztes Grundgeräusch im Raum (RMS)
  private raum: number[] = [] // Lautstärke der letzten ca. 3 s
  empfindlichkeit: Empfindlichkeit

  private readonly fensterLaenge = 15 // ca. 0,5 s nach einem Anschlag
  private readonly verlaufLaenge = 4 // ca. 0,13 s: nur schnelle Anstiege zählen als Anschlag

  constructor(empfindlichkeit: Empfindlichkeit = 'hoch') {
    this.empfindlichkeit = empfindlichkeit
  }

  /** Ab dieser Lautstärke zählt etwas als Ton */
  get schwelle(): number {
    return Math.max(ABS_MIN, this.boden * FAKTOR[this.empfindlichkeit])
  }

  get rauschBoden(): number {
    return this.boden
  }

  /** Laufenden Ton ignorieren, bis ein neuer Anschlag kommt. */
  zuruecksetzen() {
    this.kandidat = null
    this.zaehler = 0
    this.fenster = 0
    this.verlauf = []
  }

  private bodenAnpassen(l: number) {
    // Das Grundgeräusch ist das leiseste, was in den letzten ca. 3 s zu hören war.
    // Gespielte Töne sind lauter und verändern es deshalb kaum.
    this.raum.push(l)
    if (this.raum.length > 120) this.raum.shift()
    this.boden = Math.max(ABS_MIN / 4, Math.min(...this.raum))
  }

  /** Gibt den Midi-Ton zurück, wenn gerade ein neuer Anschlag erkannt wurde. */
  verarbeite(a: Analyse): number | null {
    const schwelle = this.schwelle
    this.bodenAnpassen(a.lautstaerke)
    this.seitMeldung++
    const minimum = this.verlauf.length ? Math.min(...this.verlauf) : Infinity
    this.verlauf.push(a.lautstaerke)
    if (this.verlauf.length > this.verlaufLaenge) this.verlauf.shift()

    this.spitze = Math.max(this.spitze, a.lautstaerke)
    const hoerbar = a.lautstaerke > schwelle
    const midi = hoerbar ? a.midi : null

    // Anschlag: Lautstärke steigt schnell deutlich an
    let anschlag = hoerbar && a.lautstaerke > minimum * 1.8
    // Gebundenes Spiel: der vorige Ton klingt noch, deshalb steigt die Lautstärke kaum.
    // Eine neue Tonhöhe zählt dann auch, solange es noch kräftig klingt (nicht im Nachklang).
    if (!anschlag && this.fenster === 0 && midi !== null && midi !== this.letzter) {
      anschlag = a.lautstaerke >= this.spitze * 0.6
    }
    if (anschlag) {
      if (this.fenster === 0) {
        this.kandidat = null
        this.zaehler = 0
      }
      this.fenster = this.fensterLaenge
    }
    if (this.fenster === 0) return null
    this.fenster--

    if (midi === null) {
      this.kandidat = null
      this.zaehler = 0
      return null
    }
    if (midi === this.kandidat) this.zaehler++
    else {
      this.kandidat = midi
      this.zaehler = 1
    }
    // Sehr klare Töne brauchen eine Messung weniger, damit die App schneller reagiert
    const benoetigt = a.klarheit > 0.97 ? 2 : a.klarheit > 0.9 ? 3 : 4
    // Derselbe Ton innerhalb von 0,2 s ist noch derselbe Anschlag (der Ton schwillt noch an)
    if (this.zaehler >= benoetigt && midi === this.letzter && this.seitMeldung < 8) {
      this.kandidat = null
      this.zaehler = 0
      this.fenster = 0
      return null
    }
    if (this.zaehler >= benoetigt) {
      this.seitMeldung = 0
      // Der Anstieg dieses Anschlags darf keinen zweiten Anschlag auslösen
      this.verlauf = [a.lautstaerke]
      this.letzter = midi
      this.spitze = a.lautstaerke
      this.fenster = 0
      this.kandidat = null
      this.zaehler = 0
      return midi
    }
    return null
  }
}

export type Ereignis =
  | { art: 'ton'; midi: number }
  | { art: 'akkord'; toene: number[] }
  | { art: 'messung'; analyse: Analyse; schwelle: number }

/** Verbindet Mikrofon, Analyse und Stabilisator. */
export class Mikrofon {
  private ctx: AudioContext | null = null
  private stream: MediaStream | null = null
  private timer: number | null = null
  private stabil: Stabilisator
  private sammler = new AkkordSammler()
  /** 'ton': einzelne Töne melden; 'akkord': mehrere gleichzeitige Töne melden */
  modus: 'ton' | 'akkord' = 'ton'
  /** Tonbereich für die Akkorderkennung (Midi) */
  bereich: [number, number] = [40, 84]

  constructor(empfindlichkeit: Empfindlichkeit = 'hoch') {
    this.stabil = new Stabilisator(empfindlichkeit)
    this.empfindlichkeit = empfindlichkeit
  }

  set empfindlichkeit(e: Empfindlichkeit) {
    this.stabil.empfindlichkeit = e
    this.sammler.faktor = FAKTOR[e]
  }

  async starten(beiEreignis: (e: Ereignis) => void) {
    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        // Alle Sprach-Filter aus: sie dämpfen Musik und schneiden leise Töne weg
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false,
        channelCount: 1,
      },
    })
    this.ctx = new AudioContext()
    await this.ctx.resume()
    const quelle = this.ctx.createMediaStreamSource(this.stream)
    const analyser = this.ctx.createAnalyser()
    analyser.fftSize = AKKORD_FENSTER
    quelle.connect(analyser)
    const puffer = new Float32Array(analyser.fftSize)
    const kurz = puffer.subarray(AKKORD_FENSTER - FENSTER)
    const rate = this.ctx.sampleRate

    const schritt = () => {
      analyser.getFloatTimeDomainData(puffer)
      const analyse = analysiere(kurz, rate)
      beiEreignis({ art: 'messung', analyse, schwelle: this.modus === 'ton' ? this.stabil.schwelle : this.sammler.schwelle })
      if (this.modus === 'ton') {
        const ton = this.stabil.verarbeite(analyse)
        if (ton !== null) beiEreignis({ art: 'ton', midi: ton })
      } else {
        const [minMidi, maxMidi] = this.bereich
        const akkord = this.sammler.verarbeite(analyse.lautstaerke, () => analysiereAkkord(puffer, rate, { minMidi, maxMidi }).toene)
        if (akkord) beiEreignis({ art: 'akkord', toene: akkord })
      }
    }
    // ca. 40 Messungen pro Sekunde
    this.timer = window.setInterval(schritt, 25)
  }

  /** Nach jeder Antwort aufrufen, damit der Nachklang nicht doppelt zählt */
  zuruecksetzen() {
    this.stabil.zuruecksetzen()
    this.sammler.zuruecksetzen()
  }

  stoppen() {
    if (this.timer !== null) clearInterval(this.timer)
    this.timer = null
    this.stream?.getTracks().forEach((t) => t.stop())
    this.stream = null
    void this.ctx?.close()
    this.ctx = null
    this.stabil.zuruecksetzen()
  }
}
