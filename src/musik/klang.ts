// Einfacher Klavierklang für die Bildschirm-Tasten (ohne Aufnahmen, nur Web Audio).
import { midiZuFrequenz } from './noten'

let ctx: AudioContext | null = null

export function tonSpielen(midi: number, dauer = 1.2) {
  ctx ??= new AudioContext()
  void ctx.resume()
  const jetzt = ctx.currentTime
  const f = midiZuFrequenz(midi)
  const gesamt = ctx.createGain()
  gesamt.gain.setValueAtTime(0.0001, jetzt)
  gesamt.gain.exponentialRampToValueAtTime(0.35, jetzt + 0.01)
  gesamt.gain.exponentialRampToValueAtTime(0.0001, jetzt + dauer)
  gesamt.connect(ctx.destination)
  // Grundton plus einige Obertöne, die schneller leiser werden
  const obertoene = [1, 0.45, 0.25, 0.12, 0.06]
  obertoene.forEach((staerke, i) => {
    const osz = ctx!.createOscillator()
    osz.frequency.value = f * (i + 1)
    const g = ctx!.createGain()
    g.gain.setValueAtTime(staerke, jetzt)
    g.gain.exponentialRampToValueAtTime(0.0001, jetzt + dauer / (1 + i * 0.6))
    osz.connect(g).connect(gesamt)
    osz.start(jetzt)
    osz.stop(jetzt + dauer)
  })
}
