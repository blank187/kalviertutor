import { spektrum } from './akkorde'
// Rhythmus: Notenwerte lesen, Zeiten berechnen, Gespieltes auswerten.

export type Dauer = 'w' | 'hd' | 'h' | 'qd' | 'q' | '8'

/** Länge in Viertelschlägen */
export const SCHLAEGE: Record<Dauer, number> = { w: 4, hd: 3, h: 2, qd: 1.5, q: 1, '8': 0.5 }

export const DAUER_NAME: Record<Dauer, string> = {
  w: 'ganze Note',
  hd: 'punktierte halbe Note',
  h: 'halbe Note',
  qd: 'punktierte Viertelnote',
  q: 'Viertelnote',
  '8': 'Achtelnote',
}

export interface Ereignis {
  dauer: Dauer
  pause: boolean
  takt: number // 0, 1, ...
  start: number // Position in Schlägen ab Beginn des Musters
}

export interface Muster {
  takte: Ereignis[][]
  taktart: [number, number] // z. B. [4, 4]
  ereignisse: Ereignis[]
  laenge: number // in Schlägen
}

/**
 * Liest ein Rhythmus-Muster, z. B. "q q h | w" (Takte mit | getrennt).
 * Zeichen: w, hd, h, qd, q, 8 und Pausen mit vorangestelltem r (rq, rh, rw, r8).
 */
export function leseMuster(text: string, taktart: [number, number] = [4, 4]): Muster {
  const takte: Ereignis[][] = []
  const alle: Ereignis[] = []
  let pos = 0
  text.split('|').forEach((t, ti) => {
    const takt: Ereignis[] = []
    let imTakt = 0
    for (const zeichen of t.trim().split(/\s+/)) {
      const pause = zeichen.startsWith('r')
      const dauer = (pause ? zeichen.slice(1) : zeichen) as Dauer
      if (!(dauer in SCHLAEGE)) throw new Error(`Unbekannter Notenwert: ${zeichen}`)
      const e: Ereignis = { dauer, pause, takt: ti, start: pos }
      takt.push(e)
      alle.push(e)
      pos += SCHLAEGE[dauer]
      imTakt += SCHLAEGE[dauer]
    }
    if (Math.abs(imTakt - taktart[0]) > 1e-9) throw new Error(`Takt ${ti + 1} in "${text}" hat ${imTakt} statt ${taktart[0]} Schläge`)
    takte.push(takt)
  })
  return { takte, taktart, ereignisse: alle, laenge: pos }
}

/** Wie man an dieser Stelle zählt: "1", "2", "und" ... */
export function zaehlzeit(e: Ereignis, schlaegeProTakt: number): string {
  const imTakt = e.start - e.takt * schlaegeProTakt
  return Number.isInteger(imTakt) ? String(imTakt + 1) : '+'
}

export type Treffer = 'genau' | 'frueh' | 'spaet' | 'fehlt'

export interface RhythmusErgebnis {
  noten: { status: Treffer; abweichung: number }[] // je zu spielender Note (Pausen zählen nicht)
  zuviel: number[] // Zeiten von Anschlägen, die zu keiner Note passen
  richtig: boolean
}

/**
 * Vergleicht die erwarteten Anschlagzeiten mit den gespielten (alles in Sekunden).
 * Toleranz für "genau": 15 % eines Schlags (mindestens 0,1 s).
 * Bis 40 % eines Schlags gilt ein Anschlag als "zu früh/zu spät", darüber zählt er nicht.
 */
export function bewerteRhythmus(erwartet: number[], gespielt: number[], schlagSek: number): RhythmusErgebnis {
  const genau = Math.max(0.1, 0.15 * schlagSek)
  const knapp = 0.4 * schlagSek
  const frei = [...gespielt].sort((a, b) => a - b)
  const benutzt = new Set<number>()
  const noten = erwartet.map((t) => {
    let best = -1
    let bestAbst = Infinity
    frei.forEach((g, i) => {
      if (benutzt.has(i)) return
      const d = Math.abs(g - t)
      if (d < bestAbst) {
        bestAbst = d
        best = i
      }
    })
    if (best < 0 || bestAbst > knapp) return { status: 'fehlt' as Treffer, abweichung: 0 }
    benutzt.add(best)
    const abweichung = frei[best] - t
    const status: Treffer = Math.abs(abweichung) <= genau ? 'genau' : abweichung < 0 ? 'frueh' : 'spaet'
    return { status, abweichung }
  })
  const zuviel = frei.filter((_, i) => !benutzt.has(i))
  return { noten, zuviel, richtig: noten.every((n) => n.status === 'genau') && zuviel.length === 0 }
}

/**
 * Gleichbleibende Verzögerung herausrechnen (Mikrofon, Lautsprecher, Touchscreen):
 * Median der Abweichungen der Anschläge, die nah an einer Note liegen, begrenzt auf [0, max].
 * Erst ab 3 solchen Anschlägen, sonst 0.
 */
export function verzoegerung(erwartet: number[], gespielt: number[], schlagSek: number, max: number): number {
  const d: number[] = []
  for (const g of gespielt) {
    let best = Infinity
    for (const t of erwartet) if (Math.abs(g - t) < Math.abs(best)) best = g - t
    if (Math.abs(best) <= 0.3 * schlagSek) d.push(best)
  }
  if (d.length < 3) return 0
  d.sort((a, b) => a - b)
  const median = d.length % 2 ? d[(d.length - 1) / 2] : (d[d.length / 2 - 1] + d[d.length / 2]) / 2
  return Math.min(max, Math.max(0, median))
}

/** Grenzfrequenz der Tiefpässe vor der Pegelmessung (der Metronom-Klick liegt bei 4–5 kHz) */
export const RHYTHMUS_TIEFPASS = 1500
/** So viele Tiefpässe hintereinander (je 12 dB/Oktave) */
export const RHYTHMUS_TIEFPASS_STUFEN = 4
/** Länge des Ausschnitts für die Pegelmessung (in Samples bei 44,1/48 kHz ≈ 45 ms) */
export const RHYTHMUS_PEGEL_FENSTER = 2048

const FFT = 2048
/** So stark muss der (tiefpassgefilterte) Pegel gegenüber den letzten ~40 ms ansteigen. */
const ANSTIEG = 1.4
/** So lange nach dem Anschlag wird geprüft, ob ein neuer Ton dazugekommen ist */
const PRUEF_NACH = 0.03
/** Anteil des Zuwachses, der in den stärksten 10 % der Frequenzen liegen muss */
const MIN_KONZENTRATION = 0.33

/**
 * Ist zwischen den beiden Zeitpunkten ein Ton dazugekommen (und nicht nur Rauschen)?
 * Ein Klavierton bringt neue Energie in wenigen Frequenzen (Grundton und Obertöne),
 * ein Klatschen oder Klopfen verteilt sie über alle Frequenzen.
 * Gibt den Anteil des Zuwachses in den stärksten 10 % der Frequenzen zurück.
 */
export function neuerTonAnteil(puffer: Float32Array, endeVorher: number, endeNachher: number, sampleRate: number): number {
  if (endeVorher < FFT || endeNachher > puffer.length) return 0
  const v = spektrum(puffer.subarray(endeVorher - FFT, endeVorher))
  const n = spektrum(puffer.subarray(endeNachher - FFT, endeNachher))
  const unten = Math.max(1, Math.round(50 / (sampleRate / FFT)))
  const oben = Math.round(3000 / (sampleRate / FFT))
  const d: number[] = []
  let summe = 0
  for (let k = unten; k < oben; k++) {
    const z = Math.max(0, n[k] - v[k])
    d.push(z)
    summe += z
  }
  if (summe <= 0) return 0
  d.sort((a, b) => b - a)
  let top = 0
  for (let k = 0; k < Math.round(d.length * 0.1); k++) top += d[k]
  return top / summe
}

/**
 * Erkennt Anschläge am Klavier für Rhythmus-Übungen (nur der Zeitpunkt zählt, nicht der Ton).
 *
 * 1. Der Pegel wird hinter einem Tiefpass gemessen. So hebt der hohe Metronom-Klick ihn kaum an.
 * 2. Ein Anschlag ist ein schneller Anstieg dieses Pegels (auch über einem noch klingenden Ton,
 *    deshalb zählen auch schnell wiederholte Töne). Als Zeitpunkt gilt der Beginn des Anstiegs.
 * 3. 30 ms später wird geprüft, ob die neue Energie in einzelnen Frequenzen liegt (Klavierton)
 *    und nicht breit verteilt ist (Klatschen, Klopfen, Stuhlrücken).
 */
export class RhythmusAnschlag {
  private raum: number[] = []
  private verlauf: [number, number][] = []
  private sperre = 0
  private kandidat: { beginn: number; vorher: number; erkannt: number } | null = null
  faktor = 2.5

  get schwelle() {
    return Math.max(0.0003, (this.raum.length ? Math.min(...this.raum) : 0.001) * this.faktor)
  }

  zuruecksetzen() {
    this.verlauf = []
    this.sperre = 0
    this.kandidat = null
  }

  /**
   * lautstaerke: RMS des tiefpassgefilterten Ausschnitts; zeit: Zeit am Ende des Ausschnitts;
   * puffer: holt die letzten (ungefilterten) Samples, das letzte Sample gehört zu `zeit`
   * (mindestens 8192 Samples, damit die Prüfung zurückreicht).
   * Gibt die Zeit eines erkannten Anschlags zurück.
   */
  verarbeite(lautstaerke: number, zeit: number, puffer: () => Float32Array, sampleRate: number): number | null {
    const schwelle = this.schwelle
    this.raum.push(lautstaerke)
    if (this.raum.length > 300) this.raum.shift()
    // Tiefster Punkt der letzten ~40 ms: danach beginnt ein Anschlag
    if (this.verlauf.length > 4) this.verlauf.shift()
    let minimum = Infinity
    let minIndex = 0
    this.verlauf.forEach(([l], i) => { if (l < minimum) { minimum = l; minIndex = i } })
    this.verlauf.push([lautstaerke, zeit])
    if (this.sperre > 0) this.sperre--

    if (this.kandidat === null && this.sperre === 0 && lautstaerke > schwelle && lautstaerke > minimum * ANSTIEG) {
      // Erste Messung nach dem Tiefpunkt, die schon merklich lauter ist: Der Anschlag liegt kurz davor.
      let erste = zeit
      for (let i = minIndex + 1; i < this.verlauf.length; i++) {
        if (this.verlauf[i][0] > minimum * 1.1) { erste = this.verlauf[i][1]; break }
      }
      this.kandidat = { beginn: erste - 0.005, vorher: this.verlauf[minIndex][1], erkannt: zeit }
    }
    if (this.kandidat !== null && zeit >= this.kandidat.erkannt + PRUEF_NACH) {
      const k = this.kandidat
      this.kandidat = null
      const p = puffer()
      const ende = p.length
      const endeVorher = ende - Math.round((zeit - k.vorher) * sampleRate)
      const endeNachher = ende - Math.round((zeit - k.erkannt - PRUEF_NACH) * sampleRate)
      if (neuerTonAnteil(p, endeVorher, endeNachher, sampleRate) >= MIN_KONZENTRATION) {
        this.sperre = 8 // ca. 0,08 s
        return k.beginn
      }
      this.sperre = 3
    }
    return null
  }
}
