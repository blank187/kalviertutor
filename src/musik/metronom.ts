// Spielt Rhythmus-Muster mit Metronom ab (Vorzählen, Klicks, auf Wunsch mit Klavierton).
import { audioKontext, klick, tonSpielen } from './klang'
import { SCHLAEGE, type Muster } from './rhythmus'

export interface Ablauf {
  /** Audio-Zeit des ersten Schlags des Musters (nach dem Vorzählen) */
  beginn: number
  /** Dauer eines Schlags in Sekunden */
  schlag: number
  /** Audio-Zeit des Vorzählens */
  vorzaehlBeginn: number
  /** Audio-Zeiten der Noten (ohne Pausen) */
  notenZeiten: number[]
  /** Audio-Zeit am Ende des Musters */
  ende: number
  stoppen: () => void
}

interface Optionen {
  /** Einen Takt vorzählen */
  vorzaehlen?: boolean
  /** Jede Note mit einem Klavierton vorspielen */
  toene?: boolean
  /** Metronom während des Musters */
  klicks?: boolean
}

/** Ton für vorgespielte Rhythmen (c'') */
const RHYTHMUS_TON = 72

export function spieleMuster(m: Muster, tempo: number, { vorzaehlen = true, toene = false, klicks = true }: Optionen = {}): Ablauf {
  const c = audioKontext()
  const ausgang = c.createGain()
  ausgang.connect(c.destination)
  const schlag = 60 / tempo
  const proTakt = m.taktart[0]
  const vorzaehlBeginn = c.currentTime + 0.2
  const beginn = vorzaehlBeginn + (vorzaehlen ? proTakt * schlag : 0)

  if (vorzaehlen) for (let i = 0; i < proTakt; i++) klick(vorzaehlBeginn + i * schlag, i === 0, ausgang)
  if (klicks) for (let i = 0; i < m.laenge; i++) klick(beginn + i * schlag, i % proTakt === 0, ausgang)

  const notenZeiten: number[] = []
  for (const e of m.ereignisse) {
    if (e.pause) continue
    const t = beginn + e.start * schlag
    notenZeiten.push(t)
  }
  if (toene) {
    m.ereignisse.forEach((e) => {
      if (e.pause) return
      const laenge = SCHLAEGE[e.dauer] * schlag
      tonSpielen(RHYTHMUS_TON, Math.max(0.25, laenge * 0.95), beginn + e.start * schlag, ausgang)
    })
  }
  return {
    beginn,
    schlag,
    vorzaehlBeginn,
    notenZeiten,
    ende: beginn + m.laenge * schlag,
    stoppen: () => {
      // Sanft ausblenden, damit es nicht knackt
      ausgang.gain.setTargetAtTime(0, c.currentTime, 0.01)
      window.setTimeout(() => ausgang.disconnect(), 100)
    },
  }
}
