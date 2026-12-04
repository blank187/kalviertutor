import { readFileSync, existsSync } from 'node:fs'
import { analysiere, FENSTER, Stabilisator } from '../src/musik/tonerkennung'

export const RATE = 48000
export const HOP = Math.round(RATE * 0.033)
export const SAMPLE_DIR = process.env.PIANO_SAMPLES ?? '/tmp/samples/wav'
export const hatSamples = existsSync(SAMPLE_DIR)

/** Lädt eine echte Klavieraufnahme (rohes float32, mono, 48 kHz) */
export function lade(name: string, sekunden = 2.5, pegel = 1): Float32Array {
  const buf = readFileSync(`${SAMPLE_DIR}/${name}.f32`)
  const alle = new Float32Array(buf.buffer, buf.byteOffset, buf.byteLength / 4)
  const n = Math.min(alle.length, Math.round(sekunden * RATE))
  const out = new Float32Array(n)
  for (let i = 0; i < n; i++) out[i] = alle[i] * pegel
  return out
}

export function stille(sekunden: number, rauschen = 0.001): Float32Array {
  const out = new Float32Array(Math.round(sekunden * RATE))
  for (let i = 0; i < out.length; i++) out[i] = (Math.random() * 2 - 1) * rauschen
  return out
}

export function verbinde(...teile: Float32Array[]): Float32Array {
  const out = new Float32Array(teile.reduce((s, t) => s + t.length, 0))
  let o = 0
  for (const t of teile) {
    out.set(t, o)
    o += t.length
  }
  return out
}

/** Leichtes Raumrauschen dazu, wie bei einem echten Handymikrofon */
export function mitRauschen(x: Float32Array, staerke = 0.002): Float32Array {
  return x.map((v) => v + (Math.random() * 2 - 1) * staerke)
}

/** Spielt Audio durch dieselbe Kette wie die App und liefert die gemeldeten Töne mit Zeit */
export function erkenne(audio: Float32Array, stabil = new Stabilisator()) {
  const toene: { midi: number; zeit: number }[] = []
  for (let start = 0; start + FENSTER <= audio.length; start += HOP) {
    const fenster = audio.subarray(start, start + FENSTER)
    const ton = stabil.verarbeite(analysiere(fenster, RATE))
    if (ton !== null) toene.push({ midi: ton, zeit: (start + FENSTER) / RATE })
  }
  return toene
}

// Dateinamen der Aufnahmen: C4, Cs4 (Cis), Ds4 ...
const NAMEN = ['C', 'Cs', 'D', 'Ds', 'E', 'F', 'Fs', 'G', 'Gs', 'A', 'As', 'B']
export function dateiname(midi: number): string {
  return `${NAMEN[midi % 12]}${Math.floor(midi / 12) - 1}`
}
