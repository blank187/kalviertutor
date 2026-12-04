// Tonerkennung: erkennt einzelne Klaviertöne über das Mikrofon.
//
// Der Ablauf ist in zwei Teile getrennt, damit man ihn ohne Mikrofon testen kann:
//  - analysiere(): schaut sich ein kurzes Stück Audio an und schätzt die Tonhöhe
//  - Stabilisator: entscheidet über mehrere Stücke hinweg, wann ein Ton wirklich
//    angeschlagen wurde, damit Rauschen und Nachklang keine Fehlalarme auslösen.

import { PitchDetector } from 'pitchy'
import { frequenzZuMidi } from './noten'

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
    d.minVolumeDecibels = -60
    detektoren.set(laenge, d)
  }
  return d
}

export const MIN_LAUTSTAERKE = 0.004
export const MIN_KLARHEIT = 0.88
// Bereich auf dem Klavier, den wir erkennen: A1 bis C7
const MIN_FREQ = 52
const MAX_FREQ = 2100

export function analysiere(samples: Float32Array, sampleRate: number): Analyse {
  let summe = 0
  for (let i = 0; i < samples.length; i++) summe += samples[i] * samples[i]
  const lautstaerke = Math.sqrt(summe / samples.length)
  const leer: Analyse = { midi: null, cent: 0, frequenz: 0, klarheit: 0, lautstaerke }
  if (lautstaerke < MIN_LAUTSTAERKE) return leer

  const [frequenz, klarheit] = detektor(samples.length).findPitch(samples, sampleRate)
  if (klarheit < MIN_KLARHEIT || frequenz < MIN_FREQ || frequenz > MAX_FREQ) {
    return { ...leer, frequenz, klarheit }
  }
  const { midi, cent } = frequenzZuMidi(frequenz)
  return { midi, cent, frequenz, klarheit, lautstaerke }
}

/**
 * Meldet einen Ton genau einmal pro Anschlag.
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

  private readonly benoetigt = 3 // so viele gleiche Messungen hintereinander
  private readonly fensterLaenge = 15 // ca. 0,5 s nach einem Anschlag
  private readonly verlaufLaenge = 4 // ca. 0,13 s: nur schnelle Anstiege zählen als Anschlag

  /** Laufenden Ton ignorieren, bis ein neuer Anschlag kommt. */
  zuruecksetzen() {
    this.kandidat = null
    this.zaehler = 0
    this.fenster = 0
    this.verlauf = []
  }

  /** Gibt den Midi-Ton zurück, wenn gerade ein neuer Anschlag erkannt wurde. */
  verarbeite(a: Analyse): number | null {
    const minimum = this.verlauf.length ? Math.min(...this.verlauf) : Infinity
    this.verlauf.push(a.lautstaerke)
    if (this.verlauf.length > this.verlaufLaenge) this.verlauf.shift()

    this.spitze = Math.max(this.spitze, a.lautstaerke)

    // Anschlag: Lautstärke steigt schnell deutlich an
    let anschlag = a.lautstaerke > MIN_LAUTSTAERKE * 1.5 && a.lautstaerke > minimum * 2
    // Gebundenes Spiel: der vorige Ton klingt noch, deshalb steigt die Lautstärke kaum.
    // Eine neue Tonhöhe zählt dann auch, solange es noch kräftig klingt (nicht im Nachklang).
    if (!anschlag && this.fenster === 0 && a.midi !== null && a.midi !== this.letzter) {
      anschlag = a.lautstaerke >= this.spitze * 0.6 && a.lautstaerke > MIN_LAUTSTAERKE * 1.5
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

    if (a.midi === null) {
      this.kandidat = null
      this.zaehler = 0
      return null
    }
    if (a.midi === this.kandidat) this.zaehler++
    else {
      this.kandidat = a.midi
      this.zaehler = 1
    }
    if (this.zaehler >= this.benoetigt) {
      // Der Anstieg dieses Anschlags darf keinen zweiten Anschlag auslösen
      this.verlauf = [a.lautstaerke]
      this.letzter = a.midi
      this.spitze = a.lautstaerke
      this.fenster = 0
      this.kandidat = null
      this.zaehler = 0
      return a.midi
    }
    return null
  }
}

export type Ereignis =
  | { art: 'ton'; midi: number }
  | { art: 'messung'; analyse: Analyse }

/** Verbindet Mikrofon, Analyse und Stabilisator. */
export class Mikrofon {
  private ctx: AudioContext | null = null
  private stream: MediaStream | null = null
  private timer: number | null = null
  private stabil = new Stabilisator()

  async starten(beiEreignis: (e: Ereignis) => void) {
    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
    })
    this.ctx = new AudioContext()
    await this.ctx.resume()
    const quelle = this.ctx.createMediaStreamSource(this.stream)
    const analyser = this.ctx.createAnalyser()
    analyser.fftSize = FENSTER
    quelle.connect(analyser)
    const puffer = new Float32Array(analyser.fftSize)
    const rate = this.ctx.sampleRate

    const schritt = () => {
      analyser.getFloatTimeDomainData(puffer)
      const analyse = analysiere(puffer, rate)
      beiEreignis({ art: 'messung', analyse })
      const ton = this.stabil.verarbeite(analyse)
      if (ton !== null) beiEreignis({ art: 'ton', midi: ton })
    }
    // ca. 30 Messungen pro Sekunde
    this.timer = window.setInterval(schritt, 33)
  }

  /** Nach jeder Antwort aufrufen, damit der Nachklang nicht doppelt zählt */
  zuruecksetzen() {
    this.stabil.zuruecksetzen()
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
