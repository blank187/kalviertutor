// Erkennung mehrerer gleichzeitig klingender Töne (Zweiklänge, Akkorde).
//
// Vorgehen (nach Klapuri, "Multiple fundamental frequency estimation"):
//  1. Frequenzspektrum des Audioausschnitts berechnen (FFT).
//  2. Für jeden möglichen Klavierton eine "Stärke" bestimmen: Summe der Obertöne,
//     die an den Stellen liegen, wo dieser Ton seine Obertöne hätte.
//  3. Den stärksten Ton nehmen, seine Obertöne aus dem Spektrum herausrechnen
//     und mit dem Rest weitermachen, bis nichts Deutliches mehr übrig ist.

export const AKKORD_FENSTER = 8192

// ---------- FFT ----------
const fftCache = new Map<number, { cos: Float64Array; sin: Float64Array; rev: Uint32Array; hann: Float64Array }>()

function fftVorbereiten(n: number) {
  let c = fftCache.get(n)
  if (c) return c
  const cos = new Float64Array(n / 2)
  const sin = new Float64Array(n / 2)
  for (let i = 0; i < n / 2; i++) {
    cos[i] = Math.cos((-2 * Math.PI * i) / n)
    sin[i] = Math.sin((-2 * Math.PI * i) / n)
  }
  const bits = Math.log2(n)
  const rev = new Uint32Array(n)
  for (let i = 0; i < n; i++) {
    let r = 0
    for (let b = 0; b < bits; b++) r |= ((i >> b) & 1) << (bits - 1 - b)
    rev[i] = r
  }
  const hann = new Float64Array(n)
  for (let i = 0; i < n; i++) hann[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (n - 1))
  c = { cos, sin, rev, hann }
  fftCache.set(n, c)
  return c
}

/** Betragsspektrum (Hann-Fenster), Länge n/2 */
export function spektrum(samples: Float32Array): Float64Array {
  const n = samples.length
  const { cos, sin, rev, hann } = fftVorbereiten(n)
  const re = new Float64Array(n)
  const im = new Float64Array(n)
  for (let i = 0; i < n; i++) re[rev[i]] = samples[i] * hann[i]
  for (let groesse = 2; groesse <= n; groesse *= 2) {
    const halb = groesse / 2
    const schritt = n / groesse
    for (let start = 0; start < n; start += groesse) {
      for (let j = 0; j < halb; j++) {
        const k = j * schritt
        const a = start + j
        const b = a + halb
        const tr = re[b] * cos[k] - im[b] * sin[k]
        const ti = re[b] * sin[k] + im[b] * cos[k]
        re[b] = re[a] - tr
        im[b] = im[a] - ti
        re[a] += tr
        im[a] += ti
      }
    }
  }
  const mag = new Float64Array(n / 2)
  for (let i = 0; i < n / 2; i++) mag[i] = Math.hypot(re[i], im[i])
  return mag
}

// ---------- Mehrfach-Tonhöhen ----------

export interface AkkordOptionen {
  minMidi?: number
  maxMidi?: number
  maxToene?: number
  /** Ab welchem Anteil der Stärke des stärksten Tons ein weiterer Ton zählt */
  relSchwelle?: number
}

const INHARMONIZITAET = 0.0003 // Klaviersaiten: Obertöne liegen etwas höher als ganzzahlig
/** Mindest-Anteil des Grundtons am stärksten Teilton (lineare Amplitude) */
const GRUND_NOETIG = 0.08

function midiFreq(m: number) {
  return 440 * 2 ** ((m - 69) / 12)
}

interface Teilton {
  bin: number
  amp: number
}

/** Sucht die Obertöne eines Tons im Spektrum */
function teiltoene(r: Float64Array, f0: number, binHz: number, maxH: number): Teilton[] {
  const out: Teilton[] = []
  for (let h = 1; h <= maxH; h++) {
    const f = h * f0 * Math.sqrt(1 + INHARMONIZITAET * h * h)
    if (f > 6000) break
    const mitte = f / binHz
    // Suchbereich: knapp ein Viertelton, mindestens ±1 Bin
    const breite = Math.max(1, Math.round(mitte * 0.015))
    let best = -1
    let bestAmp = 0
    for (let k = Math.round(mitte) - breite; k <= Math.round(mitte) + breite; k++) {
      if (k > 0 && k < r.length && r[k] > bestAmp) {
        bestAmp = r[k]
        best = k
      }
    }
    out.push({ bin: best, amp: bestAmp })
  }
  return out
}

function gewicht(h: number, f0: number) {
  return (f0 + 27) / (h * f0 + 320)
}

function staerke(t: Teilton[], f0: number) {
  let s = 0
  for (let i = 0; i < t.length; i++) s += gewicht(i + 1, f0) * t[i].amp
  return s
}

export interface AkkordAnalyse {
  toene: number[] // Midi-Töne, aufsteigend
  staerken: Map<number, number>
  lautstaerke: number
}

export function analysiereAkkord(samples: Float32Array, sampleRate: number, opt: AkkordOptionen = {}): AkkordAnalyse {
  const { minMidi = 40, maxMidi = 84, maxToene = 6, relSchwelle = 0.3 } = opt
  let summe = 0
  for (let i = 0; i < samples.length; i++) summe += samples[i] * samples[i]
  const lautstaerke = Math.sqrt(summe / samples.length)
  const mag = spektrum(samples)
  const binHz = sampleRate / samples.length
  // Lautstärke-Kompression, damit leise Obertöne nicht völlig untergehen
  const original = mag.map((v) => Math.sqrt(v))
  const rest = original.slice()

  const toene: number[] = []
  const staerken = new Map<number, number>()
  let erste = 0
  for (let runde = 0; runde < maxToene; runde++) {
    let bestM = -1
    let bestS = 0
    let bestT: Teilton[] = []
    for (let m = minMidi; m <= maxMidi; m++) {
      if (toene.includes(m)) continue
      const f0 = midiFreq(m)
      const t = teiltoene(rest, f0, binHz, 12)
      // Ein echter Ton hat einen hörbaren Grundton oder 2. Teilton, sonst ist es ein
      // "Geisterton" unterhalb eines gespielten Tons
      const spitze = Math.max(...t.map((x) => x.amp))
      if (Math.max(t[0]?.amp ?? 0, t[1]?.amp ?? 0) < spitze * 0.25) continue
      // Im ursprünglichen Spektrum muss am Grundton wirklich etwas klingen
      // (sonst ist es ein "Phantom-Grundton", den nur die Obertöne anderer Töne vortäuschen)
      const o = teiltoene(mag, f0, binHz, 6)
      const oSpitze = Math.max(...o.map((x) => x.amp))
      if (o[0].amp < oSpitze * GRUND_NOETIG) continue
      // Von den ersten drei Teiltönen müssen mindestens zwei deutlich klingen. Sonst täuschen
      // höhere gespielte Töne nur einen tiefen Grundton vor (z. B. A-Dur in der 4. Oktave
      // sind Teiltöne 4, 5 und 6 eines tiefen A)
      const ersteDrei = o.slice(0, 3).filter((x) => x.amp >= oSpitze * 0.08).length
      // Hohe Töne haben kaum Obertöne: dort reicht ein kräftiger Grundton
      if (ersteDrei < 2 && !(m >= 70 && o[0].amp >= oSpitze * 0.5)) continue
      // Der Grundton muss im Verhältnis zum 2. Teilton hörbar sein. Ein tiefer "Geister-
      // grundton" unter einem gespielten Ton hat dort fast nichts (höchstens das kurze
      // Anschlagsgeräusch)
      if (o[1].amp > 0 && o[0].amp < o[1].amp * 0.08) continue
      // Geisterton unter einem höheren Ton: nur jeder 2./3./4. Teilton klingt
      if ([2, 3, 4].some((k) => vielfachenVerhaeltnis(original, m, binHz, k) > 3)) continue
      let s = staerke(t, f0)
      // Oktave oder Quinte über einem schon gefundenen Ton: deren Obertöne stecken schon
      // im tieferen Ton, deshalb muss so ein Ton deutlich stärker sein
      if (toene.some((x) => m - x === 12 || m - x === 19 || m - x === 24)) s *= 0.5
      if (s > bestS) {
        bestS = s
        bestM = m
        bestT = t
      }
    }
    if (bestM < 0) break
    if (runde === 0) erste = bestS
    else if (bestS < erste * relSchwelle) break
    toene.push(bestM)
    staerken.set(bestM, bestS / (erste || 1))
    // Obertöne dieses Tons herausrechnen. Wo sich Obertöne mehrerer Töne überlagern,
    // nur so viel abziehen, wie zum glatten Verlauf dieses Tons passt.
    for (let i = 0; i < bestT.length; i++) {
      const { bin, amp } = bestT[i]
      if (bin < 0) continue
      const nachbarn = [bestT[i - 1]?.amp, amp, bestT[i + 1]?.amp].filter((x): x is number => x !== undefined)
      const glatt = Math.min(amp, nachbarn.reduce((a, b) => a + b, 0) / nachbarn.length)
      for (let k = bin - 2; k <= bin + 2; k++) {
        if (k < 0 || k >= rest.length) continue
        const anteil = 1 - Math.abs(k - bin) / 3
        rest[k] = Math.max(0, rest[k] - glatt * anteil)
      }
    }
  }
  toene.sort((a, b) => a - b)
  const bereinigt = oktavenBereinigen(toene, staerken, original, binHz)
  return { toene: bereinigt, staerken, lautstaerke }
}

/**
 * Verhältnis der Teiltöne eines Tons, die auf Vielfache von k fallen, zu den übrigen.
 * Ist es sehr groß, fehlt dem Ton sein "eigener" Klang: dann ist er nur ein Geisterton
 * unter einem höheren gespielten Ton.
 */
export function vielfachenVerhaeltnis(r: Float64Array, m: number, binHz: number, k: number): number {
  const t = teiltoene(r, midiFreq(m), binHz, 4 * k)
  let gemeinsam = 0
  let eigen = 0
  t.forEach((x, i) => {
    if ((i + 1) % k === 0) gemeinsam += x.amp
    else eigen += x.amp
  })
  // gleich viele Teiltöne vergleichen
  return gemeinsam / (k - 1) / Math.max(1e-9, eigen / (k - 1) / (k - 1))
}

const OKTAV_ABSTAENDE: [number, number][] = [
  [12, 2],
  [19, 3],
  [24, 4],
]

/** Entfernt typische Oktav-Verwechslungen aus einem erkannten Akkord */
function oktavenBereinigen(toene: number[], staerken: Map<number, number>, r: Float64Array, binHz: number): number[] {
  const raus = new Set<number>()
  for (const unten of toene) {
    for (const oben of toene) {
      const abstand = oben - unten
      const paar = OKTAV_ABSTAENDE.find(([a]) => a === abstand)
      if (!paar || raus.has(unten) || raus.has(oben)) continue
      const v = vielfachenVerhaeltnis(r, unten, binHz, paar[1])
      if (v > 3) {
        raus.add(unten) // der tiefe Ton ist nur ein Geisterton
        continue
      }
      // Ragt der gemeinsame Teilton deutlich über seine Nachbarn heraus, wurde der hohe
      // Ton wirklich mitgespielt. Sonst ist er nur ein Oberton des tiefen Tons.
      const t = teiltoene(r, midiFreq(unten), binHz, paar[1] + 1)
      const h = paar[1] - 1
      const nachbarn = (t[h - 1].amp + t[h + 1].amp) / 2
      const spitze = t[h].amp / Math.max(1e-9, nachbarn)
      // Duodezime (3. Teilton): Ein mitgespielter Ton ist meist mindestens so kräftig wie
      // der tiefe Ton, ein reiner Oberton deutlich schwächer
      const verhaeltnis = (staerken.get(oben) ?? 0) / Math.max(1e-9, staerken.get(unten) ?? 0)
      if (paar[1] !== 3 || (spitze < 2 && verhaeltnis < 0.8)) raus.add(oben)
    }
  }
  // Hohe Töne, die genau auf einen höheren Teilton (5. bis 8.) eines tieferen Tons fallen
  // und schwach sind, sind nur Obertöne
  for (const unten of toene) {
    if (raus.has(unten)) continue
    for (const oben of toene) {
      if (oben <= unten + 24 || raus.has(oben)) continue
      for (let h = 5; h <= 8; h++) {
        const f = h * midiFreq(unten) * Math.sqrt(1 + INHARMONIZITAET * h * h)
        const cent = Math.abs(1200 * Math.log2(f / midiFreq(oben)))
        if (cent < 45 && (staerken.get(oben) ?? 0) < 0.6) raus.add(oben)
      }
    }
  }
  return toene.filter((t) => !raus.has(t))
}

/**
 * Erkennt Anschläge (Lautstärke steigt deutlich über das Grundgeräusch) und
 * sammelt danach einige Messungen, um einen Akkord sicher zu bestimmen.
 * Kleine Zeitunterschiede zwischen den Fingern (bis ca. 0,1 s) sind kein Problem.
 */
export class AkkordSammler {
  private raum: number[] = []
  private verlauf: number[] = []
  private sammeln = -1 // Messungen seit dem Anschlag, -1 = nicht am Sammeln
  private ergebnisse: number[][] = []
  private sperre = 0
  faktor = 2.5 // wie weit über dem Grundgeräusch ein Anschlag liegen muss

  private readonly hopSekunden = 0.025 // Abstand der Messungen
  private readonly startNach = 0.15 // erst messen, wenn das Anschlagsgeräusch vorbei ist
  private readonly anzahl = 8 // so viele Messungen stimmen ab

  get schwelle() {
    return Math.max(0.0006, (this.raum.length ? Math.min(...this.raum) : 0.001) * this.faktor)
  }

  zuruecksetzen() {
    this.sammeln = -1
    this.ergebnisse = []
    this.verlauf = []
  }

  /**
   * lautstaerke: RMS der aktuellen Messung.
   * analysieren: berechnet bei Bedarf den Akkord der aktuellen Messung.
   * Gibt den erkannten Akkord zurück (aufsteigende Midi-Töne), sobald er feststeht.
   */
  verarbeite(lautstaerke: number, analysieren: () => number[]): number[] | null {
    const schwelle = this.schwelle
    this.raum.push(lautstaerke)
    if (this.raum.length > 120) this.raum.shift()
    const minimum = this.verlauf.length ? Math.min(...this.verlauf) : Infinity
    this.verlauf.push(lautstaerke)
    if (this.verlauf.length > 4) this.verlauf.shift()
    if (this.sperre > 0) this.sperre--

    const anschlag = lautstaerke > schwelle && lautstaerke > minimum * 1.8 && this.sperre === 0
    if (anschlag) {
      // Neuer Anschlag (oder ein Finger kam etwas später): neu anfangen zu sammeln
      this.sammeln = 0
      this.ergebnisse = []
      this.sperre = 3
    }
    if (this.sammeln < 0) return null
    this.sammeln++
    if (this.sammeln * this.hopSekunden < this.startNach) return null
    this.ergebnisse.push(lautstaerke > schwelle ? analysieren() : [])
    if (this.ergebnisse.length < this.anzahl) return null

    // Abstimmung: ein Ton zählt, wenn er in mindestens 40 % der Messungen vorkam
    const zaehler = new Map<number, number>()
    for (const e of this.ergebnisse) for (const t of e) zaehler.set(t, (zaehler.get(t) ?? 0) + 1)
    const akkord = [...zaehler].filter(([, n]) => n >= this.anzahl * 0.4).map(([t]) => t).sort((a, b) => a - b)
    this.sammeln = -1
    this.ergebnisse = []
    return akkord.length ? akkord : null
  }
}

// Abstände, auf denen kräftige Obertöne eines Tons liegen (Oktave, Duodezime, Doppeloktave, ...)
const OBERTON_ABSTAENDE = [12, 19, 24, 28, 31]

export interface AkkordVergleich {
  richtig: boolean
  fehlend: number[]
  zuviel: number[]
}

/**
 * Vergleicht einen erkannten Akkord mit dem erwarteten.
 * Weil Obertöne und Grundtöne über das Mikrofon nicht immer sauber zu trennen sind,
 * werden reine Oberton-Verwechslungen nicht als Fehler gezählt: ein zusätzlich erkannter
 * Ton, der genau ein Oberton eines erwarteten Tons ist, stört nicht, und ein erwarteter Ton,
 * der ein Oberton eines anderen erwarteten (und erkannten) Tons ist, darf fehlen.
 */
export function vergleicheAkkord(erwartet: number[], erkannt: number[]): AkkordVergleich {
  const fehlend = erwartet.filter(
    (e) => !erkannt.includes(e) && !erwartet.some((x) => x !== e && erkannt.includes(x) && OBERTON_ABSTAENDE.includes(e - x)),
  )
  const zuviel = erkannt.filter(
    (d) =>
      !erwartet.includes(d) &&
      !erwartet.some((x) => OBERTON_ABSTAENDE.includes(d - x)) &&
      !erwartet.some((x) => [12, 19, 24].includes(x - d)),
  )
  return { richtig: fehlend.length === 0 && zuviel.length === 0, fehlend, zuviel }
}
