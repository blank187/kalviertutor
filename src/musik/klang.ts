// Klänge der App: einfacher Klavierklang für Bildschirm-Tasten und Beispiele, Metronom-Klick.
import { midiZuFrequenz } from './noten'

let ctx: AudioContext | null = null

/** Gemeinsamer Audio-Kontext für alle Klänge (gleiche Uhr für Metronom und Auswertung) */
export function audioKontext(): AudioContext {
  ctx ??= new AudioContext()
  void ctx.resume()
  return ctx
}

/** Spielt einen Klavierton, sofort oder zu einer Zeit auf der Audio-Uhr */
export function tonSpielen(midi: number, dauer = 1.2, wann?: number, ziel?: AudioNode) {
  const c = audioKontext()
  const jetzt = wann ?? c.currentTime
  const f = midiZuFrequenz(midi)
  const gesamt = c.createGain()
  gesamt.gain.setValueAtTime(0.0001, jetzt)
  gesamt.gain.exponentialRampToValueAtTime(0.35, jetzt + 0.01)
  gesamt.gain.exponentialRampToValueAtTime(0.0001, jetzt + dauer)
  gesamt.connect(ziel ?? c.destination)
  // Grundton plus einige Obertöne, die schneller leiser werden
  const obertoene = [1, 0.45, 0.25, 0.12, 0.06]
  obertoene.forEach((staerke, i) => {
    const osz = c.createOscillator()
    osz.frequency.value = f * (i + 1)
    const g = c.createGain()
    g.gain.setValueAtTime(staerke, jetzt)
    g.gain.exponentialRampToValueAtTime(0.0001, jetzt + dauer / (1 + i * 0.6))
    osz.connect(g).connect(gesamt)
    osz.start(jetzt)
    osz.stop(jetzt + dauer)
  })
}

/**
 * Metronom-Klick: ein sehr kurzer, hoher Ton (über dem Klavierbereich, den die
 * Tonerkennung beachtet). Der erste Schlag im Takt ist höher und lauter.
 */
export function klick(wann: number, betont = false, ziel?: AudioNode) {
  const c = audioKontext()
  const osz = c.createOscillator()
  osz.frequency.value = betont ? 5000 : 4000 // hoch, damit die Rhythmus-Erkennung ihn wegfiltern kann
  const g = c.createGain()
  // Weicher Einsatz (3 ms), damit der Klick keine tiefen Frequenzen enthält,
  // die die Rhythmus-Erkennung für einen Anschlag halten könnte.
  g.gain.setValueAtTime(0, wann)
  g.gain.linearRampToValueAtTime(betont ? 0.5 : 0.3, wann + 0.003)
  g.gain.setTargetAtTime(0, wann + 0.003, 0.008)
  osz.connect(g).connect(ziel ?? c.destination)
  osz.start(wann)
  osz.stop(wann + 0.06)
}

/**
 * Rechnet die Zeit eines Bildschirm-Tipps auf die Audio-Uhr um, und zwar auf die Zeit,
 * die man gerade hört (berücksichtigt die Verzögerung der Lautsprecher/Kopfhörer).
 */
export function tippZeit(c: AudioContext, eventZeitstempel: number): number {
  const ts = c.getOutputTimestamp?.()
  if (ts && ts.contextTime !== undefined && ts.performanceTime !== undefined && ts.performanceTime > 0) {
    return ts.contextTime + (eventZeitstempel - ts.performanceTime) / 1000
  }
  return c.currentTime - (c.outputLatency || c.baseLatency || 0)
}
